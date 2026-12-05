// Package api serves the console data contract under /api/live/ (docs/redesign/ARCHITECTURE.md).
package api

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"math/big"
	"net/http"
	"strings"
	"time"

	"github.com/prometheus/client_golang/prometheus"

	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/cache"
	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/kube"
	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/model"
	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/sanitize"
	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/sbom"
	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/store"
	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/terminal"
	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/turnstile"
)

// MaxBody caps every request body (terminal commands and Turnstile tokens are far smaller).
const MaxBody = 2 << 10

// CacheControl is the contract's header for live GET endpoints: the browser keeps a value for
// 5 s, Cloudflare for 10 s, and Cloudflare may serve a stale copy while refreshing or when the
// gateway is down.
const CacheControl = "public, max-age=5, s-maxage=10, stale-while-revalidate=30, stale-if-error=600"

type NS struct{ Name, Note string }

type Config struct {
	Namespaces       []NS
	NodeAlias        string
	SignedPrefix     string // images under this prefix are admitted only when signed
	SiteNamespace    string
	SitePodPrefix    string
	SandboxNamespace string
	ArgoNamespace    string
	ArgoApps         []string
	ArgoPrimary      string
	WorkflowApps     map[string]string // workflow name -> Argo CD app it deploys
	LogWorkflow      string            // workflow whose runs `git log` shows
	SLOPct           float64
	Version          string
	ChaosWindow      time.Duration
}

type Server struct {
	Cfg       Config
	Kube      *kube.Client
	Store     *store.Store
	SBOM      *sbom.Client
	Turnstile *turnstile.Verifier
	Log       *slog.Logger
	Metrics   *Metrics

	Cache    *cache.Cache // 5 s: cluster, traffic, data
	Slow     *cache.Cache // 60 s: delivery
	terminal *bucket
	chaos    *bucket
	reqs     chan store.Request
}

func New(cfg Config, k *kube.Client, st *store.Store, sb *sbom.Client, ts *turnstile.Verifier, log *slog.Logger, reg prometheus.Registerer) *Server {
	return &Server{
		Cfg: cfg, Kube: k, Store: st, SBOM: sb, Turnstile: ts, Log: log,
		Metrics:  NewMetrics(reg),
		Cache:    cache.New(5*time.Second, 10*time.Minute, 8*time.Second),
		Slow:     cache.New(60*time.Second, 30*time.Minute, 15*time.Second),
		terminal: newBucket(20, 40),
		chaos:    newBucket(1, 5),
		reqs:     make(chan store.Request, 1024),
	}
}

// Handler returns the public API. Nothing else is served on this port.
func (s *Server) Handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/live/cluster", s.get("cluster", func(ctx context.Context) (any, cache.Result, error) {
		v, r, err := s.cluster(ctx)
		return v.Cluster, r, err
	}))
	mux.HandleFunc("GET /api/live/delivery", s.get("delivery", func(ctx context.Context) (any, cache.Result, error) {
		v, r, err := s.delivery(ctx)
		return v.Delivery, r, err
	}))
	mux.HandleFunc("GET /api/live/traffic", s.get("traffic", func(ctx context.Context) (any, cache.Result, error) {
		return cache.Get(ctx, s.Cache, "traffic", func(ctx context.Context) (model.Traffic, error) {
			t, err := s.Store.Traffic(ctx, s.Cfg.SLOPct)
			s.upstream("pg_traffic", err)
			return t, err
		})
	}))
	mux.HandleFunc("GET /api/live/data", s.get("data", func(ctx context.Context) (any, cache.Result, error) {
		return cache.Get(ctx, s.Cache, "data", func(ctx context.Context) (model.Data, error) {
			d, err := s.Store.Data(ctx)
			s.upstream("pg_stats", err)
			return d, err
		})
	}))
	mux.HandleFunc("GET /api/live/health", s.get("health", func(ctx context.Context) (any, cache.Result, error) {
		h := s.health(ctx)
		return h, cache.Hit, nil
	}))
	mux.HandleFunc("POST /api/live/terminal", s.handleTerminal)
	mux.HandleFunc("POST /api/live/chaos", s.handleChaos)
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusNotFound, "no-store", map[string]string{"error": "not found"})
	})
	return s.middleware(mux)
}

func (s *Server) cluster(ctx context.Context) (clusterView, cache.Result, error) {
	return cache.Get(ctx, s.Cache, "cluster", s.buildCluster)
}

func (s *Server) delivery(ctx context.Context) (deliveryView, cache.Result, error) {
	digest := ""
	if v, _, ok := cache.Peek[clusterView](s.Cache, "cluster"); ok {
		digest = v.SiteDigest
	}
	return cache.Get(ctx, s.Slow, "delivery", func(ctx context.Context) (deliveryView, error) {
		return s.buildDelivery(ctx, digest)
	})
}

func (s *Server) health(ctx context.Context) model.Health {
	h := model.Health{Status: "ok", Version: s.Cfg.Version, PodsReady: "0/0"}
	v, r, err := s.cluster(ctx)
	if err != nil || r == cache.Stale {
		h.Status = "degraded"
	}
	if err == nil {
		ready, total := 0, 0
		for _, ns := range v.Cluster.Namespaces {
			for _, p := range ns.Pods {
				total++
				if p.Ready {
					ready++
				}
			}
		}
		h.PodsReady = itoa(ready) + "/" + itoa(total)
	}
	return h
}

// get wraps a cached read. A stale value is still served (the page says "synced" with its
// time); with no value at all the answer is 503 and Cloudflare serves its stale copy.
func (s *Server) get(route string, fn func(context.Context) (any, cache.Result, error)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		v, res, err := fn(r.Context())
		s.Metrics.Cache.WithLabelValues(route, string(res)).Inc()
		if err != nil {
			s.Log.Warn("live endpoint failed", "route", route, "err", err)
			writeJSON(w, http.StatusServiceUnavailable, "no-store", map[string]string{"error": "unavailable"})
			return
		}
		writeJSON(w, http.StatusOK, CacheControl, v)
	}
}

type terminalReq struct {
	Cmd string `json:"cmd"`
}

func (s *Server) handleTerminal(w http.ResponseWriter, r *http.Request) {
	if !s.terminal.take() {
		writeJSON(w, http.StatusTooManyRequests, "no-store", map[string]string{"error": "busy"})
		return
	}
	var req terminalReq
	if err := decode(w, r, &req); err != nil {
		writeJSON(w, http.StatusBadRequest, "no-store", map[string]string{"error": "bad request"})
		return
	}
	cmd := terminal.Match(req.Cmd)
	if cmd == "" {
		writeJSON(w, http.StatusOK, "no-store", model.TerminalReply{Kind: "refused", Lines: []string{"not available"}})
		return
	}
	lines, err := s.render(r.Context(), cmd)
	if err != nil {
		writeJSON(w, http.StatusServiceUnavailable, "no-store", map[string]string{"error": "unavailable"})
		return
	}
	writeJSON(w, http.StatusOK, "no-store", model.TerminalReply{Kind: "ok", Lines: lines})
}

// render builds a command's output from cached, sanitised data only.
func (s *Server) render(ctx context.Context, cmd string) ([]string, error) {
	switch cmd {
	case terminal.GetPods, terminal.TopPods:
		v, _, err := s.cluster(ctx)
		if err != nil {
			return nil, err
		}
		var pods []model.Pod
		for _, ns := range v.Cluster.Namespaces {
			if ns.Name == s.Cfg.SiteNamespace {
				pods = ns.Pods
			}
		}
		if cmd == terminal.TopPods {
			rows := [][]string{{"NAME", "CPU(cores)", "MEMORY(bytes)"}}
			for _, p := range pods {
				rows = append(rows, []string{p.Name, itoa(int(p.CPUM)) + "m", itoa(int(p.MemMi)) + "Mi"})
			}
			return terminal.Table(rows), nil
		}
		rows := [][]string{{"NAME", "READY", "STATUS", "RESTARTS", "AGE"}}
		for _, p := range pods {
			ready := "0/1"
			if p.Ready {
				ready = "1/1"
			}
			rows = append(rows, []string{p.Name, ready, p.Phase, itoa(p.Restarts), terminal.Age(p.AgeSec)})
		}
		return terminal.Table(rows), nil
	case terminal.GetNodes:
		v, _, err := s.cluster(ctx)
		if err != nil {
			return nil, err
		}
		rows := [][]string{{"NAME", "STATUS", "ROLES", "AGE", "ARCH"}}
		for _, n := range v.Nodes {
			rows = append(rows, []string{n.Name, n.Status, n.Roles, n.Age, n.Arch})
		}
		return terminal.Table(rows), nil
	case terminal.AppList:
		v, _, err := s.delivery(ctx)
		if err != nil {
			return nil, err
		}
		rows := [][]string{{"NAME", "SYNC", "HEALTH", "REVISION"}}
		for _, a := range v.Apps {
			rows = append(rows, []string{a.Name, a.Sync, a.Health, a.Revision})
		}
		return terminal.Table(rows), nil
	case terminal.GitLog:
		v, _, err := s.delivery(ctx)
		if err != nil {
			return nil, err
		}
		return append([]string{}, v.Log...), nil
	case terminal.Health:
		b, err := json.Marshal(s.health(ctx))
		return []string{string(b)}, err
	}
	return nil, errors.New("unreachable")
}

type chaosReq struct {
	Token string `json:"token"`
}

func (s *Server) handleChaos(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	result := "refused"
	defer func() { s.Metrics.Chaos.WithLabelValues(result).Inc() }()
	if !s.chaos.take() {
		result = "rate_limited"
		writeJSON(w, http.StatusTooManyRequests, "no-store", map[string]string{"error": "busy"})
		return
	}
	var req chaosReq
	if err := decode(w, r, &req); err != nil || len(req.Token) > turnstile.MaxToken {
		writeJSON(w, http.StatusBadRequest, "no-store", map[string]string{"error": "bad request"})
		return
	}
	// The lock is checked before Turnstile, so a waiting period costs no verification calls.
	next, err := s.Store.ChaosNext(ctx)
	if err != nil {
		result = "error"
		s.Log.Error("chaos lock read", "err", err)
		writeJSON(w, http.StatusServiceUnavailable, "no-store", map[string]string{"error": "unavailable"})
		return
	}
	if time.Now().Before(next) {
		writeJSON(w, http.StatusOK, "no-store", model.ChaosReply{Accepted: false, NextAllowedTS: next.UnixMilli()})
		return
	}
	ok, err := s.Turnstile.Verify(ctx, req.Token)
	if err != nil {
		s.Log.Warn("turnstile verify", "err", err)
	}
	if !ok {
		result = "challenge_failed"
		writeJSON(w, http.StatusForbidden, "no-store", map[string]string{"error": "challenge failed"})
		return
	}
	pods, err := s.Kube.Pods(ctx, s.Cfg.SandboxNamespace, "")
	if err != nil {
		result = "error"
		s.Log.Error("chaos list pods", "err", err)
		writeJSON(w, http.StatusServiceUnavailable, "no-store", map[string]string{"error": "unavailable"})
		return
	}
	var candidates []kube.Pod
	for _, p := range pods {
		if p.Status.Phase == "Running" && p.Metadata.DeletionTimestamp == nil && p.Metadata.UID != "" {
			candidates = append(candidates, p)
		}
	}
	if len(candidates) == 0 {
		writeJSON(w, http.StatusOK, "no-store", model.ChaosReply{Accepted: false, NextAllowedTS: time.Now().Add(time.Minute).UnixMilli()})
		return
	}
	won, next, err := s.Store.ChaosAcquire(ctx, s.Cfg.ChaosWindow)
	if err != nil {
		result = "error"
		s.Log.Error("chaos lock", "err", err)
		writeJSON(w, http.StatusServiceUnavailable, "no-store", map[string]string{"error": "unavailable"})
		return
	}
	if !won {
		writeJSON(w, http.StatusOK, "no-store", model.ChaosReply{Accepted: false, NextAllowedTS: next.UnixMilli()})
		return
	}
	i, _ := rand.Int(rand.Reader, big.NewInt(int64(len(candidates))))
	victim := candidates[i.Int64()]
	// The lock stays taken even if the delete fails: fail closed.
	dctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)
	defer cancel()
	if err := s.Kube.DeletePod(dctx, s.Cfg.SandboxNamespace, victim.Metadata.Name, victim.Metadata.UID); err != nil {
		result = "error"
		s.Log.Error("chaos delete", "pod", victim.Metadata.Name, "err", err)
		writeJSON(w, http.StatusOK, "no-store", model.ChaosReply{Accepted: false, NextAllowedTS: next.UnixMilli()})
		return
	}
	name := sanitize.Name(victim.Metadata.Name, "pod")
	_ = s.Store.ChaosRecord(dctx, name)
	s.Cache.Forget("cluster")
	result = "deleted"
	s.Log.Info("chaos run", "pod", name)
	writeJSON(w, http.StatusOK, "no-store", model.ChaosReply{Accepted: true, Pod: name, NextAllowedTS: next.UnixMilli()})
}

// decode reads a small JSON body strictly: size capped, one object, no unknown fields.
func decode(w http.ResponseWriter, r *http.Request, out any) error {
	if ct := r.Header.Get("Content-Type"); !strings.HasPrefix(ct, "application/json") {
		return errors.New("content type")
	}
	d := json.NewDecoder(http.MaxBytesReader(w, r.Body, MaxBody))
	d.DisallowUnknownFields()
	if err := d.Decode(out); err != nil {
		return err
	}
	if _, err := d.Token(); !errors.Is(err, io.EOF) {
		return errors.New("trailing data")
	}
	return nil
}

func writeJSON(w http.ResponseWriter, code int, cacheControl string, v any) {
	h := w.Header()
	h.Set("Content-Type", "application/json; charset=utf-8")
	h.Set("Cache-Control", cacheControl)
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(v)
}

func (s *Server) upstream(source string, err error) {
	res := "ok"
	if err != nil {
		res = "error"
	}
	s.Metrics.Upstream.WithLabelValues(source, res).Inc()
}

func itoa(n int) string {
	if n == 0 {
		return "0"
	}
	neg := n < 0
	if neg {
		n = -n
	}
	var b [20]byte
	i := len(b)
	for n > 0 {
		i--
		b[i] = byte('0' + n%10)
		n /= 10
	}
	if neg {
		i--
		b[i] = '-'
	}
	return string(b[i:])
}

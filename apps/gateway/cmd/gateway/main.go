// Command gateway is the only backend the site's browser code talks to. It serves the read-only
// console API under /api/live/ on :8080, and metrics and probes on :9090 (never routed to the
// internet). See docs/adr/0004-gateway-threat-model.md.
package main

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"strings"
	"syscall"
	"time"

	"github.com/prometheus/client_golang/prometheus"
	"github.com/prometheus/client_golang/prometheus/collectors"
	"github.com/prometheus/client_golang/prometheus/promhttp"

	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/api"
	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/github"
	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/ingest"
	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/kube"
	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/sbom"
	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/store"
	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/turnstile"
)

// version is set at build time with -ldflags "-X main.version=...".
var version = "dev"

func env(k, def string) string {
	if v := strings.TrimSpace(os.Getenv(k)); v != "" {
		return v
	}
	return def
}

func must(k string) string {
	v := env(k, "")
	if v == "" {
		slog.Error("missing setting", "name", k)
		os.Exit(2)
	}
	return v
}

func list(k, def string) []string {
	var out []string
	for _, s := range strings.Split(env(k, def), ",") {
		if s = strings.TrimSpace(s); s != "" {
			out = append(out, s)
		}
	}
	return out
}

func pairs(k, def string) map[string]string {
	out := map[string]string{}
	for _, p := range list(k, def) {
		if a, b, ok := strings.Cut(p, "="); ok {
			out[strings.TrimSpace(a)] = strings.TrimSpace(b)
		}
	}
	return out
}

func main() {
	log := slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo}))
	slog.SetDefault(log)
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGTERM, syscall.SIGINT)
	defer stop()

	// Namespaces and their notes come from the gateway ConfigMap (deploy/apps/gateway), as JSON:
	// [{"name":"site","note":"the website"}, ...]
	var nss []struct{ Name, Note string }
	if err := json.Unmarshal([]byte(must("NAMESPACES")), &nss); err != nil {
		log.Error("NAMESPACES is not valid JSON", "err", err)
		os.Exit(2)
	}
	cfg := api.Config{
		NodeAlias:        env("NODE_ALIAS", ""),
		SignedPrefix:     env("SIGNED_PREFIX", "ghcr.io/nupurshaha/"),
		SiteNamespace:    env("SITE_NAMESPACE", "site"),
		SitePodPrefix:    env("SITE_POD_PREFIX", "web-"),
		SandboxNamespace: env("SANDBOX_NAMESPACE", "sandbox"),
		ArgoNamespace:    env("ARGO_NAMESPACE", "argocd"),
		ArgoApps:         list("ARGO_APPS", "site"),
		ArgoPrimary:      env("ARGO_PRIMARY", "site"),
		WorkflowApps:     pairs("WORKFLOW_APPS", "web=site"),
		LogWorkflow:      env("LOG_WORKFLOW", "web"),
		Version:          version,
		ChaosWindow:      10 * time.Minute,
	}
	for _, n := range nss {
		cfg.Namespaces = append(cfg.Namespaces, api.NS{Name: n.Name, Note: n.Note})
	}
	cfg.SLOPct, _ = strconv.ParseFloat(env("SLO_PCT", "99.9"), 64)
	if w, err := time.ParseDuration(env("CHAOS_WINDOW", "10m")); err == nil && w >= time.Minute {
		cfg.ChaosWindow = w
	}

	k, err := kube.InCluster()
	if err != nil {
		log.Error("kubernetes client", "err", err)
		os.Exit(1)
	}
	st, err := store.Open(ctx, must("DATABASE_URL"), must("STATS_DATABASE_URL"), must("PGBOUNCER_ADMIN_URL"),
		env("APP_ROLE", "site_app"), env("POOL_DATABASE", "site"))
	if err != nil {
		log.Error("database", "err", err)
		os.Exit(1)
	}
	defer st.Close()
	for i := 0; ; i++ {
		mctx, cancel := context.WithTimeout(ctx, 10*time.Second)
		err = st.Migrate(mctx)
		cancel()
		if err == nil {
			break
		}
		if i == 30 || ctx.Err() != nil {
			log.Error("migrate", "err", err)
			os.Exit(1)
		}
		log.Warn("database not ready, retrying", "err", err)
		time.Sleep(2 * time.Second)
	}

	outbound := &http.Client{Timeout: 10 * time.Second}
	reg := prometheus.NewRegistry()
	reg.MustRegister(collectors.NewGoCollector(), collectors.NewProcessCollector(collectors.ProcessCollectorOpts{}))
	srv := api.New(cfg, k, st,
		&sbom.Client{Registry: "https://ghcr.io", Repo: env("SBOM_REPO", "nupurshaha/nupurshahalabs-web"), HTTP: outbound},
		&turnstile.Verifier{Secret: env("TURNSTILE_SECRET", ""), Hostname: must("SITE_HOSTNAME"), Action: "chaos", Endpoint: turnstile.Endpoint, HTTP: outbound},
		log, reg)

	public := &http.Server{
		Addr:              ":8080",
		Handler:           srv.Handler(),
		ReadHeaderTimeout: 2 * time.Second,
		ReadTimeout:       5 * time.Second,
		WriteTimeout:      10 * time.Second,
		IdleTimeout:       60 * time.Second,
		MaxHeaderBytes:    16 << 10,
	}
	adminMux := http.NewServeMux()
	adminMux.Handle("GET /metrics", promhttp.HandlerFor(reg, promhttp.HandlerOpts{}))
	adminMux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) { _, _ = w.Write([]byte("ok\n")) })
	admin := &http.Server{Addr: ":9090", Handler: adminMux, ReadHeaderTimeout: 2 * time.Second, WriteTimeout: 10 * time.Second}

	go srv.RunRecorder(ctx)
	go lead(ctx, log, srv, st, k, &github.Client{
		Repo: env("GITHUB_REPO", "NupurShaha/nupurshahalabs"), Workflows: list("GITHUB_WORKFLOWS", "web.yml"),
		HTTP: outbound, Base: "https://api.github.com", MaxDetails: 4,
	}, &ingest.Ingester{
		Kube: k, Store: st, Namespace: cfg.SiteNamespace, Selector: env("SITE_SELECTOR", "app.kubernetes.io/name=web"),
		Container: env("SITE_CONTAINER", "web"), Log: log,
	})

	for _, s := range []*http.Server{public, admin} {
		go func() {
			if err := s.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
				log.Error("listen", "addr", s.Addr, "err", err)
				stop()
			}
		}()
	}
	log.Info("gateway started", "version", version)
	<-ctx.Done()
	// Keep serving while the endpoint removal reaches the tunnel's connections (there is no
	// shell in the image for a preStop sleep).
	time.Sleep(5 * time.Second)
	sctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
	defer cancel()
	_ = public.Shutdown(sctx)
	_ = admin.Shutdown(sctx)
	log.Info("gateway stopped")
}

// lead runs the jobs that must happen once, not once per replica: reading the site's access
// log, sampling database counters, syncing CI runs, writing the snapshot and pruning old rows.
func lead(ctx context.Context, log *slog.Logger, srv *api.Server, st *store.Store, k *kube.Client, gh *github.Client, in *ingest.Ingester) {
	me := env("POD_NAME", "gateway")
	snapNS, snapCM := env("SNAPSHOT_NAMESPACE", "site"), env("SNAPSHOT_CONFIGMAP", "live-snapshot")
	// The request log's row cap. About 250 bytes a row with indexes, so the default is roughly
	// 400 MB, a fifth of the 2 Gi volume, and room for 35 days at about 30 requests a minute.
	maxRows, err := strconv.ParseInt(env("REQUEST_ROWS_MAX", "1500000"), 10, 64)
	if err != nil || maxRows < 10000 {
		maxRows = 1500000
	}
	tick := time.NewTicker(5 * time.Second)
	defer tick.Stop()
	leader := false
	var lastIngest, lastSample, lastGitHub, lastSnap, lastPrune, lastCap time.Time
	run := func(name string, every time.Duration, last *time.Time, fn func(context.Context) error) {
		if time.Since(*last) < every {
			return
		}
		*last = time.Now()
		jctx, cancel := context.WithTimeout(ctx, 30*time.Second)
		defer cancel()
		if err := fn(jctx); err != nil {
			log.Warn("leader job failed", "job", name, "err", err)
		}
	}
	for {
		select {
		case <-ctx.Done():
			return
		case <-tick.C:
		}
		lctx, cancel := context.WithTimeout(ctx, 3*time.Second)
		ok, err := st.TryLead(lctx, me, 15*time.Second)
		cancel()
		if err != nil {
			log.Warn("leader lease", "err", err)
			ok = false
		}
		if ok != leader {
			log.Info("leadership changed", "leader", ok)
			if ok {
				in.Reset()
				lastGitHub, lastSnap = time.Time{}, time.Now().Add(-9*time.Minute)
			}
		}
		leader = ok
		if ok {
			srv.Metrics.Leader.Set(1)
		} else {
			srv.Metrics.Leader.Set(0)
			continue
		}
		run("ingest", 5*time.Second, &lastIngest, in.Run)
		run("sample", time.Minute, &lastSample, st.SampleXacts)
		run("github", 10*time.Minute, &lastGitHub, func(c context.Context) error { return gh.Sync(c, st) })
		run("snapshot", 10*time.Minute, &lastSnap, func(c context.Context) error {
			snap, good := srv.Snapshot(c)
			if !good {
				return errors.New("live data degraded; keeping the previous snapshot")
			}
			b, err := json.Marshal(snap)
			if err != nil {
				return err
			}
			if len(b) > 900<<10 {
				return errors.New("snapshot too large")
			}
			return k.PatchConfigMapData(c, snapNS, snapCM, map[string]string{"snapshot.json": string(b)})
		})
		run("prune", time.Hour, &lastPrune, st.Prune)
		run("cap", time.Minute, &lastCap, func(c context.Context) error { return st.CapRequests(c, maxRows) })
	}
}

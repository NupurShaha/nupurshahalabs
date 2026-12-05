package api

import (
	"context"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/prometheus/client_golang/prometheus"

	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/sanitize"
	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/store"
)

type Metrics struct {
	Requests *prometheus.CounterVec
	Duration *prometheus.HistogramVec
	Cache    *prometheus.CounterVec
	Upstream *prometheus.CounterVec
	Chaos    *prometheus.CounterVec
	Dropped  prometheus.Counter
	Leader   prometheus.Gauge
}

func NewMetrics(reg prometheus.Registerer) *Metrics {
	m := &Metrics{
		Requests: prometheus.NewCounterVec(prometheus.CounterOpts{
			Name: "gateway_http_requests_total", Help: "Requests served, by route and status code.",
		}, []string{"route", "code"}),
		Duration: prometheus.NewHistogramVec(prometheus.HistogramOpts{
			Name: "gateway_http_request_duration_seconds", Help: "Time to answer, by route.",
			Buckets: []float64{.001, .0025, .005, .01, .025, .05, .1, .25, .5, 1, 2.5},
		}, []string{"route"}),
		Cache: prometheus.NewCounterVec(prometheus.CounterOpts{
			Name: "gateway_cache_results_total", Help: "Cache results per live endpoint: hit, miss (one upstream refresh) or stale.",
		}, []string{"route", "result"}),
		Upstream: prometheus.NewCounterVec(prometheus.CounterOpts{
			Name: "gateway_upstream_calls_total", Help: "Calls to upstream sources, by source and result.",
		}, []string{"source", "result"}),
		Chaos: prometheus.NewCounterVec(prometheus.CounterOpts{
			Name: "gateway_chaos_requests_total", Help: "Chaos button presses, by outcome.",
		}, []string{"result"}),
		Dropped: prometheus.NewCounter(prometheus.CounterOpts{
			Name: "gateway_request_log_dropped_total", Help: "Request log rows dropped because the buffer was full.",
		}),
		Leader: prometheus.NewGauge(prometheus.GaugeOpts{
			Name: "gateway_leader", Help: "1 while this replica holds the leader lease.",
		}),
	}
	reg.MustRegister(m.Requests, m.Duration, m.Cache, m.Upstream, m.Chaos, m.Dropped, m.Leader)
	return m
}

type recorder struct {
	http.ResponseWriter
	code int
}

func (r *recorder) WriteHeader(code int) {
	r.code = code
	r.ResponseWriter.WriteHeader(code)
}

// middleware adds security headers, recovers from panics, records metrics and the request log
// row. It never logs IPs, user agents, query strings or bodies.
func (s *Server) middleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		h := w.Header()
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Cross-Origin-Resource-Policy", "same-origin")
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
		rec := &recorder{ResponseWriter: w, code: http.StatusOK}
		defer func() {
			if p := recover(); p != nil {
				s.Log.Error("panic", "route", r.Pattern, "panic", p)
				writeJSON(rec, http.StatusInternalServerError, "no-store", map[string]string{"error": "internal"})
			}
			route := r.Pattern
			if route == "" || route == "/" {
				route = "other"
			}
			took := time.Since(start)
			s.Metrics.Requests.WithLabelValues(route, strconv.Itoa(rec.code)).Inc()
			s.Metrics.Duration.WithLabelValues(route).Observe(took.Seconds())
			// The recorded path is the matched pattern's, never the raw URL: the mux also answers
			// an uncleaned path such as /api/live/x/../cluster with a redirect under the real
			// pattern, and the raw path would carry the visitor's text.
			path := sanitize.Hidden
			if _, p, ok := strings.Cut(route, " "); ok {
				path = p
			}
			s.record(store.Request{
				TS:     start,
				Source: "api",
				Method: sanitize.Method(r.Method),
				Path:   sanitize.Path(path, rec.code),
				Status: rec.code,
				Ms:     float64(took.Microseconds()) / 1000,
				Colo:   sanitize.Colo(r.Header.Get("Cf-Ray")),
			})
		}()
		next.ServeHTTP(rec, r)
	})
}

func (s *Server) record(r store.Request) {
	select {
	case s.reqs <- r:
	default:
		s.Metrics.Dropped.Inc()
	}
}

// RunRecorder writes the gateway's own request rows in batches every two seconds.
func (s *Server) RunRecorder(ctx context.Context) {
	t := time.NewTicker(2 * time.Second)
	defer t.Stop()
	var batch []store.Request
	flush := func() {
		if len(batch) == 0 {
			return
		}
		wctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)
		defer cancel()
		if err := s.Store.InsertRequests(wctx, batch); err != nil {
			s.Log.Warn("request log write", "err", err, "rows", len(batch))
		}
		batch = batch[:0]
	}
	for {
		select {
		case r := <-s.reqs:
			if len(batch) < 500 {
				batch = append(batch, r)
			}
		case <-t.C:
			flush()
		case <-ctx.Done():
			flush()
			return
		}
	}
}

// bucket is a global token bucket: rate tokens a second, up to burst.
type bucket struct {
	mu     sync.Mutex
	rate   float64
	burst  float64
	tokens float64
	last   time.Time
}

func newBucket(rate, burst float64) *bucket {
	return &bucket{rate: rate, burst: burst, tokens: burst, last: time.Now()}
}

func (b *bucket) take() bool {
	b.mu.Lock()
	defer b.mu.Unlock()
	now := time.Now()
	b.tokens = min(b.burst, b.tokens+now.Sub(b.last).Seconds()*b.rate)
	b.last = now
	if b.tokens < 1 {
		return false
	}
	b.tokens--
	return true
}

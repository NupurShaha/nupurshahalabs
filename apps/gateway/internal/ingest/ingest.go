// Package ingest turns the site's nginx access log into rows in the request log.
//
// nginx writes one JSON object per request (apps/web/nginx/default.conf, format site_json) with
// no client IP and no user agent. The leader reads each web pod's log through the Kubernetes API
// every few seconds, sanitises every field and stores it.
package ingest

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"log/slog"
	"strconv"
	"strings"
	"time"

	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/kube"
	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/sanitize"
	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/store"
)

// line is the site_json log format. Unknown fields are ignored.
type line struct {
	T   string `json:"t"`   // $msec, seconds with millisecond fraction
	M   string `json:"m"`   // $request_method
	P   string `json:"p"`   // $request_uri, query string dropped below
	S   int    `json:"s"`   // $status
	RT  string `json:"rt"`  // $request_time, seconds
	Ray string `json:"ray"` // $http_cf_ray, for the edge city only
}

// Parse reads "<api-server timestamp> <json>" lines from one pod's log. Lines that are not
// access log JSON (nginx notices on stderr, for example) are skipped. It returns the requests
// and the timestamp of the last line read.
func Parse(pod string, log []byte) ([]store.Request, time.Time) {
	var out []store.Request
	var last time.Time
	sc := bufio.NewScanner(bytes.NewReader(log))
	sc.Buffer(make([]byte, 0, 64<<10), 64<<10)
	for sc.Scan() {
		ts, rest, ok := strings.Cut(sc.Text(), " ")
		if !ok {
			continue
		}
		at, err := time.Parse(time.RFC3339Nano, ts)
		if err != nil {
			continue
		}
		last = at
		if !strings.HasPrefix(rest, "{") {
			continue
		}
		var l line
		if json.Unmarshal([]byte(rest), &l) != nil || l.S < 100 || l.S > 599 {
			continue
		}
		when := at
		if sec, err := strconv.ParseFloat(l.T, 64); err == nil && sec > 1e9 {
			when = time.UnixMilli(int64(sec * 1000))
		}
		rt, _ := strconv.ParseFloat(l.RT, 64)
		if rt < 0 || rt > 600 {
			rt = 0
		}
		out = append(out, store.Request{
			TS:     when,
			Source: "site",
			Method: sanitize.Method(l.M),
			Path:   sanitize.Path(l.P, l.S),
			Status: l.S,
			Ms:     rt * 1000,
			Colo:   sanitize.Colo(l.Ray),
			Origin: pod + "@" + ts,
		})
	}
	return out, last
}

// Ingester remembers how far it has read each pod.
type Ingester struct {
	Kube      *kube.Client
	Store     *store.Store
	Namespace string
	Selector  string
	Container string
	Log       *slog.Logger

	cursor map[string]time.Time
	floor  time.Time
}

// Reset forgets the cursors; the next Run resumes from the newest stored row. Called when this
// replica becomes the leader.
func (in *Ingester) Reset() { in.cursor, in.floor = nil, time.Time{} }

// Run reads new log lines from every web pod once.
func (in *Ingester) Run(ctx context.Context) error {
	if in.cursor == nil {
		in.cursor = map[string]time.Time{}
		last, err := in.Store.LastLogTime(ctx)
		if err != nil {
			return err
		}
		in.floor = time.Now().Add(-2 * time.Minute)
		if !last.IsZero() && last.After(in.floor.Add(-time.Hour)) {
			in.floor = last.Add(-5 * time.Second)
		}
	}
	pods, err := in.Kube.Pods(ctx, in.Namespace, in.Selector)
	if err != nil {
		return err
	}
	seen := map[string]bool{}
	for _, p := range pods {
		name := p.Metadata.Name
		if p.Status.Phase != "Running" && p.Metadata.DeletionTimestamp == nil {
			continue
		}
		seen[name] = true
		since, ok := in.cursor[name]
		if !ok {
			since = in.floor
		}
		// sinceTime has one-second resolution; lines read twice are dropped by the unique key.
		raw, err := in.Kube.PodLog(ctx, in.Namespace, name, in.Container, since.Add(-time.Second), 1<<20)
		if err != nil {
			in.Log.Warn("read pod log", "pod", name, "err", err)
			continue
		}
		reqs, last := Parse(name, raw)
		if err := in.Store.InsertRequests(ctx, reqs); err != nil {
			return err
		}
		if !last.IsZero() {
			in.cursor[name] = last
		} else if !ok {
			in.cursor[name] = since
		}
	}
	for name := range in.cursor {
		if !seen[name] {
			delete(in.cursor, name)
		}
	}
	return nil
}

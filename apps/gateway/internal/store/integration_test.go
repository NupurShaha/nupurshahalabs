//go:build integration

// Runs against a real Postgres behind PgBouncer, set up from deploy/apps/data:
//
//	APP_URL=postgres://site_app:...@pgb:6432/site STATS_URL=... ADMIN_URL=postgres://site_stats:...@pgb:6432/pgbouncer \
//	  go test -tags integration ./internal/store/
package store

import (
	"context"
	"os"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/model"
)

func open(t *testing.T) *Store {
	t.Helper()
	ctx := context.Background()
	s, err := Open(ctx, os.Getenv("APP_URL"), os.Getenv("STATS_URL"), os.Getenv("ADMIN_URL"), "site_app", "site")
	if err != nil {
		t.Fatal(err)
	}
	if err := s.Migrate(ctx); err != nil {
		t.Fatal("migrate:", err)
	}
	if err := s.Migrate(ctx); err != nil {
		t.Fatal("second migrate is not idempotent:", err)
	}
	return s
}

func TestIntegration(t *testing.T) {
	ctx := context.Background()
	s := open(t)
	defer s.Close()

	// Request log: duplicate origins are stored once.
	now := time.Now()
	var rs []Request
	for i := range 300 {
		st := 200
		if i%50 == 0 {
			st = 503
		}
		rs = append(rs, Request{TS: now.Add(-time.Duration(i) * 5 * time.Second), Source: "site", Method: "GET", Path: "/", Status: st, Ms: float64(i % 40), Colo: "BOM", Origin: "web-1@" + now.Add(-time.Duration(i)*time.Second).Format(time.RFC3339Nano)})
	}
	if err := s.InsertRequests(ctx, rs); err != nil {
		t.Fatal(err)
	}
	if err := s.InsertRequests(ctx, rs[:10]); err != nil {
		t.Fatal(err)
	}
	var n int
	_ = s.App.QueryRow(ctx, `SELECT count(*) FROM requests WHERE origin LIKE 'web-1@%'`).Scan(&n)
	if n != 300 {
		t.Fatalf("stored %d rows, want 300 (duplicates must be skipped)", n)
	}
	if err := s.InsertRequests(ctx, []Request{{TS: now, Source: "api", Method: "GET", Path: "/api/live/cluster", Status: 200, Ms: 1.5}, {TS: now, Source: "api", Method: "GET", Path: "/api/live/cluster", Status: 200, Ms: 1.5}}); err != nil {
		t.Fatal("api rows without origin:", err)
	}

	tr, err := s.Traffic(ctx, 99.9)
	if err != nil {
		t.Fatal("traffic:", err)
	}
	if len(tr.RPM) != 30 || len(tr.Recent) != 14 || tr.P95Ms == 0 || tr.ErrorRatePct == 0 || tr.Budget.TotalMin != 43.2 || tr.Budget.UsedMin == 0 {
		t.Fatalf("traffic looks wrong: %+v", tr)
	}
	t.Logf("traffic: p95 %d p99 %d err %.2f%% budget %+v rpm tail %v", tr.P95Ms, tr.P99Ms, tr.ErrorRatePct, tr.Budget, tr.RPM[25:])

	// Generate enough identical statements for pg_stat_statements to list them (calls >= 10).
	for range 12 {
		if _, err := s.Traffic(ctx, 99.9); err != nil {
			t.Fatal(err)
		}
	}
	if err := s.SampleXacts(ctx); err != nil {
		t.Fatal("sample:", err)
	}
	d, err := s.Data(ctx)
	if err != nil {
		t.Fatal("data:", err)
	}
	if len(d.TPS) != 30 || d.SizeMB == 0 || d.Pool.Size != 20 || len(d.Queries) == 0 {
		t.Fatalf("data looks wrong: %+v", d)
	}
	for _, q := range d.Queries {
		if strings.Contains(q.Shape, "'") {
			t.Fatalf("literal leaked: %q", q.Shape)
		}
	}
	t.Logf("data: pool %+v hit %.1f size %dMB queries %d first %q", d.Pool, d.CacheHitPct, d.SizeMB, len(d.Queries), d.Queries[0].Shape)

	// The stats role is read-only.
	if _, err := s.Stats.Exec(ctx, `CREATE TABLE nope (id int)`); err == nil {
		t.Fatal("stats role could create a table")
	}
	if _, err := s.Stats.Exec(ctx, `DELETE FROM requests`); err == nil {
		t.Fatal("stats role could delete rows")
	}

	// Leader lease: one holder at a time.
	if ok, err := s.TryLead(ctx, "a", 2*time.Second); !ok || err != nil {
		t.Fatalf("a could not lead: %v %v", ok, err)
	}
	if ok, _ := s.TryLead(ctx, "b", 2*time.Second); ok {
		t.Fatal("b took a live lease")
	}
	time.Sleep(2500 * time.Millisecond)
	if ok, _ := s.TryLead(ctx, "b", 2*time.Second); !ok {
		t.Fatal("b could not take an expired lease")
	}

	// Chaos lock: 50 concurrent presses, exactly one wins.
	if _, err := s.App.Exec(ctx, `UPDATE chaos_lock SET next_allowed = 'epoch'`); err != nil {
		t.Fatal(err)
	}
	var wins atomic.Int32
	var wg sync.WaitGroup
	for range 50 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			won, next, err := s.ChaosAcquire(ctx, 10*time.Minute)
			if err != nil {
				t.Error(err)
				return
			}
			if won {
				wins.Add(1)
			}
			if time.Until(next) < 9*time.Minute {
				t.Errorf("next allowed too soon: %v", next)
			}
		}()
	}
	wg.Wait()
	if wins.Load() != 1 {
		t.Fatalf("%d concurrent presses won the lock, want 1", wins.Load())
	}
	if err := s.Prune(ctx); err != nil {
		t.Fatal(err)
	}

	// The row cap keeps the newest rows and is a no-op under the cap.
	var before, after, newest, newestAfter int64
	if err := s.App.QueryRow(ctx, `SELECT count(*), coalesce(max(id), 0) FROM requests`).Scan(&before, &newest); err != nil {
		t.Fatal(err)
	}
	if err := s.CapRequests(ctx, before+10); err != nil {
		t.Fatal("cap above count:", err)
	}
	if err := s.App.QueryRow(ctx, `SELECT count(*) FROM requests`).Scan(&after); err != nil || after != before {
		t.Fatalf("cap above count deleted rows: %d -> %d (%v)", before, after, err)
	}
	if before > 1 {
		if err := s.CapRequests(ctx, 1); err != nil {
			t.Fatal("cap to 1:", err)
		}
		if err := s.App.QueryRow(ctx, `SELECT count(*), max(id) FROM requests`).Scan(&after, &newestAfter); err != nil {
			t.Fatal(err)
		}
		if after != 1 || newestAfter != newest {
			t.Fatalf("cap to 1 left %d rows, newest %d, want 1 row with id %d", after, newestAfter, newest)
		}
	}

	// CI runs: stages round-trip through jsonb, and a run is stored once.
	synced := now.Add(-time.Minute)
	run := CIRun{ID: 9000000001, Workflow: "web", SHA: "abc1234", Message: "test run", Committed: now.Add(-5 * time.Minute),
		Started: now.Add(-4 * time.Minute), Result: "ok", Deployed: true, SyncedAt: &synced,
		Stages: []model.Stage{{Name: "build", Seconds: 42, Result: "ok"}, {Name: "scan", Seconds: 7, Result: "ok"}}}
	for range 2 {
		if err := s.InsertRun(ctx, run); err != nil {
			t.Fatal("insert run:", err)
		}
	}
	known, err := s.KnownRuns(ctx)
	if err != nil || !known[run.ID] {
		t.Fatalf("run not known after insert: %v", err)
	}
	runs, err := s.Runs(ctx)
	if err != nil {
		t.Fatal(err)
	}
	var got *CIRun
	for i := range runs {
		if runs[i].ID == run.ID {
			if got != nil {
				t.Fatal("run stored twice")
			}
			got = &runs[i]
		}
	}
	if got == nil || len(got.Stages) != 2 || got.Stages[0] != run.Stages[0] || got.Stages[1] != run.Stages[1] {
		t.Fatalf("stages did not round-trip: %+v", got)
	}
	if _, err := s.App.Exec(ctx, `DELETE FROM ci_runs WHERE id = $1`, run.ID); err != nil {
		t.Fatal(err)
	}
}

// Package store is the gateway's Postgres side. It owns three things:
//
//   - the site's small real workload: every request (site pages from the nginx log and the
//     gateway's own API calls) is a row in `requests`, without IPs or user agents;
//   - coordination between gateway replicas: a leader lease row and the global chaos lock row;
//   - read-only statistics (pg_stat_database, pg_stat_statements, PgBouncer SHOW POOLS) through
//     a separate stats role.
package store

import (
	"context"
	"errors"
	"fmt"
	"math"
	"strconv"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/model"
	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/sanitize"
)

type Store struct {
	App      *pgxpool.Pool // owner of the site's tables, through PgBouncer
	Stats    *pgxpool.Pool // read-only, pg_read_all_stats, through PgBouncer
	AdminURL string        // PgBouncer admin console as a stats_user
	AppRole  string        // role whose statements are shown on the Database tab
	PoolDB   string        // PgBouncer database name to report
}

func Open(ctx context.Context, appURL, statsURL, adminURL, appRole, poolDB string) (*Store, error) {
	mk := func(u string, max int32) (*pgxpool.Pool, error) {
		cfg, err := pgxpool.ParseConfig(u)
		if err != nil {
			return nil, err
		}
		cfg.MaxConns = max
		cfg.MinConns = 0
		cfg.MaxConnIdleTime = 2 * time.Minute
		// PgBouncer runs in transaction mode; unnamed statements work with it.
		cfg.ConnConfig.DefaultQueryExecMode = pgx.QueryExecModeExec
		return pgxpool.NewWithConfig(ctx, cfg)
	}
	app, err := mk(appURL, 4)
	if err != nil {
		return nil, fmt.Errorf("app pool: %w", err)
	}
	stats, err := mk(statsURL, 2)
	if err != nil {
		app.Close()
		return nil, fmt.Errorf("stats pool: %w", err)
	}
	return &Store{App: app, Stats: stats, AdminURL: adminURL, AppRole: appRole, PoolDB: poolDB}, nil
}

func (s *Store) Close() {
	s.App.Close()
	s.Stats.Close()
}

const schema = `
CREATE TABLE IF NOT EXISTS requests (
  id      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ts      timestamptz NOT NULL,
  source  text NOT NULL,
  method  text NOT NULL,
  path    text NOT NULL,
  status  smallint NOT NULL,
  ms      real NOT NULL,
  colo    text NOT NULL DEFAULT '',
  origin  text UNIQUE
);
CREATE INDEX IF NOT EXISTS requests_ts ON requests (ts);
CREATE TABLE IF NOT EXISTS leader (
  id     int PRIMARY KEY CHECK (id = 1),
  holder text NOT NULL,
  until  timestamptz NOT NULL
);
INSERT INTO leader VALUES (1, '', 'epoch') ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS chaos_lock (
  id           int PRIMARY KEY CHECK (id = 1),
  next_allowed timestamptz NOT NULL,
  pod          text NOT NULL DEFAULT '',
  at           timestamptz
);
INSERT INTO chaos_lock VALUES (1, 'epoch', '', NULL) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS db_samples (
  ts     timestamptz PRIMARY KEY,
  xacts  bigint NOT NULL
);
CREATE TABLE IF NOT EXISTS ci_runs (
  id          bigint PRIMARY KEY,
  workflow    text NOT NULL,
  sha         text NOT NULL,
  message     text NOT NULL,
  committed   timestamptz NOT NULL,
  started     timestamptz NOT NULL,
  result      text NOT NULL,
  scan_failed boolean NOT NULL,
  deployed    boolean NOT NULL,
  synced_at   timestamptz,
  stages      jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS ci_runs_started ON ci_runs (started);
`

// Migrate creates the tables if they are missing. It is idempotent and runs at every start.
func (s *Store) Migrate(ctx context.Context) error {
	_, err := s.App.Exec(ctx, schema)
	return err
}

// --- coordination -----------------------------------------------------------------------

// TryLead takes or renews the leader lease. It returns true while this replica holds it.
func (s *Store) TryLead(ctx context.Context, me string, ttl time.Duration) (bool, error) {
	var holder string
	err := s.App.QueryRow(ctx,
		`UPDATE leader SET holder = $1, until = now() + $2::interval
		 WHERE id = 1 AND (holder = $1 OR until < now()) RETURNING holder`,
		me, fmt.Sprintf("%d milliseconds", ttl.Milliseconds())).Scan(&holder)
	if errors.Is(err, pgx.ErrNoRows) {
		return false, nil
	}
	return err == nil && holder == me, err
}

// ChaosNext reads when the next chaos run is allowed.
func (s *Store) ChaosNext(ctx context.Context) (time.Time, error) {
	var t time.Time
	err := s.App.QueryRow(ctx, `SELECT next_allowed FROM chaos_lock WHERE id = 1`).Scan(&t)
	return t, err
}

// ChaosAcquire takes the global lock for window. Only one caller can win per window, across
// every replica, because the check and the update are one statement.
func (s *Store) ChaosAcquire(ctx context.Context, window time.Duration) (bool, time.Time, error) {
	var next time.Time
	err := s.App.QueryRow(ctx,
		`UPDATE chaos_lock SET next_allowed = now() + $1::interval, at = now()
		 WHERE id = 1 AND next_allowed <= now() RETURNING next_allowed`,
		fmt.Sprintf("%d seconds", int(window.Seconds()))).Scan(&next)
	if errors.Is(err, pgx.ErrNoRows) {
		n, err := s.ChaosNext(ctx)
		return false, n, err
	}
	return err == nil, next, err
}

// ChaosRecord stores which pod the run deleted.
func (s *Store) ChaosRecord(ctx context.Context, pod string) error {
	_, err := s.App.Exec(ctx, `UPDATE chaos_lock SET pod = $1 WHERE id = 1`, pod)
	return err
}

// --- the request log --------------------------------------------------------------------

// Request is one sanitised request. Origin is a unique key for log lines (pod and log time) so
// that a line read twice is stored once; it is empty for the gateway's own requests.
type Request struct {
	TS     time.Time
	Source string
	Method string
	Path   string
	Status int
	Ms     float64
	Colo   string
	Origin string
}

// InsertRequests stores a batch, skipping lines already stored.
func (s *Store) InsertRequests(ctx context.Context, rs []Request) error {
	if len(rs) == 0 {
		return nil
	}
	b := &pgx.Batch{}
	for _, r := range rs {
		var origin *string
		if r.Origin != "" {
			o := r.Origin
			origin = &o
		}
		b.Queue(`INSERT INTO requests (ts, source, method, path, status, ms, colo, origin)
		         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (origin) DO NOTHING`,
			r.TS, r.Source, r.Method, r.Path, r.Status, r.Ms, r.Colo, origin)
	}
	return s.App.SendBatch(ctx, b).Close()
}

// LastLogTime is where log ingestion resumes after a leader change.
func (s *Store) LastLogTime(ctx context.Context) (time.Time, error) {
	var t *time.Time
	err := s.App.QueryRow(ctx, `SELECT max(ts) FROM requests WHERE source = 'site'`).Scan(&t)
	if err != nil || t == nil {
		return time.Time{}, err
	}
	return *t, nil
}

// Prune deletes rows the console no longer needs.
func (s *Store) Prune(ctx context.Context) error {
	_, err := s.App.Exec(ctx, `DELETE FROM requests WHERE ts < now() - interval '35 days'`)
	if err == nil {
		_, err = s.App.Exec(ctx, `DELETE FROM db_samples WHERE ts < now() - interval '2 hours'`)
	}
	return err
}

// CapRequests keeps at most max rows in the request log by deleting the oldest (lowest id). Every
// page view becomes a row, so a flood could otherwise fill the database volume long before the
// hourly age-based prune runs. With fewer than max rows the subquery is NULL and nothing goes.
func (s *Store) CapRequests(ctx context.Context, max int64) error {
	if max <= 0 {
		return nil
	}
	_, err := s.App.Exec(ctx, `
		DELETE FROM requests
		WHERE id <= (SELECT id FROM requests ORDER BY id DESC OFFSET $1 LIMIT 1)`, max)
	return err
}

// Traffic builds the Traffic tab from the request log.
func (s *Store) Traffic(ctx context.Context, sloPct float64) (model.Traffic, error) {
	t := model.Traffic{RPM: make([]int, 0, 30), Recent: []model.RequestLine{}}
	rows, err := s.App.Query(ctx, `
		SELECT count(r.id) FROM generate_series(
		  date_trunc('minute', now()) - interval '29 minutes', date_trunc('minute', now()), interval '1 minute') AS m
		LEFT JOIN requests r ON r.ts >= m AND r.ts < m + interval '1 minute'
		GROUP BY m ORDER BY m`)
	if err != nil {
		return t, err
	}
	for rows.Next() {
		var n int
		if err := rows.Scan(&n); err != nil {
			rows.Close()
			return t, err
		}
		t.RPM = append(t.RPM, n)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return t, err
	}

	// Latency and the 5xx rate cover the last hour, as the console labels them.
	var p95, p99 float64
	var total, bad int64
	if err := s.App.QueryRow(ctx, `
		SELECT coalesce(percentile_cont(0.95) WITHIN GROUP (ORDER BY ms), 0),
		       coalesce(percentile_cont(0.99) WITHIN GROUP (ORDER BY ms), 0),
		       count(*), count(*) FILTER (WHERE status >= 500)
		FROM requests WHERE ts > now() - interval '1 hour'`).Scan(&p95, &p99, &total, &bad); err != nil {
		return t, err
	}
	t.P95Ms, t.P99Ms = int(math.Ceil(p95)), int(math.Ceil(p99))
	if total > 0 {
		t.ErrorRatePct = math.Round(float64(bad)/float64(total)*10000) / 100
	}

	// A minute is bad when more than 1% of its requests were 5xx (docs/adr/0004).
	var badMin int64
	if err := s.App.QueryRow(ctx, `
		SELECT count(*) FROM (
		  SELECT count(*) AS n, count(*) FILTER (WHERE status >= 500) AS b
		  FROM requests WHERE ts > now() - interval '30 days' GROUP BY date_trunc('minute', ts)
		) m WHERE b::float8 / n > 0.01`).Scan(&badMin); err != nil {
		return t, err
	}
	t.Budget = model.Budget{
		SLOPct:   sloPct,
		UsedMin:  float64(badMin),
		TotalMin: math.Round(30*24*60*(1-sloPct/100)*10) / 10,
	}

	rows, err = s.App.Query(ctx, `SELECT ts, method, path, status, ms, colo FROM requests ORDER BY ts DESC LIMIT 14`)
	if err != nil {
		return t, err
	}
	defer rows.Close()
	for rows.Next() {
		var r model.RequestLine
		var ts time.Time
		var ms float32
		var status int16
		if err := rows.Scan(&ts, &r.Method, &r.Path, &status, &ms, &r.Colo); err != nil {
			return t, err
		}
		r.TS, r.Status, r.Ms = ts.UnixMilli(), int(status), int(math.Round(float64(ms)))
		// Stored values were sanitised on the way in; check again on the way out.
		r.Method = sanitize.Method(r.Method)
		if r.Path != sanitize.Hidden {
			r.Path = sanitize.Path(r.Path, r.Status)
		}
		r.Colo = sanitize.Colo("x-" + r.Colo)
		t.Recent = append(t.Recent, r)
	}
	return t, rows.Err()
}

// --- database statistics ------------------------------------------------------------------

// SampleXacts records the database's transaction counter. The leader calls it once a minute,
// and the Database tab turns the samples into transactions per second.
func (s *Store) SampleXacts(ctx context.Context) error {
	_, err := s.App.Exec(ctx, `
		INSERT INTO db_samples (ts, xacts)
		SELECT date_trunc('minute', now()), xact_commit + xact_rollback
		FROM pg_stat_database WHERE datname = current_database()
		ON CONFLICT (ts) DO UPDATE SET xacts = excluded.xacts`)
	return err
}

func (s *Store) Data(ctx context.Context) (model.Data, error) {
	d := model.Data{TPS: make([]float64, 0, 30), Queries: []model.Query{}}

	var hit, read, size int64
	if err := s.Stats.QueryRow(ctx, `
		SELECT blks_hit, blks_read, pg_database_size(datname)
		FROM pg_stat_database WHERE datname = current_database()`).Scan(&hit, &read, &size); err != nil {
		return d, err
	}
	if hit+read > 0 {
		d.CacheHitPct = math.Round(float64(hit)/float64(hit+read)*1000) / 10
	}
	d.SizeMB = int64(math.Round(float64(size) / (1 << 20)))

	rows, err := s.App.Query(ctx, `
		SELECT m, x.xacts FROM generate_series(
		  date_trunc('minute', now()) - interval '30 minutes', date_trunc('minute', now()), interval '1 minute') AS m
		LEFT JOIN db_samples x ON x.ts = m ORDER BY m`)
	if err != nil {
		return d, err
	}
	slots := []*int64{}
	for rows.Next() {
		var m time.Time
		var x *int64
		if err := rows.Scan(&m, &x); err != nil {
			rows.Close()
			return d, err
		}
		slots = append(slots, x)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return d, err
	}
	d.TPS = xactsToTPS(slots)

	rows, err = s.Stats.Query(ctx, `
		SELECT s.query, s.mean_exec_time, s.calls
		FROM pg_stat_statements s JOIN pg_roles r ON r.oid = s.userid
		WHERE r.rolname = $1 AND s.toplevel AND s.calls >= 10
		  AND s.dbid = (SELECT oid FROM pg_database WHERE datname = current_database())
		ORDER BY s.mean_exec_time DESC LIMIT 25`, s.AppRole)
	if err != nil {
		return d, err
	}
	for rows.Next() {
		var q string
		var mean float64
		var calls int64
		if err := rows.Scan(&q, &mean, &calls); err != nil {
			rows.Close()
			return d, err
		}
		if shape, ok := sanitize.SQL(q); ok && len(d.Queries) < 5 {
			d.Queries = append(d.Queries, model.Query{Shape: shape, MeanMs: math.Round(mean*100) / 100, Calls: calls})
		}
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return d, err
	}

	pool, err := s.pool(ctx)
	if err != nil {
		return d, err
	}
	d.Pool = pool
	return d, nil
}

// pool reads PgBouncer's admin console (SHOW DATABASES and SHOW POOLS). The console only
// speaks the simple query protocol.
func (s *Store) pool(ctx context.Context) (model.Pool, error) {
	var p model.Pool
	cfg, err := pgx.ParseConfig(s.AdminURL)
	if err != nil {
		return p, err
	}
	cfg.DefaultQueryExecMode = pgx.QueryExecModeSimpleProtocol
	conn, err := pgx.ConnectConfig(ctx, cfg)
	if err != nil {
		return p, err
	}
	defer conn.Close(context.WithoutCancel(ctx))

	find := func(sql, col string, each func(map[string]string)) error {
		rows, err := conn.Query(ctx, sql)
		if err != nil {
			return err
		}
		defer rows.Close()
		names := []string{}
		for _, f := range rows.FieldDescriptions() {
			names = append(names, f.Name)
		}
		for rows.Next() {
			vals, err := rows.Values()
			if err != nil {
				return err
			}
			m := map[string]string{}
			for i, v := range vals {
				if i < len(names) {
					m[names[i]] = fmt.Sprint(v)
				}
			}
			if m[col] == s.PoolDB {
				each(m)
			}
		}
		return rows.Err()
	}
	num := func(m map[string]string, k string) int {
		n, _ := strconv.Atoi(m[k])
		return n
	}
	if err := find("SHOW DATABASES", "name", func(m map[string]string) { p.Size = num(m, "pool_size") }); err != nil {
		return p, err
	}
	if err := find("SHOW POOLS", "database", func(m map[string]string) {
		p.Busy += num(m, "sv_active")
		p.Idle += num(m, "sv_idle") + num(m, "sv_used")
	}); err != nil {
		return p, err
	}
	return p, nil
}

// xactsToTPS turns 31 per-minute counter samples (nil where a sample is missing) into 30
// transactions-per-second values. A minute without both of its samples, or where the counter
// went backwards (a database restart), reads 0.
func xactsToTPS(slots []*int64) []float64 {
	out := make([]float64, 0, 30)
	for i := 1; i < len(slots); i++ {
		v := 0.0
		if a, b := slots[i-1], slots[i]; a != nil && b != nil && *b >= *a {
			v = math.Round(float64(*b-*a)/60*10) / 10
		}
		out = append(out, v)
	}
	for len(out) < 30 {
		out = append([]float64{0}, out...)
	}
	return out[len(out)-30:]
}

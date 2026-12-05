package store

import (
	"context"
	"encoding/json"
	"time"

	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/model"
)

// CIRun is one finished workflow run on main, already sanitised.
type CIRun struct {
	ID         int64
	Workflow   string
	SHA        string
	Message    string
	Committed  time.Time
	Started    time.Time
	Result     string // ok or blocked
	ScanFailed bool
	Deployed   bool
	SyncedAt   *time.Time // when the deploy commit was pushed
	Stages     []model.Stage
}

// KnownRuns returns the IDs already stored, so finished runs are never fetched twice.
func (s *Store) KnownRuns(ctx context.Context) (map[int64]bool, error) {
	rows, err := s.App.Query(ctx, `SELECT id FROM ci_runs WHERE started > now() - interval '40 days'`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := map[int64]bool{}
	for rows.Next() {
		var id int64
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		out[id] = true
	}
	return out, rows.Err()
}

func (s *Store) InsertRun(ctx context.Context, r CIRun) error {
	stages, err := json.Marshal(r.Stages)
	if err != nil {
		return err
	}
	_, err = s.App.Exec(ctx, `
		INSERT INTO ci_runs (id, workflow, sha, message, committed, started, result, scan_failed, deployed, synced_at, stages)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb) ON CONFLICT (id) DO NOTHING`,
		// A string, not []byte: in QueryExecModeExec pgx sends []byte as bytea, which jsonb rejects.
		r.ID, r.Workflow, r.SHA, r.Message, r.Committed, r.Started, r.Result, r.ScanFailed, r.Deployed, r.SyncedAt, string(stages))
	return err
}

// Runs returns the runs of the last 30 days, newest first.
func (s *Store) Runs(ctx context.Context) ([]CIRun, error) {
	rows, err := s.App.Query(ctx, `
		SELECT id, workflow, sha, message, committed, started, result, scan_failed, deployed, synced_at, stages
		FROM ci_runs WHERE started > now() - interval '30 days' ORDER BY started DESC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []CIRun
	for rows.Next() {
		var r CIRun
		var stages []byte
		if err := rows.Scan(&r.ID, &r.Workflow, &r.SHA, &r.Message, &r.Committed, &r.Started,
			&r.Result, &r.ScanFailed, &r.Deployed, &r.SyncedAt, &stages); err != nil {
			return nil, err
		}
		if err := json.Unmarshal(stages, &r.Stages); err != nil {
			return nil, err
		}
		out = append(out, r)
	}
	return out, rows.Err()
}

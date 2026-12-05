// Package github reads finished workflow runs of this public repository without a token.
//
// The unauthenticated limit is 60 requests an hour per address, so only the leader calls it,
// every 10 minutes, and each finished run is fetched once and kept in Postgres.
package github

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/model"
	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/sanitize"
	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/store"
)

type Client struct {
	Repo      string   // owner/name
	Workflows []string // workflow file names
	HTTP      *http.Client
	Base      string // https://api.github.com, overridable in tests
	// MaxDetails caps job lookups per sync, to stay well inside the rate limit.
	MaxDetails int
}

type run struct {
	ID           int64     `json:"id"`
	HeadSHA      string    `json:"head_sha"`
	Conclusion   string    `json:"conclusion"`
	RunStartedAt time.Time `json:"run_started_at"`
	HeadCommit   struct {
		Message   string    `json:"message"`
		Timestamp time.Time `json:"timestamp"`
	} `json:"head_commit"`
}

type job struct {
	Name        string     `json:"name"`
	Conclusion  string     `json:"conclusion"`
	StartedAt   *time.Time `json:"started_at"`
	CompletedAt *time.Time `json:"completed_at"`
	Steps       []struct {
		Name       string `json:"name"`
		Conclusion string `json:"conclusion"`
	} `json:"steps"`
}

var errLimit = errors.New("github rate limit nearly used up")

func (c *Client) get(ctx context.Context, path string, out any) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, c.Base+path, nil)
	if err != nil {
		return err
	}
	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("X-GitHub-Api-Version", "2022-11-28")
	req.Header.Set("User-Agent", "nupurshahalabs-gateway")
	res, err := c.HTTP.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return fmt.Errorf("github: status %d", res.StatusCode)
	}
	if err := json.NewDecoder(io.LimitReader(res.Body, 4<<20)).Decode(out); err != nil {
		return err
	}
	if left, err := strconv.Atoi(res.Header.Get("X-RateLimit-Remaining")); err == nil && left < 10 {
		return errLimit
	}
	return nil
}

// Sync stores finished runs on main from the last 30 days that are not stored yet.
func (c *Client) Sync(ctx context.Context, st *store.Store) error {
	known, err := st.KnownRuns(ctx)
	if err != nil {
		return err
	}
	budget := c.MaxDetails
	cutoff := time.Now().Add(-30 * 24 * time.Hour)
	for _, wf := range c.Workflows {
		var list struct {
			Runs []run `json:"workflow_runs"`
		}
		q := url.Values{"branch": {"main"}, "status": {"completed"}, "per_page": {"20"}}
		if err := c.get(ctx, "/repos/"+c.Repo+"/actions/workflows/"+url.PathEscape(wf)+"/runs?"+q.Encode(), &list); err != nil {
			return err
		}
		for _, r := range list.Runs {
			if known[r.ID] || r.RunStartedAt.Before(cutoff) || r.Conclusion == "cancelled" || r.Conclusion == "skipped" {
				continue
			}
			if budget <= 0 {
				return nil
			}
			budget--
			var jobs struct {
				Jobs []job `json:"jobs"`
			}
			err := c.get(ctx, fmt.Sprintf("/repos/%s/actions/runs/%d/jobs?per_page=30", c.Repo, r.ID), &jobs)
			if err != nil && !errors.Is(err, errLimit) {
				return err
			}
			if ierr := st.InsertRun(ctx, toRun(wf, r, jobs.Jobs)); ierr != nil {
				return ierr
			}
			if err != nil {
				return nil // close to the rate limit: stop until the next sync
			}
		}
	}
	return nil
}

// stageOf maps a job name to a console stage. Matrix jobs ("Build and scan image (gateway)")
// map by prefix.
func stageOf(name string) string {
	switch {
	case strings.HasPrefix(name, "Lint"):
		return "build"
	case strings.HasPrefix(name, "Build and scan"):
		return "scan"
	case strings.HasPrefix(name, "Publish"):
		return "sign"
	case strings.HasPrefix(name, "Commit"):
		return "sync"
	}
	return ""
}

func toRun(wf string, r run, jobs []job) store.CIRun {
	order := []string{"build", "scan", "sign", "sync"}
	stages := map[string]*model.Stage{}
	for _, n := range order {
		stages[n] = &model.Stage{Name: n, Result: "skipped"}
	}
	out := store.CIRun{
		ID:        r.ID,
		Workflow:  strings.TrimSuffix(strings.TrimSuffix(wf, ".yml"), ".yaml"),
		SHA:       sanitize.SHA(r.HeadSHA),
		Message:   sanitize.Commit(r.HeadCommit.Message),
		Committed: r.HeadCommit.Timestamp,
		Started:   r.RunStartedAt,
	}
	if out.Committed.IsZero() {
		out.Committed = r.RunStartedAt
	}
	for _, j := range jobs {
		for _, s := range j.Steps {
			if strings.HasPrefix(s.Name, "Trivy") && s.Conclusion == "failure" {
				out.ScanFailed = true
			}
		}
		n := stageOf(j.Name)
		if n == "" {
			continue
		}
		st := stages[n]
		if j.StartedAt != nil && j.CompletedAt != nil {
			if sec := int64(j.CompletedAt.Sub(*j.StartedAt).Seconds()); sec > st.Seconds {
				st.Seconds = sec
			}
		}
		switch j.Conclusion {
		case "failure", "timed_out":
			st.Result = "failed"
		case "success":
			if st.Result != "failed" {
				st.Result = "ok"
			}
		}
		if n == "sync" && j.Conclusion == "success" && j.CompletedAt != nil {
			out.Deployed = true
			t := *j.CompletedAt
			out.SyncedAt = &t
		}
	}
	if out.ScanFailed {
		stages["scan"].Result = "failed"
	}
	for _, n := range order {
		out.Stages = append(out.Stages, *stages[n])
	}
	out.Result = "blocked"
	if r.Conclusion == "success" {
		out.Result = "ok"
	}
	return out
}

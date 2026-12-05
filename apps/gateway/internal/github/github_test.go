package github

import (
	"testing"
	"time"
)

func TestToRun(t *testing.T) {
	at := func(s string) *time.Time { v, _ := time.Parse(time.RFC3339, s); return &v }
	r := run{ID: 7, HeadSHA: "69a570a624de0000", Conclusion: "failure", RunStartedAt: *at("2026-12-04T10:00:00Z")}
	r.HeadCommit.Message = "chore: bump base image\n\nlong body"
	r.HeadCommit.Timestamp = *at("2026-12-04T09:59:00Z")
	jobs := []job{
		{Name: "Lint, typecheck and build", Conclusion: "success", StartedAt: at("2026-12-04T10:00:00Z"), CompletedAt: at("2026-12-04T10:02:00Z")},
		{Name: "Build and scan image", Conclusion: "failure", StartedAt: at("2026-12-04T10:02:00Z"), CompletedAt: at("2026-12-04T10:03:30Z"),
			Steps: []struct {
				Name       string `json:"name"`
				Conclusion string `json:"conclusion"`
			}{{Name: "Trivy scan", Conclusion: "failure"}}},
		{Name: "Publish, scan, sign", Conclusion: "skipped"},
		{Name: "Commit the new digest", Conclusion: "skipped"},
	}
	got := toRun("web.yml", r, jobs)
	if got.Workflow != "web" || got.SHA != "69a570a" || got.Message != "chore: bump base image" {
		t.Errorf("identity fields: %+v", got)
	}
	if !got.ScanFailed || got.Deployed || got.Result != "blocked" {
		t.Errorf("result fields: %+v", got)
	}
	want := []string{"build:120:ok", "scan:90:failed", "sign:0:skipped", "sync:0:skipped"}
	for i, s := range got.Stages {
		if g := s.Name + ":" + itoa(s.Seconds) + ":" + s.Result; g != want[i] {
			t.Errorf("stage %d = %s, want %s", i, g, want[i])
		}
	}
}

func itoa(n int64) string {
	if n == 0 {
		return "0"
	}
	s := ""
	for n > 0 {
		s = string(rune('0'+n%10)) + s
		n /= 10
	}
	return s
}

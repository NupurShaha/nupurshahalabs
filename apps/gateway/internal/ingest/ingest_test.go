package ingest

import (
	"strings"
	"testing"

	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/sanitize"
)

func TestParse(t *testing.T) {
	log := strings.Join([]string{
		`2026-12-04T10:00:00.100000000Z {"t":"1796378400.095","m":"GET","p":"/work?utm=x","s":200,"rt":"0.002","ray":"8f2c1a2b3c4d5e6f-BOM"}`,
		`2026-12-04T10:00:01.000000000Z {"t":"1796378401.000","m":"GET","p":"/you-are-rude","s":404,"rt":"0.000","ray":"8f2c-LHR"}`,
		`2026-12-04T10:00:02.000000000Z {"t":"1796378402.000","m":"PROPFIND","p":"/","s":405,"rt":"0.000","ray":"evil-<b>"}`,
		`2026-12-04T10:00:03.000000000Z 2026/12/04 10:00:03 [notice] 1#1: signal process started`,
		`2026-12-04T10:00:04.000000000Z {"t":"x","m":"GET","p":"/","s":9999,"rt":"0"}`,
		`not a log line`,
		`2026-12-04T10:00:05.000000000Z {"t":"1796378405.000","m":"HEAD","p":"/","s":200,"rt":"-1","ray":""}`,
	}, "\n")
	reqs, last := Parse("web-1", []byte(log))
	if len(reqs) != 4 {
		t.Fatalf("parsed %d requests, want 4: %+v", len(reqs), reqs)
	}
	if last.Format("15:04:05") != "10:00:05" {
		t.Errorf("last = %v", last)
	}
	r := reqs[0]
	if r.Path != "/work" || r.Status != 200 || r.Colo != "BOM" || r.Ms != 2 || r.Method != "GET" || r.Source != "site" {
		t.Errorf("first = %+v", r)
	}
	if r.Origin != "web-1@2026-12-04T10:00:00.100000000Z" {
		t.Errorf("origin = %q", r.Origin)
	}
	if reqs[1].Path != sanitize.Hidden || reqs[1].Colo != "LHR" {
		t.Errorf("404 path shown: %+v", reqs[1])
	}
	if reqs[2].Method != "OTHER" || reqs[2].Colo != "" || reqs[2].Path != sanitize.Hidden {
		t.Errorf("odd method not folded: %+v", reqs[2])
	}
	if reqs[3].Ms != 0 {
		t.Errorf("negative request time kept: %+v", reqs[3])
	}
}

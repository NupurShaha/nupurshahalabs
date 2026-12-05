package sanitize

import (
	"strings"
	"testing"
)

func TestTextRedactsInternals(t *testing.T) {
	aliases := map[string]string{"realnode": "a1-arm-01"}
	cases := []struct{ in, want string }{
		{`Readiness probe failed: Get "http://10.42.0.17:8080/healthz": dial tcp 10.42.0.17:8080: connect: connection refused`,
			`Readiness probe failed: Get "[url]": dial tcp [ip]: connect: connection refused`},
		{"Successfully assigned sandbox/demo-abc to realnode", "Successfully assigned sandbox/demo-abc to a1-arm-01"},
		{`Successfully pulled image "ghcr.io/nupurshaha/x-web:sha-0123456789ab@sha256:0123456789abcdef0123456789abcdef" in 1.2s`,
			`Successfully pulled image "x-web:sha-0123456789ab" in 1.2s`},
		{"lookup web.site.svc.cluster.local on 10.43.0.10:53: no such host", "lookup [host] on [ip]: no such host"},
		{"peer fe80::1ff:fe23:4567:890a unreachable", "peer [ip] unreachable"},
		{"dns 2001:4860:4860:0:0:0:0:8888 down", "dns [ip] down"},
		{"Started at 12:30:45 today", "Started at 12:30:45 today"},
		{"line one\nline\ttwo\x00three", "line one line two three"},
	}
	for _, c := range cases {
		if got := Text(c.in, 200, aliases); got != c.want {
			t.Errorf("Text(%q)\n got %q\nwant %q", c.in, got, c.want)
		}
	}
}

func TestTextCapsLength(t *testing.T) {
	got := Text(strings.Repeat("a", 500), 140, nil)
	if n := len([]rune(got)); n != 140 {
		t.Fatalf("length %d, want 140", n)
	}
}

func TestName(t *testing.T) {
	ok := []string{"web-7d9f6c-x2k4p", "postgres-0", "a"}
	bad := []string{"", "Web", "web_1", "-web", strings.Repeat("a", 64), "a b", "web;rm"}
	for _, s := range ok {
		if Name(s, "x") != s {
			t.Errorf("Name(%q) rejected", s)
		}
	}
	for _, s := range bad {
		if Name(s, "x") != "x" {
			t.Errorf("Name(%q) accepted", s)
		}
	}
}

func TestImage(t *testing.T) {
	cases := map[string]string{
		"ghcr.io/nupurshaha/nupurshahalabs-web:sha-69a570a624de@sha256:150a36814bd144115afeebd0ca5ed56d9ed2b92348cb5fae97dcb15b2649590b": "nupurshahalabs-web:sha-69a570a624de",
		"docker.io/library/postgres:18.7-alpine3.24@sha256:0115267ab5a509022df9319c77be365cef335adb71556c75f60f5360ee247e71":             "postgres:18.7-alpine3.24",
		"cloudflare/cloudflared:2026.11.2": "cloudflared:2026.11.2",
		"nginx":                            "nginx",
		"registry.local:5000/team/app:a-very-long-tag-that-goes-on": "app:a-very-long-tag-tha…",
		"evil/<script>:x": "image:x",
	}
	for in, want := range cases {
		if got := Image(in); got != want {
			t.Errorf("Image(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestColo(t *testing.T) {
	cases := map[string]string{
		"8f2c1a2b3c4d5e6f-BOM":  "BOM",
		"8f2c1a2b3c4d5e6f-bom":  "",
		"8f2c1a2b3c4d5e6f-BOMX": "",
		"nodash":                "",
		"x-<b>":                 "",
		"":                      "",
	}
	for in, want := range cases {
		if got := Colo(in); got != want {
			t.Errorf("Colo(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestMethod(t *testing.T) {
	for in, want := range map[string]string{"GET": "GET", "HEAD": "HEAD", "POST": "POST", "DELETE": "OTHER", "get": "OTHER", "": "OTHER"} {
		if got := Method(in); got != want {
			t.Errorf("Method(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestPath(t *testing.T) {
	cases := []struct {
		path   string
		status int
		want   string
	}{
		{"/", 200, "/"},
		{"/work/cs-01", 200, "/work/cs-01"},
		{"/_astro/index.Bx2k_9.css", 304, "/_astro/index.Bx2k_9.css"},
		{"/work?email=a@b.c", 200, "/work"},
		{"/work#x", 304, "/work"},
		{"/free-prize-at-scam.example/", 301, Hidden},
		{"/work", 302, Hidden},
		{"/you-are-an-idiot", 404, Hidden},
		{"/wp-login.php", 404, Hidden},
		{"/api/live/cluster", 500, Hidden},
		{"/a b", 200, Hidden},
		{"/<script>", 200, Hidden},
		{"//evil.example", 200, Hidden},
		{"relative", 200, Hidden},
		{"/" + strings.Repeat("a", 64), 200, Hidden},
		{"/", 101, Hidden},
	}
	for _, c := range cases {
		if got := Path(c.path, c.status); got != c.want {
			t.Errorf("Path(%q, %d) = %q, want %q", c.path, c.status, got, c.want)
		}
	}
}

func TestSQL(t *testing.T) {
	keep := map[string]string{
		"SELECT count(*)\n  FROM requests WHERE ts > $1":  "SELECT count(*) FROM requests WHERE ts > $1",
		"insert into requests (ts, path) values ($1, $2)": "insert into requests (ts, path) values ($1, $2)",
		"WITH m AS (SELECT 1) SELECT * FROM m":            "WITH m AS (SELECT 1) SELECT * FROM m",
	}
	for in, want := range keep {
		got, ok := SQL(in)
		if !ok || got != want {
			t.Errorf("SQL(%q) = %q, %v; want %q", in, got, ok, want)
		}
	}
	drop := []string{
		"ALTER ROLE app PASSWORD 'hunter2'",
		"SELECT 'secret'",
		"CREATE TABLE x (id int)",
		"SET search_path = public",
		"SELECT 1; DROP TABLE x",
		"DO $$ BEGIN END $$",
		"SELECT é",
		"",
	}
	for _, in := range drop {
		if got, ok := SQL(in); ok {
			t.Errorf("SQL(%q) kept as %q", in, got)
		}
	}
	long, ok := SQL("SELECT " + strings.Repeat("a, ", 100) + "b FROM t")
	if !ok || len([]rune(long)) != 120 {
		t.Errorf("long statement not capped: %d", len([]rune(long)))
	}
}

func TestWord(t *testing.T) {
	if Word("Synced", 24, "?") != "Synced" || Word("OutOfSync", 24, "?") != "OutOfSync" {
		t.Error("plain words rejected")
	}
	for _, bad := range []string{"", "<b>", "1abc", "x\ny"} {
		if Word(bad, 24, "?") != "?" {
			t.Errorf("Word(%q) accepted", bad)
		}
	}
}

func TestCommitAndSHA(t *testing.T) {
	if got := Commit("feat: live data\n\nBody with 10.0.0.1"); got != "feat: live data" {
		t.Errorf("Commit = %q", got)
	}
	if got := SHA("69a570a624de0000"); got != "69a570a" {
		t.Errorf("SHA = %q", got)
	}
	if SHA("XYZ1234") != "" || SHA("abc") != "" {
		t.Error("bad SHA accepted")
	}
}

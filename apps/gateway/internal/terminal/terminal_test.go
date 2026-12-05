package terminal

import (
	"strings"
	"testing"
)

func TestMatchAllowlist(t *testing.T) {
	for _, c := range Commands() {
		if Match(c) != c {
			t.Errorf("allowlisted %q not matched", c)
		}
	}
	same := map[string]string{
		"  kubectl   get pods  -n site ": GetPods,
		"kubectl\tget\tnodes":            GetNodes,
		"argocd app list\n":              AppList,
	}
	for in, want := range same {
		if got := Match(in); got != want {
			t.Errorf("Match(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestMatchRejects(t *testing.T) {
	bad := []string{
		"",
		"kubectl get pods -n kube-system",
		"kubectl get pods -n site; rm -rf /",
		"kubectl get pods -n site && whoami",
		"kubectl get pods -n site | cat",
		"kubectl get pods -n site $(id)",
		"kubectl get pods -n site `id`",
		"KUBECTL GET NODES",
		"kubectl delete pod web-1 -n site",
		"kubectl get secrets",
		"git log --oneline -300",
		"curl -s /api/health/../../etc/passwd",
		"curl http://example.com",
		"kubectl get pods -n web",
		"kubectl get nodes\x00",
		"kubectl get nodes​",
		strings.Repeat("a", 10000),
		"help",
		"whoami",
	}
	for _, in := range bad {
		if got := Match(in); got != "" {
			t.Errorf("Match(%q) = %q, want no match", in, got)
		}
	}
}

func TestNormalizeCaps(t *testing.T) {
	if n := len(Normalize(strings.Repeat("é", 500))); n > MaxInput {
		t.Fatalf("normalized length %d > %d", n, MaxInput)
	}
	if s := Normalize(strings.Repeat("é", 500)); !strings.HasPrefix(s, "é") || strings.ContainsRune(s, '�') {
		t.Fatalf("normalize broke a rune: %q", s)
	}
}

func TestTable(t *testing.T) {
	got := Table([][]string{{"NAME", "READY"}, {"web-1", "1/1"}})
	want := []string{"NAME    READY", "web-1   1/1"}
	if strings.Join(got, "|") != strings.Join(want, "|") {
		t.Fatalf("Table = %q, want %q", got, want)
	}
}

func TestAge(t *testing.T) {
	for sec, want := range map[int64]string{-5: "0s", 0: "0s", 59: "59s", 60: "1m", 3599: "59m", 3600: "1h", 86400: "1d", 864000: "10d"} {
		if got := Age(sec); got != want {
			t.Errorf("Age(%d) = %q, want %q", sec, got, want)
		}
	}
}

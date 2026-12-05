package api

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/prometheus/client_golang/prometheus"

	"github.com/NupurShaha/nupurshahalabs/apps/gateway/internal/model"
)

func testServer() http.Handler {
	s := New(Config{}, nil, nil, nil, nil, slog.New(slog.NewTextHandler(io.Discard, nil)), prometheus.NewRegistry())
	return s.Handler()
}

func do(h http.Handler, method, path, ctype, body string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	if ctype != "" {
		req.Header.Set("Content-Type", ctype)
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, req)
	return w
}

func TestTerminalRefusesUnknown(t *testing.T) {
	h := testServer()
	for _, cmd := range []string{"rm -rf /", "kubectl delete pod x", "kubectl get secrets -A", "whoami", "help"} {
		body, _ := json.Marshal(map[string]string{"cmd": cmd})
		w := do(h, "POST", "/api/live/terminal", "application/json", string(body))
		var r model.TerminalReply
		if err := json.Unmarshal(w.Body.Bytes(), &r); err != nil || w.Code != 200 || r.Kind != "refused" {
			t.Errorf("%q: code %d, body %s", cmd, w.Code, w.Body)
		}
		if strings.Contains(w.Body.String(), cmd) {
			t.Errorf("%q echoed back: %s", cmd, w.Body)
		}
	}
}

func TestBadBodies(t *testing.T) {
	h := testServer()
	cases := []struct{ ctype, body string }{
		{"text/plain", `{"cmd":"kubectl get nodes"}`},
		{"application/json", `{"cmd":"kubectl get nodes","x":1}`},
		{"application/json", `{"cmd":"kubectl get nodes"} {"cmd":"x"}`},
		{"application/json", `{"cmd":"` + strings.Repeat("a", MaxBody) + `"}`},
		{"application/json", `not json`},
	}
	for _, c := range cases {
		if w := do(h, "POST", "/api/live/terminal", c.ctype, c.body); w.Code != http.StatusBadRequest {
			t.Errorf("%s %.40q: code %d", c.ctype, c.body, w.Code)
		}
	}
	long := `{"token":"` + strings.Repeat("a", 2100) + `"}`
	if w := do(h, "POST", "/api/live/chaos", "application/json", long); w.Code != http.StatusBadRequest {
		t.Errorf("oversized chaos body: code %d", w.Code)
	}
}

func TestRoutesAndHeaders(t *testing.T) {
	h := testServer()
	w := do(h, "GET", "/api/live/../../etc/passwd", "", "")
	// The mux answers with a redirect to the cleaned path (which is not routed to the gateway)
	// or a 404; never content.
	if w.Code != http.StatusNotFound && w.Code != http.StatusTemporaryRedirect && w.Code != http.StatusMovedPermanently {
		t.Errorf("traversal: code %d", w.Code)
	}
	w = do(h, "GET", "/metrics", "", "")
	if w.Code != http.StatusNotFound {
		t.Errorf("/metrics on the public port: code %d", w.Code)
	}
	w = do(h, "DELETE", "/api/live/cluster", "", "")
	if w.Code != http.StatusNotFound {
		t.Errorf("DELETE: code %d", w.Code)
	}
	if w.Header().Get("X-Content-Type-Options") != "nosniff" {
		t.Error("missing nosniff")
	}
	if w := do(h, "GET", "/api/live/terminal", "", ""); w.Code != http.StatusNotFound {
		t.Errorf("GET terminal: code %d", w.Code)
	}
}

func TestBucket(t *testing.T) {
	b := newBucket(1, 3)
	n := 0
	for range 10 {
		if b.take() {
			n++
		}
	}
	if n != 3 {
		t.Fatalf("burst allowed %d, want 3", n)
	}
}

func TestRecordedPathIsNeverRaw(t *testing.T) {
	s := New(Config{}, nil, nil, nil, nil, slog.New(slog.NewTextHandler(io.Discard, nil)), prometheus.NewRegistry())
	h := s.Handler()
	for _, p := range []string{"/api/live/spam.example/../cluster", "/free-prize.example/", "/api/live/nope"} {
		do(h, "GET", p, "", "")
		select {
		case r := <-s.reqs:
			if strings.Contains(r.Path, "example") || strings.Contains(r.Path, "nope") {
				t.Errorf("%s recorded as %q", p, r.Path)
			}
		default:
			t.Errorf("%s not recorded", p)
		}
	}
}

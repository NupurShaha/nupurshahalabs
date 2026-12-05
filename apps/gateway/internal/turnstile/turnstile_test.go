package turnstile

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestAccept(t *testing.T) {
	ok := reply{Success: true, Hostname: "next.example.com", Action: "chaos"}
	if !Accept(ok, "next.example.com", "chaos") {
		t.Fatal("valid reply rejected")
	}
	for _, r := range []reply{
		{Success: false, Hostname: "next.example.com", Action: "chaos"},
		{Success: true, Hostname: "evil.example.com", Action: "chaos"},
		{Success: true, Hostname: "next.example.com", Action: "login"},
	} {
		if Accept(r, "next.example.com", "chaos") {
			t.Errorf("accepted %+v", r)
		}
	}
}

func TestVerify(t *testing.T) {
	var form string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_ = r.ParseForm()
		form = r.Form.Encode()
		_, _ = w.Write([]byte(`{"success":true,"hostname":"next.example.com","action":"chaos"}`))
	}))
	defer srv.Close()
	v := &Verifier{Secret: "s", Hostname: "next.example.com", Action: "chaos", Endpoint: srv.URL, HTTP: srv.Client()}
	if ok, err := v.Verify(context.Background(), "tok"); !ok || err != nil {
		t.Fatalf("Verify = %v, %v", ok, err)
	}
	if strings.Contains(form, "remoteip") {
		t.Error("visitor IP sent to siteverify")
	}
	if ok, _ := v.Verify(context.Background(), strings.Repeat("a", MaxToken+1)); ok {
		t.Error("oversized token accepted")
	}
	if ok, _ := (&Verifier{Hostname: "x", Action: "chaos", Endpoint: srv.URL, HTTP: srv.Client()}).Verify(context.Background(), "tok"); ok {
		t.Error("accepted with no secret configured")
	}
}

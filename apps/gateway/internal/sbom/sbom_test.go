package sbom

import (
	"encoding/base64"
	"testing"
)

func TestCount(t *testing.T) {
	st := `{"predicateType":"https://spdx.dev/Document","predicate":{"packages":[{"name":"a"},{"name":"b"},{}]}}`
	n, err := Count(base64.StdEncoding.EncodeToString([]byte(st)))
	if err != nil || n != 3 {
		t.Fatalf("Count = %d, %v", n, err)
	}
	other := `{"predicateType":"https://cosign.sigstore.dev/attestation/v1","predicate":{}}`
	if _, err := Count(base64.StdEncoding.EncodeToString([]byte(other))); err == nil {
		t.Fatal("non-SPDX predicate accepted")
	}
	if _, err := Count("!!"); err == nil {
		t.Fatal("bad base64 accepted")
	}
}

func TestDigestOf(t *testing.T) {
	id := "ghcr.io/nupurshaha/nupurshahalabs-web@sha256:150a36814bd144115afeebd0ca5ed56d9ed2b92348cb5fae97dcb15b2649590b"
	if got := DigestOf(id); got != "sha256:150a36814bd144115afeebd0ca5ed56d9ed2b92348cb5fae97dcb15b2649590b" {
		t.Fatalf("DigestOf = %q", got)
	}
	if DigestOf("nginx:latest") != "" {
		t.Fatal("digest from a tag")
	}
}

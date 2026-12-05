// Package turnstile verifies Cloudflare Turnstile tokens on the server, as Cloudflare requires.
// A token is accepted only if siteverify says success, it was issued for this site's hostname,
// and for the "chaos" action. The visitor's IP is not sent.
package turnstile

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"io"
	"net/http"
	"net/url"
	"strings"
)

const Endpoint = "https://challenges.cloudflare.com/turnstile/v0/siteverify"

// MaxToken is the longest token Cloudflare issues (2048 characters).
const MaxToken = 2048

type Verifier struct {
	Secret   string
	Hostname string
	Action   string
	Endpoint string
	HTTP     *http.Client
}

type reply struct {
	Success  bool     `json:"success"`
	Hostname string   `json:"hostname"`
	Action   string   `json:"action"`
	Codes    []string `json:"error-codes"`
}

// Verify returns true only for a valid, fresh token for this site and action.
func (v *Verifier) Verify(ctx context.Context, token string) (bool, error) {
	if v.Secret == "" || token == "" || len(token) > MaxToken {
		return false, nil
	}
	key := make([]byte, 16)
	_, _ = rand.Read(key)
	form := url.Values{
		"secret":          {v.Secret},
		"response":        {token},
		"idempotency_key": {uuid(key)},
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, v.Endpoint, strings.NewReader(form.Encode()))
	if err != nil {
		return false, err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	res, err := v.HTTP.Do(req)
	if err != nil {
		return false, err
	}
	defer res.Body.Close()
	var r reply
	if err := json.NewDecoder(io.LimitReader(res.Body, 64<<10)).Decode(&r); err != nil {
		return false, err
	}
	return Accept(r, v.Hostname, v.Action), nil
}

// Accept applies the checks to a siteverify reply.
func Accept(r reply, hostname, action string) bool {
	return r.Success && r.Hostname == hostname && r.Action == action
}

func uuid(b []byte) string {
	b[6] = (b[6] & 0x0f) | 0x40
	b[8] = (b[8] & 0x3f) | 0x80
	h := hex.EncodeToString(b)
	return h[0:8] + "-" + h[8:12] + "-" + h[12:16] + "-" + h[16:20] + "-" + h[20:]
}

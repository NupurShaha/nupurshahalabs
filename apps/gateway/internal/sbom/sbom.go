// Package sbom counts the packages in the SPDX SBOM that CI attached to an image as a signed
// cosign attestation on GHCR. The package is public, so no credentials are needed.
package sbom

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"regexp"
	"strings"
	"sync"
)

const spdxPredicate = "https://spdx.dev/Document"

var reDigest = regexp.MustCompile(`sha256:([0-9a-f]{64})`)

type Client struct {
	Registry string // https://ghcr.io
	Repo     string // owner/image
	HTTP     *http.Client

	mu   sync.Mutex
	seen map[string]int // digest -> package count; a digest's SBOM never changes
}

// DigestOf pulls the sha256 digest out of a container status imageID.
func DigestOf(imageID string) string {
	m := reDigest.FindStringSubmatch(imageID)
	if m == nil {
		return ""
	}
	return "sha256:" + m[1]
}

// Packages returns the number of packages in the SBOM attached to digest.
func (c *Client) Packages(ctx context.Context, digest string) (int, error) {
	m := reDigest.FindStringSubmatch(digest)
	if m == nil {
		return 0, errors.New("sbom: bad digest")
	}
	c.mu.Lock()
	if n, ok := c.seen[digest]; ok {
		c.mu.Unlock()
		return n, nil
	}
	c.mu.Unlock()

	var tok struct {
		Token string `json:"token"`
	}
	if err := c.fetch(ctx, c.Registry+"/token?service=ghcr.io&scope=repository:"+c.Repo+":pull", "", "", 64<<10, &tok); err != nil {
		return 0, err
	}
	var man struct {
		Layers []struct {
			MediaType   string            `json:"mediaType"`
			Digest      string            `json:"digest"`
			Annotations map[string]string `json:"annotations"`
		} `json:"layers"`
	}
	accept := "application/vnd.oci.image.manifest.v1+json, application/vnd.docker.distribution.manifest.v2+json"
	if err := c.fetch(ctx, c.Registry+"/v2/"+c.Repo+"/manifests/sha256-"+m[1]+".att", tok.Token, accept, 1<<20, &man); err != nil {
		return 0, err
	}
	for _, l := range man.Layers {
		if l.Annotations["predicateType"] != spdxPredicate || !reDigest.MatchString(l.Digest) {
			continue
		}
		var env struct {
			Payload string `json:"payload"`
		}
		if err := c.fetch(ctx, c.Registry+"/v2/"+c.Repo+"/blobs/"+l.Digest, tok.Token, "", 32<<20, &env); err != nil {
			return 0, err
		}
		n, err := Count(env.Payload)
		if err != nil {
			return 0, err
		}
		c.mu.Lock()
		if c.seen == nil {
			c.seen = map[string]int{}
		}
		c.seen[digest] = n
		c.mu.Unlock()
		return n, nil
	}
	return 0, errors.New("sbom: no SPDX attestation")
}

// Count decodes a base64 in-toto statement and counts its SPDX packages without keeping them.
func Count(payload string) (int, error) {
	raw, err := base64.StdEncoding.DecodeString(payload)
	if err != nil {
		return 0, err
	}
	var st struct {
		PredicateType string `json:"predicateType"`
		Predicate     struct {
			Packages []struct{} `json:"packages"`
		} `json:"predicate"`
	}
	if err := json.Unmarshal(raw, &st); err != nil {
		return 0, err
	}
	if st.PredicateType != spdxPredicate {
		return 0, fmt.Errorf("sbom: predicate %q", st.PredicateType)
	}
	return len(st.Predicate.Packages), nil
}

func (c *Client) fetch(ctx context.Context, url, token, accept string, limit int64, out any) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return err
	}
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	if accept != "" {
		req.Header.Set("Accept", accept)
	}
	res, err := c.HTTP.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return fmt.Errorf("sbom: %s: status %d", strings.SplitN(url, "?", 2)[0], res.StatusCode)
	}
	return json.NewDecoder(io.LimitReader(res.Body, limit)).Decode(out)
}

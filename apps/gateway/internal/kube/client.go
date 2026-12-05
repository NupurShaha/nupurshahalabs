// Package kube is a minimal in-cluster Kubernetes REST client: plain net/http with the pod's
// service account token, and decoding into small structs that only declare the fields the
// gateway uses. Pod environment, args, volumes and annotations are never decoded.
package kube

import (
	"bytes"
	"context"
	"crypto/tls"
	"crypto/x509"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"os"
	"strings"
	"sync"
	"time"
)

const saDir = "/var/run/secrets/kubernetes.io/serviceaccount"

type Client struct {
	base      string
	http      *http.Client
	tokenPath string

	mu      sync.Mutex
	token   string
	tokenAt time.Time
}

// InCluster builds a client from the service account mounted into the pod.
func InCluster() (*Client, error) {
	host, port := os.Getenv("KUBERNETES_SERVICE_HOST"), os.Getenv("KUBERNETES_SERVICE_PORT")
	if host == "" || port == "" {
		return nil, errors.New("not running in a cluster")
	}
	ca, err := os.ReadFile(saDir + "/ca.crt")
	if err != nil {
		return nil, err
	}
	pool := x509.NewCertPool()
	if !pool.AppendCertsFromPEM(ca) {
		return nil, errors.New("no CA certificates in ca.crt")
	}
	tr := &http.Transport{
		TLSClientConfig:     &tls.Config{RootCAs: pool, MinVersion: tls.VersionTLS12},
		MaxIdleConnsPerHost: 4,
		IdleConnTimeout:     90 * time.Second,
	}
	return &Client{
		base:      "https://" + net.JoinHostPort(host, port),
		http:      &http.Client{Transport: tr, Timeout: 10 * time.Second},
		tokenPath: saDir + "/token",
	}, nil
}

// The projected token rotates; re-read it at most once a minute.
func (c *Client) bearer() (string, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.token != "" && time.Since(c.tokenAt) < time.Minute {
		return c.token, nil
	}
	b, err := os.ReadFile(c.tokenPath)
	if err != nil {
		return "", err
	}
	c.token, c.tokenAt = strings.TrimSpace(string(b)), time.Now()
	return c.token, nil
}

// StatusError is a non-2xx answer from the API server. Its body is never shown to visitors.
type StatusError struct{ Code int }

func (e *StatusError) Error() string { return fmt.Sprintf("kubernetes api: status %d", e.Code) }

func (c *Client) do(ctx context.Context, method, path, contentType string, body []byte, limit int64) ([]byte, error) {
	tok, err := c.bearer()
	if err != nil {
		return nil, err
	}
	var rd io.Reader
	if body != nil {
		rd = bytes.NewReader(body)
	}
	req, err := http.NewRequestWithContext(ctx, method, c.base+path, rd)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Bearer "+tok)
	req.Header.Set("Accept", "application/json")
	if contentType != "" {
		req.Header.Set("Content-Type", contentType)
	}
	res, err := c.http.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	b, err := io.ReadAll(io.LimitReader(res.Body, limit))
	if err != nil {
		return nil, err
	}
	if res.StatusCode < 200 || res.StatusCode > 299 {
		return nil, &StatusError{Code: res.StatusCode}
	}
	return b, nil
}

const jsonLimit = 8 << 20

func (c *Client) getJSON(ctx context.Context, path string, out any) error {
	b, err := c.do(ctx, http.MethodGet, path, "", nil, jsonLimit)
	if err != nil {
		return err
	}
	return json.Unmarshal(b, out)
}

func esc(s string) string { return url.PathEscape(s) }

// Pods lists the pods of one namespace, optionally filtered by a label selector.
func (c *Client) Pods(ctx context.Context, ns, selector string) ([]Pod, error) {
	p := "/api/v1/namespaces/" + esc(ns) + "/pods"
	if selector != "" {
		p += "?labelSelector=" + url.QueryEscape(selector)
	}
	var l struct{ Items []Pod }
	return l.Items, c.getJSON(ctx, p, &l)
}

func (c *Client) PodMetrics(ctx context.Context, ns string) ([]PodMetrics, error) {
	var l struct{ Items []PodMetrics }
	return l.Items, c.getJSON(ctx, "/apis/metrics.k8s.io/v1beta1/namespaces/"+esc(ns)+"/pods", &l)
}

func (c *Client) Events(ctx context.Context, ns string) ([]Event, error) {
	var l struct{ Items []Event }
	return l.Items, c.getJSON(ctx, "/api/v1/namespaces/"+esc(ns)+"/events?limit=200", &l)
}

func (c *Client) Nodes(ctx context.Context) ([]Node, error) {
	var l struct{ Items []Node }
	return l.Items, c.getJSON(ctx, "/api/v1/nodes", &l)
}

func (c *Client) NodeMetrics(ctx context.Context) ([]NodeMetrics, error) {
	var l struct{ Items []NodeMetrics }
	return l.Items, c.getJSON(ctx, "/apis/metrics.k8s.io/v1beta1/nodes", &l)
}

// Application reads one Argo CD Application by name (RBAC allows only named apps).
func (c *Client) Application(ctx context.Context, ns, name string) (Application, error) {
	var a Application
	return a, c.getJSON(ctx, "/apis/argoproj.io/v1alpha1/namespaces/"+esc(ns)+"/applications/"+esc(name), &a)
}

// PodLog returns at most limit bytes of a container's log since the given time, with the
// API server's timestamps on each line.
func (c *Client) PodLog(ctx context.Context, ns, pod, container string, since time.Time, limit int64) ([]byte, error) {
	q := url.Values{}
	q.Set("container", container)
	q.Set("timestamps", "true")
	q.Set("sinceTime", since.UTC().Format(time.RFC3339))
	q.Set("limitBytes", fmt.Sprint(limit))
	return c.do(ctx, http.MethodGet, "/api/v1/namespaces/"+esc(ns)+"/pods/"+esc(pod)+"/log?"+q.Encode(), "", nil, limit+1024)
}

// DeletePod deletes a pod only if it still has the given UID.
func (c *Client) DeletePod(ctx context.Context, ns, name, uid string) error {
	body, _ := json.Marshal(map[string]any{
		"apiVersion":    "v1",
		"kind":          "DeleteOptions",
		"preconditions": map[string]string{"uid": uid},
	})
	_, err := c.do(ctx, http.MethodDelete, "/api/v1/namespaces/"+esc(ns)+"/pods/"+esc(name), "application/json", body, 1<<20)
	return err
}

// PatchConfigMapData sets data keys on an existing ConfigMap (JSON merge patch).
func (c *Client) PatchConfigMapData(ctx context.Context, ns, name string, data map[string]string) error {
	body, err := json.Marshal(map[string]any{"data": data})
	if err != nil {
		return err
	}
	_, err = c.do(ctx, http.MethodPatch, "/api/v1/namespaces/"+esc(ns)+"/configmaps/"+esc(name), "application/merge-patch+json", body, 1<<20)
	return err
}

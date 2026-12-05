// Package cache keeps one value per key for a short TTL. Concurrent misses for a key share one
// upstream call (singleflight), so a spike reaches the cluster at most once per TTL per replica.
// When a refresh fails, the last good value is served for up to MaxStale and marked stale.
package cache

import (
	"context"
	"sync"
	"time"

	"golang.org/x/sync/singleflight"
)

// Result says how a value was obtained.
type Result string

const (
	Hit   Result = "hit"
	Miss  Result = "miss"
	Stale Result = "stale"
)

type entry struct {
	val any
	at  time.Time
}

type Cache struct {
	TTL      time.Duration
	MaxStale time.Duration
	// Timeout bounds each upstream call. The call does not use the visitor's context, so one
	// visitor going away does not cancel the shared call for everyone else.
	Timeout time.Duration
	Now     func() time.Time

	mu sync.Mutex
	m  map[string]entry
	g  singleflight.Group
}

func New(ttl, maxStale, timeout time.Duration) *Cache {
	return &Cache{TTL: ttl, MaxStale: maxStale, Timeout: timeout, Now: time.Now, m: map[string]entry{}}
}

// Get returns the cached value for key, calling fn when it is missing or older than the TTL.
func Get[T any](ctx context.Context, c *Cache, key string, fn func(context.Context) (T, error)) (T, Result, error) {
	var zero T
	c.mu.Lock()
	e, ok := c.m[key]
	c.mu.Unlock()
	if ok && c.Now().Sub(e.at) < c.TTL {
		return e.val.(T), Hit, nil
	}
	ch := c.g.DoChan(key, func() (any, error) {
		cctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), c.Timeout)
		defer cancel()
		v, err := fn(cctx)
		if err != nil {
			return nil, err
		}
		c.mu.Lock()
		c.m[key] = entry{val: v, at: c.Now()}
		c.mu.Unlock()
		return v, nil
	})
	select {
	case r := <-ch:
		if r.Err == nil {
			return r.Val.(T), Miss, nil
		}
		if ok && c.Now().Sub(e.at) < c.MaxStale {
			return e.val.(T), Stale, nil
		}
		return zero, Miss, r.Err
	case <-ctx.Done():
		if ok && c.Now().Sub(e.at) < c.MaxStale {
			return e.val.(T), Stale, nil
		}
		return zero, Miss, ctx.Err()
	}
}

// Peek returns the last value stored for key and its age, without refreshing it.
func Peek[T any](c *Cache, key string) (T, time.Duration, bool) {
	var zero T
	c.mu.Lock()
	defer c.mu.Unlock()
	e, ok := c.m[key]
	if !ok {
		return zero, 0, false
	}
	return e.val.(T), c.Now().Sub(e.at), true
}

// Forget drops a key so the next Get refreshes it (used right after a chaos run).
func (c *Cache) Forget(key string) {
	c.mu.Lock()
	delete(c.m, key)
	c.mu.Unlock()
}

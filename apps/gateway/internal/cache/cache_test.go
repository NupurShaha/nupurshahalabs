package cache

import (
	"context"
	"errors"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func TestSingleflightAndTTL(t *testing.T) {
	c := New(time.Hour, time.Hour, time.Second)
	var calls atomic.Int32
	fn := func(context.Context) (int, error) {
		calls.Add(1)
		time.Sleep(50 * time.Millisecond)
		return 42, nil
	}
	var wg sync.WaitGroup
	for range 100 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			v, _, err := Get(context.Background(), c, "k", fn)
			if err != nil || v != 42 {
				t.Errorf("got %v, %v", v, err)
			}
		}()
	}
	wg.Wait()
	if n := calls.Load(); n != 1 {
		t.Fatalf("100 concurrent gets made %d upstream calls, want 1", n)
	}
	if _, r, _ := Get(context.Background(), c, "k", fn); r != Hit || calls.Load() != 1 {
		t.Fatalf("second get: result %s, calls %d", r, calls.Load())
	}
}

func TestStaleOnError(t *testing.T) {
	now := time.Unix(0, 0)
	c := New(5*time.Second, time.Minute, time.Second)
	c.Now = func() time.Time { return now }
	ok := func(context.Context) (string, error) { return "good", nil }
	bad := func(context.Context) (string, error) { return "", errors.New("down") }

	if v, _, _ := Get(context.Background(), c, "k", ok); v != "good" {
		t.Fatal("first get failed")
	}
	now = now.Add(10 * time.Second)
	v, r, err := Get(context.Background(), c, "k", bad)
	if err != nil || v != "good" || r != Stale {
		t.Fatalf("stale get = %q, %s, %v", v, r, err)
	}
	now = now.Add(2 * time.Minute)
	if _, _, err := Get(context.Background(), c, "k", bad); err == nil {
		t.Fatal("value older than MaxStale was served")
	}
}

func TestVisitorCancelDoesNotCancelUpstream(t *testing.T) {
	c := New(time.Hour, time.Hour, time.Second)
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	done := make(chan error, 1)
	_, _, _ = Get(ctx, c, "k", func(cctx context.Context) (int, error) {
		done <- cctx.Err()
		return 1, nil
	})
	if err := <-done; err != nil {
		t.Fatalf("upstream context cancelled with the visitor's: %v", err)
	}
}

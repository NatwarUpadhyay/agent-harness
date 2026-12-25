package main

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func newTicker(appURL, secret string, lock Locker) *Ticker {
	return &Ticker{
		AppURL:     appURL,
		Secret:     secret,
		Interval:   time.Minute,
		MaxRetries: 2,
		HTTP:       &http.Client{Timeout: 2 * time.Second},
		Lock:       lock,
		LockKey:    "test:lock",
		LockTTL:    time.Second,
	}
}

func TestTickSucceedsWithSecret(t *testing.T) {
	var calls atomic.Int64
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls.Add(1)
		if r.Method != http.MethodPost || r.URL.Path != "/api/public/scheduler/tick" {
			w.WriteHeader(http.StatusNotFound)
			return
		}
		if r.Header.Get("x-scheduler-secret") != "s3cret" {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]int{"fired": 2})
	}))
	defer srv.Close()

	ticker := newTicker(srv.URL, "s3cret", nil)
	fired, err := ticker.Tick(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if fired != 2 || calls.Load() != 1 {
		t.Fatalf("fired=%d calls=%d", fired, calls.Load())
	}
	metrics := ticker.Metrics()
	if !strings.Contains(metrics, "harness_ticks_total 1") || !strings.Contains(metrics, "harness_runs_fired_total 2") {
		t.Fatalf("unexpected metrics:\n%s", metrics)
	}
}

func TestTickDoesNotRetryOnBadSecret(t *testing.T) {
	var calls atomic.Int64
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls.Add(1)
		w.WriteHeader(http.StatusUnauthorized)
	}))
	defer srv.Close()

	ticker := newTicker(srv.URL, "wrong", nil)
	if _, err := ticker.Tick(context.Background()); err == nil {
		t.Fatal("expected an error")
	}
	if calls.Load() != 1 {
		t.Fatalf("calls=%d, want 1 (no retry on 401)", calls.Load())
	}
}

func TestTickRetriesServerErrors(t *testing.T) {
	var calls atomic.Int64
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if calls.Add(1) < 3 {
			w.WriteHeader(http.StatusServiceUnavailable)
			return
		}
		_, _ = w.Write([]byte(`{"fired":1}`))
	}))
	defer srv.Close()

	ticker := newTicker(srv.URL, "s3cret", nil)
	fired, err := ticker.Tick(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if fired != 1 || calls.Load() != 3 {
		t.Fatalf("fired=%d calls=%d", fired, calls.Load())
	}
}

func TestTickFailsAfterRetries(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusInternalServerError)
	}))
	defer srv.Close()

	ticker := newTicker(srv.URL, "s3cret", nil)
	if _, err := ticker.Tick(context.Background()); err == nil {
		t.Fatal("expected an error")
	}
	if !strings.Contains(ticker.Metrics(), "harness_tick_failures_total 1") {
		t.Fatalf("unexpected metrics:\n%s", ticker.Metrics())
	}
}

// countingLocker fails Acquire once to simulate another replica holding the lock.
type countingLocker struct {
	mu       sync.Mutex
	acquired int
	held     bool
}

func (c *countingLocker) Acquire(_ context.Context, _, _ string, _ time.Duration) (bool, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.held {
		return false, nil
	}
	c.held = true
	c.acquired++
	return true, nil
}

func (c *countingLocker) Release(_ context.Context, _, _ string) error {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.held = false
	return nil
}

func TestLeaderLockSkipsTickWhenHeld(t *testing.T) {
	var calls atomic.Int64
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls.Add(1)
		_, _ = w.Write([]byte(`{"fired":0}`))
	}))
	defer srv.Close()

	lock := &countingLocker{held: true}
	ticker := newTicker(srv.URL, "s3cret", lock)
	ticker.TickLoopOnce(context.Background())
	if calls.Load() != 0 {
		t.Fatalf("tick ran while lock was held")
	}
	_ = lock.Release(context.Background(), "", "")

	ticker.TickLoopOnce(context.Background())
	if calls.Load() != 1 {
		t.Fatalf("tick did not run after lock was free")
	}
	if lock.held {
		t.Fatal("lock was not released after tick")
	}
}

func TestMemoryLockerIsExclusive(t *testing.T) {
	lock := NewMemoryLocker()
	ok, _ := lock.Acquire(context.Background(), "k", "a", time.Second)
	if !ok {
		t.Fatal("first acquire failed")
	}
	ok, _ = lock.Acquire(context.Background(), "k", "b", time.Second)
	if ok {
		t.Fatal("second holder acquired the lock")
	}
	_ = lock.Release(context.Background(), "k", "a")
	ok, _ = lock.Acquire(context.Background(), "k", "b", time.Second)
	if !ok {
		t.Fatal("lock was not released")
	}
}

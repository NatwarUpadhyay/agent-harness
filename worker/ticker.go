package main

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/redis/go-redis/v9"
)

// Ticker calls the signed scheduler tick endpoint on a fixed interval.
type Ticker struct {
	AppURL     string
	Secret     string
	Interval   time.Duration
	MaxRetries int
	HTTP       *http.Client
	Lock       Locker
	LockKey    string
	LockTTL    time.Duration

	ticks        atomic.Int64
	failures     atomic.Int64
	fired        atomic.Int64
	lastSuccess  atomic.Int64
	durationNano atomic.Int64
	durationCnt  atomic.Int64
}

// Locker lets only one worker replica tick at a time.
type Locker interface {
	Acquire(ctx context.Context, key, token string, ttl time.Duration) (bool, error)
	Release(ctx context.Context, key, token string) error
}

type RedisLocker struct{ client *redis.Client }

func NewRedisLocker(client *redis.Client) *RedisLocker { return &RedisLocker{client: client} }

func (l *RedisLocker) Acquire(ctx context.Context, key, token string, ttl time.Duration) (bool, error) {
	return l.client.SetNX(ctx, key, token, ttl).Result()
}

var releaseScript = redis.NewScript(`
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
end
return 0`)

func (l *RedisLocker) Release(ctx context.Context, key, token string) error {
	return releaseScript.Run(ctx, l.client, []string{key}, token).Err()
}

// MemoryLocker is the fallback when REDIS_URL is not set (single replica only).
type MemoryLocker struct {
	mu      sync.Mutex
	holders map[string]string
}

func NewMemoryLocker() *MemoryLocker { return &MemoryLocker{holders: map[string]string{}} }

func (m *MemoryLocker) Acquire(_ context.Context, key, token string, _ time.Duration) (bool, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if holder, ok := m.holders[key]; ok && holder != token {
		return false, nil
	}
	m.holders[key] = token
	return true, nil
}

func (m *MemoryLocker) Release(_ context.Context, key, token string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.holders[key] == token {
		delete(m.holders, key)
	}
	return nil
}

type tickResponse struct {
	Fired int `json:"fired"`
}

// retryableError marks failures worth another attempt (network, 429, 5xx).
type retryableError struct{ err error }

func (e retryableError) Error() string { return e.err.Error() }
func (e retryableError) Unwrap() error { return e.err }

func isRetryable(err error) bool {
	var r retryableError
	return errors.As(err, &r)
}

// Tick runs one scheduler tick with retries. It returns the number of runs
// that the app reported as fired.
func (t *Ticker) Tick(ctx context.Context) (int, error) {
	start := time.Now()
	t.ticks.Add(1)
	var lastErr error
	delay := 500 * time.Millisecond
	for attempt := 0; attempt <= t.MaxRetries; attempt++ {
		if attempt > 0 {
			select {
			case <-ctx.Done():
				return 0, ctx.Err()
			case <-time.After(delay):
			}
			delay *= 2
		}
		fired, err := t.tickOnce(ctx)
		if err == nil {
			t.fired.Add(int64(fired))
			t.lastSuccess.Store(time.Now().Unix())
			t.durationNano.Add(time.Since(start).Nanoseconds())
			t.durationCnt.Add(1)
			return fired, nil
		}
		lastErr = err
		if !isRetryable(err) {
			break
		}
	}
	t.failures.Add(1)
	t.durationNano.Add(time.Since(start).Nanoseconds())
	t.durationCnt.Add(1)
	return 0, lastErr
}

func (t *Ticker) tickOnce(ctx context.Context) (int, error) {
	endpoint := strings.TrimRight(t.AppURL, "/") + "/api/public/scheduler/tick"
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(nil))
	if err != nil {
		return 0, err
	}
	req.Header.Set("x-scheduler-secret", t.Secret)
	res, err := t.HTTP.Do(req)
	if err != nil {
		return 0, retryableError{fmt.Errorf("tick request failed: %w", err)}
	}
	defer res.Body.Close()
	body, _ := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	switch {
	case res.StatusCode == http.StatusUnauthorized:
		return 0, errors.New("tick rejected: bad SCHEDULER_SECRET")
	case res.StatusCode == http.StatusTooManyRequests || res.StatusCode >= 500:
		return 0, retryableError{fmt.Errorf("tick status %d: %s", res.StatusCode, strings.TrimSpace(string(body)))}
	case res.StatusCode >= 400:
		return 0, fmt.Errorf("tick failed with status %d: %s", res.StatusCode, strings.TrimSpace(string(body)))
	}
	var parsed tickResponse
	if len(body) > 0 && body[0] == '{' {
		_ = decodeJSON(body, &parsed)
	}
	return parsed.Fired, nil
}

// Run ticks every Interval until ctx is cancelled. The lock TTL is renewed by
// releasing after each tick; if a replica dies mid-tick the lock expires.
func (t *Ticker) Run(ctx context.Context) {
	timer := time.NewTicker(t.Interval)
	defer timer.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-timer.C:
			t.TickLoopOnce(ctx)
		}
	}
}

// TickLoopOnce takes the leader lock, runs a tick if allowed, then releases.
func (t *Ticker) TickLoopOnce(ctx context.Context) {
	if t.Lock == nil {
		_, _ = t.Tick(ctx)
		return
	}
	token := fmt.Sprintf("%d", time.Now().UnixNano())
	acquired, err := t.Lock.Acquire(ctx, t.LockKey, token, t.LockTTL)
	if err != nil {
		// A broken Redis must not stop scheduled runs; tick anyway.
		_, _ = t.Tick(ctx)
		return
	}
	if !acquired {
		return
	}
	defer func() { _ = t.Lock.Release(ctx, t.LockKey, token) }()
	_, _ = t.Tick(ctx)
}

// Metrics renders Prometheus text format.
func (t *Ticker) Metrics() string {
	count := t.durationCnt.Load()
	sumSeconds := 0.0
	if count > 0 {
		sumSeconds = float64(t.durationNano.Load()) / 1e9
	}
	var b strings.Builder
	fmt.Fprintf(&b, "# HELP harness_ticks_total Scheduler ticks attempted.\n")
	fmt.Fprintf(&b, "# TYPE harness_ticks_total counter\nharness_ticks_total %d\n", t.ticks.Load())
	fmt.Fprintf(&b, "# HELP harness_tick_failures_total Ticks that failed after all retries.\n")
	fmt.Fprintf(&b, "# TYPE harness_tick_failures_total counter\nharness_tick_failures_total %d\n", t.failures.Load())
	fmt.Fprintf(&b, "# HELP harness_runs_fired_total Workflow runs fired by the scheduler.\n")
	fmt.Fprintf(&b, "# TYPE harness_runs_fired_total counter\nharness_runs_fired_total %d\n", t.fired.Load())
	fmt.Fprintf(&b, "# HELP harness_last_tick_success_timestamp_seconds Unix time of the last good tick.\n")
	fmt.Fprintf(&b, "# TYPE harness_last_tick_success_timestamp_seconds gauge\nharness_last_tick_success_timestamp_seconds %d\n", t.lastSuccess.Load())
	fmt.Fprintf(&b, "# HELP harness_tick_duration_seconds Time spent per tick.\n")
	fmt.Fprintf(&b, "# TYPE harness_tick_duration_seconds summary\nharness_tick_duration_seconds_sum %.6f\nharness_tick_duration_seconds_count %d\n", sumSeconds, count)
	return b.String()
}

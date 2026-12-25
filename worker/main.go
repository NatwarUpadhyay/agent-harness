// Scheduler worker for Harness.
//
// It calls POST /api/public/scheduler/tick on a timer with the shared
// x-scheduler-secret header. Two jobs are done here instead of in the web app:
// retries with backoff, and a Redis leader lock so only one replica ticks.
//
// Environment:
//
//	APP_URL             base URL of the Harness app (required)
//	SCHEDULER_SECRET    shared secret (required, same as the app)
//	SCHEDULER_INTERVAL  tick interval, e.g. 60s (default 60s)
//	WORKER_PORT         port for /healthz and /metrics (default 9090)
//	REDIS_URL           Redis for the leader lock (optional; memory lock if unset)
//	TICK_TIMEOUT        timeout per tick attempt (default 30s)
package main

import (
	"context"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/redis/go-redis/v9"
)

func decodeJSON(data []byte, v any) error { return json.Unmarshal(data, v) }

func env(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func durationEnv(key string, fallback time.Duration) time.Duration {
	raw := os.Getenv(key)
	if raw == "" {
		return fallback
	}
	d, err := time.ParseDuration(raw)
	if err != nil || d <= 0 {
		log.Printf("bad %s=%q, using %s", key, raw, fallback)
		return fallback
	}
	return d
}

func main() {
	appURL := os.Getenv("APP_URL")
	secret := os.Getenv("SCHEDULER_SECRET")
	if appURL == "" || secret == "" {
		log.Fatal("APP_URL and SCHEDULER_SECRET are required")
	}

	var locker Locker = NewMemoryLocker()
	if redisURL := os.Getenv("REDIS_URL"); redisURL != "" {
		opts, err := redis.ParseURL(redisURL)
		if err != nil {
			log.Fatalf("bad REDIS_URL: %v", err)
		}
		client := redis.NewClient(opts)
		ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
		err = client.Ping(ctx).Err()
		cancel()
		if err != nil {
			log.Printf("redis unavailable (%v); using in-memory leader lock", err)
		} else {
			log.Println("leader lock: redis")
			locker = NewRedisLocker(client)
		}
	}

	timeout := durationEnv("TICK_TIMEOUT", 30*time.Second)
	ticker := &Ticker{
		AppURL:     appURL,
		Secret:     secret,
		Interval:   durationEnv("SCHEDULER_INTERVAL", 60*time.Second),
		MaxRetries: 2,
		HTTP:       &http.Client{Timeout: timeout},
		Lock:       locker,
		LockKey:    "harness:scheduler:leader",
		LockTTL:    timeout * 2,
	}

	mux := http.NewServeMux()
	mux.HandleFunc("/healthz", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{
			"status":          "ok",
			"service":         "harness-worker",
			"intervalSeconds": int(ticker.Interval.Seconds()),
			"lastSuccessUnix": ticker.lastSuccess.Load(),
		})
	})
	mux.HandleFunc("/metrics", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/plain; version=0.0.4")
		_, _ = w.Write([]byte(ticker.Metrics()))
	})

	port := env("WORKER_PORT", "9090")
	httpServer := &http.Server{Addr: ":" + port, Handler: mux, ReadHeaderTimeout: 5 * time.Second}
	go func() {
		log.Printf("worker health/metrics on :%s", port)
		if err := httpServer.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("server: %v", err)
		}
	}()

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()
	log.Printf("scheduler worker ticking %s every %s", appURL, ticker.Interval)
	ticker.Run(ctx)

	shutdown, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	_ = httpServer.Shutdown(shutdown)
}

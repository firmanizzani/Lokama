package server

import (
	"context"
	"encoding/base64"
	"fmt"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

type authFunc func(context.Context, string) (identity, error)

func (f authFunc) Verify(ctx context.Context, header string) (identity, error) {
	return f(ctx, header)
}

func cacheTestToken(expires time.Time, signature string) string {
	payload := base64.RawURLEncoding.EncodeToString(fmt.Appendf(nil, `{"exp":%d}`, expires.Unix()))
	return "Bearer header." + payload + "." + signature
}

func TestAuthCacheCoalescesConcurrentRequests(t *testing.T) {
	var calls atomic.Int32
	started, release := make(chan struct{}), make(chan struct{})
	auth := newCachedAuth(authFunc(func(context.Context, string) (identity, error) {
		if calls.Add(1) == 1 {
			close(started)
		}
		<-release
		return identity{ID: "user-one"}, nil
	}))
	header := cacheTestToken(time.Now().Add(time.Hour), "one")
	var requests sync.WaitGroup
	for range 30 {
		requests.Go(func() {
			user, err := auth.Verify(t.Context(), header)
			if err != nil || user.ID != "user-one" {
				t.Errorf("verify = %+v, %v", user, err)
			}
		})
	}
	<-started
	close(release)
	requests.Wait()
	if calls.Load() != 1 {
		t.Fatalf("remote calls = %d, want 1", calls.Load())
	}
}

func TestAuthCacheExpiryAndTokenIsolation(t *testing.T) {
	now := time.Unix(1_800_000_000, 0)
	calls := 0
	auth := newCachedAuth(authFunc(func(_ context.Context, header string) (identity, error) {
		calls++
		return identity{ID: header}, nil
	}))
	auth.now = func() time.Time { return now }
	first := cacheTestToken(now.Add(time.Hour), "one")
	second := cacheTestToken(now.Add(10*time.Second), "two")
	for _, header := range []string{first, first, second, second} {
		user, err := auth.Verify(t.Context(), header)
		if err != nil || user.ID != header {
			t.Fatalf("wrong identity: %+v, %v", user, err)
		}
	}
	if calls != 2 {
		t.Fatalf("remote calls = %d, want 2", calls)
	}
	now = now.Add(10 * time.Second)
	_, _ = auth.Verify(t.Context(), second)
	if calls != 3 {
		t.Fatal("token expiry did not trigger revalidation")
	}
	now = now.Add(50 * time.Second)
	_, _ = auth.Verify(t.Context(), first)
	if calls != 4 {
		t.Fatal("60-second TTL did not trigger revalidation")
	}
}

func TestAuthCacheDoesNotCacheFailuresOrUnknownExpiry(t *testing.T) {
	for _, failure := range []error{nil, errUnauthenticated, errUnavailable} {
		calls := 0
		auth := newCachedAuth(authFunc(func(context.Context, string) (identity, error) {
			calls++
			return identity{}, failure
		}))
		header := "Bearer opaque-token"
		if failure != nil {
			header = cacheTestToken(time.Now().Add(time.Hour), "bad")
		}
		for range 2 {
			if _, err := auth.Verify(t.Context(), header); err != failure {
				t.Fatalf("got %v, want %v", err, failure)
			}
		}
		if calls != 2 {
			t.Fatalf("cached failure or missing expiry: calls = %d", calls)
		}
	}
}

func TestAuthCacheWaitCanBeCancelled(t *testing.T) {
	started, release, done := make(chan struct{}), make(chan struct{}), make(chan struct{})
	auth := newCachedAuth(authFunc(func(context.Context, string) (identity, error) {
		close(started)
		<-release
		return identity{ID: "user"}, nil
	}))
	header := cacheTestToken(time.Now().Add(time.Hour), "one")
	go func() { defer close(done); _, _ = auth.Verify(t.Context(), header) }()
	<-started
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	_, err := auth.Verify(ctx, header)
	close(release)
	<-done
	if err != context.Canceled {
		t.Fatalf("got %v, want cancellation", err)
	}
}

func TestAuthCacheIsBounded(t *testing.T) {
	auth := newCachedAuth(authFunc(func(context.Context, string) (identity, error) { return identity{}, nil }))
	for i := range 1100 {
		_, _ = auth.Verify(t.Context(), cacheTestToken(time.Now().Add(time.Hour), fmt.Sprint(i)))
	}
	if len(auth.entries) != 1024 {
		t.Fatalf("cache size = %d", len(auth.entries))
	}
}

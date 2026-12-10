package server

import (
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"strings"
	"sync"
	"time"
)

type verifiedIdentity struct {
	user  identity
	until time.Time
}

type authVerification struct {
	done chan struct{}
	user identity
	err  error
}

// Cache only remotely verified identities. Account status and permissions are
// still read from the database by authorize on every request.
type cachedAuth struct {
	source  authenticator
	mu      sync.Mutex
	entries map[[32]byte]verifiedIdentity
	pending map[[32]byte]*authVerification
	now     func() time.Time
}

func newCachedAuth(source authenticator) *cachedAuth {
	return &cachedAuth{source: source, entries: make(map[[32]byte]verifiedIdentity), pending: make(map[[32]byte]*authVerification), now: time.Now}
}

func (a *cachedAuth) Verify(ctx context.Context, authorization string) (identity, error) {
	key := sha256.Sum256([]byte(authorization))
	a.mu.Lock()
	if cached, ok := a.entries[key]; ok && a.now().Before(cached.until) {
		a.mu.Unlock()
		return cached.user, nil
	}
	delete(a.entries, key)
	if pending, ok := a.pending[key]; ok {
		a.mu.Unlock()
		select {
		case <-ctx.Done():
			return identity{}, ctx.Err()
		case <-pending.done:
			return pending.user, pending.err
		}
	}
	pending := &authVerification{done: make(chan struct{})}
	a.pending[key] = pending
	a.mu.Unlock()

	user, err := a.source.Verify(ctx, authorization)
	a.mu.Lock()
	defer a.mu.Unlock()
	if err == nil {
		now := a.now()
		until := tokenCacheExpiry(authorization, now)
		if now.Before(until) {
			// Bound memory and remove expired entries without a background worker.
			for k, entry := range a.entries {
				if !now.Before(entry.until) {
					delete(a.entries, k)
				}
			}
			if len(a.entries) >= 1024 {
				var oldest [32]byte
				var earliest time.Time
				for k, entry := range a.entries {
					if earliest.IsZero() || entry.until.Before(earliest) {
						oldest, earliest = k, entry.until
					}
				}
				delete(a.entries, oldest)
			}
			a.entries[key] = verifiedIdentity{user: user, until: until}
		}
	}
	pending.user, pending.err = user, err
	delete(a.pending, key)
	close(pending.done)
	return user, err
}

func tokenCacheExpiry(authorization string, now time.Time) time.Time {
	_, token, _ := strings.Cut(authorization, " ")
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return now
	}
	payload, err := base64.RawURLEncoding.DecodeString(parts[1])
	var claims struct {
		Exp int64 `json:"exp"`
	}
	if err != nil || json.Unmarshal(payload, &claims) != nil || claims.Exp <= 0 {
		return now
	}
	// This claim only shortens caching; it never authenticates a token.
	expires := time.Unix(claims.Exp, 0)
	if limit := now.Add(60 * time.Second); limit.Before(expires) {
		expires = limit
	}
	return expires
}

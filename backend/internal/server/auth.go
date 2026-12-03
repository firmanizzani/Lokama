package server

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"regexp"
	"strings"
)

var (
	errUnauthenticated = errors.New("unauthenticated")
	errUnavailable     = errors.New("dependency unavailable")
	uuidPattern        = regexp.MustCompile(`^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$`)
)

type identity struct {
	ID             string `json:"id"`
	Email          string `json:"email"`
	investorSignup bool
	emailConfirmed bool
}

type authenticator interface {
	Verify(context.Context, string) (identity, error)
}

type supabaseAuth struct {
	endpoint string
	key      string
	client   *http.Client
}

func (a supabaseAuth) Verify(ctx context.Context, authorization string) (identity, error) {
	scheme, token, ok := strings.Cut(authorization, " ")
	if !ok || !strings.EqualFold(scheme, "Bearer") || token == "" || strings.ContainsAny(token, " \t") {
		return identity{}, errUnauthenticated
	}
	if a.endpoint == "" || a.key == "" {
		return identity{}, errUnavailable
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, a.endpoint, nil)
	if err != nil {
		return identity{}, errUnavailable
	}
	req.Header.Set("apikey", a.key)
	req.Header.Set("Authorization", "Bearer "+token)
	res, err := a.client.Do(req)
	if err != nil {
		return identity{}, errUnavailable
	}
	defer res.Body.Close()
	if res.StatusCode == http.StatusUnauthorized || res.StatusCode == http.StatusForbidden {
		return identity{}, errUnauthenticated
	}
	if res.StatusCode != http.StatusOK {
		return identity{}, errUnavailable
	}
	var reply struct {
		identity
		EmailConfirmedAt string                     `json:"email_confirmed_at"`
		UserMetadata     map[string]json.RawMessage `json:"user_metadata"`
	}
	if err := json.NewDecoder(io.LimitReader(res.Body, 64<<10)).Decode(&reply); err != nil || !uuidPattern.MatchString(reply.ID) {
		return identity{}, errUnavailable
	}
	reply.investorSignup = string(reply.UserMetadata["lokama_investor_signup"]) == "true"
	reply.emailConfirmed = reply.EmailConfirmedAt != ""
	return reply.identity, nil
}

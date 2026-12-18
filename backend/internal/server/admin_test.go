package server

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

type adminStubAuth string

func (s adminStubAuth) Verify(_ context.Context, _ string) (identity, error) {
	return identity{ID: string(s), Email: "umkm@example.com"}, nil
}

func TestSuspendedAccountRemainsSignedInWithSoftRestrictions(t *testing.T) {
	const userID = "10000000-0000-4000-8000-000000000099"
	role := "capital_partner"
	a := api{
		auth: adminStubAuth(userID),
		accountLookup: func(_ context.Context, user identity, _ bool) (account, error) {
			return account{identity: user, Role: role, Status: "suspended"}, nil
		},
	}
	app := newAppWithAPI(a)

	meReq := httptest.NewRequest(http.MethodGet, "/api/v1/me", nil)
	meReq.Header.Set("Authorization", "Bearer dummy")
	meRes, err := app.Test(meReq)
	if err != nil {
		t.Fatal(err)
	}
	defer meRes.Body.Close()
	if meRes.StatusCode != 200 {
		t.Fatalf("/api/v1/me status = %d, want 200", meRes.StatusCode)
	}

	role = "business_manager"
	for _, tc := range []struct {
		path string
		body string
	}{
		{"/api/v1/businesses/me/publish", `{"expected_version":1}`},
		{"/api/v1/opportunities", `{"seeking":"producer","title":"Peluang Test","category":"makanan","region":"Jakarta","quantity":10,"unit":"pack","schedule":"Mingguan"}`},
	} {
		req := httptest.NewRequest(http.MethodPost, tc.path, strings.NewReader(tc.body))
		req.Header.Set("Authorization", "Bearer dummy")
		req.Header.Set("Content-Type", "application/json")
		res, err := app.Test(req)
		if err != nil {
			t.Fatal(err)
		}
		res.Body.Close()
		if res.StatusCode != 403 {
			t.Fatalf("%s status = %d, want 403", tc.path, res.StatusCode)
		}
	}
}

func TestAdminRoutesRequireAuth(t *testing.T) {
	app := newApp(supabaseAuth{}, nil)
	cases := []struct {
		method string
		path   string
	}{
		{http.MethodGet, "/api/v1/admin/overview"},
		{http.MethodGet, "/api/v1/admin/umkm"},
		{http.MethodPost, "/api/v1/admin/umkm/10000000-0000-4000-8000-000000000001/moderate"},
		{http.MethodGet, "/api/v1/admin/investors"},
		{http.MethodPost, "/api/v1/admin/investors/10000000-0000-4000-8000-000000000001/moderate"},
		{http.MethodGet, "/api/v1/admin/products"},
		{http.MethodPost, "/api/v1/admin/products/10000000-0000-4000-8000-000000000001/moderate"},
		{http.MethodGet, "/api/v1/admin/partnerships"},
		{http.MethodPost, "/api/v1/admin/partnerships/10000000-0000-4000-8000-000000000001/moderate"},
		{http.MethodGet, "/api/v1/admin/expansions"},
		{http.MethodPost, "/api/v1/admin/expansions"},
		{http.MethodPost, "/api/v1/admin/expansions/10000000-0000-4000-8000-000000000001/moderate"},
		{http.MethodGet, "/api/v1/support/tickets"},
		{http.MethodPost, "/api/v1/support/tickets"},
		{http.MethodGet, "/api/v1/moderation/reports/me"},
		{http.MethodGet, "/api/v1/admin/tickets"},
		{http.MethodPost, "/api/v1/admin/tickets/10000000-0000-4000-8000-000000000001/reply"},
		{http.MethodGet, "/api/v1/admin/activity-logs"},
		{http.MethodPost, "/api/v1/admin/activity-logs"},
		{http.MethodGet, "/api/v1/admin/settings"},
		{http.MethodPost, "/api/v1/admin/settings"},
	}
	for _, tt := range cases {
		t.Run(tt.method+" "+tt.path, func(t *testing.T) {
			res, err := app.Test(httptest.NewRequest(tt.method, tt.path, nil))
			if err != nil {
				t.Fatal(err)
			}
			defer res.Body.Close()
			var body struct {
				Error struct{ Code string }
			}
			if err := json.NewDecoder(res.Body).Decode(&body); err != nil {
				t.Fatal(err)
			}
			if res.StatusCode != 401 || body.Error.Code != "UNAUTHENTICATED" {
				t.Fatalf("status = %d, error = %q", res.StatusCode, body.Error.Code)
			}
		})
	}
}

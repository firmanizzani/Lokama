package server

import (
	"context"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
	"time"
)

func TestGeminiProviderEndpointSelection(t *testing.T) {
	for _, test := range []struct{ name, provider, key, host string }{
		{"standard Gemini key", "gemini", "AIza.test-key", "generativelanguage.googleapis.com/v1beta/models/"},
		{"authorization Gemini key", "gemini", "AQ.test-key", "generativelanguage.googleapis.com/v1beta/models/"},
		{"explicit Vertex provider", "vertex", "AQ.test-key", "aiplatform.googleapis.com/v1/publishers/google/models/"},
	} {
		t.Run(test.name, func(t *testing.T) {
			t.Setenv("AI_PROVIDER", test.provider)
			t.Setenv("AI_API_KEY", test.key)
			t.Setenv("AI_MODEL", "gemini-3.5-flash-lite")
			provider, ok := configuredAssistant().(geminiProvider)
			if !ok {
				t.Fatal("Gemini provider was not configured")
			}
			want := "https://" + test.host + "gemini-3.5-flash-lite:generateContent"
			if provider.endpoint != want {
				t.Fatalf("endpoint = %q; want %q", provider.endpoint, want)
			}
		})
	}
}

func TestGeminiResponseSchemaStripsEmptyEnum(t *testing.T) {
	converted, ok := geminiResponseSchema(chatPlanSchema).(map[string]any)
	if !ok {
		t.Fatal("expected map response schema")
	}
	props, ok := converted["properties"].(map[string]any)
	if !ok {
		t.Fatal("expected properties map")
	}
	nullableEnums := []string{"period_preset", "source_filter", "stock_status", "sort_by", "unsupported_action"}
	for _, field := range nullableEnums {
		prop, ok := props[field].(map[string]any)
		if !ok {
			t.Fatalf("missing property %s", field)
		}
		if nullable, _ := prop["nullable"].(bool); !nullable {
			t.Fatalf("property %s expected nullable=true, got %#v", field, prop["nullable"])
		}
		enumVals, ok := prop["enum"].([]any)
		if !ok || len(enumVals) == 0 {
			t.Fatalf("property %s expected non-empty enum", field)
		}
		for _, v := range enumVals {
			if s, ok := v.(string); ok && s == "" {
				t.Fatalf("property %s still contains empty string in enum", field)
			}
		}
	}
	toolProp := props["tool"].(map[string]any)
	if _, hasNullable := toolProp["nullable"]; hasNullable {
		t.Fatalf("tool property should not be nullable")
	}
}

func TestGeminiProviderStructuredRetryAndNullableEnum(t *testing.T) {
	var attempts atomic.Int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		n := attempts.Add(1)
		if n == 1 {
			w.WriteHeader(http.StatusServiceUnavailable)
			_, _ = w.Write([]byte(`{"error":{"code":503,"status":"UNAVAILABLE"}}`))
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"candidates":[{"content":{"parts":[{"text":"{\"tool\":\"prepare_opening_stock_draft\",\"period_preset\":null,\"period_start\":\"\",\"period_end\":\"\",\"source_filter\":null,\"category\":\"\",\"stock_status\":null,\"sort_by\":null,\"compare_previous\":false,\"product_query\":\"roti susu lembut\",\"partner_query\":\"\",\"low_stock_only\":false,\"days_ahead\":0,\"unpaid_only\":false,\"quantity\":2,\"lot_code\":\"\",\"expires_on\":\"\",\"unsupported_action\":null,\"clarification_note\":\"\"}"}]}}]}`))
	}))
	defer srv.Close()

	provider := geminiProvider{
		key:      "test-key",
		model:    "gemini-3.5-flash-lite",
		endpoint: srv.URL,
		client:   &http.Client{Timeout: 5 * time.Second},
	}
	var plan aiToolPlan
	err := provider.Structured(context.Background(), "assistant_plan", "inst", "input", chatPlanSchema, &plan)
	if err != nil {
		t.Fatalf("Structured() failed: %v", err)
	}
	if attempts.Load() != 2 {
		t.Fatalf("expected 2 attempts after 503 retry, got %d", attempts.Load())
	}
	if plan.Tool != "prepare_opening_stock_draft" || plan.ProductQuery != "roti susu lembut" || plan.Quantity != 2 || plan.PeriodPreset != "" {
		t.Fatalf("unexpected decoded plan: %+v", plan)
	}
}

func TestConfiguredAssistantDailyLimit(t *testing.T) {
	cases := []struct {
		env  string
		want int
	}{
		{"", 200},
		{"50", 50},
		{"0", 200},
		{"invalid", 200},
		{"99999", 10000},
	}
	for _, tc := range cases {
		t.Setenv("AI_DAILY_LIMIT", tc.env)
		if got := configuredAssistantDailyLimit(); got != tc.want {
			t.Fatalf("AI_DAILY_LIMIT=%q => %d; want %d", tc.env, got, tc.want)
		}
	}
}

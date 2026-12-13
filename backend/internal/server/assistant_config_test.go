package server

import "testing"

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

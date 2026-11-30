package handler

import (
	"net/http"

	"github.com/firmanizzani/Lokama/backend"
)

func Handler(w http.ResponseWriter, r *http.Request) {
	backend.ServeHTTP(w, r)
}

package main

import (
	"log"
	"os"

	"github.com/firmanizzani/Lokama/backend/internal/server"
)

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	app, err := server.FromEnvironment()
	if err != nil {
		log.Fatal(err)
	}
	log.Fatal(app.Listen("127.0.0.1:" + port))
}

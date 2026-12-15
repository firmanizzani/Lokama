# Lokama

Lokama is a consignment management platform for Indonesian micro, small, and medium enterprises (UMKM). It helps local producers find stores willing to carry their products and gives both sides a shared record of stock, sales, and settlements.

In a consignment partnership, a producer leaves goods with a store and receives their agreed share when the goods sell. Lokama connects that workflow from partner discovery through payment confirmation. It also includes a separate sandbox where businesses and prospective investors can simulate expansion discussions.

## Features

| Area | What you can do |
| --- | --- |
| Public discovery | Browse the UMKM directory, product catalog, and map. Explore public profiles and find businesses looking for consignment partners. |
| Partnerships | Publish opportunities, send applications, and agree on prices and revenue shares. Both parties approve the same agreement version before activation. |
| Inventory and consignment | Track stock by batch, record shipments and partial receipts, request replenishment, handle returns, reconcile inventory, and monitor expiry dates. |
| Point of sale | Sell store-owned and consigned products in the same checkout. View transaction history, print receipts, and record corrections. |
| Settlements | Create invoices from consignment sales, log payments, attach evidence, and confirm receipts. |
| Reports and AI | Review sales, inventory, and partnership performance. When enabled, the AI assistant can answer supported operational questions and prepare opening-stock drafts for review. |
| Expansion sandbox | Publish expansion plans, express interest, discuss proposals privately, and grant or revoke access to business report summaries. The sandbox does not process real investments or fund transfers. |
| Communication and support | Chat with partners, receive notifications, submit support tickets, and report public profiles. Administrators can review reports and moderate accounts or content. |

The platform has separate workspaces for **UMKM operators**, **prospective investors**, and **administrators**. Public visitors can use the directory, catalog, and map without signing in.

## Tech stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, React Router, and TanStack Query |
| Interface | Tailwind CSS, project CSS, Radix UI Accordion, Lucide icons, and Motion |
| Backend | Go 1.26, Fiber v3, and pgx v5 |
| Database, authentication, and files | Supabase PostgreSQL, Supabase Auth, and Supabase Storage |
| Maps | Leaflet, OpenStreetMap tiles, and a configurable geocoder that defaults to Photon |
| Optional AI | OpenAI or Gemini, as configured on the backend |
| Deployment | Vercel serves the React build and routes API requests to the Go handler |

## Run locally

### Prerequisites

- Go 1.26, as specified in [go.mod](go.mod)
- Node.js 24 and npm
- A Supabase project with Auth, PostgreSQL, and Storage access

Run commands from the repository root. In PowerShell, create the local environment files:

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

| File | Variables to configure |
| --- | --- |
| `backend/.env` | Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `DATABASE_URL`. Set `MIGRATION_DATABASE_URL` to a direct or session pooler connection with migration permissions. |
| `frontend/.env` | Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for the same Supabase project. Use a publishable or anon key. Leave `VITE_API_BASE_URL` at `/api/v1` for local development. |

Keep server credentials in backend environment variables. Use a dedicated PostgreSQL runtime login with membership in `lokama_app` and a TLS connection for `DATABASE_URL`. The local `.env` files are ignored by Git.

Inspect and apply the SQL migrations:

```sh
go run ./backend/cmd/migrate
go run ./backend/cmd/migrate -apply
```

The migration runner records checksums and applies migrations in order. The application tables live in the `lokama` schema.

Add `http://localhost:5173/app` and `http://localhost:5173/atur-kata-sandi` to the allowed redirect URLs in Supabase Auth. Then start the API and frontend in separate terminals:

```sh
go run ./backend
```

```sh
npm ci --prefix frontend
npm run dev --prefix frontend
```

Open [localhost:5173](http://localhost:5173). Vite proxies `/api/v1` to Fiber on port `8080`. Use `/api/v1/health` to check whether the API is responding and `/api/v1/ready` to check database readiness.

### Optional configuration

- **Media uploads.** Set `SUPABASE_STORAGE_SERVER_CREDENTIAL` on the backend. The migrations configure private buckets for profile and product images (`lokama-images`) and settlement evidence (`lokama-payment-evidence`).
- **AI assistant.** Set `AI_PROVIDER`, `AI_MODEL`, and `AI_API_KEY` on the backend. Enable `AI_RECORD_ENABLED` or `AI_ANALYZE_ENABLED` for the capabilities you want to use.
- **Expansion sandbox.** Set `EXPANSION_SANDBOX=true` to enable simulation features.

## Demo workflow

Use a dedicated demo database. After running migrations and setting up the demo Auth accounts, run `go run ./backend/cmd/seed-demo` to inspect the seed plan. Add `-apply` to load sample businesses, products, inventory, and transactions. The runner expects an existing Auth user for `umkm@lokama.com` or `toko@example.invalid`. You can use `go run ./backend/cmd/seed-chat -apply` to add sample conversations once the required demo accounts are ready.

With the Toko Roti and Brownies Bu Rina accounts in separate browser sessions, follow one box of brownies through the workflow:

1. Open **Kemitraan** in both accounts to see the active agreement.
2. Record a shipment from the producer and confirm receipt from the store in **Konsinyasi → Pengiriman**.
3. Sell the consigned product in the store's **Kasir** and review its receipt and stock movement.
4. Issue an invoice from the producer, record the payment from the store, and confirm it from the producer in **Setoran**.

Additional synthetic datasets and media notes live in [database/seeds](database/seeds).

## Checks

Run the backend tests, static checks, and production frontend build from the repository root:

```sh
go test ./...
go vet ./...
npm run build --prefix frontend
```

To exercise the two-party business workflow using embedded PostgreSQL and mock Auth and Storage services:

```sh
npm ci --prefix tests/integration
go build -o ./lokama-integration.exe ./backend
node tests/integration/business-flow.mjs ./lokama-integration.exe
```

The integration suite uses local ports `44071` and `44072`. You can delete the generated executable after the test run.

## Deployment

Set the Vercel project root to the repository root. [vercel.json](vercel.json) defines the frontend build and rewrites, and [api/index.go](api/index.go) is the Go entry point. Configure backend and frontend environment variables in Vercel, apply migrations to the target Supabase project, and add the deployment's Auth redirect URLs. On a preview deployment, check a direct link to a frontend route, `/api/v1/ready`, and the sign-in or password-reset flow.

## Repository structure

| Path | Contents |
| --- | --- |
| [frontend/](frontend/) | Public pages and role-specific workspaces |
| [backend/internal/server/](backend/internal/server/) | API routes, authorization, and business logic |
| [backend/cmd/](backend/cmd/) | Migration and demo data commands |
| [database/migrations/](database/migrations/) | Versioned PostgreSQL migrations |
| [database/seeds/](database/seeds/) | Demo fixtures |
| [tests/](tests/) | Unit and integration checks |

See [PRD_Lokama.md](PRD_Lokama.md) for product requirements and [build.md](build.md) for implementation notes.

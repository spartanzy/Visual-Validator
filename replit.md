# FE Rewrite QA Validator

An internal QA automation web app for comparing Stage and QA frontend environments — visual diff, functional journeys, defect suggestion, and test case generation.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/qa-validator run dev` — run the React frontend
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React 19 + Vite, TanStack Query, shadcn/ui, Tailwind CSS v4, wouter routing
- API: Express 5, pino logging
- DB: SQLite via `better-sqlite3` (no external DB required)
- Validation: Zod (`zod/v4`), generated from OpenAPI spec via Orval
- API codegen: Orval (from OpenAPI spec in `lib/api-spec/openapi.yaml`)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — source of truth for the API contract
- `lib/api-client-react/src/generated/` — generated React Query hooks
- `lib/api-zod/src/generated/` — generated Zod schemas
- `artifacts/api-server/src/lib/db.ts` — SQLite schema + seed data (7 tables)
- `artifacts/api-server/src/routes/` — Express route handlers
- `artifacts/qa-validator/src/pages/` — 10 frontend pages
- `artifacts/api-server/uploads/designs/` — uploaded Figma baseline screenshots

## Architecture decisions

- SQLite (`better-sqlite3`) chosen over PostgreSQL to avoid `DATABASE_URL` requirement — simpler local dev
- OpenAPI-first: all API endpoints defined in `openapi.yaml`, hooks + schemas generated from it
- Mock validation simulator in `validation-runs.ts` — async setTimeout loop that writes mock results; real Playwright automation is a future integration
- Visual comparison rule: QA screenshots vs approved Figma baselines (not vs Stage); Stage used for functional comparison only
- `better-sqlite3` must be in `onlyBuiltDependencies` in `pnpm-workspace.yaml` to compile its native binding

## Product

9 screens:
- **Dashboard** — KPI cards (runs, page mappings, journeys, test cases) + recent runs
- **Environments** — manage Stage/QA base URLs (CRUD)
- **Credentials** — login credentials per environment (stored as reference notes only)
- **Page / Route Mappings** — map equivalent pages between Stage and QA with viewport config
- **Design Baselines** — upload approved Figma exports per page as visual diff baselines
- **Test Journeys** — multi-step user flows (supports destructive-flag opt-in)
- **Run Validation** — configure and trigger mock validation runs (select pages + journeys)
- **Reports** — view run results with defect suggestions, pass/fail breakdown, export CSV
- **Generated Test Cases** — manual, Gherkin, or Playwright test cases; copy/export
- **Settings** — visual diff threshold, viewport, timeout, safety guardrails

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- `better-sqlite3` native binding: must have `better-sqlite3` in `onlyBuiltDependencies` in `pnpm-workspace.yaml`, then run `pnpm install`. Rebuild with `PYTHON=<nix-python-path> pnpm install` if bindings fail.
- Dashboard `passRate` from API is already a 0–100 integer — do not multiply by 100 in the UI.
- Uploads served at `/api/uploads/designs/` — configured in `app.ts` as static middleware.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details

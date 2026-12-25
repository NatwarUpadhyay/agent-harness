<div align="center">

<img src="docs/logo.svg" alt="Harness logo" width="72" height="72" />

# Harness

**Design, simulate, and share AI agent flows on a canvas.**

Live preview: **[harness-flow-control.lovable.app](https://harness-flow-control.lovable.app)**

[![CI](https://github.com/NatwarUpadhyay/agent-harness/actions/workflows/ci.yml/badge.svg)](https://github.com/NatwarUpadhyay/agent-harness/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Go worker](https://img.shields.io/badge/Go-scheduler%20worker-00ADD8?logo=go&logoColor=white)](worker)

</div>

---

## What it is

**Harness** is a visual workspace for AI agents. Drag building blocks onto a node-based
canvas, wire them into flows, and press **Simulate** to watch the flow run step by step.
Around the canvas it adds the parts a team needs to run agents for real: prompt
versioning, agents and tools, datasets, evaluations, live runs on a schedule, usage and
cost tracking, budgets, audit logs, roles, and SSO/SCIM.

It is built for makers sketching agent logic, engineers prototyping LLM pipelines,
educators teaching control flow, and teams that need governance, observability, and
access control around their AI workflows.

### Why use it

- **Sketch fast** — drag nodes from a sidebar and connect ports with no setup.
- **See it run** — simulation highlights each step and shows how decisions propagate.
- **Start from templates** — load a starter workflow and change it.
- **Iterate with prompts** — version, preview, and render `{{variable}}` templates in real time.
- **Run experiments** — A/B variants with simulated trial batches and an auto-detected winner.
- **Ground flows in data** — upload CSV, JSON, JSONL, or Markdown datasets and inspect them first.
- **Track spend** — per-employee, per-model token usage and cost analytics with CSV export.
- **Run unattended** — scheduled and webhook-triggered runs with retries and full traces.
- **Stay compliant** — tamper-evident audit log, scoped API keys, workspace roles, and SSO/SCIM.
- **Stay in flow** — undo/redo, auto-layout, snapshots, and a first-visit guide.

---

## Current status

![Harness canvas with a monochrome onyx theme](docs/hero.svg)

**MVP launch ready.** Auth, cloud persistence, the canvas, the production execution
engine, scheduling, remediation guardrails, cost governance, billing meters, team
invitations, workspace sharing, and the pricing page are wired end to end. Workspace data
(workflows, runs, prompts, agents, tools, datasets, budgets, activity, memberships,
integrations) is stored in the cloud with workspace (`owner_id`) scoping, so teammates
see the same resources across sessions and devices.

- **Test suite:** 24 files / 190 tests, plus a clean TypeScript check and production build.
- **Phase 119 (latest):** **Onyx** black-and-white theme, a new Harness mark and
  favicon, and an **Azure** page that maps the common Azure blockers to the
  features that solve them. Bicep now stores secrets in Key Vault behind a
  managed identity and keeps one warm web replica by default. See
  [`docs/AZURE.md`](docs/AZURE.md).
- **Phase 118:** **Duplicate rows** and **Unique rows** filters help inspect
  data quality within the stored preview. Compare all columns or a single column,
  with optional case sensitivity. Duplicate mode retains every repeated occurrence;
  unique mode retains values occurring exactly once. Copies and exports stay aligned.
- **Phase 117:** the dataset preview filter gains an **Is not empty** mode — the
  mirror of **Is empty** — keeping only rows whose cells all have a value, across every
  column or just the one you pick. Copies and exports use the same rows.
- **Phase 116:** the dataset preview filter has an **Is empty** mode that finds
  blank, whitespace-only, and missing cells. Scope it to one column or all columns; copies
  and exports use the same rows.
- **Next up:** mobile approvals for incident triage and budget approvals, plus scheduled
  regression evals against production traces.

The published build is at **[harness-flow-control.lovable.app](https://harness-flow-control.lovable.app)**.

---

## What's inside

### Build and run agents
- **Harness canvas** — React Flow workspace with drag-from-sidebar nodes, port-to-port
  connections, viewport-aware drop, and topological auto-layout.
- **Simulate** — run any wired flow and watch each node activate in sequence.
- **Runs** — execute saved workflows against live models through the Lovable AI gateway.
  Nodes run in topological order; each step's output, tokens, latency, and cost are saved
  as a per-node trace. Transient failures retry up to 3 times with backoff, and any failed
  run can be replayed.
- **Schedules & triggers** — recurring runs (15m / hourly / 6h / daily / weekly), inbound
  webhook URLs with a token, pause/resume, manual fire, and next/last-run forecasts. A
  signed tick endpoint (`/api/public/scheduler/tick`) runs everything due.
- **Agents, tools, and MCP** — a workspace-shared agent fleet, tool registry, and MCP
  connections.
- **Prompt library** — versioned prompts with `{{variable}}` extraction, live rendering,
  notes, and workspace sharing.
- **Templates and library** — starter workflows plus a community library of public flows
  to clone.
- **Collaboration** — multi-cursor presence, live activity stream, node editing locks,
  threaded node comments, canvas snapshots, and public read-only share links at
  `/share/:id`.

### Data, quality, and evaluation
- **Datasets** — drag-drop upload for CSV, JSON, JSONL, and Markdown, with automatic
  parsing, column detection, a ~50-row preview, and curated seed corpora.
- **Dataset preview workbench** — a full data grid: row filter with match modes
  (contains / starts with / ends with / exact / doesn't contain / doesn't equal / matches
  pattern / doesn't match pattern / is empty / is not empty / duplicate rows / unique rows), single-column scope, case sensitivity,
  recent-filter history, amber match highlighting, sortable columns, row numbers, sticky
  headers, wrap text, column show/hide/reorder, row selection (checkboxes, shift-click
  ranges, Ctrl/⌘+A), and copy/export of visible or selected rows as JSON, CSV, or
  Markdown. View preferences are remembered per dataset.
- **Evaluations** — dataset picker, weighted rubric panel, persisted run history,
  per-run drawer, and two-run comparison with per-metric deltas.
- **Experiments** — A/B variants with adjustable success-rate and latency knobs,
  animated trial batches, and auto-detected winners.
- **Topology audit** — cycle/self-loop detection, orphan and unreachable nodes, dead
  ends, high fan-out, a structural-health score, and the highest-latency critical path.
- **Reliability SLOs** — per-service availability and p95 latency objectives, rolling
  28-day error budgets, burn-rate alerts, and time-to-exhaustion forecasts.

### Cost, billing, and governance
- **Usage & cost** — per-employee, per-model token tracking, daily spend charts, team
  filters, and CSV export.
- **Budgets & enforcement** — per-team spend caps, month-end burn forecasts, breach
  modes (notify / throttle / block), z-score anomaly detection, and a run simulator.
- **Auto-remediation** — anomalies and alerts can trigger remediation workflows behind
  guardrails: mode (manual / approval / automatic), hourly caps, per-team budgets,
  cooldowns, and a persisted attempt ledger at `/remediation`.
- **Alerts & incidents** — rule-driven alerting for cost, latency, error rate, and audit
  anomalies, with incident triage and notification routing.
- **Billing** — plans and usage meters (seats, runs, tokens, monthly spend), run-time
  entitlement checks, metered usage events, invoice estimates, usage CSV export, and
  signed billing webhooks. `/pricing` has self-serve Stripe Checkout (add
  `STRIPE_SECRET_KEY` to enable paid checkout; otherwise it falls back to a sales
  hand-off).
- **Governance** — workspace roles (owner / admin / operator / analyst / viewer) enforced
  server-side, a capability matrix, member invites, and access controls.
- **Enterprise auth** — SSO settings, domain enforcement, and a SCIM 2.0 endpoint at
  `/api/public/scim/v2` for Okta, Entra, and Google Workspace.
- **Observability** — audit log (tamper-evident SHA-256 chain), API keys with scoped
  permissions, activity feed, and a notification bell.

### Navigation map

| Group | Pages |
| --- | --- |
| Core | Dashboard, Control room, Get started, Projects, Library |
| Agent system | Harness, Runs, Schedules, Agents, Planner, Memory, Context, Retriever, Optimizer, Topology audit |
| Configuration | Models, Prompt library, Tools, MCP, Integrations |
| Quality | Evaluations, Reliability SLOs, Observability, Alerts, Activity, Experiments, Policies, Datasets, Usage & Cost, Budgets, Enforcement, Remediation ledger, Audit Log |
| Growth | Deployments, Azure, Research |
| System | Governance, Enterprise auth, API Keys, Settings |

Public routes: `/login`, `/reset-password`, `/pricing`, `/checkout/success`, `/share/:id`.

---

## Tech stack

- **TanStack Start** (React 19, Vite 8, SSR-ready)
- **TanStack Router** file-based routing + **TanStack Query**
- **Tailwind CSS v4** with a semantic token design system
- **shadcn/ui** + Radix primitives
- **React Flow** for the harness canvas
- **Supabase** (Lovable Cloud) for auth, Postgres, RLS, and server functions
- **Stripe** for checkout and metered billing (optional)
- **Zustand** for lightweight UI state
- **Vitest** + Testing Library for the regression suite
- **Go scheduler worker** (`worker/`) with a Redis leader lock (optional)

### Architecture

```mermaid
flowchart LR
  Browser --> Web[TanStack Start web app\nDockerfile]
  Web --> Supabase[(Supabase:\nauth, Postgres, RLS)]
  Web --> AI[Lovable AI gateway]
  Worker[Go worker\nworker/] -->|POST /api/public/scheduler/tick\nx-scheduler-secret| Web
  Worker --> Redis[(Redis leader lock)]
  Worker -->|/healthz /metrics| Ops[Monitoring]
```

The scheduler tick endpoint is safe to call from anywhere. The worker adds
two things the web app cannot do alone: retry with backoff, and a Redis leader
lock so only one replica ticks when several are running.

---

## Getting started

```sh
bun install
bun dev
```

Then open the local URL Vite prints.

### Environment

`.env` is not tracked. Copy `.env.example` to `.env` and fill in your own
Supabase values (the public anon key is enough for local development):

- `SUPABASE_URL`, `SUPABASE_PROJECT_ID`, `SUPABASE_PUBLISHABLE_KEY`
- `VITE_SUPABASE_URL`, `VITE_SUPABASE_PROJECT_ID`, `VITE_SUPABASE_PUBLISHABLE_KEY`

Do not edit the `VITE_SUPABASE_*` values by hand. Optional server secrets for paid billing
(`STRIPE_SECRET_KEY`) and scheduled runs (`SCHEDULER_SECRET`) are set in the deployment
environment, never in the browser. Never put a service-role key in a `VITE_` variable.
See [SECURITY.md](SECURITY.md).

### Scripts

| Command | What it does |
| --- | --- |
| `bun dev` | Start the dev server |
| `bun run build` | Production build |
| `bun run test:run` | Run the full test suite once |
| `bun run lint` | Run ESLint |
| `bun run format` | Format with Prettier |

### Tests

The Vitest + Testing Library suite (24 files / 190 tests) covers the main interactive
surfaces and pure logic: harness canvas, dashboard, header/sidebar, evaluations, agents,
projects, login, dataset filtering, usage math, retry logic, SLOs, billing, anomaly
detection, spend attribution, remediation policy/teams/analytics, cost remediation, burn
recommendations, and context graph/topology tooling.

It is a focused regression layer rather than exhaustive coverage for every page, so it is
a good place to add checks when you change a screen.

---

## Context mapping & token optimization

The repo includes a context mapping system that builds a knowledge graph of the codebase
for token-efficient agent context loading.

- **Knowledge graph** — file relationships, imports, and entities.
- **Token optimization** — load only relevant context (typically 5–10 KB instead of 50 KB+ per query).
- **Loop detection** — circular dependencies found with DFS.
- **Semantic clustering** — group files by directory and type.
- **Entry point detection** — files with no incoming dependencies.

The tooling lives in `context/`:

- `knowledge_graph.json` — the generated graph.
- `graph_builder.py` — rebuild the graph.
- `loops/loop_detection.py` — circular dependency analyzer.
- `integration_template/` — drop-in components for other projects.

```sh
python3 context/graph_builder.py
python3 context/loops/loop_detection.py
```

The same graph and loop logic also powers the in-app **Topology audit** page against
agent flows.

---

## Try it live

1. Open **[harness-flow-control.lovable.app](https://harness-flow-control.lovable.app)**.
2. Sign in or create an account.
3. Go to **Harness**.
4. Drag a node from the sidebar onto the canvas.
5. Drag from one node's output port to another node's input port.
6. Click **Simulate** and watch the flow run.
7. Open **Usage & Cost** to see token and cost analytics, or **Runs** to execute the flow
   against live models.
8. Export the JSON or create a public share link.

---

## Scheduler worker (Go)

`worker/` is a small Go service that calls the signed tick endpoint. It runs
one tick at a time across replicas with a Redis lock, retries 5xx/429 with
backoff (500ms, 1s), and exposes `/healthz` and Prometheus `/metrics`.

```sh
cd worker
go test ./...
APP_URL=http://localhost:3000 SCHEDULER_SECRET=dev \
  REDIS_URL=redis://localhost:6379/0 go run .
```

| Variable | Default | Purpose |
| --- | --- | --- |
| `APP_URL` | required | Base URL of the web app |
| `SCHEDULER_SECRET` | required | Must match the app's `SCHEDULER_SECRET` |
| `SCHEDULER_INTERVAL` | `60s` | Time between ticks |
| `WORKER_PORT` | `9090` | Health and metrics port |
| `REDIS_URL` | none | Leader lock; in-memory lock if unset (single replica only) |
| `TICK_TIMEOUT` | `30s` | Timeout per tick attempt |

Metrics: `harness_ticks_total`, `harness_tick_failures_total`,
`harness_runs_fired_total`, `harness_last_tick_success_timestamp_seconds`,
`harness_tick_duration_seconds_sum` / `_count`.

## Azure

Most teams hit the same blockers when they put an agent harness on Azure:
unclear access, surprise token spend, weak audit trails, schedule collisions at
scale, and secrets spread across pipeline variables and laptops.

Harness answers each one in the product:

- **Access:** workspace roles, Entra ID SSO, SCIM, and scoped API keys.
- **Cost:** budgets, notify / throttle / block modes, anomaly detection, and a
  remediation ledger.
- **Proof:** per-node run traces, prompt versions, and a SHA-256 audit chain.
- **Schedules:** a Go worker with a Redis leader lock, retries, health, and
  Prometheus metrics.
- **Quality:** eval comparison, A/B experiments, topology audit, and dataset
  preview filters.
- **Secrets:** Bicep stores the Redis URL and scheduler secret in Key Vault.
  Container Apps read them with a managed identity.

The in-app **Azure** page has the full mapping, a saved readiness checklist, and
copyable commands. The long form is in [`docs/AZURE.md`](docs/AZURE.md).

## Deployment notes

- Branch history is connected to Lovable. Do not force push or rewrite pushed commits.
- Database schema changes go in `supabase/migrations/` and are applied through the
  Lovable Cloud workflow.
- LLM calls go through the Lovable AI gateway; keep server keys out of the browser.
- Run `bun run build` and `bun run test:run` before pushing.
- Local full stack: `cp .env.example .env`, fill Supabase values, then
  `docker compose up --build` (web on 3000, worker metrics on 9090, Redis).
- Azure: `infra/bicep/main.bicep` creates Container Apps (web + worker),
  Azure Cache for Redis, Key Vault, a managed identity, and Log Analytics.
  Parameters: `webImage`, `workerImage`, optional `registryServer`,
  `registryUsername`, `registryPassword`, `supabaseUrl`,
  `supabasePublishableKey`, `schedulerSecret`, `webMinReplicas` (default 1),
  `redisSku`. Build the images from `Dockerfile` and `worker/Dockerfile`.
  Full guide: [`docs/AZURE.md`](docs/AZURE.md).

## Next up

1. **Deeper eval coverage** — scheduled regression evals against production traces, with drift alerts.
2. **Mobile approvals** — a lightweight mobile view for incident triage and budget approvals.
3. **Dataset preview power tools** — saved filter presets and larger persisted previews.

See [`roadmap.md`](roadmap.md) and [`docs/DEMO_TEST_PLAN.md`](docs/DEMO_TEST_PLAN.md) for
more detail.

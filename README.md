<div align="center">

![Harness](docs/hero.png)

# Harness

**Design, simulate, and share AI agent flows on a canvas.**

Live preview: **[harness-flow-control.lovable.app](https://harness-flow-control.lovable.app)**

</div>

---

## What it is

**Harness** is a visual operating system for AI agents. It gives you a node-based canvas where you can drag building blocks, wire them into agentic flows, and hit **Simulate** to watch the whole thing run step by step. Beyond the canvas, it includes a full enterprise stack: prompt versioning, experiments, datasets, evaluations, usage & cost tracking, audit logs, and scoped API keys.

It is built for teams who want a shared visual language for AI systems before writing code — makers sketching agent logic, engineers prototyping LLM pipelines, educators teaching control flow, and enterprise teams who need governance, observability, and access control around their AI workflows.

### Why use it

- **Sketch fast** — drag nodes from a sidebar and connect ports without any setup.
- **See it run** — simulation highlights each step and reveals how decisions propagate.
- **Start from templates** — choose from starter workflows to learn the tool quickly.
- **Iterate with prompts** — version, preview, and render `{{variable}}` templates in real time.
- **Run experiments** — A/B variants with animated trial batches and auto-detected winners.
- **Ground flows in data** — upload CSV/JSON/JSONL datasets and inspect them before wiring them in.
- **Track spend** — per-employee, per-model token usage and cost analytics with CSV export...
- **Invite the team** — send email invitations, assign roles, and manage pending/active members from Settings.
- **Stay compliant** — tamper-evident audit log and scoped API keys with request tracking.
- **Stay in flow** — undo/redo, auto-layout, snapshots, and a first-visit onboarding card keep the canvas friction-free.

---

## Current status

> **MVP launch ready** — auth, cloud persistence, the harness canvas, the production execution engine, scheduling, remediation guardrails, cost governance, fleet-wide burn recommendations, a server-persisted activity feed, real-time notifications, billing meters & plan enforcement, metered usage billing, team invitations, invoice lifecycle tools, workspace-scoped resource sharing, and a public pricing page with Stripe checkout scaffolding are all live and wired end to end. Team budgets, activity events, plan entitlements, usage events, team memberships, billing webhooks, workflows, runs, prompts, agents, and tools are now persisted in the cloud with workspace (`owner_id`) scoping, so every teammate sees the same resources, caps, enforcement settings, notifications, colleagues, agent fleet, tool registry, and usage limits across sessions and devices. The regression suite runs green (185 tests) with a passing preview build and no issues found by the latest basic security checks (deep code analysis has not been refreshed). The latest published build is at **[harness-flow-control.lovable.app](https://harness-flow-control.lovable.app)**.
>
- **Phase 116 — Empty-value filter:** the dataset preview's **Is empty** mode finds blank, whitespace-only, and missing cells without requiring filter text. Scope it to one column or search every column; copies and exports use the same rows, and the choice is remembered per dataset. Regression suite: 185 tests.
- **Phase 115 — Filter shortcut:** press `/` anywhere in the open dataset preview to jump straight to the row filter (its text is selected so you can retype). The shortcut is ignored while typing in another field. Regression suite: 184 tests.
- **Phase 114 — Invalid pattern feedback:** pattern filters show a clear validation message when brackets or parentheses are incomplete. Both positive and negative pattern modes show no rows until corrected, and copies and exports follow the same validation. Regression suite: 184 tests.
- **Phase 113 — Pattern highlight fix:** "Matches pattern" no longer repeats cell text when the pattern uses parentheses.
- **Phase 112 — Doesn't match pattern:** the dataset preview filter can hide rows matching a regular expression; scope, case sensitivity, copies and exports all follow it, and the choice is remembered per dataset.
> **Phase 111 — "Matches pattern" filter** — filter rows with a regular expression, with matches highlighted in the table; invalid patterns match nothing instead of breaking the preview, case-sensitivity and column scope apply, copies and exports follow the same rows, and the mode is remembered per dataset. All 179 regression tests pass.

> **Phase 110 — "Doesn't end with" filter** — hide rows whose value ends with the filter text, finishing the negative match-mode family (contains, starts with, ends with, exact, doesn't contain, doesn't equal, doesn't start with, doesn't end with); remembered per dataset, case-sensitivity aware, and respected by copies and exports. All 178 regression tests pass.

> **Phase 109 — "Doesn't start with" filter** — hide rows whose value begins with the filter text, completing the negative match-mode family; remembered per dataset, case-sensitivity aware, and respected by copies and exports. All 177 regression tests pass.
>
> **Phase 108 — Recent filter history** — the dataset preview now remembers your last five row filters per dataset. Type a filter and press Enter (or click away) to save it, then re-apply any recent filter from the new "Recent" dropdown next to the filter box. The history survives closing the preview or reloading the page, and "Clear history" empties it. Verified in a signed-in preview, including persistence after a full reload; all 176 regression tests pass.

> **Phase 107 — "Doesn't equal" filter** — hide rows whose value exactly matches the filter text; remembered per dataset and respected by copies and exports.

> **Phase 106 — "Doesn't contain" filtering** — the dataset preview filter can now hide every row that mentions a term (across all columns or just the chosen one). Case sensitivity applies, copies and downloads use the same rows as the table, and the choice is remembered per dataset; Reset view restores Contains. All 171 regression tests pass.

> **Phase 105 — Ends-with filtering** — the dataset preview can now match values ending with the filter text. The suffix is highlighted, column scope and case sensitivity apply, and copies and downloads use the same rows as the table. The choice is remembered per dataset after reopening or reloading; Reset view restores Contains. Verified in a signed-in preview with clipboard and JSON download checks; all 170 regression tests pass.
>
> **Phase 104 — Filter match modes** — the dataset preview's filter now has a match-mode picker: **Contains** (the old behaviour), **Starts with**, or **Exact match**. "T-90211" as `-90211` finds the row under Contains but nothing under Starts with, and only the full value finds it under Exact match. Highlights, the "Showing X of Y" counts, the empty state ("No preview rows start with …"), and every copy and export all follow the chosen mode, the mode is remembered per dataset alongside the filter text, scope and case toggle (it survives closing the preview or a page reload), and "Reset view" puts it back to Contains.
>
> **Phase 103 — Column-scoped exports** — Copy rows, Copy as CSV/Markdown, Export CSV and Export JSON now use the exact same single-column search scope as the visible dataset preview. Filtering one column can no longer add hidden matches from other columns to clipboard copies or downloaded files; the table and every export now share one filtering implementation.
>
> **Phase 102 — Case-sensitive filter matching** — the dataset preview's filter has a new "Aa" toggle: switch it on and the row filter matches uppercase and lowercase exactly, so "Acme" no longer picks up "acme.co". Highlights, row counts, and every copy and export respect the stricter matching, the choice is remembered per dataset alongside the filter itself (it survives closing the preview or a page reload), the count line notes "(case-sensitive)" while it's on, and "Reset view" clears it.

> **Phase 101 — Column-scoped row filter** — the dataset preview's filter now has a scope picker: pick a single column next to the "Filter rows…" box and the filter matches only that column instead of every column. The chosen scope is remembered per dataset along with the filter itself (it survives closing the preview or a page reload), the row counts read "matching … in <column>", and "Clear filter" and "Reset view" restore "All columns".
>
> **Phase 100 — Remembered wrap text** — the dataset preview now remembers the wrap-text preference per dataset: turn wrapping on for long values, close the preview or reload the page, and it comes back still wrapped. "Reset view" clears it along with the filter, sort and column layout.
>
> **Phase 99 — Remembered filter & sort** — the dataset preview now remembers the row filter text and the sort column and direction per dataset: filter to "acme.co", sort by ticket ID descending, close the preview or reload the page, and it comes back exactly as you left it. "Reset view" (and the empty-state "Clear filter") clears the memory, and a stale sort column from a changed dataset is ignored on restore.
>
> **Phase 98 — Reset column layout** — the Columns panel now has a "Reset layout" button that restores the dataset's natural column order and shows every column in one click, clearing both remembered preferences (hidden columns and custom order) for that dataset. It stays disabled while the layout is already pristine, so it's always obvious whether anything has been customized.
>
> **Phase 97 — Column reordering** — the dataset preview's "Columns" dropdown now has up/down arrows on every column: move a column earlier or later and the table, every copy and every export (JSON, CSV, Markdown, selected rows included) follows the new order. The order is remembered per dataset — close and reopen (even after a reload) and it stays — and "Reset view" restores the dataset's natural column order.
>
> **Phase 96 — Remembered column visibility** — the dataset preview now remembers which columns you hid per dataset: hide a column, close the preview, reopen it later (even after a full page reload) and it stays hidden, with the copy and export buttons still leaving it out. "Show all" or "Reset view" clears the memory, and stale column names from a changed dataset are ignored on restore.
>
> **Phase 95 — Column show/hide** — the dataset preview has a "Columns" dropdown: untick any column to hide it from the table, and every copy or export of the selected rows (JSON, CSV, Markdown) leaves hidden columns out. The last visible column can't be hidden, "Show all" restores everything, "Reset view" clears hidden columns too, and the preview title shows a live "2/3 columns" tally while anything is hidden.
>
> **Phase 94 — Keyboard selection shortcuts** — in the dataset preview, Ctrl/⌘+A now selects every visible row and Ctrl/⌘+Shift+A clears the selection (disabled while typing in the filter box), with the shortcuts listed right on the row-count line alongside the filter, sort and shift-click selection.
> **Phase 93 — Shift-click range selection** — holding Shift while ticking a row checkbox in the dataset preview now selects (or clears) the whole range from the previously ticked row, in the current filter and sort order — spreadsheet-style bulk picking without dragging.
> **Phase 92 — Selection at a glance** — selected rows in the dataset preview now stay highlighted with a subtle accent tint while you scroll, and the header row count line shows a live "N selected" tally (with a separate "in view" note when a filter hides part of the selection), so it's always clear exactly what the copy and export buttons will pick up.
> **Phase 91 — Export selected as Markdown** — completing the selection export set, the dataset preview's row selection now also has an "Export selected as Markdown" button that downloads the chosen rows as a `.md` table file (named after the dataset and row count), with the current filter and sort order respected.
> **Phase 90 — Invert selection** — the dataset preview's row selection now has an "Invert selection" button that flips which of the currently visible rows are selected, making "everything except these" picks one click.
> **Phase 89 — Export selected as JSON** — completing the selection export set, the dataset preview's row selection now also has an "Export selected as JSON" button that downloads the chosen rows as a pretty-printed `.json` file (named after the dataset and row count), with the current filter and sort order respected.
> **Phase 88 — Export selected as CSV** — the dataset preview's row selection now has an "Export selected as CSV" button that downloads the chosen rows as a `.csv` file (named after the dataset and row count), with the current filter and sort order respected and values properly escaped.
> **Phase 87 — Copy selected as Markdown** — completing the selection copy set, the dataset preview's row selection now also has a "Copy selected as Markdown" button that copies the chosen rows as a Markdown table (filtered and sorted order respected), ready to paste into docs and chat.
> **Phase 86 — Copy selected as CSV** — alongside "Copy selected" (JSON), the dataset preview's row selection now has a "Copy selected as CSV" button that copies the selected rows as properly escaped CSV (filtered and sorted order respected), ready to paste into spreadsheets.
> **Phase 85 — Select rows** — the dataset preview now has checkboxes (plus a select-all header) so you can pick specific rows and copy just the selection as JSON with one click, in the current filter and sort order.
> **Phase 84 — Live row count** — the dataset preview now shows "Showing X of Y preview rows" above the table, updating live as you filter and sort, with the active filter text called out.
>
> **Phase 83 — Click to copy a cell** — clicking any cell in the dataset preview copies its value straight to the clipboard, so a single field can be grabbed without opening a row or column copy first.
>
> **Phase 64 — Dataset library sorting** — The dataset library can now be sorted by newest, name, row count, or size, combined with the existing search and type filters.
>
> **Phase 82 — Copy a column** — hovering a column header in the dataset preview reveals a copy button that copies every value in that column (filtered and sorted rows included) to the clipboard as JSON — handy for pulling a single field into prompts, evals, or scripts.
> **Phase 81 — Empty preview state** — when a row filter matches nothing, the dataset preview now says so inside the table and offers a one-click "Clear filter" instead of showing an empty grid.
> **Phase 80 — Filter matches highlighted** — typing in the preview's "Filter rows" box now highlights the matching text in amber inside the visible cells, so you can see exactly why a row matched instead of scanning the whole table.
> **Phase 79 — Esc to close** — pressing the Escape key now closes the dataset preview window, matching standard modal behavior.
> **Phase 78 — Sticky preview header** — the dataset preview table now keeps its column headers pinned while you scroll through long previews, with the table body scrolling in its own panel.
> **Phase 77 — Wrap text toggle** — the dataset preview now has a "Wrap text" toggle that wraps long cell values in place, so full prompts and outputs can be read without hovering for tooltips.

> **Phase 76 — Copy as CSV** — the dataset preview toolbar now has a "Copy as CSV" button that copies the filtered (and sorted) preview rows to the clipboard as properly escaped CSV, ready to paste into spreadsheets.
> **Phase 75 — Copy as Markdown** — the dataset preview toolbar now has a "Copy as Markdown" button that copies the filtered (and sorted) preview rows as a Markdown table, ready to paste into docs, READMEs, or issues.
> **Phase 74 — Copy a single row** — hovering any row in the dataset preview reveals a copy button that copies just that row to the clipboard as JSON.
> **Phase 73 — Row numbers** — the dataset preview table now shows a "#" row-number column, making it easy to reference specific preview rows in reviews and discussions.
> **Phase 72 — Reset view** — the dataset preview shows a "Reset view" button whenever a row filter or column sort is active, clearing both in one click.

> **Phase 71 — Exports follow sort order** — Copy rows, Export CSV and Export JSON in the dataset preview now keep the column sort you picked, along with the row filter.

> **Phase 70 — Sortable preview columns** — Column headers in the dataset preview modal are now clickable: click to sort ascending, again for descending, and a third time to clear. Numeric columns sort numerically; sorting combines with the row filter.

> **Phase 69 — Copy rows to clipboard** — The dataset preview modal now has a "Copy rows" button that copies the filtered preview rows to the clipboard as pretty-printed JSON, so rows can be pasted straight into prompts, evals, or docs without downloading a file.

> **Phase 68 — Filter-aware exports** — "Export CSV" and "Export JSON" in the dataset preview now download only the rows matching the "Filter rows" box, with a clear message when nothing matches.

> **Phase 67 — Export preview as JSON** — The dataset preview modal now offers an "Export JSON" download next to "Export CSV", bundling the dataset's name, kind, columns, row count, and stored preview rows into a single pretty-printed JSON file.

> **Phase 66 — Search inside datasets** — The library search box now matches column names as well as dataset names, and the preview modal has a "Filter rows" box that narrows the stored preview rows across every column, with a match count.

> **Phase 65 — Copy dataset schema** — The dataset preview modal now has a "Copy columns" button that copies the dataset's column names to the clipboard in one click, so schemas can be pasted straight into prompts, eval rubrics, or docs.

> **Phase 63 — Dataset curation: rename + column profile** — Workspace owners can rename any dataset inline from the library (new `renameDataset` server function plus an owner-only `UPDATE` policy on `public.datasets`; teammates get a clear "Only the workspace owner can rename datasets" error). The preview modal also gained a Column profile panel that reports fill rate, distinct-value count, and a sample value per column, computed from the stored preview rows.
>
> **Phase 62 — Honest dataset deletes + preview export** — Deleting a dataset now tells the truth: `deleteDataset` asks for the deleted rows back, so a blocked delete (a teammate who isn't the workspace owner) raises "Only the workspace owner can delete datasets" instead of silently succeeding, and the page only shows the success toast after the server confirms. Dataset previews can also be exported — an "Export CSV" button in the preview modal downloads the stored preview rows with proper CSV escaping.
>
> **Phase 61 — Workspace-shared dataset library** — Datasets moved out of browser-only storage into a new RLS-backed `public.datasets` table scoped to the workspace: every member sees the same uploads, previews, and curated seed corpora (support tickets, golden eval set, red-team prompts), while only the workspace owner can delete entries. Files are still parsed locally in the browser — only metadata and a ~50-row preview are persisted — via new `listDatasets` / `saveDataset` / `deleteDataset` server functions, and the curated seeds are inserted once per workspace by the idempotent `seedDatasets` seed.
>
> **Phase 60 — Quality hardening** — Five project-monitoring findings resolved. Evaluation runs now carry the agent's name through the table, detail drawer, and side-by-side comparison. Sharing a prompt whose name contains `_` or `%` matches by exact (case-insensitive) name, so it can never update the wrong library entry. Test/Disconnect on Integrations is enforced owner-only server-side — teammates get a clear error instead of a fake success. And a corrective migration merges version history before any duplicate prompt cleanup, so shared prompt history can never be silently dropped again.
>
> **Phase 59 — Persisted evaluation history** — Evaluations is now a real workflow instead of a static table. A new RLS-backed `public.eval_runs` table stores every run (score, pass rate, per-rubric breakdown, latency, cost, duration) with workspace scoping: members see the shared history, only the workspace owner can delete runs. "New run" opens an agent picker, scores the selected agent against the active dataset server-side across all seven rubrics, and persists the result so head-to-head comparison works on real history.
> **Phase 57 — Workspace-scoped agents & tools + prompt sharing deduplication** — the `agents` and `tools` tables now carry an `owner_id` workspace key with RLS policies that let every workspace member view the shared agent fleet and tool registry while restricting create, edit, and delete to the workspace owner. Demo seeding and the Agents/Tools pages now stamp `owner_id` on every row. Sharing a prompt to the workspace library a second time appends a new version to the existing entry instead of creating a duplicate, backed by a unique `(owner_id, name)` constraint.
>
> **Phase 58 — Live integrations with server-side key vaulting** — the Integrations hub is no longer demo data: every vendor card now connects for real. A new `public.integrations` table stores workspace vendor credentials server-side (raw keys never leave the server; the UI only ever shows the last 4 characters). Workspace members can view connection status while only the workspace owner can connect, update, or disconnect vendors, enforced by RLS. Each card offers Connect (secure key-entry modal), Test (re-verifies the stored key and refreshes status), and Disconnect.

### MVP launch checklist

| Area | State |
| --- | --- |
| Auth (email/password, OTP magic link, password reset, leaked-password protection) | Ready |
| Route protection (`_authenticated` gate + public share/SCIM/webhook routes) | Ready |
| Cloud persistence (workflows, prompts, datasets, API keys, org settings, runs, schedules, remediation ledger, team budgets, activity events, team memberships, billing webhooks) | Ready |
| Row-level security + explicit grants on every public table | Ready |
| Production execution engine with retries, backoff and full per-node traces | Ready |
| Scheduling + inbound webhook triggers | Ready |
| Cost governance (budgets, attribution, anomaly detection, guarded auto-remediation) | Ready |
| Billing meters & plan enforcement (cloud-persisted entitlements, run-time limit checks) | Ready |
| Metered usage billing (per-run usage events, Stripe meter events, invoice estimates) | Ready |
| Team invitations & member management (owner invites by email, pending/active roster, auto-accept on signup) | Ready |
| Public pricing page & self-serve checkout (Stripe checkout scaffolded; add STRIPE_SECRET_KEY to go live) | Ready |
| Enterprise SSO/SCIM provisioning endpoint | Ready |
| Observability (usage, audit log, SLOs, topology audit, alerts/incidents) | Ready |
| Responsive UI + command palette + onboarding | Ready |
| Tests (23 files / 185 tests) and TypeScript check | Green |
| Security scan | No open findings |


| Phase | Area | Status |
| --- | --- | --- |
| 1 | Auth, routing, app shell | Done |
| 2 | Dashboard + navigation | Done |
| 3 | Harness canvas (drag, drop, connect, simulate) | Done |
| 4 | Templates, save/load, export/import, undo/redo | Done |
| 5 | Auto-layout + onboarding | Done |
| 6 | Graphite design system + responsive polish | Done |
| 7 | Evaluations engine + command palette polish | Done |
| 8 | Harness usage analytics (tokens, latency, cost) | Done |
| 9 | Prompt library with versioning + variable rendering | Done |
| 10 | Experiments — A/B variants with simulated trials | Done |
| 11 | Datasets — upload, parse, preview CSV/JSON/JSONL/MD | Done |
| 12 | Cloud workflow management — rename, duplicate, delete | Done |
| 13 | Workflow favorites + search in the Load menu | Done |
| 14 | Public read-only workflow share links | Done |
| 15 | Vendor integrations hub + capability compatibility checks | Done |
| 16 | Community library — browse & clone public workflows across the org | Done |
| 17 | Live multi-cursor presence on the harness canvas | Done |
| 18 | Canvas snapshots — take, list, restore local graph checkpoints | Done |
| 19 | Usage & cost analytics — employee, model, and team spend | Done |
| 20 | Audit log — tamper-evident SHA-256 chained event log | Done |
| 21 | API key management — scoped keys, request tracking | Done |
| 22 | Live collaboration activity stream | Done |
| 23 | Real-time collaborative node editing | Done |
| 24 | Node comments — threaded discussion per canvas node | Shipped |
| 25 | Alerts & incidents — rule-driven alerting console | Shipped |
| 26 | Governance & org-scoped controls | Done |
| 27 | Budgets & forecasting — per-team spend caps and breach enforcement | Shipped |
| 28 | Optimizer — advanced RAG & memory tuning suggestions with impact estimates | Shipped |
| 29 | Org control room + onboarding wizard — company-wide cost, latency, department roll-ups | Shipped |
| 30 | Regression test suite (Vitest + Testing Library) across canvas, dashboard, auth | Done |
| 31 | Spend enforcement — real-time budget breach enforcement & burn-rate anomaly detection | Shipped |
| 32 | Workflow topology audit — cycle detection, orphans, critical path | Shipped |
| 33 | Reliability SLOs & error budgets — per-service burn-down, time-to-exhaustion | Shipped |
| 34 | Enterprise SSO/SCIM — SAML/OIDC admin console, directory sync, domain enforcement | Shipped |
| 35 | Server-persisted org data + live SCIM provisioning endpoint | Shipped |
| 36 | Production execution engine — run harness workflows against live models, full traces | Shipped |
| 37 | Scheduled & triggered runs — cron windows, inbound webhooks, manual fire | Shipped |
| 38 | Run retries and backoff — transient failure handling, replay | Shipped |
| 39 | Alert-driven auto-remediation — run workflows on incidents | Shipped |
| 40 | Remediation policy guardrails — modes, hourly caps, cooldowns | Shipped |
| 41 | Server-enforced remediation guardrails — persisted attempt ledger, server-side policy decisions | Shipped |
| 42 | Remediation ledger analytics + org-wide guardrail defaults | Shipped |
| 43 | Per-team remediation budgets + guardrail inheritance | Shipped |
| 44 | Per-team spend attribution, chargeback & breach forecasting | Shipped |
| 45 | Anomaly-driven cost alerts wired to budget owners | Shipped |
| 46 | Cost anomaly auto-remediation with guardrails | Shipped |
| 47 | Fleet-wide burn recommendations & savings simulator | Shipped |
| 48 | Server-persisted team budgets — cloud caps, enforcement, and status across sessions | Shipped |
| 49 | Server-persisted company activity feed & notifications center | Shipped |
| 50 | Billing meters & plan enforcement — cloud-persisted entitlements, usage meters, run-time limit checks, and upgrade prompts | Shipped |
| 51 | Team invitations & member management — owner invites by email, pending/active roster, role badges, auto-accept on signup | Shipped |
| 52 | Public pricing page & self-serve checkout — `/pricing`, Stripe checkout scaffolding, checkout success provisioning, Settings plan link | Shipped |
| 53 | Metered usage billing — per-run usage events, Stripe meter events, invoice estimates, overage math | Shipped |
| 54 | Invoice lifecycle & usage exports — usage CSV, printable invoice, signed billing webhooks | Shipped |
| 55 | Server-enforced org RBAC — workspace roles, capability matrix, owner/admin/operator/analyst/viewer | Shipped |
| 56 | Workspace-scoped resource sharing — owner_id on workflows, runs, and prompts; workspace library | Shipped |
| 57 | Workspace-scoped agents & tools + prompt sharing deduplication | Shipped |
| 58 | Live integrations with server-side key vaulting | Shipped |
| 59 | Persisted evaluation history (`eval_runs`) | Shipped |
| 60 | Quality hardening — five monitoring findings resolved | Shipped |
| 61 | Workspace-shared dataset library (`datasets` table) | Shipped |
| 62 | Honest dataset deletes + preview CSV export | Shipped |
| 63 | Dataset rename + column profile panel | Shipped |
| 64 | Dataset library sorting | Shipped |
| 65 | Copy dataset schema | Shipped |
| 66 | Search inside datasets + row filter | Shipped |
| 67 | Export preview as JSON | Shipped |
| 68 | Filter-aware exports | Shipped |
| 69 | Copy rows to clipboard | Shipped |
| 70 | Sortable preview columns | Shipped |
| 71 | Exports follow sort order | Shipped |
| 72 | Reset view | Shipped |
| 73 | Row numbers | Shipped |
| 74 | Copy a single row | Shipped |
| 75 | Copy as Markdown | Shipped |
| 76 | Copy as CSV | Shipped |
| 77 | Wrap text toggle | Shipped |
| 78 | Sticky preview header | Shipped |
| 79 | Esc to close preview | Shipped |
| 80 | Filter matches highlighted | Shipped |
| 81 | Empty preview state | Shipped |
| 82 | Copy a column | Shipped |
| 83 | Click to copy a cell | Shipped |
| 84 | Live row count | Shipped |
| 85 | Row selection + copy selected | Shipped |
| 86 | Copy selected as CSV | Shipped |
| 87 | Copy selected as Markdown | Shipped |
| 88 | Export selected as CSV | Shipped |
| 89 | Export selected as JSON | Shipped |
| 90 | Invert selection | Shipped |
| 91 | Export selected as Markdown | Shipped |
| 92 | Selection at a glance | Shipped |
| 93 | Shift-click range selection | Shipped |
| 94 | Keyboard selection shortcuts | Shipped |
| 95 | Column show/hide | Shipped |
| 96 | Remembered column visibility | Shipped |
| 97 | Column reordering | Shipped |
| 98 | Reset column layout | Shipped |
| 99 | Remembered filter & sort | Shipped |
| 100 | Remembered wrap text | Shipped |
| 101 | Column-scoped row filter | Shipped |
| 102 | Case-sensitive filter matching | Shipped |
| 103 | Column-scoped exports | Shipped |
| 104 | Filter match modes (contains / starts / exact) | Shipped |
| 105 | Ends-with filtering | Shipped |
| 106 | "Doesn't contain" filtering | Shipped |
| 107 | "Doesn't equal" filter | Shipped |
| 108 | Recent filter history | Shipped |

---

## What's inside

- **Harness Canvas** — React Flow workspace with drag-from-sidebar node creation, edge connections, viewport-aware drop, and topological auto-layout.
- **Simulate** — Run any wired flow and watch each node activate in sequence.
- **Usage analytics** — Every simulation records tokens, latency, and estimated cost per node type, surfaced live on the harness page.
- **Prompt library** — Versioned prompts with `{{variable}}` extraction and live rendering; save new versions with notes and share prompts to the workspace library.
- **Workspace sharing** — Workflows, runs, and prompts are scoped to an `owner_id` workspace. Teammates can view shared resources while the owner retains edit and delete control.
- **Experiments** — Define two variants with custom success-rate + latency knobs, run animated trial batches, and auto-detect a winner. Trials feed the harness usage analytics.
- **Datasets** — Drag-drop upload for CSV, JSON, JSONL, and Markdown with automatic parsing, column detection, and a first-50-rows preview drawer.
- **Dataset preview workbench** — A full data-grid inside the preview: row filter with match modes (contains / starts with / ends with / exact / doesn't contain / doesn't equal), single-column scoping, case sensitivity, recent-filter history, amber match highlighting, sortable columns, row numbers, sticky headers, wrap text, column show/hide/reorder, row selection (checkboxes, shift-click ranges, Ctrl/⌘+A), and copy/export of the visible or selected rows as JSON, CSV, or Markdown. Every view preference is remembered per dataset.
- **Evaluations** — Dataset picker, weighted rubric panel, per-run drawer, and two-run comparison with per-metric deltas.
- **Usage & cost** — Per-employee, per-model token tracking, daily spend charts, team filters, and CSV export.
- **Audit log** — Tamper-evident SHA-256 chained event log with filtering, inspection, and export.
- **API keys** — Scoped keys (read / write / admin), environment tags, and request tracking.
- **Templates** — Pre-built starter workflows to load and experiment with.
- **Save / Load / Export / Import** — Persist flows locally as JSON and share them between sessions or users.
- **Undo / Redo** — Step through canvas changes without fear.
- **Command palette** — Fuzzy search, recent actions, and a `?` shortcut overlay.
- **Onboarding** — Dismissible first-visit guide that teaches _drag → connect → simulate_ in three steps.
- **Dashboard** — Landing surface with project overview and navigation into the harness.
- **Optimizer** — Advanced RAG and memory-optimization suggestions (hybrid retrieval, episodic compression, chunk tuning) with estimated cost/latency impact.
- **Retriever, Models, Research, Deployments** — Interactive control surfaces with live metrics, filters, and persisted local state.
- **Org control room & onboarding** — Guided org setup plus company-wide KPI strip, spend charts, and department roll-ups.
- **Governance** — Role capability matrix, member invites, SSO and IP-allowlist controls.
- **Enterprise SSO/SCIM** — SAML/OIDC admin console with domain enforcement, server-persisted organization settings, and a live SCIM 2.0 `/api/public/scim/v2` provisioning endpoint for Okta, Entra, and Google Workspace directories.
- **Budgets & alerts** — Per-team spend caps with burn-down forecasting, rule-driven alerting, an incident triage console, and a server-persisted activity feed that captures every remediation action and escalation.
- **Activity feed & notifications** — A server-persisted company activity stream with kind-based filtering and a header notification bell that surfaces budget breaches, remediation actions, and alert escalations in real time.
- **Billing meters & plan enforcement** — Cloud-persisted subscription plans and usage meters for seats, runs, tokens, and monthly spend. The execution engine checks entitlements before firing a run, records consumption after each run, and surfaces upgrade prompts in Settings and the Control Room.
- **Metered usage billing** — Every run writes a timestamped `billing_usage_events` row, deltas are mirrored to Stripe Billing Meters when configured, and the Settings Billing tab renders an upcoming invoice estimate with base price plus metered overages.
- **Spend enforcement** — Real-time budget breach enforcement (notify / throttle / block) with a run simulator, z-score burn-rate anomaly detection, a live enforcement log, and CSV export.
- **Integrations & library** — Vendor capability matrix with compatibility checks, and a community library for cloning public workflows.
- **Collaboration** — Multi-cursor presence, activity stream, collaborative node editing, threaded node comments, and canvas snapshots.
- **Share links** — Public read-only workflow views at `/share/:id`.
- **Design system** — Graphite palette (`#0A0A0B` base, restrained cool accent), JetBrains Mono headings, Work Sans body.

## Context Mapping & Token Optimization

Harness includes an advanced context mapping system that enables token-efficient AI agent interactions. This system analyzes your codebase to build a knowledge graph with dependency tracking, circular dependency detection, and token optimization for fast agent context loading.

### Features
- **Knowledge Graph**: Complete mapping of file relationships, imports, and entities
- **Token Optimization**: Load only relevant context (typically 5-10KB vs 50KB+) per agent query  
- **Loop Detection**: Automatic circular dependency identification using DFS algorithms
- **Semantic Clustering**: Group files by directory and type for intelligent context retrieval
- **Entry Point Detection**: Identify key files with no incoming dependencies for workflow initiation

### Usage
The context system is located in `/context/` and includes:
- `knowledge_graph.json`: Complete graph of your codebase relationships
- `graph_builder.py`: Tool to regenerate the context map
- `loops/loop_detection.py`: Circular dependency analyzer
- `integration_template/`: Drop-in components for any AI project

To rebuild the context map:
```bash
python3 context/graph_builder.py
```

To check for circular dependencies:
```bash  
python3 context/loops/loop_detection.py
```

## Testing

Vitest + Testing Library regression suite covering the main interactive surfaces: harness canvas, dashboard, evaluations, agents, layout controls, usage math, remediation, attribution, anomaly detection, cost remediation, billing entitlements, invoice estimates, dataset filtering, and auth flows. Runs green (23 files / 185 tests) alongside a clean TypeScript check.

The current suite is a focused smoke/regression layer rather than exhaustive coverage for every page, so it is a good starting point for validating future UI changes.


---

## Tech stack

- **TanStack Start v1** (React 19, Vite 7, SSR-ready)
- **TanStack Router** file-based routing + **TanStack Query**
- **Tailwind CSS v4** with a semantic token design system
- **shadcn/ui** + Radix primitives
- **React Flow** for the harness canvas
- **Lovable Cloud** (Supabase) for auth, database, and edge functions
- **Zustand** for lightweight UI state

---

## Getting started

```bash
bun install
bun dev
```

Then open the local URL Vite prints. The published app is already live at:

**https://harness-flow-control.lovable.app**

### Environment

`.env` is auto-managed by Lovable Cloud. Do not edit `VITE_SUPABASE_*` values by hand.

---

## Try it live

The fastest way to understand Harness is to use the preview:

1. Open **[harness-flow-control.lovable.app](https://harness-flow-control.lovable.app)**.
2. Go to the **Harness** section.
3. Drag a node from the sidebar onto the canvas.
4. Drag a connection from one node's output port to another node's input port.
5. Click **Simulate** and watch the flow run.
6. Open **Usage** to see token and cost analytics per simulation.
7. Export the JSON or create a public share link if you want to save or share it.

---

## What shipped recently

- **Phase 19 — Usage & cost analytics.** Per-employee, per-model token tracking, daily spend charts, team filters, and CSV export for enterprise cost visibility.
- **Phase 20 — Audit log.** Tamper-evident SHA-256 chained event log with category/severity filters, event inspection drawer, and CSV export.
- **Phase 21 — API key management.** Scoped keys (read / write / admin), environment tags, last-used tracking, and request analytics.
- **Phase 22 — Live collaboration activity stream.** A frosted-glass activity feed on the harness canvas showing peer edits (add, connect, edit, comment, delete) in real time, wired to the existing presence layer.
- **Phase 23 — Real-time collaborative node editing.** Peer "locks" show up directly on canvas nodes with a colored ring, pulsing dot, and a name badge ("Nat editing", "Priya moving"), so you can see who's touching which node as it happens.
- *(Fixes)* Shared workflow view now uses the styled HarnessNode, API-key revocations persist correctly, Usage CSV exports actual rows, presence overlay throttles to 3s updates, and the integrations compatibility checker ranks fully compatible vendors first.

- **Phase 25 — Alerts & incidents.** A rule-driven alerting console covering cost, latency, error-rate, and audit-anomaly metrics with severity levels and Slack / email / PagerDuty / webhook routing. Fire rules to generate incidents, then acknowledge, resolve, or reopen them. Rules and incidents persist locally.
- **Phase 26 — Governance & org-scoped controls.** A `/governance` page with a role capability matrix (owner → viewer) and CSV export, member management with live role re-scoping and invites, just-in-time access requests with approve/deny trails, and org controls for SSO enforcement, SCIM, MFA, IP allowlisting, data residency (US/EU/IN), and trace retention. All state persists locally.
- **Phase 27 — Budgets & forecasting.** A `/budgets` page with per-team monthly/quarterly spend caps, live utilization bars, month-end burn-down forecasting against the cap line, and breach enforcement modes (notify, throttle, hard-block). Create, pause, raise, or delete budgets and export the whole ledger to CSV; all state persists locally.

- **Phase 31 — Spend enforcement.** A `/enforcement` page that turns budget caps into live action: trigger simulated agent runs against a team's cap and watch enforcement fire in real time (allow → throttle to 40% throughput → hard-block on breach). A 24-hour burn-rate chart runs z-score anomaly detection (σ > 2.2) and marks spikes on the graph; detected anomalies and enforcement actions stream into a live, exportable enforcement log.

- **Phase 32 — Workflow topology audit.** A `/topology` page that runs the same graph + loop analysis used by the repo context tooling against your agent flows: cycle/self-loop detection, orphan and unreachable nodes, dead ends, high fan-out, an animated structural-health score, the highest-latency critical path, acknowledgeable findings and CSV export.

- **Phase 33 — Reliability SLOs & error budgets.** A `/reliability` page with per-service objectives (availability and p95 latency), rolling 28-day error budgets, burn-rate math (`bad / requests ÷ allowed`), time-to-exhaustion forecasts, severity escalation at 2x / 6x burn, an error-budget burn-down chart against the ideal pace line, per-objective recommended actions, acknowledgement, and CSV export. Budget math lives in `src/lib/data/slo.ts` as pure functions with unit tests.

- **Phase 35 — Server-persisted org data + live SCIM provisioning.** Enterprise Auth settings now sync to Lovable Cloud (`org_settings` table) with RLS, so configuration survives across devices and sessions. A public SCIM 2.0 endpoint is live at `/api/public/scim/v2` (Users CRUD, ServiceProviderConfig) for Okta/Entra/Google Workspace directory sync, backed by the same org settings row.

- **Phase 36 — Production execution engine.** A `/runs` page that executes any saved harness workflow against live models through the Lovable AI gateway: nodes run in topological order, each stage's system prompt is derived from its node type, and every step's output, tokens, latency and cost are persisted to a `workflow_runs` table with RLS. Failed nodes short-circuit downstream stages (marked `skipped`), and the history view expands into a full per-node trace with the final output.

- **Phase 37 — Scheduled and triggered runs.** A `/schedules` page that fires workflows without a human in the loop: recurring triggers (15m / hourly / 6h / daily / weekly, shown with their cron expression), inbound webhook triggers with a per-trigger token URL and optional `{ input }` body, pause/resume, one-click manual fire, and next/last-run forecasts. Triggers persist in `workflow_schedules` with RLS; a signed scheduler tick endpoint (`/api/public/scheduler/tick`, `x-scheduler-secret`) executes everything due, and every fired run lands in Runs with its full per-node trace.

- **Phase 38 — Run retries and backoff.** The execution engine now distinguishes transient gateway failures (429, upstream 5xx, network resets) from deterministic ones (bad request, exhausted credits, misconfiguration): transient failures are retried up to three times with exponential backoff and full jitter, and the attempt count is recorded on each step's trace. Any failed run can be replayed from Execution history with one click, re-running the same workflow and input as a fresh, fully traced run.

- **Phase 39 — Alert-driven auto-remediation.** Any alert rule can now be bound to a remediation workflow: when the rule breaches, the incident console fires that workflow through the production execution engine with the full incident context (rule, severity, observed vs threshold), and shows live remediation status (running / succeeded / failed) with a link to the per-node trace in Runs. Firing incidents can also be remediated manually with one click.

- **Phase 40 — Remediation policy guardrails.** Auto-remediation is now governed per rule: a mode (manual only / approval gate / fully automatic), an hourly attempt cap, and a cooldown between attempts. Breaches evaluate the guardrails before anything runs — blocked attempts show the reason and the retry window, approval-gated ones park the incident in an "awaiting approval" state with Approve / Deny actions, and the hourly budget used is shown live next to each rule. Rate limit and cooldown apply to human-initiated runs too; only the approval gate can be bypassed by an operator. Decision logic lives in `src/lib/data/remediation-policy.ts` as pure, unit-tested functions.

- **Phase 41 — Server-enforced remediation guardrails.** Guardrails are no longer a client-side courtesy. Every remediation request goes through a server function that reads the rule's attempt history from a persisted ledger (`remediation_attempts`, row-level secured per user), evaluates the same pure policy on the server, records the outcome (allow / needs approval / blocked) with its reason, and only then executes the workflow — linking the resulting run back to the attempt. The incident console renders the server's decision and reads the live hourly budget from the ledger instead of localStorage, so cooldowns and rate limits survive a refresh, a different browser, or a direct API call.

- **Phase 42 — Remediation ledger analytics + org-wide guardrail defaults.** A new `/remediation` console summarises the attempt ledger: 24-hour outcome distribution (allowed / awaiting approval / blocked) as a stacked timeline, allow rate, machine-vs-operator share, success rate of the runs automation triggered, top block reasons, and a per-rule breakdown with run failures and last-attempt time. Org-wide guardrail defaults (mode, hourly cap, cooldown) are persisted with the rest of the org settings and every new alert rule inherits them, so automation can never be created wide open by accident. Summarisation lives in `src/lib/data/remediation-analytics.ts` as pure, unit-tested functions, and the ledger exports to CSV for audit.

- **Phase 43 — Per-team remediation budgets + guardrail inheritance.** Automation now has an owner. Teams are defined on `/remediation` with a rolling 24-hour budget of allowed remediations and optional guardrail overrides, and each alert rule is assigned to a team. The effective policy for a rule is the strictest of org defaults, team overrides and the rule's own settings, so nothing further down the chain can loosen what the org or team allowed. The ledger records the team on every attempt (`team_id` / `team_name`), the server refuses remediation once a team's daily budget is spent — even for an operator-initiated run — and the console shows live per-team usage bars, effective policy and blocked counts. Inheritance and budget maths live in `src/lib/data/remediation-teams.ts` as pure, unit-tested functions (87 tests total).

- **Phase 44 — Per-team spend attribution, chargeback & breach forecasting.** Metered seat-level spend is now rolled up to the team that owns the budget on `/budgets`: attributed spend, seat count, share of total spend, burn per day, month-end forecast and the projected day each cap breaks. Spend with no owning team budget is surfaced as unallocated so it can't hide, and the whole roll-up exports as a finance-facing chargeback CSV. Attribution, forecasting and breach projection live in `src/lib/data/spend-attribution.ts` as pure, unit-tested functions (102 tests total).

- **Phase 45 — Anomaly-driven cost alerts.** The `/budgets` page now continuously scans per-team spend for four anomaly classes: active cap breaches, projected month-end breaches, burn-rate spikes (z-score > 1.5σ above the fleet average), and unallocated spend with no owning budget. Detected anomalies are surfaced in a severity-sorted panel with one-click escalation to the `/alerts` incident console, where they appear tagged as **budget anomaly** incidents. Detection logic lives in `src/lib/data/anomaly.ts` as pure, unit-tested functions.

- **Phase 46 — Cost anomaly auto-remediation.** Detected anomalies now become a concrete, guarded remediation plan on `/budgets`: over-cap teams get hard-blocked, forecast overruns get throttled (or the cap raised when the forecast is structurally past it), burn-rate spikes get throttled, and unallocated spend gets an owner. Guardrails are enforced in the planner, not the UI — dry-run mode, an hourly action cap, per-team cooldowns, and an approval gate for destructive actions — and every applied action lands in an action ledger. Planning logic lives in `src/lib/data/cost-remediation.ts` as pure, unit-tested functions.

- **Phase 47 — Fleet-wide burn recommendations & savings simulator.** A `/budgets` fleet panel rolls every team's burn profile into a single view, ranks the highest-leverage savings levers (model downgrades, cache/retrieval tuning, schedule trimming, seat reclamation), and lets an operator simulate a combination of levers to see projected monthly spend, latency impact and payback before applying anything. Recommendation math lives in `src/lib/data/burn-recommendations.ts` as pure, unit-tested functions.

- **Phase 48 — Server-persisted team budgets.** Team budget caps, enforcement modes, and status are now stored in `public.team_budgets` with RLS and synced through server functions in `src/lib/data/budgets.functions.ts`. The `/budgets` UI uses TanStack Query mutations so every user sees the same live caps and enforcement settings across sessions and devices.

- **Phase 49 — Server-persisted company activity feed & notifications center.** A new `public.activity_events` table captures budget breaches, remediation actions, and alert escalations with RLS. Server functions in `src/lib/data/activity.functions.ts` power an `/activity` feed page with kind-based filtering and drive the header notification bell, so the whole org sees the same event timeline in real time.

- **Phase 50 — Billing meters & plan enforcement.** Cloud-persisted `public.billing_plans` and `public.usage_meters` tables store subscription tiers and per-user consumption for seats, runs, tokens, and monthly spend. Pure entitlement helpers in `src/lib/data/billing.ts` and server functions in `src/lib/data/billing.functions.ts` seed Starter defaults, enforce limits before workflow execution, and record consumption after each run. The `/settings` Billing tab shows live usage with upgrade prompts, and `/org` surfaces plan entitlements to leadership. Unit tests cover limits, entitlement checks, meter formatting, and plan display.

- **Phase 52 — Public pricing page & self-serve checkout.** A public `/pricing` page compares Starter, Team, and Enterprise tiers with feature lists and CTAs. Authenticated users can upgrade free plans instantly; paid plans route through a Stripe Checkout session when `STRIPE_SECRET_KEY` is configured, or fall back to a sales hand-off until keys are added. The `/checkout/success` route provisions the purchased plan and updates entitlements, and the Settings Billing tab links directly to the pricing page.

- **Phase 53 — Metered usage billing.** Every production run now writes a `billing_usage_events` row with the meter delta and optional source run id, mirrors the delta to Stripe Billing Meters when `STRIPE_SECRET_KEY` and a Stripe customer/subscription are present, and surfaces an upcoming invoice estimate in Settings with base price plus overage line items. Invoice math lives in `src/lib/data/billing.ts` as pure, unit-tested functions.

- **Phase 54 — Invoice lifecycle & usage exports.** The Settings Billing tab now exports usage events as a CSV, prints the upcoming invoice, and lets users configure signed billing webhooks that deliver `usage_event`, `invoice_ready`, and `plan_changed` payloads to external finance systems. New `public.billing_webhooks` rows are RLS-scoped per user, and `recordUsage` emits matching events after each run. The Stripe checkout flow also persists the selected billing interval so annual and monthly plans price correctly.

- **Phase 55 — Server-enforced org RBAC.** A new `public.app_role` enum and `public.user_roles` table persist workspace roles with RLS/grants. Server functions in `src/lib/data/rbac.functions.ts` evaluate the capability matrix, `team.functions.ts` assigns governance roles when invitations are accepted, and `_authenticated/route.tsx` seeds every user as owner of their own workspace. Billing (`updateBillingPlan`, `deleteBillingWebhook`) and member-invitation server functions now require the matching capability before mutating state, so admin/viewer permissions cannot be bypassed in the browser. The `/governance` page reads live member roles from the server, lets the owner edit them, and exposes the capability matrix for audit.

- **Phase 56 — Workspace-scoped resource sharing.** `workflows`, `workflow_runs`, and a new `prompts` table now carry an `owner_id` workspace key with RLS policies that let every workspace member view shared resources while restricting edit/delete to the owner. The Library page has a new "Prompts" tab for browsing workspace-shared prompts, and the Prompts page can publish a local prompt to the workspace library with one click. All workflow/run inserts (manual, scheduled, remediated, and retried) now set `owner_id`.

- **Bugfix release — Team invitations & roles.** Fixed an issue where inviting an `operator` or `analyst` failed because `team_invitations.role` only accepted `admin`/`member`/`viewer`. The check now allows all governance roles, the signup trigger maps them to the coarser `team_members` shape, and the invitee-insert policy compares the mapped role. Also fixed the infinite render loop on `/pricing` and ensured existing users can accept invitations themselves.

- **Phase 58 — Live integrations with server-side key vaulting.** Every vendor card in the Integrations hub connects for real: credentials are stored server-side in `public.integrations` (the UI only ever shows the last 4 characters), with Connect, Test, and Disconnect enforced owner-only by RLS.

- **Phases 59–61 — Evaluations & datasets go cloud-native.** Evaluation runs persist to `public.eval_runs` with workspace scoping and real head-to-head comparison; datasets moved from browser storage into `public.datasets` with curated seed corpora, honest owner-only deletes, and inline rename plus a column-profile panel.

- **Phases 62–84 — Dataset preview workbench, part 1.** The preview drawer grew into a real data grid: filter-aware CSV/JSON exports, copy rows/columns/cells to the clipboard, sortable column headers, row numbers, sticky headers, wrap text, Esc to close, amber match highlighting, an empty-filter state, and a live "Showing X of Y" count.

- **Phases 85–94 — Row selection.** Checkboxes with a select-all header, shift-click range selection, Ctrl/⌘+A shortcuts, invert selection, a live "N selected" tally, and copy/export of the selection as JSON, CSV, or Markdown — all in the current filter and sort order.

- **Phases 95–100 — Remembered view preferences.** Column show/hide, column reordering with reset, filter text, sort order, and wrap text are all persisted per dataset, so the preview reopens exactly as you left it — even after a full page reload.

- **Phases 101–108 — Filter power tools.** Single-column filter scoping, a case-sensitivity toggle, six match modes (contains / starts with / ends with / exact / doesn't contain / doesn't equal) shared by the table and every copy and export, and a recent-filter history dropdown that remembers your last five searches per dataset.

## Next up

**Post-MVP polish — mobile approvals and deeper eval coverage.** Add a lightweight mobile view for incident triage and budget approvals on the go, and schedule regression evals against production traces with drift alerts.

Then, post-launch:

1. **Deeper eval coverage** — scheduled regression evals against production traces, with drift alerts.
2. **Mobile apps** — native-feel PWA/phone experience for approvals and incident triage on the go.
3. **Dataset preview power tools** — multi-term and regex filtering, saved filter presets, and larger persisted previews.




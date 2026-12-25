# Security policy

## Supported versions

Only the `main` branch receives fixes.

## Report a vulnerability

Open a private report at
<https://github.com/NatwarUpadhyay/agent-harness/security/advisories/new>.
Do not open a public issue for a security problem.

Please include the affected path, the steps to reproduce, and the impact.

## Secrets in this repository

- `.env` is not tracked. Copy `.env.example` to `.env` and fill in your own
  values. The Supabase values in `.env.example` are public (anon) keys.
- Never put a Supabase service-role key, Stripe secret key, or scheduler
  secret in a `VITE_` variable. `VITE_` values are sent to the browser.
- Server secrets (`STRIPE_SECRET_KEY`, `SCHEDULER_SECRET`) belong in the
  deployment environment or a secret store, never in git.
- The scheduler endpoint `/api/public/scheduler/tick` requires the
  `x-scheduler-secret` header. The worker in `worker/` sends it.

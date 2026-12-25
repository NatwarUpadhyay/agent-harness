# Harness on Azure

Harness runs on Azure Container Apps. Supabase stays the database and auth
provider. This guide lists the problems teams hit when they put an agent
harness on Azure, and where Harness answers each one.

The in-app version of this page is at **Azure** in the left sidebar. It has a
saved readiness checklist and copy buttons for the commands below.

---

## What blocks teams on Azure

| Pain point | What it looks like | How Harness solves it |
| --- | --- | --- |
| Agent access is unclear | API keys live on laptops. Nobody knows who can edit or run an agent. | Server-side workspace roles (owner, admin, operator, analyst, viewer), Entra ID single sign-on, SCIM provisioning, and scoped API keys. Pages: **Governance**, **Enterprise auth**, **API Keys**. |
| Spend is unknown until the invoice | One model key is shared by many teams. Token cost grows with no cap. | Per-team budgets, month-end burn forecasts, notify / throttle / block modes, z-score anomaly detection, and a remediation ledger with guardrails. Pages: **Usage & Cost**, **Budgets**, **Enforcement**, **Remediation ledger**. |
| No proof of what an agent did | Logs do not show which prompt version ran, which tools fired, or what it cost. | Each run stores a per-node trace with output, tokens, latency, and cost. The audit log is a tamper-evident SHA-256 chain. Prompt versions are kept. Pages: **Runs**, **Audit Log**, **Prompt library**. |
| Schedules double-fire after scale-out | Two replicas both run the scheduler tick. Some runs fail with no retry. | The Go worker calls one signed tick endpoint. A Redis leader lock picks one worker. 5xx and 429 responses retry with backoff. Worker exposes `/healthz` and `/metrics`. Page: **Schedules**. |
| Quality drops without warning | A prompt or model change breaks a flow. Bad input reaches the eval too late. | Eval run comparison, A/B experiments, topology audit, and a dataset preview workbench with filters and exports. Pages: **Evaluations**, **Experiments**, **Topology audit**, **Datasets**. |
| Secrets spread across environments | Keys sit in pipeline variables, env files, or images. | Bicep puts the Redis URL and scheduler secret in Key Vault. Container Apps read them by reference with a managed identity. No secret goes into a `VITE_` variable or image layer. |
| Logs and metrics live far from the agent | Platform logs and agent traces sit in different tools. | Container Apps sends console logs to Log Analytics. The worker exposes Prometheus metrics. Alerts, incidents, and SLO burn rates live in Harness. Pages: **Alerts**, **Reliability SLOs**, **Observability**. |

---

## What the Bicep template creates

`infra/bicep/main.bicep` creates:

- A Log Analytics workspace.
- An Azure Cache for Redis instance (TLS only, non-SSL port off).
- A Key Vault with RBAC and soft delete. It stores `redis-url` and
  `scheduler-secret`.
- A user-assigned managed identity. It has the **Key Vault Secrets User** role
  on the vault.
- A Container Apps environment with logs sent to Log Analytics.
- A web Container App (external ingress on port 3000). Web and worker read
  their secrets from Key Vault with the managed identity.
- A worker Container App (internal ingress on port 9090, one replica). It
  calls the web app tick endpoint on a 60 second interval.

Parameters:

| Parameter | Default | Notes |
| --- | --- | --- |
| `namePrefix` | `harness` | 3 to 10 characters. |
| `location` | resource group location | |
| `webImage` | public GHCR web image | |
| `workerImage` | public GHCR worker image | |
| `registryServer` | empty | Set to your ACR login server to pull private images. |
| `registryUsername` | empty | Used only with `registryServer`. |
| `registryPassword` | empty | Secure. Used only with `registryServer`. |
| `supabaseUrl` | required | |
| `supabasePublishableKey` | required | Anon key. Safe for the browser. |
| `schedulerSecret` | required | Secure. Stored in Key Vault. |
| `webMinReplicas` | `1` | Keep at least 1 to avoid a cold start on the first scheduled tick. |
| `redisSku` | `Basic` | Use `Standard` for an SLA and private endpoint support. |

Outputs: `webUrl`, `redisHost`, `keyVaultName`, `keyVaultUri`, `workerImage`.

---

## Deploy

```sh
# 1. Build both images in Azure Container Registry
az acr build -r <registry> -t harness-web:latest -f Dockerfile .
az acr build -r <registry> -t harness-worker:latest -f worker/Dockerfile .

# 2. Create a resource group
az group create -n rg-harness -l eastus2

# 3. Deploy the template
az deployment group create -g rg-harness -f infra/bicep/main.bicep \
  -p namePrefix=harness \
  -p webImage=<registry>.azurecr.io/harness-web:latest \
  -p workerImage=<registry>.azurecr.io/harness-worker:latest \
  -p registryServer=<registry>.azurecr.io \
  -p registryUsername=<acr-username> \
  -p registryPassword="$ACR_PASSWORD" \
  -p supabaseUrl=https://<project>.supabase.co \
  -p supabasePublishableKey=<anon-key> \
  -p schedulerSecret="$SCHEDULER_SECRET"

# 4. Read the public URL
az deployment group show -g rg-harness -n main \
  --query properties.outputs.webUrl.value -o tsv
```

`ACR_PASSWORD` and `SCHEDULER_SECRET` are shell variables. Do not put their
values in a file in this repo.

The public GHCR image defaults work without `registryServer`. Leave the three
registry parameters out in that case.

---

## Entra ID single sign-on

1. In the Supabase dashboard, enable SSO for the Entra ID (Azure AD) provider
   and add your Entra application.
2. In Harness, open **Enterprise auth**. Add your company domain.
3. Turn on SSO enforcement. Users from that domain now sign in through Entra.
4. Optional: in the Entra enterprise application, set the provisioning URL to
   `https://<your-web-url>/api/public/scim/v2` and copy the SCIM token from
   the **Enterprise auth** page.

---

## Day-2 checks

- **Worker health:** open the worker `/healthz` endpoint. The worker has
  internal ingress only, so check it from inside the environment, for example
  with `az containerapp exec`.
- **Tick count:** confirm `harness_ticks_total` rises and
  `harness_tick_failures_total` stays flat on `/metrics`.
- **Manual tick:** POST to `/api/public/scheduler/tick` with the
  `x-scheduler-secret` header.
- **Secret rotation:** change `scheduler-secret` in Key Vault, then restart the
  web and worker revisions so they read the new value.
- **Logs:** query `ContainerAppConsoleLogs_CL` in Log Analytics.

```kql
ContainerAppConsoleLogs_CL
| where ContainerAppName_s startswith "harness-"
| where Log_s has_any ("tick", "error", "fail")
| order by TimeGenerated desc
| project TimeGenerated, ContainerAppName_s, Log_s
| take 50
```

---

## What this template does not do

- It does not create the VNet or private endpoints. For production, use a
  VNet-integrated Container Apps environment, Standard Redis with a private
  endpoint, and Key Vault firewall rules.
- It does not build the images. Use `az acr build`, or add a GitHub Actions
  workflow for GHCR.
- It does not deploy Supabase. Use an existing Supabase project or Supabase
  on Azure.
- It does not set a custom domain or managed certificate. Add those in the
  Container Apps environment after the first deploy.
- It does not test the Bicep in a live subscription here. `bicep build`
  passes. A real `az deployment group create` is still required.

## Cost notes

- The web app can scale out to 3 replicas. `webMinReplicas` defaults to 1 to
  keep scheduled ticks warm.
- The worker stays at 1 replica.
- Redis `Basic` C0 is the cheapest SKU. Use `Standard` when you need an SLA.
- Log Analytics bills by ingested data. Set a daily cap if you need one.

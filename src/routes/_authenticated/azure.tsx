import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Activity,
  ArrowRight,
  Check,
  Cloud,
  Coins,
  Copy,
  GitBranch,
  History,
  KeyRound,
  RotateCcw,
  ShieldCheck,
  Terminal,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import { HarnessLogo } from "@/components/brand/HarnessLogo";

export const Route = createFileRoute("/_authenticated/azure")({
  head: () => ({
    meta: [
      { title: "Azure — Harness" },
      {
        name: "description",
        content:
          "Run Harness on Azure Container Apps: Entra identity, Key Vault secrets, Redis leader lock, and cost controls.",
      },
      { property: "og:title", content: "Azure — Harness" },
      {
        property: "og:description",
        content:
          "Run Harness on Azure Container Apps with Entra identity, Key Vault secrets, and cost controls.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AzurePage,
});

interface PainPoint {
  icon: LucideIcon;
  pain: string;
  fix: string;
  links: { to: string; label: string }[];
}

const PAIN_POINTS: PainPoint[] = [
  {
    icon: KeyRound,
    pain: "Agents run with whoever holds the keys.",
    fix: "Identity is checked on the server: workspace roles, Entra ID single sign-on, SCIM provisioning, and scoped API keys.",
    links: [
      { to: "/governance", label: "Governance" },
      { to: "/enterprise-auth", label: "Enterprise auth" },
    ],
  },
  {
    icon: Wallet,
    pain: "Token spend is unknown until the invoice arrives.",
    fix: "Set per-team budgets, choose notify, throttle, or block, and watch anomaly detection flag unusual spend before month end.",
    links: [
      { to: "/budgets", label: "Budgets" },
      { to: "/enforcement", label: "Enforcement" },
    ],
  },
  {
    icon: ShieldCheck,
    pain: "No proof of what an agent did or which prompt it used.",
    fix: "Every run keeps a per-node trace with tokens, latency, and cost. The audit log is a SHA-256 chain, and prompt versions are kept.",
    links: [
      { to: "/runs", label: "Runs" },
      { to: "/audit", label: "Audit Log" },
      { to: "/prompts", label: "Prompt library" },
    ],
  },
  {
    icon: GitBranch,
    pain: "Scheduled runs fire twice after you scale out.",
    fix: "The Go worker ticks through one Redis leader lock, retries 5xx and 429 responses with backoff, and exports health and Prometheus metrics.",
    links: [{ to: "/schedules", label: "Schedules" }],
  },
  {
    icon: History,
    pain: "A prompt or model change breaks quality without warning.",
    fix: "Compare eval runs, run A/B experiments, audit the flow topology for dead ends, and clean data in the dataset preview before eval.",
    links: [
      { to: "/evaluations", label: "Evaluations" },
      { to: "/experiments", label: "Experiments" },
      { to: "/topology", label: "Topology audit" },
    ],
  },
  {
    icon: Coins,
    pain: "Secrets spread across pipeline variables and laptops.",
    fix: "The Bicep template puts the Redis URL and scheduler secret in Key Vault. Container Apps read them with a managed identity, so no secret sits in an image or env file.",
    links: [{ to: "/deployments", label: "Deployments" }],
  },
];

interface ChecklistItem {
  id: string;
  title: string;
  detail: string;
}

const CHECKLIST: ChecklistItem[] = [
  {
    id: "images",
    title: "Build and push both images",
    detail:
      "Build the web image from Dockerfile and the worker image from worker/Dockerfile. Push both to GHCR or Azure Container Registry.",
  },
  {
    id: "deploy",
    title: "Deploy infra/bicep/main.bicep",
    detail:
      "The template creates the Container Apps environment, web app, worker, Redis, Key Vault, managed identity, and Log Analytics.",
  },
  {
    id: "url",
    title: "Open the web URL from the deployment output",
    detail: "The sign-in page loads with the Harness mark. Sign up or sign in with Supabase auth.",
  },
  {
    id: "sso",
    title: "Connect Entra ID single sign-on",
    detail:
      "Add an Entra enterprise application in Supabase auth, then add the domain in Enterprise auth and turn on SSO enforcement.",
  },
  {
    id: "scim",
    title: "Turn on SCIM provisioning (optional)",
    detail:
      "Copy the SCIM endpoint and token into the Entra app provisioning settings. Removed users lose access on the next sync.",
  },
  {
    id: "secrets",
    title: "Confirm secrets live in Key Vault",
    detail:
      "The web and worker apps read redis-url and scheduler-secret through their managed identity. Do not put secrets in VITE_ variables.",
  },
  {
    id: "worker",
    title: "Check the worker",
    detail:
      "Open the worker /healthz endpoint and confirm harness_ticks_total on /metrics is rising. Keep worker replicas at one, or let the Redis lock pick the leader.",
  },
  {
    id: "alerts",
    title: "Set budgets and alerts",
    detail:
      "Create a spend cap with throttle or block, then add alert rules for cost, latency, error rate, and SLO burn.",
  },
  {
    id: "audit",
    title: "Review audit retention and exports",
    detail:
      "Check who can read the audit log, and export the log on the schedule your compliance team requires.",
  },
  {
    id: "network",
    title: "Plan private networking",
    detail:
      "The worker ingress is already internal. For production, use Standard Redis with a private endpoint and a VNet-integrated Container Apps environment.",
  },
];

const STORAGE_KEY = "harness.azure.readiness.v1";

const DEPLOY_COMMANDS = `# 1. Build both images in Azure Container Registry
az acr build -r <registry> -t harness-web:latest -f Dockerfile .
az acr build -r <registry> -t harness-worker:latest -f worker/Dockerfile .

# 2. Create a resource group
az group create -n rg-harness -l eastus2

# 3. Deploy Container Apps, Redis, Key Vault, and Log Analytics
az deployment group create -g rg-harness -f infra/bicep/main.bicep \\
  -p namePrefix=harness \\
  -p webImage=<registry>.azurecr.io/harness-web:latest \\
  -p workerImage=<registry>.azurecr.io/harness-worker:latest \\
  -p registryServer=<registry>.azurecr.io \\
  -p registryUsername=<acr-username> \\
  -p registryPassword="$ACR_PASSWORD" \\
  -p supabaseUrl=https://<project>.supabase.co \\
  -p supabasePublishableKey=<anon-key> \\
  -p schedulerSecret="$SCHEDULER_SECRET"

# 4. Read the public URL
az deployment group show -g rg-harness -n main \\
  --query properties.outputs.webUrl.value -o tsv`;

const KQL_QUERY = `ContainerAppConsoleLogs_CL
| where ContainerAppName_s startswith "harness-"
| where Log_s has_any ("tick", "error", "fail")
| order by TimeGenerated desc
| project TimeGenerated, ContainerAppName_s, Log_s
| take 50`;

function AzurePage() {
  const [done, setDone] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      if (Array.isArray(parsed)) {
        setDone(parsed.filter((v): v is string => typeof v === "string"));
      }
    } catch {
      setDone([]);
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(done));
    } catch {
      // Storage can be full or blocked. The checklist still works for this visit.
    }
  }, [done, loaded]);

  const progress = useMemo(
    () =>
      Math.round(
        (done.filter((id) => CHECKLIST.some((c) => c.id === id)).length / CHECKLIST.length) * 100,
      ),
    [done],
  );

  const toggle = (id: string) => {
    setDone((prev) => (prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]));
  };

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied`);
    } catch {
      toast.error("Copy failed. Select the text and copy it by hand.");
    }
  };

  return (
    <>
      <PageHeader
        title="Azure"
        subtitle="What blocks agent teams on Azure, and how Harness answers it."
      />

      <div className="mb-8 flex flex-col gap-4 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-4">
          <HarnessLogo wordmark={false} markClassName="h-10 w-10 rounded-[9px]" />
          <div>
            <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
              Reference deployment
            </div>
            <div className="mt-1 text-[14px] font-medium">
              Web app and Go worker on Azure Container Apps. Redis, Key Vault, and Log Analytics in
              one Bicep file.
            </div>
          </div>
        </div>
        <a
          href="https://github.com/NatwarUpadhyay/agent-harness/blob/main/docs/AZURE.md"
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-[var(--border-default)] px-3 text-[12px] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
        >
          Read the full guide <ArrowRight className="h-3.5 w-3.5" />
        </a>
      </div>

      <section className="mb-10">
        <SectionHeader title="Pain points and how Harness solves them" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {PAIN_POINTS.map((p) => {
            const Icon = p.icon;
            return (
              <div
                key={p.pain}
                className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5"
              >
                <div className="flex items-start gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-[var(--bg-elevated)] text-[var(--text-primary)]">
                    <Icon className="h-4 w-4" strokeWidth={1.7} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[14px] font-medium leading-snug">{p.pain}</div>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                      {p.fix}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-3">
                      {p.links.map((l) => (
                        <Link
                          key={l.to}
                          to={l.to}
                          className="inline-flex items-center gap-1 text-[12px] text-[var(--text-accent)] hover:underline underline-offset-4"
                        >
                          {l.label} <ArrowRight className="h-3 w-3" />
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mb-10 grid grid-cols-1 gap-4 lg:grid-cols-5">
        <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 lg:col-span-2">
          <SectionHeader title="Deploy with Bicep" />
          <div className="flex items-center gap-2 text-[12px] text-[var(--text-secondary)]">
            <Cloud className="h-3.5 w-3.5" /> infra/bicep/main.bicep
          </div>
          <p className="mt-2 text-[13px] leading-relaxed text-[var(--text-secondary)]">
            The template creates a user-assigned managed identity and a Key Vault with RBAC. The web
            and worker apps read their secrets by reference, so the values never sit in an env file
            or image layer.
          </p>
          <p className="mt-2 text-[13px] leading-relaxed text-[var(--text-secondary)]">
            Set{" "}
            <code className="font-mono text-[12px] text-[var(--text-primary)]">webMinReplicas</code>{" "}
            to 1 or more. At 0 replicas the first scheduled tick can hit a cold start.
          </p>
        </div>
        <div className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] lg:col-span-3">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-2.5">
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
              <Terminal className="h-3.5 w-3.5" /> Azure CLI
            </div>
            <button
              type="button"
              onClick={() => copy(DEPLOY_COMMANDS, "Commands")}
              className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            >
              <Copy className="h-3 w-3" /> Copy
            </button>
          </div>
          <pre className="overflow-x-auto p-4 font-mono text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
            {DEPLOY_COMMANDS}
          </pre>
        </div>
      </section>

      <section className="mb-10 grid grid-cols-1 gap-4 lg:grid-cols-5">
        <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 lg:col-span-3">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                Readiness checklist
              </div>
              <div className="mt-1 text-[13px] text-[var(--text-secondary)]">
                {done.filter((id) => CHECKLIST.some((c) => c.id === id)).length} of{" "}
                {CHECKLIST.length} done
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDone([])}
              disabled={done.length === 0}
              className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          </div>
          <div className="mb-4 h-1 overflow-hidden rounded-full bg-[var(--bg-elevated)]">
            <div
              className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
          <ul>
            {CHECKLIST.map((item) => {
              const checked = done.includes(item.id);
              return (
                <li key={item.id} className="border-b border-[var(--border-subtle)] last:border-0">
                  <button
                    type="button"
                    onClick={() => toggle(item.id)}
                    aria-pressed={checked}
                    className="flex w-full items-start gap-3 px-1 py-3 text-left transition-colors hover:bg-[var(--bg-elevated)]/60"
                  >
                    <span
                      className={
                        checked
                          ? "mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-[3px] bg-[var(--accent)] text-[var(--bg-base)]"
                          : "mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-[3px] border border-[var(--border-strong)]"
                      }
                    >
                      {checked && <Check className="h-3 w-3" strokeWidth={3} />}
                    </span>
                    <span className="min-w-0">
                      <span
                        className={
                          checked
                            ? "block text-[13px] font-medium text-[var(--text-muted)] line-through"
                            : "block text-[13px] font-medium"
                        }
                      >
                        {item.title}
                      </span>
                      <span className="mt-0.5 block text-[12px] leading-relaxed text-[var(--text-secondary)]">
                        {item.detail}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="space-y-4 lg:col-span-2">
          <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
            <SectionHeader title="Day-2 checks" />
            <ul className="space-y-3 text-[13px] text-[var(--text-secondary)]">
              <li className="flex gap-2.5">
                <Activity className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-primary)]" />
                <span>
                  Worker metrics:{" "}
                  <code className="font-mono text-[12px] text-[var(--text-primary)]">
                    harness_ticks_total
                  </code>{" "}
                  rises,{" "}
                  <code className="font-mono text-[12px] text-[var(--text-primary)]">
                    harness_tick_failures_total
                  </code>{" "}
                  stays flat.
                </span>
              </li>
              <li className="flex gap-2.5">
                <Terminal className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-primary)]" />
                <span>
                  Manual tick: POST to{" "}
                  <code className="font-mono text-[11px] text-[var(--text-primary)]">
                    /api/public/scheduler/tick
                  </code>{" "}
                  with the{" "}
                  <code className="font-mono text-[11px] text-[var(--text-primary)]">
                    x-scheduler-secret
                  </code>{" "}
                  header.
                </span>
              </li>
              <li className="flex gap-2.5">
                <KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-primary)]" />
                <span>
                  Rotate{" "}
                  <code className="font-mono text-[11px] text-[var(--text-primary)]">
                    scheduler-secret
                  </code>{" "}
                  in Key Vault, then restart the worker and web revisions.
                </span>
              </li>
              <li className="flex gap-2.5">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-primary)]" />
                <span>
                  Keep the worker at one replica, or let the Redis leader lock elect one when you
                  scale it up.
                </span>
              </li>
            </ul>
          </div>

          <div className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)]">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-2.5">
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                Log Analytics query
              </div>
              <button
                type="button"
                onClick={() => copy(KQL_QUERY, "Query")}
                className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
              >
                <Copy className="h-3 w-3" /> Copy
              </button>
            </div>
            <pre className="overflow-x-auto p-4 font-mono text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
              {KQL_QUERY}
            </pre>
          </div>
        </div>
      </section>

      <section className="rounded-[10px] border border-dashed border-[var(--border-default)] p-5">
        <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
          Entra ID in three steps
        </div>
        <ol className="mt-3 grid grid-cols-1 gap-3 text-[13px] text-[var(--text-secondary)] md:grid-cols-3">
          <li>
            <span className="font-mono text-[11px] text-[var(--text-primary)]">01</span> Add an
            Entra enterprise application as an SSO provider in Supabase auth.
          </li>
          <li>
            <span className="font-mono text-[11px] text-[var(--text-primary)]">02</span> Add your
            company domain on the Enterprise auth page and turn on SSO enforcement.
          </li>
          <li>
            <span className="font-mono text-[11px] text-[var(--text-primary)]">03</span> For
            provisioning, copy the SCIM endpoint and token into the Entra app.
          </li>
        </ol>
      </section>
    </>
  );
}

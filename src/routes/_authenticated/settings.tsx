import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { toast } from "sonner";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  getBillingPlan,
  getUsageMeters,
  getInvoiceEstimate,
  updateBillingPlan,
  exportUsageEventsCsv,
  listBillingWebhooks,
  upsertBillingWebhook,
  deleteBillingWebhook,
  testBillingWebhook,
  type BillingPlan,
  type UsageMeter,
  type BillingWebhook,
} from "@/lib/data/billing.functions";
import {
  getTeamRoster,
  inviteTeamMember,
  revokeInvitation,
  type TeamRoster,
} from "@/lib/data/team.functions";
import { formatMeterValue, planDisplayName, type InvoiceEstimate } from "@/lib/data/billing";
import { CreditCard, Users, Zap, Coins, Activity, Check, X, Mail, Shield, User, ArrowUpRight, Download, Printer, Webhook, Trash2, Plus } from "lucide-react";

const tabs = ["General", "Team", "API keys", "Billing", "Integrations"] as const;
type Tab = (typeof tabs)[number];

const fieldsByTab: Record<Tab, Array<[string, string]>> = {
  General:       [["Organization name", "Acme AI"], ["Default region", "us-east-1"], ["Timezone", "America/New_York"]],
  Team:          [],
  "API keys":    [["Public key", "pk_live_•••••••••••• 38af"], ["Last rotated", "2025-06-14"], ["Rate limit", "1000 req/min"]],
  Billing:       [],
  Integrations:  [["Slack", "Connected · #ai-ops"], ["PagerDuty", "Not connected"], ["Datadog", "Connected"]],
};

const PLAN_TIERS: Array<{
  name: string;
  price_usd: number;
  billing_interval: BillingPlan["billing_interval"];
  limits: BillingPlan["limits"];
  features: string[];
}> = [
  {
    name: "Starter",
    price_usd: 0,
    billing_interval: "monthly",
    limits: { seats: 1, runs_per_month: 100, tokens_per_month: 100_000, cost_usd_per_month: 100 },
    features: ["Canvas", "Simulate", "Usage analytics", "5 saved workflows"],
  },
  {
    name: "Team",
    price_usd: 49,
    billing_interval: "monthly",
    limits: { seats: 10, runs_per_month: 5_000, tokens_per_month: 5_000_000, cost_usd_per_month: 1_000 },
    features: ["Everything in Starter", "Team seats", "Shared workflows", "API keys"],
  },
  {
    name: "Enterprise",
    price_usd: 299,
    billing_interval: "monthly",
    limits: { seats: 100, runs_per_month: 100_000, tokens_per_month: 100_000_000, cost_usd_per_month: 25_000 },
    features: ["Everything in Team", "SSO/SCIM", "Audit log", "SLOs & remediation"],
  },
];

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "Settings — Harness" },
      { name: "description", content: "Manage settings in Harness, your enterprise AI agent control plane." },
      { property: "og:title", content: "Settings \u2014 Harness" },
      { property: "og:description", content: "Manage settings in Harness, your enterprise AI agent control plane." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ] }),
  component: SettingsPage,
});

function SettingsPage() {
  const [tab, setTab] = useState<Tab>("General");
  return (
    <>
      <PageHeader title="Settings" subtitle="Organization-wide configuration" />
      <div className="border-b border-[var(--border-default)] mb-6">
        <div className="flex items-center gap-1">
          {tabs.map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`relative h-9 px-3 text-[13px] ${tab === t ? "text-[var(--text-primary)]" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"}`}
            >
              {t}
              {tab === t && <span className="absolute -bottom-px left-0 right-0 h-0.5 bg-[var(--accent)]" />}
            </button>
          ))}
        </div>
      </div>
      {tab === "Billing" ? <BillingTab /> : tab === "Team" ? <TeamTab /> : (
        <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 max-w-2xl">
          <div className="space-y-4">
            {fieldsByTab[tab].map(([label, value]) => (
              <div key={label}>
                <label className="block text-[12px] uppercase tracking-wider text-[var(--text-muted)] mb-1.5">{label}</label>
                <input
                  defaultValue={value}
                  className="w-full h-10 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-default)] px-3 text-[13px] font-mono-tabular focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
            ))}
          </div>
          <div className="mt-6 flex items-center justify-end gap-2">
            <button
              onClick={() => toast("Changes discarded")}
              className="h-9 px-3 rounded-md text-[13px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Cancel
            </button>
            <button
              onClick={() => toast.success(`${tab} settings saved`)}
              className="h-9 px-3 rounded-md bg-[var(--accent)] text-[var(--bg-base)] text-[13px] font-medium hover:bg-[var(--accent-hover)]"
            >
              Save changes
            </button>
          </div>
        </div>
      )}
    </>
  );
}

const meterIcons: Record<UsageMeter["name"], typeof Users> = {
  seats: Users,
  runs: Zap,
  tokens: Activity,
  cost_usd: Coins,
};

function BillingTab() {
  const qc = useQueryClient();
  const fetchPlan = useServerFn(getBillingPlan);
  const fetchMeters = useServerFn(getUsageMeters);
  const fetchInvoice = useServerFn(getInvoiceEstimate);
  const changePlan = useServerFn(updateBillingPlan);
  const exportCsv = useServerFn(exportUsageEventsCsv);
  const fetchWebhooks = useServerFn(listBillingWebhooks);
  const saveWebhook = useServerFn(upsertBillingWebhook);
  const removeWebhook = useServerFn(deleteBillingWebhook);
  const testWebhook = useServerFn(testBillingWebhook);

  const planQuery = useQuery({ queryKey: ["billing-plan"], queryFn: () => fetchPlan() });
  const metersQuery = useQuery({ queryKey: ["usage-meters"], queryFn: () => fetchMeters() });
  const invoiceQuery = useQuery({ queryKey: ["invoice-estimate"], queryFn: () => fetchInvoice() });
  const webhooksQuery = useQuery({ queryKey: ["billing-webhooks"], queryFn: () => fetchWebhooks() });
  const plan = planQuery.data;
  const meters = metersQuery.data ?? [];
  const webhooks = webhooksQuery.data ?? [];

  const planMutation = useMutation({
    mutationFn: (tier: typeof PLAN_TIERS[number]) => changePlan({ data: tier }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["billing-plan"] });
      qc.invalidateQueries({ queryKey: ["usage-meters"] });
      toast.success("Plan updated");
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Failed to update plan"),
  });

  const exportMutation = useMutation({
    mutationFn: () => exportCsv(),
    onSuccess: (csv) => {
      const blob = new Blob([csv], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `harness-usage-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Usage CSV exported");
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Export failed"),
  });

  const webhookMutation = useMutation({
    mutationFn: (data: Partial<Omit<BillingWebhook, "id">> & { id?: string }) => saveWebhook({ data }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["billing-webhooks"] });
      toast.success("Webhook saved");
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Failed to save webhook"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => removeWebhook({ data: { id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["billing-webhooks"] });
      toast.success("Webhook removed");
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Failed to remove webhook"),
  });

  const testMutation = useMutation({
    mutationFn: (id: string) => testWebhook({ data: { id } }),
    onSuccess: () => toast.success("Test payload delivered"),
    onError: (err) => toast.error(err instanceof Error ? err.message : "Webhook test failed"),
  });

  const currentPlanName = plan?.name ?? "Starter";

  return (
    <div className="space-y-6">
      <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6">
        <div className="flex items-center gap-2 text-[var(--text-primary)] mb-4">
          <CreditCard className="h-4 w-4 text-[var(--accent)]" />
          <h3 className="text-[15px] font-medium">Current plan</h3>
        </div>
        <div className="text-[13px] text-[var(--text-secondary)]">
          {plan ? planDisplayName(plan) : "Loading plan…"}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {plan?.features.map((f) => (
            <span key={f} className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[var(--bg-elevated)] text-[11px] text-[var(--text-secondary)]">
              <Check className="h-3 w-3 text-[var(--success)]" /> {f}
            </span>
          ))}
        </div>
      </div>

      <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6">
        <h3 className="text-[15px] font-medium text-[var(--text-primary)] mb-4">Usage this period</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {meters.map((m) => {
            const Icon = meterIcons[m.name];
            const pct = m.limit_value > 0 ? Math.min(100, (m.current_value / m.limit_value) * 100) : 0;
            const warn = pct >= 80;
            return (
              <div key={m.name} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  <Icon className="h-3.5 w-3.5" /> {m.name.replace("cost_usd", "Spend").replace("_", " ")}
                </div>
                <div className="mt-2 text-[20px] font-mono-tabular text-[var(--text-primary)]">
                  {formatMeterValue(m.name, m.current_value)}
                  <span className="text-[13px] text-[var(--text-muted)]"> / {formatMeterValue(m.name, m.limit_value)}</span>
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${pct}%`, background: warn ? "var(--danger)" : "var(--accent)" }}
                  />
                </div>
                <div className={`mt-1 text-[11px] ${warn ? "text-[var(--danger)]" : "text-[var(--text-muted)]"}`}>
                  {pct.toFixed(0)}% used
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-[15px] font-medium text-[var(--text-primary)]">Change plan</h3>
          <Link
            to="/pricing"
            className="inline-flex items-center gap-1 text-[12px] text-[var(--accent)] hover:text-[var(--accent-hover)]"
          >
            View plans <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {PLAN_TIERS.map((tier) => {
            const active = currentPlanName === tier.name;
            return (
              <button
                key={tier.name}
                onClick={() => planMutation.mutate(tier)}
                disabled={active || planMutation.isPending}
                className={`text-left rounded-lg border p-4 transition-colors ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent-muted)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]"
                } disabled:opacity-60`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[14px] font-medium text-[var(--text-primary)]">{tier.name}</span>
                  <span className="text-[13px] font-mono-tabular text-[var(--text-secondary)]">${tier.price_usd}/mo</span>
                </div>
                <ul className="mt-3 space-y-1">
                  {tier.features.map((f) => (
                    <li key={f} className="text-[11px] text-[var(--text-secondary)] flex items-start gap-1.5">
                      <Check className="h-3 w-3 text-[var(--success)] shrink-0 mt-0.5" /> {f}
                    </li>
                  ))}
                </ul>
                {active && <div className="mt-3 text-[11px] text-[var(--accent)] font-medium">Current plan</div>}
              </button>
            );
          })}
        </div>
      </div>

      <InvoiceEstimateCard
        invoice={invoiceQuery.data}
        isExporting={exportMutation.isPending}
        onExport={() => exportMutation.mutate()}
      />
      <BillingWebhooksCard
        webhooks={webhooks}
        isLoading={webhooksQuery.isLoading}
        onSave={(data) => webhookMutation.mutate(data)}
        onDelete={(id) => deleteMutation.mutate(id)}
        onTest={(id) => testMutation.mutate(id)}
        saving={webhookMutation.isPending}
      />
    </div>
  );
}

function InvoiceEstimateCard({
  invoice,
  isExporting,
  onExport,
}: {
  invoice: InvoiceEstimate | undefined;
  isExporting: boolean;
  onExport: () => void;
}) {
  if (!invoice) {
    return (
      <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6">
        <div className="flex items-center gap-2 text-[var(--text-primary)] mb-2">
          <CreditCard className="h-4 w-4 text-[var(--accent)]" />
          <h3 className="text-[15px] font-medium">Upcoming invoice</h3>
        </div>
        <div className="text-[13px] text-[var(--text-muted)]">Calculating estimate…</div>
      </div>
    );
  }

  return (
    <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2 text-[var(--text-primary)]">
          <CreditCard className="h-4 w-4 text-[var(--accent)]" />
          <h3 className="text-[15px] font-medium">Upcoming invoice</h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onExport}
            disabled={isExporting}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-[var(--border-default)] text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] disabled:opacity-60"
          >
            <Download className="h-3.5 w-3.5" /> {isExporting ? "Exporting…" : "Export CSV"}
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-[var(--border-default)] text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]"
          >
            <Printer className="h-3.5 w-3.5" /> Print
          </button>
        </div>
      </div>
      <div className="space-y-3">
        <div className="flex items-center justify-between text-[13px]">
          <span className="text-[var(--text-secondary)]">Base plan</span>
          <span className="font-mono-tabular text-[var(--text-primary)]">${invoice.base_price_usd.toFixed(2)}</span>
        </div>
        {invoice.line_items.map((item) => (
          <div key={item.meter_name} className="flex items-center justify-between text-[13px]">
            <span className="text-[var(--text-secondary)]">
              {item.meter_name.replace("cost_usd", "Spend").replace("_", " ")} overage
              <span className="text-[var(--text-muted)] ml-1">({item.quantity})</span>
            </span>
            <span className="font-mono-tabular text-[var(--text-primary)]">${item.line_total_usd.toFixed(2)}</span>
          </div>
        ))}
        <div className="pt-3 border-t border-[var(--border-default)] flex items-center justify-between text-[14px] font-medium">
          <span className="text-[var(--text-primary)]">Estimated total</span>
          <span className="font-mono-tabular text-[var(--accent)]">${invoice.total_usd.toFixed(2)}</span>
        </div>
      </div>
      <div className="mt-4 text-[11px] text-[var(--text-muted)]">
        Billing period: {new Date(invoice.period_start).toLocaleDateString()} —{" "}
        {new Date(invoice.period_end).toLocaleDateString()}
      </div>
    </div>
  );
}

function BillingWebhooksCard({
  webhooks,
  isLoading,
  onSave,
  onDelete,
  onTest,
  saving,
}: {
  webhooks: BillingWebhook[];
  isLoading: boolean;
  onSave: (data: Partial<Omit<BillingWebhook, "id" | "user_id" | "created_at" | "updated_at">> & { id?: string }) => void;
  onDelete: (id: string) => void;
  onTest: (id: string) => void;
  saving: boolean;
}) {
  const [url, setUrl] = useState("");
  const [secret, setSecret] = useState("");
  const [events, setEvents] = useState<string[]>(["usage_event"]);

  const toggleEvent = (e: string) => {
    setEvents((prev) => (prev.includes(e) ? prev.filter((x) => x !== e) : [...prev, e]));
  };

  const canSubmit = url.trim().startsWith("http") && events.length > 0;

  return (
    <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6">
      <div className="flex items-center gap-2 text-[var(--text-primary)] mb-4">
        <Webhook className="h-4 w-4 text-[var(--accent)]" />
        <h3 className="text-[15px] font-medium">Billing webhooks</h3>
      </div>
      <p className="text-[13px] text-[var(--text-secondary)] mb-4">
        Notify external finance tools when usage is recorded or invoices are ready.
      </p>

      <div className="space-y-3 mb-6">
        <input
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://finance.company.com/harness/webhook"
          className="w-full h-10 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-default)] px-3 text-[13px] focus:outline-none focus:border-[var(--accent)]"
        />
        <input
          type="text"
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
          placeholder="Optional HMAC secret"
          className="w-full h-10 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-default)] px-3 text-[13px] font-mono-tabular focus:outline-none focus:border-[var(--accent)]"
        />
        <div className="flex flex-wrap gap-2">
          {["usage_event", "invoice_ready", "plan_changed"].map((e) => (
            <button
              key={e}
              onClick={() => toggleEvent(e)}
              className={`h-7 px-2 rounded-md text-[11px] border transition-colors ${
                events.includes(e)
                  ? "border-[var(--accent)] bg-[var(--accent-muted)] text-[var(--accent)]"
                  : "border-[var(--border-default)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
              }`}
            >
              {events.includes(e) && <Check className="inline h-3 w-3 mr-1" />} {e.replace("_", " ")}
            </button>
          ))}
        </div>
        <button
          onClick={() => {
            if (!canSubmit) return;
            onSave({ url: url.trim(), secret: secret.trim() || undefined, events });
            setUrl("");
            setSecret("");
            setEvents(["usage_event"]);
          }}
          disabled={!canSubmit || saving}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md bg-[var(--accent)] text-[var(--bg-base)] text-[13px] font-medium hover:bg-[var(--accent-hover)] disabled:opacity-60"
        >
          <Plus className="h-4 w-4" /> {saving ? "Saving…" : "Add webhook"}
        </button>
      </div>

      {isLoading ? (
        <div className="text-[13px] text-[var(--text-muted)]">Loading webhooks…</div>
      ) : webhooks.length === 0 ? (
        <div className="text-[13px] text-[var(--text-muted)]">No webhooks configured yet.</div>
      ) : (
        <div className="space-y-2">
          {webhooks.map((hook) => (
            <div
              key={hook.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3"
            >
              <div className="min-w-0">
                <div className="text-[13px] text-[var(--text-primary)] truncate">{hook.url}</div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  {hook.events.join(", ")} · {hook.active ? "Active" : "Paused"} {hook.secret && "· signed"}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => onTest(hook.id)}
                  className="h-8 px-3 rounded-md border border-[var(--border-default)] text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                >
                  Test
                </button>
                <button
                  onClick={() => onDelete(hook.id)}
                  className="h-8 w-8 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-muted)] transition-colors"
                  aria-label="Delete webhook"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const roleBadge = {
  owner: "bg-[var(--accent-muted)] text-[var(--accent)]",
  admin: "bg-[rgba(255,159,10,0.12)] text-[var(--warning)]",
  member: "bg-[var(--bg-elevated)] text-[var(--text-secondary)]",
  viewer: "bg-[var(--bg-elevated)] text-[var(--text-muted)]",
};

function TeamTab() {
  const qc = useQueryClient();
  const fetchRoster = useServerFn(getTeamRoster);
  const doInvite = useServerFn(inviteTeamMember);
  const doRevoke = useServerFn(revokeInvitation);

  const { data: roster, isLoading } = useQuery<TeamRoster>({
    queryKey: ["team-roster"],
    queryFn: () => fetchRoster(),
  });

  const inviteMutation = useMutation({
    mutationFn: ({ email, role }: { email: string; role: "admin" | "member" | "viewer" }) =>
      doInvite({ data: { email, role } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["team-roster"] });
      toast.success("Invitation sent");
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Failed to send invite"),
  });

  const revokeMutation = useMutation({
    mutationFn: (id: string) => doRevoke({ data: { id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["team-roster"] });
      toast.success("Invitation revoked");
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Failed to revoke invite"),
  });

  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"admin" | "member" | "viewer">("member");

  const members = roster?.members ?? [];
  const invitations = roster?.invitations ?? [];
  const totalSeats = members.length + invitations.filter((i) => i.status === "pending").length;

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6">
        <div className="flex items-center gap-2 text-[var(--text-primary)] mb-4">
          <Users className="h-4 w-4 text-[var(--accent)]" />
          <h3 className="text-[15px] font-medium">Invite teammates</h3>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!email.trim()) return;
            inviteMutation.mutate({ email: email.trim(), role });
            setEmail("");
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <div className="flex-1 relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="colleague@company.com"
              className="w-full h-10 pl-9 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-default)] px-3 text-[13px] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as typeof role)}
            className="h-10 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-default)] px-3 text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
          >
            <option value="member">Member</option>
            <option value="admin">Admin</option>
            <option value="viewer">Viewer</option>
          </select>
          <button
            type="submit"
            disabled={inviteMutation.isPending || !email.trim()}
            className="h-10 px-4 rounded-md bg-[var(--accent)] text-[var(--bg-base)] text-[13px] font-medium hover:bg-[var(--accent-hover)] disabled:opacity-60"
          >
            {inviteMutation.isPending ? "Sending…" : "Send invite"}
          </button>
        </form>
        <div className="mt-4 text-[12px] text-[var(--text-muted)]">
          {totalSeats} seat{totalSeats === 1 ? "" : "s"} used · Pending invites expire in 7 days.
        </div>
      </div>

      <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6">
        <h3 className="text-[15px] font-medium text-[var(--text-primary)] mb-4">Active members</h3>
        {isLoading ? (
          <div className="text-[13px] text-[var(--text-muted)]">Loading team…</div>
        ) : members.length === 0 ? (
          <div className="text-[13px] text-[var(--text-muted)]">No active members yet. Invite someone above.</div>
        ) : (
          <div className="space-y-2">
            {members.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-[var(--bg-surface)] flex items-center justify-center">
                    <User className="h-4 w-4 text-[var(--text-muted)]" />
                  </div>
                  <div>
                    <div className="text-[13px] text-[var(--text-primary)]">{m.email ?? "Unknown member"}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">Joined {new Date(m.joined_at).toLocaleDateString()}</div>
                  </div>
                </div>
                <span className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${roleBadge[m.role as keyof typeof roleBadge] ?? roleBadge.member}`}>
                  {m.role}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6">
        <h3 className="text-[15px] font-medium text-[var(--text-primary)] mb-4">Pending invitations</h3>
        {invitations.filter((i) => i.status === "pending").length === 0 ? (
          <div className="text-[13px] text-[var(--text-muted)]">No pending invitations.</div>
        ) : (
          <div className="space-y-2">
            {invitations
              .filter((i) => i.status === "pending")
              .map((i) => (
                <div
                  key={i.id}
                  className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <Mail className="h-4 w-4 text-[var(--text-muted)]" />
                    <div>
                      <div className="text-[13px] text-[var(--text-primary)]">{i.email}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">Expires {new Date(i.expires_at).toLocaleDateString()}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${roleBadge[i.role as keyof typeof roleBadge] ?? roleBadge.member}`}>
                      {i.role}
                    </span>
                    <button
                      onClick={() => revokeMutation.mutate(i.id)}
                      disabled={revokeMutation.isPending}
                      className="h-8 w-8 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-muted)] transition-colors"
                      aria-label="Revoke invitation"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}

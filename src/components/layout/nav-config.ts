import {
  LayoutDashboard, FolderKanban, Workflow, Bot, Brain, Database, BookOpen,
  Search, Boxes, FileText, Wrench, Plug, ShieldCheck, Activity, Beaker,
  Scale, FileStack, Rocket, FlaskConical, Settings, Cable, Library, Coins,
  Shield, KeyRound, Sparkles, Building2, Compass, Bell, Wallet, ShieldX, GitBranch, HeartPulse, PlayCircle, CalendarClock, Siren, Megaphone, Cloud,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";


export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}
export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const navGroups: NavGroup[] = [
  {
    label: "Core",
    items: [
      { to: "/", label: "Dashboard", icon: LayoutDashboard },
      { to: "/org", label: "Control room", icon: Building2 },
      { to: "/onboarding", label: "Get started", icon: Compass },
      { to: "/projects", label: "Projects", icon: FolderKanban },
      { to: "/library", label: "Library", icon: Library },
    ],

  },
  {
    label: "Agent system",
    items: [
      { to: "/harness", label: "Harness", icon: Workflow },
      { to: "/runs", label: "Runs", icon: PlayCircle },
      { to: "/schedules", label: "Schedules", icon: CalendarClock },

      { to: "/agents", label: "Agents", icon: Bot },
      { to: "/planner", label: "Planner", icon: Brain },
      { to: "/memory", label: "Memory", icon: Database },
      { to: "/context", label: "Context", icon: BookOpen },
      { to: "/retriever", label: "Retriever", icon: Search },
      { to: "/optimizer", label: "Optimizer", icon: Sparkles },
      { to: "/topology", label: "Topology audit", icon: GitBranch },
    ],
  },
  {
    label: "Configuration",
    items: [
      { to: "/models", label: "Models", icon: Boxes },
      { to: "/prompts", label: "Prompt library", icon: FileText },
      { to: "/tools", label: "Tools", icon: Wrench },
      { to: "/mcp", label: "MCP", icon: Plug },
      { to: "/integrations", label: "Integrations", icon: Cable },
    ],
  },
  {
    label: "Quality",
    items: [
      { to: "/evaluations", label: "Evaluations", icon: ShieldCheck },
      { to: "/reliability", label: "Reliability SLOs", icon: HeartPulse },
      { to: "/observability", label: "Observability", icon: Activity },

      { to: "/alerts", label: "Alerts", icon: Bell },
      { to: "/activity", label: "Activity", icon: Megaphone },
      { to: "/experiments", label: "Experiments", icon: Beaker },
      { to: "/policies", label: "Policies", icon: Scale },
      { to: "/datasets", label: "Datasets", icon: FileStack },
      { to: "/usage", label: "Usage & Cost", icon: Coins },
      { to: "/budgets", label: "Budgets", icon: Wallet },
      { to: "/enforcement", label: "Enforcement", icon: ShieldX },
      { to: "/remediation", label: "Remediation ledger", icon: Siren },


      { to: "/audit", label: "Audit Log", icon: Shield },
    ],
  },
  {
    label: "Growth",
    items: [
      { to: "/deployments", label: "Deployments", icon: Rocket },
      { to: "/azure", label: "Azure", icon: Cloud },
      { to: "/research", label: "Research", icon: FlaskConical },
    ],
  },
  {
    label: "System",
    items: [
      { to: "/governance", label: "Governance", icon: Scale },
      { to: "/enterprise-auth", label: "Enterprise auth", icon: KeyRound },
      { to: "/api-keys", label: "API Keys", icon: KeyRound },
      { to: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

export const allNavItems = navGroups.flatMap((g) => g.items);

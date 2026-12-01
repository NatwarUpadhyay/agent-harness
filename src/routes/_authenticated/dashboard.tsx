import { createFileRoute } from "@tanstack/react-router";
import { DashboardView } from "@/features/dashboard/DashboardView";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — Harness" },
      { name: "description", content: "Manage dashboard in Harness, your enterprise AI agent control plane." },
      { property: "og:title", content: "Dashboard \u2014 Harness" },
      { property: "og:description", content: "Manage dashboard in Harness, your enterprise AI agent control plane." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ] }),
  component: DashboardView,
});

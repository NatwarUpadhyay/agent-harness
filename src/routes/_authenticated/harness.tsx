import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/ui/page-header";
import { HarnessCanvas } from "@/features/harness/HarnessCanvas";

export const Route = createFileRoute("/_authenticated/harness")({
  head: () => ({ meta: [{ title: "Harness — Workflow canvas" },
      { name: "description", content: "Manage harness in Harness, your enterprise AI agent control plane." },
      { property: "og:title", content: "Harness \u2014 Workflow canvas" },
      { property: "og:description", content: "Manage harness in Harness, your enterprise AI agent control plane." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ] }),
  component: () => (
    <>
      <PageHeader
        title="Harness"
        subtitle="Compose flows visually — drag nodes, connect them, and simulate the result step by step"
      />
      <HarnessCanvas />
    </>
  ),
});

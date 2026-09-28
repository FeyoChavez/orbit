import { ChartNoAxesColumnIcon } from "lucide-react";
import type { Metadata } from "next";

import { EmptyState } from "@/components/empty-state";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Insights" };

export default async function InsightsPage() {
  await requireUser();
  return (
    <EmptyState
      icon={ChartNoAxesColumnIcon}
      title="Not enough data yet"
      description="Insights will show issues by status, points completed per cycle and weekly throughput."
    />
  );
}

import type { Metadata } from "next";

import { todayUtc } from "@/features/cycles/domain";
import { InsightsView } from "@/features/insights/components/insights-view";
import { getInsights } from "@/features/insights/service";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Insights" };

export default async function InsightsPage() {
  const user = await requireUser();
  const now = new Date();
  const insights = await getInsights(now);
  return <InsightsView insights={insights} today={todayUtc(now)} canPlanCycle={user.role === "ADMIN"} />;
}

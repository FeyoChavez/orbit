import type { Metadata } from "next";

import { CyclesView } from "@/features/cycles/components/cycles-view";
import { todayUtc } from "@/features/cycles/domain";
import { listCycles } from "@/features/cycles/service";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Cycles" };

export default async function CyclesPage() {
  await requireUser();
  const cycles = await listCycles();
  // Computed on the server and passed down, so server and client render the same phase badges.
  return <CyclesView cycles={cycles} today={todayUtc()} />;
}

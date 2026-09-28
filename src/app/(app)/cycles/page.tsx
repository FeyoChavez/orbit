import { IterationCwIcon } from "lucide-react";
import type { Metadata } from "next";

import { EmptyState } from "@/components/empty-state";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Cycles" };

export default async function CyclesPage() {
  await requireUser();
  return (
    <EmptyState
      icon={IterationCwIcon}
      title="No cycles yet"
      description="Cycles are time-boxed iterations. Plan the work for each one and follow its progress."
    />
  );
}

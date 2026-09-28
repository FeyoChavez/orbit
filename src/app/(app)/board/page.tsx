import { SquareKanbanIcon } from "lucide-react";
import type { Metadata } from "next";

import { EmptyState } from "@/components/empty-state";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Board" };

export default async function BoardPage() {
  await requireUser();
  return (
    <EmptyState
      icon={SquareKanbanIcon}
      title="The board is empty"
      description="Once there are issues, they'll show up here as cards in a column for each status."
    />
  );
}

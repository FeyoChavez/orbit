import { ListTodoIcon } from "lucide-react";
import type { Metadata } from "next";

import { EmptyState } from "@/components/empty-state";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Issues" };

export default async function IssuesPage() {
  await requireUser();
  return (
    <EmptyState
      icon={ListTodoIcon}
      title="No issues yet"
      description="Issues your team creates will appear here, grouped by status, with filters and search."
    />
  );
}

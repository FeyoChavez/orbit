import "server-only";

import { revalidatePath } from "next/cache";

/** Every view that shows issue data, including cycle progress (FR-11) and insights (FR-16). */
export function revalidateIssueViews() {
  revalidatePath("/issues");
  revalidatePath("/board");
  revalidatePath("/cycles", "layout");
  revalidatePath("/insights");
}

import {
  ChartNoAxesColumnIcon,
  IterationCwIcon,
  ListTodoIcon,
  SquareKanbanIcon,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  title: string;
  href: "/issues" | "/board" | "/cycles" | "/insights";
  icon: LucideIcon;
};

/** Primary navigation, shared by the sidebar, the top bar title and the command menu. */
export const NAV_ITEMS: readonly NavItem[] = [
  { title: "Issues", href: "/issues", icon: ListTodoIcon },
  { title: "Board", href: "/board", icon: SquareKanbanIcon },
  { title: "Cycles", href: "/cycles", icon: IterationCwIcon },
  { title: "Insights", href: "/insights", icon: ChartNoAxesColumnIcon },
];

export function findNavItem(pathname: string): NavItem | undefined {
  return NAV_ITEMS.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
}

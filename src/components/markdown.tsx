import ReactMarkdown, { type Components, type ExtraProps } from "react-markdown";
import remarkGfm from "remark-gfm";

import { cn } from "@/lib/utils";

type Tag = keyof React.JSX.IntrinsicElements;

/** An element with base classes. Drops react-markdown's `node` prop so it never reaches the DOM. */
function styled<T extends Tag>(tag: T, base: string, extra?: React.ComponentProps<T>) {
  function Styled(props: React.ComponentProps<T> & ExtraProps) {
    const rest: Record<string, unknown> & { className?: string } = { ...props };
    delete rest.node;
    const Element = tag as React.ElementType;
    return <Element {...extra} {...rest} className={cn(base, rest.className)} />;
  }
  Styled.displayName = `Markdown.${tag}`;
  return Styled;
}

// react-markdown never renders raw HTML (no rehype-raw), so user content cannot inject markup.
const components: Components = {
  h1: styled("h3", "mt-5 mb-2 text-[15px] font-semibold tracking-tight first:mt-0"),
  h2: styled("h4", "mt-4 mb-2 text-[14px] font-semibold tracking-tight first:mt-0"),
  h3: styled("h5", "mt-4 mb-1.5 text-[13px] font-semibold first:mt-0"),
  p: styled("p", "my-2 first:mt-0 last:mb-0"),
  a: styled(
    "a",
    "font-medium text-brand underline decoration-brand/40 underline-offset-2 transition-colors duration-150 hover:decoration-brand",
    { target: "_blank", rel: "noopener noreferrer nofollow" },
  ),
  ul: styled("ul", "my-2 list-disc space-y-1 pl-5 marker:text-muted-foreground [&.contains-task-list]:pl-1"),
  ol: styled("ol", "my-2 list-decimal space-y-1 pl-5 marker:text-muted-foreground"),
  li: styled("li", "pl-0.5 [&.task-list-item]:list-none"),
  input: styled("input", "mr-1.5 translate-y-px accent-brand"),
  blockquote: styled("blockquote", "my-2 border-l-2 border-border pl-3 text-muted-foreground"),
  code: styled(
    "code",
    "rounded border border-border/70 bg-muted/60 px-1 py-px font-mono text-[12px] [pre_&]:border-0 [pre_&]:bg-transparent [pre_&]:p-0",
  ),
  pre: styled(
    "pre",
    "my-2 overflow-x-auto rounded-md border border-border/70 bg-muted/50 p-3 font-mono text-[12px] leading-relaxed",
  ),
  hr: styled("hr", "my-4 border-border/70"),
  table: styled("table", "my-2 block w-full overflow-x-auto border-collapse text-[12px]"),
  th: styled("th", "border border-border/70 bg-muted/40 px-2 py-1 text-left font-medium"),
  td: styled("td", "border border-border/70 px-2 py-1"),
  // Arbitrary external URLs from user markdown, so next/image does not apply.
  img: styled("img", "my-2 max-w-full rounded-md border border-border/70", { alt: "", loading: "lazy" }),
};

export function Markdown({ children, className }: { children: string; className?: string }) {
  return (
    <div className={cn("text-[13px] leading-relaxed wrap-break-word text-foreground/90", className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  );
}

"use client";

import { format, parseISO } from "date-fns";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, XAxis, YAxis } from "recharts";

import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { STATUS_LABELS } from "@/features/issues/domain";

import type { StatusCount, ThroughputWeek } from "../domain";

// One series per chart, so one hue: the brand accent (--chart-1). No legend; the card title names it.
const statusConfig = { count: { label: "Issues", color: "var(--chart-1)" } } satisfies ChartConfig;
const throughputConfig = { count: { label: "Completed", color: "var(--chart-1)" } } satisfies ChartConfig;

const ROW_HEIGHT = 34;
const valueLabel = { fill: "var(--foreground)", fontSize: 12 };

/** Horizontal bars in workflow order, value at each tip. */
export function StatusChart({ data }: { data: StatusCount[] }) {
  const rows = data.map((row) => ({ ...row, label: STATUS_LABELS[row.status] }));
  return (
    <>
      <ChartContainer
        config={statusConfig}
        className="aspect-auto w-full"
        style={{ height: rows.length * ROW_HEIGHT + 8 }}
        aria-hidden="true"
      >
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 36, bottom: 4, left: 0 }} barCategoryGap={9}>
          <XAxis type="number" dataKey="count" hide allowDecimals={false} />
          <YAxis
            type="category"
            dataKey="label"
            width={88}
            tickLine={false}
            axisLine={false}
            tick={({ x, y, payload, index }) => (
              <g>
                <text x={Number(x) - 8} y={Number(y)} textAnchor="end" dominantBaseline="central" fontSize={12} className="fill-muted-foreground">
                  {payload.value}
                </text>
                {/* Recharts draws no bar, and so no value label, for a 0: show it at the baseline instead. */}
                {rows[index]?.count === 0 ? (
                  <text x={Number(x) + 8} y={Number(y)} dominantBaseline="central" style={valueLabel}>
                    0
                  </text>
                ) : null}
              </g>
            )}
          />
          <ChartTooltip cursor={{ fill: "var(--muted)", opacity: 0.6 }} content={<ChartTooltipContent indicator="dot" />} />
          <Bar dataKey="count" fill="var(--color-count)" radius={[0, 4, 4, 0]} maxBarSize={16} isAnimationActive={false}>
            <LabelList dataKey="count" position="right" offset={8} style={valueLabel} />
          </Bar>
        </BarChart>
      </ChartContainer>
      {/* sr-only on a wrapper, not the table: a table can't shrink below its content, so it would
          ignore sr-only's 1px width and push the page wider than the screen on mobile. */}
      <div className="sr-only">
        <table>
          <caption>Issues by status</caption>
          <thead>
            <tr>
              <th scope="col">Status</th>
              <th scope="col">Issues</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.status}>
                <th scope="row">{row.label}</th>
                <td>{row.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function weekLabel(week: ThroughputWeek) {
  return week.isCurrent ? "This week" : format(parseISO(week.weekStart), "MMM d");
}

/** Weekly columns, oldest first. The unfinished current week is a lighter step of the same hue. */
export function ThroughputChart({ data }: { data: ThroughputWeek[] }) {
  const rows = data.map((week) => ({ ...week, label: weekLabel(week) }));
  return (
    <>
      <ChartContainer config={throughputConfig} className="aspect-auto h-53 w-full" aria-hidden="true">
        <BarChart data={rows} margin={{ top: 22, right: 4, bottom: 0, left: 4 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} tick={{ fontSize: 12 }} />
          <YAxis hide allowDecimals={false} />
          <ChartTooltip
            cursor={{ fill: "var(--muted)", opacity: 0.6 }}
            content={
              <ChartTooltipContent
                indicator="dot"
                labelFormatter={(_, payload) => {
                  const week = payload?.[0]?.payload as (ThroughputWeek & { label: string }) | undefined;
                  if (!week) return null;
                  const start = format(parseISO(week.weekStart), "MMM d");
                  return week.isCurrent ? `Week of ${start} (in progress)` : `Week of ${start}`;
                }}
              />
            }
          />
          <Bar dataKey="count" fill="var(--color-count)" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false}>
            {rows.map((week) => (
              <Cell key={week.weekStart} fillOpacity={week.isCurrent ? 0.45 : 1} />
            ))}
            <LabelList dataKey="count" position="top" offset={6} style={valueLabel} />
          </Bar>
        </BarChart>
      </ChartContainer>
      <div className="sr-only">
        <table>
          <caption>Issues completed per week, last {rows.length} weeks</caption>
          <thead>
            <tr>
              <th scope="col">Week starting</th>
              <th scope="col">Issues completed</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((week) => (
              <tr key={week.weekStart}>
                <th scope="row">
                  {format(parseISO(week.weekStart), "MMMM d, yyyy")}
                  {week.isCurrent ? " (in progress)" : ""}
                </th>
                <td>{week.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

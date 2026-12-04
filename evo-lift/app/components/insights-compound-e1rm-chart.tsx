"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import type { NameType, ValueType } from "recharts/types/component/DefaultTooltipContent";
import { ChartResponsiveContainer } from "@/app/components/chart-responsive-container";
import { ExerciseName } from "@/app/components/exercise-badge-chip";
import {
  ChartEventNotes,
  chartEventReferenceLines,
  chartEventLegendItems,
} from "@/app/components/chart-event-markers";
import { ChartSeriesLegend, ChartTextAlternative } from "@/app/components/chart-text-alternative";
import { compoundE1rmChartText, withChartEventColumn } from "@/app/components/chart-text-data";
import { formatKgTick } from "@/app/components/exercise-weight-progress-format";
import { CHART_GRID, CHART_PRIMARY, CHART_TICK } from "@/lib/steel-blue";
import { formatDateOnlyForLocale } from "@/lib/date-format";
import {
  chartEventLabelsAt,
  sessionChartMarkers,
  type ChartEvent,
} from "@/lib/chart-event-markers";
import type { InsightsCompoundE1rmSeries } from "@/lib/insights-compound-e1rm";
import { zoomedWeightAxisDomain } from "@/lib/exercise-session-weight-chart";

type InsightsCompoundE1rmChartProps = {
  series: InsightsCompoundE1rmSeries[];
  events?: readonly ChartEvent[];
  /** Below `md`, only this lift's chart is shown. From `md` up, every lift stays in the grid. */
  phoneFocusSlug?: string | null;
};

function CompoundE1rmMiniChart({
  item,
  events,
  hideNameBelowMd,
}: {
  item: InsightsCompoundE1rmSeries;
  events: readonly ChartEvent[];
  /** Phone tabs already name the lift, so the chart row keeps the kilograms. */
  hideNameBelowMd: boolean;
}) {
  const [isCompactView, setIsCompactView] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 768px)");
    const apply = () => setIsCompactView(mediaQuery.matches);
    apply();
    mediaQuery.addEventListener("change", apply);
    return () => mediaQuery.removeEventListener("change", apply);
  }, []);

  const chartData = useMemo(
    () =>
      item.points.map((point) => ({
        ...point,
        e1rmValue: point.e1rmKg,
      })),
    [item.points],
  );

  const markers = useMemo(() => sessionChartMarkers(item.points, events), [events, item.points]);
  const legendItems = useMemo(() => chartEventLegendItems(markers), [markers]);

  const yDomain = useMemo(
    () => zoomedWeightAxisDomain(chartData.map((point) => point.e1rmValue)),
    [chartData],
  );

  const latest = item.points[item.points.length - 1];
  const previous = item.points.length >= 2 ? item.points[item.points.length - 2] : null;
  const latestText = latest ? `${latest.e1rmKg.toFixed(1)} kg` : "";
  const changeText =
    latest && previous
      ? (() => {
          const delta = latest.e1rmKg - previous.e1rmKg;
          if (Math.abs(delta) < 0.05) {
            return "same as last session";
          }
          return `${Math.abs(delta).toFixed(1)} kg ${delta > 0 ? "up" : "down"} vs last`;
        })()
      : "log another session to see change";

  const renderTooltip = ({
    active,
    payload,
  }: TooltipContentProps<ValueType, NameType>) => {
    if (!active || !payload?.length) {
      return null;
    }
    const source = payload[0]?.payload as (typeof chartData)[number] | undefined;
    if (!source) {
      return null;
    }
    return (
      <div className="rounded-md border border-zinc-200 bg-white px-2 py-1.5 text-sm shadow-sm">
        <p className="font-medium text-zinc-800">
          {item.label} · {formatDateOnlyForLocale(source.performedOn)}
        </p>
        <p className="text-zinc-700">Estimated 1RM: {source.e1rmKg.toFixed(1)} kg</p>
        <p className="text-zinc-500">
          {source.sourceReps} reps × {source.sourceTotalKg.toFixed(1)} kg Total
        </p>
        <ChartEventNotes labels={chartEventLabelsAt(markers, source.xTickLabel)} />
      </div>
    );
  };

  const stats = (
    <p className="text-sm text-zinc-800">
      {latestText ? <span className="font-medium tabular-nums">{latestText}</span> : null}
      {latestText && changeText ? " · " : null}
      {changeText}
    </p>
  );

  return (
    <div className="min-w-0">
      <div className={hideNameBelowMd ? "max-md:hidden" : undefined}>
        <p className="min-w-0 text-sm font-medium text-zinc-800">
          <ExerciseName slug={item.slug}>
            <span className="block truncate" title={item.label}>
              {item.label}
            </span>
          </ExerciseName>
        </p>
      </div>
      <div className={hideNameBelowMd ? "md:mt-0.5" : "mt-0.5"}>{stats}</div>
      {legendItems.length > 0 ? (
        <div className="mt-1">
          <ChartSeriesLegend items={legendItems} />
        </div>
      ) : null}
      <div
        className="insights-compound-e1rm-chart relative mt-2 h-36 w-full sm:h-40"
        style={{ WebkitTapHighlightColor: "transparent" }}
        aria-hidden
      >
        <ChartResponsiveContainer initialDimension={{ width: 280, height: 144 }}>
          <LineChart
            accessibilityLayer={false}
            data={chartData}
            margin={{ top: markers.length > 0 ? 20 : 4, right: 4, left: 0, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} />
            <XAxis
              dataKey="xTickLabel"
              tick={{ fill: CHART_TICK, fontSize: 10 }}
              interval="preserveStartEnd"
              minTickGap={isCompactView ? 28 : 36}
            />
            <YAxis
              domain={yDomain}
              allowDataOverflow
              tick={{ fill: CHART_TICK, fontSize: 10 }}
              tickFormatter={(v: number) => `${formatKgTick(v)}`}
              width={isCompactView ? 36 : 44}
            />
            <Tooltip content={renderTooltip} />
            {chartEventReferenceLines(markers)}
            <Line
              type="monotone"
              dataKey="e1rmValue"
              name="Estimated 1RM"
              stroke={CHART_PRIMARY}
              strokeWidth={2}
              dot={{ r: item.points.length <= 8 ? 2.5 : 2 }}
              activeDot={{ r: 3.5 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ChartResponsiveContainer>
      </div>
      <div className="mt-2">
        <ChartTextAlternative
          model={withChartEventColumn(
            compoundE1rmChartText(item.label, item.points),
            markers,
            new Map(item.points.map((point) => [point.sessionId, point.xTickLabel])),
          )}
        />
      </div>
    </div>
  );
}

export function InsightsCompoundE1rmChart({
  series,
  events = [],
  phoneFocusSlug = null,
}: InsightsCompoundE1rmChartProps) {
  if (series.length === 0) {
    return (
      <p className="text-sm text-zinc-600">
        Log Barbell Back Squat, Barbell Bench Press, Barbell Deadlift, or Barbell Overhead Press with
        working sets of 12 reps or fewer to plot estimated 1RM here.
      </p>
    );
  }

  return (
    <div
      className={
        phoneFocusSlug != null ? "grid gap-5 md:grid-cols-2" : "grid gap-5 sm:grid-cols-2"
      }
    >
      {series.map((item) => (
        <div
          key={item.slug}
          className={
            phoneFocusSlug != null && phoneFocusSlug !== item.slug
              ? "max-md:hidden"
              : "min-w-0 w-full"
          }
        >
          <CompoundE1rmMiniChart
            item={item}
            events={events}
            hideNameBelowMd={phoneFocusSlug != null}
          />
        </div>
      ))}
    </div>
  );
}

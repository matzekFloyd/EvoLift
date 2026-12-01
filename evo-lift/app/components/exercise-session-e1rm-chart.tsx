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
import {
  ChartEventNotes,
  chartEventReferenceLines,
  chartEventLegendItems,
} from "@/app/components/chart-event-markers";
import { ChartSeriesLegend, ChartTextAlternative } from "@/app/components/chart-text-alternative";
import { exerciseE1rmChartText, withChartEventColumn } from "@/app/components/chart-text-data";
import { formatKgTick } from "@/app/components/exercise-weight-progress-format";
import { CHART_GRID, CHART_PRIMARY, CHART_TICK } from "@/lib/steel-blue";
import { formatDateOnlyForLocale } from "@/lib/date-format";
import {
  buildE1rmChangeSentence,
  type ExerciseSessionE1rmChartPoint,
} from "@/lib/exercise-session-e1rm-chart";
import {
  chartEventLabelsAt,
  sessionChartMarkers,
  type ChartEvent,
} from "@/lib/chart-event-markers";
import { zoomedWeightAxisDomain } from "@/lib/exercise-session-weight-chart";

type ExerciseSessionE1rmChartProps = {
  points: ExerciseSessionE1rmChartPoint[];
  /** Assisted Dip and Assisted Pull-Up use bodyweight minus assistance in place of Total (kg). */
  assistance?: boolean;
  /** Dip uses bodyweight plus added load in place of Total (kg). */
  bodyweightPlusLoad?: boolean;
  /** Working sets in view use a base, so the estimate is from Total (kg). */
  usesBaseWeight?: boolean;
  events?: readonly ChartEvent[];
};

export function ExerciseSessionE1rmChart({
  points,
  assistance = false,
  bodyweightPlusLoad = false,
  usesBaseWeight = false,
  events = [],
}: ExerciseSessionE1rmChartProps) {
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
      points.map((p) => ({
        ...p,
        e1rmValue: p.e1rmKg,
      })),
    [points],
  );

  const markers = useMemo(() => sessionChartMarkers(points, events), [events, points]);
  const legendItems = useMemo(() => chartEventLegendItems(markers), [markers]);

  const yDomain = useMemo(
    () => zoomedWeightAxisDomain(chartData.map((point) => point.e1rmValue)),
    [chartData],
  );

  const renderTooltip = ({
    active,
    payload,
  }: TooltipContentProps<ValueType, NameType>) => {
    if (!active || !payload?.length) {
      return null;
    }
    const source = payload[0]?.payload as ExerciseSessionE1rmChartPoint | undefined;
    if (!source) {
      return null;
    }
    const sessionDate = formatDateOnlyForLocale(source.performedOn);
    return (
      <div className="rounded-md border border-zinc-200 bg-white px-2 py-1.5 text-sm shadow-sm">
        <p className="font-medium text-zinc-800">Session · {sessionDate}</p>
        <p className="text-zinc-700">Estimated 1RM: {source.e1rmKg.toFixed(1)} kg</p>
        <p className="text-zinc-600">
          From set #{source.sourceSetNumber}: {source.sourceReps} reps ×{" "}
          {source.sourceTotalKg.toFixed(1)} kg
          {assistance
            ? " bodyweight minus assistance"
            : bodyweightPlusLoad
              ? " bodyweight plus added load"
              : usesBaseWeight
                ? " Total"
                : ""}
        </p>
        {assistance || bodyweightPlusLoad || usesBaseWeight ? (
          <p className="text-zinc-500">
            {assistance ? "Assistance" : "Loaded"} {source.sourceLoadedKg.toFixed(1)} kg · Epley · not a
            tested max
          </p>
        ) : (
          <p className="text-zinc-500">Epley · not a tested max</p>
        )}
        <ChartEventNotes labels={chartEventLabelsAt(markers, source.xTickLabel)} />
      </div>
    );
  };

  if (points.length === 0) {
    return (
      <p className="text-sm text-zinc-600">
        {assistance
          ? "Log a bodyweight on or before the session to plot estimated 1RM from bodyweight minus assistance. Working sets of 12 reps or fewer count. Assistance above that bodyweight is left off."
          : bodyweightPlusLoad
            ? "Log a bodyweight on or before the session to plot estimated 1RM from bodyweight plus added load. Working sets of 12 reps or fewer count. A blank load counts as no added weight."
            : "No working sets of 12 reps or fewer with a logged load yet, so estimated 1RM cannot be plotted."}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm leading-snug text-zinc-800">{buildE1rmChangeSentence(points)}</p>
      {legendItems.length > 0 ? <ChartSeriesLegend items={legendItems} /> : null}

      <div
        className="exercise-session-e1rm-chart relative h-52 w-full sm:h-64"
        style={{ WebkitTapHighlightColor: "transparent" }}
        aria-hidden
      >
        <ChartResponsiveContainer initialDimension={{ width: 320, height: 208 }}>
          <LineChart
            accessibilityLayer={false}
            data={chartData}
            margin={{ top: markers.length > 0 ? 22 : 8, right: 8, left: 0, bottom: 4 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} />
            <XAxis
              dataKey="xTickLabel"
              tick={{ fill: CHART_TICK, fontSize: 11 }}
              interval="preserveStartEnd"
              minTickGap={isCompactView ? 36 : 48}
            />
            <YAxis
              domain={yDomain}
              allowDataOverflow
              tick={{ fill: CHART_TICK, fontSize: 11 }}
              tickFormatter={(v: number) => `${formatKgTick(v)} kg`}
              width={isCompactView ? 56 : 64}
            />
            <Tooltip content={renderTooltip} />
            {chartEventReferenceLines(markers)}
            <Line
              type="monotone"
              dataKey="e1rmValue"
              name="Estimated 1RM"
              stroke={CHART_PRIMARY}
              strokeWidth={2}
              dot={{ r: points.length <= 8 ? 3 : 2 }}
              activeDot={{ r: 4 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ChartResponsiveContainer>
      </div>
      <ChartTextAlternative
        model={withChartEventColumn(
          exerciseE1rmChartText(points),
          markers,
          new Map(points.map((point) => [point.sessionId, point.xTickLabel])),
        )}
      />
    </div>
  );
}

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
import { exerciseVolumeChartText, withChartEventColumn } from "@/app/components/chart-text-data";
import { formatDateOnlyForLocale } from "@/lib/date-format";
import { formatVolumeTick } from "@/app/components/exercise-session-volume-format";
import { CHART_GRID, CHART_TICK, CHART_VOLUME } from "@/lib/steel-blue";
import {
  chartEventLabelsAt,
  sessionChartMarkers,
  type ChartEvent,
} from "@/lib/chart-event-markers";
import {
  buildVolumeChangeSentence,
  type ExerciseSessionVolumeChartPoint,
} from "@/lib/exercise-session-volume-chart";

type ExerciseSessionVolumeChartProps = {
  points: ExerciseSessionVolumeChartPoint[];
  /** Assisted Dip and Assisted Pull-Up use bodyweight minus assistance in place of Total (kg). */
  assistance?: boolean;
  /** Dip uses bodyweight plus added load in place of Total (kg). */
  bodyweightPlusLoad?: boolean;
  /** Working sets in view use a base, so volume uses Total (kg). */
  usesBaseWeight?: boolean;
  events?: readonly ChartEvent[];
};

export function ExerciseSessionVolumeChart({
  points,
  assistance = false,
  bodyweightPlusLoad = false,
  usesBaseWeight = false,
  events = [],
}: ExerciseSessionVolumeChartProps) {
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
        volumeValue: p.volumeKg,
      })),
    [points],
  );

  const markers = useMemo(() => sessionChartMarkers(points, events), [events, points]);
  const legendItems = useMemo(() => chartEventLegendItems(markers), [markers]);

  const renderTooltip = ({
    active,
    payload,
  }: TooltipContentProps<ValueType, NameType>) => {
    if (!active || !payload?.length) {
      return null;
    }
    const source = payload[0]?.payload as ExerciseSessionVolumeChartPoint | undefined;
    if (!source) {
      return null;
    }
    const sessionDate = formatDateOnlyForLocale(source.performedOn);
    return (
      <div className="rounded-md border border-zinc-200 bg-white px-2 py-1.5 text-sm shadow-sm">
        <p className="font-medium text-zinc-800">Session · {sessionDate}</p>
        <p className="text-zinc-700">Session volume: {source.volumeKg.toFixed(1)} kg</p>
        <p className="text-zinc-500">
          Sum of reps ×{" "}
          {assistance
            ? "bodyweight minus assistance"
            : bodyweightPlusLoad
              ? "bodyweight plus added load"
              : usesBaseWeight
                ? "Total (kg)"
                : "Loaded (kg)"}{" "}
          on{" "}
          {source.workingSetsIncluded} working set
          {source.workingSetsIncluded === 1 ? "" : "s"} (warmups excluded).
        </p>
        <ChartEventNotes labels={chartEventLabelsAt(markers, source.xTickLabel)} />
      </div>
    );
  };

  if (points.length === 0) {
    return (
      <p className="text-sm text-zinc-600">
        {assistance
          ? "Log a bodyweight on or before the session to plot session volume from bodyweight minus assistance. Assistance above that bodyweight is left off."
          : bodyweightPlusLoad
            ? "Log a bodyweight on or before the session to plot session volume from bodyweight plus added load. A blank load counts as no added weight."
            : "No working sets with logged weight yet, so session volume cannot be calculated."}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm leading-snug text-zinc-800">{buildVolumeChangeSentence(points)}</p>
      {legendItems.length > 0 ? <ChartSeriesLegend items={legendItems} /> : null}

      <div
        className="exercise-session-volume-chart relative h-52 w-full sm:h-64"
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
              tick={{ fill: CHART_TICK, fontSize: 11 }}
              tickFormatter={(v: number) => `${formatVolumeTick(v)} kg`}
              width={isCompactView ? 52 : 64}
            />
            <Tooltip content={renderTooltip} />
            {chartEventReferenceLines(markers)}
            <Line
              type="monotone"
              dataKey="volumeValue"
              name="Session volume"
              stroke={CHART_VOLUME}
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
          exerciseVolumeChartText(points),
          markers,
          new Map(points.map((point) => [point.sessionId, point.xTickLabel])),
        )}
      />
    </div>
  );
}

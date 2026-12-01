"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bar,
  Cell,
  CartesianGrid,
  ComposedChart,
  Line,
  Tooltip,
  type TooltipContentProps,
  XAxis,
  YAxis,
} from "recharts";
import type {
  NameType,
  ValueType,
} from "recharts/types/component/DefaultTooltipContent";
import { ChartResponsiveContainer } from "@/app/components/chart-responsive-container";
import {
  ChartEventNotes,
  chartEventReferenceLines,
  chartEventLegendItems,
} from "@/app/components/chart-event-markers";
import {
  ChartSeriesLegend,
  ChartTextAlternative,
} from "@/app/components/chart-text-alternative";
import { insightsWeeklyChartText, withChartEventColumn } from "@/app/components/chart-text-data";
import { useDisplayLocale } from "@/app/components/use-display-locale";
import { formatCompactNumber } from "@/app/components/insights-weekly-volume-format";
import {
  chartEventLabelsAt,
  weekChartMarkers,
  type ChartEvent,
} from "@/lib/chart-event-markers";
import type { InsightsTrendMetric } from "@/app/insights/insights-weekly-chart-data";
import {
  CHART_GRID,
  CHART_PRIMARY,
  CHART_PRIMARY_EMPHASIS,
  CHART_PRIMARY_MUTED,
  CHART_PRIMARY_STROKE,
  CHART_TICK,
  CHART_VOLUME,
  CHART_VOLUME_EMPHASIS,
  CHART_VOLUME_MUTED,
  CHART_VOLUME_STROKE,
} from "@/lib/steel-blue";

type WeeklyVolumeChartPoint = {
  weekStart: string;
  volumeKg: number;
  workingSets: number;
  sessionCount: number;
  movingAverage: number | null;
};

type InsightsWeeklyVolumeChartProps = {
  data: WeeklyVolumeChartPoint[];
  metric: InsightsTrendMetric;
  events?: readonly ChartEvent[];
};

function formatWeekLabel(dateText: string): string {
  const date = new Date(`${dateText}T00:00:00`);
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
  }).format(date);
}

function toDate(value: string): Date {
  const [yearText, monthText, dayText] = value.split("-");
  return new Date(Number(yearText), Number(monthText) - 1, Number(dayText));
}

const SERIES_PRIMARY = {
  fill: CHART_PRIMARY,
  emphasis: CHART_PRIMARY_EMPHASIS,
  muted: CHART_PRIMARY_MUTED,
  stroke: CHART_PRIMARY_STROKE,
} as const;

const SERIES_VOLUME = {
  fill: CHART_VOLUME,
  emphasis: CHART_VOLUME_EMPHASIS,
  muted: CHART_VOLUME_MUTED,
  stroke: CHART_VOLUME_STROKE,
} as const;

const SERIES_SECONDARY_STROKE = "var(--color-teal-700)";

function metricConfig(metric: InsightsTrendMetric) {
  if (metric === "volume") {
    return {
      valueKey: "volumeKg" as const,
      barName: "Volume",
      movingAverageName: "4-week average",
      barSeries: SERIES_VOLUME,
      formatBar: (value: number) => `${value.toFixed(1)} kg`,
      formatAverage: (value: number) => `${value.toFixed(1)} kg`,
      formatTick: (value: number, compact: boolean) =>
        compact ? `${formatCompactNumber(value)} kg` : `${Math.round(value)} kg`,
    };
  }
  if (metric === "workingSets") {
    return {
      valueKey: "workingSets" as const,
      barName: "Working sets",
      movingAverageName: "4-week average",
      barSeries: SERIES_PRIMARY,
      formatBar: (value: number) => `${Math.round(value)}`,
      formatAverage: (value: number) => `${value.toFixed(1)}`,
      formatTick: (value: number) => `${Math.round(value)}`,
    };
  }
  return {
    valueKey: "sessionCount" as const,
    barName: "Sessions",
    movingAverageName: "4-week average",
    barSeries: SERIES_PRIMARY,
    formatBar: (value: number) => `${Math.round(value)}`,
    formatAverage: (value: number) => `${value.toFixed(1)}`,
    formatTick: (value: number) => `${Math.round(value)}`,
  };
}

export function InsightsWeeklyVolumeChart({
  data,
  metric,
  events = [],
}: InsightsWeeklyVolumeChartProps) {
  const config = metricConfig(metric);
  const locale = useDisplayLocale();
  const { valueKey, barName, movingAverageName, barSeries } = config;
  const [isCompactView, setIsCompactView] = useState(false);
  const [selectedWeekStart, setSelectedWeekStart] = useState<string | null>(null);
  const chartRef = useRef<HTMLDivElement | null>(null);
  const markers = useMemo(() => weekChartMarkers(data, events), [data, events]);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 768px)");
    const applyMatch = () => setIsCompactView(mediaQuery.matches);
    applyMatch();
    mediaQuery.addEventListener("change", applyMatch);
    return () => {
      mediaQuery.removeEventListener("change", applyMatch);
    };
  }, []);

  useEffect(() => {
    if (!isCompactView || !selectedWeekStart) {
      return;
    }
    function handlePointerDown(event: MouseEvent | TouchEvent) {
      const target = event.target as Node | null;
      if (!target) {
        return;
      }
      if (!chartRef.current?.contains(target)) {
        setSelectedWeekStart(null);
      }
    }
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
    };
  }, [isCompactView, selectedWeekStart]);

  const selectedWeek = useMemo(
    () => data.find((item) => item.weekStart === selectedWeekStart) ?? null,
    [data, selectedWeekStart],
  );
  const selectedWeekRangeLabel = useMemo(() => {
    if (!selectedWeek) {
      return "";
    }
    const start = toDate(selectedWeek.weekStart);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    const startText = new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
    }).format(start);
    const endText = new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
    }).format(end);
    return `${startText}-${endText}`;
  }, [selectedWeek]);

  const selectedBarValue = selectedWeek ? selectedWeek[valueKey] : 0;

  const renderTooltip = ({
    active,
    payload,
    label,
  }: TooltipContentProps<ValueType, NameType>) => {
    if (!active || !payload || payload.length === 0 || typeof label !== "string") {
      return null;
    }
    const source = payload[0]?.payload as WeeklyVolumeChartPoint | undefined;
    const sessionCount = source?.sessionCount ?? 0;
    return (
      <div className="rounded-md border border-zinc-200 bg-white px-2 py-1.5 text-sm shadow-sm">
        <p className="font-medium text-zinc-800">{`Week of ${formatWeekLabel(label)}`}</p>
        {payload.map((entry) => {
          const numericValue = Number(entry.value ?? 0);
          const formatted =
            entry.name === barName
              ? config.formatBar(numericValue)
              : entry.name === movingAverageName
                ? config.formatAverage(numericValue)
                : `${numericValue}`;
          return (
            <p key={`${entry.name}`} className="text-zinc-700">
              {entry.name}: {formatted}
            </p>
          );
        })}
        {metric === "sessions" ? null : (
          <p className="text-zinc-700">Sessions: {sessionCount}</p>
        )}
        <ChartEventNotes labels={source ? chartEventLabelsAt(markers, source.weekStart) : []} />
      </div>
    );
  };

  const barSwatchClassName =
    metric === "volume" ? "h-2.5 w-2.5 bg-emerald-600" : "h-2.5 w-2.5 bg-sky-600";

  return (
    <div className="space-y-2">
      <ChartSeriesLegend
        items={[
          { key: "bars", label: barName, swatchClassName: barSwatchClassName },
          { key: "average", label: movingAverageName, swatchClassName: "h-0.5 w-4 bg-teal-700" },
          ...chartEventLegendItems(markers),
        ]}
      />
      <div ref={chartRef} className="min-w-0 space-y-2">
      <div
        className="insights-weekly-chart relative h-56 w-full min-w-0 sm:h-72"
        style={{ WebkitTapHighlightColor: "transparent" }}
        aria-hidden
      >
      <ChartResponsiveContainer initialDimension={{ width: 320, height: 224 }}>
        <ComposedChart
          accessibilityLayer={false}
          data={data}
          margin={{ top: markers.length > 0 ? 22 : 10, right: 8, left: 0, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} />
          <XAxis
            dataKey="weekStart"
            tick={{ fill: CHART_TICK, fontSize: 11 }}
            tickFormatter={formatWeekLabel}
            minTickGap={isCompactView ? 36 : 48}
            interval="preserveStartEnd"
          />
          <YAxis
            allowDecimals={metric !== "sessions"}
            tick={{ fill: CHART_TICK, fontSize: 11 }}
            tickFormatter={(value: number) => config.formatTick(value, isCompactView)}
            width={isCompactView ? 56 : 72}
          />
          <Tooltip
            content={renderTooltip}
            cursor={isCompactView ? false : undefined}
            active={isCompactView ? false : undefined}
          />
          {chartEventReferenceLines(markers)}
          <Bar
            dataKey={valueKey}
            name={barName}
            fill={barSeries.fill}
            radius={[4, 4, 0, 0]}
          >
            {data.map((item) => {
              const isSelected = selectedWeekStart === item.weekStart;
              const hasSelection = selectedWeekStart !== null;
              return (
                <Cell
                  key={`bar-${item.weekStart}`}
                  fill={
                    isSelected
                      ? barSeries.emphasis
                      : hasSelection
                        ? barSeries.muted
                        : barSeries.fill
                  }
                  stroke={isSelected ? barSeries.stroke : undefined}
                  strokeWidth={isSelected ? 1.5 : 0}
                  onClick={() => {
                    setSelectedWeekStart((current) =>
                      current === item.weekStart ? null : item.weekStart,
                    );
                  }}
                />
              );
            })}
          </Bar>
          <Line
            type="monotone"
            dataKey="movingAverage"
            name={movingAverageName}
            stroke={SERIES_SECONDARY_STROKE}
            strokeWidth={2}
            dot={false}
            connectNulls={false}
          />
        </ComposedChart>
      </ChartResponsiveContainer>
      </div>
      {isCompactView && selectedWeek ? (
        <div className="rounded-md border border-zinc-200 bg-white px-2 py-1.5 text-sm">
          <p className="font-medium text-zinc-800">{`Week of ${formatWeekLabel(selectedWeek.weekStart)}`}</p>
          <p className="text-zinc-700">
            {barName}: {config.formatBar(selectedBarValue)}
          </p>
          {selectedWeek.movingAverage != null ? (
            <p className="text-zinc-700">
              {movingAverageName}: {config.formatAverage(selectedWeek.movingAverage)}
            </p>
          ) : null}
          {metric === "sessions" ? null : (
            <p className="text-zinc-700">Sessions: {selectedWeek.sessionCount}</p>
          )}
          <p className="text-zinc-500">{selectedWeekRangeLabel}</p>
          <ChartEventNotes labels={chartEventLabelsAt(markers, selectedWeek.weekStart)} />
        </div>
      ) : null}
      </div>
      <ChartTextAlternative
        model={withChartEventColumn(
          insightsWeeklyChartText(data, metric, locale),
          markers,
          new Map(data.map((point) => [point.weekStart, point.weekStart])),
        )}
      />
    </div>
  );
}

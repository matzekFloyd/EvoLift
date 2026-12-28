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
import { ChartTextAlternative } from "@/app/components/chart-text-alternative";
import { cardioSessionChartText } from "@/app/components/chart-text-data";
import { formatDateOnlyForLocale } from "@/lib/date-format";
import { CHART_GRID, CHART_PRIMARY, CHART_TICK } from "@/lib/steel-blue";
import {
  CARDIO_CHART_METRIC_LABEL,
  buildCardioChartChangeSentence,
  cardioChartEmptyMessage,
  cardioChartMetricValue,
  cardioChartPointsForMetric,
  cardioChartTooltipLines,
  formatCardioChartNumber,
  type CardioChartMetric,
  type CardioSessionChartPoint,
} from "@/lib/cardio-session-chart";
import { zoomedWeightAxisDomain } from "@/lib/exercise-session-weight-chart";

type CardioSessionChartProps = {
  points: CardioSessionChartPoint[];
  metric: CardioChartMetric;
};

export function CardioSessionChart({ points, metric }: CardioSessionChartProps) {
  const [isCompactView, setIsCompactView] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 768px)");
    const apply = () => setIsCompactView(mediaQuery.matches);
    apply();
    mediaQuery.addEventListener("change", apply);
    return () => mediaQuery.removeEventListener("change", apply);
  }, []);

  const plotted = useMemo(() => cardioChartPointsForMetric(points, metric), [metric, points]);
  const chartData = useMemo(
    () =>
      plotted.map((point) => ({
        ...point,
        metricValue: cardioChartMetricValue(point, metric),
      })),
    [metric, plotted],
  );
  const yDomain = useMemo(
    () =>
      zoomedWeightAxisDomain(
        chartData
          .map((point) => point.metricValue)
          .filter((value): value is number => value != null),
      ),
    [chartData],
  );
  const seriesName = CARDIO_CHART_METRIC_LABEL[metric];

  const renderTooltip = ({
    active,
    payload,
  }: TooltipContentProps<ValueType, NameType>) => {
    if (!active || !payload?.length) {
      return null;
    }
    const source = payload[0]?.payload as CardioSessionChartPoint | undefined;
    if (!source) {
      return null;
    }
    return (
      <div className="rounded-md border border-zinc-200 bg-white px-2 py-1.5 text-sm shadow-sm">
        <p className="font-medium text-zinc-800">
          Session · {formatDateOnlyForLocale(source.performedOn)}
        </p>
        {cardioChartTooltipLines(source).map((line) => (
          <p key={line} className="text-zinc-700">
            {line}
          </p>
        ))}
      </div>
    );
  };

  if (plotted.length === 0) {
    return <p className="text-sm text-zinc-600">{cardioChartEmptyMessage(metric)}</p>;
  }

  return (
    <div className="space-y-3">
      <p className="text-sm leading-snug text-zinc-800">
        {buildCardioChartChangeSentence(points, metric)}
      </p>
      <div
        className="cardio-session-chart relative h-44 w-full sm:h-56"
        style={{ WebkitTapHighlightColor: "transparent" }}
        aria-hidden
      >
        <ChartResponsiveContainer initialDimension={{ width: 320, height: 176 }}>
          <LineChart
            accessibilityLayer={false}
            data={chartData}
            margin={{ top: 8, right: 8, left: 0, bottom: 4 }}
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
              tickFormatter={(value: number) => formatCardioChartNumber(value)}
              width={isCompactView ? 44 : 52}
            />
            <Tooltip content={renderTooltip} />
            <Line
              type="monotone"
              dataKey="metricValue"
              name={seriesName}
              stroke={CHART_PRIMARY}
              strokeWidth={2}
              dot={{ r: plotted.length <= 8 ? 3 : 2 }}
              activeDot={{ r: 4 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ChartResponsiveContainer>
      </div>
      <ChartTextAlternative model={cardioSessionChartText(plotted, metric)} />
    </div>
  );
}

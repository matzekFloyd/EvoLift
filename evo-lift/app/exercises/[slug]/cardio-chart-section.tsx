"use client";

import { useMemo, useState } from "react";
import { CardioSessionChart } from "@/app/components/chart-dynamic";
import { InfoPopover } from "@/app/components/info-popover";
import { panelInsetClass } from "@/app/components/panel-inset";
import { SectionHeading } from "@/app/components/section-heading";
import { SegmentedTabs } from "@/app/components/segmented-tabs";
import {
  CARDIO_CHART_METRIC_TAB,
  CARDIO_DURATION_BUCKET_LABEL,
  availableCardioChartMetrics,
  availableCardioDurationBuckets,
  cardioChartPointsForDurationBucket,
  cardioDurationBucketFilterVisible,
  resolveCardioDurationBucket,
  type CardioChartMetric,
  type CardioDurationBucket,
  type CardioSessionChartPoint,
} from "@/lib/cardio-session-chart";

export function CardioChartSection({ points }: { points: CardioSessionChartPoint[] }) {
  const [durationBucket, setDurationBucket] = useState<CardioDurationBucket>("all");
  const selectedDurationBucket = resolveCardioDurationBucket(durationBucket, points);
  if (durationBucket !== selectedDurationBucket) {
    setDurationBucket(selectedDurationBucket);
  }

  const showDurationFilter = cardioDurationBucketFilterVisible(points);
  const durationBuckets = useMemo(() => availableCardioDurationBuckets(points), [points]);
  const filteredPoints = useMemo(
    () => cardioChartPointsForDurationBucket(points, selectedDurationBucket),
    [points, selectedDurationBucket],
  );
  const metrics = useMemo(() => availableCardioChartMetrics(filteredPoints), [filteredPoints]);
  const [metric, setMetric] = useState<CardioChartMetric>("duration");
  const selectedMetric = metrics.includes(metric) ? metric : "duration";

  return (
    <section className={panelInsetClass("p-4 sm:p-5")} aria-labelledby="cardio-chart-heading">
      <div className="flex items-center gap-2">
        <SectionHeading id="cardio-chart-heading" className="min-w-0 flex-1">
          Cardio by session
        </SectionHeading>
        <InfoPopover label="How this chart works">
          <div className="space-y-2">
            <p>
              Each point is one workout session. Duration is always plotted. Distance, average
              heart rate, and RPE appear when at least one session in view logged that value.
            </p>
            <p>
              When sessions in view have different lengths, Duration compares sessions of similar
              length. The history list still shows every session in the date range.
            </p>
            <p>
              Tap or hover a point for the session values. When distance is logged, the tooltip
              also shows speed and pace.
            </p>
          </div>
        </InfoPopover>
      </div>
      {showDurationFilter ? (
        <div className="mt-3">
          <p className="mb-1 text-xs font-medium text-zinc-600">Duration</p>
          <SegmentedTabs<CardioDurationBucket>
            value={selectedDurationBucket}
            onChange={setDurationBucket}
            className="w-full"
            tabListAriaLabel="Cardio session duration"
            buttonLayout="equal-row"
            buttonMinWidthClassName="min-w-0"
            equalRowWrap={durationBuckets.length > 3}
            options={durationBuckets.map((value) => ({
              value,
              label: CARDIO_DURATION_BUCKET_LABEL[value],
            }))}
          />
        </div>
      ) : null}
      {metrics.length > 1 ? (
        <div className="mt-3">
          <SegmentedTabs<CardioChartMetric>
            value={selectedMetric}
            onChange={setMetric}
            className="w-full"
            tabListAriaLabel="Cardio chart metric"
            buttonLayout="equal-row"
            buttonMinWidthClassName="min-w-0"
            equalRowWrap={metrics.length > 2}
            options={metrics.map((value) => ({
              value,
              label: CARDIO_CHART_METRIC_TAB[value],
            }))}
          />
        </div>
      ) : null}
      <div
        role={metrics.length > 1 ? "tabpanel" : undefined}
        aria-label={metrics.length > 1 ? CARDIO_CHART_METRIC_TAB[selectedMetric] : undefined}
        className="mt-3"
      >
        <CardioSessionChart points={filteredPoints} metric={selectedMetric} />
      </div>
    </section>
  );
}

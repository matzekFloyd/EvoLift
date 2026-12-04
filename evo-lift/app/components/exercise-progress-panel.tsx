"use client";

import { useState } from "react";
import { type ExerciseProgressReport, type ProgressRead } from "@/lib/exercise-progress-insights";
import {
  exerciseProgressActiveRead,
  exerciseProgressPaceBuckets,
  exerciseProgressPaceLine,
} from "@/app/components/exercise-progress-pace";
import { InfoPopover } from "@/app/components/info-popover";
import { InsightRowList, progressInsightRow } from "@/app/components/insight-row-list";
import { PanelInset } from "@/app/components/panel-inset";
import { SegmentedTabs } from "@/app/components/segmented-tabs";

type ExerciseProgressPanelProps = {
  report: ExerciseProgressReport;
};

export function ExerciseProgressPanel({ report }: ExerciseProgressPanelProps) {
  const paceBuckets = exerciseProgressPaceBuckets(report.rows);
  const [selectedRead, setSelectedRead] = useState<ProgressRead | null>(null);
  const activeRead = exerciseProgressActiveRead(paceBuckets, selectedRead);
  const visibleRows =
    activeRead == null ? report.rows : report.rows.filter((row) => row.read === activeRead);
  const activeBucket = paceBuckets.find((bucket) => bucket.read === activeRead) ?? null;

  const paceInfo = (
    <InfoPopover label="How the pace works" panelAlign="right">
      <p>Estimated 1RM uses working sets up to 12 reps, including base weight.</p>
      <p className="mt-2">
        A pace needs at least 3 sessions over 2 weeks. A steady rate is a coaching pace after the first
        months of training: about 1.5 kg per month on Barbell Back Squat and Barbell Deadlift, about 1 kg
        on Barbell Bench Press and Barbell Bent Over Row, and about 0.5 kg on Barbell Overhead Press.
        Published coaching summaries often put squat and deadlift in a 1–2.5 kg per month band, with bench
        and press slower. This is a pace, not a ranking against other people. Early training is often
        faster, so a steep rise can read as ahead.
      </p>
    </InfoPopover>
  );

  return (
    <PanelInset className="p-4">
      <div className="flex items-start justify-between gap-2">
        {activeBucket ? (
          <p className="min-w-0 flex-1 text-sm leading-5 text-zinc-800">
            {exerciseProgressPaceLine(activeBucket)}
          </p>
        ) : (
          <span className="min-w-0 flex-1" />
        )}
        <span className="-mt-2.5">{paceInfo}</span>
      </div>
      {paceBuckets.length > 1 && activeRead != null ? (
        <SegmentedTabs
          className="mt-3"
          value={activeRead}
          onChange={setSelectedRead}
          options={paceBuckets.map((bucket) => ({ value: bucket.read, label: bucket.label }))}
          buttonLayout="equal-row"
          equalRowWrap={paceBuckets.length > 3}
          buttonMinWidthClassName="min-w-0"
          tabListAriaLabel="Exercise progress groups"
        />
      ) : null}
      <InsightRowList
        rows={visibleRows.map((row) => progressInsightRow(row))}
        hideBadge={paceBuckets.length > 1}
      />
    </PanelInset>
  );
}

"use client";

import { useState } from "react";
import { type ExerciseProgressReport, type ProgressRead } from "@/lib/exercise-progress-insights";
import { CollapsibleSection } from "@/app/components/collapsible-section";
import {
  exerciseProgressActiveRead,
  exerciseProgressPaceBuckets,
  exerciseProgressPaceLine,
} from "@/app/components/exercise-progress-pace";
import { InfoPopover } from "@/app/components/info-popover";
import { InsightRowList, progressInsightRow } from "@/app/components/insight-row-list";
import { SegmentedTabs } from "@/app/components/segmented-tabs";

type ExerciseProgressPanelProps = {
  report: ExerciseProgressReport;
  defaultOpen?: boolean;
};

export function ExerciseProgressPanel({
  report,
  defaultOpen = false,
}: ExerciseProgressPanelProps) {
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
    <CollapsibleSection
      title="Exercise progress"
      defaultOpen={defaultOpen}
      titleEnd={paceInfo}
      unfoldBelowMd
    >
      {activeBucket ? (
        <p className="text-sm text-zinc-800">{exerciseProgressPaceLine(activeBucket)}</p>
      ) : null}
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
    </CollapsibleSection>
  );
}

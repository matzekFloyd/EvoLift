import { type ExerciseProgressReport } from "@/lib/exercise-progress-insights";
import { OverallLevelDetail } from "@/app/components/overall-level-detail";
import { isPublicStandardLift, exrxTableUrl } from "@/lib/strength-standards";
import { exerciseDetailRankRow, exerciseLeadDetail } from "@/app/components/insight-rows";
import {
  comparisonInsightRow,
  InsightRowList,
  overallLevelInsightRow,
  progressInsightRow,
  TextWithExRxTableLink,
} from "@/app/components/insight-row-list";
import { InfoPopover } from "@/app/components/info-popover";
import { PanelInset, panelInsetClass } from "@/app/components/panel-inset";
import { SectionHeading } from "@/app/components/section-heading";

type LiftComparisonPanelProps = {
  report: ExerciseProgressReport;
};

export function LiftComparisonPanel({ report }: LiftComparisonPanelProps) {
  const notes = [...report.publicNotes, ...report.balanceNotes];
  const comparisonInfo = (
    <InfoPopover label="How these comparisons work" panelAlign="right">
      <div className="space-y-2">
        <p>
          Balance notes use coaching ratios for barbell compounds. A note appears only when a ratio sits
          clearly outside the usual band. Machine and dumbbell loads are not compared that way.
        </p>
        <p>
          The general-public level uses{" "}
          <a
            href="https://exrx.net/Testing/WeightLifting/SquatStandardsKg"
            className="underline underline-offset-2 hover:text-sky-800"
            target="_blank"
            rel="noreferrer"
          >
            ExRx.net
          </a>{" "}
          tables for ages 18–39, for Barbell Back Squat, Bench Press, Deadlift, and Overhead Press, when
          sex, date of birth, and bodyweight are saved. Levels use an Epley estimate, not a tested max.
        </p>
        <p>
          Overall level is the average of those four lifts. A lift counts with an estimated 1RM in the last
          8 weeks. With fewer than 3 of 4, the level stays provisional.
        </p>
      </div>
    </InfoPopover>
  );

  return (
    <PanelInset
      as="section"
      id="overall-level"
      aria-labelledby="overall-level-heading"
      className="scroll-mt-4 p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <SectionHeading id="overall-level-heading">Lift comparison</SectionHeading>
        {comparisonInfo}
      </div>
      <p className="mt-3 text-sm text-zinc-800">
        {notes.length > 0
          ? "How your compounds sit next to each other, and next to published standards."
          : "Log a compound on at least 3 sessions to compare it with your other lifts."}
      </p>
      {report.standardsCaption ? (
        <p className="mt-1 text-xs text-zinc-500">{report.standardsCaption}</p>
      ) : null}
      <InsightRowList
        rows={[
          ...(report.overallLevel ? [overallLevelInsightRow(report.overallLevel)] : []),
          ...notes.map((note) => comparisonInsightRow(note)),
        ]}
      />
      {report.overallLevel ? <OverallLevelDetail level={report.overallLevel} /> : null}
      {report.comparisonHint ? (
        <p className="mt-3 text-xs text-zinc-600">{report.comparisonHint}</p>
      ) : null}
    </PanelInset>
  );
}

type ExerciseInsightPanelProps = {
  report: ExerciseProgressReport;
  slug: string;
};

export function ExerciseInsightPanel({ report, slug }: ExerciseInsightPanelProps) {
  const row = report.rows.find((item) => item.slug === slug) ?? null;
  const notes = [...report.publicNotes, ...report.balanceNotes].filter((note) => note.slugs.includes(slug));
  const hint = isPublicStandardLift(slug) ? report.comparisonHint : null;
  const publicNote = notes.find((note) => note.kind === "public") ?? null;
  const rows = [
    ...(row
      ? [
          {
            ...progressInsightRow(row, { link: false, omitTitle: true }),
            detail: exerciseLeadDetail(row.detail, publicNote != null),
          },
        ]
      : []),
    ...notes.map((note) => {
      if (note.kind !== "public") {
        return comparisonInsightRow(note);
      }
      return exerciseDetailRankRow(note);
    }),
  ];
  return (
    <section
      className={panelInsetClass("p-4")}
      aria-labelledby="exercise-insight-heading"
    >
      <SectionHeading id="exercise-insight-heading">Insight</SectionHeading>
      {rows.length > 0 ? (
        <InsightRowList rows={rows} />
      ) : (
        <p className="mt-3 text-sm text-zinc-700">
          Log working sets up to 12 reps to estimate a 1RM for this exercise.
        </p>
      )}
      {hint ? (
        <p className="mt-3 text-xs text-zinc-600">
          <TextWithExRxTableLink text={hint} href={exrxTableUrl(slug)} />
        </p>
      ) : null}
    </section>
  );
}

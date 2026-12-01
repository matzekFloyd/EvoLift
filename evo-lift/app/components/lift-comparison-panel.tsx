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
import { CollapsibleSection } from "@/app/components/collapsible-section";
import { SectionHeading } from "@/app/components/section-heading";
import { panelInsetClass } from "@/app/components/panel-inset";

type LiftComparisonPanelProps = {
  report: ExerciseProgressReport;
  defaultOpen?: boolean;
};

export function LiftComparisonPanel({
  report,
  defaultOpen = false,
}: LiftComparisonPanelProps) {
  const notes = [...report.publicNotes, ...report.balanceNotes];
  return (
    <CollapsibleSection
      title="Lift comparison"
      defaultOpen={defaultOpen}
      titleId="overall-level-heading"
      sectionId="overall-level"
    >
      <p className="text-sm text-zinc-800">
        {notes.length > 0
          ? "How your compounds sit next to each other, and next to published standards."
          : "Log a compound on at least 3 sessions to compare it with your other lifts."}
      </p>
      {report.standardsCaption ? (
        <p className="mt-1 text-xs text-zinc-500">{report.standardsCaption}</p>
      ) : null}
      <details className="mt-2 text-xs text-zinc-600">
        <summary className="cursor-pointer font-medium text-zinc-700">How these comparisons work</summary>
        <div className="mt-2 space-y-2 leading-relaxed">
          <p>
            Lift-to-lift balance uses coaching ratios for barbell compounds, with a little room either
            side. Barbell Deadlift is often about 110–125% of Barbell Back Squat, so Barbell Back Squat is
            about 80–90% of Barbell Deadlift. Barbell Bench Press is often about 65–85% of Barbell Back
            Squat. Barbell Overhead Press is often about 60–75% of Barbell Bench Press. Barbell Bent Over
            Row is often about 80–100% of Barbell Bench Press. Barbell Romanian Deadlift is often about
            70–85% of Barbell Deadlift. Barbell Close-Grip Bench Press is often about 90–95% of Barbell Bench
            Press. Barbell Hip Thrust is often about 130–170% of Barbell Back Squat. Limb length and
            technique move these numbers, so a note appears only when a ratio sits clearly outside the
            band. These are coaching rules of thumb, not a lab study.
          </p>
          <p>
            Machine, dumbbell, and leg-press loads are not turned into a ratio against a barbell, because
            the kilogram is not the same kind of number. Those exercises still count when a whole pattern
            is missing: a press with no pull, or a squat with no hinge, and the reverse.
          </p>
          <p>
            The general-public level uses the{" "}
            <a
              href="https://exrx.net/Testing/WeightLifting/SquatStandardsKg"
              className="underline underline-offset-2 hover:text-sky-800"
              target="_blank"
              rel="noreferrer"
            >
              ExRx.net
            </a>{" "}
            tables for ages 18–39, separate for women and men, at your bodyweight. It applies only to
            Barbell Back Squat, Barbell Bench Press, Barbell Deadlift, and Barbell Overhead Press, and only
            when sex, date of birth, and bodyweight are saved. ExRx describes those standards for a squat
            below parallel, a bench with a pause and lockout, a locked-out deadlift, and a strict press. The
            number here is an Epley
            estimate from sets of 12 reps or fewer, not a tested max, so the level can be off by a step.
            The tables are published training standards, not a census. Under 18, no level is shown. From age
            40, ExRx publishes lower tables that this screen does not use, so the label can look harder than
            an age-matched table.
          </p>
          <p>
            The overall level is the highest of those labels the average of Barbell Back Squat, Barbell
            Bench Press, Barbell Deadlift, and Barbell Overhead Press has reached. Each of those lifts counts the same,
            including how far its estimated 1RM sits from its current standard toward the next. A lift on a standard
            starts at that level. Elite stays at Elite.
            A lift counts when it has an estimated 1RM in the last 8 weeks before the end of the range.
            That estimate is the best inside those 8 weeks. An older best outside the window is left out.
            With fewer than 3 of the 4 in that window, the overall level stays provisional. Machine and
            isolation exercises are left out. The level on each lift is its best in this range.
          </p>
        </div>
      </details>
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
    </CollapsibleSection>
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

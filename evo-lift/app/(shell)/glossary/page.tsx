import type { Metadata } from "next";
import type { ReactNode } from "react";
import { proseLinkClassName } from "@/app/components/inline-link-class";
import { LinkedText } from "@/app/components/linked-text";
import { uniqueReadingAnchorIds } from "@/app/components/reading-anchor";
import {
  ReadingAnchorHeading,
  ReadingPage,
  readingBodyClassName,
  readingHeadingClassName,
} from "@/app/components/reading-page";
import { glossaryMetadata } from "@/lib/public-page-metadata";

export const metadata: Metadata = glossaryMetadata;

const terms: Array<{ term: string; definition: ReactNode }> = [
  {
    term: "1RM",
    definition:
      "A one-rep max: the heaviest weight for a single rep. EvoLift estimates it from working sets of 12 reps or fewer, using Total (kg), which includes base weight. On Assisted Dip and Assisted Pull-Up, the estimate uses bodyweight minus assistance when a bodyweight is logged on or before the session. On Dip, the estimate uses bodyweight plus added load when a bodyweight is logged on or before the session. A blank load counts as no added weight. Without that bodyweight, the session is not plotted, and Insights progress follows assistance without showing an estimated 1RM. The estimate uses the Epley formula. It is not a tested max.",
  },
  {
    term: "Assistance (kg)",
    definition:
      "On Assisted Dip and Assisted Pull-Up, the counterweight help you used. Enter it as a positive number (for example 7). Blank or 0 means unassisted bodyweight. It is not Loaded (kg). When a bodyweight is logged on or before the session, estimated 1RM, session volume, and Insights progress use bodyweight minus assistance. Without that bodyweight, or when assistance is greater than it, those charts are not plotted for the session. Insights then follows assistance: less help, or more reps at the same assistance, counts as progress.",
  },
  {
    term: "Authenticator app",
    definition:
      "An optional second check at login. When it is on, EvoLift asks for a 6-digit code from an authenticator app after your password. You turn it on or off under Settings. It is not required.",
  },
  {
    term: "Base weight",
    definition:
      "Optional weight for an exercise on a session, such as the bar. You set it once for that exercise. Total (kg) adds it to Loaded (kg). It is not bodyweight. Assisted Dip and Assisted Pull-Up do not use base weight.",
  },
  {
    term: "Bodyweight log",
    definition:
      "Dated bodyweight entries. The latest entry is the current bodyweight. An open bodyweight goal, Lift comparison, Dip charts, and Assisted Dip and Assisted Pull-Up charts use the latest entry on or before the workout session date.",
  },
  {
    term: "Cardio",
    definition:
      "A time-based exercise, such as Treadmill, Stepper, Cross Trainer, Stationary Bike, or Rower. Log a duration, and optionally distance, RPE, average heart rate, and a note. It does not use Loaded (kg) or reps. You can place it before or after strength exercises.",
  },
  {
    term: "Compound",
    definition:
      "A barbell exercise that moves more than one joint. Lift comparison places your compounds next to each other, and next to published standards. The coaching ratios cover Barbell Back Squat, Barbell Deadlift, Barbell Bench Press, Barbell Overhead Press, Barbell Bent Over Row, Barbell Romanian Deadlift, Barbell Close-Grip Bench Press, and Barbell Hip Thrust. Machine, dumbbell, and leg-press loads stay out of those ratios.",
  },
  {
    term: "Day",
    definition:
      "A named step in a plan, such as Day A or Push. It has its own exercises and targets. Days repeat in order.",
  },
  {
    term: "Day and night",
    definition:
      "A color scheme on this device. The app is light from 7:00 to 19:00 in your time zone, and dark the rest of the time.",
  },
  {
    term: "Double progression",
    definition:
      "An optional target suggestion for the next session. The account setting is the default, and Exercise defaults can turn it on or off for one exercise. It stays off until one of those is on. When the plan has a rep range, a hit adds 1 rep toward the upper reps at the same weight. After every working set reaches the upper reps, the next suggestion adds weight and goes back to the lower reps. When the plan has no range, a hit adds 2 reps at the same weight, then adds weight and goes back to the lower reps. Exercise defaults can set how many kilograms that step uses. Without that, the step stays a share of the load. When every working set stays at or above the lower reps, the next suggestion holds the weight and the target reps. One session under the lower reps also holds the weight. Two sessions in a row under the lower reps at the same weight drop the weight and use the lower reps, unless the latest session added reps. On Assisted Dip and Assisted Pull-Up, that weight step removes assistance after the higher target, and adds assistance after two sessions in a row under the lower reps.",
  },
  {
    term: "Evolution",
    definition:
      "Your overall level over time. Each mark is a day the level changed, with the figure for the level you reached. Provisional has no figure. Profile shows every session. Insights shows the selected date range.",
  },
  {
    term: "Exercise",
    definition: "A movement inside a workout session, such as Barbell Back Squat.",
  },
  {
    term: "ExRx",
    definition: (
      <>
        Published strength standards from{" "}
        <a
          href="https://exrx.net"
          className={proseLinkClassName}
          target="_blank"
          rel="noopener noreferrer"
        >
          ExRx.net
        </a>
        . Lift comparison uses the ages 18–39 tables, separate for women and men, at your bodyweight.
        They apply to Barbell Back Squat, Barbell Bench Press, Barbell Deadlift, and Barbell Overhead
        Press when sex, date of birth, and bodyweight are saved.
      </>
    ),
  },
  {
    term: "Goal",
    definition:
      "A strength target for one exercise. Progress uses working sets you have already logged. You can aim for a Total (kg) or a multiple of your bodyweight, with a minimum number of reps. New accounts start with bodyweight goals on Barbell Back Squat, Barbell Bench Press, Barbell Deadlift, and Barbell Overhead Press. You can edit or delete them. Progress on a bodyweight goal needs a bodyweight entry on Settings.",
  },
  {
    term: "Hidden exercise",
    definition:
      "An exercise you hide on Settings. It stays out of pickers for new workout entries, Insights lists, and Exercises. Past sessions and exercise defaults stay.",
  },
  {
    term: "In progress",
    definition:
      "A workout session you have not finished. Home shows Continue for it, including before the first set. Logging a set starts it. You can have 3 sessions with logged sets open at a time.",
  },
  {
    term: "Insights",
    definition:
      "Charts and notes for a date range: training volume, working sets, and Lift comparison.",
  },
  {
    term: "Lift",
    definition:
      "On Insights, Lift comparison places an exercise next to your other exercises and next to published standards. In that view, lift means that exercise.",
  },
  {
    term: "Loaded (kg)",
    definition:
      "The external weight on a set, such as plates or a dumbbell. Base weight stays separate. On Dip, blank or 0 is no added weight. Charts add a logged bodyweight to that number when one is on or before the session. On Assisted Dip and Assisted Pull-Up, use Assistance (kg) instead.",
  },
  {
    term: "Muscle area",
    definition:
      "The part of the body an exercise trains. Each exercise has a primary muscle area and sometimes a secondary one.",
  },
  {
    term: "Notes",
    definition:
      "Text saved on one exercise in a workout session, such as a machine setting or a form cue. Session notes stay on the whole session. While you log an exercise, Last note shows the note from the previous session of that exercise. A previous session with no note stays hidden.",
  },
  {
    term: "Overall level",
    definition:
      "One ExRx level for Barbell Back Squat, Barbell Bench Press, Barbell Deadlift, and Barbell Overhead Press. It is the highest of those levels the average has reached, when at least 3 of the 4 have an estimated 1RM in the last 8 weeks. That estimate is the best inside those 8 weeks. An older best outside the window is left out. Otherwise the overall level stays provisional. Machines and isolation exercises are left out. Each lift counts how far its estimated 1RM sits from its current standard toward the next. A lift on a standard starts at that level. Elite stays at Elite. The percent toward the next level is how far that average sits from the current level to the next. An exact level starts at 0%. Home, Profile, and Insights state that percent. Profile and Insights name the lifts still short of the next level. Home also notes when a finished session reaches a higher level, and marks how much the last session with a main lift added toward the next level. Profile and Insights show Evolution for that level.",
  },
  {
    term: "Plan",
    definition:
      "An ordered cycle of up to 7 days. One plan can be active. Starting a day copies its exercises and targets into a new workout session. Only one of those sessions can stay unfinished. Finish it before starting another day. Later edits do not change sessions you already started.",
  },
  {
    term: "Plan switch",
    definition:
      "A dashed line on a progress chart for the day you activated a plan. The label is that plan's name.",
  },
  {
    term: "Profile",
    definition:
      "Your achievements across every session: overall level, best weight and estimated 1RM for each exercise, and the latest reached goals. Best weight is the highest Loaded (kg). Estimated 1RM uses working sets of 12 reps or fewer. Each mark shows the date it was first hit. Warmups do not count. On Assisted Dip and Assisted Pull-Up, best weight is the lowest Assistance (kg). Estimated 1RM for those exercises, and for Dip, needs a bodyweight entry on or before the session.",
  },
  {
    term: "Reps",
    definition:
      "How many times you complete the movement in a set. Written as a number plus reps, for example 5 reps.",
  },
  {
    term: "RPE",
    definition:
      "How hard a cardio block felt, from 1 to 10. 1 is easy and 10 is as hard as you can go. Optional.",
  },
  {
    term: "Report",
    definition:
      "A written recap of logged training, either the last 4 weeks or all saved sessions. Creating one sends exercise names, dates, set counts, loaded weight, reps, and notes to the model provider.",
  },
  {
    term: "Sample week",
    definition:
      "A typical spacing of a plan across seven days. Cells marked Day are training days. Cells marked Rest are days off. The plan still runs in day order. A cycle longer than seven days has no sample week.",
  },
  {
    term: "Set",
    definition: "One logged line for an exercise: the weight and the reps.",
  },
  {
    term: "Skipped",
    definition:
      "A mark on an exercise in a session when you did not do it, such as when you ran out of time. Finish session sets Skipped on every strength exercise that has no sets, and on cardio with no duration. Targets, sets, and history stay on screen under a cover until you clear the mark. On Past workouts, the same colour also means a finished session logged fewer working sets than Target sets. That badge reads the count, such as 2 of 3 sets.",
  },
  {
    term: "Suggested target",
    definition:
      "A Loaded (kg) or Assistance (kg) offered for the matching target field, from recent working sets for that exercise. A hit raises Loaded (kg). On Assisted Dip and Assisted Pull-Up, a hit lowers assistance. The field changes only when you apply it.",
  },
  {
    term: "Target assistance (kg)",
    definition:
      "On Assisted Dip and Assisted Pull-Up, the assistance you plan for working sets. Enter it as a positive number. Blank or 0 means unassisted bodyweight. Warmup sets do not use this target.",
  },
  {
    term: "Target duration",
    definition:
      "How long you plan a cardio exercise, in minutes. Leave it blank if you do not want a target. It does not use Loaded (kg) or reps.",
  },
  {
    term: "Target reps",
    definition:
      "How many reps you plan on each working set, written as 8 reps. In a plan this is the lower bound of the range. Warmup sets do not count.",
  },
  {
    term: "Target sets",
    definition:
      "How many working sets you plan. Warmup sets do not count toward this number.",
  },
  {
    term: "Target weight (kg)",
    definition:
      "The weight you plan for working sets. Warmup sets do not use this target. On Assisted Dip and Assisted Pull-Up, the field is Target assistance (kg).",
  },
  {
    term: "Template",
    definition:
      "A saved list of exercises, with optional targets. Use it to start a workout session or prefill a planned session.",
  },
  {
    term: "Total (kg)",
    definition: "Loaded (kg) plus the base weight for that exercise on the session.",
  },
  {
    term: "Upcoming session",
    definition:
      "A workout session dated after today. On Home it is the date on its plan day, and it does not block the next day. A session that is not part of the active plan is listed under the plan. You cannot log sets until that day. Move to today on the session to log it now.",
  },
  {
    term: "Upper reps",
    definition:
      "The top of a plan rep range, such as 12 in 10–12. Double progression moves from the target reps up to this number, then adds weight. Equal to the target reps when the plan uses a fixed target.",
  },
  {
    term: "Warmup",
    definition:
      "A set you log before the working sets. Warmup sets are extra. They do not count toward target sets, target reps, volume, or goals. The log labels it Warmup.",
  },
  {
    term: "Warmup ladder",
    definition:
      "Suggested warmup sets that step up in Loaded (kg) toward the target weight. A heavier target gets more steps, and a maximum keeps the heaviest of them.",
  },
  {
    term: "Working set",
    definition:
      "A set that counts toward targets, volume, and goals. The log labels it Working.",
  },
  {
    term: "Workout session",
    definition:
      "A record of one workout: the date, the exercises, and the sets you log. Logging the first set starts it (In progress). Finish session when you are done so it leaves Continue on Home and stays read-only. Reopen session to edit it again.",
  },
];

const termAnchorIds = uniqueReadingAnchorIds(terms.map((entry) => entry.term));

export default function GlossaryPage() {
  return (
    <ReadingPage title="Glossary" lede="Short definitions for the words EvoLift uses.">
      <dl className="flex flex-col gap-8">
        {terms.map((entry, index) => (
          <div key={entry.term} className="flex flex-col gap-2">
            <ReadingAnchorHeading
              as="dt"
              id={termAnchorIds[index]}
              label={entry.term}
              className={readingHeadingClassName}
            />
            <dd className={readingBodyClassName}>
              {typeof entry.definition === "string" ? <LinkedText text={entry.definition} /> : entry.definition}
            </dd>
          </div>
        ))}
      </dl>
    </ReadingPage>
  );
}

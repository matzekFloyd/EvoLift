"use client";

import { lazy, Suspense } from "react";
import { ActionButton } from "@/app/components/action-button";
import { AppDialog } from "@/app/components/app-dialog";
import { SectionHeading } from "@/app/components/section-heading";
import { isCardioExerciseSlug } from "@/lib/cardio-exercise";
import type { SessionExerciseHistoryDialogProps } from "./session-exercise-history-dialog";

const SessionExerciseHistoryDialogInner = lazy(() =>
  import("./session-exercise-history-dialog").then((mod) => ({
    default: mod.SessionExerciseHistoryDialog,
  })),
);

function SessionExerciseHistoryDialogPlaceholder({
  exerciseLabel,
  exerciseSlug,
  onClose,
}: Pick<SessionExerciseHistoryDialogProps, "exerciseLabel" | "exerciseSlug" | "onClose">) {
  const cardio = isCardioExerciseSlug(exerciseSlug);
  return (
    <AppDialog
      titleId="session-exercise-history-title"
      panelClassName="flex max-h-[85vh] max-w-md flex-col"
      onClose={onClose}
    >
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        <div className="min-w-0">
          <SectionHeading id="session-exercise-history-title">
            {cardio ? "Recent cardio" : "Recent sets"}
          </SectionHeading>
          <p className="mt-0.5 truncate text-xs text-zinc-600 sm:text-sm">{exerciseLabel}</p>
        </div>
        <ActionButton type="button" variant="secondary" size="sm" onClick={onClose}>
          Close
        </ActionButton>
      </div>
      <p className="mt-2 text-sm text-zinc-600 sm:mt-3">Loading recent sets...</p>
    </AppDialog>
  );
}

/**
 * History loads earlier sessions only after Open history. Keep that dialog and
 * its cardio / set history readers off the session first load.
 */
export function SessionExerciseHistoryDialog(props: SessionExerciseHistoryDialogProps) {
  return (
    <Suspense
      fallback={
        <SessionExerciseHistoryDialogPlaceholder
          exerciseLabel={props.exerciseLabel}
          exerciseSlug={props.exerciseSlug}
          onClose={props.onClose}
        />
      }
    >
      <SessionExerciseHistoryDialogInner {...props} />
    </Suspense>
  );
}

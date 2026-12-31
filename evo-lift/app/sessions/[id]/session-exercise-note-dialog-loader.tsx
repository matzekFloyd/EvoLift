"use client";

import { lazy, Suspense } from "react";
import { ActionButton } from "@/app/components/action-button";
import { AppDialog } from "@/app/components/app-dialog";
import { SectionHeading } from "@/app/components/section-heading";
import type { SessionExerciseNoteDialogProps } from "./session-exercise-note-dialog";

const SessionExerciseNoteDialogInner = lazy(() =>
  import("./session-exercise-note-dialog").then((mod) => ({
    default: mod.SessionExerciseNoteDialog,
  })),
);

function SessionExerciseNoteDialogPlaceholder({
  exerciseLabel,
  onClose,
}: Pick<SessionExerciseNoteDialogProps, "exerciseLabel" | "onClose">) {
  return (
    <AppDialog titleId="session-exercise-note-title" panelClassName="max-w-md" onClose={onClose}>
      <SectionHeading id="session-exercise-note-title">Notes</SectionHeading>
      <p className="mt-0.5 truncate text-sm text-zinc-600">{exerciseLabel}</p>
      <p className="mt-3 text-sm text-zinc-600">Loading...</p>
      <div className="mt-4 flex justify-end">
        <ActionButton type="button" variant="secondary" size="sm" onClick={onClose}>
          Cancel
        </ActionButton>
      </div>
    </AppDialog>
  );
}

/** Compact exercise notes open in a dialog. Keep that editor off the session first load. */
export function SessionExerciseNoteDialog(props: SessionExerciseNoteDialogProps) {
  return (
    <Suspense
      fallback={
        <SessionExerciseNoteDialogPlaceholder
          exerciseLabel={props.exerciseLabel}
          onClose={props.onClose}
        />
      }
    >
      <SessionExerciseNoteDialogInner {...props} />
    </Suspense>
  );
}

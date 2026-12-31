"use client";

import { lazy, Suspense } from "react";
import type { SessionAddExerciseSheetProps } from "./session-add-exercise-sheet";
import { SessionSheetLoading } from "./session-sheet-loading";

const SessionAddExerciseSheetInner = lazy(() =>
  import("./session-add-exercise-sheet").then((mod) => ({
    default: mod.SessionAddExerciseSheet,
  })),
);

/** Compact Add exercise stays closed until the lifter opens it. */
export function SessionAddExerciseSheet(props: SessionAddExerciseSheetProps) {
  return (
    <Suspense
      fallback={
        <SessionSheetLoading
          title="Add exercise"
          titleId="session-add-exercise-sheet-title"
          onClose={props.onClose}
        />
      }
    >
      <SessionAddExerciseSheetInner {...props} />
    </Suspense>
  );
}

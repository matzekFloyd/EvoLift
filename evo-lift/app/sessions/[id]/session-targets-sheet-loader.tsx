"use client";

import { lazy, Suspense } from "react";
import { SessionSheetLoading } from "./session-sheet-loading";
import type { SessionTargetsSheetProps } from "./session-targets-sheet";

const SessionTargetsSheetInner = lazy(() =>
  import("./session-targets-sheet").then((mod) => ({
    default: mod.SessionTargetsSheet,
  })),
);

/** Compact Set targets stays closed until the lifter opens it. */
export function SessionTargetsSheet(props: SessionTargetsSheetProps) {
  return (
    <Suspense
      fallback={
        <SessionSheetLoading title="Set targets" titleId="session-targets-sheet-title" onClose={props.onCancel} />
      }
    >
      <SessionTargetsSheetInner {...props} />
    </Suspense>
  );
}

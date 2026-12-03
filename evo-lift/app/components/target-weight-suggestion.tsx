"use client";

import { useEffect, useMemo, useState } from "react";
import { ActionButton } from "@/app/components/action-button";
import { ChangeMark, type ChangeDirection } from "@/app/components/change-mark";
import { PanelInset } from "@/app/components/panel-inset";
import { StatusNotice } from "@/app/components/status-notice";
import { loadDoubleProgressionPreference } from "@/lib/double-progression-preference";
import { loadEquipmentFromSlug } from "@/lib/loadable-weight";
import { loadTargetWeightHistory } from "@/lib/target-weight-history";
import { formatKgAmount, formatRepCount } from "@/lib/milestone-progress";
import { supabaseBrowserClient } from "@/lib/supabase/browser";
import {
  formatPlanTargetNote,
  formatSuggestedTargetInput,
  formatSuggestionKgDelta,
  formatSuggestionRepDelta,
  parsePlanWeightKg,
  suggestionDirection,
  suggestionMatchesTarget,
  suggestedRepsDirection,
  exerciseDoubleProgressionEnabled,
  suggestTargetWeight,
  targetSuggestionsEnabled,
  type SuggestionDirection,
  type TargetWeightHistorySet,
  type TargetWeightSuggestion as TargetWeightSuggestionResult,
} from "@/lib/target-weight-suggestion";
import { parsePlannedReps } from "@/app/components/planned-reps";
import { resolvePlanRepRange } from "@/lib/plan-rep-range";
import { getTodayYyyyMmDd } from "@/lib/session-date";

const DIRECTION_LABEL: Record<SuggestionDirection, string> = {
  increase: "increase",
  decrease: "decrease",
  unchanged: "unchanged",
};

function suggestionChangeDirection(direction: SuggestionDirection): ChangeDirection {
  if (direction === "increase") {
    return "up";
  }
  if (direction === "decrease") {
    return "down";
  }
  return "unchanged";
}

function DirectionMark({ direction, delta }: { direction: SuggestionDirection; delta: string | null }) {
  return (
    <ChangeMark
      direction={suggestionChangeDirection(direction)}
      amount={delta}
      label={DIRECTION_LABEL[direction]}
    />
  );
}

function SuggestionValues({
  suggestion,
  planNote,
}: {
  suggestion: Extract<TargetWeightSuggestionResult, { status: "suggestion" }>;
  planNote: string | null;
}) {
  const weightDirection = suggestionDirection(suggestion.weightKg, suggestion.previousWeightKg);
  const repsDirection = suggestedRepsDirection(suggestion);
  return (
    <div className="min-w-0 space-y-1">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <span className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-medium text-zinc-900">
          <DirectionMark
            direction={weightDirection}
            delta={formatSuggestionKgDelta(suggestion.weightKg, suggestion.previousWeightKg)}
          />
          {formatKgAmount(suggestion.weightKg)}
        </span>
        <span
          className={[
            "inline-flex items-center gap-1 whitespace-nowrap text-sm",
            suggestion.reps == null ? "text-zinc-600" : "font-medium text-zinc-900",
          ].join(" ")}
        >
          <DirectionMark
            direction={repsDirection}
            delta={formatSuggestionRepDelta(suggestion.reps, suggestion.previousReps)}
          />
          {suggestion.reps == null ? "reps" : formatRepCount(suggestion.reps)}
        </span>
      </div>
      {planNote ? <p className="text-xs text-zinc-600">{planNote}</p> : null}
    </div>
  );
}

type TargetWeightSuggestionProps = {
  exerciseId: string;
  plannedReps: string;
  /** Plan lower bound. Missing keeps the 2-rep double-progression step. */
  planRepsMin?: string;
  /** Plan upper bound. Missing uses the lower bound. */
  planRepsMax?: string;
  currentWeightKg: string;
  currentReps?: string;
  excludeSessionId?: string | null;
  /** Per-exercise suggest-target preference. Missing stays on. */
  enabled?: boolean;
  /** Null and missing follow the account double-progression switch. */
  exerciseDoubleProgression?: boolean | null;
  /** Null and missing keep the load-based weight step. */
  progressionIncrementKg?: number | null;
  /** Equipment scale when no per-exercise increment is saved. */
  exerciseSlug?: string | null;
  /** Assisted Dip and Assisted Pull-Up. A hit suggests less assistance. */
  assistance?: boolean;
  onApply: (next: { weightKg: string; reps: string | null }) => void;
};

export function TargetWeightSuggestion({
  exerciseId,
  plannedReps,
  planRepsMin,
  planRepsMax,
  currentWeightKg,
  currentReps = "",
  excludeSessionId = null,
  enabled = true,
  exerciseDoubleProgression = null,
  progressionIncrementKg = null,
  exerciseSlug = null,
  assistance = false,
  onApply,
}: TargetWeightSuggestionProps) {
  const [history, setHistory] = useState<{
    exerciseId: string;
    sets: TargetWeightHistorySet[];
    accountDoubleProgression: boolean;
  } | null>(null);
  const [error, setError] = useState<{ exerciseId: string; message: string } | null>(null);

  const showSuggestion = targetSuggestionsEnabled(enabled);

  useEffect(() => {
    if (!showSuggestion) {
      return;
    }
    let cancelled = false;
    void Promise.all([
      loadTargetWeightHistory(supabaseBrowserClient, exerciseId),
      loadDoubleProgressionPreference(supabaseBrowserClient),
    ])
      .then(([sets, accountDoubleProgression]) => {
        if (!cancelled) {
          setHistory({ exerciseId, sets, accountDoubleProgression });
          setError(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHistory(null);
          setError({ exerciseId, message: "Could not load recent working sets." });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [exerciseId, showSuggestion]);

  const suggestion = useMemo(() => {
    if (!history || history.exerciseId !== exerciseId) {
      return null;
    }
    return suggestTargetWeight({
      sets: history.sets,
      plannedReps: parsePlannedReps(plannedReps),
      excludeSessionId,
      today: getTodayYyyyMmDd(),
      doubleProgression: exerciseDoubleProgressionEnabled({
        accountEnabled: history.accountDoubleProgression,
        exerciseOverride: exerciseDoubleProgression,
      }),
      assistance,
      progressionIncrementKg,
      equipment: loadEquipmentFromSlug(exerciseSlug),
      repRange: resolvePlanRepRange(parsePlannedReps(planRepsMin ?? ""), parsePlannedReps(planRepsMax ?? "")),
    });
  }, [
    assistance,
    excludeSessionId,
    exerciseDoubleProgression,
    exerciseId,
    history,
    planRepsMax,
    planRepsMin,
    exerciseSlug,
    plannedReps,
    progressionIncrementKg,
  ]);

  if (!showSuggestion) {
    return null;
  }

  if (error?.exerciseId === exerciseId) {
    return <StatusNotice message={error.message} tone="error" className="mt-2" />;
  }

  if (!suggestion) {
    return <p className="mt-2 text-xs text-zinc-500">Checking recent working sets...</p>;
  }

  if (suggestion.status === "message") {
    return <p className="mt-2 text-xs text-zinc-600">{suggestion.message}</p>;
  }

  if (
    suggestionMatchesTarget({
      currentWeightKg,
      suggestedKg: suggestion.weightKg,
      currentReps,
      suggestedReps: suggestion.reps,
    })
  ) {
    return null;
  }

  const planNote = formatPlanTargetNote({
    suggestedWeightKg: suggestion.weightKg,
    suggestedReps: suggestion.reps,
    planWeightKg: parsePlanWeightKg(currentWeightKg),
    planReps: parsePlannedReps(planRepsMin ?? "") ?? parsePlannedReps(plannedReps),
    planRepsMax: parsePlannedReps(planRepsMax ?? ""),
  });

  return (
    <PanelInset className="mt-2 flex items-center justify-between gap-3 px-3 py-2">
      <div className="min-w-0 space-y-1">
        <p className="text-xs text-zinc-600">Suggested target</p>
        <SuggestionValues suggestion={suggestion} planNote={planNote} />
        <p className="text-xs text-zinc-600">{suggestion.rationale}</p>
      </div>
      <ActionButton
        type="button"
        variant="secondary"
        size="sm"
        className="shrink-0"
        onClick={() =>
          onApply({
            weightKg: formatSuggestedTargetInput(suggestion.weightKg),
            reps: suggestion.reps == null ? null : String(suggestion.reps),
          })
        }
      >
        Apply
      </ActionButton>
    </PanelInset>
  );
}

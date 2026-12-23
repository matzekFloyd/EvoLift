export type ExerciseDraftScanInput = {
  label: string | null;
  baseWeightKg: string;
  targetSets: string;
  targetWeightKg: string;
  targetReps: string;
  targetRepsMax?: string;
  usesAssistance: boolean;
  /** Cardio has no weight or reps targets. */
  cardio?: boolean;
  targetDurationMinutes?: string;
};

export type ExerciseDraftScan = {
  name: string;
  details: string;
};

function present(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** Lift name, then the targets a collapsed row can show. */
export function exerciseDraftScan(input: ExerciseDraftScanInput): ExerciseDraftScan {
  const name = input.label?.trim() || "Exercise";
  if (input.cardio) {
    const minutes = present(input.targetDurationMinutes ?? "");
    return { name, details: minutes ? `Target ${minutes} min` : "Cardio" };
  }
  const parts: string[] = [];
  const base = present(input.baseWeightKg);
  if (base && !input.usesAssistance) {
    parts.push(`Base weight ${base} kg`);
  }
  const sets = present(input.targetSets);
  if (sets) {
    parts.push(`${sets} sets`);
  }
  const weight = present(input.targetWeightKg);
  if (weight) {
    parts.push(
      input.usesAssistance ? `Target assistance ${weight} kg` : `Target weight ${weight} kg`,
    );
  }
  const reps = present(input.targetReps);
  const repsMax = present(input.targetRepsMax ?? "");
  if (reps && repsMax && repsMax !== reps) {
    parts.push(`${reps}–${repsMax} reps`);
  } else if (reps) {
    parts.push(`${reps} reps`);
  }
  return { name, details: parts.join(", ") };
}

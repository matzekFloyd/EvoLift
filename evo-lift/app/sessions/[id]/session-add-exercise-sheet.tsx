"use client";

import { Plus } from "lucide-react";
import { ActionButton } from "@/app/components/action-button";
import { NotesTextareaField } from "@/app/components/notes-textarea-field";
import { TextField } from "@/app/components/text-field";
import { targetWeightFieldLabel } from "@/lib/assistance-exercise";
import { isCardioExerciseSlug } from "@/lib/cardio-exercise";
import { maxExerciseNotesLength } from "./session-detail-model";
import {
  AddExerciseSelect,
  AddExerciseSuggestion,
  addExerciseFormModel,
  type AddExerciseFormProps,
} from "./session-add-exercise";
import { SessionBottomSheet } from "./session-bottom-sheet";

export type SessionAddExerciseSheetProps = AddExerciseFormProps & {
  onClose: () => void;
};

/** Compact-view bottom sheet for adding an exercise to the session. */
export function SessionAddExerciseSheet(props: SessionAddExerciseSheetProps) {
  const { draft, isAdding, onClose, onSubmit } = props;
  const { slug, usesAssistance, selectExercise, setField } = addExerciseFormModel(props);
  const cardio = isCardioExerciseSlug(slug);

  return (
    <SessionBottomSheet
      title="Add exercise"
      onClose={onClose}
      className="md:hidden"
      footer={
        <div className="flex gap-2">
          <ActionButton type="button" variant="secondary" onClick={onClose} className="!h-11 !w-auto min-w-0 flex-1">
            Cancel
          </ActionButton>
          <ActionButton
            type="button"
            variant="primary"
            onClick={onSubmit}
            disabled={isAdding}
            className="!h-11 !w-auto min-w-0 flex-1"
          >
            <Plus className="h-4 w-4" aria-hidden />
            {isAdding ? "Adding..." : "Add"}
          </ActionButton>
        </div>
      }
    >
      <div className="grid gap-3">
        <label className="block text-sm font-medium">
          Exercise
          <AddExerciseSelect props={props} selectExercise={selectExercise} />
        </label>
        {cardio ? (
          <p className="text-sm text-zinc-600">
            Log duration when you train. Distance, RPE, heart rate, and a note are optional.
          </p>
        ) : (
          <>
        <p className="text-xs text-zinc-600">
          Target fields apply to working sets only; warmups do not count.
        </p>
        <div className="grid grid-cols-2 gap-3">
          {usesAssistance ? null : (
            <label className="block text-sm font-medium">
              Base (kg)
              <TextField
                type="number"
                min={0}
                step="0.25"
                value={draft.baseWeightKg}
                onChange={(event) => setField("baseWeightKg", event.target.value)}
                className="mt-1 w-full"
              />
            </label>
          )}
          <label className="block text-sm font-medium">
            Target working sets
            <TextField
              type="number"
              min={1}
              value={draft.targetSets}
              onChange={(event) => setField("targetSets", event.target.value)}
              className="mt-1 w-full"
              placeholder="e.g. 3"
            />
          </label>
          <label className="block text-sm font-medium">
            {targetWeightFieldLabel(slug)}
            <TextField
              type="number"
              min={0}
              step="0.25"
              value={draft.targetWeightKg}
              onChange={(event) => setField("targetWeightKg", event.target.value)}
              className="mt-1 w-full"
              placeholder="e.g. 60"
            />
          </label>
          <label className="block text-sm font-medium">
            Target reps (working sets)
            <TextField
              type="number"
              min={1}
              value={draft.targetReps}
              onChange={(event) => setField("targetReps", event.target.value)}
              className="mt-1 w-full"
              placeholder="e.g. 8"
            />
          </label>
        </div>
        {draft.exerciseId ? <AddExerciseSuggestion props={props} setField={setField} /> : null}
        <NotesTextareaField
          label="Notes (optional)"
          value={draft.notes}
          onChange={(nextValue) => setField("notes", nextValue)}
          placeholder="Optional exercise notes"
          maxLength={maxExerciseNotesLength}
        />
          </>
        )}
      </div>
    </SessionBottomSheet>
  );
}

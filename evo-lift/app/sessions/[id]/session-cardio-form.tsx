"use client";

import { Check } from "lucide-react";
import { ActionButton } from "@/app/components/action-button";
import { EnterNextForm } from "@/app/components/enter-next-form";
import { NotesTextareaField } from "@/app/components/notes-textarea-field";
import { panelInsetClass } from "@/app/components/panel-inset";
import { TextField } from "@/app/components/text-field";
import { CARDIO_NOTES_MAX_LENGTH } from "@/lib/cardio-exercise";
import type { CardioFormDraft } from "./session-cardio";
import type { SessionLogPrimary } from "./session-log-primary";

type SessionCardioFormProps = {
  exerciseLabel: string;
  summary: string | null;
  targetDuration: string | null;
  note: string | null;
  draft: CardioFormDraft;
  canEdit: boolean;
  isSaving: boolean;
  logPrimary: SessionLogPrimary;
  hasEntry: boolean;
  onChange: (key: keyof CardioFormDraft, value: string) => void;
  onSave: () => void;
  onClear: () => void;
};

export function SessionCardioForm({
  exerciseLabel,
  summary,
  targetDuration,
  note,
  draft,
  canEdit,
  isSaving,
  logPrimary,
  hasEntry,
  onChange,
  onSave,
  onClear,
}: SessionCardioFormProps) {
  return (
    <div className="mt-3 space-y-3">
      {summary ? (
        <p className="text-sm font-medium text-zinc-900">{summary}</p>
      ) : null}
      {targetDuration ? <p className="text-sm text-zinc-600">{targetDuration}</p> : null}
      {!canEdit && note ? <p className="text-sm text-zinc-600">{note}</p> : null}
      {!canEdit && !summary ? (
        <p className="text-sm text-zinc-600">No cardio logged for {exerciseLabel}.</p>
      ) : null}
      {canEdit ? (
        <div className={panelInsetClass("p-3")}>
          <EnterNextForm
            onSubmit={() => {
              if (!isSaving) {
                onSave();
              }
            }}
          >
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm font-medium text-zinc-800">
                Duration (min)
                <TextField
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={draft.durationMinutes}
                  onChange={(event) => onChange("durationMinutes", event.target.value)}
                  className="mt-1 w-full"
                  placeholder="e.g. 12"
                />
              </label>
              <label className="block text-sm font-medium text-zinc-800">
                Seconds
                <TextField
                  type="number"
                  min={0}
                  max={59}
                  inputMode="numeric"
                  value={draft.durationSeconds}
                  onChange={(event) => onChange("durationSeconds", event.target.value)}
                  className="mt-1 w-full"
                  placeholder="0–59"
                />
              </label>
              <label className="block text-sm font-medium text-zinc-800">
                Distance (km)
                <TextField
                  type="number"
                  min={0}
                  step="0.01"
                  inputMode="decimal"
                  value={draft.distanceKm}
                  onChange={(event) => onChange("distanceKm", event.target.value)}
                  className="mt-1 w-full"
                  placeholder="Optional"
                />
              </label>
              <label className="block text-sm font-medium text-zinc-800">
                RPE
                <TextField
                  type="number"
                  min={1}
                  max={10}
                  inputMode="numeric"
                  value={draft.rpe}
                  onChange={(event) => onChange("rpe", event.target.value)}
                  className="mt-1 w-full"
                  placeholder="1–10"
                />
              </label>
              <label className="col-span-2 block text-sm font-medium text-zinc-800">
                Average heart rate (bpm)
                <TextField
                  type="number"
                  min={30}
                  max={250}
                  inputMode="numeric"
                  value={draft.avgHeartRate}
                  onChange={(event) => onChange("avgHeartRate", event.target.value)}
                  className="mt-1 w-full"
                  placeholder="Optional"
                />
              </label>
            </div>
            <div className="mt-3">
              <NotesTextareaField
                label="Note"
                value={draft.notes}
                onChange={(value) => onChange("notes", value)}
                placeholder="Optional. Incline, level, or watts can go here."
                maxLength={CARDIO_NOTES_MAX_LENGTH}
                heightClassName="h-20"
              />
            </div>
            <div className="mt-3 flex justify-end gap-2">
              {hasEntry ? (
                <ActionButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={isSaving}
                  onClick={onClear}
                >
                  Clear
                </ActionButton>
              ) : null}
              <ActionButton
                type="submit"
                variant={logPrimary === "save-set" ? "primary" : "secondary"}
                size="sm"
                disabled={isSaving}
              >
                <Check className="h-3.5 w-3.5" aria-hidden />
                {isSaving ? "Saving..." : "Save"}
              </ActionButton>
            </div>
          </EnterNextForm>
        </div>
      ) : null}
    </div>
  );
}

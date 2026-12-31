"use client";

import { ActionButton } from "@/app/components/action-button";
import { AppDialog } from "@/app/components/app-dialog";
import { NotesTextareaField } from "@/app/components/notes-textarea-field";
import { SectionHeading } from "@/app/components/section-heading";
import { StatusNotice } from "@/app/components/status-notice";
import { Check, Eraser } from "lucide-react";
import { maxExerciseNotesLength } from "./session-detail-model";
import type { SessionExerciseNoteController } from "./session-exercise-note-field";

export type SessionExerciseNoteDialogProps = {
  note: SessionExerciseNoteController;
  exerciseLabel: string;
  onClose: () => void;
};

/** Note editor for compact logging. Same centered dialog as exercise history. */
export function SessionExerciseNoteDialog({
  note,
  exerciseLabel,
  onClose,
}: SessionExerciseNoteDialogProps) {
  async function save() {
    const saved = await note.saveDraft();
    if (saved) {
      onClose();
    }
  }

  async function clear() {
    const cleared = await note.clearNote();
    if (cleared) {
      onClose();
    }
  }

  return (
    <AppDialog titleId="session-exercise-note-title" panelClassName="max-w-md" onClose={onClose}>
      <SectionHeading id="session-exercise-note-title">
        {note.saved ? "Edit notes" : "Add notes"}
      </SectionHeading>
      <p className="mt-0.5 truncate text-sm text-zinc-600">{exerciseLabel}</p>
      <div className="mt-3">
        <NotesTextareaField
          label="Notes"
          value={note.draft}
          onChange={note.setDraft}
          placeholder="Machine settings, form cues, or how it felt"
          maxLength={maxExerciseNotesLength}
          heightClassName="h-28"
          autoFocus
        />
        {note.error ? <StatusNotice message={note.error} tone="error" className="mt-1" /> : null}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        {note.saved ? (
          <ActionButton
            type="button"
            variant="secondary"
            size="sm"
            iconColor="amber"
            onClick={() => void clear()}
            disabled={note.saving}
          >
            <Eraser className="h-3.5 w-3.5" aria-hidden />
            {note.saving ? "Saving..." : "Clear"}
          </ActionButton>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <ActionButton type="button" variant="secondary" size="sm" onClick={onClose} disabled={note.saving}>
            Cancel
          </ActionButton>
          <ActionButton
            type="button"
            variant="primary"
            size="sm"
            onClick={() => void save()}
            disabled={note.saving || note.draft.trim() === note.saved}
          >
            <Check className="h-3.5 w-3.5" aria-hidden />
            {note.saving ? "Saving..." : "Save"}
          </ActionButton>
        </div>
      </div>
    </AppDialog>
  );
}

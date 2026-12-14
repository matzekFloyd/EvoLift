"use client";

import { useState } from "react";
import { ActionButton } from "@/app/components/action-button";
import { AppDialog } from "@/app/components/app-dialog";
import { NotesTextareaField } from "@/app/components/notes-textarea-field";
import { SectionHeading } from "@/app/components/section-heading";
import { StatusNotice } from "@/app/components/status-notice";
import { Check, Eraser, Pencil } from "lucide-react";
import {
  exerciseNoteForSave,
  maxExerciseNotesLength,
} from "./session-detail-model";

/** A cue longer than this wraps past two lines on a phone, so it clamps. */
const NOTE_CLAMP_LENGTH = 90;

const showMoreClassName =
  "inline-flex h-9 items-center rounded-md text-sm font-medium text-zinc-700 underline-offset-2 transition-colors hover:text-sky-800 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/60";

function NoteText({ text, muted = false }: { text: string; muted?: boolean }) {
  const [open, setOpen] = useState(false);
  const long = text.length > NOTE_CLAMP_LENGTH;

  return (
    <div>
      <p
        className={`text-sm ${muted ? "text-zinc-600" : "text-zinc-900"} ${
          open || !long ? "whitespace-pre-wrap" : "line-clamp-2"
        }`}
      >
        {text}
      </p>
      {long ? (
        <button type="button" className={showMoreClassName} onClick={() => setOpen((current) => !current)}>
          {open ? "Show less" : "Show more"}
        </button>
      ) : null}
    </div>
  );
}

type SessionExerciseNoteController = {
  saved: string;
  editing: boolean;
  draft: string;
  error: string | null;
  saving: boolean;
  setDraft: (value: string) => void;
  startEdit: () => void;
  cancelEdit: () => void;
  saveDraft: () => Promise<boolean>;
  clearNote: () => Promise<boolean>;
};

export function useSessionExerciseNote(
  savedNote: string | null,
  onSave: (notes: string | null) => Promise<void>,
): SessionExerciseNoteController {
  const saved = savedNote?.trim() ? savedNote.trim() : "";
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(saved);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function persist(nextDraft: string): Promise<boolean> {
    const parsed = exerciseNoteForSave(nextDraft);
    if (!parsed.ok) {
      setError(parsed.message);
      return false;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(parsed.notes);
      setEditing(false);
      setDraft(parsed.notes ?? "");
      return true;
    } catch {
      // The session page shows the save error.
      return false;
    } finally {
      setSaving(false);
    }
  }

  return {
    saved,
    editing,
    draft,
    error,
    saving,
    setDraft: (value) => {
      setDraft(value);
      setError(null);
    },
    startEdit: () => {
      setDraft(saved);
      setError(null);
      setEditing(true);
    },
    cancelEdit: () => {
      setDraft(saved);
      setError(null);
      setEditing(false);
    },
    saveDraft: () => persist(draft),
    clearNote: () => persist(""),
  };
}

type SessionExerciseNoteFieldProps = {
  note: SessionExerciseNoteController;
  /** Note from the previous session. Shown only while logging, and hidden when that session has none. */
  lastNote: string | null;
  readOnly: boolean;
  /** Compact logging edits in a dialog and shows the saved note beside that control. */
  hideEditor?: boolean;
};

/** The note text, the last note, or the open editor. Actions live with the other exercise buttons. */
export function SessionExerciseNoteField({
  note,
  lastNote,
  readOnly,
  hideEditor = false,
}: SessionExerciseNoteFieldProps) {
  const previous = lastNote?.trim() ? lastNote.trim() : "";
  const showLastNote = !readOnly && previous.length > 0;
  const showSaved =
    !hideEditor && (readOnly ? note.saved.length > 0 : !note.editing && note.saved.length > 0);
  if (!showLastNote && !showSaved && !note.editing) {
    return null;
  }

  return (
    <div className="mt-2 space-y-1">
      {showLastNote ? (
        <div>
          <p className="text-xs font-medium text-zinc-500">Last note</p>
          <NoteText text={previous} muted />
        </div>
      ) : null}
      {note.editing && !hideEditor ? (
        <div>
          <NotesTextareaField
            label="Notes"
            value={note.draft}
            onChange={note.setDraft}
            placeholder="Machine settings, form cues, or how it felt"
            maxLength={maxExerciseNotesLength}
            heightClassName="h-16"
            autoFocus
          />
          {note.error ? <StatusNotice message={note.error} tone="error" className="mt-1" /> : null}
          <div className="mt-2 flex justify-end gap-2">
            <ActionButton
              type="button"
              variant="secondary"
              size="sm"
              onClick={note.cancelEdit}
              disabled={note.saving}
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="button"
              variant="primary"
              size="sm"
              onClick={() => void note.saveDraft()}
              disabled={note.saving || note.draft.trim() === note.saved}
            >
              <Check className="h-3.5 w-3.5" aria-hidden />
              {note.saving ? "Saving..." : "Save"}
            </ActionButton>
          </div>
        </div>
      ) : showSaved ? (
        <NoteText text={note.saved} />
      ) : null}
    </div>
  );
}

type SessionExerciseNoteActionsProps = {
  note: SessionExerciseNoteController;
  raised: boolean;
  /** On a narrow screen each action grows to share the row. */
  stretch?: boolean;
};

/** Saved note for compact logging, sitting with the control that edits it. */
export function SessionExerciseNoteReadout({ text }: { text: string }) {
  const trimmed = text.trim();
  if (!trimmed) {
    return null;
  }
  return <NoteText text={trimmed} />;
}

/** Add, edit, and clear sit with the exercise actions, not on a row of their own. */
export function SessionExerciseNoteActions({
  note,
  raised,
  stretch = false,
}: SessionExerciseNoteActionsProps) {
  if (note.editing) {
    return null;
  }
  const stretchClassName = stretch ? "min-w-0 flex-1" : "";

  return (
    <>
      <ActionButton
        type="button"
        variant="secondary"
        size="sm"
        raised={raised}
        fullWidth={stretch}
        className={stretchClassName}
        onClick={note.startEdit}
        disabled={note.saving}
      >
        <Pencil className="h-3.5 w-3.5" aria-hidden />
        {note.saved ? "Edit notes" : "Add notes"}
      </ActionButton>
      {note.saved ? (
        <ActionButton
          type="button"
          variant="secondary"
          size="sm"
          raised={raised}
          fullWidth={stretch}
          className={stretchClassName}
          iconColor="amber"
          onClick={() => void note.clearNote()}
          disabled={note.saving}
        >
          <Eraser className="h-3.5 w-3.5" aria-hidden />
          {note.saving ? "Saving..." : "Clear"}
        </ActionButton>
      ) : null}
    </>
  );
}

type SessionExerciseNoteDialogProps = {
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

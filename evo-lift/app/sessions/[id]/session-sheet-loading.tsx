"use client";

import { useEffect } from "react";
import { SectionHeading } from "@/app/components/section-heading";

/** Placeholder while a compact session sheet chunk loads. Close and Escape still work. */
export function SessionSheetLoading({
  title,
  titleId,
  onClose,
}: {
  title: string;
  titleId: string;
  onClose: () => void;
}) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 md:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div onClick={onClose} className="absolute inset-0 bg-black/40" aria-hidden />
      <div className="absolute inset-x-0 bottom-0 flex flex-col overflow-hidden rounded-t-xl bg-white p-4 shadow-2xl">
        <div className="mx-auto flex w-full max-w-5xl flex-col">
          <div className="mb-3 flex items-center justify-between">
            <SectionHeading id={titleId}>{title}</SectionHeading>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-zinc-300 bg-zinc-50 px-2 py-1 text-xs text-zinc-800 hover:border-sky-300 hover:bg-zinc-100"
            >
              Close
            </button>
          </div>
          <p className="text-sm text-zinc-600">Loading...</p>
        </div>
      </div>
    </div>
  );
}

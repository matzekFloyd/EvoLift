"use client";

import type { ReactNode } from "react";
import { DateInput } from "@/app/components/date-input";
import { DateRangePresetButtons } from "@/app/components/date-range-preset-buttons";
import type { InsightsRange } from "@/lib/insights-data";

type DateRangeFieldsProps = {
  from: string;
  to: string;
  max?: string;
  marked: InsightsRange | null;
  onFromChange: (value: string) => void;
  onToChange: (value: string) => void;
  onSelectRange: (range: InsightsRange) => void;
  /** Sits on the range row, such as Clear filters. */
  trailing?: ReactNode;
};

/** From, To, and the shared range buttons. Clear filters stays with the screen. */
export function DateRangeFields({
  from,
  to,
  max,
  marked,
  onFromChange,
  onToChange,
  onSelectRange,
  trailing,
}: DateRangeFieldsProps) {
  return (
    <div className="flex min-w-0 flex-row flex-wrap items-end gap-x-3 gap-y-2">
      <div className="grid w-full min-w-0 grid-cols-2 gap-2 sm:w-auto sm:min-w-[15rem] sm:max-w-[22.5rem]">
        <label className="block min-w-0 text-xs font-medium text-zinc-600">
          From
          <DateInput
            value={from}
            onChange={(event) => onFromChange(event.target.value)}
            max={max}
            size="compact"
            className="mt-1 w-full min-w-0"
          />
        </label>
        <label className="block min-w-0 text-xs font-medium text-zinc-600">
          To
          <DateInput
            value={to}
            onChange={(event) => onToChange(event.target.value)}
            max={max}
            size="compact"
            className="mt-1 w-full min-w-0"
          />
        </label>
      </div>
      <div className="flex w-full min-w-0 flex-row items-end gap-2 sm:flex-1">
        <div className="min-w-0 flex-1 sm:flex-none">
          <DateRangePresetButtons marked={marked} onSelect={onSelectRange} />
        </div>
        {trailing ? <div className="shrink-0 sm:ml-auto">{trailing}</div> : null}
      </div>
    </div>
  );
}

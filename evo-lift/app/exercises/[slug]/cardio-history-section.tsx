import Link from "next/link";
import { panelInsetClass } from "@/app/components/panel-inset";
import { SectionHeading } from "@/app/components/section-heading";
import { appPath } from "@/lib/app-paths";
import type { CardioHistoryRow } from "@/lib/cardio-history";
import { formatDateOnlyForLocale } from "@/lib/date-format";

export function CardioHistorySection({ rows }: { rows: readonly CardioHistoryRow[] }) {
  return (
    <section className={panelInsetClass("p-4 sm:p-5")} aria-labelledby="cardio-history-heading">
      <SectionHeading id="cardio-history-heading">Cardio history</SectionHeading>
      <ul className="mt-3 space-y-2">
        {rows.map((row) => (
          <li key={row.sessionId} className="rounded-md border border-zinc-200 bg-white px-3 py-2">
            <Link
              href={appPath(`/sessions/${row.sessionId}`)}
              className="text-sm font-medium tabular-nums text-zinc-900 underline-offset-2 hover:underline"
            >
              {formatDateOnlyForLocale(row.performedOn)}
            </Link>
            <p className="mt-0.5 text-sm text-zinc-800">{row.line}</p>
            {row.notes ? <p className="mt-1 text-sm text-zinc-600">{row.notes}</p> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

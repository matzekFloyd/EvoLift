import type { ReactNode } from "react";
import { InfoPopover } from "@/app/components/info-popover";
import { SectionHeading } from "@/app/components/section-heading";

type SettingsSectionHeaderProps = {
  title: string;
  description?: ReactNode;
  /** Accessible name for the phone info button when the description would push the controls down. */
  summary?: string;
  icon?: ReactNode;
};

export function SettingsSectionHeader({
  title,
  description,
  summary,
  icon,
}: SettingsSectionHeaderProps) {
  return (
    <>
      <div className="relative flex items-center gap-2">
        <SectionHeading className="inline-flex min-w-0 flex-1 items-center gap-2">
          {icon}
          {title}
        </SectionHeading>
        {summary && description ? (
          <span className="sm:hidden">
            <InfoPopover label={summary} stretch>
              {description}
            </InfoPopover>
          </span>
        ) : null}
      </div>
      {description ? (
        <p
          className={`mt-1 max-w-prose text-sm leading-snug text-zinc-600 sm:mt-1.5${
            summary ? " hidden sm:block" : ""
          }`}
        >
          {description}
        </p>
      ) : null}
    </>
  );
}

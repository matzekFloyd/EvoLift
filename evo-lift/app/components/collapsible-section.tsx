"use client";

import { ChevronRight } from "lucide-react";
import { useEffect, useId, useState, type ReactNode, type SyntheticEvent } from "react";
import {
  collapsibleSectionCanToggle,
  collapsibleUnfoldedBodyClassName,
  initialCollapsibleSectionOpen,
  shouldRenderCollapsibleBody,
  shouldRenderUnfoldedBody,
} from "@/app/components/collapsible-section-open";
import { PanelInset } from "@/app/components/panel-inset";
import { SectionHeading } from "@/app/components/section-heading";

type CollapsibleSectionProps = {
  title: string;
  children: ReactNode;
  /** Optional leading icon after the chevron (Insights sections). */
  icon?: ReactNode;
  /** Muted count after the title (Goals Active / Achieved). */
  count?: number;
  /** When true, content stays visible and the header is not a toggle. */
  alwaysOpen?: boolean;
  /**
   * When true, the section starts expanded. Uses the native `open` attribute.
   * Omit (or false) to start collapsed.
   */
  defaultOpen?: boolean;
  /**
   * Extra controls under the header when open (e.g. a metric switch).
   * Native `details` hides this while collapsed.
   */
  headerAside?: ReactNode;
  /**
   * Compact chips in the summary row (e.g. Exercise progress pace counts).
   * Shown only while the section is collapsed.
   */
  titleAside?: ReactNode;
  /**
   * Trailing control on the header row (e.g. an info button). Stays visible when open.
   * Sits at the end of the row with `ml-auto`.
   */
  titleEnd?: ReactNode;
  /**
   * When false, render without the muted PanelInset shell (e.g. Goals groups,
   * or grey KPI tiles that already provide the inset surface).
   */
  inset?: boolean;
  /**
   * `section` matches page SectionHeading weight.
   * `chrome` is quieter for nested toggles under a real section (Days, Sessions).
   */
  titleTone?: "section" | "chrome";
  className?: string;
  titleId?: string;
  /** Scroll target for the whole section, separate from the heading id. */
  sectionId?: string;
  /**
   * Below `md`, show the heading and body with no disclosure.
   * From `md`, keep the toggle. Use this when a phone tab already names the section.
   */
  unfoldBelowMd?: boolean;
  /**
   * With `unfoldBelowMd`, skip the section title on a phone when a tab already names it.
   * `titleEnd` (for example an info button) still shows.
   */
  hideTitleBelowMd?: boolean;
};

export function CollapsibleSection({
  title,
  icon,
  count,
  children,
  alwaysOpen = false,
  defaultOpen = false,
  headerAside,
  titleAside,
  titleEnd,
  inset = true,
  titleTone = "section",
  className,
  titleId,
  sectionId,
  unfoldBelowMd = false,
  hideTitleBelowMd = false,
}: CollapsibleSectionProps) {
  const autoId = useId();
  const headingId = titleId ?? autoId;
  const canToggle = collapsibleSectionCanToggle(alwaysOpen);
  const [open, setOpen] = useState(() =>
    initialCollapsibleSectionOpen({ alwaysOpen, defaultOpen }),
  );

  useEffect(() => {
    if (defaultOpen) {
      setOpen(true);
    }
  }, [defaultOpen]);
  const isChromeTitle = titleTone === "chrome";

  function handleToggle(event: SyntheticEvent<HTMLDetailsElement>) {
    setOpen(event.currentTarget.open);
  }

  const titleRow = (
    <>
      {icon ? (
        <span className="shrink-0 text-zinc-500 [&_svg]:h-3.5 [&_svg]:w-3.5" aria-hidden>
          {icon}
        </span>
      ) : null}
      <span className="min-w-0">{title}</span>
      {count != null ? (
        <span className="font-normal tabular-nums text-zinc-500">{count}</span>
      ) : null}
    </>
  );

  const titleClassName = isChromeTitle
    ? "inline-flex min-w-0 items-center gap-1.5 text-sm font-medium text-zinc-600"
    : "inline-flex min-w-0 items-center gap-1.5";

  const titleNode = isChromeTitle ? (
    <h3 id={headingId} className={titleClassName}>
      {titleRow}
    </h3>
  ) : (
    <SectionHeading id={headingId} className={titleClassName}>
      {titleRow}
    </SectionHeading>
  );

  const desktopInfoBesideBody = Boolean(unfoldBelowMd && titleEnd);
  const body = (
    <>
      {headerAside ? <div className="mt-3">{headerAside}</div> : null}
      <div className="mt-3">
        {desktopInfoBesideBody ? (
          <div className="md:flex md:items-start md:gap-2">
            <div className="min-w-0 md:flex-1">{children}</div>
            <span className="hidden shrink-0 md:-mt-2.5 md:block">{titleEnd}</span>
          </div>
        ) : (
          children
        )}
      </div>
    </>
  );

  const titleEndNode = titleEnd ? (
    <span
      className="absolute top-0.5 right-0 shrink-0"
      onClick={(event) => {
        event.preventDefault();
      }}
    >
      {titleEnd}
    </span>
  ) : null;

  if (!canToggle) {
    const staticContent = (
      <>
        <div className={`relative flex flex-wrap items-center gap-x-2 gap-y-1.5${titleEnd ? " pr-10" : ""}`}>
          {titleNode}
          {titleAside}
          {titleEndNode}
        </div>
        {body}
      </>
    );
    if (!inset) {
      return <section className={className}>{staticContent}</section>;
    }
    return (
      <PanelInset className={["p-4", className].filter(Boolean).join(" ")}>{staticContent}</PanelInset>
    );
  }

  const summaryClassName = [
    "relative flex w-full cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-1.5",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/60 focus-visible:ring-inset",
    "[&::-webkit-details-marker]:hidden",
    inset ? "px-4 py-4 hover:bg-zinc-100/90" : "rounded-md py-1 hover:bg-zinc-100/60",
    titleEnd && !desktopInfoBesideBody ? "pr-12" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const renderBody = unfoldBelowMd
    ? shouldRenderUnfoldedBody({ open, unfoldBelowMd })
    : shouldRenderCollapsibleBody(open);
  const unfoldedBodyClassName = collapsibleUnfoldedBodyClassName({ open, unfoldBelowMd });
  const detailsBody = renderBody
    ? inset
      ? (
          <div
            className={[
              "px-4 pb-4",
              hideTitleBelowMd && !titleEnd ? "max-md:pt-4" : undefined,
              unfoldedBodyClassName,
            ]
              .filter(Boolean)
              .join(" ")}
          >
            {body}
          </div>
        )
      : <div className={unfoldedBodyClassName}>{body}</div>
    : null;
  const mobileHeading = !unfoldBelowMd
    ? null
    : hideTitleBelowMd
      ? titleEnd
        ? (
            <div className="flex justify-end px-2 pt-2 md:hidden">
              <span
                className="shrink-0"
                onClick={(event) => {
                  event.preventDefault();
                }}
              >
                {titleEnd}
              </span>
            </div>
          )
        : null
      : (
          <div
            className={`relative flex flex-wrap items-center gap-x-2 gap-y-1.5 px-4 pt-4 md:hidden${
              titleEnd ? " pr-12" : ""
            }`}
          >
            {isChromeTitle ? (
              <h3 className={titleClassName}>{titleRow}</h3>
            ) : (
              <SectionHeading className={titleClassName}>{titleRow}</SectionHeading>
            )}
            {titleAside}
            {titleEndNode}
          </div>
        );

  const details = (
    <details className={unfoldBelowMd ? "group hidden md:block" : "group"} open={open} onToggle={handleToggle}>
      <summary className={summaryClassName}>
        {isChromeTitle ? (
          <h3 id={headingId} className={titleClassName}>
            <ChevronRight
              className="h-4 w-4 shrink-0 text-zinc-500 transition-transform group-open:rotate-90"
              aria-hidden
            />
            {titleRow}
          </h3>
        ) : (
          <SectionHeading id={headingId} className={titleClassName}>
            <ChevronRight
              className="h-4 w-4 shrink-0 text-zinc-500 transition-transform group-open:rotate-90"
              aria-hidden
            />
            {titleRow}
          </SectionHeading>
        )}
        {titleAside ? <span className="contents group-open:hidden">{titleAside}</span> : null}
        {desktopInfoBesideBody ? null : titleEndNode}
      </summary>
      {unfoldBelowMd ? null : detailsBody}
    </details>
  );
  const unfoldedBody = unfoldBelowMd ? detailsBody : null;

  if (!inset) {
    return (
      <section id={sectionId} className={className}>
        {mobileHeading}
        {details}
        {unfoldedBody}
      </section>
    );
  }

  return (
    <PanelInset
      id={sectionId}
      className={[
        "scroll-mt-4 p-0",
        titleEnd ? "overflow-visible" : "overflow-hidden",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {mobileHeading}
      {details}
      {unfoldedBody}
    </PanelInset>
  );
}

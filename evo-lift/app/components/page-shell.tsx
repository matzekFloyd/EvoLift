import type { ReactNode } from "react";
import { AppFooter } from "@/app/components/app-footer";
import { PageFrame } from "@/app/components/page-frame";
import { ViewportFitLock } from "@/app/components/viewport-fit-lock";

type PageShellProps = {
  children: ReactNode;
  className?: string;
  /** Fit the page to the viewport. The list inside scrolls; the window does not. */
  viewportFit?: boolean;
};

export function PageShell({ children, className, viewportFit = false }: PageShellProps) {
  return (
    <PageFrame className={className} viewportFit={viewportFit}>
      {viewportFit ? <ViewportFitLock /> : null}
      {children}
      <AppFooter />
    </PageFrame>
  );
}

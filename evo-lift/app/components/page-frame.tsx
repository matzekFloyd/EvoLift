import type { ReactNode } from "react";
import { viewportFitFrameClassName } from "@/app/components/viewport-list-layout";

type PageFrameProps = {
  children: ReactNode;
  className?: string;
  /** Fill the viewport under the header so a child list can be the scroller. */
  viewportFit?: boolean;
};

/** Page width and padding, without the signed-in footer. */
export function PageFrame({ children, className, viewportFit = false }: PageFrameProps) {
  const layout = viewportFit
    ? viewportFitFrameClassName
    : "flex-1 pt-6 pb-12 sm:pt-8 sm:pb-16";
  return (
    <main
      className={`mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 sm:px-6 ${layout}${
        className ? ` ${className}` : ""
      }`}
    >
      {children}
    </main>
  );
}

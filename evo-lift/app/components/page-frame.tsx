import type { ReactNode } from "react";
import { pageInsetXClassName, pageInsetYClassName, pageStackClassName } from "@/app/components/page-density";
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
    : pageInsetYClassName;
  return (
    <main
      className={`mx-auto flex w-full max-w-5xl flex-col ${pageStackClassName} ${pageInsetXClassName} ${layout}${
        className ? ` ${className}` : ""
      }`}
    >
      {children}
    </main>
  );
}

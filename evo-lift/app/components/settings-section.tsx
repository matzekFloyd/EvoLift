import type { ReactNode } from "react";

type SettingsSectionProps = {
  children: ReactNode;
  className?: string;
};

type SettingsSectionBodyProps = {
  children: ReactNode;
  className?: string;
};

export function SettingsSection({ children, className }: SettingsSectionProps) {
  return (
    <section className={`panel px-3 py-4 text-sm sm:px-5 sm:py-6 ${className ?? ""}`.trim()}>{children}</section>
  );
}

export function SettingsSectionBody({ children, className }: SettingsSectionBodyProps) {
  return <div className={className ?? "mt-2 sm:mt-3"}>{children}</div>;
}

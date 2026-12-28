"use client";

import dynamic from "next/dynamic";
import { ContentPlaceholder } from "@/app/components/content-placeholder";

export const CardioChartSection = dynamic(
  () =>
    import("@/app/exercises/[slug]/cardio-chart-section").then((mod) => mod.CardioChartSection),
  {
    ssr: false,
    loading: () => (
      <ContentPlaceholder rowClassName="h-44 w-full sm:h-56" label="Loading charts..." />
    ),
  },
);

import type { CardioHistoryRow } from "@/lib/cardio-history";
import { formatCardioDuration } from "@/lib/cardio-exercise";
import { buildChartAxisTickLabel } from "@/lib/date-format";

export const CARDIO_CHART_METRICS = ["duration", "distance", "heartRate", "rpe"] as const;

export type CardioChartMetric = (typeof CARDIO_CHART_METRICS)[number];

export type CardioSessionChartPoint = {
  sessionId: string;
  performedOn: string;
  sessionCreatedAt: string;
  xKey: string;
  xTickLabel: string;
  durationSeconds: number;
  durationMinutes: number;
  distanceKm: number | null;
  rpe: number | null;
  avgHeartRateBpm: number | null;
  /** km/h when distance and duration are both logged. */
  speedKmh: number | null;
  /** Minutes per km when distance and duration are both logged. */
  paceMinPerKm: number | null;
};

export const CARDIO_CHART_METRIC_LABEL: Record<CardioChartMetric, string> = {
  duration: "Duration (min)",
  distance: "Distance (km)",
  heartRate: "Average heart rate (bpm)",
  rpe: "RPE",
};

export const CARDIO_CHART_METRIC_TAB: Record<CardioChartMetric, string> = {
  duration: "Duration",
  distance: "Distance",
  heartRate: "Heart rate",
  rpe: "RPE",
};

export const CARDIO_DURATION_BUCKETS = ["all", "lte15", "from15to30", "gt30"] as const;

export type CardioDurationBucket = (typeof CARDIO_DURATION_BUCKETS)[number];

export type CardioDurationBucketId = Exclude<CardioDurationBucket, "all">;

export const CARDIO_DURATION_BUCKET_LABEL: Record<CardioDurationBucket, string> = {
  all: "All",
  lte15: "≤15 min",
  from15to30: "15–30 min",
  gt30: ">30 min",
};

const CARDIO_DURATION_BUCKET_ORDER: readonly CardioDurationBucketId[] = [
  "lte15",
  "from15to30",
  "gt30",
];

const SHORT_SESSION_MAX_MINUTES = 15;
const MEDIUM_SESSION_MAX_MINUTES = 30;

/** Classify a session by logged duration. 15 min and 30 min stay in the shorter bucket. */
export function cardioDurationBucketForMinutes(durationMinutes: number): CardioDurationBucketId {
  if (durationMinutes <= SHORT_SESSION_MAX_MINUTES) {
    return "lte15";
  }
  if (durationMinutes <= MEDIUM_SESSION_MAX_MINUTES) {
    return "from15to30";
  }
  return "gt30";
}

/** All, plus each duration bucket that has at least one session in view. */
export function availableCardioDurationBuckets(
  points: readonly CardioSessionChartPoint[],
): CardioDurationBucket[] {
  const present = new Set(
    points.map((point) => cardioDurationBucketForMinutes(point.durationMinutes)),
  );
  const buckets: CardioDurationBucket[] = ["all"];
  for (const bucket of CARDIO_DURATION_BUCKET_ORDER) {
    if (present.has(bucket)) {
      buckets.push(bucket);
    }
  }
  return buckets;
}

/** Show the filter only when sessions in view fall into at least two duration buckets. */
export function cardioDurationBucketFilterVisible(
  points: readonly CardioSessionChartPoint[],
): boolean {
  return availableCardioDurationBuckets(points).length >= 3;
}

export function cardioChartPointsForDurationBucket(
  points: readonly CardioSessionChartPoint[],
  bucket: CardioDurationBucket,
): CardioSessionChartPoint[] {
  if (bucket === "all") {
    return [...points];
  }
  return points.filter(
    (point) => cardioDurationBucketForMinutes(point.durationMinutes) === bucket,
  );
}

/** Keep the selected bucket when it still has sessions; otherwise fall back to All. */
export function resolveCardioDurationBucket(
  selected: CardioDurationBucket,
  points: readonly CardioSessionChartPoint[],
): CardioDurationBucket {
  if (!cardioDurationBucketFilterVisible(points)) {
    return "all";
  }
  return availableCardioDurationBuckets(points).includes(selected) ? selected : "all";
}

/** Oldest session first, with derived speed and pace when distance is logged. */
export function buildCardioSessionChartPoints(
  rows: readonly CardioHistoryRow[],
): CardioSessionChartPoint[] {
  const rawPoints = rows.map((row) => {
    const distanceKm = row.distanceKm;
    const derived = derivedSpeedAndPace(row.durationSeconds, distanceKm);
    return {
      sessionId: row.sessionId,
      performedOn: row.performedOn.slice(0, 10),
      sessionCreatedAt: row.sessionCreatedAt,
      xKey: row.sessionCreatedAt,
      durationSeconds: row.durationSeconds,
      durationMinutes: row.durationMinutes,
      distanceKm,
      rpe: row.rpe,
      avgHeartRateBpm: row.avgHeartRateBpm,
      speedKmh: derived.speedKmh,
      paceMinPerKm: derived.paceMinPerKm,
    };
  });

  rawPoints.sort((left, right) => {
    const dateCompare = left.performedOn.localeCompare(right.performedOn);
    if (dateCompare !== 0) {
      return dateCompare;
    }
    return left.sessionCreatedAt.localeCompare(right.sessionCreatedAt);
  });

  const countsByPerformedOn = new Map<string, number>();
  for (const point of rawPoints) {
    countsByPerformedOn.set(
      point.performedOn,
      (countsByPerformedOn.get(point.performedOn) ?? 0) + 1,
    );
  }

  const includeYear = new Set(rawPoints.map((point) => point.performedOn.slice(0, 4))).size > 1;
  const dayCounter = new Map<string, number>();
  return rawPoints.map((point) => {
    const next = (dayCounter.get(point.performedOn) ?? 0) + 1;
    dayCounter.set(point.performedOn, next);
    const totalOnDay = countsByPerformedOn.get(point.performedOn) ?? 1;
    return {
      ...point,
      xTickLabel: buildChartAxisTickLabel(point.performedOn, next, totalOnDay, { includeYear }),
    };
  });
}

/** Duration is always available. Other metrics appear only when a session logged them. */
export function availableCardioChartMetrics(
  points: readonly CardioSessionChartPoint[],
): CardioChartMetric[] {
  const metrics: CardioChartMetric[] = ["duration"];
  if (points.some((point) => point.distanceKm != null)) {
    metrics.push("distance");
  }
  if (points.some((point) => point.avgHeartRateBpm != null)) {
    metrics.push("heartRate");
  }
  if (points.some((point) => point.rpe != null)) {
    metrics.push("rpe");
  }
  return metrics;
}

export function cardioChartMetricValue(
  point: CardioSessionChartPoint,
  metric: CardioChartMetric,
): number | null {
  if (metric === "duration") {
    return point.durationMinutes;
  }
  if (metric === "distance") {
    return point.distanceKm;
  }
  if (metric === "heartRate") {
    return point.avgHeartRateBpm;
  }
  return point.rpe;
}

/** Sessions that logged the selected metric, oldest first. */
export function cardioChartPointsForMetric(
  points: readonly CardioSessionChartPoint[],
  metric: CardioChartMetric,
): CardioSessionChartPoint[] {
  return points.filter((point) => cardioChartMetricValue(point, metric) != null);
}

export function formatCardioChartNumber(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return rounded.toFixed(2).replace(/\.?0+$/, "");
}

export function formatCardioPace(paceMinPerKm: number): string {
  const totalSeconds = Math.round(paceMinPerKm * 60);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")} min/km`;
}

export function formatCardioSpeed(speedKmh: number): string {
  return `${formatCardioChartNumber(speedKmh)} km/h`;
}

export function formatCardioChartMetricValue(metric: CardioChartMetric, value: number): string {
  if (metric === "duration") {
    return `${formatCardioChartNumber(value)} min`;
  }
  if (metric === "distance") {
    return `${formatCardioChartNumber(value)} km`;
  }
  if (metric === "heartRate") {
    return `${Math.round(value)} bpm`;
  }
  return String(Math.round(value));
}

export function cardioChartEmptyMessage(metric: CardioChartMetric): string {
  if (metric === "duration") {
    return "No cardio sessions in this range, so there is nothing to plot.";
  }
  if (metric === "distance") {
    return "No sessions with distance in this range, so there is nothing to plot.";
  }
  if (metric === "heartRate") {
    return "No sessions with average heart rate in this range, so there is nothing to plot.";
  }
  return "No sessions with RPE in this range, so there is nothing to plot.";
}

/** Last session versus the session before, for the metric on screen. */
export function buildCardioChartChangeSentence(
  points: readonly CardioSessionChartPoint[],
  metric: CardioChartMetric,
): string {
  const plotted = cardioChartPointsForMetric(points, metric);
  if (plotted.length === 0) {
    return "";
  }
  const last = plotted[plotted.length - 1];
  const lastValue = cardioChartMetricValue(last, metric);
  if (lastValue == null) {
    return "";
  }
  const lastText = formatCardioChartMetricValue(metric, lastValue);
  if (plotted.length === 1) {
    return `Last session: ${lastText}. Log another session to see the change.`;
  }
  const previous = plotted[plotted.length - 2];
  const previousValue = cardioChartMetricValue(previous, metric);
  if (previousValue == null) {
    return `Last session: ${lastText}.`;
  }
  return `Last session: ${lastText}, ${comparedWithPrevious(lastValue - previousValue, metric)}.`;
}

export function cardioChartTooltipLines(point: CardioSessionChartPoint): string[] {
  const lines = [`Duration: ${formatCardioDuration(point.durationSeconds)}`];
  if (point.distanceKm != null) {
    lines.push(`Distance: ${formatCardioChartNumber(point.distanceKm)} km`);
    if (point.speedKmh != null) {
      lines.push(`Speed: ${formatCardioSpeed(point.speedKmh)}`);
    }
    if (point.paceMinPerKm != null) {
      lines.push(`Pace: ${formatCardioPace(point.paceMinPerKm)}`);
    }
  }
  if (point.avgHeartRateBpm != null) {
    lines.push(`Average heart rate: ${point.avgHeartRateBpm} bpm`);
  }
  if (point.rpe != null) {
    lines.push(`RPE ${point.rpe}`);
  }
  return lines;
}

function derivedSpeedAndPace(
  durationSeconds: number,
  distanceKm: number | null,
): { speedKmh: number | null; paceMinPerKm: number | null } {
  if (distanceKm == null || distanceKm <= 0 || durationSeconds <= 0) {
    return { speedKmh: null, paceMinPerKm: null };
  }
  const hours = durationSeconds / 3600;
  const minutes = durationSeconds / 60;
  return {
    speedKmh: distanceKm / hours,
    paceMinPerKm: minutes / distanceKm,
  };
}

function comparedWithPrevious(delta: number, metric: CardioChartMetric): string {
  const threshold = metric === "heartRate" || metric === "rpe" ? 0.5 : 0.05;
  if (Math.abs(delta) < threshold) {
    return "the same as the session before";
  }
  const amount = formatCardioChartMetricValue(metric, Math.abs(delta));
  const direction = delta > 0 ? "more" : "less";
  return `${amount} ${direction} than the session before`;
}

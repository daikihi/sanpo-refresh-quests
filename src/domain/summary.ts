import { moodFromHappinessLevel } from "./palette";
import {
  CATEGORY_THEMES,
  REFRESH_CATEGORIES,
  type HappinessLevel,
  type MoodPoint,
  type RefreshCategory,
  type RefreshDaySession,
  type RefreshEvent,
} from "./types";

export interface CategoryBalanceItem {
  category: RefreshCategory;
  name: string;
  shortName: string;
  count: number;
  ratio: number;
  totalHappiness: number;
  averageHappiness: number;
  accentColor: string;
  baseColor: string;
}

export interface MoodTrajectoryPoint {
  eventId: string;
  label: string;
  icon: string;
  category: RefreshCategory;
  happinessLevel: HappinessLevel;
  mood: MoodPoint;
  timestamp: string;
}

export interface DaySummary {
  date: string;
  totalEvents: number;
  totalHappiness: number;
  averageHappiness: number;
  maxHappiness: HappinessLevel | 0;
  firstLevel: HappinessLevel | null;
  lastLevel: HappinessLevel | null;
  moodDelta: number;
  moodTrajectory: MoodTrajectoryPoint[];
  specialCount: number;
  specialEvents: RefreshEvent[];
  specialTagCounts: Record<string, number>;
  categoryBalance: CategoryBalanceItem[];
  activeCategoriesCount: number;
  dominantCategory: RefreshCategory | null;
  pinnedCount: number;
  harmonyLabel: string;
}

function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

function resolveHarmonyLabel(
  totalEvents: number,
  activeCategoriesCount: number,
  averageHappiness: number,
  firstLevel: HappinessLevel | null,
  lastLevel: HappinessLevel | null,
  moodDelta: number
): string {
  if (totalEvents === 0) return "これからのさんぽ";
  if (
    firstLevel !== null &&
    lastLevel !== null &&
    firstLevel <= 2 &&
    moodDelta >= 2
  ) {
    return "少しずつ晴れていった日";
  }
  if (
    firstLevel !== null &&
    lastLevel !== null &&
    firstLevel <= 2 &&
    moodDelta >= 1
  ) {
    return "少し軽くなったさんぽ";
  }
  if (activeCategoriesCount >= 4) return "彩りゆたかな1日";
  if (averageHappiness >= 4.2) return "きらきら満ちた日";
  if (averageHappiness <= 1.8) return "無理せずひと息つけた日";
  if (activeCategoriesCount >= 2) return "バランスのよい余白";
  if (averageHappiness >= 3) return "じっくり味わう日";
  return "ゆるやかに過ごした日";
}

export function summarizeDaySession(session: RefreshDaySession): DaySummary {
  const events = session.events;
  const totalEvents = events.length;

  const countsByCategory = new Map<
    RefreshCategory,
    { count: number; totalHappiness: number }
  >();
  for (const cat of REFRESH_CATEGORIES) {
    countsByCategory.set(cat, { count: 0, totalHappiness: 0 });
  }

  let totalHappiness = 0;
  let maxHappiness: HappinessLevel | 0 = 0;
  let pinnedCount = 0;
  const specialEvents: RefreshEvent[] = [];
  const specialTagCounts: Record<string, number> = {};
  const moodTrajectory: MoodTrajectoryPoint[] = [];

  for (const event of events) {
    totalHappiness += event.happinessLevel;
    if (event.happinessLevel > maxHappiness) {
      maxHappiness = event.happinessLevel;
    }
    if (event.location) {
      pinnedCount += 1;
    }

    moodTrajectory.push({
      eventId: event.id,
      label: event.label,
      icon: event.icon,
      category: event.category,
      happinessLevel: event.happinessLevel,
      mood: event.mood ?? moodFromHappinessLevel(event.happinessLevel),
      timestamp: event.timestamp,
    });

    const bucket = countsByCategory.get(event.category);
    if (bucket) {
      bucket.count += 1;
      bucket.totalHappiness += event.happinessLevel;
    }

    if (event.isSpecial) {
      specialEvents.push(event);
      const tagKey = event.specialTag?.trim() || "スペシャル";
      specialTagCounts[tagKey] = (specialTagCounts[tagKey] ?? 0) + 1;
    }
  }

  const firstLevel = totalEvents > 0 ? events[0].happinessLevel : null;
  const lastLevel =
    totalEvents > 0 ? events[totalEvents - 1].happinessLevel : null;
  const moodDelta =
    firstLevel !== null && lastLevel !== null ? lastLevel - firstLevel : 0;

  const averageHappiness =
    totalEvents > 0 ? roundToOneDecimal(totalHappiness / totalEvents) : 0;

  const categoryBalance: CategoryBalanceItem[] = REFRESH_CATEGORIES.map((cat) => {
    const theme = CATEGORY_THEMES[cat];
    const bucket = countsByCategory.get(cat) ?? { count: 0, totalHappiness: 0 };
    return {
      category: cat,
      name: theme.name,
      shortName: theme.shortName,
      count: bucket.count,
      ratio: totalEvents > 0 ? bucket.count / totalEvents : 0,
      totalHappiness: bucket.totalHappiness,
      averageHappiness:
        bucket.count > 0
          ? roundToOneDecimal(bucket.totalHappiness / bucket.count)
          : 0,
      accentColor: theme.accentHex,
      baseColor: theme.baseHex,
    };
  });

  const nonEmptyCategories = categoryBalance.filter((item) => item.count > 0);
  let dominantCategory: RefreshCategory | null = null;
  if (nonEmptyCategories.length > 0) {
    const sorted = [...nonEmptyCategories].sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return b.totalHappiness - a.totalHappiness;
    });
    dominantCategory = sorted[0].category;
  }

  return {
    date: session.date,
    totalEvents,
    totalHappiness,
    averageHappiness,
    maxHappiness,
    firstLevel,
    lastLevel,
    moodDelta,
    moodTrajectory,
    specialCount: specialEvents.length,
    specialEvents,
    specialTagCounts,
    categoryBalance,
    activeCategoriesCount: nonEmptyCategories.length,
    dominantCategory,
    pinnedCount,
    harmonyLabel: resolveHarmonyLabel(
      totalEvents,
      nonEmptyCategories.length,
      averageHappiness,
      firstLevel,
      lastLevel,
      moodDelta
    ),
  };
}

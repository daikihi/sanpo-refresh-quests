import { describe, expect, it } from "vitest";
import { summarizeDaySession } from "../src/domain/summary";
import type { RefreshDaySession } from "../src/domain/types";

describe("summarizeDaySession", () => {
  it("returns zeroed summary for an empty day session", () => {
    const emptySession: RefreshDaySession = {
      date: "2026-12-03",
      title: null,
      diary: null,
      highlightEventId: null,
      events: [],
      updatedAt: "2026-12-03T09:00:00.000Z",
    };

    const summary = summarizeDaySession(emptySession);
    expect(summary.totalEvents).toBe(0);
    expect(summary.totalHappiness).toBe(0);
    expect(summary.averageHappiness).toBe(0);
    expect(summary.maxHappiness).toBe(0);
    expect(summary.specialCount).toBe(0);
    expect(summary.dominantCategory).toBeNull();
    expect(summary.pinnedCount).toBe(0);
    expect(summary.harmonyLabel).toBe("これからのさんぽ");
  });

  it("calculates happiness totals, category balance, special tags, and pinned counts", () => {
    const session: RefreshDaySession = {
      date: "2026-12-03",
      title: "秋晴れの川辺さんぽ",
      diary: "とても気持ちよかった",
      highlightEventId: "evt-2",
      updatedAt: "2026-12-03T16:00:00.000Z",
      events: [
        {
          id: "evt-1",
          templateId: "core-sky-look",
          label: "空を見上げた",
          icon: "☁️",
          category: "nature",
          happinessLevel: 3,
          mood: null,
          timestamp: "2026-12-03T09:10:00.000Z",
          memo: null,
          isSpecial: false,
          specialTag: null,
          location: { lat: 35.68, lng: 139.76, placeLabel: "公園入口" },
        },
        {
          id: "evt-2",
          templateId: "cafe-sweets",
          label: "ごほうびスイーツ",
          icon: "🍰",
          category: "cafe",
          happinessLevel: 5,
          mood: null,
          timestamp: "2026-12-03T11:30:00.000Z",
          memo: "季節のタルト",
          isSpecial: true,
          specialTag: "今日のベスト",
          location: { lat: 35.681, lng: 139.762 },
        },
        {
          id: "evt-3",
          templateId: "nature-flower",
          label: "季節の花が咲いてた",
          icon: "🌼",
          category: "nature",
          happinessLevel: 4,
          mood: null,
          timestamp: "2026-12-03T13:00:00.000Z",
          memo: null,
          isSpecial: true,
          specialTag: "小さな発見",
          location: null,
        },
        {
          id: "evt-4",
          templateId: "city-alley",
          label: "初めての路地を探検",
          icon: "🗺️",
          category: "discovery",
          happinessLevel: 4,
          mood: null,
          timestamp: "2026-12-03T14:00:00.000Z",
          memo: null,
          isSpecial: false,
          specialTag: null,
          location: null,
        },
        {
          id: "evt-5",
          templateId: "core-bench-rest",
          label: "ベンチでひと息",
          icon: "🪑",
          category: "calm",
          happinessLevel: 5,
          mood: null,
          timestamp: "2026-12-03T15:00:00.000Z",
          memo: "夕日がきれい",
          isSpecial: true,
          specialTag: "今日のベスト",
          location: null,
        },
      ],
    };

    const summary = summarizeDaySession(session);
    expect(summary.totalEvents).toBe(5);
    expect(summary.totalHappiness).toBe(21);
    expect(summary.averageHappiness).toBe(4.2);
    expect(summary.maxHappiness).toBe(5);
    expect(summary.specialCount).toBe(3);
    expect(summary.specialTagCounts).toEqual({
      今日のベスト: 2,
      小さな発見: 1,
    });
    expect(summary.dominantCategory).toBe("nature");
    expect(summary.activeCategoriesCount).toBe(4);
    expect(summary.pinnedCount).toBe(2);
    expect(summary.harmonyLabel).toBe("彩りゆたかな1日");

    const natureItem = summary.categoryBalance.find(
      (c) => c.category === "nature"
    );
    expect(natureItem?.count).toBe(2);
    expect(natureItem?.ratio).toBeCloseTo(0.4);
    expect(natureItem?.averageHappiness).toBe(3.5);
  });

  it("tracks negative-to-refreshed mood progression chronologically", () => {
    const recoverySession: RefreshDaySession = {
      date: "2026-12-03",
      title: null,
      diary: null,
      highlightEventId: null,
      updatedAt: "2026-12-03T18:00:00.000Z",
      events: [
        {
          id: "r-1",
          templateId: "core-step-out",
          label: "とりあえず外に出た",
          icon: "🚪",
          category: "calm",
          happinessLevel: 1,
          mood: { valence: -0.7, arousal: -0.6 },
          timestamp: "2026-12-03T16:00:00.000Z",
          memo: "少し頭が重かった",
          isSpecial: false,
          specialTag: null,
          location: null,
        },
        {
          id: "r-2",
          templateId: "core-deep-breath",
          label: "きもちいい深呼吸",
          icon: "🌬️",
          category: "movement",
          happinessLevel: 2,
          mood: { valence: 0, arousal: 0 },
          timestamp: "2026-12-03T16:20:00.000Z",
          memo: null,
          isSpecial: false,
          specialTag: null,
          location: null,
        },
        {
          id: "r-3",
          templateId: "core-sky-look",
          label: "空を見上げた",
          icon: "☁️",
          category: "nature",
          happinessLevel: 4,
          mood: { valence: 0.7, arousal: -0.4 },
          timestamp: "2026-12-03T16:45:00.000Z",
          memo: "夕焼けで気持ちが軽くなった",
          isSpecial: true,
          specialTag: "今日のベスト",
          location: null,
        },
      ],
    };

    const summary = summarizeDaySession(recoverySession);
    expect(summary.firstLevel).toBe(1);
    expect(summary.lastLevel).toBe(4);
    expect(summary.moodDelta).toBe(3);
    expect(summary.moodTrajectory).toHaveLength(3);
    expect(summary.harmonyLabel).toBe("少しずつ晴れていった日");
  });
});

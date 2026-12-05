import { describe, expect, it } from "vitest";
import templatesData from "../src/data/templates.json";
import {
  buildDayRibbonGradient,
  getPastelPalette,
  happinessLevelFromMood,
  moodFromHappinessLevel,
  paletteToCssVars,
  resolveMoodDescriptor,
} from "../src/domain/palette";
import {
  OPTIONAL_PACK_IDS,
  REFRESH_CATEGORIES,
  clampHappinessLevel,
  isRefreshCategory,
  type HappinessLevel,
} from "../src/domain/types";

describe("pastel palette mapper", () => {
  it("produces distinct pastel surfaces and gradients across categories and happiness levels", () => {
    const level1 = getPastelPalette("nature", 1);
    const level5 = getPastelPalette("nature", 5);
    const cafeLevel3 = getPastelPalette("cafe", 3);

    expect(level1.surface).not.toBe(level5.surface);
    expect(level1.gradient).not.toBe(level5.gradient);
    expect(level1.moodLabel).toBe("もやもや");
    expect(level5.moodLabel).toBe("とびきり");
    expect(level5.gradient).toContain("56%");
    expect(cafeLevel3.surface).not.toBe(level1.surface);
  });

  it("clamps out-of-range happiness levels safely", () => {
    expect(clampHappinessLevel(0)).toBe(1);
    expect(clampHappinessLevel(-10)).toBe(1);
    expect(clampHappinessLevel(9)).toBe(5);
    expect(clampHappinessLevel(3.6)).toBe(4);
    expect(clampHappinessLevel(Number.NaN)).toBe(3);

    const clampedLow = getPastelPalette("calm", 0);
    const clampedHigh = getPastelPalette("calm", 99);
    expect(clampedLow.happinessLevel).toBe(1);
    expect(clampedHigh.happinessLevel).toBe(5);
  });

  it("generates CSS custom properties for every category and level", () => {
    for (const category of REFRESH_CATEGORIES) {
      for (const level of [1, 2, 3, 4, 5] as HappinessLevel[]) {
        const palette = getPastelPalette(category, level);
        const vars = paletteToCssVars(palette);
        expect(vars["--palette-surface"]).toMatch(/^hsl\(/);
        expect(vars["--palette-gradient"]).toContain("linear-gradient");
        expect(vars["--palette-text"]).toMatch(/^#/);
      }
    }
  });

  it("builds a ribbon gradient for empty, single, and multiple events", () => {
    const emptyRibbon = buildDayRibbonGradient([]);
    const singleRibbon = buildDayRibbonGradient([
      { category: "discovery", happinessLevel: 4 },
    ]);
    const multiRibbon = buildDayRibbonGradient([
      { category: "nature", happinessLevel: 2 },
      { category: "cafe", happinessLevel: 5 },
      { category: "connection", happinessLevel: 4 },
    ]);

    expect(emptyRibbon).toContain("linear-gradient(90deg");
    expect(singleRibbon).toContain("linear-gradient(");
    expect(multiRibbon).toContain("0%");
    expect(multiRibbon).toContain("50%");
    expect(multiRibbon).toContain("100%");
  });

  it("maps 2D mood points to distinct zones (irritated, gloomy, neutral, calm, bright)", () => {
    expect(resolveMoodDescriptor({ valence: -0.7, arousal: 0.7 }).zone).toBe(
      "irritated"
    );
    expect(resolveMoodDescriptor({ valence: -0.7, arousal: -0.6 }).zone).toBe(
      "gloomy"
    );
    expect(resolveMoodDescriptor({ valence: 0, arousal: 0 }).zone).toBe(
      "neutral"
    );
    expect(resolveMoodDescriptor({ valence: 0.6, arousal: -0.5 }).zone).toBe(
      "calm"
    );
    expect(resolveMoodDescriptor({ valence: 0.8, arousal: 0.7 }).zone).toBe(
      "bright"
    );

    expect(happinessLevelFromMood({ valence: -0.8, arousal: 0.5 })).toBe(1);
    expect(happinessLevelFromMood({ valence: 0, arousal: 0 })).toBe(2);
    expect(happinessLevelFromMood({ valence: 0.85, arousal: 0.6 })).toBe(5);
    expect(moodFromHappinessLevel(2)).toEqual({ valence: 0, arousal: 0 });
  });
});

describe("core & pack templates data", () => {
  it("contains 6-7 core templates, 6 standard packs (including escape & home), and valid scoped hints", () => {
    expect(templatesData.packs).toHaveLength(6);
    const packIds = templatesData.packs.map((p) => p.id);
    for (const expectedId of OPTIONAL_PACK_IDS) {
      expect(packIds).toContain(expectedId);
    }

    const coreTemplates = templatesData.templates.filter(
      (t) => t.packId === "core"
    );
    expect(coreTemplates.length).toBeGreaterThanOrEqual(6);
    expect(coreTemplates.length).toBeLessThanOrEqual(7);

    const escapeTemplates = templatesData.templates.filter(
      (t) => t.packId === "escape"
    );
    expect(escapeTemplates.length).toBeGreaterThanOrEqual(4);

    const homeTemplates = templatesData.templates.filter(
      (t) => t.packId === "home"
    );
    expect(homeTemplates.length).toBeGreaterThanOrEqual(6);

    for (const tpl of templatesData.templates) {
      expect(isRefreshCategory(tpl.category)).toBe(true);
      expect(tpl.defaultHappiness).toBeGreaterThanOrEqual(1);
      expect(tpl.defaultHappiness).toBeLessThanOrEqual(5);
    }

    expect(templatesData.hints.length).toBeGreaterThanOrEqual(8);
    expect(templatesData.hints.some((h) => h.scope === "escape")).toBe(true);
    expect(templatesData.hints.some((h) => h.scope === "home")).toBe(true);
    for (const hint of templatesData.hints) {
      expect(hint.label.trim().length).toBeGreaterThan(0);
      expect(hint.prompt.trim().length).toBeGreaterThan(0);
      expect(hint.icon.trim().length).toBeGreaterThan(0);
      expect(["escape", "home"]).toContain(hint.scope);
      expect(isRefreshCategory(hint.category)).toBe(true);
    }
  });
});

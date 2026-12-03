import {
  CATEGORY_THEMES,
  HAPPINESS_LABELS,
  clampHappinessLevel,
  type HappinessLevel,
  type PastelPalette,
  type RefreshCategory,
} from "./types";

interface LevelCurve {
  surfaceSaturation: number;
  surfaceLightness: number;
  strongSaturation: number;
  strongLightness: number;
  accentSaturation: number;
  accentLightness: number;
  borderSaturation: number;
  borderLightness: number;
  gradientAngle: number;
  glowAlpha: number;
}

const LEVEL_CURVES: Record<HappinessLevel, LevelCurve> = {
  // Lv.1 もやもや: quiet misty/cloudy desaturated pastel
  1: {
    surfaceSaturation: 14,
    surfaceLightness: 92,
    strongSaturation: 18,
    strongLightness: 86,
    accentSaturation: 22,
    accentLightness: 56,
    borderSaturation: 18,
    borderLightness: 72,
    gradientAngle: 145,
    glowAlpha: 0.12,
  },
  // Lv.2 ふつう: calm neutral soft pastel
  2: {
    surfaceSaturation: 34,
    surfaceLightness: 95,
    strongSaturation: 40,
    strongLightness: 90,
    accentSaturation: 42,
    accentLightness: 56,
    borderSaturation: 34,
    borderLightness: 73,
    gradientAngle: 135,
    glowAlpha: 0.16,
  },
  // Lv.3 すっきり: fresh clear pastel
  3: {
    surfaceSaturation: 56,
    surfaceLightness: 92,
    strongSaturation: 64,
    strongLightness: 86,
    accentSaturation: 58,
    accentLightness: 50,
    borderSaturation: 48,
    borderLightness: 64,
    gradientAngle: 125,
    glowAlpha: 0.22,
  },
  // Lv.4 ほっこり: warm luminous pastel
  4: {
    surfaceSaturation: 72,
    surfaceLightness: 90,
    strongSaturation: 78,
    strongLightness: 83,
    accentSaturation: 68,
    accentLightness: 46,
    borderSaturation: 54,
    borderLightness: 58,
    gradientAngle: 120,
    glowAlpha: 0.28,
  },
  // Lv.5 とびきり: radiant 3-stop sunlit pastel
  5: {
    surfaceSaturation: 84,
    surfaceLightness: 88,
    strongSaturation: 88,
    strongLightness: 80,
    accentSaturation: 74,
    accentLightness: 42,
    borderSaturation: 60,
    borderLightness: 52,
    gradientAngle: 115,
    glowAlpha: 0.34,
  },
};

function hsl(h: number, s: number, l: number): string {
  const normalizedHue = ((Math.round(h) % 360) + 360) % 360;
  return `hsl(${normalizedHue} ${Math.round(s)}% ${Math.round(l)}%)`;
}

function hsla(h: number, s: number, l: number, alpha: number): string {
  const normalizedHue = ((Math.round(h) % 360) + 360) % 360;
  return `hsl(${normalizedHue} ${Math.round(s)}% ${Math.round(l)}% / ${alpha.toFixed(2)})`;
}

/**
 * Pure function mapping (category, happinessLevel) -> soft pastel color palette & gradient.
 * Higher happinessLevel increases pastel chroma, deepens gradient contrast, and warms the glow
 * while keeping text contrast readable (>= 4.5:1) via category-matched dark ink.
 */
export function getPastelPalette(
  category: RefreshCategory,
  levelInput: number | HappinessLevel
): PastelPalette {
  const happinessLevel = clampHappinessLevel(levelInput);
  const theme = CATEGORY_THEMES[category];
  const curve = LEVEL_CURVES[happinessLevel];

  const surface = hsl(theme.hue, curve.surfaceSaturation, curve.surfaceLightness);
  const surfaceStrong = hsl(
    theme.secondaryHue,
    curve.strongSaturation,
    curve.strongLightness
  );
  const accent = hsl(theme.hue, curve.accentSaturation, curve.accentLightness);
  const border = hsl(theme.hue, curve.borderSaturation, curve.borderLightness);

  // Level 5 adds a third sunlit highlight stop for a celebratory pastel bloom
  const gradient =
    happinessLevel === 5
      ? `linear-gradient(${curve.gradientAngle}deg, ${surface} 0%, ${surfaceStrong} 56%, ${hsl(
          (theme.hue + theme.secondaryHue) / 2,
          curve.strongSaturation,
          curve.strongLightness - 3
        )} 100%)`
      : `linear-gradient(${curve.gradientAngle}deg, ${surface} 0%, ${surfaceStrong} 100%)`;

  const glowShadow = `0 ${4 + happinessLevel * 2}px ${14 + happinessLevel * 4}px ${hsla(
    theme.hue,
    curve.accentSaturation,
    curve.accentLightness,
    curve.glowAlpha
  )}`;

  return {
    category,
    happinessLevel,
    surface,
    surfaceStrong,
    accent,
    border,
    text: theme.inkHex,
    gradient,
    glowShadow,
    moodLabel: HAPPINESS_LABELS[happinessLevel],
  };
}

/**
 * Generates an inline CSS custom property map for binding palette colors to any component.
 */
export function paletteToCssVars(palette: PastelPalette): Record<string, string> {
  return {
    "--palette-surface": palette.surface,
    "--palette-surface-strong": palette.surfaceStrong,
    "--palette-accent": palette.accent,
    "--palette-border": palette.border,
    "--palette-text": palette.text,
    "--palette-gradient": palette.gradient,
    "--palette-glow": palette.glowShadow,
  };
}

/**
 * Computes a blended multi-stop pastel gradient representing a day's emotional color ribbon.
 */
export function buildDayRibbonGradient(
  events: ReadonlyArray<{ category: RefreshCategory; happinessLevel: HappinessLevel }>
): string {
  if (events.length === 0) {
    return "linear-gradient(90deg, hsl(42 40% 95%) 0%, hsl(152 38% 94%) 50%, hsl(204 40% 95%) 100%)";
  }
  if (events.length === 1) {
    return getPastelPalette(events[0].category, events[0].happinessLevel).gradient;
  }

  const sampled = events.slice(0, 8);
  const stops = sampled.map((event, idx) => {
    const palette = getPastelPalette(event.category, event.happinessLevel);
    const pct = Math.round((idx / (sampled.length - 1)) * 100);
    return `${palette.surfaceStrong} ${pct}%`;
  });

  return `linear-gradient(90deg, ${stops.join(", ")})`;
}

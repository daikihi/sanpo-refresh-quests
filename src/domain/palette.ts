import {
  CATEGORY_THEMES,
  HAPPINESS_LABELS,
  clampHappinessLevel,
  type HappinessLevel,
  type MoodDescriptor,
  type MoodPoint,
  type MoodZone,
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
  1: {
    surfaceSaturation: 12,
    surfaceLightness: 93,
    strongSaturation: 16,
    strongLightness: 88,
    accentSaturation: 20,
    accentLightness: 56,
    borderSaturation: 16,
    borderLightness: 77,
    gradientAngle: 145,
    glowAlpha: 0.08,
  },
  2: {
    surfaceSaturation: 20,
    surfaceLightness: 95,
    strongSaturation: 24,
    strongLightness: 91,
    accentSaturation: 28,
    accentLightness: 54,
    borderSaturation: 22,
    borderLightness: 80,
    gradientAngle: 135,
    glowAlpha: 0.09,
  },
  3: {
    surfaceSaturation: 30,
    surfaceLightness: 94,
    strongSaturation: 36,
    strongLightness: 89,
    accentSaturation: 38,
    accentLightness: 50,
    borderSaturation: 30,
    borderLightness: 74,
    gradientAngle: 130,
    glowAlpha: 0.11,
  },
  4: {
    surfaceSaturation: 40,
    surfaceLightness: 93,
    strongSaturation: 46,
    strongLightness: 87,
    accentSaturation: 46,
    accentLightness: 46,
    borderSaturation: 38,
    borderLightness: 69,
    gradientAngle: 125,
    glowAlpha: 0.13,
  },
  5: {
    surfaceSaturation: 50,
    surfaceLightness: 91,
    strongSaturation: 56,
    strongLightness: 84,
    accentSaturation: 52,
    accentLightness: 43,
    borderSaturation: 44,
    borderLightness: 64,
    gradientAngle: 120,
    glowAlpha: 0.15,
  },
};

export const MOOD_PRESETS: ReadonlyArray<{
  zone: MoodZone;
  label: string;
  shortLabel: string;
  icon: string;
  point: MoodPoint;
}> = [
  {
    zone: "irritated",
    label: "イライラ・焦り",
    shortLabel: "イライラ",
    icon: "⚡",
    point: { valence: -0.68, arousal: 0.65 },
  },
  {
    zone: "gloomy",
    label: "憂鬱・ぐったり",
    shortLabel: "憂鬱",
    icon: "🌧️",
    point: { valence: -0.68, arousal: -0.62 },
  },
  {
    zone: "neutral",
    label: "ふつう",
    shortLabel: "ふつう",
    icon: "⛅",
    point: { valence: 0, arousal: 0 },
  },
  {
    zone: "calm",
    label: "ほっと・穏やか",
    shortLabel: "ほっと",
    icon: "🌿",
    point: { valence: 0.66, arousal: -0.58 },
  },
  {
    zone: "bright",
    label: "すっきり・軽やか",
    shortLabel: "すっきり",
    icon: "☀️",
    point: { valence: 0.72, arousal: 0.64 },
  },
];

const MOOD_ZONE_STYLES: Record<
  MoodZone,
  {
    label: string;
    shortLabel: string;
    icon: string;
    surface: string;
    surfaceStrong: string;
    accent: string;
    border: string;
    text: string;
  }
> = {
  irritated: {
    label: "イライラ・焦り",
    shortLabel: "イライラ",
    icon: "⚡",
    surface: "#f5e7e4",
    surfaceStrong: "#ebd4cf",
    accent: "#b8766d",
    border: "#d8b4ae",
    text: "#492925",
  },
  gloomy: {
    label: "憂鬱・ぐったり",
    shortLabel: "憂鬱",
    icon: "🌧️",
    surface: "#e7edf3",
    surfaceStrong: "#d6e0ea",
    accent: "#6e869e",
    border: "#b3c2d1",
    text: "#253445",
  },
  neutral: {
    label: "ふつう",
    shortLabel: "ふつう",
    icon: "⛅",
    surface: "#f3efe8",
    surfaceStrong: "#eae4d9",
    accent: "#8e8476",
    border: "#cfc6b8",
    text: "#35312c",
  },
  calm: {
    label: "ほっと・穏やか",
    shortLabel: "ほっと",
    icon: "🌿",
    surface: "#e6f0ea",
    surfaceStrong: "#d4e5db",
    accent: "#52826c",
    border: "#a9c7b8",
    text: "#1f392d",
  },
  bright: {
    label: "すっきり・軽やか",
    shortLabel: "すっきり",
    icon: "☀️",
    surface: "#f7ede0",
    surfaceStrong: "#f0dfc7",
    accent: "#c08949",
    border: "#dbbe97",
    text: "#473014",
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

export function clampMoodAxis(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(-1, Math.min(1, Math.round(n * 100) / 100));
}

export function normalizeMoodPoint(raw: unknown): MoodPoint | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (obj.valence === undefined || obj.arousal === undefined) return null;
  const v = Number(obj.valence);
  const a = Number(obj.arousal);
  if (!Number.isFinite(v) || !Number.isFinite(a)) return null;
  return {
    valence: clampMoodAxis(v),
    arousal: clampMoodAxis(a),
  };
}

export function moodFromHappinessLevel(levelInput: number | HappinessLevel): MoodPoint {
  const level = clampHappinessLevel(levelInput);
  switch (level) {
    case 1:
      return { valence: -0.68, arousal: -0.5 };
    case 2:
      return { valence: 0, arousal: 0 };
    case 3:
      return { valence: 0.48, arousal: -0.25 };
    case 4:
      return { valence: 0.65, arousal: 0.35 };
    case 5:
      return { valence: 0.88, arousal: 0.72 };
  }
}

export function happinessLevelFromMood(mood: MoodPoint): HappinessLevel {
  const v = clampMoodAxis(mood.valence);
  if (v <= -0.32) return 1;
  if (v < 0.22) return 2;
  if (v < 0.52) return 3;
  if (v < 0.78) return 4;
  return 5;
}

export function resolveMoodZone(mood: MoodPoint): MoodZone {
  const v = clampMoodAxis(mood.valence);
  const a = clampMoodAxis(mood.arousal);
  const dist = Math.hypot(v, a);
  if (dist < 0.28) return "neutral";
  if (v < 0 && a >= 0) return "irritated";
  if (v < 0 && a < 0) return "gloomy";
  if (v >= 0 && a < 0) return "calm";
  return "bright";
}

export function resolveMoodDescriptor(
  mood: MoodPoint | null | undefined,
  fallbackLevel: HappinessLevel = 2
): MoodDescriptor {
  const effectiveMood = mood ?? moodFromHappinessLevel(fallbackLevel);
  const zone = resolveMoodZone(effectiveMood);
  const base = MOOD_ZONE_STYLES[zone];

  // Slightly deeper label for radiant far top-right
  const isSparkle =
    zone === "bright" &&
    effectiveMood.valence >= 0.75 &&
    effectiveMood.arousal >= 0.55;

  return {
    zone,
    label: isSparkle ? "とびきり・わくわく" : base.label,
    shortLabel: isSparkle ? "とびきり" : base.shortLabel,
    icon: isSparkle ? "✨" : base.icon,
    surface: base.surface,
    accent: base.accent,
    border: base.border,
    text: base.text,
    gradient: `linear-gradient(135deg, ${base.surface} 0%, ${base.surfaceStrong} 100%)`,
  };
}

export function moodToCssVars(descriptor: MoodDescriptor): Record<string, string> {
  return {
    "--mood-surface": descriptor.surface,
    "--mood-accent": descriptor.accent,
    "--mood-border": descriptor.border,
    "--mood-text": descriptor.text,
    "--mood-gradient": descriptor.gradient,
  };
}

/**
 * Pure function mapping (category, happinessLevel) -> cohesive muted pastel palette.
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

  const gradient =
    happinessLevel === 5
      ? `linear-gradient(${curve.gradientAngle}deg, ${surface} 0%, ${surfaceStrong} 56%, ${hsl(
          (theme.hue + theme.secondaryHue) / 2,
          curve.strongSaturation,
          curve.strongLightness - 3
        )} 100%)`
      : `linear-gradient(${curve.gradientAngle}deg, ${surface} 0%, ${surfaceStrong} 100%)`;

  const glowShadow = `0 ${3 + happinessLevel}px ${10 + happinessLevel * 2}px ${hsla(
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
 * Computes a calm, harmonized multi-stop mood ribbon gradient across the day's events.
 */
export function buildDayRibbonGradient(
  events: ReadonlyArray<{
    category: RefreshCategory;
    happinessLevel: HappinessLevel;
    mood?: MoodPoint | null;
  }>
): string {
  if (events.length === 0) {
    return "linear-gradient(90deg, #eae5dc 0%, #e4ece7 50%, #efe8dc 100%)";
  }
  if (events.length === 1) {
    return resolveMoodDescriptor(events[0].mood, events[0].happinessLevel)
      .gradient;
  }

  const sampled = events.slice(0, 8);
  const stops = sampled.map((event, idx) => {
    const desc = resolveMoodDescriptor(event.mood, event.happinessLevel);
    const pct = Math.round((idx / (sampled.length - 1)) * 100);
    return `${desc.border} ${pct}%`;
  });

  return `linear-gradient(90deg, ${stops.join(", ")})`;
}

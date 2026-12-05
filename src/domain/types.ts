export type RefreshCategory =
  | "nature"
  | "cafe"
  | "discovery"
  | "movement"
  | "connection"
  | "calm";

export type HappinessLevel = 1 | 2 | 3 | 4 | 5;

export type MoodZone = "irritated" | "gloomy" | "neutral" | "calm" | "bright";

export interface MoodPoint {
  /** -1 (heavy / negative) to +1 (refreshed / positive) */
  valence: number;
  /** -1 (quiet / low energy) to +1 (activated / high energy) */
  arousal: number;
}

export interface MoodDescriptor {
  zone: MoodZone;
  label: string;
  shortLabel: string;
  icon: string;
  surface: string;
  accent: string;
  border: string;
  text: string;
  gradient: string;
}

export type TemplatePackId =
  | "core"
  | "escape"
  | "home"
  | "morning"
  | "cafe"
  | "nature"
  | "city";

export type OptionalPackId = Exclude<TemplatePackId, "core">;

export interface TemplatePackMeta {
  id: OptionalPackId;
  name: string;
  description: string;
  icon: string;
}

export interface RefreshTemplate {
  id: string;
  label: string;
  icon: string;
  category: RefreshCategory;
  packId: TemplatePackId | "custom";
  defaultHappiness: HappinessLevel;
  isCustom?: boolean;
}

export type RefreshHintScope = "escape" | "home";

export interface RefreshHint {
  id: string;
  label: string;
  prompt: string;
  icon: string;
  category: RefreshCategory;
  scope: RefreshHintScope;
}

export interface GeoPoint {
  lat: number;
  lng: number;
  placeLabel?: string | null;
}

export interface RefreshEvent {
  id: string;
  templateId: string | null;
  label: string;
  icon: string;
  category: RefreshCategory;
  happinessLevel: HappinessLevel;
  mood: MoodPoint | null;
  timestamp: string;
  memo: string | null;
  isSpecial: boolean;
  specialTag: string | null;
  location: GeoPoint | null;
}

export interface RefreshDaySession {
  date: string;
  title: string | null;
  diary: string | null;
  highlightEventId: string | null;
  events: RefreshEvent[];
  updatedAt: string;
}

export interface StoreSettings {
  enabledPacks: Record<OptionalPackId, boolean>;
  customTemplates: RefreshTemplate[];
  specialTagPresets: string[];
}

export interface PersistedState {
  schemaVersion: number;
  sessions: Record<string, RefreshDaySession>;
  settings: StoreSettings;
}

export interface CategoryTheme {
  category: RefreshCategory;
  name: string;
  shortName: string;
  description: string;
  hue: number;
  secondaryHue: number;
  baseHex: string;
  accentHex: string;
  inkHex: string;
}

export interface PastelPalette {
  category: RefreshCategory;
  happinessLevel: HappinessLevel;
  surface: string;
  surfaceStrong: string;
  accent: string;
  border: string;
  text: string;
  gradient: string;
  glowShadow: string;
  moodLabel: string;
}

export const REFRESH_CATEGORIES: readonly RefreshCategory[] = [
  "nature",
  "cafe",
  "discovery",
  "movement",
  "connection",
  "calm",
] as const;

export const OPTIONAL_PACK_IDS: readonly OptionalPackId[] = [
  "escape",
  "home",
  "morning",
  "cafe",
  "nature",
  "city",
] as const;

export const HAPPINESS_LABELS: Record<HappinessLevel, string> = {
  1: "もやもや",
  2: "ふつう",
  3: "すっきり",
  4: "ほっこり",
  5: "とびきり",
};

export const MOOD_ICONS: Record<HappinessLevel, string> = {
  1: "☁️",
  2: "⛅",
  3: "🌤️",
  4: "☀️",
  5: "✨",
};

export const CATEGORY_THEMES: Record<RefreshCategory, CategoryTheme> = {
  nature: {
    category: "nature",
    name: "自然・そら",
    shortName: "自然",
    description: "風や木漏れ日、季節の草花にふれるひととき",
    hue: 152,
    secondaryHue: 164,
    baseHex: "#e8f1ec",
    accentHex: "#5d8c75",
    inkHex: "#24362d",
  },
  cafe: {
    category: "cafe",
    name: "カフェ・ごはん・晩酌",
    shortName: "食・カフェ",
    description: "コーヒーや甘いもの、トースト・晩ごはん・晩酌の口福なひととき",
    hue: 28,
    secondaryHue: 36,
    baseHex: "#f4ebe1",
    accentHex: "#b5835a",
    inkHex: "#3d2c20",
  },
  discovery: {
    category: "discovery",
    name: "発見・寄り道",
    shortName: "発見",
    description: "路地裏や小さな雑貨、新しい景色との出会い",
    hue: 256,
    secondaryHue: 268,
    baseHex: "#eeebf5",
    accentHex: "#7e72a6",
    inkHex: "#2e293d",
  },
  movement: {
    category: "movement",
    name: "からだ・深呼吸",
    shortName: "からだ",
    description: "軽やかな足どりやストレッチ、気持ちいい深呼吸",
    hue: 204,
    secondaryHue: 194,
    baseHex: "#e7eff4",
    accentHex: "#5f85a0",
    inkHex: "#22323e",
  },
  connection: {
    category: "connection",
    name: "ひと・どうぶつ",
    shortName: "ふれあい",
    description: "あいさつや猫との遭遇、心があたたまる瞬間",
    hue: 350,
    secondaryHue: 8,
    baseHex: "#f4e9ec",
    accentHex: "#b27683",
    inkHex: "#3e272c",
  },
  calm: {
    category: "calm",
    name: "ひと息・余白",
    shortName: "ひと息",
    description: "ベンチでぼーっとしたり、音楽と静けさを味わう時間",
    hue: 42,
    secondaryHue: 34,
    baseHex: "#f3efe2",
    accentHex: "#a39062",
    inkHex: "#383121",
  },
};

export const DEFAULT_SPECIAL_TAG_PRESETS: readonly string[] = [
  "今日のベスト",
  "また来たい",
  "小さな発見",
  "ごほうび",
  "季節の記憶",
] as const;

export function isRefreshCategory(value: unknown): value is RefreshCategory {
  return (
    typeof value === "string" &&
    (REFRESH_CATEGORIES as readonly string[]).includes(value)
  );
}

export function clampHappinessLevel(value: unknown): HappinessLevel {
  const num = typeof value === "number" ? Math.round(value) : Number(value);
  if (!Number.isFinite(num)) return 3;
  if (num <= 1) return 1;
  if (num >= 5) return 5;
  return num as HappinessLevel;
}

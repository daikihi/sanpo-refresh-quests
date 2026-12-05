import templatesJson from "../data/templates.json";
import {
  happinessLevelFromMood,
  moodFromHappinessLevel,
  normalizeMoodPoint,
} from "../domain/palette";
import {
  DEFAULT_SPECIAL_TAG_PRESETS,
  OPTIONAL_PACK_IDS,
  clampHappinessLevel,
  isRefreshCategory,
  type GeoPoint,
  type HappinessLevel,
  type MoodPoint,
  type OptionalPackId,
  type PersistedState,
  type RefreshCategory,
  type RefreshDaySession,
  type RefreshEvent,
  type RefreshHint,
  type RefreshTemplate,
  type StoreSettings,
  type TemplatePackMeta,
} from "../domain/types";

export const STORAGE_KEY = "sanpo-refresh-quests:state:v1";
export const CURRENT_SCHEMA_VERSION = 2;

export const TEMPLATE_PACKS: readonly TemplatePackMeta[] =
  templatesJson.packs as TemplatePackMeta[];

export const BUILTIN_TEMPLATES: readonly RefreshTemplate[] =
  templatesJson.templates as RefreshTemplate[];

export const ESCAPE_HINTS: readonly RefreshHint[] =
  templatesJson.hints as RefreshHint[];

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface AddEventInput {
  templateId?: string | null;
  label: string;
  icon: string;
  category: RefreshCategory;
  happinessLevel?: HappinessLevel;
  mood?: MoodPoint | null;
  timestamp?: string;
  memo?: string | null;
  isSpecial?: boolean;
  specialTag?: string | null;
  location?: GeoPoint | null;
}

export interface UpdateEventPatch {
  label?: string;
  icon?: string;
  category?: RefreshCategory;
  happinessLevel?: HappinessLevel;
  mood?: MoodPoint | null;
  timestamp?: string;
  memo?: string | null;
  isSpecial?: boolean;
  specialTag?: string | null;
  location?: GeoPoint | null;
}

export interface AddCustomTemplateInput {
  label: string;
  icon: string;
  category: RefreshCategory;
  defaultHappiness?: HappinessLevel;
}

export function getTodayDateKey(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function createId(prefix: string): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  const randomPart = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${randomPart}`;
}

export function createDefaultSettings(): StoreSettings {
  return {
    enabledPacks: {
      escape: true,
      home: true,
      morning: true,
      cafe: true,
      nature: true,
      city: false,
    },
    customTemplates: [],
    specialTagPresets: [...DEFAULT_SPECIAL_TAG_PRESETS],
  };
}

export function createEmptyDaySession(
  date: string,
  nowIso: string = new Date().toISOString()
): RefreshDaySession {
  return {
    date,
    title: null,
    diary: null,
    highlightEventId: null,
    events: [],
    updatedAt: nowIso,
  };
}

export function createInitialState(): PersistedState {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    sessions: {},
    settings: createDefaultSettings(),
  };
}

function asNullableString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function migrateGeoPoint(raw: unknown): GeoPoint | null {
  if (!raw || typeof raw !== "object") return null;
  const candidate = raw as Record<string, unknown>;
  const lat = Number(candidate.lat);
  const lng = Number(candidate.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return {
    lat,
    lng,
    placeLabel: asNullableString(candidate.placeLabel),
  };
}

function migrateEvent(raw: unknown, fallbackDate: string): RefreshEvent | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;

  const label =
    typeof record.label === "string" && record.label.trim().length > 0
      ? record.label.trim()
      : "小さなリフレッシュ";
  const icon =
    typeof record.icon === "string" && record.icon.trim().length > 0
      ? record.icon.trim()
      : "✨";
  const category: RefreshCategory = isRefreshCategory(record.category)
    ? record.category
    : "calm";
  const normalizedMood = normalizeMoodPoint(record.mood);
  const happinessLevel =
    record.happinessLevel !== undefined
      ? clampHappinessLevel(record.happinessLevel)
      : normalizedMood
        ? happinessLevelFromMood(normalizedMood)
        : 2;
  const mood = normalizedMood ?? moodFromHappinessLevel(happinessLevel);
  const timestamp =
    typeof record.timestamp === "string" && !Number.isNaN(Date.parse(record.timestamp))
      ? record.timestamp
      : `${fallbackDate}T12:00:00.000Z`;
  const specialTag = asNullableString(record.specialTag);
  const isSpecial = Boolean(record.isSpecial) || specialTag !== null;

  return {
    id:
      typeof record.id === "string" && record.id.trim().length > 0
        ? record.id
        : createId("evt"),
    templateId: asNullableString(record.templateId),
    label,
    icon,
    category,
    happinessLevel,
    mood,
    timestamp,
    memo: asNullableString(record.memo),
    isSpecial,
    specialTag,
    location: migrateGeoPoint(record.location),
  };
}

function migrateSession(
  raw: unknown,
  fallbackDate: string
): RefreshDaySession | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const date =
    typeof record.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(record.date)
      ? record.date
      : fallbackDate;

  const rawEvents = Array.isArray(record.events) ? record.events : [];
  const events: RefreshEvent[] = [];
  for (const item of rawEvents) {
    const migrated = migrateEvent(item, date);
    if (migrated) events.push(migrated);
  }
  events.sort((a, b) => a.timestamp.localeCompare(b.timestamp));

  const candidateHighlight = asNullableString(record.highlightEventId);
  const highlightEventId =
    candidateHighlight && events.some((e) => e.id === candidateHighlight)
      ? candidateHighlight
      : null;

  const updatedAt =
    typeof record.updatedAt === "string" && !Number.isNaN(Date.parse(record.updatedAt))
      ? record.updatedAt
      : new Date().toISOString();

  return {
    date,
    title: asNullableString(record.title),
    diary: asNullableString(record.diary),
    highlightEventId,
    events,
    updatedAt,
  };
}

function migrateCustomTemplate(raw: unknown): RefreshTemplate | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const label = asNullableString(record.label);
  if (!label) return null;

  return {
    id:
      typeof record.id === "string" && record.id.trim().length > 0
        ? record.id
        : createId("custom"),
    label,
    icon: asNullableString(record.icon) ?? "🌸",
    category: isRefreshCategory(record.category) ? record.category : "calm",
    packId: "custom",
    defaultHappiness: clampHappinessLevel(record.defaultHappiness ?? 3),
    isCustom: true,
  };
}

function migrateSettings(raw: unknown): StoreSettings {
  const defaults = createDefaultSettings();
  if (!raw || typeof raw !== "object") return defaults;
  const record = raw as Record<string, unknown>;

  const rawPacks =
    record.enabledPacks && typeof record.enabledPacks === "object"
      ? (record.enabledPacks as Record<string, unknown>)
      : {};

  const enabledPacks: Record<OptionalPackId, boolean> = {
    ...defaults.enabledPacks,
  };
  for (const packId of OPTIONAL_PACK_IDS) {
    if (typeof rawPacks[packId] === "boolean") {
      enabledPacks[packId] = rawPacks[packId] as boolean;
    }
  }

  const rawCustom = Array.isArray(record.customTemplates)
    ? record.customTemplates
    : [];
  const customTemplates: RefreshTemplate[] = [];
  for (const item of rawCustom) {
    const migrated = migrateCustomTemplate(item);
    if (migrated) customTemplates.push(migrated);
  }

  const rawPresets = Array.isArray(record.specialTagPresets)
    ? record.specialTagPresets
        .map((v) => asNullableString(v))
        .filter((v): v is string => v !== null)
    : [];

  return {
    enabledPacks,
    customTemplates,
    specialTagPresets:
      rawPresets.length > 0 ? rawPresets : [...DEFAULT_SPECIAL_TAG_PRESETS],
  };
}

/**
 * Safely migrates any legacy or partial JSON object into a valid v2 PersistedState
 * with nullable fields normalized to `null`.
 */
export function migratePersistedState(raw: unknown): PersistedState {
  if (!raw || typeof raw !== "object") {
    return createInitialState();
  }
  const record = raw as Record<string, unknown>;
  const sessions: Record<string, RefreshDaySession> = {};

  if (Array.isArray(record.sessions)) {
    for (const item of record.sessions) {
      const migrated = migrateSession(item, getTodayDateKey());
      if (migrated) {
        sessions[migrated.date] = migrated;
      }
    }
  } else if (record.sessions && typeof record.sessions === "object") {
    for (const [dateKey, value] of Object.entries(
      record.sessions as Record<string, unknown>
    )) {
      const fallback = /^\d{4}-\d{2}-\d{2}$/.test(dateKey)
        ? dateKey
        : getTodayDateKey();
      const migrated = migrateSession(value, fallback);
      if (migrated) {
        sessions[migrated.date] = migrated;
      }
    }
  }

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    sessions,
    settings: migrateSettings(record.settings),
  };
}

function resolveDefaultStorage(): StorageLike | null {
  try {
    if (typeof globalThis !== "undefined" && "localStorage" in globalThis) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadState(
  storage: StorageLike | null = resolveDefaultStorage()
): PersistedState {
  if (!storage) return createInitialState();
  try {
    const serialized = storage.getItem(STORAGE_KEY);
    if (!serialized) return createInitialState();
    const parsed: unknown = JSON.parse(serialized);
    return migratePersistedState(parsed);
  } catch {
    return createInitialState();
  }
}

export function saveState(
  state: PersistedState,
  storage: StorageLike | null = resolveDefaultStorage()
): void {
  if (!storage) return;
  const normalized: PersistedState = {
    ...state,
    schemaVersion: CURRENT_SCHEMA_VERSION,
  };
  storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
}

export function getOrCreateSession(
  state: PersistedState,
  date: string
): RefreshDaySession {
  return state.sessions[date] ?? createEmptyDaySession(date);
}

export function getSessionDates(state: PersistedState): string[] {
  return Object.keys(state.sessions).sort((a, b) => b.localeCompare(a));
}

export function addEventToSession(
  state: PersistedState,
  date: string,
  input: AddEventInput
): { state: PersistedState; event: RefreshEvent } {
  const nowIso = new Date().toISOString();
  const session = getOrCreateSession(state, date);
  const specialTag = asNullableString(input.specialTag);
  const isSpecial = Boolean(input.isSpecial) || specialTag !== null;

  const normalizedMood = normalizeMoodPoint(input.mood);
  const happinessLevel =
    input.happinessLevel !== undefined
      ? clampHappinessLevel(input.happinessLevel)
      : normalizedMood
        ? happinessLevelFromMood(normalizedMood)
        : 2;
  const mood = normalizedMood ?? moodFromHappinessLevel(happinessLevel);

  const event: RefreshEvent = {
    id: createId("evt"),
    templateId: asNullableString(input.templateId),
    label: input.label.trim() || "小さなリフレッシュ",
    icon: input.icon.trim() || "✨",
    category: input.category,
    happinessLevel,
    mood,
    timestamp: input.timestamp ?? nowIso,
    memo: asNullableString(input.memo),
    isSpecial,
    specialTag,
    location: input.location
      ? {
          lat: input.location.lat,
          lng: input.location.lng,
          placeLabel: asNullableString(input.location.placeLabel),
        }
      : null,
  };

  const nextEvents = [...session.events, event].sort((a, b) =>
    a.timestamp.localeCompare(b.timestamp)
  );

  const nextSession: RefreshDaySession = {
    ...session,
    events: nextEvents,
    updatedAt: nowIso,
  };

  return {
    event,
    state: {
      ...state,
      sessions: {
        ...state.sessions,
        [date]: nextSession,
      },
    },
  };
}

export function updateEventInSession(
  state: PersistedState,
  date: string,
  eventId: string,
  patch: UpdateEventPatch
): PersistedState {
  const session = state.sessions[date];
  if (!session) return state;

  let found = false;
  const nextEvents = session.events
    .map((event) => {
      if (event.id !== eventId) return event;
      found = true;

      const nextSpecialTag =
        patch.specialTag !== undefined
          ? asNullableString(patch.specialTag)
          : event.specialTag;
      const nextIsSpecial =
        patch.isSpecial !== undefined
          ? patch.isSpecial
          : nextSpecialTag !== null
            ? true
            : event.isSpecial;

      const nextMood =
        patch.mood !== undefined
          ? normalizeMoodPoint(patch.mood) ??
            moodFromHappinessLevel(
              patch.happinessLevel ?? event.happinessLevel
            )
          : patch.happinessLevel !== undefined
            ? moodFromHappinessLevel(patch.happinessLevel)
            : event.mood;
      const nextHappiness =
        patch.happinessLevel !== undefined
          ? clampHappinessLevel(patch.happinessLevel)
          : patch.mood !== undefined && nextMood
            ? happinessLevelFromMood(nextMood)
            : event.happinessLevel;

      return {
        ...event,
        label:
          patch.label !== undefined
            ? patch.label.trim() || event.label
            : event.label,
        icon:
          patch.icon !== undefined
            ? patch.icon.trim() || event.icon
            : event.icon,
        category: patch.category ?? event.category,
        happinessLevel: nextHappiness,
        mood: nextMood,
        timestamp: patch.timestamp ?? event.timestamp,
        memo: patch.memo !== undefined ? asNullableString(patch.memo) : event.memo,
        isSpecial: nextIsSpecial,
        specialTag: nextIsSpecial ? nextSpecialTag : null,
        location:
          patch.location !== undefined
            ? patch.location
              ? {
                  lat: patch.location.lat,
                  lng: patch.location.lng,
                  placeLabel: asNullableString(patch.location.placeLabel),
                }
              : null
            : event.location,
      };
    })
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp));

  if (!found) return state;

  return {
    ...state,
    sessions: {
      ...state.sessions,
      [date]: {
        ...session,
        events: nextEvents,
        updatedAt: new Date().toISOString(),
      },
    },
  };
}

export function deleteEventFromSession(
  state: PersistedState,
  date: string,
  eventId: string
): PersistedState {
  const session = state.sessions[date];
  if (!session) return state;

  const nextEvents = session.events.filter((e) => e.id !== eventId);
  if (nextEvents.length === session.events.length) return state;

  return {
    ...state,
    sessions: {
      ...state.sessions,
      [date]: {
        ...session,
        events: nextEvents,
        highlightEventId:
          session.highlightEventId === eventId ? null : session.highlightEventId,
        updatedAt: new Date().toISOString(),
      },
    },
  };
}

export function updateSessionReflection(
  state: PersistedState,
  date: string,
  patch: {
    title?: string | null;
    diary?: string | null;
    highlightEventId?: string | null;
  }
): PersistedState {
  const session = getOrCreateSession(state, date);

  let highlightEventId = session.highlightEventId;
  if (patch.highlightEventId !== undefined) {
    const candidate = asNullableString(patch.highlightEventId);
    highlightEventId =
      candidate && session.events.some((e) => e.id === candidate)
        ? candidate
        : null;
  }

  return {
    ...state,
    sessions: {
      ...state.sessions,
      [date]: {
        ...session,
        title:
          patch.title !== undefined
            ? asNullableString(patch.title)
            : session.title,
        diary:
          patch.diary !== undefined
            ? asNullableString(patch.diary)
            : session.diary,
        highlightEventId,
        updatedAt: new Date().toISOString(),
      },
    },
  };
}

export function togglePackEnabled(
  state: PersistedState,
  packId: OptionalPackId,
  enabled?: boolean
): PersistedState {
  const nextEnabled =
    enabled !== undefined ? enabled : !state.settings.enabledPacks[packId];
  return {
    ...state,
    settings: {
      ...state.settings,
      enabledPacks: {
        ...state.settings.enabledPacks,
        [packId]: nextEnabled,
      },
    },
  };
}

export function addCustomTemplate(
  state: PersistedState,
  input: AddCustomTemplateInput
): { state: PersistedState; template: RefreshTemplate } {
  const template: RefreshTemplate = {
    id: createId("custom"),
    label: input.label.trim() || "マイリフレッシュ",
    icon: input.icon.trim() || "🌸",
    category: input.category,
    packId: "custom",
    defaultHappiness: clampHappinessLevel(input.defaultHappiness ?? 3),
    isCustom: true,
  };

  return {
    template,
    state: {
      ...state,
      settings: {
        ...state.settings,
        customTemplates: [...state.settings.customTemplates, template],
      },
    },
  };
}

export function deleteCustomTemplate(
  state: PersistedState,
  templateId: string
): PersistedState {
  const nextCustom = state.settings.customTemplates.filter(
    (t) => t.id !== templateId
  );
  if (nextCustom.length === state.settings.customTemplates.length) {
    return state;
  }
  return {
    ...state,
    settings: {
      ...state.settings,
      customTemplates: nextCustom,
    },
  };
}

export function getActiveTemplates(settings: StoreSettings): RefreshTemplate[] {
  const builtin = BUILTIN_TEMPLATES.filter((tpl) => {
    if (tpl.packId === "core") return true;
    if (tpl.packId === "custom") return true;
    return Boolean(settings.enabledPacks[tpl.packId]);
  });
  return [...builtin, ...settings.customTemplates];
}

export interface ExportPayload {
  app: "sanpo-refresh-quests";
  exportedAt: string;
  schemaVersion: number;
  data: PersistedState;
}

export function exportStateToJson(
  state: PersistedState,
  exportedAt: string = new Date().toISOString()
): string {
  const payload: ExportPayload = {
    app: "sanpo-refresh-quests",
    exportedAt,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    data: {
      ...state,
      schemaVersion: CURRENT_SCHEMA_VERSION,
    },
  };
  return JSON.stringify(payload, null, 2);
}

export function importStateFromJson(jsonText: string): PersistedState {
  const parsed: unknown = JSON.parse(jsonText);
  if (
    parsed &&
    typeof parsed === "object" &&
    "data" in (parsed as Record<string, unknown>)
  ) {
    return migratePersistedState((parsed as Record<string, unknown>).data);
  }
  return migratePersistedState(parsed);
}

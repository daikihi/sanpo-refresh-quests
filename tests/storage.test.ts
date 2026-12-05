import { beforeEach, describe, expect, it } from "vitest";
import {
  CURRENT_SCHEMA_VERSION,
  STORAGE_KEY,
  addCustomTemplate,
  addEventToSession,
  createInitialState,
  deleteCustomTemplate,
  deleteEventFromSession,
  exportStateToJson,
  getActiveTemplates,
  importStateFromJson,
  loadState,
  migratePersistedState,
  saveState,
  togglePackEnabled,
  updateEventInSession,
  updateSessionReflection,
} from "../src/storage/localStore";

describe("localStore persistence, mutations, and migration", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("saves and restores daily sessions with CRUD event operations", () => {
    let state = createInitialState();
    const date = "2026-12-03";

    const added1 = addEventToSession(state, date, {
      templateId: "core-sky-look",
      label: "空を見上げた",
      icon: "☁️",
      category: "nature",
      happinessLevel: 4,
      timestamp: "2026-12-03T10:00:00.000Z",
      memo: "うろこ雲がきれい",
    });
    state = added1.state;

    const added2 = addEventToSession(state, date, {
      label: "路地裏カフェ",
      icon: "☕",
      category: "cafe",
      happinessLevel: 5,
      timestamp: "2026-12-03T09:15:00.000Z",
      isSpecial: true,
      specialTag: "今日のベスト",
      location: { lat: 35.6812, lng: 139.7671, placeLabel: "駅前通り" },
    });
    state = added2.state;

    // Events should be sorted chronologically (top-to-bottom timeline)
    expect(state.sessions[date].events.map((e) => e.id)).toEqual([
      added2.event.id,
      added1.event.id,
    ]);

    // Update event memo, happiness, and special tag
    state = updateEventInSession(state, date, added1.event.id, {
      happinessLevel: 5,
      memo: "光が差し込んだ",
      isSpecial: true,
      specialTag: "季節の記憶",
    });
    const updated = state.sessions[date].events.find(
      (e) => e.id === added1.event.id
    );
    expect(updated?.happinessLevel).toBe(5);
    expect(updated?.memo).toBe("光が差し込んだ");
    expect(updated?.isSpecial).toBe(true);
    expect(updated?.specialTag).toBe("季節の記憶");

    // Reflection diary and highlight
    state = updateSessionReflection(state, date, {
      title: "冬の澄んだ朝さんぽ",
      diary: "ゆっくり歩いて心が軽くなった。",
      highlightEventId: added2.event.id,
    });

    // Save & reload from localStorage
    saveState(state);
    const restored = loadState();
    expect(restored.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(restored.sessions[date].title).toBe("冬の澄んだ朝さんぽ");
    expect(restored.sessions[date].diary).toBe("ゆっくり歩いて心が軽くなった。");
    expect(restored.sessions[date].highlightEventId).toBe(added2.event.id);
    expect(restored.sessions[date].events).toHaveLength(2);

    // Deleting highlighted event clears highlightEventId cleanly
    const afterDelete = deleteEventFromSession(restored, date, added2.event.id);
    expect(afterDelete.sessions[date].events).toHaveLength(1);
    expect(afterDelete.sessions[date].highlightEventId).toBeNull();
  });

  it("manages pack toggles and custom templates", () => {
    let state = createInitialState();
    const initialActive = getActiveTemplates(state.settings);
    expect(initialActive.some((t) => t.packId === "core")).toBe(true);
    expect(initialActive.some((t) => t.packId === "escape")).toBe(true);
    expect(initialActive.some((t) => t.packId === "home")).toBe(true);
    expect(initialActive.some((t) => t.packId === "city")).toBe(false);

    // Enable city pack, disable morning, escape & home packs
    state = togglePackEnabled(state, "city", true);
    state = togglePackEnabled(state, "morning", false);
    state = togglePackEnabled(state, "escape", false);
    state = togglePackEnabled(state, "home", false);

    const toggledActive = getActiveTemplates(state.settings);
    expect(toggledActive.some((t) => t.packId === "city")).toBe(true);
    expect(toggledActive.some((t) => t.packId === "morning")).toBe(false);
    expect(toggledActive.some((t) => t.packId === "escape")).toBe(false);
    expect(toggledActive.some((t) => t.packId === "home")).toBe(false);

    // Add and remove custom template
    const added = addCustomTemplate(state, {
      label: "お気に入りのパン屋さん",
      icon: "🥖",
      category: "cafe",
      defaultHappiness: 5,
    });
    state = added.state;
    expect(getActiveTemplates(state.settings)).toContainEqual(added.template);

    state = deleteCustomTemplate(state, added.template.id);
    expect(
      getActiveTemplates(state.settings).some((t) => t.id === added.template.id)
    ).toBe(false);
  });

  it("safely migrates legacy/partial payloads with nullable fields and corrupted JSON", () => {
    const legacyPayload = {
      schemaVersion: 1,
      sessions: [
        {
          date: "2026-11-20",
          // title, diary, highlightEventId missing
          events: [
            {
              id: "legacy-1",
              label: "古いイベント",
              category: "unknown_cat",
              happinessLevel: 99,
              // memo, specialTag, location, timestamp missing
            },
            {
              id: "legacy-2",
              label: "場所付きイベント",
              icon: "🌿",
              category: "nature",
              happinessLevel: 0,
              specialTag: "また来たい",
              location: { lat: 35.65, lng: 139.7 },
            },
          ],
        },
      ],
      settings: {
        enabledPacks: {
          city: true,
        },
        customTemplates: [
          { label: "マイスタンプ", category: "discovery" },
          { label: "   " }, // invalid empty label should be skipped
        ],
      },
    };

    const migrated = migratePersistedState(legacyPayload);
    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    const session = migrated.sessions["2026-11-20"];
    expect(session).toBeDefined();
    expect(session.title).toBeNull();
    expect(session.diary).toBeNull();
    expect(session.highlightEventId).toBeNull();
    expect(session.events).toHaveLength(2);

    const evt1 = session.events.find((e) => e.id === "legacy-1");
    expect(evt1?.category).toBe("calm");
    expect(evt1?.happinessLevel).toBe(5);
    expect(evt1?.memo).toBeNull();
    expect(evt1?.specialTag).toBeNull();
    expect(evt1?.location).toBeNull();

    const evt2 = session.events.find((e) => e.id === "legacy-2");
    expect(evt2?.happinessLevel).toBe(1);
    expect(evt2?.isSpecial).toBe(true);
    expect(evt2?.specialTag).toBe("また来たい");
    expect(evt2?.location?.placeLabel).toBeNull();

    expect(migrated.settings.enabledPacks.city).toBe(true);
    expect(migrated.settings.enabledPacks.morning).toBe(true);
    expect(migrated.settings.enabledPacks.escape).toBe(true);
    expect(migrated.settings.enabledPacks.home).toBe(true);
    expect(migrated.settings.customTemplates).toHaveLength(1);

    // Corrupted JSON falls back cleanly to initial state
    window.localStorage.setItem(STORAGE_KEY, "{not valid json");
    const recovered = loadState();
    expect(recovered.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(Object.keys(recovered.sessions)).toHaveLength(0);
  });

  it("exports and re-imports state as valid JSON", () => {
    let state = createInitialState();
    state = addEventToSession(state, "2026-12-03", {
      label: "河川敷で深呼吸",
      icon: "🌬️",
      category: "movement",
      happinessLevel: 4,
      memo: "風が気持ちいい",
    }).state;

    const json = exportStateToJson(state, "2026-12-03T12:00:00.000Z");
    const parsed = JSON.parse(json) as Record<string, unknown>;
    expect(parsed.app).toBe("sanpo-refresh-quests");
    expect(parsed.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);

    const reimported = importStateFromJson(json);
    expect(reimported.sessions["2026-12-03"].events).toHaveLength(1);
    expect(reimported.sessions["2026-12-03"].events[0].label).toBe(
      "河川敷で深呼吸"
    );
  });
});

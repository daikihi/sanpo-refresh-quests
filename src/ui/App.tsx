import { useEffect, useMemo, useState } from "react";
import {
  buildDayRibbonGradient,
  moodFromHappinessLevel,
  resolveMoodDescriptor,
} from "../domain/palette";
import { summarizeDaySession } from "../domain/summary";
import type { GeoPoint, OptionalPackId, PersistedState } from "../domain/types";
import {
  addCustomTemplate,
  addEventToSession,
  deleteCustomTemplate,
  deleteEventFromSession,
  getActiveTemplates,
  getOrCreateSession,
  getTodayDateKey,
  loadState,
  saveState,
  togglePackEnabled,
  updateEventInSession,
  updateSessionReflection,
  type AddCustomTemplateInput,
  type UpdateEventPatch,
} from "../storage/localStore";
import { MapTabView } from "./MapTabView";
import { ReflectionView } from "./ReflectionView";
import { StampPad, type StampPayload } from "./StampPad";
import { TimelineView } from "./TimelineView";

type TabId = "stamp" | "timeline" | "map" | "reflection";

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  return getTodayDateKey(dt);
}

function formatJapaneseDate(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const weekdays = ["日", "月", "火", "水", "木", "金", "土"];
  const wd = weekdays[dt.getDay()] ?? "";
  return `${m}月${d}日 (${wd})`;
}

export function App() {
  const [state, setState] = useState<PersistedState>(() => loadState());
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getTodayDateKey()
  );
  const [activeTab, setActiveTab] = useState<TabId>("stamp");
  const [toast, setToast] = useState<{ text: string; bg: string } | null>(null);

  useEffect(() => {
    saveState(state);
  }, [state]);

  const session = useMemo(
    () => getOrCreateSession(state, selectedDate),
    [state, selectedDate]
  );
  const summary = useMemo(() => summarizeDaySession(session), [session]);
  const activeTemplates = useMemo(
    () => getActiveTemplates(state.settings),
    [state.settings]
  );
  const dayRibbon = useMemo(
    () => buildDayRibbonGradient(session.events),
    [session.events]
  );

  const trajectory = useMemo(
    () =>
      session.events.map((evt) => ({
        id: evt.id,
        label: evt.label,
        icon: evt.icon,
        mood: evt.mood ?? moodFromHappinessLevel(evt.happinessLevel),
      })),
    [session.events]
  );

  const firstEvt = session.events[0] ?? null;
  const lastEvt = session.events[session.events.length - 1] ?? null;
  const firstDesc = firstEvt
    ? resolveMoodDescriptor(firstEvt.mood, firstEvt.happinessLevel)
    : null;
  const lastDesc = lastEvt
    ? resolveMoodDescriptor(lastEvt.mood, lastEvt.happinessLevel)
    : null;

  const showToast = (text: string, bg: string) => {
    setToast({ text, bg });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 2200);
  };

  const handleStamp = (payload: StampPayload, location?: GeoPoint | null) => {
    setState((prev) =>
      addEventToSession(prev, selectedDate, {
        templateId: payload.templateId,
        label: payload.label,
        icon: payload.icon,
        category: payload.category,
        happinessLevel: payload.happinessLevel,
        mood: payload.mood,
        memo: payload.memo ?? null,
        location: location ?? null,
      }).state
    );
    const moodDesc = resolveMoodDescriptor(payload.mood, payload.happinessLevel);
    showToast(
      `${payload.icon} 「${payload.label}」（${moodDesc.icon} ${moodDesc.shortLabel}）をきろく`,
      moodDesc.surface
    );
  };

  const handleUpdateEvent = (eventId: string, patch: UpdateEventPatch) => {
    setState((prev) => updateEventInSession(prev, selectedDate, eventId, patch));
  };

  const handleDeleteEvent = (eventId: string) => {
    setState((prev) => deleteEventFromSession(prev, selectedDate, eventId));
  };

  const handleUpdateReflection = (patch: {
    title?: string | null;
    diary?: string | null;
    highlightEventId?: string | null;
  }) => {
    setState((prev) => updateSessionReflection(prev, selectedDate, patch));
  };

  const handleTogglePack = (packId: OptionalPackId) => {
    setState((prev) => togglePackEnabled(prev, packId));
  };

  const handleAddCustomTemplate = (
    input: AddCustomTemplateInput,
    toastMessage?: string
  ) => {
    setState((prev) => addCustomTemplate(prev, input).state);
    showToast(
      toastMessage ?? `${input.icon} 「${input.label}」をマイスタンプに追加しました`,
      "#e6f0ea"
    );
  };

  const handleDeleteCustomTemplate = (templateId: string) => {
    setState((prev) => deleteCustomTemplate(prev, templateId));
  };

  const isToday = selectedDate === getTodayDateKey();

  return (
    <div className="app-shell">
      <header className="app-header">
        <div
          className="day-ribbon"
          style={{ backgroundImage: dayRibbon }}
          aria-hidden="true"
        />
        <div className="app-header__top">
          <div>
            <h1 className="app-title">さんぽリフレッシュ</h1>
            <p className="app-subtitle">
              {session.title ?? summary.harmonyLabel}
            </p>
          </div>
          <div className="header-stats" aria-label="今日のまとめ">
            <span className="stat-chip">
              <strong>{summary.totalEvents}</strong> 件
            </span>
            {firstDesc && lastDesc && (
              <span className="stat-chip">
                {summary.totalEvents >= 2
                  ? `${firstDesc.icon}→${lastDesc.icon}`
                  : `${lastDesc.icon} ${lastDesc.shortLabel}`}
              </span>
            )}
            {summary.specialCount > 0 && (
              <span className="stat-chip stat-chip--special">
                ★ <strong>{summary.specialCount}</strong>
              </span>
            )}
          </div>
        </div>

        <div className="date-switcher" aria-label="日付の切り替え">
          <button
            type="button"
            className="date-nav-btn"
            aria-label="前の日"
            onClick={() => setSelectedDate((d) => shiftDateKey(d, -1))}
          >
            ‹
          </button>
          <div className="date-display">
            <span className="date-display__text">
              {formatJapaneseDate(selectedDate)}
            </span>
            <input
              type="date"
              className="date-input-native"
              aria-label="日付を選択"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) setSelectedDate(e.target.value);
              }}
            />
          </div>
          <button
            type="button"
            className="date-nav-btn"
            aria-label="次の日"
            onClick={() => setSelectedDate((d) => shiftDateKey(d, 1))}
          >
            ›
          </button>
          {!isToday && (
            <button
              type="button"
              className="btn-soft-small"
              onClick={() => setSelectedDate(getTodayDateKey())}
            >
              今日へ
            </button>
          )}
        </div>
      </header>

      <main className="app-main">
        {activeTab === "stamp" && (
          <div className="tab-stack">
            <StampPad
              templates={activeTemplates}
              trajectory={trajectory}
              onStamp={handleStamp}
              onAddCustomTemplate={(input) =>
                handleAddCustomTemplate(
                  input,
                  `${input.icon} 「${input.label}」を記録＆マイリフレッシュに残しました`
                )
              }
            />
            {session.events.length > 0 && (
              <div className="mini-recent card-soft">
                <div className="mini-recent__header">
                  <span>さいきんのきろく</span>
                  <button
                    type="button"
                    className="link-subtle-btn"
                    onClick={() => setActiveTab("timeline")}
                  >
                    タイムラインで見る →
                  </button>
                </div>
                <div className="mini-recent__chips">
                  {session.events.slice(-4).map((evt) => {
                    const m = resolveMoodDescriptor(
                      evt.mood,
                      evt.happinessLevel
                    );
                    return (
                      <span
                        key={evt.id}
                        className="recent-pill"
                        style={{
                          backgroundColor: m.surface,
                          borderColor: m.border,
                          color: m.text,
                        }}
                      >
                        {evt.icon} {evt.label}（{m.icon} {m.shortLabel}）
                      </span>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === "timeline" && (
          <TimelineView
            events={session.events}
            specialTagPresets={state.settings.specialTagPresets}
            highlightEventId={session.highlightEventId}
            onUpdateEvent={handleUpdateEvent}
            onDeleteEvent={handleDeleteEvent}
            onSetHighlight={(eventId) =>
              handleUpdateReflection({ highlightEventId: eventId })
            }
            onJumpToStamp={() => setActiveTab("stamp")}
          />
        )}

        {activeTab === "map" && (
          <MapTabView
            events={session.events}
            templates={activeTemplates}
            onStampAtLocation={(payload, location) =>
              handleStamp(payload, location)
            }
          />
        )}

        {activeTab === "reflection" && (
          <ReflectionView
            state={state}
            session={session}
            summary={summary}
            onSelectDate={setSelectedDate}
            onUpdateReflection={handleUpdateReflection}
            onTogglePack={handleTogglePack}
            onAddCustomTemplate={handleAddCustomTemplate}
            onDeleteCustomTemplate={handleDeleteCustomTemplate}
            onImportState={(nextState) => setState(nextState)}
          />
        )}
      </main>

      {toast && (
        <div
          className="pastel-toast"
          role="status"
          aria-live="polite"
          style={{ backgroundColor: toast.bg }}
        >
          {toast.text}
        </div>
      )}

      <nav className="bottom-tabs" aria-label="メインナビゲーション">
        {(
          [
            { id: "stamp", label: "スタンプ", icon: "🌸" },
            { id: "timeline", label: "タイムライン", icon: "🪜" },
            { id: "map", label: "マップ", icon: "🗺️" },
            { id: "reflection", label: "ふりかえり", icon: "📔" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`bottom-tab ${activeTab === tab.id ? "is-active" : ""}`}
            aria-current={activeTab === tab.id ? "page" : undefined}
            onClick={() => setActiveTab(tab.id)}
          >
            <span className="bottom-tab__icon" aria-hidden="true">
              {tab.icon}
            </span>
            <span className="bottom-tab__label">{tab.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

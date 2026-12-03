import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { getPastelPalette, paletteToCssVars } from "../domain/palette";
import {
  CATEGORY_THEMES,
  HAPPINESS_LABELS,
  MOOD_ICONS,
  REFRESH_CATEGORIES,
  type HappinessLevel,
  type RefreshCategory,
  type RefreshEvent,
} from "../domain/types";
import type { UpdateEventPatch } from "../storage/localStore";

interface TimelineViewProps {
  events: RefreshEvent[];
  specialTagPresets: string[];
  highlightEventId: string | null;
  onUpdateEvent: (eventId: string, patch: UpdateEventPatch) => void;
  onDeleteEvent: (eventId: string) => void;
  onSetHighlight?: (eventId: string | null) => void;
  onJumpToStamp?: () => void;
}

const HAPPINESS_LEVELS: readonly HappinessLevel[] = [1, 2, 3, 4, 5];

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "--:--";
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

function updateIsoTime(iso: string, timeHHMM: string): string {
  const [hhRaw, mmRaw] = timeHHMM.split(":");
  const hh = Number(hhRaw);
  const mm = Number(mmRaw);
  const base = new Date(iso);
  if (
    Number.isNaN(base.getTime()) ||
    !Number.isFinite(hh) ||
    !Number.isFinite(mm)
  ) {
    return iso;
  }
  base.setHours(hh, mm, 0, 0);
  return base.toISOString();
}

export function TimelineView({
  events,
  specialTagPresets,
  highlightEventId,
  onUpdateEvent,
  onDeleteEvent,
  onSetHighlight,
  onJumpToStamp,
}: TimelineViewProps) {
  const [editingEvent, setEditingEvent] = useState<RefreshEvent | null>(null);
  const [draftLabel, setDraftLabel] = useState("");
  const [draftIcon, setDraftIcon] = useState("✨");
  const [draftCategory, setDraftCategory] = useState<RefreshCategory>("calm");
  const [draftHappiness, setDraftHappiness] = useState<HappinessLevel>(3);
  const [draftTime, setDraftTime] = useState("12:00");
  const [draftMemo, setDraftMemo] = useState("");
  const [draftIsSpecial, setDraftIsSpecial] = useState(false);
  const [draftSpecialTag, setDraftSpecialTag] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (editingEvent) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [editingEvent]);

  // Mandatory light-dismiss fallback for browsers without native <dialog closedby="any">
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (
      typeof HTMLDialogElement !== "undefined" &&
      "closedBy" in HTMLDialogElement.prototype
    ) {
      return;
    }

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, []);

  const openEditor = (event: RefreshEvent) => {
    setEditingEvent(event);
    setDraftLabel(event.label);
    setDraftIcon(event.icon);
    setDraftCategory(event.category);
    setDraftHappiness(event.happinessLevel);
    setDraftTime(formatTime(event.timestamp));
    setDraftMemo(event.memo ?? "");
    setDraftIsSpecial(event.isSpecial);
    setDraftSpecialTag(event.specialTag ?? "");
    setConfirmDelete(false);
  };

  const handleDialogClose = () => {
    if (dialogRef.current) {
      dialogRef.current.returnValue = "";
    }
    setEditingEvent(null);
    setConfirmDelete(false);
  };

  const handleSave = (event: React.FormEvent) => {
    event.preventDefault();
    if (!editingEvent) return;

    const cleanTag = draftSpecialTag.trim();
    const isSpecial = draftIsSpecial || cleanTag.length > 0;
    onUpdateEvent(editingEvent.id, {
      label: draftLabel.trim() || editingEvent.label,
      icon: draftIcon.trim() || editingEvent.icon,
      category: draftCategory,
      happinessLevel: draftHappiness,
      timestamp: updateIsoTime(editingEvent.timestamp, draftTime),
      memo: draftMemo.trim() || null,
      isSpecial,
      specialTag: isSpecial ? cleanTag || null : null,
    });
    dialogRef.current?.close("save");
  };

  const handleDelete = () => {
    if (!editingEvent) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    onDeleteEvent(editingEvent.id);
    dialogRef.current?.close("delete");
  };

  const draftPalette = getPastelPalette(draftCategory, draftHappiness);
  const firstEvent = events[0] ?? null;
  const lastEvent = events[events.length - 1] ?? null;
  const moodDelta =
    firstEvent && lastEvent
      ? lastEvent.happinessLevel - firstEvent.happinessLevel
      : 0;

  return (
    <section className="timeline-section" aria-label="1日の縦型タイムライン">
      <div className="section-heading">
        <div>
          <span className="eyebrow">上から下へながめる</span>
          <h2>さんぽタイムライン</h2>
        </div>
        <span className="count-pill">{events.length} 件のきろく</span>
      </div>

      {events.length >= 2 && firstEvent && lastEvent && (
        <div className="mood-journey-strip card-soft" aria-label="気分のうつりかわり">
          <div className="mood-journey-strip__head">
            <span className="eyebrow">気分のうつりかわり</span>
            <span className={`mood-delta-pill ${moodDelta > 0 ? "is-up" : ""}`}>
              {MOOD_ICONS[firstEvent.happinessLevel]}{" "}
              {HAPPINESS_LABELS[firstEvent.happinessLevel]} →{" "}
              {MOOD_ICONS[lastEvent.happinessLevel]}{" "}
              {HAPPINESS_LABELS[lastEvent.happinessLevel]}
              {moodDelta !== 0 &&
                ` (${moodDelta > 0 ? `+${moodDelta}` : moodDelta})`}
            </span>
          </div>
          <div className="mood-step-track">
            {events.map((evt) => {
              const p = getPastelPalette(evt.category, evt.happinessLevel);
              return (
                <div key={evt.id} className="mood-step-node">
                  <div className="mood-step-bar-wrap">
                    <span
                      className="mood-step-dot"
                      style={{
                        bottom: `${(evt.happinessLevel - 1) * 22}%`,
                        background: p.gradient,
                        borderColor: p.accent,
                      }}
                      title={`${formatTime(evt.timestamp)} ${evt.label} (Lv.${evt.happinessLevel} ${p.moodLabel})`}
                    >
                      {MOOD_ICONS[evt.happinessLevel]}
                    </span>
                  </div>
                  <span className="mood-step-time">
                    {formatTime(evt.timestamp)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {events.length === 0 ? (
        <div className="empty-state card-soft">
          <div className="empty-state__icon" aria-hidden="true">
            ☁️
          </div>
          <p className="empty-state__title">まだスタンプがありません</p>
          <p className="empty-state__desc">
            ちょっとした深呼吸や空の色、おいしい一杯をワンタップで残してみましょう。
          </p>
          {onJumpToStamp && (
            <button
              type="button"
              className="btn-pastel-primary"
              onClick={onJumpToStamp}
            >
              スタンプを押しにいく
            </button>
          )}
        </div>
      ) : (
        <ol className="timeline-list">
          {events.map((event) => {
            const palette = getPastelPalette(
              event.category,
              event.happinessLevel
            );
            const theme = CATEGORY_THEMES[event.category];
            const isHighlight = highlightEventId === event.id;

            return (
              <li
                key={event.id}
                className={`timeline-item ${event.isSpecial ? "is-special" : ""} ${
                  isHighlight ? "is-highlight" : ""
                }`}
                style={paletteToCssVars(palette) as CSSProperties}
              >
                <div className="timeline-rail" aria-hidden="true">
                  <span className="timeline-time">{formatTime(event.timestamp)}</span>
                  <span className="timeline-node">
                    <span>{event.icon}</span>
                  </span>
                </div>

                <article className="timeline-card">
                  <div className="timeline-card__top">
                    <div className="timeline-card__title-wrap">
                      <h3 className="timeline-card__title">{event.label}</h3>
                      <div className="timeline-badges">
                        <span className="badge-category">{theme.shortName}</span>
                        <span className="badge-level">
                          <span aria-hidden="true">
                            {MOOD_ICONS[event.happinessLevel]}
                          </span>{" "}
                          Lv.{event.happinessLevel} {palette.moodLabel}
                        </span>
                        {event.isSpecial && (
                          <span className="badge-special">
                            <span aria-hidden="true">★</span>{" "}
                            {event.specialTag ?? "スペシャル"}
                          </span>
                        )}
                        {isHighlight && (
                          <span className="badge-highlight">
                            <span aria-hidden="true">👑</span> 今日のハイライト
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="timeline-card__actions">
                      <button
                        type="button"
                        className={`icon-action-btn ${event.isSpecial ? "is-starred" : ""}`}
                        aria-label={
                          event.isSpecial
                            ? `${event.label}のスペシャルを解除`
                            : `${event.label}をスペシャルにする`
                        }
                        aria-pressed={event.isSpecial}
                        onClick={() =>
                          onUpdateEvent(event.id, {
                            isSpecial: !event.isSpecial,
                            specialTag: !event.isSpecial
                              ? event.specialTag ?? specialTagPresets[0] ?? null
                              : null,
                          })
                        }
                      >
                        {event.isSpecial ? "★" : "☆"}
                      </button>
                      <button
                        type="button"
                        className="btn-soft-small"
                        onClick={() => openEditor(event)}
                      >
                        編集
                      </button>
                    </div>
                  </div>

                  {event.memo && <p className="timeline-card__memo">{event.memo}</p>}

                  <div className="timeline-card__footer">
                    {event.location ? (
                      <span className="location-tag">
                        <span aria-hidden="true">📍</span>{" "}
                        {event.location.placeLabel ??
                          `${event.location.lat.toFixed(4)}, ${event.location.lng.toFixed(4)}`}
                      </span>
                    ) : (
                      <span className="muted-caption">場所ピンなし</span>
                    )}

                    {onSetHighlight && (
                      <button
                        type="button"
                        className="link-subtle-btn"
                        onClick={() =>
                          onSetHighlight(isHighlight ? null : event.id)
                        }
                      >
                        {isHighlight ? "ハイライト解除" : "今日のハイライトに選ぶ"}
                      </button>
                    )}
                  </div>
                </article>
              </li>
            );
          })}
        </ol>
      )}

      {/* Native modal <dialog> with closedby="any" + Safari fallback */}
      <dialog
        ref={dialogRef}
        className="event-edit-dialog"
        aria-labelledby={titleId}
        onClose={handleDialogClose}
        {...({ closedby: "any" } as Record<string, string>)}
      >
        {editingEvent && (
          <form
            className="dialog-body"
            onSubmit={handleSave}
            style={paletteToCssVars(draftPalette) as CSSProperties}
          >
            <div className="dialog-header">
              <h1 id={titleId} className="dialog-title">
                <span aria-hidden="true">{draftIcon}</span> きろくを編集
              </h1>
              <button
                type="button"
                className="icon-action-btn"
                aria-label="モーダルを閉じる"
                onClick={() => dialogRef.current?.close()}
              >
                ✕
              </button>
            </div>

            <div className="dialog-preview-banner">
              <strong>
                {draftIcon} {draftLabel || "きろく"}
              </strong>
              <span>
                Lv.{draftHappiness} {draftPalette.moodLabel}
              </span>
            </div>

            <div className="form-row-inline">
              <label className="field-group field-icon">
                <span>アイコン</span>
                <input
                  type="text"
                  className="soft-input"
                  value={draftIcon}
                  onChange={(e) => setDraftIcon(e.target.value)}
                  maxLength={4}
                />
              </label>

              <label className="field-group field-grow">
                <span>タイトル</span>
                <input
                  type="text"
                  className="soft-input"
                  value={draftLabel}
                  onChange={(e) => setDraftLabel(e.target.value)}
                  required
                  autoFocus
                  maxLength={48}
                />
              </label>
            </div>

            <div className="form-row-inline">
              <label className="field-group field-grow">
                <span>カテゴリ</span>
                <select
                  className="soft-select"
                  value={draftCategory}
                  onChange={(e) =>
                    setDraftCategory(e.target.value as RefreshCategory)
                  }
                >
                  {REFRESH_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_THEMES[cat].name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field-group">
                <span>時刻</span>
                <input
                  type="time"
                  className="soft-input"
                  value={draftTime}
                  onChange={(e) => setDraftTime(e.target.value)}
                />
              </label>
            </div>

            <div className="field-group">
              <span>いまの気分（1〜5）</span>
              <div className="happiness-pills">
                {HAPPINESS_LEVELS.map((level) => {
                  const p = getPastelPalette(draftCategory, level);
                  return (
                    <button
                      key={level}
                      type="button"
                      className={`happiness-pill ${
                        draftHappiness === level ? "is-active" : ""
                      }`}
                      aria-pressed={draftHappiness === level}
                      style={paletteToCssVars(p) as CSSProperties}
                      onClick={() => setDraftHappiness(level)}
                    >
                      <span className="happiness-pill__num">
                        <span aria-hidden="true">{MOOD_ICONS[level]}</span>{" "}
                        {level}
                      </span>
                      <span className="happiness-pill__label">
                        {HAPPINESS_LABELS[level]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="field-group">
              <span>メモ</span>
              <textarea
                className="soft-textarea"
                rows={3}
                value={draftMemo}
                onChange={(e) => setDraftMemo(e.target.value)}
                placeholder="空気のにおい、見つけた景色、思ったことをゆるくメモ…"
              />
            </label>

            <div className="special-box">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={draftIsSpecial}
                  onChange={(e) => setDraftIsSpecial(e.target.checked)}
                />
                <span>★ スペシャルな瞬間にする</span>
              </label>

              {draftIsSpecial && (
                <div className="special-tag-editor">
                  <div className="preset-chips">
                    {specialTagPresets.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        className={`preset-chip ${
                          draftSpecialTag === tag ? "is-active" : ""
                        }`}
                        onClick={() => setDraftSpecialTag(tag)}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    className="soft-input"
                    value={draftSpecialTag}
                    onChange={(e) => setDraftSpecialTag(e.target.value)}
                    placeholder="スペシャルタグを入力（例：今日のベスト）"
                    maxLength={24}
                  />
                </div>
              )}
            </div>

            {editingEvent.location && (
              <div className="dialog-location-info">
                <span>
                  📍{" "}
                  {editingEvent.location.placeLabel ??
                    `${editingEvent.location.lat.toFixed(4)}, ${editingEvent.location.lng.toFixed(4)}`}
                </span>
                <button
                  type="button"
                  className="link-subtle-btn"
                  onClick={() => {
                    onUpdateEvent(editingEvent.id, { location: null });
                    setEditingEvent({ ...editingEvent, location: null });
                  }}
                >
                  位置情報を外す
                </button>
              </div>
            )}

            <div className="dialog-footer">
              <button
                type="button"
                className={`btn-danger-soft ${confirmDelete ? "is-armed" : ""}`}
                onClick={handleDelete}
              >
                {confirmDelete ? "もう一度押して削除" : "削除"}
              </button>
              <div className="dialog-footer__right">
                <button
                  type="button"
                  className="btn-soft"
                  onClick={() => dialogRef.current?.close()}
                >
                  キャンセル
                </button>
                <button type="submit" className="btn-pastel-primary">
                  保存する
                </button>
              </div>
            </div>
          </form>
        )}
      </dialog>
    </section>
  );
}

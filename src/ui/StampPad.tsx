import {
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { getPastelPalette, paletteToCssVars } from "../domain/palette";
import {
  CATEGORY_THEMES,
  HAPPINESS_LABELS,
  MOOD_ICONS,
  REFRESH_CATEGORIES,
  clampHappinessLevel,
  type HappinessLevel,
  type RefreshCategory,
  type RefreshTemplate,
} from "../domain/types";

export interface StampPayload {
  templateId: string | null;
  label: string;
  icon: string;
  category: RefreshCategory;
  happinessLevel: HappinessLevel;
  memo?: string | null;
}

interface StampPadProps {
  templates: RefreshTemplate[];
  onStamp: (payload: StampPayload) => void;
  locationHint?: string | null;
}

interface DragState {
  templateId: string;
  pointerId: number;
  startX: number;
  startY: number;
  baseLevel: HappinessLevel;
  currentLevel: HappinessLevel;
  moved: boolean;
}

const HAPPINESS_LEVELS: readonly HappinessLevel[] = [1, 2, 3, 4, 5];
const SLIDE_STEP_PX = 28;
const SLIDE_ACTIVATE_PX = 14;

const QUICK_ICONS = ["✨", "🌿", "☕", "🌼", "🌤️", "🐾", "🎵", "🍰"] as const;

export function StampPad({ templates, onStamp, locationHint }: StampPadProps) {
  const [selectedCategory, setSelectedCategory] = useState<
    RefreshCategory | "all"
  >("all");
  const [baseHappiness, setBaseHappiness] = useState<HappinessLevel>(2);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [recentBurstId, setRecentBurstId] = useState<string | null>(null);
  const [quickLabel, setQuickLabel] = useState("");
  const [quickCategory, setQuickCategory] = useState<RefreshCategory>("calm");
  const [quickIcon, setQuickIcon] = useState<string>("✨");
  const suppressNextClickRef = useRef(false);

  const visibleTemplates =
    selectedCategory === "all"
      ? templates
      : templates.filter((tpl) => tpl.category === selectedCategory);

  const triggerStamp = (
    template: RefreshTemplate,
    level: HappinessLevel
  ): void => {
    onStamp({
      templateId: template.id,
      label: template.label,
      icon: template.icon,
      category: template.category,
      happinessLevel: level,
    });
    setRecentBurstId(template.id);
    window.setTimeout(() => {
      setRecentBurstId((prev) => (prev === template.id ? null : prev));
    }, 520);
  };

  const handlePointerDown = (
    template: RefreshTemplate,
    event: ReactPointerEvent<HTMLButtonElement>
  ) => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragState({
      templateId: template.id,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      baseLevel: baseHappiness,
      currentLevel: baseHappiness,
      moved: false,
    });
  };

  const handlePointerMove = (
    template: RefreshTemplate,
    event: ReactPointerEvent<HTMLButtonElement>
  ) => {
    if (
      !dragState ||
      dragState.templateId !== template.id ||
      dragState.pointerId !== event.pointerId
    ) {
      return;
    }

    const dx = event.clientX - dragState.startX;
    const dy = event.clientY - dragState.startY;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    // If user is scrolling vertically without horizontal slide, cancel drag gesture
    if (!dragState.moved && absY > 24 && absY > absX) {
      setDragState(null);
      return;
    }

    if (absX >= SLIDE_ACTIVATE_PX || dragState.moved) {
      const deltaSteps = Math.round(dx / SLIDE_STEP_PX);
      const nextLevel = clampHappinessLevel(dragState.baseLevel + deltaSteps);
      if (nextLevel !== dragState.currentLevel || !dragState.moved) {
        setDragState({
          ...dragState,
          moved: true,
          currentLevel: nextLevel,
        });
      }
    }
  };

  const handlePointerUp = (
    template: RefreshTemplate,
    event: ReactPointerEvent<HTMLButtonElement>
  ) => {
    if (
      !dragState ||
      dragState.templateId !== template.id ||
      dragState.pointerId !== event.pointerId
    ) {
      return;
    }

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    const chosenLevel = dragState.moved
      ? dragState.currentLevel
      : baseHappiness;
    suppressNextClickRef.current = true;
    setDragState(null);
    triggerStamp(template, chosenLevel);
  };

  const handlePointerCancel = () => {
    setDragState(null);
  };

  const handleButtonClick = (template: RefreshTemplate) => {
    // Keyboard Enter/Space clicks pass through; pointer taps already stamped on pointerUp
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    triggerStamp(template, baseHappiness);
  };

  const handleQuickSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = quickLabel.trim();
    if (!trimmed) return;
    onStamp({
      templateId: null,
      label: trimmed,
      icon: quickIcon,
      category: quickCategory,
      happinessLevel: baseHappiness,
    });
    setQuickLabel("");
  };

  const activePreviewPalette = getPastelPalette(
    selectedCategory === "all" ? quickCategory : selectedCategory,
    baseHappiness
  );

  return (
    <section className="stamp-pad" aria-label="リフレッシュスタンプパッド">
      <div
        className="happiness-bar card-soft"
        style={paletteToCssVars(activePreviewPalette) as CSSProperties}
      >
        <div className="happiness-bar__header">
          <div>
            <span className="eyebrow">いまの気分</span>
            <strong className="happiness-bar__mood">
              <span aria-hidden="true">{MOOD_ICONS[baseHappiness]}</span>{" "}
              Lv.{baseHappiness} {HAPPINESS_LABELS[baseHappiness]}
            </strong>
          </div>
          <span className="happiness-bar__hint">
            もやもや〜とびきりまでそのまま記録・左右スライドで調整
          </span>
        </div>

        <div className="happiness-pills" role="group" aria-label="いまの気分を選択">
          {HAPPINESS_LEVELS.map((level) => {
            const p = getPastelPalette(
              selectedCategory === "all" ? "calm" : selectedCategory,
              level
            );
            const active = baseHappiness === level;
            return (
              <button
                key={level}
                type="button"
                className={`happiness-pill ${active ? "is-active" : ""}`}
                aria-pressed={active}
                onClick={() => setBaseHappiness(level)}
                style={paletteToCssVars(p) as CSSProperties}
              >
                <span className="happiness-pill__num">
                  <span aria-hidden="true">{MOOD_ICONS[level]}</span> {level}
                </span>
                <span className="happiness-pill__label">
                  {HAPPINESS_LABELS[level]}
                </span>
              </button>
            );
          })}
        </div>

        {locationHint && (
          <p className="location-hint-pill">
            <span aria-hidden="true">📍</span> {locationHint}
          </p>
        )}
      </div>

      <div className="category-filter" role="group" aria-label="カテゴリ絞り込み">
        <button
          type="button"
          className={`filter-chip ${selectedCategory === "all" ? "is-active" : ""}`}
          aria-pressed={selectedCategory === "all"}
          onClick={() => setSelectedCategory("all")}
        >
          すべて ({templates.length})
        </button>
        {REFRESH_CATEGORIES.map((cat) => {
          const theme = CATEGORY_THEMES[cat];
          const isSelected = selectedCategory === cat;
          const p = getPastelPalette(cat, 3);
          return (
            <button
              key={cat}
              type="button"
              className={`filter-chip ${isSelected ? "is-active" : ""}`}
              aria-pressed={isSelected}
              onClick={() => setSelectedCategory(cat)}
              style={paletteToCssVars(p) as CSSProperties}
            >
              <span
                className="filter-chip__dot"
                style={{ backgroundColor: theme.accentHex }}
                aria-hidden="true"
              />
              {theme.shortName}
            </button>
          );
        })}
      </div>

      <div className="stamp-grid">
        {visibleTemplates.map((template) => {
          const isDraggingThis = dragState?.templateId === template.id;
          const displayLevel = isDraggingThis
            ? dragState.currentLevel
            : baseHappiness;
          const palette = getPastelPalette(template.category, displayLevel);
          const theme = CATEGORY_THEMES[template.category];
          const isBurst = recentBurstId === template.id;

          return (
            <button
              key={template.id}
              type="button"
              className={`stamp-tile ${isDraggingThis ? "is-sliding" : ""} ${
                isBurst ? "is-stamped" : ""
              }`}
              style={paletteToCssVars(palette) as CSSProperties}
              onPointerDown={(e) => handlePointerDown(template, e)}
              onPointerMove={(e) => handlePointerMove(template, e)}
              onPointerUp={(e) => handlePointerUp(template, e)}
              onPointerCancel={handlePointerCancel}
              onClick={() => handleButtonClick(template)}
              aria-label={`${template.label}（${theme.shortName}・幸せ度${displayLevel} ${palette.moodLabel}）をスタンプ`}
            >
              {isDraggingThis && (
                <span className="stamp-slide-badge" role="status" aria-live="polite">
                  Lv.{displayLevel} {palette.moodLabel}
                  <span className="slide-dots" aria-hidden="true">
                    {"●".repeat(displayLevel)}
                    {"○".repeat(5 - displayLevel)}
                  </span>
                </span>
              )}

              <span className="stamp-tile__icon" aria-hidden="true">
                {template.icon}
              </span>
              <span className="stamp-tile__label">{template.label}</span>
              <span className="stamp-tile__meta">
                <span>{theme.shortName}</span>
                <span aria-hidden="true">·</span>
                <span>Lv.{displayLevel}</span>
              </span>
            </button>
          );
        })}
      </div>

      <form className="quick-free-form card-soft" onSubmit={handleQuickSubmit}>
        <div className="quick-free-form__top">
          <span className="eyebrow">ひとこと自由スタンプ</span>
          <div className="quick-icon-row" role="group" aria-label="アイコン選択">
            {QUICK_ICONS.map((ic) => (
              <button
                key={ic}
                type="button"
                className={`icon-mini-btn ${quickIcon === ic ? "is-active" : ""}`}
                aria-pressed={quickIcon === ic}
                onClick={() => setQuickIcon(ic)}
              >
                {ic}
              </button>
            ))}
          </div>
        </div>
        <div className="quick-free-form__controls">
          <label className="sr-only" htmlFor="quick-stamp-category">
            カテゴリ
          </label>
          <select
            id="quick-stamp-category"
            className="soft-select"
            value={quickCategory}
            onChange={(e) => setQuickCategory(e.target.value as RefreshCategory)}
          >
            {REFRESH_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {CATEGORY_THEMES[cat].shortName}
              </option>
            ))}
          </select>

          <label className="sr-only" htmlFor="quick-stamp-input">
            ひとことリフレッシュ内容
          </label>
          <input
            id="quick-stamp-input"
            type="text"
            className="soft-input"
            value={quickLabel}
            onChange={(e) => setQuickLabel(e.target.value)}
            placeholder="例：夕焼けがきれいだった、パン屋を見つけた…"
            maxLength={48}
          />

          <button
            type="submit"
            className="btn-pastel-primary"
            disabled={quickLabel.trim().length === 0}
          >
            スタンプ
          </button>
        </div>
      </form>
    </section>
  );
}

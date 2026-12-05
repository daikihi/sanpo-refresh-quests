import { useId, useState, type CSSProperties } from "react";
import {
  happinessLevelFromMood,
  moodToCssVars,
  resolveMoodDescriptor,
} from "../domain/palette";
import {
  CATEGORY_THEMES,
  REFRESH_CATEGORIES,
  type HappinessLevel,
  type MoodPoint,
  type RefreshCategory,
  type RefreshHint,
  type RefreshHintScope,
  type RefreshTemplate,
} from "../domain/types";
import {
  ESCAPE_HINTS,
  type AddCustomTemplateInput,
} from "../storage/localStore";
import { MoodMap2D, type TrajectoryNode } from "./MoodMap2D";

export interface StampPayload {
  templateId: string | null;
  label: string;
  icon: string;
  category: RefreshCategory;
  happinessLevel: HappinessLevel;
  mood: MoodPoint;
  memo?: string | null;
}

interface StampPadProps {
  templates: RefreshTemplate[];
  onStamp: (payload: StampPayload) => void;
  onAddCustomTemplate?: (input: AddCustomTemplateInput) => void;
  hints?: readonly RefreshHint[];
  trajectory?: TrajectoryNode[];
  locationHint?: string | null;
}

const QUICK_ICONS = ["✨", "🎒", "🏡", "🍞", "☕", "🍷", "🍃", "🕯️"] as const;

const HINT_SCOPE_OPTIONS: ReadonlyArray<{
  id: "all" | RefreshHintScope;
  label: string;
}> = [
  { id: "all", label: "すべて" },
  { id: "escape", label: "プチ家出" },
  { id: "home", label: "おうち" },
];

export function StampPad({
  templates,
  onStamp,
  onAddCustomTemplate,
  hints = ESCAPE_HINTS,
  trajectory = [],
  locationHint,
}: StampPadProps) {
  const [selectedCategory, setSelectedCategory] = useState<
    RefreshCategory | "all"
  >("all");
  const [currentMood, setCurrentMood] = useState<MoodPoint>({
    valence: 0,
    arousal: 0,
  });
  const [recentBurstId, setRecentBurstId] = useState<string | null>(null);
  const [hintScope, setHintScope] = useState<"all" | RefreshHintScope>("all");
  const [hintIndex, setHintIndex] = useState(0);
  const [quickLabel, setQuickLabel] = useState("");
  const [quickCategory, setQuickCategory] = useState<RefreshCategory>("calm");
  const [quickIcon, setQuickIcon] = useState<string>("✨");
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);
  const saveTemplateCheckboxId = useId();

  const moodDesc = resolveMoodDescriptor(currentMood);
  const currentLevel = happinessLevelFromMood(currentMood);
  const scopedHints =
    hintScope === "all"
      ? hints
      : hints.filter((hint) => hint.scope === hintScope);
  const activeHint =
    scopedHints.length > 0 ? scopedHints[hintIndex % scopedHints.length] : null;

  const visibleTemplates =
    selectedCategory === "all"
      ? templates
      : templates.filter((tpl) => tpl.category === selectedCategory);

  const triggerStamp = (template: RefreshTemplate): void => {
    onStamp({
      templateId: template.id,
      label: template.label,
      icon: template.icon,
      category: template.category,
      happinessLevel: currentLevel,
      mood: currentMood,
    });
    setRecentBurstId(template.id);
    window.setTimeout(() => {
      setRecentBurstId((prev) => (prev === template.id ? null : prev));
    }, 480);
  };

  const handleStampHint = (hint: RefreshHint): void => {
    onStamp({
      templateId: null,
      label: hint.label,
      icon: hint.icon,
      category: hint.category,
      happinessLevel: currentLevel,
      mood: currentMood,
    });
  };

  const handleNextHint = (): void => {
    if (scopedHints.length <= 1) return;
    setHintIndex((prev) => (prev + 1) % scopedHints.length);
  };

  const handleSelectHintScope = (nextScope: "all" | RefreshHintScope): void => {
    setHintScope(nextScope);
    setHintIndex(0);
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
      happinessLevel: currentLevel,
      mood: currentMood,
    });
    if (saveAsTemplate && onAddCustomTemplate) {
      onAddCustomTemplate({
        label: trimmed,
        icon: quickIcon,
        category: quickCategory,
        defaultHappiness: currentLevel,
      });
    }
    setQuickLabel("");
    setSaveAsTemplate(false);
  };

  return (
    <section
      className="stamp-pad"
      aria-label="リフレッシュスタンプパッド"
      style={moodToCssVars(moodDesc) as CSSProperties}
    >
      <div className="mood-card card-soft">
        <div className="mood-card__header">
          <div>
            <span className="eyebrow">いまの気分（2Dマップ）</span>
            <strong className="mood-card__current">
              <span aria-hidden="true">{moodDesc.icon}</span> {moodDesc.label}
            </strong>
          </div>
          <span
            className="mood-current-pill"
            style={{
              backgroundColor: moodDesc.surface,
              borderColor: moodDesc.border,
              color: moodDesc.text,
            }}
          >
            このまま下のスタンプを押せます
          </span>
        </div>

        <MoodMap2D
          value={currentMood}
          onChange={setCurrentMood}
          trajectory={trajectory}
          ariaLabel="いまの気分を選ぶ2Dマップ"
        />

        {locationHint && (
          <p className="location-hint-pill">
            <span aria-hidden="true">📍</span> {locationHint}
          </p>
        )}
      </div>

      {activeHint && (
        <aside
          className="escape-hint-card card-soft"
          aria-label="プチ家出・おうちリフレッシュのヒント"
        >
          <div className="escape-hint-card__top">
            <div className="escape-hint-card__heading">
              <span className="eyebrow">ちょっと気分転換のヒント</span>
              <span className="escape-hint-card__badge">
                {activeHint.scope === "home" ? "🏡 おうち" : "🎒 プチ家出"}
              </span>
            </div>
            <div className="escape-hint-card__actions">
              <div
                className="hint-scope-group"
                role="group"
                aria-label="ヒントの切り替え"
              >
                {HINT_SCOPE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`hint-scope-btn ${hintScope === opt.id ? "is-active" : ""}`}
                    aria-pressed={hintScope === opt.id}
                    onClick={() => handleSelectHintScope(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {scopedHints.length > 1 && (
                <button
                  type="button"
                  className="btn-soft-small"
                  onClick={handleNextHint}
                >
                  べつのヒント
                </button>
              )}
            </div>
          </div>
          <div className="escape-hint-card__body">
            <span className="escape-hint-card__icon" aria-hidden="true">
              {activeHint.icon}
            </span>
            <p className="escape-hint-card__text">{activeHint.prompt}</p>
            <button
              type="button"
              className="btn-soft-small escape-hint-card__cta"
              onClick={() => handleStampHint(activeHint)}
            >
              これをスタンプ
            </button>
          </div>
        </aside>
      )}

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
          return (
            <button
              key={cat}
              type="button"
              className={`filter-chip ${isSelected ? "is-active" : ""}`}
              aria-pressed={isSelected}
              onClick={() => setSelectedCategory(cat)}
            >
              {theme.shortName}
            </button>
          );
        })}
      </div>

      <div className="stamp-grid">
        {visibleTemplates.map((template) => {
          const theme = CATEGORY_THEMES[template.category];
          const isBurst = recentBurstId === template.id;

          return (
            <button
              key={template.id}
              type="button"
              className={`stamp-tile ${isBurst ? "is-stamped" : ""}`}
              onClick={() => triggerStamp(template)}
              aria-label={`${template.label}（${theme.shortName}・気分：${moodDesc.label}）をスタンプ`}
            >
              <span className="stamp-tile__icon" aria-hidden="true">
                {template.icon}
              </span>
              <span className="stamp-tile__label">{template.label}</span>
              <span className="stamp-tile__meta">{theme.shortName}</span>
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
            placeholder="例：ぷちリッチなトースト、今晩のお酒が美味かった、ちょっと家出…"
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

        {onAddCustomTemplate && (
          <label
            htmlFor={saveTemplateCheckboxId}
            className="save-template-option"
          >
            <input
              id={saveTemplateCheckboxId}
              type="checkbox"
              className="save-template-option__input"
              checked={saveAsTemplate}
              onChange={(e) => setSaveAsTemplate(e.target.checked)}
            />
            <span>マイリフレッシュにも残す（次回からワンタップ）</span>
          </label>
        )}
      </form>
    </section>
  );
}

import { useState, type CSSProperties } from "react";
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
  type RefreshTemplate,
} from "../domain/types";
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
  trajectory?: TrajectoryNode[];
  locationHint?: string | null;
}

const QUICK_ICONS = ["✨", "🌿", "☕", "🌼", "🌤️", "🐾", "🎵", "🚪"] as const;

export function StampPad({
  templates,
  onStamp,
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
  const [quickLabel, setQuickLabel] = useState("");
  const [quickCategory, setQuickCategory] = useState<RefreshCategory>("calm");
  const [quickIcon, setQuickIcon] = useState<string>("✨");

  const moodDesc = resolveMoodDescriptor(currentMood);
  const currentLevel = happinessLevelFromMood(currentMood);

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
    setQuickLabel("");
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
            placeholder="例：少し風が気持ちよかった、頭が重いから外に出た…"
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

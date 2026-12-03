import { useRef, useState, type CSSProperties } from "react";
import {
  buildDayRibbonGradient,
  getPastelPalette,
  paletteToCssVars,
} from "../domain/palette";
import type { DaySummary } from "../domain/summary";
import {
  CATEGORY_THEMES,
  HAPPINESS_LABELS,
  MOOD_ICONS,
  REFRESH_CATEGORIES,
  type HappinessLevel,
  type OptionalPackId,
  type PersistedState,
  type RefreshCategory,
  type RefreshDaySession,
} from "../domain/types";
import {
  TEMPLATE_PACKS,
  exportStateToJson,
  getSessionDates,
  importStateFromJson,
  type AddCustomTemplateInput,
} from "../storage/localStore";

interface ReflectionViewProps {
  state: PersistedState;
  session: RefreshDaySession;
  summary: DaySummary;
  onSelectDate: (date: string) => void;
  onUpdateReflection: (patch: {
    title?: string | null;
    diary?: string | null;
    highlightEventId?: string | null;
  }) => void;
  onTogglePack: (packId: OptionalPackId) => void;
  onAddCustomTemplate: (input: AddCustomTemplateInput) => void;
  onDeleteCustomTemplate: (templateId: string) => void;
  onImportState: (nextState: PersistedState) => void;
}

const CUSTOM_ICONS = ["🌸", "🍵", "📚", "🐾", "🌇", "🚲", "🎵", "🍦"] as const;

export function ReflectionView({
  state,
  session,
  summary,
  onSelectDate,
  onUpdateReflection,
  onTogglePack,
  onAddCustomTemplate,
  onDeleteCustomTemplate,
  onImportState,
}: ReflectionViewProps) {
  const [customLabel, setCustomLabel] = useState("");
  const [customIcon, setCustomIcon] = useState<string>("🌸");
  const [customCategory, setCustomCategory] = useState<RefreshCategory>("calm");
  const [customHappiness, setCustomHappiness] = useState<HappinessLevel>(4);
  const [transferMsg, setTransferMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const recordedDates = getSessionDates(state);
  const highlightEvent =
    session.events.find((e) => e.id === session.highlightEventId) ??
    summary.specialEvents[0] ??
    null;

  const specialTagEntries = Object.entries(summary.specialTagCounts).sort(
    (a, b) => b[1] - a[1]
  );

  const handleCreateTemplate = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = customLabel.trim();
    if (!trimmed) return;
    onAddCustomTemplate({
      label: trimmed,
      icon: customIcon,
      category: customCategory,
      defaultHappiness: customHappiness,
    });
    setCustomLabel("");
  };

  const handleDownloadJson = () => {
    const json = exportStateToJson(state);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `sanpo-refresh-${session.date}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setTransferMsg("JSON ファイルを書き出しました。");
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(exportStateToJson(state));
      setTransferMsg("JSON をクリップボードにコピーしました。");
    } catch {
      setTransferMsg("クリップボードへのコピーに失敗しました。ファイル書き出しをお試しください。");
    }
  };

  const handleImportFile = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const migrated = importStateFromJson(text);
      onImportState(migrated);
      setTransferMsg("JSON データを安全に読み込みました！");
    } catch {
      setTransferMsg("JSON の読み込みに失敗しました。ファイル形式を確認してください。");
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  return (
    <section className="reflection-view" aria-label="1日のふりかえりと設定">
      {/* 1. Daily summary metrics & color harmony */}
      <div className="card-soft reflection-summary">
        <div
          className="reflection-ribbon"
          style={{ backgroundImage: buildDayRibbonGradient(session.events) }}
          aria-hidden="true"
        />
        <div className="section-heading">
          <div>
            <span className="eyebrow">1日のリフレッシュ集計</span>
            <h2>{summary.harmonyLabel}</h2>
          </div>
          <span className="count-pill">{session.date}</span>
        </div>

        <div className="metrics-grid">
          <div className="metric-box">
            <span className="metric-box__label">気分の変化</span>
            <strong className="metric-box__value">
              {summary.firstLevel && summary.lastLevel
                ? `${MOOD_ICONS[summary.firstLevel]}→${MOOD_ICONS[summary.lastLevel]}${
                    summary.moodDelta !== 0
                      ? ` (${summary.moodDelta > 0 ? `+${summary.moodDelta}` : summary.moodDelta})`
                      : ""
                  }`
                : "-"}
            </strong>
          </div>
          <div className="metric-box">
            <span className="metric-box__label">平均気分</span>
            <strong className="metric-box__value">
              {summary.averageHappiness > 0
                ? `Lv.${summary.averageHappiness}`
                : "-"}
            </strong>
          </div>
          <div className="metric-box">
            <span className="metric-box__label">スタンプ数</span>
            <strong className="metric-box__value">{summary.totalEvents}</strong>
          </div>
          <div className="metric-box">
            <span className="metric-box__label">スペシャル</span>
            <strong className="metric-box__value">★ {summary.specialCount}</strong>
          </div>
        </div>

        {/* Chronological mood curve */}
        {summary.moodTrajectory.length >= 2 && (
          <div className="reflection-trajectory">
            <div className="mood-journey-strip__head">
              <span className="eyebrow">時系列の気分ウェーブ</span>
              {summary.firstLevel && summary.lastLevel && (
                <span
                  className={`mood-delta-pill ${summary.moodDelta > 0 ? "is-up" : ""}`}
                >
                  {HAPPINESS_LABELS[summary.firstLevel]} →{" "}
                  {HAPPINESS_LABELS[summary.lastLevel]}
                </span>
              )}
            </div>
            <div className="mood-step-track">
              {summary.moodTrajectory.map((pt) => {
                const p = getPastelPalette(pt.category, pt.happinessLevel);
                const t = new Date(pt.timestamp);
                const hhmm = Number.isNaN(t.getTime())
                  ? "--:--"
                  : `${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`;
                return (
                  <div key={pt.eventId} className="mood-step-node">
                    <div className="mood-step-bar-wrap">
                      <span
                        className="mood-step-dot"
                        style={{
                          bottom: `${(pt.happinessLevel - 1) * 22}%`,
                          background: p.gradient,
                          borderColor: p.accent,
                        }}
                        title={`${hhmm} ${pt.label} (Lv.${pt.happinessLevel} ${p.moodLabel})`}
                      >
                        {pt.icon}
                      </span>
                    </div>
                    <span className="mood-step-time">{hhmm}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Category balance */}
        <div className="balance-section">
          <span className="eyebrow">彩りバランス</span>
          {summary.totalEvents === 0 ? (
            <p className="muted-caption">
              スタンプが増えると、ここに1日の彩りバランスが表示されます。
            </p>
          ) : (
            <>
              <div className="balance-bar" aria-hidden="true">
                {summary.categoryBalance
                  .filter((item) => item.count > 0)
                  .map((item) => (
                    <div
                      key={item.category}
                      className="balance-bar__seg"
                      style={{
                        width: `${Math.max(8, Math.round(item.ratio * 100))}%`,
                        backgroundColor: item.accentColor,
                      }}
                    />
                  ))}
              </div>
              <ul className="balance-legend">
                {summary.categoryBalance
                  .filter((item) => item.count > 0)
                  .map((item) => (
                    <li key={item.category} className="balance-legend__item">
                      <span
                        className="filter-chip__dot"
                        style={{ backgroundColor: item.accentColor }}
                        aria-hidden="true"
                      />
                      <span>{item.shortName}</span>
                      <strong>
                        {item.count}件 ({Math.round(item.ratio * 100)}%)
                      </strong>
                    </li>
                  ))}
              </ul>
            </>
          )}
        </div>
      </div>

      {/* 2. Highlight & Special tags */}
      <div className="card-soft">
        <div className="section-heading">
          <div>
            <span className="eyebrow">ハイライト＆スペシャル</span>
            <h2>とっておきの瞬間</h2>
          </div>
        </div>

        {highlightEvent ? (
          <div
            className="highlight-spotlight"
            style={
              paletteToCssVars(
                getPastelPalette(
                  highlightEvent.category,
                  highlightEvent.happinessLevel
                )
              ) as CSSProperties
            }
          >
            <div className="highlight-spotlight__badge">
              👑{" "}
              {session.highlightEventId === highlightEvent.id
                ? "今日のハイライト"
                : "スペシャルピックアップ"}
            </div>
            <div className="highlight-spotlight__main">
              <span className="highlight-spotlight__icon" aria-hidden="true">
                {highlightEvent.icon}
              </span>
              <div>
                <strong>{highlightEvent.label}</strong>
                <p>
                  Lv.{highlightEvent.happinessLevel}{" "}
                  {HAPPINESS_LABELS[highlightEvent.happinessLevel]}
                  {highlightEvent.specialTag
                    ? ` · ★ ${highlightEvent.specialTag}`
                    : ""}
                </p>
                {highlightEvent.memo && (
                  <p className="highlight-spotlight__memo">
                    {highlightEvent.memo}
                  </p>
                )}
              </div>
            </div>
          </div>
        ) : (
          <p className="muted-caption">
            タイムラインでイベントの「★」や「今日のハイライトに選ぶ」を押すと、ここに飾られます。
          </p>
        )}

        {session.events.length > 0 && (
          <label className="field-group" style={{ marginTop: 12 }}>
            <span>今日のハイライトを選ぶ</span>
            <select
              className="soft-select"
              value={session.highlightEventId ?? ""}
              onChange={(e) =>
                onUpdateReflection({
                  highlightEventId: e.target.value || null,
                })
              }
            >
              <option value="">（未選択）</option>
              {session.events.map((evt) => (
                <option key={evt.id} value={evt.id}>
                  {evt.icon} {evt.label}（Lv.{evt.happinessLevel}）
                </option>
              ))}
            </select>
          </label>
        )}

        {specialTagEntries.length > 0 && (
          <div className="special-summary-tags">
            {specialTagEntries.map(([tag, count]) => (
              <span key={tag} className="badge-special">
                ★ {tag} ×{count}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* 3. Daily diary & past days */}
      <div className="card-soft reflection-diary">
        <div className="section-heading">
          <div>
            <span className="eyebrow">ゆるっと日別日記</span>
            <h2>今日のひとこと日記</h2>
          </div>
        </div>

        <label className="field-group">
          <span>今日のタイトル</span>
          <input
            type="text"
            className="soft-input"
            value={session.title ?? ""}
            onChange={(e) => onUpdateReflection({ title: e.target.value })}
            placeholder="例：金木犀の香る夕方さんぽ"
            maxLength={50}
          />
        </label>

        <label className="field-group" style={{ marginTop: 10 }}>
          <span>ふりかえりメモ・日記</span>
          <textarea
            className="soft-textarea"
            rows={4}
            value={session.diary ?? ""}
            onChange={(e) => onUpdateReflection({ diary: e.target.value })}
            placeholder="今日いちばん心がほどけた瞬間や、また歩きたい道のことなどを自由に…"
          />
        </label>

        {recordedDates.length > 0 && (
          <div className="past-days-block">
            <span className="eyebrow">記録のある日</span>
            <div className="preset-chips">
              {recordedDates.slice(0, 10).map((dateKey) => (
                <button
                  key={dateKey}
                  type="button"
                  className={`preset-chip ${
                    dateKey === session.date ? "is-active" : ""
                  }`}
                  onClick={() => onSelectDate(dateKey)}
                >
                  {dateKey} ({state.sessions[dateKey]?.events.length ?? 0})
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 4. Standard Packs ON/OFF */}
      <div className="card-soft">
        <div className="section-heading">
          <div>
            <span className="eyebrow">定番4パックのカスタマイズ</span>
            <h2>スタンプパック設定</h2>
          </div>
        </div>
        <p className="muted-caption" style={{ marginTop: 0 }}>
          基本の7スタンプに加えて、気分に合わせて定番パックを ON / OFF できます。
        </p>

        <ul className="pack-list">
          {TEMPLATE_PACKS.map((pack) => {
            const enabled = Boolean(state.settings.enabledPacks[pack.id]);
            return (
              <li key={pack.id} className="pack-row">
                <div className="pack-row__info">
                  <span className="pack-row__icon" aria-hidden="true">
                    {pack.icon}
                  </span>
                  <div>
                    <strong>{pack.name}</strong>
                    <p>{pack.description}</p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  className={`pack-switch ${enabled ? "is-on" : ""}`}
                  onClick={() => onTogglePack(pack.id)}
                >
                  <span>{enabled ? "ON" : "OFF"}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* 5. Custom Templates */}
      <div className="card-soft">
        <div className="section-heading">
          <div>
            <span className="eyebrow">マイスタンプ追加</span>
            <h2>マイテンプレート</h2>
          </div>
          <span className="count-pill">
            {state.settings.customTemplates.length} 個
          </span>
        </div>

        <form className="custom-tpl-form" onSubmit={handleCreateTemplate}>
          <div className="quick-icon-row" role="group" aria-label="アイコン候補">
            {CUSTOM_ICONS.map((ic) => (
              <button
                key={ic}
                type="button"
                className={`icon-mini-btn ${customIcon === ic ? "is-active" : ""}`}
                aria-pressed={customIcon === ic}
                onClick={() => setCustomIcon(ic)}
              >
                {ic}
              </button>
            ))}
          </div>

          <div className="form-row-inline">
            <label className="field-group field-icon">
              <span>アイコン</span>
              <input
                type="text"
                className="soft-input"
                value={customIcon}
                onChange={(e) => setCustomIcon(e.target.value)}
                maxLength={4}
              />
            </label>
            <label className="field-group field-grow">
              <span>スタンプ名</span>
              <input
                type="text"
                className="soft-input"
                value={customLabel}
                onChange={(e) => setCustomLabel(e.target.value)}
                placeholder="例：お気に入りの神社におまいり"
                maxLength={32}
                required
              />
            </label>
          </div>

          <div className="form-row-inline">
            <label className="field-group field-grow">
              <span>カテゴリ</span>
              <select
                className="soft-select"
                value={customCategory}
                onChange={(e) =>
                  setCustomCategory(e.target.value as RefreshCategory)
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
              <span>初期の気分</span>
              <select
                className="soft-select"
                value={customHappiness}
                onChange={(e) =>
                  setCustomHappiness(Number(e.target.value) as HappinessLevel)
                }
              >
                {([1, 2, 3, 4, 5] as HappinessLevel[]).map((lv) => (
                  <option key={lv} value={lv}>
                    Lv.{lv} {HAPPINESS_LABELS[lv]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <button
            type="submit"
            className="btn-pastel-primary"
            disabled={customLabel.trim().length === 0}
          >
            マイスタンプを追加
          </button>
        </form>

        {state.settings.customTemplates.length > 0 && (
          <ul className="custom-tpl-list">
            {state.settings.customTemplates.map((tpl) => {
              const p = getPastelPalette(tpl.category, tpl.defaultHappiness);
              return (
                <li
                  key={tpl.id}
                  className="custom-tpl-item"
                  style={paletteToCssVars(p) as CSSProperties}
                >
                  <span>
                    {tpl.icon} <strong>{tpl.label}</strong>（
                    {CATEGORY_THEMES[tpl.category].shortName}）
                  </span>
                  <button
                    type="button"
                    className="btn-soft-small"
                    onClick={() => onDeleteCustomTemplate(tpl.id)}
                  >
                    削除
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* 6. JSON Export / Import */}
      <div className="card-soft">
        <div className="section-heading">
          <div>
            <span className="eyebrow">ローカルデータのバックアップ</span>
            <h2>JSON エクスポート / インポート</h2>
          </div>
        </div>
        <div className="map-toolbar__buttons">
          <button
            type="button"
            className="btn-pastel-primary"
            onClick={handleDownloadJson}
          >
            JSON ファイルを書き出す
          </button>
          <button type="button" className="btn-soft" onClick={handleCopyJson}>
            JSON をコピー
          </button>
          <label className="btn-soft file-upload-btn">
            JSON を読み込む
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={handleImportFile}
            />
          </label>
        </div>
        {transferMsg && <p className="location-hint-pill">{transferMsg}</p>}
      </div>
    </section>
  );
}

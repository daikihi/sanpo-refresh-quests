import { useEffect, useRef, useState, type CSSProperties } from "react";
import { getPastelPalette, paletteToCssVars } from "../domain/palette";
import {
  CATEGORY_THEMES,
  HAPPINESS_LABELS,
  MOOD_ICONS,
  type GeoPoint,
  type HappinessLevel,
  type RefreshEvent,
  type RefreshTemplate,
} from "../domain/types";
import { SanpoMapController } from "../map/mapView";
import type { StampPayload } from "./StampPad";

interface MapTabViewProps {
  events: RefreshEvent[];
  templates: RefreshTemplate[];
  onStampAtLocation: (payload: StampPayload, location: GeoPoint) => void;
}

const HAPPINESS_LEVELS: readonly HappinessLevel[] = [1, 2, 3, 4, 5];

export function MapTabView({
  events,
  templates,
  onStampAtLocation,
}: MapTabViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<SanpoMapController | null>(null);

  const [draftPoint, setDraftPoint] = useState<GeoPoint | null>(null);
  const [placeLabel, setPlaceLabel] = useState("");
  const [selectedLevel, setSelectedLevel] = useState<HappinessLevel>(2);
  const [locating, setLocating] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const pinnedEvents = events.filter((e) => e.location !== null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const controller = new SanpoMapController({
      container,
      initialEvents: events,
      onPickLocation: (point) => {
        setDraftPoint(point);
        setStatusMessage(
          `地点を選択しました (${point.lat.toFixed(4)}, ${point.lng.toFixed(4)})。下からスタンプを押せます。`
        );
      },
      onError: (msg) => setStatusMessage(msg),
    });

    controllerRef.current = controller;
    return () => {
      controller.destroy();
      controllerRef.current = null;
    };
    // Initialize map once on mount; events sync in the effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    controllerRef.current?.setEvents(events);
  }, [events]);

  useEffect(() => {
    controllerRef.current?.setDraftLocation(draftPoint);
  }, [draftPoint]);

  const handleUseCurrentLocation = () => {
    if (!("geolocation" in navigator)) {
      setStatusMessage("このブラウザでは位置情報（Geolocation）が利用できません。地図をタップして地点を選んでください。");
      return;
    }

    setLocating(true);
    setStatusMessage("現在地を取得しています…");

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const point: GeoPoint = {
          lat: Number(position.coords.latitude.toFixed(6)),
          lng: Number(position.coords.longitude.toFixed(6)),
        };
        setLocating(false);
        setDraftPoint(point);
        setPlaceLabel((prev) => prev || "現在地");
        setStatusMessage("現在地にピンを置きました。スタンプを選んで記録しましょう！");
        controllerRef.current?.flyTo(point.lng, point.lat, 16);
      },
      () => {
        setLocating(false);
        setStatusMessage(
          "現在地を取得できませんでした。位置情報の許可を確認するか、地図をタップしてピンを置いてください。"
        );
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleStampHere = (template: RefreshTemplate) => {
    if (!draftPoint) return;
    onStampAtLocation(
      {
        templateId: template.id,
        label: template.label,
        icon: template.icon,
        category: template.category,
        happinessLevel: selectedLevel,
      },
      {
        lat: draftPoint.lat,
        lng: draftPoint.lng,
        placeLabel: placeLabel.trim() || null,
      }
    );
    setDraftPoint(null);
    setPlaceLabel("");
    setStatusMessage(`「${template.label}」を地図にピン留めしました！`);
  };

  return (
    <section className="map-tab" aria-label="さんぽマップビュー">
      <div className="section-heading">
        <div>
          <span className="eyebrow">MapLibre + OpenFreeMap</span>
          <h2>さんぽマップ</h2>
        </div>
        <span className="count-pill">📍 ピン {pinnedEvents.length} 件</span>
      </div>

      <div className="map-toolbar card-soft">
        <div className="map-toolbar__buttons">
          <button
            type="button"
            className="btn-pastel-primary"
            onClick={handleUseCurrentLocation}
            disabled={locating}
          >
            {locating ? "現在地を取得中…" : "📍 現在地にピンを置く"}
          </button>
          {pinnedEvents.length > 0 && (
            <button
              type="button"
              className="btn-soft"
              onClick={() => controllerRef.current?.fitEvents(events)}
            >
              今日のピン全体を見る
            </button>
          )}
        </div>
        <p className="map-toolbar__hint">
          {statusMessage ??
            "地図上の好きな場所をタップすると、その地点にリフレッシュスタンプを配置できます。"}
        </p>
      </div>

      <div className="map-frame card-soft">
        <div
          ref={containerRef}
          className="map-canvas"
          aria-label="OpenFreeMap インタラクティブ地図"
        />
      </div>

      {draftPoint && (
        <div className="map-stamp-drawer card-soft">
          <div className="map-stamp-drawer__header">
            <div>
              <span className="eyebrow">選択中のピンにスタンプ</span>
              <strong>
                📍 {draftPoint.lat.toFixed(4)}, {draftPoint.lng.toFixed(4)}
              </strong>
            </div>
            <button
              type="button"
              className="btn-soft-small"
              onClick={() => {
                setDraftPoint(null);
                setPlaceLabel("");
              }}
            >
              ピンをキャンセル
            </button>
          </div>

          <div className="form-row-inline">
            <label className="field-group field-grow">
              <span>場所メモ（任意）</span>
              <input
                type="text"
                className="soft-input"
                value={placeLabel}
                onChange={(e) => setPlaceLabel(e.target.value)}
                placeholder="例：川沿いのベンチ、角のカフェ"
                maxLength={32}
              />
            </label>
          </div>

          <div className="field-group">
            <span>いまの気分（1〜5）</span>
            <div className="happiness-pills">
              {HAPPINESS_LEVELS.map((level) => {
                const p = getPastelPalette("nature", level);
                return (
                  <button
                    key={level}
                    type="button"
                    className={`happiness-pill ${
                      selectedLevel === level ? "is-active" : ""
                    }`}
                    aria-pressed={selectedLevel === level}
                    style={paletteToCssVars(p) as CSSProperties}
                    onClick={() => setSelectedLevel(level)}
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
          </div>

          <div className="map-template-chips">
            {templates.map((tpl) => {
              const p = getPastelPalette(tpl.category, selectedLevel);
              return (
                <button
                  key={tpl.id}
                  type="button"
                  className="map-template-chip"
                  style={paletteToCssVars(p) as CSSProperties}
                  onClick={() => handleStampHere(tpl)}
                >
                  <span aria-hidden="true">{tpl.icon}</span>
                  <span>{tpl.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="card-soft">
        <div className="mini-recent__header">
          <span>今日のピン付きスポット ({pinnedEvents.length})</span>
        </div>
        {pinnedEvents.length === 0 ? (
          <p className="muted-caption">
            まだ地図にピン留めされたスタンプはありません。「現在地にピンを置く」または地図をタップして追加してみましょう。
          </p>
        ) : (
          <ul className="pinned-list">
            {pinnedEvents.map((evt) => {
              const p = getPastelPalette(evt.category, evt.happinessLevel);
              const theme = CATEGORY_THEMES[evt.category];
              return (
                <li key={evt.id}>
                  <button
                    type="button"
                    className="pinned-list-item"
                    style={paletteToCssVars(p) as CSSProperties}
                    onClick={() => {
                      if (evt.location) {
                        controllerRef.current?.flyTo(
                          evt.location.lng,
                          evt.location.lat,
                          16
                        );
                      }
                    }}
                  >
                    <span className="pinned-list-item__icon" aria-hidden="true">
                      {evt.icon}
                    </span>
                    <span className="pinned-list-item__body">
                      <strong>{evt.label}</strong>
                      <small>
                        {theme.shortName} · Lv.{evt.happinessLevel} {p.moodLabel}
                        {evt.location?.placeLabel
                          ? ` · ${evt.location.placeLabel}`
                          : ""}
                      </small>
                    </span>
                    <span aria-hidden="true">↗</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

import { useRef, type PointerEvent as ReactPointerEvent } from "react";
import {
  MOOD_PRESETS,
  clampMoodAxis,
  resolveMoodDescriptor,
} from "../domain/palette";
import type { MoodPoint } from "../domain/types";

export interface TrajectoryNode {
  id: string;
  label: string;
  icon: string;
  mood: MoodPoint;
  timeLabel?: string;
}

interface MoodMap2DProps {
  value?: MoodPoint;
  onChange?: (next: MoodPoint) => void;
  trajectory?: TrajectoryNode[];
  compact?: boolean;
  readOnly?: boolean;
  showPresets?: boolean;
  ariaLabel?: string;
}

function moodToPercent(point: MoodPoint): { x: number; y: number } {
  const x = ((clampMoodAxis(point.valence) + 1) / 2) * 100;
  // arousal +1 is top (0%), -1 is bottom (100%)
  const y = ((1 - clampMoodAxis(point.arousal)) / 2) * 100;
  return {
    x: Math.max(6, Math.min(94, x)),
    y: Math.max(8, Math.min(92, y)),
  };
}

export function MoodMap2D({
  value = { valence: 0, arousal: 0 },
  onChange,
  trajectory = [],
  compact = false,
  readOnly = false,
  showPresets = !readOnly,
  ariaLabel = "2D気分マップ",
}: MoodMap2DProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const descriptor = resolveMoodDescriptor(value);
  const thumbPos = moodToPercent(value);

  const updateFromClientCoords = (clientX: number, clientY: number) => {
    if (readOnly || !onChange || !padRef.current) return;
    const rect = padRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const relX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const relY = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const valence = clampMoodAxis(relX * 2 - 1);
    const arousal = clampMoodAxis(1 - relY * 2);
    onChange({ valence, arousal });
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (readOnly) return;
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClientCoords(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (readOnly || !draggingRef.current) return;
    updateFromClientCoords(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (readOnly || !onChange) return;
    const step = 0.2;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      onChange({ ...value, valence: clampMoodAxis(value.valence + step) });
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      onChange({ ...value, valence: clampMoodAxis(value.valence - step) });
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      onChange({ ...value, arousal: clampMoodAxis(value.arousal + step) });
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      onChange({ ...value, arousal: clampMoodAxis(value.arousal - step) });
    }
  };

  const trajectoryCoords = trajectory.map((node) => ({
    ...node,
    pos: moodToPercent(node.mood),
    desc: resolveMoodDescriptor(node.mood),
  }));

  const pathD =
    trajectoryCoords.length >= 2
      ? trajectoryCoords
          .map(
            (pt, idx) =>
              `${idx === 0 ? "M" : "L"} ${pt.pos.x.toFixed(1)} ${pt.pos.y.toFixed(1)}`
          )
          .join(" ")
      : "";

  return (
    <div className={`mood-map-wrapper ${compact ? "is-compact" : ""}`}>
      <div
        ref={padRef}
        className={`mood-map-canvas ${readOnly ? "is-readonly" : ""}`}
        role={readOnly ? "img" : "application"}
        tabIndex={readOnly ? undefined : 0}
        aria-label={
          readOnly
            ? `${ariaLabel}（${trajectory.length}件の移動軌跡）`
            : `${ariaLabel}：現在 ${descriptor.label}。クリック、ドラッグ、または矢印キーで位置を調整できます`
        }
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={handleKeyDown}
      >
        <div className="mood-map-axis mood-map-axis--h" aria-hidden="true" />
        <div className="mood-map-axis mood-map-axis--v" aria-hidden="true" />

        <span className="mood-corner mood-corner--tl" aria-hidden="true">
          ⚡ イライラ
        </span>
        <span className="mood-corner mood-corner--tr" aria-hidden="true">
          ☀️ すっきり
        </span>
        <span className="mood-corner mood-corner--bl" aria-hidden="true">
          🌧️ 憂鬱
        </span>
        <span className="mood-corner mood-corner--br" aria-hidden="true">
          🌿 ほっと
        </span>

        {trajectoryCoords.length > 0 && (
          <svg
            className="mood-trajectory-svg"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {pathD && (
              <path
                d={pathD}
                fill="none"
                stroke="#4a6b5d"
                strokeWidth="1.4"
                strokeDasharray="2.8 2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.72"
              />
            )}
          </svg>
        )}

        {trajectoryCoords.map((pt, idx) => {
          const isLast = idx === trajectoryCoords.length - 1;
          return (
            <span
              key={pt.id}
              className={`mood-trajectory-node ${isLast ? "is-latest" : ""}`}
              style={{
                left: `${pt.pos.x}%`,
                top: `${pt.pos.y}%`,
                backgroundColor: pt.desc.surface,
                borderColor: pt.desc.accent,
              }}
              title={`${pt.timeLabel ? `${pt.timeLabel} ` : ""}${pt.label}（${pt.desc.label}）`}
            >
              {readOnly ? pt.icon : idx + 1}
            </span>
          );
        })}

        {!readOnly && (
          <div
            className="mood-map-thumb"
            style={{
              left: `${thumbPos.x}%`,
              top: `${thumbPos.y}%`,
              borderColor: descriptor.accent,
            }}
            aria-hidden="true"
          >
            <span>{descriptor.icon}</span>
          </div>
        )}
      </div>

      {showPresets && onChange && (
        <div className="mood-preset-row" role="group" aria-label="気分のクイック選択">
          {MOOD_PRESETS.map((preset) => {
            const isSelected = descriptor.zone === preset.zone;
            const pDesc = resolveMoodDescriptor(preset.point);
            return (
              <button
                key={preset.zone}
                type="button"
                className={`mood-preset-btn ${isSelected ? "is-active" : ""}`}
                aria-pressed={isSelected}
                style={
                  isSelected
                    ? {
                        backgroundColor: pDesc.surface,
                        borderColor: pDesc.accent,
                        color: pDesc.text,
                      }
                    : undefined
                }
                onClick={() => onChange(preset.point)}
              >
                <span aria-hidden="true">{preset.icon}</span>
                <span>{preset.shortLabel}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

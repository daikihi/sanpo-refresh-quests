import maplibregl, {
  type GeoJSONSource,
  type Map as MapLibreMap,
  type Marker,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { getPastelPalette } from "../domain/palette";
import { CATEGORY_THEMES, type GeoPoint, type RefreshEvent } from "../domain/types";

export const OPENFREEMAP_STYLE_URL =
  "https://tiles.openfreemap.org/styles/liberty";

const DEFAULT_CENTER: [number, number] = [139.7671, 35.6812]; // Tokyo Station area
const ROUTE_SOURCE_ID = "sanpo-route-source";
const ROUTE_LAYER_ID = "sanpo-route-layer";

export interface SanpoMapOptions {
  container: HTMLElement;
  initialEvents?: RefreshEvent[];
  onPickLocation?: (point: GeoPoint) => void;
  onSelectEvent?: (event: RefreshEvent) => void;
  onError?: (message: string) => void;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function createEventMarkerElement(event: RefreshEvent): HTMLButtonElement {
  const palette = getPastelPalette(event.category, event.happinessLevel);
  const el = document.createElement("button");
  el.type = "button";
  el.className = `sanpo-map-pin ${event.isSpecial ? "is-special" : ""}`;
  el.style.background = palette.gradient;
  el.style.borderColor = palette.accent;
  el.style.color = palette.text;
  el.setAttribute(
    "aria-label",
    `${event.label}（Lv.${event.happinessLevel} ${palette.moodLabel}）`
  );

  const iconSpan = document.createElement("span");
  iconSpan.className = "sanpo-map-pin__icon";
  iconSpan.textContent = event.icon;
  el.appendChild(iconSpan);

  const lvSpan = document.createElement("span");
  lvSpan.className = "sanpo-map-pin__lv";
  lvSpan.textContent = String(event.happinessLevel);
  el.appendChild(lvSpan);

  return el;
}

function createDraftMarkerElement(): HTMLDivElement {
  const el = document.createElement("div");
  el.className = "sanpo-draft-pin";
  el.setAttribute("aria-label", "選択中のスタンプ地点");
  el.textContent = "📍";
  return el;
}

export class SanpoMapController {
  private map: MapLibreMap | null = null;
  private eventMarkers: Marker[] = [];
  private draftMarker: Marker | null = null;
  private styleLoaded = false;
  private pendingEvents: RefreshEvent[] = [];
  private readonly onSelectEvent?: (event: RefreshEvent) => void;

  constructor(options: SanpoMapOptions) {
    this.onSelectEvent = options.onSelectEvent;
    this.pendingEvents = options.initialEvents ?? [];

    const firstPinned = this.pendingEvents.find((e) => e.location !== null);
    const center: [number, number] = firstPinned?.location
      ? [firstPinned.location.lng, firstPinned.location.lat]
      : DEFAULT_CENTER;

    try {
      const map = new maplibregl.Map({
        container: options.container,
        style: OPENFREEMAP_STYLE_URL,
        center,
        zoom: 14,
        attributionControl: { compact: true },
      });

      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");

      map.on("load", () => {
        this.styleLoaded = true;
        this.ensureRouteLayer();
        this.updateRouteGeoJson(this.pendingEvents);
      });

      map.on("click", (evt) => {
        const point: GeoPoint = {
          lat: Number(evt.lngLat.lat.toFixed(6)),
          lng: Number(evt.lngLat.lng.toFixed(6)),
        };
        this.setDraftLocation(point);
        options.onPickLocation?.(point);
      });

      map.on("error", () => {
        options.onError?.(
          "地図タイルの読み込みに失敗しました（オフラインまたは接続不安定の可能性があります）。"
        );
      });

      this.map = map;
      this.setEvents(this.pendingEvents);
    } catch {
      options.onError?.(
        "この環境では WebGL 地図を初期化できませんでした。タイムラインや現在地スタンプは引き続き利用できます。"
      );
    }
  }

  private ensureRouteLayer(): void {
    if (!this.map || !this.styleLoaded) return;
    if (!this.map.getSource(ROUTE_SOURCE_ID)) {
      this.map.addSource(ROUTE_SOURCE_ID, {
        type: "geojson",
        data: {
          type: "Feature",
          properties: {},
          geometry: { type: "LineString", coordinates: [] },
        },
      });
    }
    if (!this.map.getLayer(ROUTE_LAYER_ID)) {
      this.map.addLayer({
        id: ROUTE_LAYER_ID,
        type: "line",
        source: ROUTE_SOURCE_ID,
        layout: {
          "line-join": "round",
          "line-cap": "round",
        },
        paint: {
          "line-color": "#4e8c72",
          "line-width": 4,
          "line-dasharray": [2, 2],
          "line-opacity": 0.72,
        },
      });
    }
  }

  private updateRouteGeoJson(events: RefreshEvent[]): void {
    if (!this.map || !this.styleLoaded) return;
    const source = this.map.getSource(ROUTE_SOURCE_ID) as
      | GeoJSONSource
      | undefined;
    if (!source) return;

    const coordinates = events
      .filter((e): e is RefreshEvent & { location: GeoPoint } => e.location !== null)
      .map((e) => [e.location.lng, e.location.lat]);

    source.setData({
      type: "Feature",
      properties: {},
      geometry: {
        type: "LineString",
        coordinates,
      },
    });
  }

  public setEvents(events: RefreshEvent[]): void {
    this.pendingEvents = events;
    if (!this.map) return;

    for (const marker of this.eventMarkers) {
      marker.remove();
    }
    this.eventMarkers = [];

    for (const event of events) {
      if (!event.location) continue;
      const el = createEventMarkerElement(event);
      const palette = getPastelPalette(event.category, event.happinessLevel);
      const theme = CATEGORY_THEMES[event.category];

      const popupHtml = `
        <div class="sanpo-map-popup">
          <strong>${escapeHtml(event.icon)} ${escapeHtml(event.label)}</strong>
          <div>${escapeHtml(theme.shortName)} · Lv.${event.happinessLevel} ${escapeHtml(palette.moodLabel)}</div>
          ${event.location.placeLabel ? `<div>📍 ${escapeHtml(event.location.placeLabel)}</div>` : ""}
          ${event.memo ? `<p>${escapeHtml(event.memo)}</p>` : ""}
        </div>
      `;

      const popup = new maplibregl.Popup({ offset: 22 }).setHTML(popupHtml);
      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([event.location.lng, event.location.lat])
        .setPopup(popup)
        .addTo(this.map);

      el.addEventListener("click", (e) => {
        e.stopPropagation();
        this.onSelectEvent?.(event);
      });

      this.eventMarkers.push(marker);
    }

    this.updateRouteGeoJson(events);
  }

  public setDraftLocation(point: GeoPoint | null): void {
    if (!this.map) return;
    if (!point) {
      this.draftMarker?.remove();
      this.draftMarker = null;
      return;
    }

    if (!this.draftMarker) {
      this.draftMarker = new maplibregl.Marker({
        element: createDraftMarkerElement(),
      })
        .setLngLat([point.lng, point.lat])
        .addTo(this.map);
    } else {
      this.draftMarker.setLngLat([point.lng, point.lat]);
    }
  }

  public flyTo(lng: number, lat: number, zoom = 15): void {
    this.map?.flyTo({
      center: [lng, lat],
      zoom,
      duration: 650,
    });
  }

  public fitEvents(events: RefreshEvent[]): void {
    if (!this.map) return;
    const pinned = events.filter(
      (e): e is RefreshEvent & { location: GeoPoint } => e.location !== null
    );
    if (pinned.length === 0) return;
    if (pinned.length === 1) {
      this.flyTo(pinned[0].location.lng, pinned[0].location.lat, 15);
      return;
    }

    const bounds = new maplibregl.LngLatBounds();
    for (const evt of pinned) {
      bounds.extend([evt.location.lng, evt.location.lat]);
    }
    this.map.fitBounds(bounds, { padding: 56, maxZoom: 16, duration: 650 });
  }

  public destroy(): void {
    for (const marker of this.eventMarkers) {
      marker.remove();
    }
    this.eventMarkers = [];
    this.draftMarker?.remove();
    this.draftMarker = null;
    this.map?.remove();
    this.map = null;
  }
}

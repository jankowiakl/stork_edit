import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import type { GpsPoint, PhotoSummary } from "@/lib/types";

type MapApi = {
  setPosition: (lat: number, lon: number, photoLine: [number, number][], gpsSegment: [number, number][]) => void;
  setTrack: (photos: PhotoSummary[], gps: GpsPoint[]) => void;
  setView: (lat: number, lon: number, zoom?: number) => void;
  setBasemap: (key: string) => void;
  invalidate: () => void;
};

const BASES: Record<string, { url: string; attr: string; labels?: string }> = {
  osmStd: {
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attr: "&copy; OpenStreetMap",
  },
  osmDE: {
    url: "https://{s}.tile.openstreetmap.de/{z}/{x}/{y}.png",
    attr: "&copy; OpenStreetMap",
  },
  cartoPos: {
    url: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
    attr: "&copy; OSM &copy; CARTO",
  },
  cartoVoy: {
    url: "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
    attr: "&copy; OSM &copy; CARTO",
  },
  opentopo: {
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    attr: "&copy; OpenStreetMap, SRTM",
  },
  esriImagery: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attr: "Tiles &copy; Esri",
  },
  esriImageryLabels: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/Services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attr: "Tiles &copy; Esri",
    labels: "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
  },
};

export function FlightMaps({
  followEl,
  overviewEl,
  apiRef,
  followMode,
  followZoom,
  onReady,
}: {
  followEl: React.RefObject<HTMLDivElement | null>;
  overviewEl: React.RefObject<HTMLDivElement | null>;
  apiRef: React.MutableRefObject<MapApi | null>;
  followMode: string;
  followZoom: number;
  onReady?: (api: MapApi) => void;
}) {
  const followModeRef = useRef(followMode);
  const followZoomRef = useRef(followZoom);
  const onReadyRef = useRef(onReady);
  followModeRef.current = followMode;
  followZoomRef.current = followZoom;
  onReadyRef.current = onReady;

  useEffect(() => {
    let cancelled = false;
    let follow: import("leaflet").Map | null = null;
    let overview: import("leaflet").Map | null = null;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !followEl.current || !overviewEl.current) return;

      const followMap = L.map(followEl.current, { zoomControl: true, attributionControl: true }).setView([50.4, 17.9], 6);
      const overviewMap = L.map(overviewEl.current, {
        zoomControl: false,
        attributionControl: false,
        dragging: false,
        scrollWheelZoom: false,
      }).setView([50.4, 17.9], 4);
      follow = followMap;
      overview = overviewMap;

      const makeBase = (key: string, map: import("leaflet").Map) => {
        const def = BASES[key] ?? BASES.esriImageryLabels;
        const base = L.tileLayer(def.url, { maxZoom: 19, attribution: def.attr });
        if (def.labels) {
          if (!map.getPane("labelsPane")) {
            map.createPane("labelsPane");
            map.getPane("labelsPane")!.style.zIndex = "450";
          }
          return L.layerGroup([base, L.tileLayer(def.labels, { pane: "labelsPane", maxZoom: 19, opacity: 0.95 })]);
        }
        return base;
      };

      let followBase: import("leaflet").Layer = makeBase("esriImageryLabels", followMap).addTo(followMap);
      let overviewBase: import("leaflet").Layer = makeBase("esriImageryLabels", overviewMap).addTo(overviewMap);

      for (const map of [followMap, overviewMap]) {
        if (!map.getPane("gpsBackgroundPane")) map.createPane("gpsBackgroundPane");
        map.getPane("gpsBackgroundPane")!.style.zIndex = "397";
        if (!map.getPane("gpsSegmentPane")) map.createPane("gpsSegmentPane");
        map.getPane("gpsSegmentPane")!.style.zIndex = "399";
      }

      const overviewGps = L.polyline([], {
        pane: "gpsBackgroundPane",
        color: "#73e0c1",
        weight: 2,
        opacity: 0.55,
        dashArray: "4 5",
        interactive: false,
      }).addTo(overviewMap);
      const followGps = L.polyline([], {
        pane: "gpsBackgroundPane",
        color: "#73e0c1",
        weight: 2,
        opacity: 0.58,
        dashArray: "5 6",
        interactive: false,
      }).addTo(followMap);
      const overviewSeg = L.polyline([], {
        pane: "gpsSegmentPane",
        color: "#ffd166",
        weight: 3,
        opacity: 0.9,
        interactive: false,
      }).addTo(overviewMap);
      const followSeg = L.polyline([], {
        pane: "gpsSegmentPane",
        color: "#ffd166",
        weight: 5,
        opacity: 0.95,
        interactive: false,
      }).addTo(followMap);
      const overviewLine = L.polyline([], { weight: 3, opacity: 0.85, color: "#3388ff" }).addTo(overviewMap);
      const followLine = L.polyline([], { weight: 4, opacity: 0.9, color: "#3388ff" }).addTo(followMap);
      const markerOpts = { radius: 7, color: "#fff", fillColor: "#3388ff", weight: 3, fillOpacity: 0.95 };
      const overviewMarker = L.circleMarker([0, 0], { ...markerOpts, radius: 6 }).addTo(overviewMap);
      const followMarker = L.circleMarker([0, 0], markerOpts).addTo(followMap);

      let userInteracted = false;
      followMap.on("zoomstart dragstart", () => {
        userInteracted = true;
      });

      const api: MapApi = {
        setTrack(photos, gps) {
          const photoLatLngs = photos.map((p) => [p.latitude, p.longitude] as [number, number]);
          const gpsLatLngs = gps.map((p) => [p.lat, p.lon] as [number, number]);
          overviewLine.setLatLngs(photoLatLngs);
          followGps.setLatLngs(gpsLatLngs);
          overviewGps.setLatLngs(gpsLatLngs);
          const boundsPts = gpsLatLngs.length > 1 ? gpsLatLngs : photoLatLngs;
          if (boundsPts.length) {
            const b = L.latLngBounds(boundsPts);
            overviewMap.fitBounds(b.pad(0.08), { animate: false });
          }
          if (photos[0]) {
            followMap.setView([photos[0].latitude, photos[0].longitude], followZoomRef.current, { animate: false });
            followMarker.setLatLng([photos[0].latitude, photos[0].longitude]);
            overviewMarker.setLatLng([photos[0].latitude, photos[0].longitude]);
            followLine.setLatLngs([[photos[0].latitude, photos[0].longitude]]);
          }
        },
        setPosition(lat, lon, photoLine, gpsSegment) {
          followMarker.setLatLng([lat, lon]);
          overviewMarker.setLatLng([lat, lon]);
          followLine.setLatLngs(photoLine);
          followSeg.setLatLngs(gpsSegment);
          overviewSeg.setLatLngs(gpsSegment);
          const z = userInteracted ? followMap.getZoom() : followZoomRef.current;
          if (followModeRef.current === "always") {
            followMap.setView([lat, lon], z, { animate: false });
          } else {
            const padded = followMap.getBounds().pad(-0.25);
            if (!padded.contains([lat, lon])) followMap.setView([lat, lon], z, { animate: false });
          }
        },
        setView(lat, lon, zoom) {
          followMap.setView([lat, lon], zoom ?? followMap.getZoom(), { animate: false });
        },
        setBasemap(key) {
          followMap.removeLayer(followBase);
          overviewMap.removeLayer(overviewBase);
          followBase = makeBase(key, followMap).addTo(followMap);
          overviewBase = makeBase(key, overviewMap).addTo(overviewMap);
        },
        invalidate() {
          followMap.invalidateSize();
          overviewMap.invalidateSize();
        },
      };
      apiRef.current = api;
      onReadyRef.current?.(api);
      setTimeout(() => api.invalidate(), 80);
    })();

    return () => {
      cancelled = true;
      apiRef.current = null;
      follow?.remove();
      overview?.remove();
    };
  }, [apiRef, followEl, overviewEl]);

  return null;
}

export type { MapApi };

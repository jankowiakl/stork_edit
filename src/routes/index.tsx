import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AdminPanel } from "@/components/admin-panel";
import { DataTable } from "@/components/data-table";
import { EditorForm } from "@/components/editor-form";
import { ExportPanel } from "@/components/export-panel";
import { FlightMaps, type MapApi } from "@/components/flight-maps";
import { ProgressBoard } from "@/components/progress-board";
import { UserButton } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { applyConditional, type AnnotationDraft } from "@/lib/annotation-schema";
import { fmtTime, lerp, lerpLon } from "@/lib/format";
import { getMyProfile } from "@/lib/server/access";
import { nextUnstarted, saveAnnotation } from "@/lib/server/annotations";
import { getBirdTrack, getPhotoRecord, listIndividuals } from "@/lib/server/catalog";
import type { AppView, GpsPoint, Individual, PhotoRecord, PhotoSummary, Profile, TableRow } from "@/lib/types";

export const Route = createFileRoute("/")({
  ssr: false,
  component: Home,
});

function draftFrom(record: PhotoRecord): AnnotationDraft {
  return applyConditional({ ...record.annotation });
}

function gpsBetween(gps: GpsPoint[], a: PhotoSummary | undefined, b: PhotoSummary | undefined): [number, number][] {
  if (!gps.length || !a) return [];
  const t0 = Date.parse(a.dateTime || a.gpsTime || "");
  const t1 = Date.parse((b ?? a).dateTime || (b ?? a).gpsTime || "");
  if (!Number.isFinite(t0)) return [];
  const lo = Math.min(t0, Number.isFinite(t1) ? t1 : t0);
  const hi = Math.max(t0, Number.isFinite(t1) ? t1 : t0);
  const pad = 3 * 60 * 1000;
  return gps
    .filter((p) => {
      if (!p.t) return false;
      const t = Date.parse(p.t);
      return Number.isFinite(t) && t >= lo - pad && t <= hi + pad;
    })
    .map((p) => [p.lat, p.lon] as [number, number]);
}

function Home() {
  const { user, isPending } = useCurrentUserState();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [view, setView] = useState<AppView>("preview");
  const [individuals, setIndividuals] = useState<Individual[]>([]);
  const [catalogStatus, setCatalogStatus] = useState("Ładowanie osobników i zdjęć… pierwsze uruchomienie może chwilę potrwać.");
  const [birdId, setBirdId] = useState("");
  const [track, setTrack] = useState<PhotoSummary[]>([]);
  const [gps, setGps] = useState<GpsPoint[]>([]);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [split, setSplit] = useState(50);
  const [speed, setSpeed] = useState(0.5);
  const [legSeconds, setLegSeconds] = useState(3);
  const [holdSeconds, setHoldSeconds] = useState(1);
  const [followZoom, setFollowZoom] = useState(12);
  const [followMode, setFollowMode] = useState("edge");
  const [basemap, setBasemap] = useState("esriImageryLabels");
  const [loopCurrent, setLoopCurrent] = useState(false);
  const [loopAll, setLoopAll] = useState(true);
  const [showGps, setShowGps] = useState(true);
  const [showPhotoGps, setShowPhotoGps] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobilePanel, setMobilePanel] = useState(false);
  const [enlarge, setEnlarge] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editorTab, setEditorTab] = useState<"workspace" | "map">("workspace");
  const [record, setRecord] = useState<PhotoRecord | null>(null);
  const [values, setValues] = useState<AnnotationDraft>({});
  const [savedSnap, setSavedSnap] = useState("");
  const [editorBusy, setEditorBusy] = useState(false);
  const [editorStatus, setEditorStatus] = useState<{ text: string; kind: "ok" | "error" | "busy" | "" }>({
    text: "Otwórz zdjęcie, aby wczytać arkusz.",
    kind: "",
  });
  const [tableBird, setTableBird] = useState("");
  const [tableStatus, setTableStatus] = useState("all");
  const [navVisible, setNavVisible] = useState(false);
  const [coordsText, setCoordsText] = useState("Lat/Lon: —");
  const [timeText, setTimeText] = useState("Time: —");

  const followEl = useRef<HTMLDivElement>(null);
  const overviewEl = useRef<HTMLDivElement>(null);
  const mapApi = useRef<MapApi | null>(null);
  const imgARef = useRef<HTMLImageElement>(null);
  const imgBRef = useRef<HTMLImageElement>(null);
  const modalARef = useRef<HTMLImageElement>(null);
  const modalBRef = useRef<HTMLImageElement>(null);
  const photoStageRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef(track);
  const gpsRef = useRef(gps);
  const photoIndexRef = useRef(photoIndex);
  const playingRef = useRef(playing);
  const speedRef = useRef(speed);
  const legRef = useRef(legSeconds);
  const holdRef = useRef(holdSeconds);
  const showGpsRef = useRef(showGps);
  const showPhotoGpsRef = useRef(showPhotoGps);
  const loopCurrentRef = useRef(loopCurrent);
  const loopAllRef = useRef(loopAll);
  const birdIdRef = useRef(birdId);
  const individualsRef = useRef(individuals);
  const segIndexRef = useRef(0);
  const segTRef = useRef(-1);
  const lastTsRef = useRef<number | null>(null);
  const followFixedRef = useRef<[number, number][]>([]);
  const hideNavTimer = useRef<number | null>(null);
  const loadBirdRef = useRef<(id: string, opts?: { autoplay?: boolean; photoId?: number; openEditor?: boolean }) => Promise<void>>(
    async () => undefined,
  );

  trackRef.current = track;
  gpsRef.current = gps;
  photoIndexRef.current = photoIndex;
  playingRef.current = playing;
  speedRef.current = speed;
  legRef.current = legSeconds;
  holdRef.current = holdSeconds;
  showGpsRef.current = showGps;
  showPhotoGpsRef.current = showPhotoGps;
  loopCurrentRef.current = loopCurrent;
  loopAllRef.current = loopAll;
  birdIdRef.current = birdId;
  individualsRef.current = individuals;

  const dirty = JSON.stringify(values) !== savedSnap;
  const current = track[photoIndex];
  const canEdit =
    !!profile?.isActive &&
    (profile.role === "admin" || profile.role === "coordinator" || (profile.role === "annotator" && profile.individualIds.includes(birdId)));

  useEffect(() => {
    let live = true;
    setCatalogStatus("Ładowanie katalogu 3176 zdjęć…");
    listIndividuals()
      .then((rows) => {
        if (!live) return;
        setIndividuals(rows);
        const n = rows.reduce((s, r) => s + r.photoCount, 0);
        const done = rows.reduce((s, r) => s + r.doneCount, 0);
        setCatalogStatus(`Katalog: ${rows.length} osobników, ${n} zdjęć, ${done} wykonanych.`);
        if (rows[0]) void loadBirdRef.current(rows[0].id, { autoplay: true });
      })
      .catch((e: Error) => {
        if (live) setCatalogStatus("Nie udało się wczytać katalogu: " + e.message);
      });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      return;
    }
    getMyProfile()
      .then(setProfile)
      .catch(() => setProfile(null));
  }, [user]);

  const applyFrame = useCallback((i: number, t: number, photos: PhotoSummary[], gpsPts: GpsPoint[]) => {
    const a = photos[i];
    const b = photos[i + 1] || a;
    if (!a) return;
    const lat = lerp(a.latitude, b.latitude, t);
    const lon = lerpLon(a.longitude, b.longitude, t);
    const photoLine = [...followFixedRef.current, [lat, lon] as [number, number]];
    const segment = showPhotoGpsRef.current ? gpsBetween(gpsPts, a, b) : [];
    mapApi.current?.setPosition(lat, lon, photoLine, segment);
    if (imgARef.current) imgARef.current.style.opacity = String(1 - t);
    if (imgBRef.current) imgBRef.current.style.opacity = String(t);
    if (modalARef.current) modalARef.current.style.opacity = String(1 - t);
    if (modalBRef.current) modalBRef.current.style.opacity = String(t);
    let curTime: string | null = a.dateTime;
    if (a.dateTime && b.dateTime) {
      const ta = Date.parse(a.dateTime);
      const tb = Date.parse(b.dateTime);
      if (Number.isFinite(ta) && Number.isFinite(tb)) curTime = new Date(ta + (tb - ta) * t).toISOString();
    }
    setCoordsText(`Lat/Lon: ${lat.toFixed(5)}, ${lon.toFixed(5)}`);
    setTimeText(`Time: ${fmtTime(curTime)}`);
  }, []);

  const showPhotoPair = useCallback((i: number, photos: PhotoSummary[]) => {
    const a = photos[i];
    const b = photos[i + 1];
    if (imgARef.current) imgARef.current.src = a?.photoUrl || "";
    if (imgBRef.current) imgBRef.current.src = b?.photoUrl || "";
    if (modalARef.current) modalARef.current.src = a?.photoUrl || "";
    if (modalBRef.current) modalBRef.current.src = b?.photoUrl || "";
    if (imgARef.current) imgARef.current.style.opacity = "1";
    if (imgBRef.current) imgBRef.current.style.opacity = "0";
  }, []);

  const jumpTo = useCallback(
    (index: number, photos = trackRef.current, gpsPts = gpsRef.current) => {
      if (!photos.length) return;
      const i = Math.max(0, Math.min(index, photos.length - 1));
      setPhotoIndex(i);
      photoIndexRef.current = i;
      segIndexRef.current = Math.min(i, Math.max(0, photos.length - 2));
      segTRef.current = -1;
      followFixedRef.current = photos.slice(0, i + 1).map((p) => [p.latitude, p.longitude] as [number, number]);
      showPhotoPair(i, photos);
      applyFrame(i, 0, photos, gpsPts);
    },
    [applyFrame, showPhotoPair],
  );

  const loadBird = useCallback(
    async (id: string, opts?: { autoplay?: boolean; photoId?: number; openEditor?: boolean }) => {
      setPlaying(false);
      setCatalogStatus(`Wczytywanie trasy ${id}…`);
      setBirdId(id);
      try {
        const res = await getBirdTrack({ data: { birdId: id } });
        setTrack(res.track);
        setGps(res.gps);
        trackRef.current = res.track;
        gpsRef.current = res.gps;
        followFixedRef.current = res.track[0] ? [[res.track[0].latitude, res.track[0].longitude]] : [];
        mapApi.current?.setTrack(res.track, showGpsRef.current ? res.gps : []);
        const idx = opts?.photoId ? Math.max(0, res.track.findIndex((p) => p.id === opts.photoId)) : 0;
        jumpTo(idx < 0 ? 0 : idx, res.track, res.gps);
        setCatalogStatus(`Osobnik ${id}: ${res.track.length} zdjęć, GPS ${res.gpsCount} pkt.`);
        if (opts?.autoplay && res.track.length >= 2) setPlaying(true);
        if (opts?.openEditor) setEditing(true);
      } catch (e) {
        setCatalogStatus("Błąd wczytywania trasy: " + (e as Error).message);
      }
    },
    [jumpTo],
  );
  loadBirdRef.current = loadBird;

  useEffect(() => {
    mapApi.current?.setBasemap(basemap);
  }, [basemap]);

  useEffect(() => {
    if (view === "preview") setTimeout(() => mapApi.current?.invalidate(), 80);
  }, [view, editing, split, editorTab]);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    lastTsRef.current = null;
    const tick = (ts: number) => {
      const photos = trackRef.current;
      if (!playingRef.current || photos.length < 2) return;
      if (lastTsRef.current == null) lastTsRef.current = ts;
      const dt = (ts - lastTsRef.current) / 1000;
      lastTsRef.current = ts;
      const spd = speedRef.current;
      const hold = Math.max(0, holdRef.current);
      const leg = Math.max(0.3, legRef.current);
      let i = segIndexRef.current;
      let t = segTRef.current;
      if (t < 0) {
        t += hold <= 0.0001 ? 1 : (dt * spd) / hold;
        if (t >= 0) t = 0;
        segTRef.current = t;
        applyFrame(i, 0, photos, gpsRef.current);
        raf = requestAnimationFrame(tick);
        return;
      }
      t += (dt * spd) / leg;
      if (t >= 1) {
        applyFrame(i, 1, photos, gpsRef.current);
        const end = photos[i + 1];
        if (end) followFixedRef.current.push([end.latitude, end.longitude]);
        i += 1;
        segIndexRef.current = i;
        segTRef.current = -1;
        setPhotoIndex(Math.min(i, photos.length - 1));
        if (i >= photos.length - 1) {
          if (loopAllRef.current) {
            const ids = individualsRef.current.map((b) => b.id);
            const idx = ids.indexOf(birdIdRef.current);
            const next = ids[(idx + 1) % Math.max(ids.length, 1)];
            setPlaying(false);
            if (next) void loadBirdRef.current(next, { autoplay: true });
            return;
          }
          if (loopCurrentRef.current) {
            followFixedRef.current = photos[0] ? [[photos[0].latitude, photos[0].longitude]] : [];
            segIndexRef.current = 0;
            showPhotoPair(0, photos);
            setPhotoIndex(0);
            raf = requestAnimationFrame(tick);
            return;
          }
          setPlaying(false);
          return;
        }
        showPhotoPair(i, photos);
        raf = requestAnimationFrame(tick);
        return;
      }
      segTRef.current = t;
      applyFrame(i, t, photos, gpsRef.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, applyFrame, showPhotoPair]);

  const openEditorFor = useCallback(
    async (photo: PhotoSummary) => {
      if (!user) {
        window.location.href = "/login";
        return;
      }
      setPlaying(false);
      setEditing(true);
      setEditorBusy(true);
      setEditorStatus({ text: "Wczytywanie arkusza…", kind: "busy" });
      try {
        const rec = await getPhotoRecord({ data: { photoId: photo.id } });
        if (!rec) throw new Error("Nie znaleziono rekordu.");
        const draft = draftFrom(rec);
        setRecord(rec);
        setValues(draft);
        setSavedSnap(JSON.stringify(draft));
        setEditorStatus({
          text: rec.workStatus === "done" ? "Załadowano. Zdjęcie jest już wykonane." : "Załadowano. To zdjęcie wymaga opisu.",
          kind: rec.workStatus === "done" ? "ok" : "",
        });
      } catch (e) {
        setEditorStatus({ text: (e as Error).message, kind: "error" });
      } finally {
        setEditorBusy(false);
      }
    },
    [user],
  );

  useEffect(() => {
    if (editing && current) void openEditorFor(current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing, current?.id]);

  const confirmLeave = () => {
    if (!dirty) return true;
    return window.confirm("Porzucić niezapisane zmiany w arkuszu?");
  };

  const closeEditor = () => {
    if (!confirmLeave()) return;
    setEditing(false);
    setTimeout(() => mapApi.current?.invalidate(), 80);
  };

  const save = async (markDone: boolean, advance: boolean) => {
    if (!record) return;
    setEditorBusy(true);
    setEditorStatus({ text: markDone ? "Zapisywanie analizy…" : "Zapisywanie szkicu…", kind: "busy" });
    try {
      const res = await saveAnnotation({
        data: {
          photoId: record.id,
          expectedVersion: record.version,
          markDone,
          values,
        },
      });
      if (!res.ok) {
        setEditorStatus({
          text: res.errors.map((e) => e.message).join(" "),
          kind: "error",
        });
        return;
      }
      if (res.record) {
        setRecord(res.record);
        const draft = draftFrom(res.record);
        setValues(draft);
        setSavedSnap(JSON.stringify(draft));
        setTrack((prev) =>
          prev.map((p) =>
            p.id === res.record!.id
              ? {
                  ...p,
                  workStatus: res.record!.workStatus,
                  analysed: res.record!.analysed,
                  qualitySelected: res.record!.qualitySelected,
                  isInteresting: res.record!.isInteresting,
                }
              : p,
          ),
        );
      }
      setEditorStatus({ text: markDone ? "Zapisano i oznaczono jako wykonane." : "Szkic zapisany.", kind: "ok" });
      listIndividuals().then(setIndividuals).catch(() => undefined);
      if (advance) {
        const next = await nextUnstarted({ data: { birdId, afterPhotoId: record.id } });
        if (!next.photoId) {
          setEditorStatus({ text: "Brak kolejnych niewykonanych zdjęć.", kind: "ok" });
          return;
        }
        const rec = await getPhotoRecord({ data: { photoId: next.photoId } });
        if (!rec) return;
        if (rec.birdId !== birdId) await loadBird(rec.birdId, { photoId: rec.id, openEditor: true });
        else jumpTo(trackRef.current.findIndex((p) => p.id === rec.id));
      }
    } catch (e) {
      setEditorStatus({ text: (e as Error).message, kind: "error" });
    } finally {
      setEditorBusy(false);
    }
  };

  const goTable = (id: string, status: string) => {
    if (!user) {
      window.location.href = "/login";
      return;
    }
    setTableBird(id);
    setTableStatus(status);
    setView("table");
  };

  const continueUnstarted = async (id: string) => {
    if (!user) {
      window.location.href = "/login";
      return;
    }
    setView("preview");
    const next = await nextUnstarted({ data: { birdId: id } });
    await loadBird(id, { photoId: next.photoId ?? undefined, openEditor: true });
  };

  const onOpenRow = async (row: TableRow) => {
    setView("preview");
    await loadBird(row.birdId, { photoId: row.id, openEditor: true });
  };

  const revealNav = () => {
    setNavVisible(true);
    if (hideNavTimer.current) window.clearTimeout(hideNavTimer.current);
    hideNavTimer.current = window.setTimeout(() => setNavVisible(false), 3000);
  };

  const wrapStyle =
    editing
      ? { gridTemplateColumns: "minmax(0,1fr) minmax(320px,1fr) minmax(0,1fr)" }
      : { gridTemplateColumns: `minmax(0, ${100 - split}%) minmax(0, ${split}%)` };

  const birdLabel = useMemo(() => {
    const b = individuals.find((i) => i.id === birdId);
    if (!b) return birdId || "—";
    return `${b.id}${b.ring ? " · " + b.ring : ""}`;
  }, [individuals, birdId]);

  return (
    <div className={`appShell ${editing ? "isEditing" : ""}`}>
      <header className="appHeader">
        <div>
          <h1>Stork Edit</h1>
          <p className="hint">Zdjęcia z kamer GPS bocianów białych</p>
        </div>
        <nav className="viewTabs" aria-label="Widoki">
          {(
            [
              ["preview", "Podgląd"],
              ["table", "Tabela"],
              ["progress", "Postęp"],
              ["export", "Eksport"],
              ...(profile?.role === "admin" ? ([["admin", "Użytkownicy"]] as const) : []),
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={view === id ? "active" : ""}
              onClick={() => {
                if (id !== "preview" && !user) {
                  window.location.href = "/login";
                  return;
                }
                if (editing && id !== "preview" && !confirmLeave()) return;
                if (id !== "preview") setEditing(false);
                setView(id as AppView);
              }}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="headerRight">
          {profile ? <span className="roleChip">{profile.role}</span> : null}
          {user ? (
            <UserButton />
          ) : isPending ? (
            <span className="muted">…</span>
          ) : (
            <Link to="/login" className="loginLink">
              Zaloguj
            </Link>
          )}
        </div>
      </header>

      {view === "table" ? (
        <DataTable key={`${tableBird}-${tableStatus}`} birdId={tableBird} initialStatus={tableStatus} onOpen={onOpenRow} />
      ) : null}
      {view === "progress" ? (
        <ProgressBoard individuals={individuals} onFilter={goTable} onContinue={continueUnstarted} />
      ) : null}
      {view === "export" ? <ExportPanel individuals={individuals} /> : null}
      {view === "admin" ? <AdminPanel individuals={individuals} /> : null}

      <div
        className={`wrap ${editing ? "editing" : ""} ${settingsOpen ? "" : ""} tab-${editorTab}`}
        style={{ ...wrapStyle, display: view === "preview" ? undefined : "none" }}
      >
        <div className="card mapStack">
          <div className="timeBadge">{timeText.replace("Time: ", "")}</div>
          <div id="mapFollow" ref={followEl} />
          <div className="overviewInset">
            <div className="badge overview">Overview</div>
            <div id="mapOverview" ref={overviewEl} />
          </div>
          {editing ? (
            <div className="editorMobileTabs">
              <button type="button" className={editorTab === "map" ? "active" : ""} onClick={() => setEditorTab("map")}>
                Mapa
              </button>
              <button type="button" className={editorTab === "workspace" ? "active" : ""} onClick={() => setEditorTab("workspace")}>
                Zdjęcie i formularz
              </button>
            </div>
          ) : null}
        </div>

        <div className="editorColumn card">
          <EditorForm
            record={record}
            values={values}
            setValues={setValues}
            busy={editorBusy}
            status={editorStatus}
            onSaveDraft={() => void save(false, false)}
            onSaveDone={() => void save(true, false)}
            onSaveNext={() => void save(true, true)}
            onCancel={() => {
              if (!record) return;
              const draft = draftFrom(record);
              setValues(draft);
              setSavedSnap(JSON.stringify(draft));
              setEditorStatus({ text: "Przywrócono ostatni zapis.", kind: "" });
            }}
          />
        </div>

        <div className={`side ${settingsOpen ? "" : "settingsHidden"}`}>
          <div className={`card panel settings ${settingsOpen ? "" : "settingsCollapsed"}`} id="settingsCard">
            <div className="panelHeader">
              <div className="panelHeaderLeft">
                <span className="title">Settings</span>
                <span className="subtitle">bird, playback, map, layout</span>
              </div>
              <button className="secondary tiny" type="button" onClick={() => setSettingsOpen((v) => !v)}>
                {settingsOpen ? "Hide" : "Show"}
              </button>
            </div>
            <div className="settingsBody">
              <div className="row">
                <div>
                  <label>Individual (bird id)</label>
                  <select
                    value={birdId}
                    onChange={(e) => {
                      if (editing && !confirmLeave()) return;
                      void loadBird(e.target.value, { autoplay: true });
                    }}
                  >
                    {individuals.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.id} {b.ring ? `(${b.ring})` : ""} · {b.photoCount}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label>Animation speed</label>
                  <input type="range" min={0.25} max={6} step={0.25} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} />
                </div>
              </div>
              <div className="row">
                <div>
                  <label>Leg duration (seconds)</label>
                  <input type="number" min={0.3} max={30} step={0.1} value={legSeconds} onChange={(e) => setLegSeconds(Number(e.target.value))} />
                </div>
                <div>
                  <label>Hold on each photo (seconds)</label>
                  <input type="number" min={0} max={10} step={0.1} value={holdSeconds} onChange={(e) => setHoldSeconds(Number(e.target.value))} />
                </div>
              </div>
              <div className="row">
                <div>
                  <label>Follow map zoom</label>
                  <input type="number" min={2} max={18} value={followZoom} onChange={(e) => setFollowZoom(Number(e.target.value))} />
                </div>
                <div>
                  <label>Follow update</label>
                  <select value={followMode} onChange={(e) => setFollowMode(e.target.value)}>
                    <option value="edge">only when near edge</option>
                    <option value="always">always center</option>
                  </select>
                </div>
              </div>
              <div className="row">
                <div>
                  <label>Basemap</label>
                  <select value={basemap} onChange={(e) => setBasemap(e.target.value)}>
                    <option value="osmStd">OSM Standard</option>
                    <option value="osmDE">OSM DE</option>
                    <option value="cartoPos">CARTO Positron</option>
                    <option value="cartoVoy">CARTO Voyager</option>
                    <option value="opentopo">OpenTopoMap</option>
                    <option value="esriImageryLabels">Esri Imagery + Labels</option>
                    <option value="esriImagery">Esri World Imagery</option>
                  </select>
                </div>
                <div>
                  <label>Photo area size</label>
                  <select value={String(split)} onChange={(e) => setSplit(Number(e.target.value))} disabled={editing}>
                    <option value="40">Larger GPS map (40% photo)</option>
                    <option value="50">Equal halves (50% photo)</option>
                    <option value="60">Larger photo (60% photo)</option>
                    <option value="70">Maximum photo (70% photo)</option>
                  </select>
                </div>
              </div>
              <div className="checkRow">
                <label>
                  <input type="checkbox" checked={loopCurrent} onChange={(e) => setLoopCurrent(e.target.checked)} /> Loop this bird
                </label>
                <label>
                  <input type="checkbox" checked={loopAll} onChange={(e) => setLoopAll(e.target.checked)} /> Loop all birds
                </label>
              </div>
              <div className="checkRow">
                <label>
                  <input
                    type="checkbox"
                    checked={showGps}
                    onChange={(e) => {
                      setShowGps(e.target.checked);
                      mapApi.current?.setTrack(trackRef.current, e.target.checked ? gpsRef.current : []);
                    }}
                  />{" "}
                  Full GPS track
                </label>
                <label>
                  <input type="checkbox" checked={showPhotoGps} onChange={(e) => setShowPhotoGps(e.target.checked)} /> GPS between photos
                </label>
              </div>
              <div className="btnrow">
                <button type="button" className="secondary" disabled={!track.length || playing} onClick={() => setPlaying(true)}>
                  Play
                </button>
                <button type="button" className="secondary" disabled={!playing} onClick={() => setPlaying(false)}>
                  Pause
                </button>
                <button
                  type="button"
                  className="danger"
                  disabled={!track.length}
                  onClick={() => {
                    setPlaying(false);
                    jumpTo(0);
                  }}
                >
                  Reset
                </button>
              </div>
              <div className="status">{catalogStatus}</div>
            </div>
          </div>

          <div className="card photoCard">
            <div
              className={`photoStage ${navVisible ? "navControlsVisible touchControlsVisible" : ""}`}
              ref={photoStageRef}
              onMouseEnter={revealNav}
              onMouseMove={revealNav}
              onPointerDown={revealNav}
            >
              <div className="photoBirdPicker">
                <label htmlFor="birdSelectOverlay">Bird</label>
                <select
                  id="birdSelectOverlay"
                  value={birdId}
                  onChange={(e) => {
                    if (editing && !confirmLeave()) return;
                    void loadBird(e.target.value, { autoplay: true });
                  }}
                >
                  {individuals.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.id} ({b.photoCount})
                    </option>
                  ))}
                </select>
                <button className="settingsGear" type="button" title="Open settings" onClick={() => setSettingsOpen(true)}>
                  ⚙
                </button>
                <button
                  className="settingsGear"
                  type="button"
                  title="Open photo editor"
                  disabled={!current}
                  onClick={() => {
                    if (editing) closeEditor();
                    else setEditing(true);
                  }}
                >
                  {editing ? "✕" : "✎"}
                </button>
              </div>
              <div className="photoTools">
                <button className="secondary tiny" type="button" onClick={() => setEnlarge(true)}>
                  Enlarge photo
                </button>
              </div>
              <button
                className="photoNav prev"
                type="button"
                disabled={photoIndex <= 0}
                onClick={() => {
                  if (editing && !confirmLeave()) return;
                  setPlaying(false);
                  jumpTo(photoIndex - 1);
                }}
              >
                −1
              </button>
              <button
                className="photoNav next"
                type="button"
                disabled={photoIndex >= track.length - 1}
                onClick={() => {
                  if (editing && !confirmLeave()) return;
                  setPlaying(false);
                  jumpTo(photoIndex + 1);
                }}
              >
                +1
              </button>
              <img ref={imgARef} alt="photo A" decoding="async" />
              <img ref={imgBRef} alt="photo B" decoding="async" />
              {current?.isInteresting ? <div className="interestingMark">★ ciekawe</div> : null}
            </div>
          </div>

          <div className="card panel metaCard">
            <div className="metaGrid">
              <div>
                <b>Bird: {birdLabel}</b>
              </div>
              <div className="muted" id="metaTime">
                {timeText}
              </div>
              <div className="muted" id="metaCoords">
                {coordsText}
              </div>
              <div className="muted">
                Photos used: {track.length ? `${photoIndex + 1} / ${track.length}` : "—"}
                {current ? ` · ${current.workStatus}` : ""}
                {canEdit ? "" : user ? "" : " · zaloguj się, aby opisywać"}
              </div>
            </div>
          </div>
        </div>
      </div>

      <button id="mobilePanelBtn" className="secondary tiny" type="button" onClick={() => setMobilePanel(true)}>
        Details
      </button>
      {mobilePanel ? (
        <div id="mobilePanel" className="openMobile">
          <div className="panelShell">
            <div className="panelTopbar">
              <span className="title">Details & settings</span>
              <button className="secondary tiny" type="button" onClick={() => setMobilePanel(false)}>
                Close
              </button>
            </div>
            <div className="panelBody">
              <div className="metaGrid">
                <div>
                  <b>Bird: {birdLabel}</b>
                </div>
                <div>{timeText}</div>
                <div>{coordsText}</div>
              </div>
              <button type="button" onClick={() => setSettingsOpen(true)}>
                Open settings
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {enlarge ? (
        <div className="photoModal open" onClick={() => setEnlarge(false)}>
          <div className="inner" onClick={(e) => e.stopPropagation()}>
            <div className="stage">
              <img ref={modalARef} alt="" />
              <img ref={modalBRef} alt="" />
            </div>
            <div className="topbar">
              <div className="chip">
                {birdLabel} · {timeText}
              </div>
              <button className="secondary tiny" type="button" onClick={() => setEnlarge(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <FlightMaps
        followEl={followEl}
        overviewEl={overviewEl}
        apiRef={mapApi}
        followMode={followMode}
        followZoom={followZoom}
        onReady={(api) => {
          if (trackRef.current.length) api.setTrack(trackRef.current, showGpsRef.current ? gpsRef.current : []);
          api.setBasemap(basemap);
        }}
      />
    </div>
  );
}

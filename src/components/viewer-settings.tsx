import type { Individual } from "@/lib/types";

export type LineStyle = {
  photoOpacity: number;
  photoWidth: number;
  gpsOpacity: number;
  gpsWidth: number;
  autoDensity: boolean;
};

export function ViewerSettings({
  individuals,
  birdId,
  onBird,
  speed,
  setSpeed,
  legSeconds,
  setLegSeconds,
  holdSeconds,
  setHoldSeconds,
  followZoom,
  setFollowZoom,
  followMode,
  setFollowMode,
  basemap,
  setBasemap,
  split,
  setSplit,
  splitLocked,
  loopCurrent,
  setLoopCurrent,
  loopAll,
  setLoopAll,
  showGps,
  setShowGps,
  showPhotoGps,
  setShowPhotoGps,
  showStopovers,
  setShowStopovers,
  lineStyle,
  setLineStyle,
  musicMode,
  setMusicMode,
  musicVol,
  setMusicVol,
  musicPlaying,
  musicEnabled,
  musicNote,
  onMusicFile,
  onToggleMusic,
  playing,
  canPlay,
  onPlay,
  onPause,
  onReset,
  status,
}: {
  individuals: Individual[];
  birdId: string;
  onBird: (id: string) => void;
  speed: number;
  setSpeed: (n: number) => void;
  legSeconds: number;
  setLegSeconds: (n: number) => void;
  holdSeconds: number;
  setHoldSeconds: (n: number) => void;
  followZoom: number;
  setFollowZoom: (n: number) => void;
  followMode: string;
  setFollowMode: (s: string) => void;
  basemap: string;
  setBasemap: (s: string) => void;
  split: number;
  setSplit: (n: number) => void;
  splitLocked: boolean;
  loopCurrent: boolean;
  setLoopCurrent: (v: boolean) => void;
  loopAll: boolean;
  setLoopAll: (v: boolean) => void;
  showGps: boolean;
  setShowGps: (v: boolean) => void;
  showPhotoGps: boolean;
  setShowPhotoGps: (v: boolean) => void;
  showStopovers: boolean;
  setShowStopovers: (v: boolean) => void;
  lineStyle: LineStyle;
  setLineStyle: (s: LineStyle) => void;
  musicMode: string;
  setMusicMode: (s: string) => void;
  musicVol: number;
  setMusicVol: (n: number) => void;
  musicPlaying: boolean;
  musicEnabled: boolean;
  musicNote: string;
  onMusicFile: (f: File | null) => void;
  onToggleMusic: () => void;
  playing: boolean;
  canPlay: boolean;
  onPlay: () => void;
  onPause: () => void;
  onReset: () => void;
  status: string;
}) {
  const patchLine = (part: Partial<LineStyle>) => setLineStyle({ ...lineStyle, ...part });

  return (
    <div className="settingsBody">
      <div className="row">
        <div>
          <label>2) Individual (bird id)</label>
          <select value={birdId} onChange={(e) => onBird(e.target.value)}>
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
            <option value="osmStd">OSM Standard (local labels)</option>
            <option value="osmDE">OSM DE (Latin transliteration)</option>
            <option value="cartoPos">CARTO Positron (light)</option>
            <option value="cartoVoy">CARTO Voyager (color)</option>
            <option value="opentopo">OpenTopoMap</option>
            <option value="plOrtho">PL Ortho (Geoportal)</option>
            <option value="esriImageryLabels">Esri Imagery + Labels</option>
            <option value="esriImagery">Esri World Imagery (no labels)</option>
          </select>
        </div>
        <div>
          <label>Photo area size</label>
          <select value={String(split)} onChange={(e) => setSplit(Number(e.target.value))} disabled={splitLocked}>
            <option value="40">Larger GPS map (40% photo)</option>
            <option value="50">Equal halves (50% photo)</option>
            <option value="60">Larger photo (60% photo)</option>
            <option value="70">Maximum photo (70% photo)</option>
          </select>
        </div>
      </div>

      <div className="checkRow">
        <label title="Loop the currently loaded bird forever">
          <input
            type="checkbox"
            checked={loopCurrent}
            onChange={(e) => {
              setLoopCurrent(e.target.checked);
              if (e.target.checked) setLoopAll(false);
            }}
          />{" "}
          Loop this bird
        </label>
        <label title="Auto-switch to the next bird, and loop through all birds">
          <input
            type="checkbox"
            checked={loopAll}
            onChange={(e) => {
              setLoopAll(e.target.checked);
              if (e.target.checked) setLoopCurrent(false);
            }}
          />{" "}
          Loop all birds
        </label>
      </div>

      <div className="checkRow">
        <label title="Show the complete GPS track for the selected bird">
          <input type="checkbox" checked={showGps} onChange={(e) => setShowGps(e.target.checked)} /> Full GPS track
        </label>
        <label title="Highlight the GPS positions recorded between the two currently animated photos">
          <input type="checkbox" checked={showPhotoGps} onChange={(e) => setShowPhotoGps(e.target.checked)} /> GPS between photos
        </label>
        <label title="Show stopover polygons for the selected bird">
          <input type="checkbox" checked={showStopovers} onChange={(e) => setShowStopovers(e.target.checked)} /> Stopovers
        </label>
      </div>
      <div className="miniNote">GPS & stopovers: GPS z bazy SQL. Stopowery z GeoPackage (stork-migration-page) ładują się w tle mapy.</div>

      <details className="subSettings">
        <summary>
          Route lines <span style={{ fontWeight: 500, opacity: 0.72 }}>appearance</span>
        </summary>
        <div className="subSettingsBody">
          <div className="checkRow">
            <label title="Automatically reduce line weight and opacity when a bird has many photos">
              <input
                type="checkbox"
                checked={lineStyle.autoDensity}
                onChange={(e) => patchLine({ autoDensity: e.target.checked })}
              />{" "}
              Adjust to photo density
            </label>
          </div>
          <div className="row">
            <div>
              <label>
                Blue photo opacity <span className="lineStyleValue">{lineStyle.photoOpacity}%</span>
              </label>
              <input
                type="range"
                min={20}
                max={200}
                step={5}
                value={lineStyle.photoOpacity}
                onChange={(e) => patchLine({ photoOpacity: Number(e.target.value) })}
              />
            </div>
            <div>
              <label>
                Blue photo width <span className="lineStyleValue">{lineStyle.photoWidth}%</span>
              </label>
              <input
                type="range"
                min={50}
                max={200}
                step={5}
                value={lineStyle.photoWidth}
                onChange={(e) => patchLine({ photoWidth: Number(e.target.value) })}
              />
            </div>
          </div>
          <div className="row">
            <div>
              <label>
                Turquoise GPS opacity <span className="lineStyleValue">{lineStyle.gpsOpacity}%</span>
              </label>
              <input
                type="range"
                min={20}
                max={200}
                step={5}
                value={lineStyle.gpsOpacity}
                onChange={(e) => patchLine({ gpsOpacity: Number(e.target.value) })}
              />
            </div>
            <div>
              <label>
                Turquoise GPS width <span className="lineStyleValue">{lineStyle.gpsWidth}%</span>
              </label>
              <input
                type="range"
                min={50}
                max={200}
                step={5}
                value={lineStyle.gpsWidth}
                onChange={(e) => patchLine({ gpsWidth: Number(e.target.value) })}
              />
            </div>
          </div>
          <div className="btnrow">
            <button
              type="button"
              className="secondary tiny"
              onClick={() => setLineStyle({ photoOpacity: 100, photoWidth: 100, gpsOpacity: 100, gpsWidth: 100, autoDensity: true })}
            >
              Reset line style
            </button>
          </div>
          <div className="miniNote">These controls affect the main map. The overview remains clearer and always shows the full route.</div>
        </div>
      </details>

      <details className="subSettings">
        <summary>
          Music <span style={{ fontWeight: 500, opacity: 0.72 }}>optional</span>
        </summary>
        <div className="subSettingsBody">
          <div className="row">
            <div>
              <label>Background music</label>
              <select value={musicMode} onChange={(e) => setMusicMode(e.target.value)}>
                <option value="off">Off</option>
                <option value="sample2">Relaxing sample 1 (piano)</option>
                <option value="sample1">Relaxing sample 2 (piano)</option>
                <option value="sample3">Relaxing sample 3 (piano)</option>
                <option value="somafm_drone">SomaFM — Drone Zone (live ambient)</option>
                <option value="somafm_spacestation">SomaFM — Space Station Soma (live ambient)</option>
                <option value="somafm_synphaera">SomaFM — Synphaera (live ambient/space)</option>
                <option value="random_somafm">Random live station (SomaFM)</option>
                <option value="upload">Upload your own</option>
              </select>
            </div>
            <div>
              <label>Volume</label>
              <input type="range" min={0} max={1} step={0.01} value={musicVol} onChange={(e) => setMusicVol(Number(e.target.value))} />
            </div>
          </div>
          {musicMode === "upload" ? (
            <div style={{ marginTop: 10 }}>
              <label>Upload audio file (mp3/ogg/wav)</label>
              <input type="file" accept="audio/*" onChange={(e) => onMusicFile(e.target.files?.[0] ?? null)} />
            </div>
          ) : null}
          <div className="btnrow" style={{ marginTop: 10 }}>
            <button type="button" className="secondary tiny" disabled={!musicEnabled} onClick={onToggleMusic}>
              {musicPlaying ? "Pause music" : "Play music"}
            </button>
          </div>
          <div className="miniNote">{musicNote}</div>
        </div>
      </details>

      <div className="btnrow">
        <button type="button" className="secondary" disabled={!canPlay || playing} onClick={onPlay}>
          Play
        </button>
        <button type="button" className="secondary" disabled={!playing} onClick={onPause}>
          Pause
        </button>
        <button type="button" className="danger" disabled={!canPlay} onClick={onReset}>
          Reset
        </button>
      </div>
      <div className="status">{status}</div>
    </div>
  );
}

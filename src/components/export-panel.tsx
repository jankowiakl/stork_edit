import { useState } from "react";
import { exportAnnotations } from "@/lib/server/export";
import type { Individual } from "@/lib/types";

function download(filename: string, mime: string, body: string) {
  const blob = new Blob([body], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function ExportPanel({ individuals }: { individuals: Individual[] }) {
  const [format, setFormat] = useState<"csv" | "json" | "geojson" | "manifest">("csv");
  const [birdId, setBirdId] = useState("");
  const [status, setStatus] = useState("all");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  return (
    <div className="exportView card panel">
      <h2>Eksport</h2>
      <p className="miniNote">
        Eksport uwzględnia Twoje uprawnienia i wybrane filtry. ZIP ze zdjęciami nie jest pakowany w przeglądarce —
        użyj manifestu URL-i, a na serwerze NAS skryptu kopiującego JPG.
      </p>
      <div className="row">
        <div>
          <label>Format</label>
          <select value={format} onChange={(e) => setFormat(e.target.value as typeof format)}>
            <option value="csv">Excel / CSV</option>
            <option value="json">JSON</option>
            <option value="geojson">GeoJSON</option>
            <option value="manifest">Manifest zdjęć</option>
          </select>
        </div>
        <div>
          <label>Osobnik</label>
          <select value={birdId} onChange={(e) => setBirdId(e.target.value)}>
            <option value="">Wszyscy</option>
            {individuals.map((b) => (
              <option key={b.id} value={b.id}>
                {b.id} {b.ring || ""}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="row">
        <div>
          <label>Status</label>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">Wszystkie</option>
            <option value="done">Wykonane</option>
            <option value="draft">Szkice</option>
            <option value="unstarted">Niewykonane</option>
            <option value="rejected">Odrzucone</option>
            <option value="interesting">Ciekawe</option>
          </select>
        </div>
      </div>
      <div className="btnrow">
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              const res = await exportAnnotations({
                data: { format, birdId: birdId || undefined, status: status as "all" },
              });
              download(res.filename, res.mime, res.body);
              setMsg(`Zapisano ${res.filename}`);
            } catch (e) {
              setMsg((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          Pobierz
        </button>
      </div>
      {msg ? <div className="status">{msg}</div> : null}
    </div>
  );
}

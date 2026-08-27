import { useEffect, useState } from "react";
import { searchPhotos } from "@/lib/server/table";
import type { TableRow, WorkStatus } from "@/lib/types";
import { fmtTime, statusLabel } from "@/lib/format";

export function DataTable({
  birdId,
  initialStatus,
  onOpen,
}: {
  birdId: string;
  initialStatus?: string;
  onOpen: (row: TableRow) => void;
}) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState(initialStatus ?? "all");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<TableRow[]>([]);
  const [total, setTotal] = useState(0);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setPage(1);
  }, [q, status, birdId]);

  useEffect(() => {
    let live = true;
    setBusy(true);
    searchPhotos({
      data: {
        q,
        birdId: birdId || undefined,
        status: status as "all" | WorkStatus | "interesting" | "review",
        page,
        pageSize: 40,
        sort: "date",
      },
    })
      .then((res) => {
        if (!live) return;
        setRows(res.items);
        setTotal(res.total);
        setError("");
      })
      .catch((e: Error) => {
        if (!live) return;
        setError(e.message === "Unauthorized" ? "Zaloguj się, aby przeglądać tabelę." : e.message);
      })
      .finally(() => {
        if (live) setBusy(false);
      });
    return () => {
      live = false;
    };
  }, [q, status, birdId, page]);

  const pages = Math.max(1, Math.ceil(total / 40));

  return (
    <div className="tableView">
      <div className="tableToolbar">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Szukaj osobnika, pliku, daty, opisu…"
        />
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">Wszystkie</option>
          <option value="unstarted">Niewykonane</option>
          <option value="draft">Szkice</option>
          <option value="done">Wykonane</option>
          <option value="rejected">Odrzucone</option>
          <option value="interesting">Ciekawe</option>
          <option value="review">Do sprawdzenia</option>
        </select>
        <div className="muted">{total} rekordów</div>
      </div>
      {error ? <div className="editorStatus error">{error}</div> : null}
      <div className="tableWrap">
        <table>
          <thead>
            <tr>
              <th />
              <th>Osobnik</th>
              <th>Czas</th>
              <th>Plik</th>
              <th>Status</th>
              <th>Opis</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} onClick={() => onOpen(row)}>
                <td>
                  <img src={row.photoUrl} alt="" loading="lazy" className="thumb" />
                </td>
                <td>
                  {row.birdId}
                  {row.ring ? <div className="muted">{row.ring}</div> : null}
                </td>
                <td>{fmtTime(row.dateTime)}</td>
                <td className="fileCell">
                  {row.filename}
                  {row.isInteresting ? " ★" : ""}
                </td>
                <td>
                  <span className={`statusChip ${row.workStatus}`}>{statusLabel(row.workStatus)}</span>
                </td>
                <td className="descCell">{row.envDesc || row.remarks || "—"}</td>
              </tr>
            ))}
            {!busy && !rows.length ? (
              <tr>
                <td colSpan={6} className="muted">
                  Brak rekordów dla tego filtra.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <div className="tablePager">
        <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
          Poprzednia
        </button>
        <span>
          {page} / {pages}
        </span>
        <button type="button" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
          Następna
        </button>
        {busy ? <span className="muted">Ładowanie…</span> : null}
      </div>
    </div>
  );
}

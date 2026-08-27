import { useEffect, useState } from "react";
import { createInvite, listUsers, updateUserAccess } from "@/lib/server/admin";
import type { Individual, Role } from "@/lib/types";

export function AdminPanel({ individuals }: { individuals: Individual[] }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof listUsers>> | null>(null);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<Role>("annotator");
  const [ids, setIds] = useState<string[]>([]);
  const [inviteMsg, setInviteMsg] = useState("");

  const reload = () =>
    listUsers()
      .then(setData)
      .catch((e: Error) => setError(e.message));

  useEffect(() => {
    void reload();
  }, []);

  const toggleId = (id: string) => {
    setIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  };

  return (
    <div className="adminView">
      {error ? <div className="editorStatus error">{error}</div> : null}
      <section className="card panel">
        <h2>Zaproszenie</h2>
        <p className="miniNote">
          Użytkownik loguje się Google, X albo e-mailem. Pierwsza osoba w bazie zostaje administratorem. Kolejne konta
          dostają rolę z zaproszenia.
        </p>
        <div className="row">
          <div>
            <label>E-mail</label>
            <input value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label>Imię</label>
            <input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
        </div>
        <div className="row">
          <div>
            <label>Rola</label>
            <select value={role} onChange={(e) => setRole(e.target.value as Role)}>
              <option value="annotator">Anotator</option>
              <option value="coordinator">Koordynator</option>
              <option value="admin">Administrator</option>
              <option value="viewer">Widz</option>
            </select>
          </div>
        </div>
        <div className="chipPick">
          {individuals.map((b) => (
            <label key={b.id}>
              <input type="checkbox" checked={ids.includes(b.id)} onChange={() => toggleId(b.id)} />
              {b.id} {b.ring}
            </label>
          ))}
        </div>
        <div className="btnrow">
          <button
            type="button"
            onClick={async () => {
              try {
                const res = await createInvite({ data: { email, name, role, individualIds: ids } });
                setInviteMsg(res.message);
                window.open(res.mailto, "_blank");
                setEmail("");
                setName("");
                await reload();
              } catch (e) {
                setError((e as Error).message);
              }
            }}
          >
            Utwórz zaproszenie
          </button>
        </div>
        {inviteMsg ? <pre className="status">{inviteMsg}</pre> : null}
      </section>

      <section className="card panel">
        <h2>Użytkownicy</h2>
        <div className="tableWrap">
          <table>
            <thead>
              <tr>
                <th>Osoba</th>
                <th>Rola</th>
                <th>Osobniki</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data?.users.map((u) => (
                <tr key={u.userId}>
                  <td>
                    {u.name || "—"}
                    <div className="muted">{u.email || u.userId}</div>
                    {!u.isActive ? <div className="muted">nieaktywny</div> : null}
                  </td>
                  <td>
                    <select
                      value={u.role}
                      onChange={(e) =>
                        updateUserAccess({ data: { userId: u.userId, role: e.target.value as Role } }).then(reload)
                      }
                    >
                      <option value="admin">admin</option>
                      <option value="coordinator">coordinator</option>
                      <option value="annotator">annotator</option>
                      <option value="viewer">viewer</option>
                    </select>
                  </td>
                  <td className="descCell">{u.individualIds.join(", ") || (u.role === "annotator" ? "brak" : "wszystkie")}</td>
                  <td>
                    <button
                      type="button"
                      className="tiny secondary"
                      onClick={() =>
                        updateUserAccess({ data: { userId: u.userId, isActive: !u.isActive } }).then(reload)
                      }
                    >
                      {u.isActive ? "Dezaktywuj" : "Aktywuj"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { GROK_PROVIDERS, authClient, authEnabled, signIn } from "@/lib/auth/client";

export const Route = createFileRoute("/login")({ component: Login });

export function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [mode, setMode] = useState<"in" | "up">("in");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onEmail(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "up") {
        const res = await authClient.signUp.email({ email, password, name: name || email });
        if (res.error) throw new Error(res.error.message || "Rejestracja nieudana");
      } else {
        const res = await authClient.signIn.email({ email, password });
        if (res.error) throw new Error(res.error.message || "Logowanie nieudane");
      }
      window.location.href = "/";
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="loginPage">
      <div className="loginCard">
        <h1>Stork Edit</h1>
        <p>Podgląd lotów jest publiczny. Edycja, tabela i eksport wymagają konta.</p>
        {authEnabled ? (
          <>
            {GROK_PROVIDERS.map((p) => (
              <button
                key={p.providerId}
                type="button"
                onClick={() => signIn(p.providerId, { callbackURL: "/" })}
              >
                Kontynuuj z {p.label}
              </button>
            ))}
            <form onSubmit={onEmail} style={{ marginTop: 16 }}>
              <div className="muted" style={{ fontSize: 12, marginBottom: 6 }}>
                Albo e-mail i hasło (jak w Sieweczce)
              </div>
              {mode === "up" ? (
                <input placeholder="Imię" value={name} onChange={(e) => setName(e.target.value)} />
              ) : null}
              <input type="email" required placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} />
              <input
                type="password"
                required
                minLength={8}
                placeholder="Hasło (min. 8 znaków)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              {error ? <div className="editorStatus error">{error}</div> : null}
              <button type="submit" disabled={busy}>
                {mode === "up" ? "Utwórz konto" : "Zaloguj e-mailem"}
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => setMode(mode === "up" ? "in" : "up")}
              >
                {mode === "up" ? "Mam już konto" : "Pierwsze konto administratora"}
              </button>
            </form>
          </>
        ) : (
          <p>Logowanie jest wyłączone.</p>
        )}
      </div>
    </main>
  );
}

import { Menu } from "lucide-react";
import { signOut } from "@/lib/auth/client";
import type { AppView, Profile } from "@/lib/types";

type Item = { id: AppView; label: string };

export function AppMenu({
  open,
  onOpen,
  onClose,
  view,
  onView,
  userLabel,
  profile,
  signedIn,
  pending,
}: {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  view: AppView;
  onView: (id: AppView) => void;
  userLabel?: string;
  profile: Profile | null;
  signedIn: boolean;
  pending: boolean;
}) {
  const items: Item[] = [
    { id: "preview", label: "Podgląd" },
    { id: "table", label: "Tabela" },
    { id: "progress", label: "Postęp" },
    { id: "export", label: "Eksport" },
  ];
  if (profile?.role === "admin") items.push({ id: "admin", label: "Użytkownicy" });

  return (
    <>
      <button type="button" className="appMenuBtn" aria-label="Menu" onClick={onOpen}>
        <Menu size={16} strokeWidth={2.4} />
        Menu
      </button>
      {open ? (
        <div className="appMenuModal" onClick={onClose}>
          <div
            className="appMenuPanel"
            role="dialog"
            aria-modal="true"
            aria-label="Menu aplikacji"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="appMenuActions">
              <button type="button" className="secondary tiny" onClick={onClose}>
                Zamknij
              </button>
            </div>
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                className={view === item.id ? "menuActive" : ""}
                onClick={() => {
                  onView(item.id);
                  onClose();
                }}
              >
                {item.label}
              </button>
            ))}
            {pending ? (
              <div className="miniNote">Konto…</div>
            ) : signedIn ? (
              <>
                {userLabel ? <div className="miniNote">{userLabel}{profile ? ` · ${profile.role}` : ""}</div> : null}
                <button
                  type="button"
                  className="danger"
                  onClick={() => {
                    onClose();
                    void signOut().catch(() => undefined);
                  }}
                >
                  Wyloguj
                </button>
              </>
            ) : (
              <a className="buttonLike" href={`${import.meta.env.BASE_URL}login`} onClick={onClose}>
                Zaloguj
              </a>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}

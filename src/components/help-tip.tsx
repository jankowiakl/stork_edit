import { useEffect, useId, useState } from "react";

export function HelpTip({ title, body }: { title: string; body: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <>
      <button
        type="button"
        className="help-bubble-btn"
        aria-label={`Wyjaśnienie: ${title}`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }}
      >
        ?
      </button>
      {open ? (
        <div className="field-help-panel" onClick={() => setOpen(false)}>
          <div
            className="field-help-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby={id}
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" className="field-help-close" onClick={() => setOpen(false)} aria-label="Zamknij">
              ×
            </button>
            <h3 id={id}>{title}</h3>
            <p>{body}</p>
          </div>
        </div>
      ) : null}
    </>
  );
}

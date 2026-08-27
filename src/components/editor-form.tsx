import { useMemo } from "react";
import {
  applyConditional,
  derivedHeight,
  ENV_SUGGESTIONS,
  fieldCompleteness,
  fieldVisible,
  FIELDS,
  SECTIONS,
  sectionCompleteness,
  SPECIES_SUGGESTIONS,
  type AnnotationDraft,
  type Completeness,
  type FieldKey,
} from "@/lib/annotation-schema";
import type { PhotoRecord } from "@/lib/types";
import { HelpTip } from "./help-tip";

function toneClass(c: Completeness) {
  if (c === "ok") return "field-ok";
  if (c === "missing") return "field-missing";
  if (c === "error") return "field-error";
  return "field-optional";
}

function FieldControl({
  fieldKey,
  values,
  markDone,
  onChange,
}: {
  fieldKey: FieldKey;
  values: AnnotationDraft;
  markDone: boolean;
  onChange: (key: FieldKey, value: string | number | boolean | null) => void;
}) {
  const def = FIELDS[fieldKey];
  if (!fieldVisible(fieldKey, values)) return null;
  const tone = toneClass(fieldCompleteness(fieldKey, values, { markDone }));
  const value = values[fieldKey];
  if (def.kind === "toggle") {
    return (
      <div className={`editorField ${fieldKey === "is_interesting" ? "full" : ""}`}>
        <label className={`editorInlineCheck ${tone}`}>
          <input
            type="checkbox"
            checked={value === true || value === "yes"}
            onChange={(e) =>
              onChange(fieldKey, fieldKey === "artificial_lights" ? (e.target.checked ? "yes" : null) : e.target.checked)
            }
          />
          {def.label}
          <HelpTip title={def.helpTitle} body={def.help} />
        </label>
      </div>
    );
  }
  return (
    <div className={`editorField ${def.kind === "textarea" ? "full" : ""}`}>
      <label>
        <span className="help-label-line">
          {def.label}
          {def.requiredForDone ? <span className="required"> *</span> : null}
          <HelpTip title={def.helpTitle} body={def.help} />
        </span>
      </label>
      {def.kind === "select" ? (
        <select
          className={tone}
          value={value == null ? "" : String(value)}
          onChange={(e) => onChange(fieldKey, e.target.value || null)}
        >
          <option value="">— select —</option>
          {def.options?.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : null}
      {def.kind === "number" ? (
        <input
          className={tone}
          type="number"
          min={def.min}
          max={def.max}
          step={def.step ?? 1}
          value={value == null ? "" : String(value)}
          onChange={(e) => onChange(fieldKey, e.target.value === "" ? null : Number(e.target.value))}
        />
      ) : null}
      {def.kind === "text" ? (
        <>
          <input
            className={tone}
            type="text"
            list={fieldKey.includes("spec") ? "species-suggest" : fieldKey === "env_desc_en" ? "env-suggest" : undefined}
            value={value == null ? "" : String(value)}
            onChange={(e) => onChange(fieldKey, e.target.value || null)}
          />
        </>
      ) : null}
      {def.kind === "textarea" ? (
        <textarea
          className={tone}
          value={value == null ? "" : String(value)}
          onChange={(e) => onChange(fieldKey, e.target.value || null)}
        />
      ) : null}
    </div>
  );
}

export function EditorForm({
  record,
  values,
  setValues,
  busy,
  status,
  onSaveDraft,
  onSaveDone,
  onSaveNext,
  onCancel,
}: {
  record: PhotoRecord | null;
  values: AnnotationDraft;
  setValues: (v: AnnotationDraft) => void;
  busy: boolean;
  status: { text: string; kind: "ok" | "error" | "busy" | "" };
  onSaveDraft: () => void;
  onSaveDone: () => void;
  onSaveNext: () => void;
  onCancel: () => void;
}) {
  const markDone = false;
  const height = derivedHeight(record?.altitudeM ?? null, values.elevation_m == null ? record?.elevationM ?? null : Number(values.elevation_m));

  const change = (key: FieldKey, value: string | number | boolean | null) => {
    setValues(applyConditional({ ...values, [key]: value }));
  };

  const sectionTones = useMemo(
    () => SECTIONS.map((s) => ({ id: s.id, tone: sectionCompleteness(s.keys, values, false) })),
    [values],
  );

  if (!record) {
    return <div className="editorEmpty">Wybierz zdjęcie, aby otworzyć arkusz opisu.</div>;
  }

  return (
    <div className="editorSheet">
      <div className="editorPanelHeader">
        <h2>Arkusz opisu</h2>
        <div className="editorRecordLine">
          {record.filename}
          {record.needsReview ? " • wymaga sprawdzenia (duplikat)" : ""}
        </div>
        <div className={`editorStatus ${status.kind}`}>{status.text}</div>
      </div>
      <form
        className="editorForm"
        onSubmit={(e) => {
          e.preventDefault();
          onSaveDone();
        }}
      >
        {SECTIONS.map((section) => {
          const tone = sectionTones.find((t) => t.id === section.id)?.tone ?? "optional";
          return (
            <details key={section.id} className={`editorSection section-${tone}`} open={section.id !== "species"}>
              <summary>
                {section.title}
                <span className={`sectionDot ${tone}`} />
              </summary>
              <div className="editorFields">
                {section.keys.map((key) => (
                  <FieldControl key={key} fieldKey={key} values={values} markDone={markDone} onChange={change} />
                ))}
                {section.id === "height" ? (
                  <>
                    <div className="editorField">
                      <label>GPS altitude (m)</label>
                      <div className="editorDerived">{record.altitudeM == null ? "—" : record.altitudeM.toFixed(2)}</div>
                    </div>
                    <div className="editorField">
                      <label>Above ground (m)</label>
                      <div className="editorDerived">{height.above == null ? "—" : height.above.toFixed(2)}</div>
                    </div>
                    <div className="editorField">
                      <label>100-m height class</label>
                      <div className="editorDerived">{height.heightClass == null ? "—" : String(height.heightClass)}</div>
                    </div>
                    <div className="editorField full">
                      <label>GPS record</label>
                      <div className="editorDerived">
                        {[record.gpsTime, record.latitude.toFixed(5) + ", " + record.longitude.toFixed(5)].filter(Boolean).join(" • ")}
                      </div>
                    </div>
                  </>
                ) : null}
              </div>
            </details>
          );
        })}
        <datalist id="env-suggest">
          {ENV_SUGGESTIONS.map((v) => (
            <option key={v} value={v} />
          ))}
        </datalist>
        <datalist id="species-suggest">
          {SPECIES_SUGGESTIONS.map((v) => (
            <option key={v} value={v} />
          ))}
        </datalist>
      </form>
      <div className="editorFooter">
        <button type="button" className="secondary" disabled={busy} onClick={onSaveDraft}>
          Zapisz szkic
        </button>
        <button type="button" className="primarySave" disabled={busy} onClick={onSaveDone}>
          Oznacz jako wykonane
        </button>
        <button type="button" className="saveNext" disabled={busy} onClick={onSaveNext}>
          Zapisz i następne niewykonane
        </button>
        <button type="button" className="secondary" disabled={busy} onClick={onCancel}>
          Anuluj zmiany
        </button>
      </div>
    </div>
  );
}

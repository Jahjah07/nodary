import { ChevronRight, TextAlignCenter, TextAlignEnd, TextAlignStart } from "lucide-react";
import { createContext, useContext, useEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type ReactNode } from "react";
import { fontSizeRange } from "../core/contracts";
import { propertyFields, propertyValue, rebaseLineStyles, trimLineStyles, type PropertyEdit, type PropertyField, type PropertyItem } from "../core/properties";
import { componentRegistry } from "../core/registry";
import type { LineTypography, Typography } from "../core/visual";

export type EditProperty = (edit: PropertyEdit, generation: number) => string | null;
export const DraftRegistration = createContext<((form: HTMLFormElement, resolve?: () => boolean) => void) | null>(null);
type Commit = (field: PropertyField, value: string | number, generation: number) => string | null;

const names: Record<PropertyField, string> = {
  label: "Label", fill: "Fill colour", fillOpacity: "Fill opacity", stroke: "Stroke colour", strokeWidth: "Stroke width",
  strokeStyle: "Stroke style", "text.color": "Text colour", "text.fontSize": "Font size", "text.align": "Text alignment",
  "text.verticalAlign": "Vertical alignment", labelOrientation: "Label orientation", labelBorder: "Label border",
  labelBorderColor: "Label border colour", labelFill: "Label fill colour", labelFillOpacity: "Label fill opacity",
  "text.fontFamily": "Font family", "text.fontWeight": "Bold", "text.fontStyle": "Italic",
  status: "Status", route: "Connector route", arrows: "Arrow direction", x: "X", y: "Y", width: "Width", height: "Height",
};
const options: Partial<Record<PropertyField, readonly (readonly [string, string])[]>> = {
  strokeStyle: [["solid", "Solid"], ["dashed", "Dashed"]],
  "text.fontFamily": [["sans", "Sans Serif"], ["serif", "Serif"], ["mono", "Monospace"]],
  "text.verticalAlign": [["top", "Top"], ["middle", "Middle"], ["bottom", "Bottom"]],
  labelOrientation: [["horizontal", "Horizontal"], ["up", "Vertical up"], ["down", "Vertical down"]],
  labelBorder: [["none", "None"], ["solid", "Solid"]],
  route: [["orthogonal", "Orthogonal"], ["straight", "Straight"]],
  arrows: [["none", "None"], ["forward", "Forward"], ["both", "Both"]],
  status: Object.entries(componentRegistry.statuses).map(([key, status]) => [key, status.label] as const),
};
const alignmentOptions = [
  { value: "left", label: "Align left", Icon: TextAlignStart },
  { value: "center", label: "Align center", Icon: TextAlignCenter },
  { value: "right", label: "Align right", Icon: TextAlignEnd },
] as const;
const colorFields = new Set<PropertyField>(["fill", "stroke", "text.color", "labelBorderColor", "labelFill"]);
const numericFields = new Set<PropertyField>(["strokeWidth", "text.fontSize", "fillOpacity", "labelFillOpacity", "x", "y", "width", "height"]);
const colorPattern = /^#[0-9a-f]{6}$/i;
const numberPattern = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;

function Field({ field, name, current, generation, busy, commit, dismiss, heading, extra }: {
  field: PropertyField; name: string; current: string | number | undefined; generation: number; busy: boolean;
  commit: Commit; dismiss?(): void; heading?: ReactNode;
  extra?(value: string, markDirty: () => void): ReactNode;
}) {
  const [draft, setDraft] = useState<{ value: string; generation: number }>();
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const composing = useRef(false);
  const registerDraft = useContext(DraftRegistration);
  const resolveDraft = useRef<() => boolean>(() => true);
  const dirty = !!draft;
  const initial = current === undefined ? "" : String(current);
  const value = draft?.value ?? initial;
  const color = colorFields.has(field), numeric = numericFields.has(field), multiline = field === "label";
  const choices = options[field];
  const toggle = field === "text.fontWeight" ? "bold" : field === "text.fontStyle" ? "italic" : undefined;

  function change(value: string) {
    setDraft((draft) => ({ value, generation: draft?.generation ?? generation }));
    setError("");
  }
  function cancel() {
    if (form.current) registerDraft?.(form.current);
    setDraft(undefined);
    setError("");
    dismiss?.();
  }
  function submit(value: string, version: number) {
    if (composing.current) return false;
    const raw = numeric ? value.trim() : value;
    if (numeric && !numberPattern.test(raw)) {
      setError("Enter a finite number.");
      return false;
    }
    if (color && !colorPattern.test(raw)) {
      setError("Enter a colour as #RRGGBB.");
      return false;
    }
    const result = commit(field, numeric ? Number(raw) : color ? raw.toUpperCase() : raw, version);
    if (result) { setError(result); return false; }
    if (form.current) registerDraft?.(form.current);
    setDraft(undefined);
    setError("");
    dismiss?.();
    return true;
  }
  function blur(event: FocusEvent<HTMLFormElement>) {
    if (!draft || dismiss || event.currentTarget.contains(event.relatedTarget)) return;
    if (!submit(draft.value, draft.generation) && !composing.current) input.current?.focus({ preventScroll: true });
  }
  function key(event: KeyboardEvent<HTMLFormElement>) {
    if (event.nativeEvent.isComposing || composing.current) return;
    if (event.key === "Escape" && (draft || dismiss || error)) {
      event.preventDefault(); event.stopPropagation(); cancel();
    }
    if (event.key === "Enter" && multiline && (event.ctrlKey || event.metaKey)) {
      event.preventDefault(); submit(value, draft?.generation ?? generation);
    }
    if (event.key === "Enter" && !multiline && event.target === input.current) {
      event.preventDefault();
      if (draft) submit(draft.value, draft.generation);
    }
  }
  useEffect(() => {
    resolveDraft.current = () => {
      if (!draft) return true;
      if (submit(draft.value, draft.generation)) return true;
      input.current?.focus({ preventScroll: true });
      return false;
    };
  });
  useEffect(() => {
    const element = form.current;
    if (!element || !registerDraft || !dirty) return;
    registerDraft(element, () => resolveDraft.current());
    return () => registerDraft(element);
  }, [dirty, registerDraft]);
  const textProps = {
    value, placeholder: current === undefined ? "Mixed" : undefined, "aria-invalid": !!error,
    "aria-keyshortcuts": multiline ? "Control+Enter Meta+Enter Escape" : "Enter Escape",
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => change(event.target.value),
    onCompositionStart: () => { composing.current = true; },
    onCompositionEnd: () => { composing.current = false; },
    onKeyDown: (event: KeyboardEvent) => {
      if ((event.nativeEvent.isComposing || composing.current) && event.key === "Enter") event.preventDefault();
    },
    ref: input,
  };
  const control = <>
    {field === "text.align" ? <div className="property-alignment">
      <span>{name}</span>
      <div className="property-alignment-options" role="group" aria-label={name}
        aria-description={current === undefined ? "Mixed alignment" : undefined}>
        {alignmentOptions.map(({ value, label, Icon }) =>
          <button key={value} type="button" className="button" disabled={busy} aria-label={label} title={label}
            aria-pressed={current === value} onClick={() => submit(value, generation)}><Icon aria-hidden="true" /></button>)}
      </div>
    </div> : toggle ? <button type="button" className="button" disabled={busy}
      aria-pressed={current === undefined ? "mixed" : current === toggle}
      onClick={() => submit(current === toggle ? "normal" : toggle, generation)}>{name}</button> :
    <div className={color ? "property-color" : undefined}>
      <label>{name}
        {choices ? <select value={initial} disabled={busy} aria-invalid={!!error} onChange={(event) => submit(event.target.value, generation)}>
          {current === undefined && <option value="" disabled>Mixed</option>}
          {choices.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
        </select> : multiline ? <textarea {...textProps} rows={dismiss ? 5 : 2} /> :
          <input {...textProps} inputMode={numeric ? "decimal" : "text"} autoComplete="off" spellCheck={false} />}
      </label>
      {color && <input type="color" aria-label={`Pick ${name.toLowerCase()}`} disabled={busy}
        value={colorPattern.test(value) ? value : "#000000"} onChange={(event) => change(event.target.value)} />}
    </div>}
    {error && <p role="alert">{error}</p>}
  </>;
  return <form ref={form} className={dismiss ? "property-field dialog-content" : "property-field"} data-invalid={!!error}
    onSubmit={(event) => { event.preventDefault(); submit(value, draft?.generation ?? generation); }}
    onBlur={blur} onKeyDown={key}>
    {heading}
    {dismiss ? <div className="dialog-body">{control}{extra?.(value, () => change(value))}</div> : control}
    {dismiss && <div className="dialog-actions">
      <button type="button" className="button" onClick={cancel}>Cancel</button>
      <button type="submit" className="primary" disabled={busy}>Apply</button>
    </div>}
  </form>;
}

const appearanceFields = ["fill", "fillOpacity", "stroke", "strokeWidth", "strokeStyle"] as const;
const geometryFields = ["x", "y", "width", "height"] as const;

export function InspectorSection({ title, children }: { title: string; children: ReactNode }) {
  return <details className="inspector-disclosure">
    <summary><ChevronRight size={15} aria-hidden="true" />{title}</summary>
    <div className="inspector-disclosure-content">{children}</div>
  </details>;
}

function contrast(color: string, fill: string, opacity: number) {
  const rgb = (value: string) => [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16) / 255);
  const luminance = (channels: number[]) => channels.map((x) => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4)
    .reduce((sum, value, i) => sum + value * [.2126, .7152, .0722][i], 0);
  const a = luminance(rgb(color)), b = luminance(rgb(fill).map((x) => x * opacity + 1 - opacity));
  return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
}

export function PropertyControls({ items, generation, busy, onEdit, routeAdjustment }: {
  items: readonly PropertyItem[]; generation: number; busy: boolean; onEdit: EditProperty; routeAdjustment?: ReactNode;
}) {
  const ids = items.map(({ id }) => id);
  const selectionKey = JSON.stringify(ids);
  const single = items.length === 1;
  const capabilities = items.map((item) => propertyFields(item, single));
  const supports = (name: PropertyField) => capabilities.every((values) => values.includes(name));
  const field = (name: PropertyField) => {
    if (!supports(name)) return null;
    const values = items.map((item) => propertyValue(item, name));
    const item = items[0];
    return <Field key={`${name}:${selectionKey}`} field={name} name={name === "label" && "title" in item ? "Boundary title" : names[name]}
      current={values.every((value) => value === values[0]) ? values[0] : undefined} generation={generation} busy={busy}
      commit={(field, value, version) => onEdit({ ids, field, value }, version)} />;
  };
  if (!items.length) return null;
  const item = items[0];
  const lowContrast = single && "fill" in item.style &&
    contrast(item.style.text.color, item.style.fill, "fillOpacity" in item.style ? item.style.fillOpacity : 1) < 4.5;
  const typography = <>
    <div className="property-pair">{field("text.fontFamily")}{field("text.fontSize")}</div>
    <div className="property-pair property-typography">{field("text.fontWeight")}{field("text.fontStyle")}</div>
    <div className="property-pair">{field("text.align")}{field("text.color")}</div>
  </>;
  const connector = supports("route");
  return <div className={connector ? "property-controls connection-properties" : "property-controls"} role="group" aria-label="Editable properties">
    {connector ? <>
      <div className="property-pair">{field("route")}{field("arrows")}</div>
      {routeAdjustment}
      {field("label")}
      <InspectorSection title="Connector label">
        {typography}
        <div className="property-pair">{field("labelOrientation")}{field("labelBorder")}</div>
        {field("labelBorderColor")}{field("labelFill")}{field("labelFillOpacity")}
      </InspectorSection>
    </> : <>
      {field("label")}
      {typography}
      {field("text.verticalAlign")}
      {lowContrast && <p className="property-contrast">Low text contrast against the current fill.</p>}
      {field("status")}
    </>}
    {appearanceFields.some(supports) && <InspectorSection title="Appearance">{appearanceFields.map(field)}</InspectorSection>}
    {single && "position" in item && <InspectorSection title="Position & size">
      <fieldset className="property-geometry">
        <legend>{item.parentId ? "Relative to parent boundary" : "World coordinates"}</legend>
        {geometryFields.map(field)}
      </fieldset>
    </InspectorSection>}
  </div>;
}

export function LabelDialog({ item, generation, onEdit, close }: {
  item: PropertyItem; generation: number; onEdit: EditProperty; close(): void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const sizeInput = useRef<HTMLInputElement>(null);
  const [line, setLine] = useState(0);
  type FormatDraft = Omit<LineTypography, "fontSize"> & { fontSize?: string | number };
  const [format, setFormat] = useState<{ text: string; styles: (FormatDraft | null)[] }>();
  const initial = String(propertyValue(item, "label"));
  const stylesFor = (text: string) => rebaseLineStyles(format?.text ?? initial, text, format?.styles ?? item.style.text.lineStyles ?? []);
  useEffect(() => {
    dialog.current?.showModal();
    dialog.current?.querySelector("textarea")?.focus();
  }, []);
  return <dialog ref={dialog} className="workspace-dialog" aria-labelledby="label-edit-title" onClose={close}>
    <Field field="label" name={"title" in item ? "Boundary title" : "Label"} generation={generation}
      heading={<div className="dialog-heading"><h2 id="label-edit-title">{"title" in item ? "Edit boundary title" : "Edit label"}</h2></div>}
      current={initial} busy={false} dismiss={() => dialog.current?.close()}
      commit={(field, value, version) => {
        const styles = stylesFor(String(value)).map((style): LineTypography | null => {
          if (!style) return null;
          const { fontSize, ...typography } = style;
          if (fontSize === undefined) return typography;
          const raw = String(fontSize).trim();
          return { ...typography, fontSize: numberPattern.test(raw) ? Number(raw) : NaN };
        });
        const { min, max } = fontSizeRange;
        const invalid = styles.findIndex((style) => style?.fontSize !== undefined &&
          !(style.fontSize >= min && style.fontSize <= max));
        if (invalid >= 0) {
          setLine(invalid);
          sizeInput.current?.focus();
          return `Enter a font size between ${min} and ${max} for line ${invalid + 1}, or leave it blank to inherit.`;
        }
        return onEdit({ ids: [item.id], field, value, lineStyles: trimLineStyles(styles) }, version);
      }}
      extra={(value, markDirty) => {
        const lines = value.split("\n", 1001);
        const styles = stylesFor(value);
        if (lines.length < 2 && !styles.some(Boolean)) return null;
        const selected = Math.min(line, lines.length - 1);
        const style = styles[selected];
        function changeStyle(next: FormatDraft) {
          const override = Object.keys(next).length ? next : null;
          setFormat({ text: value, styles: lines.map((_, index) => index === selected ? override : styles[index] ?? null) });
          markDirty();
        }
        function field(key: keyof Typography, label: string, choices: readonly (readonly [string, string])[]) {
          return <label>{label}
            <select value={style?.[key] ?? ""} onChange={(event) => {
              const next: FormatDraft = { ...style, [key]: event.target.value };
              if (!event.target.value) delete next[key];
              changeStyle(next);
            }}>
              <option value="">Inherit</option>
              {choices.map(([key, name]) => <option value={key} key={key}>{name}</option>)}
            </select>
          </label>;
        }
        return <fieldset className="label-format">
          <legend>Line formatting</legend>
          <label>Line
            <select value={selected} onChange={(event) => setLine(Number(event.target.value))}>
              {lines.map((text, index) => <option key={index} value={index}>{index + 1}. {text.trim().slice(0, 42) || "(blank)"}</option>)}
            </select>
          </label>
          <div className="property-pair">
            {field("fontFamily", "Font family", options["text.fontFamily"]!)}
            <label>Font size
              <input ref={sizeInput} inputMode="decimal" value={style?.fontSize ?? ""} placeholder={`Inherit (${item.style.text.fontSize})`}
                onChange={(event) => {
                  const next: FormatDraft = { ...style };
                  if (event.target.value.trim()) next.fontSize = event.target.value;
                  else delete next.fontSize;
                  changeStyle(next);
                }} />
            </label>
          </div>
          <div className="property-pair">
            {field("fontWeight", "Weight", [["normal", "Normal"], ["bold", "Bold"]])}
            {field("fontStyle", "Style", [["normal", "Normal"], ["italic", "Italic"]])}
          </div>
        </fieldset>;
      }} />
  </dialog>;
}

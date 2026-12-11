import { Check, X } from "lucide-react";
import { useContext, useEffect, useRef, useState, type FormEvent, type Ref } from "react";
import { DraftRegistration } from "./properties";

export type DocumentAction = "rename" | "duplicate" | "delete";
export type RunDocumentAction = (action: DocumentAction, title?: string) => Promise<string | null>;
const names = { rename: "Rename", duplicate: "Duplicate", delete: "Delete" };

export function EditorTitle({ title, run, disabled, heading }: {
  title: string; run?: RunDocumentAction; disabled: boolean; heading: Ref<HTMLHeadingElement>;
}) {
  const [draft, setDraft] = useState<string>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const registerDraft = useContext(DraftRegistration);
  const editing = draft !== undefined;
  useEffect(() => {
    if (editing) {
      input.current?.focus({ preventScroll: true });
      input.current?.select();
    }
    else if (restoreFocus.current) {
      restoreFocus.current = false;
      trigger.current?.focus({ preventScroll: true });
    }
  }, [editing]);

  function trackTitle(value: string) {
    if (form.current) registerDraft?.(form.current, value === title ? undefined : () => {
      setError("Save or cancel the diagram name before leaving.");
      input.current?.focus();
      return false;
    });
  }
  function close() {
    if (form.current) registerDraft?.(form.current);
    restoreFocus.current = true;
    setError("");
    setDraft(undefined);
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!run || draft === undefined || disabled || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    registerDraft?.(event.currentTarget);
    const failure = await run("rename", draft);
    submitting.current = false;
    setBusy(false);
    if (failure) {
      trackTitle(draft);
      setError(failure);
      input.current?.focus();
    } else close();
  }

  return editing ? <form className="editor-title-form" ref={form} onSubmit={(event) => void submit(event)}
    onKeyDown={(event) => {
      if (event.key === "Escape" && !event.nativeEvent.isComposing && !submitting.current) {
        event.preventDefault();
        close();
      }
    }}>
    <input ref={input} aria-label="Diagram name" aria-invalid={!!error} aria-describedby={error ? "editor-title-error" : undefined}
      value={draft} readOnly={busy} onChange={(event) => {
        const value = event.target.value;
        setDraft(value);
        setError("");
        trackTitle(value);
      }} />
    <button type="submit" className="icon-button" aria-label="Save diagram name" title="Save diagram name" disabled={disabled || busy}><Check /></button>
    <button type="button" className="icon-button" aria-label="Cancel rename" title="Cancel rename" disabled={busy} onClick={close}><X /></button>
    {error && <p id="editor-title-error" role="alert">{error}</p>}
  </form> : <h1 ref={heading} tabIndex={-1} title={title}>
    {run ? <button ref={trigger} className="editor-title-button" type="button" title="Rename diagram"
      disabled={disabled} onClick={() => setDraft(title)}>{title}</button> : title}
  </h1>;
}

export function DocumentActions({ title, run, disabled = false, includeRename = true }: {
  title: string; run: RunDocumentAction; disabled?: boolean; includeRename?: boolean;
}) {
  const [action, setAction] = useState<{ kind: DocumentAction; title: string; run: RunDocumentAction }>();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!action) return;
    dialog.current?.showModal();
    dialog.current?.querySelector<HTMLElement>(action.kind === "rename" ? "input" : 'button[type="button"]')?.focus();
  }, [action]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!action || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    const value = new FormData(event.currentTarget).get("title");
    const failure = await action.run(action.kind, typeof value === "string" ? value : undefined);
    submitting.current = false;
    setBusy(false);
    if (failure) setError(failure);
    else dialog.current?.close();
  }
  return <div className="document-actions">
    {(["rename", "duplicate", "delete"] as const).filter((id) => includeRename || id !== "rename").map((id) =>
      <button type="button" className="button" key={id} disabled={disabled}
      aria-label={`${names[id]} diagram ${title}`} onClick={(event) => {
        trigger.current = event.currentTarget;
        setError("");
        setAction({ kind: id, title, run });
      }}>{names[id]}</button>)}
    {action && <dialog ref={dialog} className="workspace-dialog" aria-label={`${names[action.kind]} diagram`}
      onCancel={(event) => { if (submitting.current) event.preventDefault(); }} onClose={() => {
        setAction(undefined);
        trigger.current?.focus();
      }}>
      <form className="dialog-content" onSubmit={(event) => void submit(event)}>
        <div className="dialog-heading"><h2>{names[action.kind]} diagram</h2></div>
        <div className="dialog-body">
          {action.kind === "rename" ? <label>Diagram name<input name="title" defaultValue={action.title} required /></label> :
            <p>{action.kind === "delete" ? <>Permanently delete “{action.title}” and its saved view?</> : <>Create an independent copy of “{action.title}”?</>}</p>}
          {error && <p role="alert">{error}</p>}
        </div>
        <div className="dialog-actions">
          <button type="button" className="button" disabled={busy} onClick={() => dialog.current?.close()}>Cancel</button>
          <button type="submit" className={action.kind === "delete" ? "primary danger" : "primary"}
            disabled={busy}>{busy ? "Working…" : `${names[action.kind]} diagram`}</button>
        </div>
      </form>
    </dialog>}
  </div>;
}

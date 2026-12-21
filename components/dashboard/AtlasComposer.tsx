import { ArrowUp, Files, LoaderCircle } from "lucide-react";
import type { FormEvent, KeyboardEvent, RefObject } from "react";
import { FileGlyph } from "./FileGlyph";

export function AtlasComposer({ inputRef, draft, onChange, onKeyDown, onSubmit, busy, blocked, fileName, followUp }: {
  inputRef: RefObject<HTMLTextAreaElement | null>;
  draft: string;
  onChange: (value: string) => void;
  onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  onSubmit: (event: FormEvent) => void;
  busy: boolean;
  blocked?: boolean;
  fileName?: string;
  followUp?: boolean;
}) {
  const label = fileName ? "Ask about this file" : "Ask Atlas";
  return (
    <form onSubmit={onSubmit} className="workspace-composer atlas-composer">
      <textarea ref={inputRef} aria-label={label} value={draft} maxLength={2000}
        disabled={busy || blocked} onChange={(event) => onChange(event.target.value)} onKeyDown={onKeyDown}
        placeholder={blocked ? "Questions are unavailable for this file" : followUp ? "Ask a follow-up…" :
          fileName ? "Ask about this file…" : "Ask a question about your files…"} rows={1} />
      <div className="flex w-full min-w-0 items-center gap-2">
        <span className="workspace-meta flex min-w-0 flex-1 items-center gap-2 pl-1" title={fileName}>
          {fileName ? <FileGlyph name={fileName} size={18} /> : <Files size={15} aria-hidden="true" />}
          <span className="truncate">{fileName || "All files"}</span>
        </span>
        {draft.length > 1750 && <span className="workspace-meta tabular-nums">{draft.length}/2000</span>}
        <button type="submit" aria-label="Send" title="Send" disabled={blocked || busy || !draft.trim()}
          className="workspace-button workspace-primary">
          {busy ? <LoaderCircle className="motion-safe:animate-spin" size={17} /> : <ArrowUp size={18} />}
        </button>
      </div>
    </form>
  );
}

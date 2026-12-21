import Link from "next/link";
import { ArrowUpRight, Compass, Files, History, Menu, Upload } from "lucide-react";
import type { ReactNode } from "react";
import type { AtlasSuggestion } from "@/lib/prompt-suggestions";
import { AskThisFileButton } from "./AskThisFileButton";
import { Observatory } from "./Observatory";
import { FileGlyph } from "./FileGlyph";
import { useAskMobile } from "./AskShell";

export function AtlasNavigation() {
  const drawer = useAskMobile();
  if (!drawer) return null;
  return (
    <>
      <button type="button" onClick={drawer.openSidebar} aria-label="Open menu" aria-haspopup="dialog"
        className="workspace-button workspace-icon md:hidden"><Menu size={18} /></button>
      <button type="button" onClick={drawer.openHistory} aria-label="Open chats" title="Chat history" aria-haspopup="dialog"
        className="workspace-button workspace-icon lg:hidden"><History size={18} /></button>
    </>
  );
}

export function AtlasLabel() {
  return <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-heading">
    <Compass size={17} className="workspace-link" aria-hidden="true" /> Atlas
  </span>;
}

export function AtlasStart({ suggestions, onPick, busy, children, fileName, welcome = false }: {
  welcome?: boolean;
  suggestions?: AtlasSuggestion[];
  onPick: (question: string) => void;
  busy?: boolean;
  children: ReactNode;
  fileName?: string;
}) {
  return (
    <section className="atlas-start mx-auto w-full" aria-labelledby="atlas-start-title">
      <header className={welcome ? "atlas-banner workspace-panel" : undefined}>
        {welcome && <Observatory />}
        <div className="relative">
          <h1 id="atlas-start-title" className="workspace-title">{fileName ? "Ask about this file" : "Ask Atlas"}</h1>
          {welcome && <p className="mt-2 text-sm">Ask a question and follow the citations back to your files.</p>}
          {fileName && <p className="mt-1 text-sm text-muted">Answers use only the selected file.</p>}
        </div>
      </header>
      {children}
      {fileName ? (
        <button type="button" onClick={() => onPick("Summarize this file")}
          className="workspace-button mt-4">
          <Files size={16} aria-hidden="true" /> Summarize this file
        </button>
      ) : suggestions?.length === 0 ? (
        <div className="workspace-panel mt-6 flex flex-wrap items-center gap-3 p-4">
          <div className="min-w-[160px] flex-1">
            <h2 className="font-semibold">Start with a file</h2>
            <p className="mt-1 text-[13px] text-muted">Upload a document or screenshot to give Atlas a source.</p>
          </div>
          <Link className="workspace-button" href="/dashboard?new=upload"><Upload size={15} />Upload</Link>
        </div>
      ) : suggestions && (
        <div className="mt-6">
          <h2 className="workspace-section-title mb-3">Try asking</h2>
          <ul className="workspace-panel divide-y divide-line">
            {suggestions.map(({ question, file }) => (
              <li key={file?.id ?? question} className="atlas-starter flex items-center gap-1 px-2 py-1">
                <button type="button" disabled={busy} onClick={() => onPick(question)} title={question}
                  className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-md px-2 py-2 text-left text-[13px] font-medium enabled:hover:bg-card disabled:opacity-60">
                  {file ? <FileGlyph {...file} size={24} /> : <Files size={20} className="shrink-0 text-muted" aria-hidden />}
                  <span className="line-clamp-2 min-w-0 flex-1 wrap-anywhere">{question}</span>
                  <ArrowUpRight size={15} className="shrink-0 text-muted" aria-hidden="true" />
                </button>
                {file && <AskThisFileButton fileId={file.id} compact />}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

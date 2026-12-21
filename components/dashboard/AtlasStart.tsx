import { ArrowUpRight, MessageSquare } from "lucide-react";
import type { ReactNode } from "react";

export function AtlasStart({ suggestions, onPick, busy, children }: {
  suggestions: string[];
  onPick: (question: string) => void;
  busy?: boolean;
  children?: ReactNode;
}) {
  return (
    <section className="mx-auto w-full max-w-[620px] py-8 sm:py-14" aria-labelledby="atlas-start-title">
      <span className="mb-4 grid size-10 place-items-center rounded-lg border border-line bg-surface text-muted" aria-hidden="true">
        <MessageSquare size={19} strokeWidth={1.75} />
      </span>
      <h1 id="atlas-start-title" className="workspace-title">Ask Atlas</h1>
      <p className="mt-1.5 max-w-md text-sm text-muted">Ask about your files and follow the sources to check the answer.</p>
      {children && <div className="mt-5">{children}</div>}
      {suggestions.length > 0 && (
        <div className="mt-6">
          <h2 className="mb-2 text-[13px] font-semibold">Try asking</h2>
          <ul className="workspace-panel divide-y divide-line">
            {suggestions.map((question) => (
              <li key={question}>
                <button type="button" disabled={busy} onClick={() => onPick(question)}
                  className="workspace-nav-link workspace-result-row flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-[13px] enabled:hover:bg-card disabled:opacity-60">
                  {question}
                  <ArrowUpRight size={15} className="shrink-0 text-muted" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

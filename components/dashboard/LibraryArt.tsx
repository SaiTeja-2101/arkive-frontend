import { Clock3, Link2, Trash2, Check, History, FolderOpen } from "lucide-react";

const detail = { recent: Clock3, shared: Link2, trash: Trash2, review: Check, history: History, folder: FolderOpen };

/** A small paper drawing for empty states only. */
export function LibraryArt({ kind }: { kind: keyof typeof detail }) {
  const Detail = detail[kind];
  return (
    <span className="library-art" aria-hidden="true">
      <svg viewBox="0 0 112 76" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5">
        <path d="M5 65h102M17 59h5m68-7h10M11 45h11" opacity=".32"/>
        <path d="M30 59 21 22l32-8 10 41Z" fill="var(--accent-subtle)" stroke="var(--accent-border)" />
        <path d="M36 55V9h29l11 11v35Z" fill="var(--bg-surface)" />
        <path d="M65 9v12h11M44 26h14M44 33h23M44 40h16" />
        {kind === "trash" ? (
          <path d="M27 36h56l-5 28H32Zm-4 0h63M42 44l2 12m10-12v12m12-12-2 12" fill="var(--accent-subtle)" />
        ) : (
          <path d="M21 41h21l5 6h17l6-6h17l-4 23H25Z" fill="var(--accent-subtle)" />
        )}
      </svg>
      <Detail size={26} strokeWidth={1.8} />
    </span>
  );
}

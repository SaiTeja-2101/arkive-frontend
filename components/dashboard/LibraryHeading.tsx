import type { ReactNode } from "react";

export function LibraryHeading({ title, description, right }: { title: string; description?: string; right?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h1 className="workspace-title wrap-anywhere">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {right && <div className="library-actions min-w-0">{right}</div>}
    </header>
  );
}

export function FolderMark({ size = 28, disabled }: { size?: number; disabled?: boolean }) {
  return (
    <svg width={size} height={Math.round(size * 24 / 28)} className="folder-mark shrink-0"
      data-placeholder={disabled || undefined} aria-hidden="true" viewBox="0 0 28 24">
      <path fill="var(--accent)" d="M1 4a2 2 0 0 1 2-2h7l3 3h12a2 2 0 0 1 2 2v12H1Z" />
      <path fill="var(--bg-surface)" d="M3 7h22v9H3Z" />
      <rect y="9" width="28" height="13" rx="2" fill="currentColor" />
    </svg>
  );
}

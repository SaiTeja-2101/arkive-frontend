import type { ReactNode } from "react";

/** The coast continues across the library. Each section has its own landmark. */
function Coast({ section }: { section: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 340 100" className="library-coast" fill="none">
      <circle cx="195" cy="35" r="17" fill="var(--sky-disc)" />
      <g fill="currentColor">
        <path opacity=".16" d="m0 74 58-16 22 3 28-10 13 4 29-16 28 14 12-5 33 7 32-17 24 10 30-18 31 9v49H0Z" />
        <path opacity=".28" d="m0 80 79-15 24 4 43-12 12 5 18-3 24 6 27-7 18 1 35-10 60 14v25H0Z" />
        <path fill="var(--sky-paper)" d="M0 75h340v25H0Z" />
      </g>
      <g stroke="currentColor" strokeLinecap="round">
        <path d="M0 75h340m-272 8h44m10 0h14m15 3h33m-66 7h51m15-2h26m-66-13h22m36 3h30m-9 7h39m-53 9h77M113 40h30m-11-5h16m47 12h33" opacity=".55" />
        <path d="M153 23q4 0 6 3 2-5 7-5m3 9q3-1 5 2 1-3 4-3" />
      </g>
      {section === "Shared" ? (
        <g stroke="currentColor" strokeLinejoin="round">
          <path d="M221 82h52l-10 6h-34Zm24-4h-21l21-55Z" fill="currentColor" />
          <path d="M245 82V23l21 54h-16l-1-45Z" fill="var(--sky-paper)" />
          <path d="M146 82h21l-4 3h-14Zm10-2h-9l9-23Z" fill="currentColor" />
        </g>
      ) : section === "Collections" ? (
        <g fill="var(--sky-paper)" stroke="currentColor" strokeWidth="1.4">
          <path d="M210 76V54l18-13 18 13v22Zm36 0V54h33v22Zm-18-35h32l19 13h-33Z" />
          <path fill="currentColor" d="M220 76V58h16v18Zm32-14h6v7h-6Zm13 0h6v7h-6Zm-37-21h32l19 13h-33Z" />
          <path d="M182 78h118m-110 0v9m12-9v9m39-9v9m37-9v9" />
        </g>
      ) : (
        <g fill="currentColor">
          <path d="m234 72 18-25 6 3 26-34 18 20 10-5 28 23v30Z" />
          <path d="m254 61 31-44 12 15-12-6-4 10-5-2Zm27 0 28-28-8 15Z" fill="var(--sky-paper)" />
        </g>
      )}
      <path d="m212 100 86-18 9-9-8 2 6-11-4 2 8-28 6 25-2-1 8 12 1-5-5 1 6-12-2 1 6-32 11 32-4-1 6 9v33Z" fill="currentColor" />
      <path d="m251 99 53-11 28-12m-56 24 46-11" stroke="var(--sky-paper)" opacity=".8" />
    </svg>
  );
}

export function LibraryHeading({ title, description, right }: { title: string; description?: string; right?: ReactNode }) {
  return (
    <header className="library-heading workspace-panel">
      <div className="library-intro">
        <Coast section={title} />
        <div className="relative">
          <h1 className="workspace-title wrap-anywhere">{title}</h1>
          {description && <p className="mt-1 text-[13px]">{description}</p>}
        </div>
      </div>
      {right && <div className="library-actions">{right}</div>}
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

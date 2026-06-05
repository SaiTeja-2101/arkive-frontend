"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getPublicShare, type PublicShare } from "@/lib/api";
import { Spinner } from "@/components/dashboard/Spinner";

type LoadState = "loading" | "ready" | "missing" | "error";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function Wordmark() {
  return (
    <span
      aria-hidden
      className="select-none font-heading text-[20px] leading-none"
      style={{ fontFeatureSettings: '"ss01", "ss02"' }}
    >
      <span className="font-black tracking-[-0.025em] text-heading">ARK</span>
      <span className="font-extralight tracking-[-0.012em] text-heading/55">IVE</span>
    </span>
  );
}

export function SharePageClient({ token }: { token: string }) {
  const [state, setState] = useState<LoadState>("loading");
  const [data, setData] = useState<PublicShare | null>(null);

  useEffect(() => {
    let live = true;
    getPublicShare(token)
      .then((res) => {
        if (!live) return;
        setData(res);
        setState("ready");
      })
      .catch((e: Error) => {
        if (!live) return;
        setState(e.message === "not_found" ? "missing" : "error");
      });
    return () => {
      live = false;
    };
  }, [token]);

  return (
    <div className="min-h-screen bg-bg">
      {/* Top bar */}
      <header className="flex h-[60px] items-center justify-between border-b border-line/70 px-5 sm:px-8">
        <Link href="/" className="outline-none">
          <Wordmark />
        </Link>
        <span className="font-mono text-[11.5px] uppercase tracking-[0.2em] text-muted">
          Shared file
        </span>
      </header>

      <main className="mx-auto w-full max-w-[1000px] px-5 py-8 sm:px-8 sm:py-12">
        {state === "loading" && (
          <div className="grid min-h-[50vh] place-items-center">
            <Spinner size={28} />
          </div>
        )}

        {(state === "missing" || state === "error") && (
          <div className="grid min-h-[50vh] place-items-center">
            <div className="flex max-w-[420px] flex-col items-center gap-3 text-center">
              <span
                aria-hidden
                className="grid h-12 w-12 place-items-center rounded-xl border border-line bg-card text-muted"
              >
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 8v4M12 16h.01" />
                </svg>
              </span>
              <h1 className="font-heading text-[20px] font-semibold tracking-[-0.012em] text-heading">
                {state === "missing"
                  ? "This link isn't available"
                  : "Something went wrong"}
              </h1>
              <p className="font-body text-[14px] leading-[1.55] text-muted">
                {state === "missing"
                  ? "The link may have been revoked, expired, or the file was removed."
                  : "Couldn't load this shared file. Please try again."}
              </p>
              <Link
                href="/"
                className="mt-2 inline-flex h-10 items-center rounded-full border border-line bg-surface px-4 font-body text-[14px] font-medium text-heading outline-none transition-colors duration-200 hover:border-line-strong hover:bg-card"
              >
                Go to Arkive
              </Link>
            </div>
          </div>
        )}

        {state === "ready" && data && (
          <>
            {/* File header */}
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h1 className="truncate font-mono text-[18px] tracking-[-0.005em] text-heading">
                  {data.file.name}
                </h1>
                <p className="mt-1 font-body text-[13px] text-muted">
                  {formatBytes(data.file.size)}
                  {" · "}
                  {new Date(data.file.createdAt).toLocaleDateString(undefined, {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  })}
                </p>
              </div>
              <a
                href={data.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-accent px-5 font-body text-[14px] font-medium text-accent-on outline-none shadow-[0_1px_0_rgba(255,255,255,0.12)_inset,0_1px_2px_rgba(0,0,0,0.16)] transition-colors duration-200 hover:bg-accent-hover"
              >
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 4v10m0 0l-4-4m4 4l4-4M5 20h14" />
                </svg>
                Download
              </a>
            </div>

            {/* Preview */}
            <div className="mt-6 overflow-hidden rounded-2xl border border-line bg-[color-mix(in_oklab,var(--heading)_5%,var(--bg))]">
              <SharePreview share={data} />
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function SharePreview({ share }: { share: PublicShare }) {
  const { mime, name, extractedText } = share.file;
  const url = share.url;

  if (mime === "application/pdf") {
    return (
      <iframe
        src={`${url}#toolbar=0&navpanes=0&view=FitH`}
        title={name}
        className="h-[72vh] w-full border-0 bg-transparent"
      />
    );
  }

  if (mime.startsWith("image/")) {
    return (
      <div className="grid min-h-[50vh] place-items-center p-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt={name}
          className="max-h-[70vh] w-auto max-w-full rounded-lg object-contain shadow-[0_20px_50px_-20px_rgba(0,0,0,0.55)]"
        />
      </div>
    );
  }

  if (mime.startsWith("video/")) {
    return (
      <div className="grid min-h-[50vh] place-items-center p-6">
        <video
          controls
          src={url}
          className="max-h-[70vh] w-full max-w-full rounded-lg bg-black shadow-[0_20px_50px_-20px_rgba(0,0,0,0.55)]"
        />
      </div>
    );
  }

  if (mime.startsWith("audio/")) {
    return (
      <div className="grid min-h-[240px] place-items-center p-6">
        <audio controls src={url} className="w-full max-w-[520px]" />
      </div>
    );
  }

  if (mime.startsWith("text/") || extractedText) {
    return extractedText ? (
      <div className="mx-auto max-w-[720px] px-6 py-7">
        <pre className="whitespace-pre-wrap break-words font-body text-[14px] leading-[1.7] text-fg">
          {extractedText}
        </pre>
      </div>
    ) : (
      <Fallback />
    );
  }

  return <Fallback />;
}

function Fallback() {
  return (
    <div className="grid min-h-[300px] place-items-center">
      <div className="flex flex-col items-center gap-3 text-center">
        <span
          aria-hidden
          className="grid h-12 w-12 place-items-center rounded-xl border border-line bg-card text-muted"
        >
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 3v4a1 1 0 0 0 1 1h4" />
            <path d="M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2z" />
          </svg>
        </span>
        <span className="font-body text-[13.5px] text-muted">
          No inline preview — use Download to view this file.
        </span>
      </div>
    </div>
  );
}

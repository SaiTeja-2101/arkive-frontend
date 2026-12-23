"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useTheme } from "next-themes";
import { ArrowDownToLine, ArrowUpRight, Check, ExternalLink, Ellipsis, FileWarning, Info, Link2, Link2Off, Moon, RefreshCw, Sun, X } from "lucide-react";
import { getPublicShare, type PublicShare } from "@/lib/api";
import { getPreviewKind } from "@/lib/preview-formats";
import { FileGlyph } from "@/components/dashboard/FileGlyph";
import { formatBytes } from "@/components/dashboard/data";
import { PreviewLoading, FilePreviewContent } from "@/components/dashboard/FilePreview";
import styles from "./share.module.css";

const PdfPreview = dynamic(() => import("./PublicPdfReader"), {
  ssr: false,
  loading: () => <PreviewLoading />,
});

type ShareState =
  | { status: "loading" }
  | { status: "missing" | "error" }
  | { status: "ready"; share: PublicShare };

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

function downloadHref(share: PublicShare): string {
  const url = new URL(share.url);
  url.searchParams.set("download", share.file.name);
  return url.href;
}

function fileType(file: PublicShare["file"]) {
  const extension = file.name.match(/\.([a-z0-9]{1,10})$/i)?.[1];
  if (extension) return extension.toUpperCase();
  return file.mime === "application/octet-stream" ? "File" : file.mime;
}

function Brand() {
  return (
    <Link href="/" className={styles.brand} aria-label="Arkive home">
      <svg viewBox="0 0 28 28" width="24" height="24" fill="currentColor" aria-hidden="true">
        <path d="m1 24 10.4-21H17L6.7 24Zm8.6 0 4.7-9.5L19 24Z" />
        <path d="m15.7 11.7 2.8-5.6L27 24h-5.6Z" opacity=".75" />
      </svg>
      <span>Arkive</span>
    </Link>
  );
}

function ThemeButton({ labeled = false }: { labeled?: boolean }) {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <button type="button" className={labeled ? styles.option : styles.icon} title="Toggle light and dark theme"
      aria-label="Toggle light and dark theme" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
      <Moon size={17} className={styles.moon} aria-hidden="true" />
      <Sun size={18} className={styles.sun} aria-hidden="true" />
      {labeled && "Switch theme"}
    </button>
  );
}

export function SharePageClient({ token }: { token: string }) {
  const [state, setState] = useState<ShareState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]);
    void getPublicShare(token, signal).then(share => {
      if (!controller.signal.aborted) setState({ status: "ready", share });
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return;
      setState({ status: error instanceof Error && error.message === "not_found" ? "missing" : "error" });
    });
    return () => controller.abort();
  }, [token, attempt]);

  function retry() {
    setState({ status: "loading" });
    setAttempt(value => value + 1);
  }

  if (state.status === "ready") return <SharedFile share={state.share} onReload={retry} />;

  return (
    <div className={styles.page}>
      <header className={styles.header}><Brand /><ThemeButton /></header>
      <main className={styles.stage} aria-busy={state.status === "loading"}>
        {state.status === "loading" ? (
          <div className={styles.loading}>
            <span className={styles.spinner} aria-hidden="true" />
            <p role="status">Opening shared file…</p>
          </div>
        ) : <Unavailable missing={state.status === "missing"} onRetry={retry} />}
      </main>
    </div>
  );
}

function SharedFile({ share, onReload }: { share: PublicShare; onReload: () => void }) {
  const { file } = share;
  const kind = getPreviewKind(file);
  const suffix = file.name.match(/\.[a-z0-9]{1,10}$/i)?.[0] ?? "";
  const date = new Date(file.createdAt);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const [panel, setPanel] = useState<"info" | "actions">("info");
  const [copied, setCopied] = useState(false);
  const [manualLink, setManualLink] = useState("");

  useEffect(() => {
    if (!copied) return;
    const timeout = window.setTimeout(() => setCopied(false), 2200);
    return () => clearTimeout(timeout);
  }, [copied]);

  function openPanel(section: typeof panel, button: HTMLButtonElement) {
    setPanel(section);
    trigger.current = button;
    dialog.current?.showModal();
  }

  async function copyLink(button: HTMLButtonElement) {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      setManualLink(window.location.href);
      if (!dialog.current?.open) openPanel("info", button);
    }
  }

  const copyIcon = copied ? <Check size={16} /> : <Link2 size={16} />;
  const copyLabel = copied ? "Link copied" : "Copy link";
  const original = (
    <a href={share.url} target="_blank" rel="noopener noreferrer" className={styles.option}>
      <ExternalLink size={16} /> Open original <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Brand />
        <div className={styles.identity}>
          <h1 title={file.name} aria-label={file.name}>
            <bdi>{file.name.slice(0, file.name.length - suffix.length)}</bdi>{suffix}
          </h1>
          <span>{formatBytes(file.size)}</span>
        </div>
        <div className={styles.actions}>
          <button type="button" className={styles.icon} title="File details" aria-label="File details"
            aria-haspopup="dialog" onClick={event => openPanel("info", event.currentTarget)}>
            <Info size={18} />
          </button>
          <div className={styles.desktop}>
            <ThemeButton />
            <button type="button" onClick={event => void copyLink(event.currentTarget)} className={styles.secondary}>
              {copyIcon} {copyLabel}
            </button>
          </div>
          <button type="button" className={styles.more} aria-label="More actions" aria-haspopup="dialog"
            onClick={event => openPanel("actions", event.currentTarget)}><Ellipsis size={19} /></button>
          <a href={downloadHref(share)} rel="noreferrer" className={styles.primary}>
            <ArrowDownToLine size={16} /> Download
          </a>
        </div>
        <span role="status" className="sr-only">{copied ? "Share link copied." : ""}</span>
      </header>

      <main className={styles.stage} data-kind={kind} aria-label="File preview">
        {kind === "pdf" ? (
          <PdfPreview share={share} onRetry={onReload} />
        ) : (
          <>
            <FilePreviewContent file={file} signedUrl={share.url} onReload={onReload} />
            <div className={styles.fallback}>{original}</div>
          </>
        )}
      </main>

      <dialog ref={dialog} className={styles.panel} aria-labelledby="panel-title"
        onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}
        onClose={() => { setManualLink(""); trigger.current?.focus({ preventScroll: true }); }}>
        <div className={styles.panelBody}>
          <div className={styles.panelTitle}>
            <h2 id="panel-title">{panel === "info" ? "File details" : "File actions"}</h2>
            <button className={styles.icon} aria-label="Close" type="button" onClick={() => dialog.current?.close()}>
              <X size={18} />
            </button>
          </div>
          {panel === "info" && (
            <>
              <div className={styles.fileName}>
                <FileGlyph name={file.name} mime={file.mime} size={32} />
                <bdi>{file.name}</bdi>
              </div>
              <dl className={styles.detailsList}>
                <div><dt>Type</dt><dd>{fileType(file)}</dd></div>
                <div><dt>Size</dt><dd>{formatBytes(file.size)}</dd></div>
                {Number.isFinite(date.getTime()) && (
                  <div><dt>Uploaded</dt><dd><time dateTime={file.createdAt}>{dateFormat.format(date)}</time></dd></div>
                )}
              </dl>
              <div className={styles.linkAccess}>
                <h3>Link access</h3>
                <p>Anyone with this link can view and download this file.</p>
              </div>
            </>
          )}
          {manualLink ? (
            <label className={styles.manual}>Select and copy the link
              <input aria-label="Share link" readOnly value={manualLink}
                onFocus={event => event.currentTarget.select()} />
            </label>
          ) : (
            <button type="button" onClick={event => void copyLink(event.currentTarget)} className={styles.option}>
              {copyIcon} {copyLabel}
            </button>
          )}
          {original}
          {panel === "actions" && <ThemeButton labeled />}
        </div>
      </dialog>
    </div>
  );
}

function Unavailable({ missing, onRetry }: { missing: boolean; onRetry: () => void }) {
  const Icon = missing ? Link2Off : FileWarning;
  return (
    <section className={styles.empty} aria-labelledby="empty-title">
      <div className={styles.stateIcon}><Icon size={25} strokeWidth={1.7} aria-hidden="true" /></div>
      <h1 id="empty-title">{missing ? "This link is unavailable." : "We couldn’t open this file."}</h1>
      <p>{missing
        ? "The link may have expired or been revoked. Ask the sender for a new link."
        : "There was a problem opening the share. Try loading it again."}</p>
      {missing ? (
        <Link href="/" className={styles.secondary}>Go to Arkive <ArrowUpRight size={17} aria-hidden="true" /></Link>
      ) : (
        <button onClick={onRetry} type="button" className={styles.primary}><RefreshCw size={17} aria-hidden="true" /> Try again</button>
      )}
    </section>
  );
}

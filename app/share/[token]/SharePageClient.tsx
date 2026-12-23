"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useTheme } from "next-themes";
import { ArrowDownToLine, ArrowUpRight, Check, ExternalLink, FileWarning, Link2, Link2Off, Moon, RefreshCw, Sun } from "lucide-react";
import { getPublicShare, type PublicShare } from "@/lib/api";
import { getPreviewKind } from "@/lib/preview-formats";
import { FileGlyph } from "@/components/dashboard/FileGlyph";
import { formatBytes } from "@/components/dashboard/data";
import { PreviewLoading, FilePreviewContent } from "@/components/dashboard/FilePreview";
import styles from "./share.module.css";

const PdfPreview = dynamic(() => import("@/components/dashboard/PdfEvidencePreview"), {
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

function Header() {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <header className={styles.header}>
      <div className={styles.headerInner}>
        <Link href="/" className={styles.brand} aria-label="Arkive home">
          <svg viewBox="0 0 28 28" width="27" height="27" fill="currentColor" aria-hidden="true">
            <path d="m1 24 10.4-21H17L6.7 24Zm8.6 0 4.7-9.5L19 24Z" />
            <path d="m15.7 11.7 2.8-5.6L27 24h-5.6Z" opacity=".75" />
          </svg>
          Arkive
        </Link>
        <button type="button" className={styles.theme} aria-label="Toggle light and dark theme"
          onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
          <Moon size={17} className={styles.moon} aria-hidden="true" />
          <Sun size={18} className={styles.sun} aria-hidden="true" />
        </button>
      </div>
    </header>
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

  return (
    <div className={styles.page}>
      <Header />
      <main className={styles.main} aria-busy={state.status === "loading"}>
        {state.status === "ready" ? <SharedFile share={state.share} onReload={retry} />
          : state.status === "loading" ? (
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
  const type = fileType(file);
  const kind = getPreviewKind(file);
  const date = new Date(file.createdAt);
  const [copied, setCopied] = useState(false);
  const [showLink, setShowLink] = useState(false);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      setShowLink(true);
    }
  }

  return (
    <>
      <section className={styles.fileHeader} aria-labelledby="file-title">
        <div className={styles.fileIcon}><FileGlyph name={file.name} mime={file.mime} size={35} /></div>
        <div className={styles.identity}>
          <p className={styles.eyebrow}>Shared file</p>
          <h1 id="file-title">{file.name}</h1>
        </div>
        <div className={styles.actions}>
          <a href={share.url} target="_blank" rel="noopener noreferrer" className={styles.secondary}>
            Open original <ExternalLink size={15} aria-hidden="true" />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
          <a href={downloadHref(share)} rel="noreferrer" className={styles.primary}>
            <ArrowDownToLine size={18} aria-hidden="true" /> Download
          </a>
        </div>
      </section>

      <div className={styles.layout}>
        <section className={styles.viewer} aria-labelledby="preview-title">
          <div className={styles.viewerBar}>
            <h2 id="preview-title">Preview</h2>
          </div>
          <div className={styles.stage} data-kind={kind}>
            {kind === "pdf" ? (
              <PdfPreview signedUrl={share.url} name={file.name} size={file.size} pageNumber={1} onRetry={onReload} />
            ) : (
              <FilePreviewContent file={file} signedUrl={share.url} onReload={onReload} />
            )}
          </div>
        </section>

        <aside className={styles.details} aria-labelledby="details-title">
          <h2 id="details-title">File details</h2>
          <dl className={styles.detailsList}>
            <div><dt>Type</dt><dd>{type}</dd></div>
            <div><dt>Size</dt><dd>{formatBytes(file.size)}</dd></div>
            {Number.isFinite(date.getTime()) && (
              <div><dt>Uploaded</dt><dd><time dateTime={file.createdAt}>{dateFormat.format(date)}</time></dd></div>
            )}
          </dl>
          <div className={styles.linkAccess}>
            <h3><Link2 size={17} aria-hidden="true" /> Link access</h3>
            <p>Anyone with this link can view and download this file.</p>
            {showLink ? (
              <input className={styles.linkField} aria-label="Share link" readOnly value={window.location.href}
                onFocus={event => event.currentTarget.select()} />
            ) : (
              <button type="button" onClick={() => void copyLink()} className={styles.secondary}>
                {copied ? <Check size={16} aria-hidden="true" /> : <Link2 size={16} aria-hidden="true" />}
                {copied ? "Link copied" : "Copy link"}
              </button>
            )}
            <span role="status" className="sr-only">{copied ? "Share link copied." : ""}</span>
          </div>
        </aside>
      </div>
    </>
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

"use client";

import { useEffect, useState, Fragment } from "react";
import { Check, ChevronDown, Copy, Download, Globe2, Link2Off } from "lucide-react";
import { listShareLinks, revokeShareLink, type ShareLink } from "@/lib/api";
import { useIsMobile } from "@/lib/use-is-mobile";
import type { FileItem } from "./data";
import { FileGlyph } from "./FileGlyph";
import { ConfirmDialog } from "./ConfirmDialog";

const dateLabel = (iso: string) => new Date(iso).toLocaleDateString(undefined, {
  day: "numeric", month: "short", year: "numeric",
});

export function SharedFiles({ files, onOpenFile, onDownloadFile, onRefresh }: {
  files: FileItem[];
  onOpenFile: (file: FileItem) => void;
  onDownloadFile: (file: FileItem) => void;
  onRefresh: () => void;
}) {
  // Match the two columns hidden at narrow widths. A four-column detail
  // cell would force the browser to reserve space for two invisible columns.
  const compact = useIsMobile(1000);
  const [expanded, setExpanded] = useState<string>();
  return (
    <div className="workspace-panel mt-6">
      <table className="sharing-table w-full table-fixed text-left" aria-label="Shared files">
        <thead>
          <tr className="workspace-meta border-b border-line">
            <th scope="col">File</th><th scope="col">Access</th><th scope="col">Status</th>
            <th scope="col" className="text-right">Links</th>
          </tr>
        </thead>
        <tbody>
          {files.map(file => {
            const open = expanded === file.id;
            return (
              <Fragment key={file.id}>
                <tr className="sharing-row" data-open={open}>
                  <td>
                    <button type="button" className="flex min-h-11 w-full items-center gap-2 text-left sm:gap-3"
                      aria-label={"Open " + file.name} onClick={() => onOpenFile(file)}>
                      <FileGlyph name={file.name} mime={file.mime} thumbUrl={file.thumbUrl} size={30} />
                      <span className="min-w-0">
                        <span className="block truncate font-medium" title={file.name}>{file.name}</span>
                        <span className="workspace-meta block truncate">{file.size}<span className="sharing-mobile"> · Active</span></span>
                      </span>
                    </button>
                  </td>
                  <td><span className="flex items-center gap-2 text-[13px]"><Globe2 size={15} className="text-muted" /> Anyone with the link</span></td>
                  <td><span className="flex items-center gap-2 text-[13px]"><Check size={15} className="workspace-link" /> Active</span></td>
                  <td><div className="flex justify-end gap-1">
                    <button type="button" aria-label={"Download " + file.name} title="Download"
                      className="workspace-button workspace-icon sharing-download" onClick={() => onDownloadFile(file)}>
                      <Download size={16} />
                    </button>
                    <button type="button" aria-expanded={open} title={"Manage links for " + file.name} className="workspace-button sharing-manage"
                      onClick={() => setExpanded(open ? undefined : file.id)}>
                      Manage <ChevronDown aria-hidden size={14} className={open ? "rotate-180" : ""} />
                    </button>
                  </div></td>
                </tr>
                {open && <tr><td colSpan={compact ? 2 : 4} className="bg-bg"><LinkDetails file={file} onRefresh={onRefresh} /></td></tr>}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// Fetch URLs only on request. Opening this panel never creates a link.
function LinkDetails({ file, onRefresh }: { file: FileItem; onRefresh: () => void }) {
  const [links, setLinks] = useState<ShareLink[] | null>();
  const [retry, setRetry] = useState(0);
  const [copied, setCopied] = useState<string>();
  const [target, setTarget] = useState<ShareLink>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    listShareLinks(file.id).then(rows => {
      if (live) setLinks(rows.filter(link => !link.expiresAt || Date.parse(link.expiresAt) > Date.now()));
    }).catch(() => { if (live) setLinks(null); });
    return () => { live = false; };
  }, [file.id, retry]);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(undefined), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy(link: ShareLink) {
    setError("");
    try {
      await navigator.clipboard.writeText(link.url);
      setCopied(link.id);
    } catch { setError("Couldn’t copy the link. Select the address and copy it manually."); }
  }
  async function revoke() {
    if (!target || busy) return;
    setBusy(true);
    setError("");
    try {
      await revokeShareLink(target.id);
      const remaining = links?.filter(link => link.id !== target.id);
      setLinks(remaining);
      if (!remaining?.length) onRefresh();
    } catch { setError("Couldn’t revoke the link. Please try again."); }
    finally { setBusy(false); setTarget(undefined); }
  }

  if (links === undefined) return <p role="status" className="py-3 text-muted">Loading links…</p>;
  if (links === null) return <button className="workspace-button" onClick={() => { setLinks(undefined); setRetry(n => n + 1); }}>Retry loading links</button>;
  if (!links.length) return <div className="flex flex-wrap items-center gap-3">No active links <button className="workspace-button" onClick={onRefresh}>Refresh</button></div>;
  return (
    <div className="py-2">
      <p className="mb-2 text-[13px]">Anyone with the link can view and download this file.</p>
      {links.map(link => (
        <div key={link.id} className="flex flex-wrap items-end gap-2 py-2">
          <label className="min-w-0 flex-[1_1_260px]">
            <span className="workspace-meta mb-1.5 block">Created {dateLabel(link.createdAt)} · {link.expiresAt ? "Expires " + dateLabel(link.expiresAt) : "No expiry"}</span>
            <input readOnly className="workspace-text-input w-full text-[13px]" value={link.url} onFocus={event => event.target.select()} />
          </label>
          <button type="button" onClick={() => void copy(link)} className="workspace-button">
            {copied === link.id ? <Check size={14}/> : <Copy size={14}/>}{copied === link.id ? "Copied" : "Copy link"}
          </button>
          <button type="button" className="workspace-button workspace-danger" onClick={() => setTarget(link)}>
            <Link2Off size={14} /> Revoke
          </button>
        </div>
      ))}
      {error && <p role="alert" className="text-sm">{error}</p>}
      <ConfirmDialog open={!!target} title="Revoke this link?" busy={busy} confirmLabel="Revoke link"
        body={<>This link to <strong className="wrap-anywhere">{file.name}</strong> will stop working. Other links will stay active.</>}
        onConfirm={() => void revoke()} onClose={() => { if (!busy) setTarget(undefined); }} />
    </div>
  );
}

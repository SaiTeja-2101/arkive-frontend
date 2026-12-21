"use client";

import { useState } from "react";
import { getPreviewKind } from "@/lib/preview-formats";

function fileStyle(name: string, mime: string) {
  const kind = getPreviewKind({ name, mime, extractedText: null });
  if (/\.(pptx?|odp)$/i.test(name) || mime.includes("presentation")) return "slides";
  if (kind === "text" && !/\.(txt|rtf|log)$/i.test(name)) return "code";
  return kind;
}

/** The same folded-corner motif as the Arkive mark. Keep the extension in
 *  the surrounding text so file type never depends on color. */
export function FileGlyph({ name, mime = "", thumbUrl, size = 28 }: {
  name: string;
  mime?: string;
  thumbUrl?: string | null;
  size?: number;
}) {
  const [failed, setFailed] = useState<string>();
  const format = fileStyle(name, mime);
  const dimensions = { width: size, height: size };
  if (thumbUrl && thumbUrl !== failed) {
    return (
      // Signed URLs are short-lived. Fall back to the file icon on expiry.
      // eslint-disable-next-line @next/next/no-img-element
      <img alt="" loading="lazy" className="shrink-0 rounded border border-line object-cover"
        style={dimensions} src={thumbUrl} onError={() => setFailed(thumbUrl)} />
    );
  }

  return (
    <span aria-hidden="true" style={dimensions} className="file-glyph grid shrink-0 place-items-center" data-format={format}>
      <svg viewBox="0 0 28 28" width={size} height={size} fill="none">
        <path d="M4 4a2.5 2.5 0 0 1 2.5-2.5H17L24 8.5V24a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 4 24Z" fill="currentColor" />
        <path d="M17 1.5v5a2 2 0 0 0 2 2h5Z" fill="white" opacity=".58" />
        <g stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          {format === "pdf" ? (
            <path d="M9 21c3-3 8-15 4-12s8 13 7 9-16 0-11 3Z" strokeWidth="1.25" />
          ) : format === "sheet" ? (
            <path d="M9 12h10v9H9zm0 3h10M9 18h10m-6-6v9" strokeWidth="1.2" />
          ) : format === "audio" ? (
            <path d="M8 16v2m3-5v7m3-10v12m3-8v5m3-4v2" />
          ) : format === "video" ? (
            <path d="m11 12 7 4-7 4Z" fill="white" />
          ) : format === "image" ? (
            <><circle cx="11" cy="13" r="1.4" fill="white" stroke="none" /><path d="m8 20 3.5-3.5 2.5 2 3-4 3 5.5Z" /></>
          ) : format === "code" || format === "markdown" ? (
            <path d="m11 13-3 3 3 3m6-6 3 3-3 3m-2-8-2 10" />
          ) : format === "slides" ? (
            <path d="M8 12h12v7H8zm6 7v3m-2 0h4" />
          ) : (
            <path d="M9 12h10M9 16h10M9 20h6" />
          )}
        </g>
      </svg>
    </span>
  );
}

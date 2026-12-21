"use client";

import { useEffect, useState } from "react";
import { Clipboard, ScanText } from "lucide-react";
import { apiFetch } from "@/lib/api";

type Evidence = {
  transcript: string | null;
  imageState: "ready" | "empty" | "unsupported" | "processing" | "unavailable" | "missing";
};

const actionClass = "inline-flex min-h-9 items-center gap-2 rounded-lg border border-line-strong px-2.5 text-sm font-medium text-heading hover:bg-card focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-60";

export function ScreenshotTextActions({ fileId }: { fileId: string }) {
  const [evidence, setEvidence] = useState<Evidence | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [showText, setShowText] = useState(false);
  const path = "/api/files/" + encodeURIComponent(fileId) + "/evidence";

  useEffect(() => {
    const controller = new AbortController();
    let timer: number | undefined;
    async function read() {
      try {
        const result = await apiFetch<Evidence>(path, {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]), cache: "no-store",
        });
        if (controller.signal.aborted) return;
        setEvidence(result);
        if (result.imageState === "processing") timer = window.setTimeout(() => void read(), 3_500);
      } catch {
        if (!controller.signal.aborted) setNotice("Couldn’t check screenshot text. Try again.");
      }
    }
    void read();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [path, attempt]);

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setShowText(false);
      setNotice("Screenshot text copied.");
    } catch {
      setShowText(true);
      setNotice("Select the text below to copy it.");
    }
  }

  async function readText() {
    setBusy(true);
    setNotice("");
    try {
      await apiFetch(path, { method: "POST", body: JSON.stringify({ kind: "transcript" }), signal: AbortSignal.timeout(12_000) });
      setAttempt((value) => value + 1);
    } catch {
      setNotice("Couldn’t start reading text. Try again later.");
    } finally {
      setBusy(false);
    }
  }

  if (evidence?.imageState === "unsupported") return null;
  const text = evidence?.transcript;
  return (
    <div className="mt-3 space-y-2">
      {text ? (
        <button type="button" className={actionClass} onClick={() => void copy(text)}>
          <Clipboard size={15} aria-hidden /> Copy screenshot text
        </button>
      ) : evidence?.imageState === "processing" ? (
        <span className="text-sm text-fg" role="status">Reading image text…</span>
      ) : evidence?.imageState === "empty" ? (
        <span className="text-sm text-fg">No readable text found.</span>
      ) : evidence ? (
        <button type="button" className={actionClass} disabled={busy} onClick={() => void readText()}>
          <ScanText size={15} aria-hidden /> {busy ? "Starting…" : "Read text"}
        </button>
      ) : notice && (
        <button type="button" className={actionClass} onClick={() => { setNotice(""); setAttempt((value) => value + 1); }}>Retry</button>
      )}
      {notice && <p className="text-sm text-fg" role="status">{notice}</p>}
      {showText && text && <textarea className="max-h-44 min-h-24 w-full rounded-lg border border-line bg-bg p-2 text-sm text-heading"
        readOnly aria-label="Screenshot transcript" value={text} onFocus={(event) => event.currentTarget.select()} />}
    </div>
  );
}

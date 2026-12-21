"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

type State = "missing" | "processing" | "ready" | "empty" | "unavailable";

export function PdfPagePreparation({ fileId }: { fileId: string }) {
  const [state, setState] = useState<State>();
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const path = "/api/files/" + encodeURIComponent(fileId) + "/evidence";

  useEffect(() => {
    const controller = new AbortController();
    let timer: number | undefined;
    async function read() {
      try {
        const result = await apiFetch<{ pdfState: State }>(path, {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]), cache: "no-store",
        });
        if (controller.signal.aborted) return;
        setState(result.pdfState);
        setError(false);
        if (result.pdfState === "processing") timer = window.setTimeout(() => void read(), 3_000);
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }
    void read();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [path, attempt]);

  async function findPages() {
    setBusy(true);
    setError(false);
    try {
      await apiFetch(path, { method: "POST", body: JSON.stringify({ kind: "pdf-pages" }), signal: AbortSignal.timeout(12_000) });
      setState("processing");
      setAttempt((value) => value + 1);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  if (state === "ready" && !attempt) return null;
  if (state === "empty" && !attempt) return null;
  return (
    <div className="space-y-1 px-4 py-2 text-sm text-fg">
      {state === "missing" || state === "unavailable" ? (
        <button type="button" onClick={() => void findPages()} disabled={busy}
          className="rounded-md border border-line-strong px-3 py-1.5 font-medium text-heading hover:bg-card focus-visible:outline-2 focus-visible:outline-accent">
          {busy ? "Starting…" : "Find pages for Atlas"}
        </button>
      ) : state === "processing" ? <p role="status">Finding PDF pages…</p>
        : state === "ready" ? <p role="status">Pages are ready. Ask again to get page-linked citations.</p>
          : state === "empty" ? <p role="status">No readable PDF pages found.</p> : null}
      {error && (
        <p role="alert">Couldn’t check PDF pages. <button type="button" className="text-accent underline"
          onClick={() => setAttempt((value) => value + 1)}>Retry</button></p>
      )}
    </div>
  );
}

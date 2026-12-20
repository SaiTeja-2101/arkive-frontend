"use client";

import { useEffect, useState } from "react";
import { apiFetch, type BackendFile } from "@/lib/api";
import { IMAGE_TEXT_LABELS } from "./data";

type Kind = "word" | "image";
type Status = NonNullable<BackendFile["imageTextStatus"]> | "legacy" | "requesting" | "indexing" | "error" | "slow";

const WORD_MESSAGES: Record<Status, string> = {
  legacy: "Index this Word document to find it by its contents.",
  requesting: "Starting text indexing…",
  indexing: "Indexing Word text…",
  ready: "Word text is searchable.",
  empty: "Search by filename is available for this document.",
  error: "Couldn’t index this Word document.",
  slow: "Indexing is taking longer than expected.",
  unsupported: "Text indexing isn’t supported for this document.",
  unavailable: "Text indexing is unavailable.",
};

const IMAGE_MESSAGES: Record<Status, string> = {
  ...IMAGE_TEXT_LABELS,
  legacy: "Read the text in this image to find it by its contents.",
  requesting: "Starting image text recognition…",
  indexing: "Reading image text…",
  error: "Couldn’t read text from this image.",
  slow: "Image text recognition is taking longer than expected.",
};

function fileStatus(file: BackendFile, kind: Kind): Status {
  if (file.status === "extracting") return "indexing";
  if (file.status === "failed") return "error";
  if (kind === "image") return file.imageTextStatus ?? "legacy";
  if (file.extractedText === null) return "legacy";
  return file.extractedText.trim() ? "ready" : "empty";
}

export function TextIndexStatus({ file, kind }: { file: BackendFile; kind: Kind }) {
  const [status, setStatus] = useState<Status>(() => fileStatus(file, kind));
  const path = "/api/files/" + encodeURIComponent(file.id);

  useEffect(() => {
    if (status !== "indexing") return;
    const controller = new AbortController();
    const signal = controller.signal;
    const until = Date.now() + 90_000;
    async function poll() {
      while (!signal.aborted && Date.now() < until) {
        try {
          const { file: current } = await apiFetch<{ file: BackendFile }>(path, {
            signal: AbortSignal.any([signal, AbortSignal.timeout(8_000)]), cache: "no-store",
          });
          if (signal.aborted) return;
          if (current.status === "ready" || current.status === "failed") {
            setStatus(fileStatus(current, kind));
            return;
          }
        } catch (error) {
          if (signal.aborted) return;
          if (error instanceof Error && ["not_found", "missing_token", "invalid_token"].includes(error.message)) {
            setStatus("error");
            return;
          }
        }
        if (!signal.aborted) await new Promise((resolve) => setTimeout(resolve, 1800));
      }
      if (!signal.aborted) setStatus("slow");
    }
    void poll();
    return () => controller.abort();
  }, [kind, path, status]);

  async function indexText() {
    setStatus("requesting");
    try {
      const { file: current } = await apiFetch<{ file: BackendFile }>(path + "/retry", {
        method: "POST",
        signal: AbortSignal.timeout(20_000),
      });
      const next = fileStatus(current, kind);
      setStatus(next === "legacy" ? "error" : next);
    } catch {
      setStatus("error");
    }
  }

  const messages = kind === "image" ? IMAGE_MESSAGES : WORD_MESSAGES;
  const canRetry = status === "legacy" || status === "unavailable" || status === "error" || status === "slow";

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-surface px-4 py-2.5 sm:px-5">
      <p className="min-w-0 flex-1 text-xs leading-relaxed text-fg" role="status">{messages[status]}</p>
      {canRetry && (
        <button type="button" onClick={indexText}
          className="shrink-0 rounded-md border border-line-strong px-2.5 py-1.5 text-xs font-semibold text-accent hover:bg-card focus-visible:outline-2 focus-visible:outline-accent">
          {status === "legacy" ? (kind === "image" ? "Read image text" : "Index text") : "Retry indexing"}
        </button>
      )}
    </div>
  );
}

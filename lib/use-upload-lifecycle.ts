"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch, type BackendFile } from "./api";
import { sha256Hex } from "./sha256";
import {
  getUploadFile, parseUploadRecord, pruneUploadFiles, readUploadRecords,
  removeUploadFile, removeUploadRecord, saveUploadFile, uploadPrefix,
  writeUploadRecord, type UploadRecord,
} from "./upload-journal";
import { formatBytes, guessCollection, kindForName, type ProcessingStep, type UploadJob } from "../components/dashboard/data";

const MAX_FILE_BYTES = 50 * 1024 * 1024;
const POLL_INTERVAL = 1500;
const POLL_LIMIT = 5 * 60_000;
type RunMode = "new" | "restore" | "retry";
type UploadUrlResponse =
  | { duplicate: true; file: BackendFile }
  | { duplicate: false; file: BackendFile; signedUrl: string };

function processingStep(mime: string): ProcessingStep {
  if (mime.startsWith("image/")) return "reading";
  return /^(audio|video)\//.test(mime) ? "transcribing" : "extracting";
}

async function commitUpload(fileId: string, signal: AbortSignal): Promise<boolean> {
  try {
    await apiFetch("/api/files/commit", {
      method: "POST",
      body: JSON.stringify({ fileId }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(25_000)]),
    });
    return true;
  } catch (error) {
    if (error instanceof Error && ["upload_missing", "upload_size_mismatch", "not_found"].includes(error.message)) return false;
    throw error;
  }
}

async function waitForProcessing(id: string, signal: AbortSignal) {
  const deadline = Date.now() + POLL_LIMIT;
  while (!signal.aborted && Date.now() < deadline) {
    try {
      const { file } = await apiFetch<{ file: BackendFile }>("/api/files/" + encodeURIComponent(id), {
        signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
        cache: "no-store",
      });
      if (file.status === "ready" || file.status === "failed") return file;
    } catch (error) {
      if (error instanceof Error && ["not_found", "invalid_token", "missing_token"].includes(error.message)) throw error;
    }
    if (!signal.aborted) await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL));
  }
  return null;
}

function transferFile(url: string, file: File, mime: string, signal: AbortSignal, onProgress: (value: number) => void) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const xhr = new XMLHttpRequest();
    const abort = () => xhr.abort();
    signal.addEventListener("abort", abort, { once: true });
    xhr.onloadend = () => signal.removeEventListener("abort", abort);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) onProgress(Math.min(99, Math.floor(event.loaded * 100 / event.total)));
    };
    xhr.onload = () => xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("Upload transfer failed"));
    xhr.onerror = xhr.onabort = xhr.ontimeout = () => reject(new Error("Upload transfer interrupted"));
    xhr.open("PUT", url);
    xhr.timeout = 5 * 60_000;
    xhr.setRequestHeader("Content-Type", mime);
    xhr.send(file);
  });
}

export function useUploadLifecycle(ownerId: string, {
  onComplete, onSettledInCollection,
}: {
  onComplete: (file: BackendFile, trackAutoCollection: boolean) => void;
  onSettledInCollection: (fileId: string, collectionId: string) => Promise<void>;
}) {
  const [uploads, setUploads] = useState<UploadJob[]>([]);
  const records = useRef(new Map<string, UploadRecord>());
  const files = useRef(new Map<string, File>());
  const active = useRef(new Map<string, AbortController>());
  const running = useRef(new Set<string>());
  const callbacks = useRef({ onComplete, onSettledInCollection });

  useEffect(() => {
    callbacks.current = { onComplete, onSettledInCollection };
  }, [onComplete, onSettledInCollection]);

  const publish = useCallback(() => {
    setUploads(Array.from(records.current.values(), ({ job }) => job).sort((a, b) => b.addedAt - a.addedAt));
  }, []);

  const save = useCallback((record: UploadRecord) => {
    records.current.set(record.job.id, record);
    writeUploadRecord(ownerId, record);
    publish();
  }, [ownerId, publish]);

  const forget = useCallback((id: string) => {
    active.current.get(id)?.abort();
    records.current.delete(id);
    files.current.delete(id);
    removeUploadRecord(ownerId, id);
    void removeUploadFile(ownerId, id);
    publish();
  }, [ownerId, publish]);

  const perform = useCallback(async (id: string, mode: RunMode, signal: AbortSignal, replacement?: File) => {
    const initial = records.current.get(id);
    if (!initial || initial.job.stage === "ready" || initial.job.retryable === false) return;
    let record = initial;
    const step = processingStep(record.mime);
    const keep = (patch: Partial<UploadRecord>, job: Partial<UploadJob>) => {
      signal.throwIfAborted();
      record = { ...record, ...patch, job: { ...record.job, ...job } };
      save(record);
    };

    try {
      let committedId = record.committedId;
      if (!committedId && record.reservationId) {
        keep({}, { stage: "processing", step: "verifying", message: undefined });
        if (await commitUpload(record.reservationId, signal)) committedId = record.reservationId;
      }

      if (!committedId) {
        const file = replacement ?? files.current.get(id) ?? await getUploadFile(ownerId, id);
        signal.throwIfAborted();
        if (mode === "restore" || !file) {
          const progress = Math.min(99, record.job.progress);
          keep({}, {
            stage: "paused", step: undefined, needsFile: !file, progress,
            message: "Interrupted at " + progress + "%. " +
              (file ? "Resume to restart the transfer." : "Choose the same file to restart."),
          });
          return;
        }
        const sha256 = await sha256Hex(file);
        signal.throwIfAborted();
        if (file.name !== record.job.name || file.size !== record.job.bytes || (record.sha256 && record.sha256 !== sha256)) {
          keep({}, { stage: "paused", needsFile: true, message: "Choose the same file to continue this upload." });
          return;
        }
        if (replacement) {
          files.current.set(id, replacement);
          void saveUploadFile(ownerId, record.job, replacement);
        }
        keep({ sha256 }, { stage: "uploading", progress: 0, needsFile: false, step: undefined, message: undefined });
        const init = await apiFetch<UploadUrlResponse>("/api/files/upload-url", {
          method: "POST",
          body: JSON.stringify({ name: file.name, mime: record.mime, size: file.size, sha256 }),
          signal: AbortSignal.any([signal, AbortSignal.timeout(25_000)]),
        });
        signal.throwIfAborted();
        if (!init.duplicate) {
          keep({ reservationId: init.file.id }, {});
          await transferFile(init.signedUrl, file, record.mime, signal, (progress) => {
            if (!signal.aborted && progress > record.job.progress) keep({}, { progress });
          });
          keep({}, { stage: "processing", step: "verifying", progress: 100 });
          if (!await commitUpload(init.file.id, signal)) throw new Error("Could not verify stored bytes");
        }
        committedId = init.file.id;
      } else if (mode === "retry" && record.committedId && record.job.step !== "organizing") {
        await apiFetch("/api/files/" + encodeURIComponent(committedId) + "/retry", {
          method: "POST", signal: AbortSignal.any([signal, AbortSignal.timeout(25_000)]),
        });
      }

      keep({ committedId }, { stage: "processing", progress: 100, step, needsFile: false, message: undefined });
      files.current.delete(id);
      void removeUploadFile(ownerId, id);

      const finalFile = await waitForProcessing(committedId, signal);
      signal.throwIfAborted();
      if (!finalFile || finalFile.status === "failed") {
        keep({}, { stage: "error", message: finalFile ? "Processing failed." : "Processing is taking longer than expected." });
        return;
      }

      if (record.collectionId) {
        keep({}, { step: "organizing" });
        await callbacks.current.onSettledInCollection(finalFile.id, record.collectionId);
        signal.throwIfAborted();
      }
      keep({}, {
        stage: "ready",
        step: undefined,
        message: undefined,
        searchIndex: finalFile.searchIndex,
        imageTextStatus: finalFile.imageTextStatus,
      });
      callbacks.current.onComplete(finalFile, record.reservationId === finalFile.id);
    } catch (error) {
      if (signal.aborted) return;
      if (error instanceof Error && error.message === "not_found" && record.committedId) {
        keep({}, { stage: "error", retryable: false, message: "This file is no longer available." });
        return;
      }
      if (error instanceof Error && error.message === "storage_quota_exceeded") {
        keep({}, { stage: "error", message: "This upload would exceed your 5 GB limit. Delete files permanently or try a smaller file." });
        return;
      }
      if (error instanceof Error && error.message === "rate_limited") {
        keep({}, { stage: "error", message: "Too many requests. Wait before retrying." });
        return;
      }
      const message = record.job.step === "organizing" ? "File is ready. Couldn’t add it to the collection."
        : record.committedId ? "Could not check processing."
        : "Upload could not finish.";
      keep({}, { stage: "error", message });
    }
  }, [ownerId, save]);

  const run = useCallback((id: string, mode: RunMode, replacement?: File) => {
    if (active.current.has(id)) return;
    const controller = new AbortController();
    active.current.set(id, controller);
    const execute = async () => {
      if (controller.signal.aborted) return;
      running.current.add(id);
      try {
        await perform(id, mode, controller.signal, replacement);
      } finally {
        running.current.delete(id);
      }
    };
    // A second tab can show the activity while the first owns its transfer.
    const operation = navigator.locks
      ? navigator.locks.request(uploadPrefix(ownerId) + id, { signal: controller.signal }, execute)
      : execute();
    void operation.catch(() => {}).finally(() => {
      if (active.current.get(id) === controller) active.current.delete(id);
    });
  }, [ownerId, perform]);

  useEffect(() => {
    const operations = active.current;
    const saved = records.current;
    const selections = files.current;
    const current = running.current;
    const prefix = uploadPrefix(ownerId);
    let mounted = true;
    queueMicrotask(() => {
      if (!mounted) return;
      for (const record of readUploadRecords(ownerId)) {
        if (!saved.has(record.job.id)) saved.set(record.job.id, record);
      }
      publish();
      void pruneUploadFiles();
      saved.forEach(({ job }) => {
        if (job.stage !== "ready" && job.retryable !== false) run(job.id, "restore");
      });
    });

    function sync(event: StorageEvent) {
      if (!event.key?.startsWith(prefix)) return;
      const id = event.key.slice(prefix.length);
      if (event.newValue === null) {
        operations.get(id)?.abort();
        selections.delete(id);
        saved.delete(id);
      } else {
        const record = parseUploadRecord(event.newValue);
        if (current.has(id) || record?.job.id !== id) return;
        saved.set(id, record);
      }
      publish();
    }

    window.addEventListener("storage", sync);
    return () => {
      mounted = false;
      window.removeEventListener("storage", sync);
      operations.forEach((controller) => controller.abort());
      operations.clear();
      selections.clear();
      current.clear();
      saved.clear();
    };
  }, [ownerId, publish, run]);

  const addFiles = useCallback((selected: File[], collectionId?: string) => {
    for (const file of selected) {
      const id = crypto.randomUUID();
      const valid = file.size > 0 && file.size <= MAX_FILE_BYTES;
      const job: UploadJob = {
        id, name: file.name, bytes: file.size, size: formatBytes(file.size),
        kind: kindForName(file.name), stage: valid ? "uploading" : "error", progress: 0,
        addedAt: Date.now(), retryable: valid, collection: guessCollection(file.name),
        message: valid ? undefined : file.size === 0 ? "This file is empty." : "This file exceeds 50 MB.",
      };
      save({ job, collectionId, mime: file.type || "application/octet-stream" });
      if (!valid) continue;
      files.current.set(id, file);
      void saveUploadFile(ownerId, job, file);
      run(id, "new");
    }
  }, [ownerId, run, save]);

  const clearCompleted = useCallback(() => {
    records.current.forEach(({ job }) => { if (job.stage === "ready") forget(job.id); });
  }, [forget]);

  return {
    uploads, addFiles, cancelUpload: forget, clearCompleted,
    retryUpload: (id: string) => run(id, "retry"),
    replaceUploadFile: (id: string, file: File) => run(id, "retry", file),
  };
}

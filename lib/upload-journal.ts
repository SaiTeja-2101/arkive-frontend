import type { UploadJob } from "../components/dashboard/data";

const PREFIX = "arkive:upload:v1:";
export const UPLOAD_ACTIVITY_TTL = 24 * 60 * 60 * 1000;
const STORE = "files";

export type UploadRecord = {
  job: UploadJob;
  mime: string;
  collectionId?: string;
  sha256?: string;
  reservationId?: string;
  committedId?: string;
};

export function uploadPrefix(ownerId: string) {
  return PREFIX + ownerId + ":";
}

export function parseUploadRecord(raw: string | null): UploadRecord | undefined {
  if (!raw) return;
  try {
    const record = JSON.parse(raw) as UploadRecord;
    const job = record?.job;
    if (typeof record?.mime === "string" && typeof job?.id === "string" &&
      typeof job.name === "string" && Number.isFinite(job.bytes) && Number.isFinite(job.progress) &&
      job.addedAt + UPLOAD_ACTIVITY_TTL > Date.now() &&
      ["uploading", "processing", "paused", "ready", "error"].includes(job.stage)) return record;
  } catch {
    // A damaged or old entry cannot prevent other uploads from being restored.
  }
}

export function readUploadRecords(ownerId: string): UploadRecord[] {
  const prefix = uploadPrefix(ownerId);
  try {
    return Object.keys(localStorage).filter((key) => key.startsWith(prefix)).flatMap((key) => {
      const record = parseUploadRecord(localStorage.getItem(key));
      if (record && key === prefix + record.job.id) return [record];
      localStorage.removeItem(key);
      return [];
    });
  } catch {
    return [];
  }
}

export function writeUploadRecord(ownerId: string, record: UploadRecord) {
  try {
    localStorage.setItem(uploadPrefix(ownerId) + record.job.id, JSON.stringify(record));
  } catch {
    // The current tab can still transfer files when browser storage is blocked.
  }
}

export function removeUploadRecord(ownerId: string, id: string) {
  try {
    localStorage.removeItem(uploadPrefix(ownerId) + id);
  } catch {
    // Browser storage can be unavailable.
  }
}

let database: Promise<IDBDatabase> | undefined;

function openDatabase() {
  database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("arkive-upload-files", 1);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore(STORE, { keyPath: "key" });
      store.createIndex("expiresAt", "expiresAt");
    };
    request.onsuccess = () => {
      request.result.onversionchange = () => {
        request.result.close();
        database = undefined;
      };
      resolve(request.result);
    };
    request.onerror = () => reject(request.error);
  });
  return database;
}

async function accessFile<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T | undefined> {
  try {
    const db = await openDatabase();
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = action(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } catch {
    return undefined;
  }
}

export async function saveUploadFile(ownerId: string, job: UploadJob, file: File) {
  await accessFile("readwrite", (store) => store.put({
    key: uploadPrefix(ownerId) + job.id,
    file,
    expiresAt: job.addedAt + UPLOAD_ACTIVITY_TTL,
  }));
}

export async function getUploadFile(ownerId: string, id: string): Promise<File | undefined> {
  const entry = await accessFile("readonly", (store) => store.get(uploadPrefix(ownerId) + id));
  return entry?.expiresAt > Date.now() && entry.file instanceof File ? entry.file : undefined;
}

export async function removeUploadFile(ownerId: string, id: string) {
  await accessFile("readwrite", (store) => store.delete(uploadPrefix(ownerId) + id));
}

export async function pruneUploadFiles() {
  try {
    const db = await openDatabase();
    const request = db.transaction(STORE, "readwrite").objectStore(STORE)
      .index("expiresAt").openCursor(IDBKeyRange.upperBound(Date.now()));
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) return;
      cursor.delete();
      cursor.continue();
    };
  } catch {
    // The account can still upload without an IndexedDB copy.
  }
}

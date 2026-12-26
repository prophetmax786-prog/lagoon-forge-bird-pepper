import type { Cookie } from "./types";

const DB_NAME = "container-browser";
const DB_VERSION = 1;

type SecretRow = { jar: Cookie[]; web: Record<string, string> };

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("secrets")) db.createObjectStore("secrets");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB failed"));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB transaction failed"));
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB aborted"));
  });
}

export async function loadSecret(id: string): Promise<SecretRow> {
  try {
    const db = await openDb();
    const tx = db.transaction("secrets", "readonly");
    const row = await new Promise<SecretRow | undefined>((resolve, reject) => {
      const req = tx.objectStore("secrets").get(id);
      req.onsuccess = () => resolve(req.result as SecretRow | undefined);
      req.onerror = () => reject(req.error);
    });
    await txDone(tx);
    db.close();
    return { jar: row?.jar ?? [], web: row?.web ?? {} };
  } catch {
    return { jar: [], web: {} };
  }
}

export async function saveSecret(id: string, row: SecretRow): Promise<void> {
  try {
    const db = await openDb();
    const tx = db.transaction("secrets", "readwrite");
    tx.objectStore("secrets").put({ jar: row.jar, web: row.web }, id);
    await txDone(tx);
    db.close();
  } catch {
    /* private mode and locked storage can fail closed */
  }
}

export async function deleteSecret(id: string): Promise<void> {
  try {
    const db = await openDb();
    const tx = db.transaction("secrets", "readwrite");
    tx.objectStore("secrets").delete(id);
    await txDone(tx);
    db.close();
  } catch {
    /* ignore */
  }
}

export async function deleteAllSecrets(): Promise<void> {
  try {
    const db = await openDb();
    const tx = db.transaction("secrets", "readwrite");
    tx.objectStore("secrets").clear();
    await txDone(tx);
    db.close();
  } catch {
    /* ignore */
  }
}

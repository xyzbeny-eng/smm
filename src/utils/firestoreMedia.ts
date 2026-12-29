import { Bytes, doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';

const CHUNK_SIZE = 480 * 1024;
const WRITE_BATCH_SIZE = 3;
const READ_BATCH_SIZE = 4;
const blobUrlCache = new Map<string, string>();
const inflightBlobLoads = new Map<string, Promise<string | null>>();
const failedUntilCache = new Map<string, number>();
const FAILED_RETRY_COOLDOWN_MS = 60_000;

export function parseLocalUploadPath(src: string): { bucket: 'avatars' | 'chat'; filename: string } | null {
  const clean = (src || '').split('?')[0].trim();
  const match = clean.match(/^\/uploads\/(avatars|chat)\/([a-zA-Z0-9._-]+\.(?:png|jpe?g|webp|gif))$/i);
  if (!match) return null;
  return {
    bucket: match[1].toLowerCase() as 'avatars' | 'chat',
    filename: match[2],
  };
}

async function writeChunkWithRetry(writeFn: () => Promise<void>): Promise<void> {
  try {
    await writeFn();
  } catch {
    await new Promise((r) => setTimeout(r, 400));
    await writeFn();
  }
}

export async function saveMediaBytesToFirestore(
  src: string,
  mime: string,
  bytes: Uint8Array
): Promise<boolean> {
  const parsed = parseLocalUploadPath(src);
  if (!parsed || bytes.byteLength === 0 || bytes.byteLength > 5 * 1024 * 1024) return false;

  const docId = `${parsed.bucket}__${parsed.filename}`;
  const chunkCount = Math.ceil(bytes.byteLength / CHUNK_SIZE);

  try {
    for (let i = 0; i < chunkCount; i += WRITE_BATCH_SIZE) {
      const batch: Promise<void>[] = [];
      for (let j = i; j < Math.min(i + WRITE_BATCH_SIZE, chunkCount); j++) {
        const start = j * CHUNK_SIZE;
        const end = Math.min(start + CHUNK_SIZE, bytes.byteLength);
        const slice = bytes.slice(start, end);
        batch.push(
          writeChunkWithRetry(() =>
            setDoc(doc(db, 'uploadedMedia', docId, 'chunks', String(j)), {
              index: j,
              data: Bytes.fromUint8Array(slice),
            })
          )
        );
      }
      await Promise.all(batch);
    }

    await writeChunkWithRetry(() =>
      setDoc(doc(db, 'uploadedMedia', docId), {
        id: docId,
        bucket: parsed.bucket,
        filename: parsed.filename,
        mime: mime || 'image/png',
        size: bytes.byteLength,
        chunkCount,
        createdAt: new Date().toISOString(),
      })
    );
    failedUntilCache.delete(docId);
    return true;
  } catch {
    return false;
  }
}

export async function loadMediaBlobUrlFromFirestore(src: string): Promise<string | null> {
  const parsed = parseLocalUploadPath(src);
  if (!parsed) return null;

  const docId = `${parsed.bucket}__${parsed.filename}`;
  const cached = blobUrlCache.get(docId);
  if (cached) return cached;

  const failedUntil = failedUntilCache.get(docId) || 0;
  if (Date.now() < failedUntil) return null;

  const inflight = inflightBlobLoads.get(docId);
  if (inflight) return inflight;

  const promise = (async () => {
    try {
      const metaSnap = await getDoc(doc(db, 'uploadedMedia', docId));
      if (!metaSnap.exists()) {
        failedUntilCache.set(docId, Date.now() + FAILED_RETRY_COOLDOWN_MS);
        return null;
      }
      const meta = metaSnap.data() as { mime?: string; chunkCount?: number; size?: number };
      const chunkCount = Number(meta.chunkCount || 0);
      if (!chunkCount || chunkCount > 32) {
        failedUntilCache.set(docId, Date.now() + FAILED_RETRY_COOLDOWN_MS);
        return null;
      }

      const parts: Uint8Array[] = [];
      let totalSize = 0;
      for (let i = 0; i < chunkCount; i += READ_BATCH_SIZE) {
        const chunkSnaps = await Promise.all(
          Array.from({ length: Math.min(READ_BATCH_SIZE, chunkCount - i) }, (_, offset) =>
            getDoc(doc(db, 'uploadedMedia', docId, 'chunks', String(i + offset)))
          )
        );
        for (const snap of chunkSnaps) {
          if (!snap.exists()) {
            failedUntilCache.set(docId, Date.now() + FAILED_RETRY_COOLDOWN_MS);
            return null;
          }
          const raw = snap.data()?.data;
          if (!raw || typeof raw.toUint8Array !== 'function') {
            failedUntilCache.set(docId, Date.now() + FAILED_RETRY_COOLDOWN_MS);
            return null;
          }
          const bytes = raw.toUint8Array() as Uint8Array;
          parts.push(bytes);
          totalSize += bytes.byteLength;
        }
      }

      if (meta.size && totalSize !== meta.size) {
        failedUntilCache.set(docId, Date.now() + FAILED_RETRY_COOLDOWN_MS);
        return null;
      }

      const blob = new Blob(parts as BlobPart[], { type: meta.mime || 'image/png' });
      const objectUrl = URL.createObjectURL(blob);
      failedUntilCache.delete(docId);
      blobUrlCache.set(docId, objectUrl);
      return objectUrl;
    } catch {
      failedUntilCache.set(docId, Date.now() + FAILED_RETRY_COOLDOWN_MS);
      return null;
    } finally {
      inflightBlobLoads.delete(docId);
    }
  })();

  inflightBlobLoads.set(docId, promise);
  return promise;
}

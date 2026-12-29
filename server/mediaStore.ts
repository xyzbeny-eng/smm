import { Bytes, doc, getDoc, setDoc } from 'firebase/firestore';
import { getFirestoreDb } from './store.js';

const CHUNK_SIZE = 480 * 1024; // 480 KB raw bytes per chunk (safely under 1 MiB Firestore doc limit)
const WRITE_BATCH_SIZE = 3;
const READ_BATCH_SIZE = 4;
const inflightLoads = new Map<string, Promise<{ buffer: Buffer; mime: string } | null>>();

function makeDocId(bucket: 'avatars' | 'chat', filename: string): string {
  return `${bucket}__${filename}`;
}

async function writeDocWithRetry(writeFn: () => Promise<void>): Promise<void> {
  try {
    await writeFn();
  } catch {
    await new Promise((r) => setTimeout(r, 400));
    await writeFn();
  }
}

export async function saveMediaToFirestore(
  bucket: 'avatars' | 'chat',
  filename: string,
  mime: string,
  buffer: Buffer
): Promise<boolean> {
  const db = getFirestoreDb();
  if (!db) return false;

  const docId = makeDocId(bucket, filename);
  const chunkCount = Math.ceil(buffer.length / CHUNK_SIZE);

  try {
    // Write chunks in small batches first so the metadata document acts as an atomic commit marker
    for (let i = 0; i < chunkCount; i += WRITE_BATCH_SIZE) {
      const batch: Promise<void>[] = [];
      for (let j = i; j < Math.min(i + WRITE_BATCH_SIZE, chunkCount); j++) {
        const start = j * CHUNK_SIZE;
        const end = Math.min(start + CHUNK_SIZE, buffer.length);
        const slice = new Uint8Array(buffer.subarray(start, end));
        batch.push(
          writeDocWithRetry(() =>
            setDoc(doc(db, 'uploadedMedia', docId, 'chunks', String(j)), {
              index: j,
              data: Bytes.fromUint8Array(slice),
            })
          )
        );
      }
      await Promise.all(batch);
    }

    await writeDocWithRetry(() =>
      setDoc(doc(db, 'uploadedMedia', docId), {
        id: docId,
        bucket,
        filename,
        mime,
        size: buffer.length,
        chunkCount,
        createdAt: new Date().toISOString(),
      })
    );
    return true;
  } catch (err) {
    console.error(`Failed to persist uploaded media ${docId} to Firestore:`, err);
    return false;
  }
}

export async function loadMediaFromFirestore(
  bucket: 'avatars' | 'chat',
  filename: string
): Promise<{ buffer: Buffer; mime: string } | null> {
  const docId = makeDocId(bucket, filename);
  const existing = inflightLoads.get(docId);
  if (existing) return existing;

  const promise = (async () => {
    const db = getFirestoreDb();
    if (!db) return null;

    try {
      const metaSnap = await getDoc(doc(db, 'uploadedMedia', docId));
      if (!metaSnap.exists()) return null;
      const meta = metaSnap.data() as { mime?: string; chunkCount?: number; size?: number };
      const chunkCount = Number(meta.chunkCount || 0);
      if (!chunkCount || chunkCount > 32) return null;

      const parts: Buffer[] = [];
      for (let i = 0; i < chunkCount; i += READ_BATCH_SIZE) {
        const chunkSnaps = await Promise.all(
          Array.from({ length: Math.min(READ_BATCH_SIZE, chunkCount - i) }, (_, offset) =>
            getDoc(doc(db, 'uploadedMedia', docId, 'chunks', String(i + offset)))
          )
        );
        for (const snap of chunkSnaps) {
          if (!snap.exists()) return null;
          const dataField = snap.data()?.data;
          if (!dataField || typeof dataField.toUint8Array !== 'function') return null;
          parts.push(Buffer.from(dataField.toUint8Array()));
        }
      }

      const combined = Buffer.concat(parts);
      if (meta.size && combined.length !== meta.size) {
        return null;
      }
      return {
        buffer: combined,
        mime: meta.mime || 'application/octet-stream',
      };
    } catch (err) {
      console.error(`Failed to load uploaded media ${docId} from Firestore:`, err);
      return null;
    } finally {
      inflightLoads.delete(docId);
    }
  })();

  inflightLoads.set(docId, promise);
  return promise;
}

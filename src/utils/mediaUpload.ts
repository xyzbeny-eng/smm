import { parseApiResponse } from './apiHelper';

const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif']);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });
}

export function isValidMediaInputUrl(raw: string): boolean {
  const val = raw.trim();
  if (!val) return false;
  if (val.startsWith('/uploads/')) {
    return /^\/uploads\/(avatars|chat)\/[a-zA-Z0-9._-]+\.(png|jpe?g|webp|gif)$/i.test(val);
  }
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export async function uploadImageFile(
  file: File,
  scope: 'avatar' | 'chat',
  token: string | null
): Promise<{ success: boolean; url?: string; error?: string }> {
  if (!token) {
    return { success: false, error: 'Please sign in first to upload images or GIFs.' };
  }
  if (!ALLOWED_TYPES.has(file.type.toLowerCase())) {
    return { success: false, error: 'Only PNG, JPG, WEBP, and GIF files are allowed.' };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { success: false, error: 'Image must be smaller than 5 MB.' };
  }

  try {
    const dataUrl = await readFileAsDataUrl(file);
    const res = await fetch('/api/uploads/image', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ dataUrl, scope }),
    });
    const { ok, data, error } = await parseApiResponse<{
      success?: boolean;
      url?: string;
      mime?: string;
      synced?: boolean;
      error?: string;
    }>(res);
    if (!ok || !data?.url) {
      return { success: false, error: data?.error || error || 'Upload failed.' };
    }
    if (data.synced !== true) {
      const { saveMediaBytesToFirestore } = await import('./firestoreMedia');
      const bytes = new Uint8Array(await file.arrayBuffer());
      const clientSynced = await saveMediaBytesToFirestore(
        data.url,
        data.mime || file.type || 'image/png',
        bytes
      );
      if (!clientSynced) {
        return { success: false, error: 'Image failed to sync for other users. Please try again.' };
      }
    }
    return { success: true, url: data.url };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Upload failed.' };
  }
}

import 'server-only';
import sharp from 'sharp';

/**
 * Any remote picture (WebP, AVIF, HEIC...) as a PNG/JPEG the preview renderer (Satori) can draw,
 * resized to cover the box. Null when it cannot be loaded, so the preview still renders without it.
 */
export async function fetchImage(url: string, w: number, h: number, jpeg = false, revalidate = 3600): Promise<Buffer | null> {
  try {
    const res = await fetch(url, { next: { revalidate }, signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const img = sharp(Buffer.from(await res.arrayBuffer())).rotate().resize(w, h, { fit: 'cover' });
    return await (jpeg ? img.jpeg({ quality: 85 }) : img.png()).toBuffer();
  } catch {
    return null;
  }
}

export const dataUrl = (buf: Buffer, type = 'image/png') => `data:${type};base64,${buf.toString('base64')}`;

/**
 * Team logo intake: an image the coach uploads, drops, pastes, or points to with a link.
 *
 * Every route ends the same way: the bytes are checked (real image, 2 MB or less), drawn onto a canvas at
 * 512 px or less, and that copy is stored through the signed-in media upload. The original link is never
 * kept or shown, so the app does not hotlink anyone's artwork. Demo mode keeps the small copy on this device.
 */
import { uploadToCloudinary } from '@/lib/cloudinaryUpload';
import { isDemoMode } from '@/lib/demoTeam';

export const LOGO_MAX_BYTES = 2 * 1024 * 1024;
export const LOGO_MAX_EDGE = 512;
export const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] as const;
export const LOGO_RIGHTS_NOTICE = 'Only add a logo your team has the right to use. Professional and college logos are trademarks and need a licence.';

export type LogoCheck = { ok: true; type: string } | { ok: false; reason: string };

/** Reads the file signature, so a renamed file cannot pass as an image. */
export function sniffImageType(head: Uint8Array): string | null {
  const b = head;
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length >= 6 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return 'image/gif';
  if (b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46
    && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'image/webp';
  return null;
}

/** Checks declared type, size, and (when the first bytes are given) the real file signature. */
export function validateLogoFile(file: { type: string; size: number }, head?: Uint8Array): LogoCheck {
  if (file.size <= 0) return { ok: false, reason: 'That file is empty.' };
  if (file.size > LOGO_MAX_BYTES) return { ok: false, reason: 'That image is larger than 2 MB. Pick a smaller one.' };
  const declared = (file.type || '').toLowerCase().split(';')[0].trim();
  if (declared && !(LOGO_TYPES as readonly string[]).includes(declared)) {
    return { ok: false, reason: 'Use a PNG, JPG, WebP or GIF image.' };
  }
  if (head) {
    const real = sniffImageType(head);
    if (!real) return { ok: false, reason: 'That file is not a PNG, JPG, WebP or GIF image.' };
    return { ok: true, type: real };
  }
  if (!declared) return { ok: false, reason: 'Use a PNG, JPG, WebP or GIF image.' };
  return { ok: true, type: declared };
}

export type LinkCheck = { ok: true; url: string } | { ok: false; reason: string };

/** Only secure web addresses, with no sign-in details in them. */
export function validateLogoLink(input: string): LinkCheck {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return { ok: false, reason: 'Paste the full address of an image, starting with https://' };
  }
  if (url.protocol !== 'https:') return { ok: false, reason: 'The link must start with https://' };
  if (url.username || url.password) return { ok: false, reason: 'That link contains sign-in details. Use a plain image link.' };
  if (!url.hostname.includes('.')) return { ok: false, reason: 'That does not look like a web address.' };
  return { ok: true, url: url.toString() };
}

/** Largest size that fits inside max x max without enlarging. */
export function fitWithin(width: number, height: number, max: number = LOGO_MAX_EDGE): { width: number; height: number } {
  if (width <= 0 || height <= 0) return { width: 0, height: 0 };
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export interface PreparedLogo {
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('That image could not be opened.'));
    img.src = src;
  });
}

/** Validates the image and returns a PNG copy no larger than 512 px on its long edge. */
export async function prepareLogo(file: Blob): Promise<PreparedLogo> {
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const check = validateLogoFile({ type: file.type, size: file.size }, head);
  if (check.ok === false) throw new Error(check.reason);
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    const size = fitWithin(img.naturalWidth, img.naturalHeight);
    if (size.width === 0) throw new Error('That image could not be opened.');
    const canvas = document.createElement('canvas');
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('This browser cannot resize images.');
    ctx.drawImage(img, 0, 0, size.width, size.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('The image could not be resized.');
    return { blob, dataUrl: canvas.toDataURL('image/png'), ...size };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Downloads an image from a link so a copy can be stored. Many sites do not allow this from a browser;
 * the error then tells the coach to save the image and upload it instead.
 */
export async function fetchLogoFromLink(input: string, fetcher: typeof fetch = fetch): Promise<Blob> {
  const link = validateLogoLink(input);
  if (link.ok === false) throw new Error(link.reason);
  let response: Response;
  try {
    response = await fetcher(link.url, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'follow' });
  } catch {
    throw new Error('That site does not let the app copy the image. Save the image to your device and upload it instead.');
  }
  if (!response.ok) throw new Error('The image could not be downloaded from that link.');
  const type = (response.headers.get('content-type') || '').toLowerCase();
  if (!type.startsWith('image/')) throw new Error('That link is not an image.');
  const declared = Number(response.headers.get('content-length') || 0);
  if (declared > LOGO_MAX_BYTES) throw new Error('That image is larger than 2 MB. Pick a smaller one.');
  const blob = await response.blob();
  if (blob.size > LOGO_MAX_BYTES) throw new Error('That image is larger than 2 MB. Pick a smaller one.');
  return blob;
}

/** Stores the prepared copy and returns the address to save on the team. Demo mode stays on this device. */
export async function storeLogo(prepared: PreparedLogo, teamId: string): Promise<string> {
  if (isDemoMode()) return prepared.dataUrl;
  const result = await uploadToCloudinary(prepared.blob, `team-logo-${teamId}.png`);
  return result.url;
}

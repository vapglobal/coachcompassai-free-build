import { isVideoUpload } from './mediaPlayback';

/** Browser imports use the same authenticated upload path as files selected from this device. */
export async function downloadMediaForImport(raw: string): Promise<File> {
  let url: URL;
  try { url = new URL(raw); } catch { throw new Error('Enter a direct HTTPS link to a media file.'); }
  if (url.protocol !== 'https:' || url.username || url.password) {
    throw new Error('Enter a direct HTTPS link without credentials.');
  }
  let response: Response;
  try {
    response = await fetch(url, {
      credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', signal: AbortSignal.timeout(45_000),
    });
  } catch {
    throw new Error('This site does not allow direct import. Save the media to your device and upload the file instead.');
  }
  if (!response.ok || !response.body) throw new Error('The media link could not be opened.');
  const maxBytes = 100 * 1024 * 1024;
  const type = response.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() || 'application/octet-stream';
  const tail = url.pathname.split('/').pop() || 'Imported media';
  let name = tail;
  try { name = decodeURIComponent(tail); } catch { /* Keep the supplied name if the URL has malformed escapes. */ }
  const valid = /^(image|video|audio)\//.test(type) || (type === 'application/octet-stream' && isVideoUpload(type, name));
  if (!valid || Number(response.headers.get('Content-Length')) > maxBytes) {
    await response.body.cancel().catch(() => {});
    throw new Error('Use a direct photo, video, or audio file up to 100 MB.');
  }
  const reader = response.body.getReader();
  const parts: ArrayBuffer[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) throw new Error('Media imports are limited to 100 MB.');
      parts.push(value.slice().buffer);
    }
  } finally {
    void reader.cancel().catch(() => {});
  }
  if (!bytes) throw new Error('The media file is empty.');
  return new File(parts, name, { type });
}

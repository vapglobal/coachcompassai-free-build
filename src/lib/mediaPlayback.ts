const CLOUDINARY_VIDEO = /^https:\/\/res\.cloudinary\.com\/dnsuacmfp\/video\/upload\/(v\d+\/[^?#]+)\.([a-z0-9]+)$/i;
const VIDEO_EXTENSIONS = /\.(?:mp4|mov|m4v|webm|mkv|avi|mpg|mpeg|3gp|3g2|wmv|mts|m2ts|ts)$/i;

export const VIDEO_UPLOAD_PRESETS = {
  optimized: { label: 'Optimized · original resolution', quality: 'good', maxEdge: null },
  detail: { label: 'Maximum detail · original resolution', quality: 'best', maxEdge: null },
  compact: { label: 'Smaller · up to 1920 px', quality: 'good', maxEdge: 1920 },
  lightweight: { label: 'Smallest · up to 1280 px', quality: 'eco', maxEdge: 1280 },
} as const;

export type VideoUploadPreset = keyof typeof VIDEO_UPLOAD_PRESETS;
export const DEFAULT_VIDEO_UPLOAD_PRESET: VideoUploadPreset = 'optimized';

export function cloudinaryVideoEmergencyEnabled(): boolean {
  return import.meta.env.VITE_COACH_VIDEO_CLOUDINARY_EMERGENCY === 'true';
}

export function isVideoUpload(mimeType: string, name: string) {
  return mimeType.startsWith('video/') || (!mimeType.startsWith('audio/') && VIDEO_EXTENSIONS.test(name));
}

export function mp4FileName(name: string) {
  return name.replace(/\.[a-z0-9]+$/i, '') + '.mp4';
}

export function cloudinaryMp4Url(source: string, preset: VideoUploadPreset = DEFAULT_VIDEO_UPLOAD_PRESET): string | null {
  const match = CLOUDINARY_VIDEO.exec(source);
  if (!match) return null;
  const { quality, maxEdge } = VIDEO_UPLOAD_PRESETS[preset];
  const resize = maxEdge ? `c_limit,h_${maxEdge},w_${maxEdge}/` : '';
  return `https://res.cloudinary.com/dnsuacmfp/video/upload/${resize}ac_aac,f_mp4,q_auto:${quality},vc_h264/${match[1]}.mp4`;
}

/** Legacy Cloudinary files get the same compatible rendition without replacing the original. */
export function playableVideoUrl(source: string): string {
  if (!cloudinaryVideoEmergencyEnabled() || /\.mp4(?:[?#]|$)/i.test(source)) return source;
  return cloudinaryMp4Url(source) || source;
}

export interface VerifiedMp4 {
  url: string;
  mimeType: 'video/mp4';
  bytes: number;
  width: number | null;
  height: number | null;
}

async function pause(ms: number, signal?: AbortSignal) {
  signal?.throwIfAborted();
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => { signal?.removeEventListener('abort', cancel); resolve(); }, ms);
    const cancel = () => { clearTimeout(timer); reject(signal?.reason); };
    signal?.addEventListener('abort', cancel, { once: true });
  });
}

export async function prepareUploadedMp4(
  source: string,
  preset: VideoUploadPreset,
  signal?: AbortSignal,
): Promise<VerifiedMp4> {
  const url = cloudinaryMp4Url(source, preset);
  if (!url) throw new Error('The upload service did not return a supported video asset.');
  for (const delay of [0, 1000, 2000, 4000, 8000, 12000, 15000]) {
    if (delay) await pause(delay, signal);
    signal?.throwIfAborted();
    const request = new AbortController();
    const cancel = () => request.abort(signal?.reason);
    signal?.addEventListener('abort', cancel, { once: true });
    const timer = setTimeout(() => request.abort(), 10_000);
    let response: Response;
    try {
      response = await fetch(url, {
        method: 'HEAD',
        cache: 'no-store',
        redirect: 'error',
        credentials: 'omit',
        signal: request.signal,
      });
    } catch (error) {
      signal?.throwIfAborted();
      if (request.signal.aborted || error instanceof TypeError) continue;
      throw error;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
    }
    if ([423, 429, 500, 502, 503, 504].includes(response.status)) continue;
    const mime = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
    if (!response.ok || mime !== 'video/mp4') {
      throw new Error('Could not verify an MP4 for this video. The original was not added to the Media Hub.');
    }
    const timing = response.headers.get('server-timing') || '';
    const dimensions = /content-info;desc="width=(\d+),height=(\d+)/.exec(timing);
    return {
      url,
      mimeType: 'video/mp4',
      bytes: Number(response.headers.get('content-length')) || 0,
      width: dimensions ? Number(dimensions[1]) : null,
      height: dimensions ? Number(dimensions[2]) : null,
    };
  }
  throw new Error('MP4 conversion did not finish in time. The video was not added to the Media Hub. Try again.');
}

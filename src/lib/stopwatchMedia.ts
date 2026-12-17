// Camera side of the stopwatch: what this device can do, the picture drawn into a recorded clip, and
// the upload of a finished clip through the signed-in media function.
import { supabase } from '@/integrations/supabase/client';
import { uploadToCloudinary } from '@/lib/cloudinaryUpload';
import { mp4FileName } from '@/lib/mediaPlayback';
import { isDemoMode } from '@/lib/demoTeam';
import type { ClipRow } from '@/lib/stopwatch';

/**
 * The camera side of the stopwatch is built and tested but switched OFF. A clip's delivery address
 * currently opens without sign-in for anyone who has it; filming stays off until delivery is signed and
 * expiring (see "Signed delivery for player media" in the implementation doc). While this is false the
 * Camera control, the first-use camera note and every clip upload path are absent, in the stopwatch and
 * in "Time it". Timing, lanes and saving results are unaffected.
 */
export const STOPWATCH_CAMERA_ENABLED = false;
let cameraOverride: boolean | null = null;
export const stopwatchCameraEnabled = (): boolean => cameraOverride ?? STOPWATCH_CAMERA_ENABLED;
/** Tests only: turn the camera on to exercise it, or pass null to go back to the shipped setting. */
export function setStopwatchCameraForTests(value: boolean | null): void { cameraOverride = value; }

export interface CameraSupport {
  /** A live camera picture can be shown behind the clock. */
  preview: boolean;
  /** The device can record video at all. */
  record: boolean;
  /** The running clock can be drawn into the recorded video. */
  burnIn: boolean;
}

interface WindowLike {
  navigator?: { mediaDevices?: { getUserMedia?: unknown } };
  MediaRecorder?: unknown;
  HTMLCanvasElement?: { prototype: { captureStream?: unknown } };
}

/** Feature detection only: nothing here asks for the camera. */
export function cameraSupport(win: WindowLike = window as unknown as WindowLike): CameraSupport {
  const preview = typeof win.navigator?.mediaDevices?.getUserMedia === 'function';
  const record = preview && typeof win.MediaRecorder === 'function';
  const burnIn = record && typeof win.HTMLCanvasElement?.prototype.captureStream === 'function';
  return { preview, record, burnIn };
}

const MIME_CHOICES = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];

/** First container this device can record. Empty string means "let the recorder choose". */
export function pickRecorderMime(isSupported: (mime: string) => boolean): string {
  return MIME_CHOICES.find((m) => { try { return isSupported(m); } catch { return false; } }) ?? '';
}

export interface ClipOverlay { clock: string; who: string; test: string; date: string }

type Ctx2d = Pick<CanvasRenderingContext2D, 'drawImage' | 'fillRect' | 'fillText' | 'measureText'> & {
  fillStyle: string | CanvasGradient | CanvasPattern; font: string; textBaseline: CanvasTextBaseline; textAlign: CanvasTextAlign;
};

/** One frame of a recorded clip: the camera picture, then the clock, who is running, the test and the date. */
export function drawClipFrame(ctx: Ctx2d, video: CanvasImageSource | null, w: number, h: number, o: ClipOverlay): void {
  if (video) { try { ctx.drawImage(video, 0, 0, w, h); } catch { /* frame not ready yet */ } } else { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h); }
  const unit = Math.max(14, Math.round(Math.min(w, h) / 18));
  const pad = Math.round(unit * 0.6);
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  // clock, top left, on a dark plate so it reads on grass, sky or gym floor
  ctx.font = `700 ${unit * 2}px ui-monospace, Menlo, Consolas, monospace`;
  const clockW = ctx.measureText(o.clock).width;
  ctx.fillStyle = 'rgba(0,0,0,0.62)';
  ctx.fillRect(pad, pad, clockW + pad * 2, unit * 2 + pad);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(o.clock, pad * 2, pad + pad / 2);
  // who, test and date along the bottom
  ctx.font = `600 ${unit}px system-ui, -apple-system, sans-serif`;
  const line = [o.who, o.test, o.date].filter(Boolean).join('  ·  ');
  const lineW = Math.min(w - pad * 2, ctx.measureText(line).width + pad * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.62)';
  ctx.fillRect(pad, h - pad - unit - pad, lineW, unit + pad);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(line, pad * 2, h - pad - unit - pad / 2);
}

export const overlayDate = (iso: string): string => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
};

/**
 * Sends one clip through the signed-in media function (with progress), then saves its media row, tagged
 * to the player or players in it. Demo mode never uploads and never writes: it throws before any request.
 */
export async function uploadClip(blob: Blob, row: ClipRow, uploadedBy: string, onProgress: (pct: number) => void, signal?: AbortSignal): Promise<{ id: string | null; url: string }> {
  if (!stopwatchCameraEnabled()) throw new Error('Filming is switched off, so no clip was uploaded.');
  if (isDemoMode()) throw new Error('Demo mode never uploads clips.');
  // A media row with no team is readable by every signed-in account, so a clip without a team never leaves the phone.
  if (!row.team_id) throw new Error('This clip has no team, so it was not uploaded. Pick a team and try again.');
  if (row.visibility !== 'team') throw new Error('Clips of players are team-only.');
  const uploaded = await uploadToCloudinary(blob, row.file_name, onProgress, signal);
  const { data, error } = await supabase
    .from('media_items')
    .insert({
      ...row,
      uploaded_by: uploadedBy,
      file_url: uploaded.url,
      ...(uploaded.mimeType ? {file_name: mp4FileName(row.file_name), mime_type: uploaded.mimeType} : {}),
      file_size_bytes: uploaded.bytes || row.file_size_bytes,
      width: uploaded.width ?? row.width,
      height: uploaded.height ?? row.height,
      duration_seconds: uploaded.duration ?? row.duration_seconds,
    })
    .select('id')
    .single();
  if (error) throw error;
  onProgress(100);
  return { id: (data as { id?: string } | null)?.id ?? null, url: uploaded.url };
}

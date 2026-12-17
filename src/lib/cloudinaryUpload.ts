import { supabase } from '@/integrations/supabase/client';
import { DEFAULT_VIDEO_UPLOAD_PRESET, cloudinaryVideoEmergencyEnabled, isVideoUpload, prepareUploadedMp4, type VideoUploadPreset } from './mediaPlayback';

export interface CloudinaryUploadResult {
  url: string;
  publicId: string;
  resourceType: string;
  bytes: number;
  width: number | null;
  height: number | null;
  duration: number | null;
  mimeType?: 'video/mp4';
}

async function uploadOriginal(file: File | Blob, fileName: string, onProgress?: (percentage: number) => void, signal?: AbortSignal): Promise<CloudinaryUploadResult> {
  const formData = new FormData();
  formData.append('file', file, fileName);
  if (onProgress) {
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !session?.access_token) throw new Error('Sign in again before uploading a photo.');
    return new Promise<CloudinaryUploadResult>((resolve, reject) => {
      const request = new XMLHttpRequest();
      const abort = () => request.abort();
      if (signal?.aborted) { reject(new Error('Upload interrupted. Try again.')); return; }
      signal?.addEventListener('abort', abort, { once: true });
      const cleanup = () => signal?.removeEventListener('abort', abort);
      request.open('POST', `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/upload-media`);
      request.setRequestHeader('Authorization', `Bearer ${session.access_token}`);
      request.setRequestHeader('apikey', import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);
      request.upload.onprogress = (event) => {
        if (event.lengthComputable) onProgress(Math.min(95, Math.round(event.loaded / event.total * 95)));
      };
      request.onerror = () => { cleanup(); reject(new Error('Connection interrupted. Try again.')); };
      request.onabort = () => { cleanup(); reject(new Error('Upload interrupted. Try again.')); };
      request.onload = () => {
        cleanup();
        let result: { url?: string; error?: string };
        try { result = JSON.parse(request.responseText); } catch { reject(new Error('The photo service returned an invalid response.')); return; }
        if (request.status < 200 || request.status >= 300 || !result.url) {
          reject(new Error(result.error || 'The photo could not be uploaded. Try again.'));
          return;
        }
        resolve(result as CloudinaryUploadResult);
      };
      request.send(formData);
    });
  }
  const { data, error } = await supabase.functions.invoke('upload-media', { body: formData });
  if (error) throw error;
  if (!data?.url) throw new Error('Media upload did not return a delivery URL');
  return data as CloudinaryUploadResult;
}
export async function uploadToCloudinary(
  file: File | Blob, fileName: string, onProgress?: (percentage: number) => void, signal?: AbortSignal,
  videoPreset: VideoUploadPreset = DEFAULT_VIDEO_UPLOAD_PRESET,
): Promise<CloudinaryUploadResult> {
  const video = isVideoUpload(file.type, fileName);
  if (video && !cloudinaryVideoEmergencyEnabled()) {
    throw new Error('Video uploads are paused while CoachCompass switches to EngineWare processing. No file was uploaded.');
  }
  const uploaded = await uploadOriginal(file, fileName, onProgress, signal);
  if (!isVideoUpload(file.type, fileName) &&
      !(uploaded.resourceType === 'video' && uploaded.width && uploaded.height)) return uploaded;
  if (!cloudinaryVideoEmergencyEnabled()) {
    throw new Error('Cloud video conversion is off. This asset was not added to the Media Hub.');
  }
  onProgress?.(96);
  const mp4 = await prepareUploadedMp4(uploaded.url, videoPreset, signal);
  onProgress?.(99);
  const keepsResolution = videoPreset === 'optimized' || videoPreset === 'detail';
  return {
    ...uploaded, ...mp4,
    width: mp4.width ?? (keepsResolution ? uploaded.width : null),
    height: mp4.height ?? (keepsResolution ? uploaded.height : null),
  };
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { cameraSupport, drawClipFrame, pickRecorderMime, type ClipOverlay } from '@/lib/stopwatchMedia';

export type CameraStatus = 'off' | 'starting' | 'live' | 'denied' | 'unsupported';

export interface RecordedClip {
  blob: Blob;
  mime: string;
  durationMs: number;
  startedIso: string;
  width: number | null;
  height: number | null;
  burnedIn: boolean;
  audio: boolean;
}

type DoneRecorder = MediaRecorder & { __done?: (clip: RecordedClip | null) => void };

/**
 * Rear camera preview plus recording. When the device can record a canvas, every frame is the camera
 * picture with the clock, runner, test and date drawn on top, so the time is part of the video. When it
 * cannot, the plain camera clip is recorded and the timing travels as metadata instead.
 */
export function useStopwatchCamera(getOverlay: () => ClipOverlay) {
  const support = useRef(cameraSupport()).current;
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<DoneRecorder | null>(null);
  const rafRef = useRef<number | null>(null);
  const overlayRef = useRef(getOverlay);
  overlayRef.current = getOverlay;
  const [status, setStatus] = useState<CameraStatus>('off');
  const [recording, setRecording] = useState(false);
  const [muted, setMutedState] = useState(false);
  const [hasAudio, setHasAudio] = useState(false);
  const mutedRef = useRef(false);

  const applyMute = (stream: MediaStream | null, isMuted: boolean) => stream?.getAudioTracks().forEach((t) => { t.enabled = !isMuted; });

  const setMuted = useCallback((next: boolean) => {
    mutedRef.current = next;
    setMutedState(next);
    applyMute(streamRef.current, next);
  }, []);

  const attach = useCallback((el: HTMLVideoElement | null) => {
    videoRef.current = el;
    if (el && streamRef.current && el.srcObject !== streamRef.current) {
      el.srcObject = streamRef.current;
      try { void el.play()?.catch(() => {}); } catch { /* autoplay refused: the picture starts on the next tap */ }
    }
  }, []);

  const enable = useCallback(async (): Promise<boolean> => {
    if (!support.preview) { setStatus('unsupported'); return false; }
    if (streamRef.current) return true;
    setStatus('starting');
    const video = { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } };
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video, audio: true });
    } catch {
      // Microphone refused or missing: the picture alone is still useful.
      try { stream = await navigator.mediaDevices.getUserMedia({ video, audio: false }); }
      catch { setStatus('denied'); return false; }
    }
    streamRef.current = stream;
    setHasAudio(stream.getAudioTracks().length > 0);
    applyMute(stream, mutedRef.current);
    attach(videoRef.current);
    setStatus('live');
    return true;
  }, [support.preview, attach]);

  const stopDrawing = () => { if (rafRef.current !== null) cancelAnimationFrame(rafRef.current); rafRef.current = null; };

  const stopRecording = useCallback((): Promise<RecordedClip | null> => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === 'inactive') return Promise.resolve(null);
    return new Promise((resolve) => {
      recorder.__done = resolve;
      try { recorder.stop(); } catch { resolve(null); }
    });
  }, []);

  const startRecording = useCallback((): boolean => {
    const stream = streamRef.current;
    if (!stream || !support.record || recorderRef.current?.state === 'recording') return false;
    const video = videoRef.current;
    const width = video?.videoWidth || 1280;
    const height = video?.videoHeight || 720;
    let source: MediaStream = stream;
    let burnedIn = false;
    if (support.burnIn && video) {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const draw = () => {
            drawClipFrame(ctx, video, width, height, overlayRef.current());
            rafRef.current = requestAnimationFrame(draw);
          };
          draw();
          const out = canvas.captureStream(30);
          stream.getAudioTracks().forEach((t) => out.addTrack(t));
          source = out;
          burnedIn = true;
        }
      } catch { stopDrawing(); source = stream; burnedIn = false; }
    }
    const mime = pickRecorderMime((m) => MediaRecorder.isTypeSupported(m));
    let recorder: DoneRecorder;
    try { recorder = new MediaRecorder(source, mime ? { mimeType: mime } : undefined); }
    catch { stopDrawing(); return false; }
    const chunks: Blob[] = [];
    const startedAt = performance.now();
    const startedIso = new Date().toISOString();
    recorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };
    recorder.onstop = () => {
      stopDrawing();
      setRecording(false);
      const type = recorder.mimeType || mime || 'video/webm';
      const clip: RecordedClip | null = chunks.length === 0 ? null : {
        blob: new Blob(chunks, { type }), mime: type, durationMs: performance.now() - startedAt, startedIso,
        width, height, burnedIn, audio: stream.getAudioTracks().some((t) => t.enabled),
      };
      recorder.__done?.(clip);
    };
    recorderRef.current = recorder;
    recorder.start(1000);
    setRecording(true);
    return true;
  }, [support.record, support.burnIn]);

  const disable = useCallback(() => {
    stopDrawing();
    try { if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop(); } catch { /* already stopped */ }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setRecording(false);
    setStatus('off');
  }, []);

  useEffect(() => disable, [disable]);

  return { support, status, recording, muted, hasAudio, attach, enable, disable, startRecording, stopRecording, setMuted };
}

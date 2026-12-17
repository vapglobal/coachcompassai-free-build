import { addHighlightPulse, drawHighlightEffects, type HighlightEffects } from './mediaHighlightEffects';
import { playableVideoUrl } from './mediaPlayback';
import { embedMediaAttribution, type MediaExportMetadata } from './mediaAttribution';

const LOGO = '/brand/icon-128.png';
const FONT = 'Inter, system-ui, sans-serif';

async function loadImage(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

function surface(width: number, height: number, logo: HTMLImageElement, video: boolean, effects?: HighlightEffects) {
  if (!width || !height) throw new Error('Media dimensions are unavailable.');
  const scale = Math.min(1, (video ? (effects?.fullResolution ? 3840 : 1920) : 4000) / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(2, Math.floor(width * scale / 2) * 2);
  canvas.height = Math.max(2, Math.floor(height * scale / 2) * 2);
  const ctx = canvas.getContext('2d', {alpha: false});
  if (!ctx) throw new Error('Media rendering is unavailable on this device.');
  const shortSide = Math.min(canvas.width, canvas.height);
  const size = Math.max(8, Math.round(shortSide * 0.027));
  const pad = Math.max(4, Math.round(size * 0.45));
  const mark = size + 2;
  ctx.font = '700 ' + size + 'px ' + FONT;
  const label = 'CoachCompass';
  const textWidth = Math.ceil(ctx.measureText(label).width);
  const x = canvas.width - (mark + textWidth + 4 * pad);
  const y = canvas.height - (mark + 3 * pad);
  return {
    canvas,
    draw(source: CanvasImageSource, time = 0) {
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
      if (effects) drawHighlightEffects(ctx, effects, time);
      ctx.font = '700 ' + size + 'px ' + FONT;
      ctx.fillStyle = 'rgba(34, 12, 25, 0.78)';
      ctx.beginPath();
      ctx.roundRect(x, y, mark + textWidth + 3 * pad, mark + 2 * pad, pad);
      ctx.fill();
      ctx.drawImage(logo, x + pad, y + pad, mark, mark);
      ctx.fillStyle = '#fff';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, x + mark + 2 * pad, y + pad + mark / 2);
    },
  };
}

async function renderVideo(url: string, logoPromise: Promise<HTMLImageElement>, audio: AudioContext, signal: AbortSignal, effects?: HighlightEffects) {
  const video = document.createElement('video');
  video.playsInline = true;
  video.preload = 'auto';
  const ready = new Promise<void>((resolve, reject) => {
    video.addEventListener('loadeddata', () => resolve(), {once: true});
    video.addEventListener('error', () => reject(new Error('This video format could not be decoded.')), {once: true});
    signal.addEventListener('abort', () => reject(signal.reason), {once: true});
  });
  let output: MediaStream | undefined;
  let frame = 0;
  try {
    video.src = url;
    const [logo] = await Promise.all([logoPromise, ready]);
    signal.throwIfAborted();
    const {canvas, draw} = surface(video.videoWidth, video.videoHeight, logo, true, effects);
    draw(video);
    const audioOutput = audio.createMediaStreamDestination();
    audio.createMediaElementSource(video).connect(audioOutput);
    output = canvas.captureStream(30);
    for (const track of audioOutput.stream.getAudioTracks()) output.addTrack(track);
    const recorder = new MediaRecorder(output, {mimeType: 'video/mp4', videoBitsPerSecond: effects?.fullResolution ? 14_000_000 : 5_000_000});
    const chunks: Blob[] = [];
    const done = new Promise<Blob>((resolve, reject) => {
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => resolve(new Blob(chunks, {type: 'video/mp4'}));
      recorder.onerror = () => reject(new Error('The video could not be rendered.'));
      signal.addEventListener('abort', () => reject(signal.reason), {once: true});
      video.addEventListener('error', () => reject(new Error('Video playback was interrupted.')), {once: true});
    });
    const tick = () => {
      if (video.ended) {
        if (recorder.state === 'recording') recorder.stop();
        return;
      }
      draw(video, video.currentTime);
      frame = requestAnimationFrame(tick);
    };
    recorder.start(1000);
    const playback = video.play().then(() => {
      if (effects?.pulse && Number.isFinite(video.duration)) addHighlightPulse(audio, audioOutput, video.duration);
      frame = requestAnimationFrame(tick);
    });
    const [blob] = await Promise.all([done, playback]);
    return blob;
  } finally {
    cancelAnimationFrame(frame);
    video.pause();
    video.removeAttribute('src');
    video.load();
    output?.getTracks().forEach(track => track.stop());
  }
}

export async function createBrandedMediaFile(
  item: {file_url: string; file_type: string; file_name: string},
  metadata: Omit<MediaExportMetadata, 'title'>,
  signal: AbortSignal,
  audio?: AudioContext,
  effects?: HighlightEffects,
): Promise<File> {
  const isVideo = item.file_type === 'video';
  if (!isVideo && item.file_type !== 'image') throw new Error('Branded files are available for photos and video.');
  if (isVideo && (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported('video/mp4'))) {
    throw new Error('This browser cannot create branded MP4 files. Try the latest Safari or Chrome.');
  }
  if (isVideo && !audio) throw new Error('Video audio could not be initialized.');
  let url = '';
  try {
    const rendition = isVideo ? playableVideoUrl(item.file_url) : item.file_url;
    let response = await fetch(rendition, {signal});
    if (!response.ok && rendition !== item.file_url) response = await fetch(item.file_url, {signal});
    if (!response.ok) throw new Error('The original media could not be loaded.');
    url = URL.createObjectURL(await response.blob());
    await document.fonts.load('700 16px ' + FONT);
    signal.throwIfAborted();
    let blob: Blob;
    if (audio) {
      blob = await renderVideo(url, loadImage(LOGO), audio, signal, effects);
    } else {
      const [image, logo] = await Promise.all([loadImage(url), loadImage(LOGO)]);
      const {canvas, draw} = surface(image.naturalWidth, image.naturalHeight, logo, false, effects);
      draw(image);
      blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(value => value ? resolve(value) : reject(new Error('The photo could not be rendered.')), 'image/jpeg', 0.94));
    }
    signal.throwIfAborted();
    const embedded = await embedMediaAttribution(blob, {title: item.file_name, ...metadata});
    const name = item.file_name.replace(/\.[a-z0-9]+$/i, '').replace(/[<>:"/\\|?*\x00-\x1f]/g, '-').slice(0, 160) || 'Media';
    return new File([embedded], name + (effects ? '-Highlight-CoachCompass.' : '-CoachCompass.') + (isVideo ? 'mp4' : 'jpg'), {type: embedded.type});
  } finally {
    if (url) URL.revokeObjectURL(url);
  }
}

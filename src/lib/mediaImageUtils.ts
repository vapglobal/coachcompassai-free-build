/**
 * Cloudinary-powered image optimization via fetch API.
 * Proxies existing Supabase Storage URLs through Cloudinary for
 * automatic format conversion (WebP/AVIF), resizing, smart cropping,
 * and CDN delivery.
 */

const CLOUDINARY_CLOUD_NAME = 'dnsuacmfp';

export type ThumbnailSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'full';

interface ThumbnailPreset {
  width: number;
  height?: number;
  crop: string;
  quality: string;
  gravity?: string;
}

const THUMBNAIL_PRESETS: Record<ThumbnailSize, ThumbnailPreset> = {
  xs:   { width: 80,   height: 80,   crop: 'fill', quality: 'auto:low',  gravity: 'auto' },
  sm:   { width: 150,  height: 150,  crop: 'fill', quality: 'auto:eco',  gravity: 'auto' },
  md:   { width: 250,  height: 250,  crop: 'fill', quality: 'auto:eco',  gravity: 'auto' },
  lg:   { width: 500,  height: 500,  crop: 'fill', quality: 'auto',      gravity: 'auto' },
  xl:   { width: 1024,               crop: 'limit', quality: 'auto:good' },
  full: { width: 1920,               crop: 'limit', quality: 'auto:best' },
};

function isCloudinaryConfigured(): boolean {
  const name: string = CLOUDINARY_CLOUD_NAME;
  return name.length > 0 && name !== '__CLOUD_NAME__';
}

/**
 * Build a Cloudinary fetch URL that proxies the original image.
 * Uses the raw URL (not encoded) after the transform string, per Cloudinary fetch docs.
 */
export function getMediaThumbnailUrl(
  fileUrl: string,
  thumbnailUrl: string | null,
  size: ThumbnailSize = 'md'
): string {
  const src = thumbnailUrl || fileUrl;

  if (src.includes('res.cloudinary.com')) {
    return src.replace('/upload/', `/upload/w_${THUMBNAIL_PRESETS[size].width},c_${THUMBNAIL_PRESETS[size].crop},q_${THUMBNAIL_PRESETS[size].quality},f_auto/`);
  }

  if (!isCloudinaryConfigured()) return src;

  const preset = THUMBNAIL_PRESETS[size];

  const transforms: string[] = [
    `w_${preset.width}`,
    preset.height ? `h_${preset.height}` : '',
    `c_${preset.crop}`,
    `q_${preset.quality}`,
    'f_auto',
    preset.gravity ? `g_${preset.gravity}` : '',
  ].filter(Boolean);

  const transformStr = transforms.join(',');

  // Cloudinary fetch: the source URL goes at the end, NOT encoded
  return `https://res.cloudinary.com/${CLOUDINARY_CLOUD_NAME}/image/fetch/${transformStr}/${src}`;
}

/**
 * Responsive Cloudinary candidates for browser-driven image selection.
 */
export function getMediaThumbnailSrcSet(
  fileUrl: string,
  thumbnailUrl: string | null,
  sizes: ThumbnailSize[] = ['sm', 'md', 'lg', 'xl']
): string {
  return sizes
    .map((size) => `${getMediaThumbnailUrl(fileUrl, thumbnailUrl, size)} ${THUMBNAIL_PRESETS[size].width}w`)
    .join(', ');
}

/**
 * Full-resolution URL with format + quality optimization only (no resize crop).
 */
export function getFullResUrl(fileUrl: string): string {
  if (fileUrl.includes('res.cloudinary.com')) {
    return fileUrl.replace('/upload/', '/upload/q_auto:best,f_auto/');
  }
  if (!isCloudinaryConfigured()) return fileUrl;
  return `https://res.cloudinary.com/${CLOUDINARY_CLOUD_NAME}/image/fetch/q_auto:best,f_auto/${fileUrl}`;
}

import React, { useState, useRef, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { getMediaThumbnailSrcSet, getMediaThumbnailUrl, ThumbnailSize } from '@/lib/mediaImageUtils';
import { ImageIcon, Play, Volume2 } from 'lucide-react';

interface OptimizedMediaThumbnailProps {
  fileUrl: string;
  thumbnailUrl: string | null;
  fileType: string;
  alt: string;
  size?: ThumbnailSize;
  className?: string;
}

export function OptimizedMediaThumbnail({
  fileUrl,
  thumbnailUrl,
  fileType,
  alt,
  size = 'sm',
  className,
}: OptimizedMediaThumbnailProps) {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const [useFallback, setUseFallback] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Intersection observer for true lazy loading
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const optimizedUrl = useFallback ? (thumbnailUrl || fileUrl) : getMediaThumbnailUrl(fileUrl, thumbnailUrl, size);

  if (fileType !== 'image' || error) {
    return (
      <div ref={ref} className={cn("w-full h-full flex items-center justify-center bg-muted", className)}>
        <ImageIcon className="w-6 h-6 text-muted-foreground/40" />
      </div>
    );
  }

  return (
    <div ref={ref} className={cn("w-full h-full bg-black relative", className)}>
      {isVisible && (
        <img
          src={optimizedUrl}
          srcSet={useFallback ? undefined : getMediaThumbnailSrcSet(fileUrl, thumbnailUrl)}
          sizes="(max-width: 640px) 33vw, (max-width: 1024px) 25vw, 180px"
          alt={alt}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => {
            if (!useFallback) {
              setUseFallback(true);
              setLoaded(false);
            } else {
              setError(true);
            }
          }}
          className={cn(
            "w-full h-full object-contain transition-opacity duration-200",
            loaded ? "opacity-100" : "opacity-0"
          )}
        />
      )}
      {isVisible && !loaded && !error && (
        <div className="absolute inset-0 bg-muted animate-pulse" />
      )}
    </div>
  );
}

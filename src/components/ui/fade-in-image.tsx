import { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';

interface FadeInImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  aspectRatio?: string;
}

export function FadeInImage({ className, src, alt, aspectRatio = '16/9', ...props }: FadeInImageProps) {
  const [loaded, setLoaded] = useState(false);

  return (
    <div 
      className={cn(
        "relative overflow-hidden bg-muted transition-colors duration-500",
        !loaded && "animate-pulse",
        className
      )}
      style={{ aspectRatio }}
    >
      <img
        src={src}
        alt={alt}
        className={cn(
          "h-full w-full object-cover transition-opacity duration-700",
          loaded ? "opacity-100" : "opacity-0"
        )}
        onLoad={() => setLoaded(true)}
        loading="lazy"
        {...props}
      />
    </div>
  );
}

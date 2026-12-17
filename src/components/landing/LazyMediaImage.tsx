import { useState } from "react";
import { cn } from "@/lib/utils";

interface LazyMediaImageProps {
  src: string;
  alt: string;
  className?: string;
  width: number;
  height: number;
  srcSet?: string;
  sizes?: string;
}

export function LazyMediaImage({
  src,
  alt,
  className,
  width,
  height,
  srcSet,
  sizes,
}: LazyMediaImageProps) {
  const [loaded, setLoaded] = useState(false);

  return (
    <div className="relative h-full w-full overflow-hidden bg-muted">
      {!loaded && (
        <div
          className="absolute inset-0 animate-pulse bg-muted"
          role="status"
          aria-label={`Loading ${alt}`}
        />
      )}
      <img
        src={src}
        srcSet={srcSet}
        sizes={sizes}
        alt={alt}
        width={width}
        height={height}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
        className={cn(
          "h-full w-full transition-opacity duration-300",
          loaded ? "opacity-100" : "opacity-0",
          className,
        )}
      />
    </div>
  );
}
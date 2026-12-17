import { useEffect, useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface LazyLandingVideoProps {
  src: string;
  poster: string;
  label: string;
  className?: string;
}

export function LazyLandingVideo({ src, poster, label, className }: LazyLandingVideoProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "240px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!visible) return;
    const video = videoRef.current;
    if (!video) return;

    video.muted = true;
    video.defaultMuted = true;

    const tryPlay = () => {
      video.play().catch(() => {});
    };

    if (video.readyState >= 2) {
      tryPlay();
    } else {
      video.addEventListener("canplay", tryPlay, { once: true });
    }
  }, [visible]);

  return (
    <div ref={containerRef} className={cn("relative h-full w-full overflow-hidden bg-muted", className)}>
      {visible && !ready && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/45" role="status">
          <LoaderCircle className="h-7 w-7 animate-spin text-primary" aria-hidden="true" />
          <span className="sr-only">Loading {label}</span>
        </div>
      )}
      <video
        ref={videoRef}
        src={visible ? src : undefined}
        poster={poster}
        preload="metadata"
        autoPlay
        muted
        loop
        playsInline
        onCanPlay={() => setReady(true)}
        className="h-full w-full object-cover"
        aria-label={label}
      />
    </div>
  );
}
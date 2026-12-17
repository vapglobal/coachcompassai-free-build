import * as React from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

/** Size presets map to pixel dimensions for image transforms */
const SIZE_MAP = {
  xs: { className: "w-5 h-5", px: 20 },
  sm: { className: "w-6 h-6", px: 24 },
  md: { className: "w-8 h-8", px: 32 },
  lg: { className: "w-12 h-12", px: 48 },
  xl: { className: "w-16 h-16", px: 64 },
  "2xl": { className: "w-20 h-20", px: 80 },
} as const;

type AvatarSize = keyof typeof SIZE_MAP;

interface OptimizedAvatarProps {
  src?: string | null;
  fallback: string;
  size?: AvatarSize;
  className?: string;
  fallbackClassName?: string;
}

/**
 * Generates a Supabase Storage render/image transform URL for optimal sizing.
 * Falls back to the original URL if it's not a Supabase storage URL.
 */
function getOptimizedUrl(src: string, targetPx: number): string {
  // Supabase storage transform: append render/image query params
  // Works for URLs like: .../storage/v1/object/public/bucket/path
  if (src.includes("/storage/v1/object/public/")) {
    const url = new URL(src);
    // Use Supabase image transformation API
    const renderUrl = src.replace(
      "/storage/v1/object/public/",
      "/storage/v1/render/image/public/"
    );
    // Request 2x for retina, with quality optimization
    const params = new URLSearchParams({
      width: String(targetPx * 2),
      height: String(targetPx * 2),
      resize: "cover",
      quality: "75",
    });
    return `${renderUrl}?${params.toString()}`;
  }
  return src;
}

export function OptimizedAvatar({
  src,
  fallback,
  size = "sm",
  className,
  fallbackClassName,
}: OptimizedAvatarProps) {
  const sizeConfig = SIZE_MAP[size];
  const optimizedSrc = src ? getOptimizedUrl(src, sizeConfig.px) : undefined;

  return (
    <Avatar className={cn(sizeConfig.className, "shrink-0", className)}>
      {optimizedSrc && (
        <AvatarImage
          src={optimizedSrc}
          loading="lazy"
          decoding="async"
          className="object-cover"
        />
      )}
      <AvatarFallback
        className={cn(
          "font-bold",
          size === "xs" && "text-[7px]",
          size === "sm" && "text-[8px]",
          size === "md" && "text-[10px]",
          size === "lg" && "text-sm",
          size === "xl" && "text-2xl",
          size === "2xl" && "text-3xl",
          fallbackClassName
        )}
      >
        {fallback}
      </AvatarFallback>
    </Avatar>
  );
}

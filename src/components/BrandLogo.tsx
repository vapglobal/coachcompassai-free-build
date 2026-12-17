// The one in-app logo. It renders the canonical CoachCompass icon (the pink C compass the App Store
// build ships), generated from the EngineWare brand master (see scripts/check-brand-icons.mjs).
// Never draw a different compass here; change the brand master and re-sync.
import { cn } from "@/lib/utils";

type BrandLogoProps = {
  /** Rendered size in CSS pixels (square). */
  size?: number;
  className?: string;
};

export function BrandLogo({ size = 36, className }: BrandLogoProps) {
  const src = size <= 64 ? "/brand/icon-128.png" : "/brand/icon-192.png";
  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      className={cn("shrink-0 select-none", className)}
      style={{ width: size, height: size }}
      draggable={false}
    />
  );
}

export default BrandLogo;

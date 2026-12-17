import type { ComponentType, SVGProps } from "react";
import { Facebook, Instagram, Youtube } from "lucide-react";
import { trackEvent } from "@/lib/analytics";
import { activeSocialLinks, type SocialId, type SocialLink } from "@/lib/socialLinks";
import { cn } from "@/lib/utils";

function XLogo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

const ICONS: Record<SocialId, ComponentType<SVGProps<SVGSVGElement>>> = {
  youtube: Youtube,
  instagram: Instagram,
  facebook: Facebook,
  x: XLogo,
};

/**
 * Row of social icons from src/lib/socialLinks.ts. Each is a 44px tap target that opens in a new tab (the
 * system browser inside the iPhone app). Accounts with no url yet are left out; with none at all, nothing renders.
 */
export function SocialLinks({ surface, links, className }: { surface: "nav_menu" | "footer"; links?: SocialLink[]; className?: string }) {
  const shown = activeSocialLinks(links);
  if (shown.length === 0) return null;
  return (
    <ul aria-label="CoachCompass on social media" data-testid="social-links" className={cn("flex flex-wrap items-center gap-1", className)}>
      {shown.map((link) => {
        const Icon = ICONS[link.id];
        return (
          <li key={link.id}>
            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`CoachCompass on ${link.label}`}
              title={link.label}
              onClick={() => trackEvent("ew_social_click", { network: link.id, share_content: surface })}
              className="inline-flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Icon className="h-5 w-5" aria-hidden />
            </a>
          </li>
        );
      })}
    </ul>
  );
}

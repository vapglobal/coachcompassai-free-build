// The one clickable brand lockup: logo and/or app name. Clicking it always goes home: "/" shows the website when
// signed out on the web, sign-up inside the app, and the team dashboard when signed in (the sample dashboard in demo
// mode). It never signs anyone out or leaves the demo: that is what the demo bar's Start free / Sign in are for
// (owner report 2026-11-08: the logo threw a demo coach out instead of going home).
import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";

type BrandHomeProps = {
  children: React.ReactNode;
  className?: string;
  label?: string;
};

export function BrandHome({ children, className, label = "CoachCompass home" }: BrandHomeProps) {
  const { pathname, search, hash } = useLocation();
  return (
    <Link
      to="/"
      aria-label={label}
      data-testid="brand-home"
      className={cn("inline-flex min-h-[44px] items-center gap-2 hover:opacity-80 transition-opacity", className)}
      onClick={() => {
        // Already home: go back to the top instead of doing nothing.
        if (pathname === "/" && !search && !hash) window.scrollTo({ top: 0, behavior: "smooth" });
      }}
    >
      {children}
    </Link>
  );
}

export default BrandHome;

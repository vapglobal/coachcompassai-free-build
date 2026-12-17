import { lazy, Suspense, useEffect, useRef, useState } from "react";

const ProductTour = lazy(() =>
  import("./ProductTour").then(({ ProductTour }) => ({ default: ProductTour })),
);
const ScreenExplorer = lazy(() =>
  import("./ScreenExplorer").then(({ ScreenExplorer }) => ({ default: ScreenExplorer })),
);

export function DeferredLandingContent() {
  const anchorRef = useRef<HTMLDivElement>(null);
  const [shouldRender, setShouldRender] = useState(false);

  useEffect(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShouldRender(true);
          observer.disconnect();
        }
      },
      { rootMargin: "800px 0px" },
    );

    observer.observe(anchor);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={anchorRef}>
      {shouldRender ? (
        <Suspense fallback={(
          <>
            <div id="tour" className="min-h-[28rem] scroll-mt-20" aria-hidden="true" />
            <div id="screens" className="min-h-[28rem] scroll-mt-20" aria-hidden="true" />
          </>
        )}>
          <div id="tour" className="scroll-mt-20"><ProductTour /></div>
          <div id="screens" className="scroll-mt-20"><ScreenExplorer /></div>
        </Suspense>
      ) : (
        <>
          <div id="tour" className="min-h-[28rem] scroll-mt-20" aria-hidden="true" />
          <div id="screens" className="min-h-[28rem] scroll-mt-20" aria-hidden="true" />
        </>
      )}
    </div>
  );
}
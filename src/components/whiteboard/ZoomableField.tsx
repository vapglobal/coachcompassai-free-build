import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { ZoomIn, ZoomOut, Maximize2, Minimize2, Hand, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useBoardZoom } from '@/hooks/useBoardZoom';

interface ZoomableFieldProps {
  children: ReactNode;
  className?: string;
  /** Smallest scale; 1 means "fit the screen" (default). */
  minZoom?: number;
  maxZoom?: number;
  /**
   * Width / height of the board (the field is 10:14). When set, the children are given the
   * biggest box of that shape that fits, so the board never letterboxes inside a tall or wide
   * screen (phone portrait, landscape, maximized). Leave unset to size the children yourself.
   */
  fitAspect?: number;
  /** When given, the third button is a full-screen toggle (and a separate reset appears while zoomed). */
  onToggleMaximize?: () => void;
  maximized?: boolean;
  /** Smaller buttons (phones): 36px instead of 44px. */
  compact?: boolean;
}

/**
 * Zoom + pan wrapper shared by every whiteboard (design, phone, Game Day,
 * drills). Pinch and two-finger drag on touch, ctrl+wheel on a trackpad, and
 * always-visible zoom in / zoom out / reset buttons (44px tap targets).
 * See useBoardZoom for how taps keep hitting the right player at any zoom.
 */
export function ZoomableField({ children, className, minZoom, maxZoom, fitAspect, onToggleMaximize, maximized = false, compact = false }: ZoomableFieldProps) {
  const zoom = useBoardZoom({ minScale: minZoom, maxScale: maxZoom });
  const [panMode, setPanMode] = useState(false);
  const panning = useRef<{ x: number; y: number } | null>(null);

  const btn = compact ? 'h-9 w-9 shrink-0' : 'h-11 w-11 shrink-0';

  // Fit the board into the viewport at its own aspect ratio (layout size, so zoom does not affect it).
  const contentRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    const el = contentRef.current;
    if (!fitAspect || !el || typeof ResizeObserver === 'undefined') { setFit(null); return; }
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      const fitW = Math.min(w, h * fitAspect);
      setFit({ w: Math.floor(fitW), h: Math.floor(fitW / fitAspect) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [fitAspect]);

  return (
    <TooltipProvider delayDuration={200}>
    <div className={cn('relative h-full', className)} data-testid="zoomable-field">
      {/* Zoom controls: always visible, 44px tap targets */}
      <div
        className="absolute right-2 top-2 z-20 flex flex-col gap-1 rounded-lg border bg-background/90 p-1 shadow-lg"
        data-testid="zoom-controls"
      >
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" className={btn} aria-label="Zoom in" onClick={zoom.zoomIn} disabled={!zoom.canZoomIn}>
              <ZoomIn className="h-5 w-5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="left">Zoom in</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" className={btn} aria-label="Zoom out" onClick={zoom.zoomOut} disabled={!zoom.canZoomOut}>
              <ZoomOut className="h-5 w-5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="left">Zoom out</TooltipContent>
        </Tooltip>
        {onToggleMaximize ? (
          <>
            <Button variant={maximized ? 'default' : 'ghost'} size="icon" className={btn} aria-label={maximized ? 'Exit full screen' : 'Full screen'} aria-pressed={maximized} data-testid="board-fullscreen" onClick={onToggleMaximize}>
              {maximized ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
            </Button>
            {zoom.isZoomed && (
              <Button variant="ghost" size="icon" className={btn} aria-label="Reset zoom" onClick={() => { zoom.reset(); setPanMode(false); }}>
                <RotateCcw className="h-5 w-5" />
              </Button>
            )}
          </>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className={btn}
                aria-label="Reset zoom"
                onClick={() => { zoom.reset(); setPanMode(false); }}
                disabled={!zoom.isZoomed}
              >
                <Maximize2 className="h-5 w-5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="left">Reset zoom</TooltipContent>
          </Tooltip>
        )}
        {zoom.isZoomed && (
          <>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={panMode ? 'default' : 'ghost'}
                  size="icon"
                  className={btn}
                  aria-label="Drag to pan"
                  aria-pressed={panMode}
                  onClick={() => setPanMode((v) => !v)}
                >
                  <Hand className="h-5 w-5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="left">Drag to pan (or use two fingers)</TooltipContent>
            </Tooltip>
            <div className="text-center font-mono text-[10px] text-muted-foreground" data-testid="zoom-level">
              {Math.round(zoom.scale * 100)}%
            </div>
          </>
        )}
      </div>

      {/* Viewport */}
      <div ref={zoom.viewportRef} className="relative h-full w-full touch-none overflow-hidden">
        <div
          ref={contentRef}
          className={cn('flex h-full w-full items-center justify-center', !zoom.gesturing && 'transition-transform duration-150')}
          style={zoom.style}
          data-testid="zoom-content"
        >
          {fitAspect && fit ? <div className="shrink-0" style={{ width: fit.w, height: fit.h }} data-testid="zoom-fit">{children}</div> : children}
        </div>
        {/* Drag-to-pan overlay: only while the pan tool is on, so players stay tappable otherwise */}
        {panMode && zoom.isZoomed && (
          <div
            className="absolute inset-0 z-10 cursor-grab touch-none active:cursor-grabbing"
            data-testid="pan-overlay"
            onPointerDown={(e) => {
              panning.current = { x: e.clientX, y: e.clientY };
              e.currentTarget.setPointerCapture?.(e.pointerId);
            }}
            onPointerMove={(e) => {
              const last = panning.current;
              if (!last) return;
              zoom.panBy(e.clientX - last.x, e.clientY - last.y);
              panning.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerUp={() => { panning.current = null; }}
            onPointerCancel={() => { panning.current = null; }}
          />
        )}
      </div>
    </div>
    </TooltipProvider>
  );
}

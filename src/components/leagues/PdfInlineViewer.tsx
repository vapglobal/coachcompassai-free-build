import { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import { ChevronLeft, ChevronRight, ExternalLink, Maximize2, Minus, Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { InlinePdf } from '@/lib/leagues/api';
import { clampPage, fitWidthScale, nextMatch, pagesWithText, zoomIn, zoomOut } from '@/lib/leagues/pdfView';

interface PdfInlineViewerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pdf: InlinePdf | null;
  page?: number | null;
  pageCount?: number | null;
}

type PdfJs = typeof import('pdfjs-dist');

let pdfjsPromise: Promise<PdfJs> | null = null;
/** Loaded on first use only: the PDF engine is a separate chunk. The legacy build runs on older iOS web views. */
function loadPdfJs(): Promise<PdfJs> {
  if (!pdfjsPromise) {
    pdfjsPromise = (async () => {
      const lib = (await import('pdfjs-dist/legacy/build/pdf.mjs')) as unknown as PdfJs;
      const worker = (await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')).default as string;
      lib.GlobalWorkerOptions.workerSrc = worker;
      return lib;
    })();
  }
  return pdfjsPromise;
}

/**
 * The real rulebook PDF inside the app, drawn by the app itself (pdf.js), so it looks and scrolls
 * the same in every browser and in the iOS web view, where a plain frame shows page one only.
 * Page jump, zoom 25 to 400 percent, fit width, and find (jumps to the pages that contain the
 * words). A source link is always shown: the league's own site stays the authoritative copy.
 */
export function PdfInlineViewer({ open, onOpenChange, pdf, page }: PdfInlineViewerProps) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [status, setStatus] = useState<'loading' | 'ok' | 'unavailable'>('loading');
  const [current, setCurrent] = useState(1);
  const [zoom, setZoom] = useState<'fit' | number>('fit');
  const [shownZoom, setShownZoom] = useState(1);
  const shownRef = useRef(1);
  const [find, setFind] = useState('');
  const [matches, setMatches] = useState<number[] | null>(null);
  const [finding, setFinding] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const textsRef = useRef<string[] | null>(null);
  const numPages = doc?.numPages ?? 0;

  // Load the document whenever the dialog opens on a PDF.
  useEffect(() => {
    if (!open || !pdf) return;
    let live = true;
    let loaded: PDFDocumentProxy | null = null;
    setStatus('loading');
    setDoc(null);
    setMatches(null);
    setFind('');
    textsRef.current = null;
    setZoom('fit');
    void (async () => {
      try {
        const lib = await loadPdfJs();
        const task = lib.getDocument({ url: pdf.url.split('#')[0] });
        loaded = await task.promise;
        if (!live) { void loaded.destroy(); return; }
        setDoc(loaded);
        setCurrent(clampPage(page && page > 0 ? page : 1, loaded.numPages));
        setStatus('ok');
      } catch {
        if (live) setStatus('unavailable');
      }
    })();
    return () => {
      live = false;
      if (loaded) void loaded.destroy();
    };
  }, [open, pdf?.url]); // eslint-disable-line react-hooks/exhaustive-deps

  // Draw the current page.
  useEffect(() => {
    if (!doc || !canvasRef.current) return;
    let live = true;
    let task: RenderTask | null = null;
    void (async () => {
      const p = await doc.getPage(current);
      if (!live || !canvasRef.current) return;
      const base = p.getViewport({ scale: 1 });
      const width = boxRef.current?.clientWidth ?? 800;
      const scale = zoom === 'fit' ? fitWidthScale(width, base.width) : zoom;
      shownRef.current = scale;
      setShownZoom(scale);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const viewport = p.getViewport({ scale: scale * dpr });
      const canvas = canvasRef.current;
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
      canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      task = p.render({ canvasContext: ctx, viewport });
      try { await task.promise; } catch { /* a newer render replaced this one */ }
    })();
    return () => { live = false; task?.cancel(); };
  }, [doc, current, zoom]);

  const go = useCallback((n: number) => setCurrent(clampPage(n, numPages)), [numPages]);

  const runFind = async () => {
    if (!doc || !find.trim()) return;
    setFinding(true);
    if (!textsRef.current) {
      const texts: string[] = [];
      for (let i = 1; i <= Math.min(doc.numPages, 400); i += 1) {
        const tc = await (await doc.getPage(i)).getTextContent();
        texts.push(tc.items.map((it) => ('str' in it ? it.str : '')).join(' '));
      }
      textsRef.current = texts;
    }
    const found = pagesWithText(textsRef.current, find);
    setMatches(found);
    setFinding(false);
    const hit = nextMatch(found, found.includes(current) ? current : current - 1);
    if (hit) setCurrent(hit);
  };

  if (!pdf) return null;

  const openFull = async () => {
    const absolute = new URL(pdf.url.split('#')[0], window.location.origin).toString() + `#page=${current}`;
    if (Capacitor.isNativePlatform()) await Browser.open({ url: absolute });
    else window.open(absolute, '_blank', 'noopener,noreferrer');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[92vh] w-[calc(100vw-1rem)] max-w-5xl flex-col gap-2 p-3 sm:p-4" data-testid="pdf-viewer">
        <DialogHeader className="space-y-0.5 pr-8">
          <DialogTitle className="truncate text-base">{pdf.title}</DialogTitle>
          <DialogDescription className="text-xs">
            Official rulebook, shown inline. The league site is the authoritative copy.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button type="button" variant="outline" size="icon" className="h-[44px] w-[44px]" onClick={() => go(current - 1)} disabled={current <= 1} aria-label="Previous page">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <label className="flex items-center gap-1 text-sm">
            <span className="sr-only sm:not-sr-only">Page</span>
            <Input
              type="number" inputMode="numeric" min={1} max={numPages || undefined} value={current}
              onChange={(e) => go(Number(e.target.value) || 1)}
              className="h-[44px] w-16 text-base" aria-label="Page number" data-testid="pdf-page-input"
            />
            {numPages > 0 && <span className="text-muted-foreground" data-testid="pdf-page-count">of {numPages}</span>}
          </label>
          <Button type="button" variant="outline" size="icon" className="h-[44px] w-[44px]" onClick={() => go(current + 1)} disabled={numPages > 0 && current >= numPages} aria-label="Next page">
            <ChevronRight className="h-4 w-4" />
          </Button>

          <span className="mx-1 hidden h-6 w-px bg-border sm:block" />
          <Button type="button" variant="outline" size="icon" className="h-[44px] w-[44px]" onClick={() => setZoom((z) => zoomOut(z === 'fit' ? shownRef.current : z))} aria-label="Zoom out" data-testid="pdf-zoom-out">
            <Minus className="h-4 w-4" />
          </Button>
          <span className="min-w-12 text-center text-sm tabular-nums" data-testid="pdf-zoom-level">{Math.round(shownZoom * 100)}%</span>
          <Button type="button" variant="outline" size="icon" className="h-[44px] w-[44px]" onClick={() => setZoom((z) => zoomIn(z === 'fit' ? shownRef.current : z))} aria-label="Zoom in" data-testid="pdf-zoom-in">
            <Plus className="h-4 w-4" />
          </Button>
          <Button type="button" variant={zoom === 'fit' ? 'secondary' : 'outline'} className="h-[44px]" onClick={() => setZoom('fit')} data-testid="pdf-fit">Fit</Button>

          <div className="ml-auto flex flex-wrap gap-1.5">
            <Button type="button" variant="outline" className="h-[44px] gap-1" onClick={() => void openFull()} data-testid="pdf-open-full">
              <Maximize2 className="h-4 w-4" /> Full screen
            </Button>
            <Button asChild variant="outline" className="h-[44px] gap-1">
              <a href={pdf.sourceUrl} target="_blank" rel="noopener noreferrer" data-testid="pdf-source-link">
                Source <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </Button>
          </div>
        </div>

        <form className="flex items-center gap-1.5" onSubmit={(e) => { e.preventDefault(); void runFind(); }}>
          <Input
            value={find} onChange={(e) => { setFind(e.target.value); setMatches(null); }}
            placeholder="Find in this rulebook" aria-label="Find in rulebook" className="h-[44px] flex-1 text-base" data-testid="pdf-find"
          />
          <Button type="submit" variant="outline" className="h-[44px] gap-1" disabled={!doc || finding || !find.trim()} data-testid="pdf-find-go">
            <Search className="h-4 w-4" /> {matches && matches.length > 0 ? 'Next' : 'Find'}
          </Button>
          {matches && (
            <span className="text-xs text-muted-foreground" aria-live="polite" data-testid="pdf-find-result">
              {matches.length === 0 ? 'No pages match' : `${matches.length} page${matches.length === 1 ? '' : 's'}: ${matches.slice(0, 8).join(', ')}${matches.length > 8 ? '...' : ''}`}
            </span>
          )}
        </form>

        <div ref={boxRef} className="min-h-0 flex-1 overflow-auto rounded-md border bg-muted" data-testid="pdf-scroll">
          {status === 'loading' && <p className="p-4 text-sm text-muted-foreground">Opening the rulebook...</p>}
          {status === 'unavailable' && (
            <div className="space-y-3 p-4 text-sm" data-testid="pdf-unavailable">
              <p>The stored copy of this rulebook is not reachable from this build right now.</p>
              <Button asChild className="h-[44px] gap-1">
                <a href={pdf.sourceUrl} target="_blank" rel="noopener noreferrer">Open at the league site <ExternalLink className="h-3.5 w-3.5" /></a>
              </Button>
            </div>
          )}
          <div className={status === 'ok' ? 'flex min-w-fit justify-center p-2' : 'hidden'}>
            <canvas ref={canvasRef} className="bg-white shadow" data-testid="pdf-canvas" aria-label={`${pdf.title}, page ${current}`} />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

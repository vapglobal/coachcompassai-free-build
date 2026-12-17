import { Component, Suspense, lazy, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** A fresh loader each time: one that failed (no signal) is not asked again, a new one is. */
const loadBoard = () => lazy(() => import('@/pages/Whiteboard'));

interface Props {
  open: boolean;
  /** The play that is up in the game: the board opens on it. */
  playId: string | null;
  onClose: () => void;
}

/** The whiteboard could not be loaded or broke (no signal at the field, for one): the game must stay reachable. */
class BoardBoundary extends Component<{ children: ReactNode; onRetry: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { /* shown below; the game underneath is untouched */ }
  render() {
    if (this.state.failed) {
      return (
        <div className="flex h-full flex-col items-center justify-center gap-3 p-4 text-center" data-testid="whiteboard-sheet-failed">
          <p className="text-sm text-muted-foreground">The whiteboard could not be opened just now. Your game is still running.</p>
          <Button type="button" variant="outline" className="min-h-11 gap-1.5" onClick={this.props.onRetry} data-testid="whiteboard-sheet-retry">
            <RotateCcw className="h-4 w-4" aria-hidden /> Try again
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}

/**
 * The whole whiteboard, opened over live Game Day. The game underneath is not left: its clocks keep running,
 * a voice recording keeps recording, and Back returns to the same play. Nothing is loaded until it is first opened.
 *
 * The bar with "Back to the game" belongs to this sheet, not to the whiteboard inside it: it is there while the
 * board loads, in every mode of the board (game, design, drills), with the phone upright or on its side, and
 * when the board fails to load. The coach can always get back to the game with one tap.
 */
export function WhiteboardSheet({ open, playId, onClose }: Props) {
  const back = useRef<HTMLButtonElement>(null);
  // Try again loads the whiteboard afresh (a load that failed is remembered by its loader, so a new loader is made).
  const [attempt, setAttempt] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const Whiteboard = useMemo(() => loadBoard(), [attempt]);

  useEffect(() => {
    if (!open) return;
    // The page underneath must not scroll, take taps or take keyboard focus while the board is up.
    const beforeOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // What had the focus is noted first: making the page inert takes the focus away from it.
    const focused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const root = document.getElementById('root');
    const wasInert = root?.hasAttribute('inert') ?? false;
    root?.setAttribute('inert', '');
    back.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = beforeOverflow;
      if (!wasInert) root?.removeAttribute('inert');
      window.removeEventListener('keydown', onKey);
      focused?.focus?.();
    };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex flex-col bg-background pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
      role="dialog"
      aria-modal="true"
      aria-label="Whiteboard"
      data-testid="whiteboard-sheet"
    >
      <div className="flex shrink-0 items-center gap-2 border-b bg-card px-2 py-1" data-testid="whiteboard-sheet-bar">
        <Button ref={back} type="button" className="h-11 gap-1.5 px-3 text-sm font-semibold" onClick={onClose} data-testid="back-to-game">
          <ArrowLeft className="h-4 w-4" aria-hidden /> Back to the game
        </Button>
        <span className="min-w-0 truncate text-xs text-muted-foreground">The game keeps running.</span>
      </div>
      <div className="min-h-0 flex-1">
        <BoardBoundary key={attempt} onRetry={() => setAttempt((n) => n + 1)}>
          <Suspense
            fallback={(
              <div className="flex h-full flex-col items-center justify-center gap-3 p-4">
                <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" aria-hidden />
                <p className="text-sm text-muted-foreground">Opening the whiteboard</p>
              </div>
            )}
          >
            <Whiteboard embedded={{ playId }} />
          </Suspense>
        </BoardBoundary>
      </div>
    </div>,
    document.body,
  );
}

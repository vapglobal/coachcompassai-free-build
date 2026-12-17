import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical, ListPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import type { PlayRef } from '@/lib/situational/session';
import { cn } from '@/lib/utils';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The plays of the game under way, in the order they will be called. A play may be in it more than once. */
  rotation: readonly PlayRef[];
  /** Position in `rotation` of the play that is up. */
  upIndex: number;
  /** The game plan the plays came from, when there is one. */
  planName?: string | null;
  /** A new order, and where in it the play that is up now stands. */
  onReorder: (ids: string[], upAt: number) => void;
  /** Make the play at this position the one that is up now. */
  onRunNow: (index: number) => void;
  /** Add, remove or load a whole game plan (opens the play picker). */
  onChangePlays: () => void;
}

/** Height of one row when the screen cannot be measured (tests). */
const ROW_PX = 56;

/** One row: a play at a place in the game's order. `from` is its place there, so a play listed twice is two rows. */
interface Slot { key: string; play: PlayRef; from: number }
const slotsOf = (rotation: readonly PlayRef[]): Slot[] => rotation.map((play, from) => ({ key: `${from}:${play.id}`, play, from }));

/** Moves one item of a list to another position. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list];
  if (from < 0 || from >= next.length) return next;
  const [item] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(next.length, to)), 0, item);
  return next;
}

interface Drag { key: string; pointerId: number; startY: number; startIndex: number; rowPx: number; stop: () => void }

/**
 * The plays for the rest of the game, in order, for a thumb on the sideline: drag a play by its grip to where
 * it should be called, or tap the arrows; tap a play to make it the one that is up. It changes today's order
 * only. The saved game plan is not changed.
 *
 * What is on screen is the game's own order, except while one finger is dragging: then it is a draft. The
 * draft is handed to the game when that finger lifts, and thrown away when the drag is cancelled, when the
 * sheet closes in any way, or when the game's order changes underneath. One finger owns a drag: a second
 * finger, the arrows and a tap on a play do nothing until it ends.
 */
export function RotationSheet({ open, onOpenChange, rotation, upIndex, planName, onReorder, onRunNow, onChangePlays }: Props) {
  const [order, setOrderState] = useState<Slot[]>(() => slotsOf(rotation));
  // Kept in step with the state by hand: a finger can lift before the screen has been drawn again.
  const orderRef = useRef(order);
  const setOrder = useCallback((next: Slot[]) => { orderRef.current = next; setOrderState(next); }, []);
  const rotationRef = useRef(rotation);
  rotationRef.current = rotation;
  const upRef = useRef(upIndex);
  upRef.current = upIndex;
  const drag = useRef<Drag | null>(null);
  const [dragKey, setDragKey] = useState<string | null>(null);

  const commit = useCallback((next: Slot[]) => {
    setOrder(next);
    if (next.every((s, i) => s.from === i)) return; // the order the game already has
    onReorder(next.map((s) => s.play.id), next.findIndex((s) => s.from === upRef.current));
  }, [onReorder, setOrder]);

  /** Ends the drag in progress, if there is one: keep hands the draft to the game, otherwise it is thrown away. */
  const endDrag = useCallback((keep: boolean) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    d.stop();
    setDragKey(null);
    if (keep) commit(orderRef.current);
    else setOrder(slotsOf(rotationRef.current));
  }, [commit, setOrder]);

  // The game's order changed, or the sheet was opened or closed: show the game's order, drop any draft.
  useEffect(() => {
    endDrag(false);
    setOrder(slotsOf(rotation));
  }, [rotation, open, endDrag, setOrder]);
  useEffect(() => () => { drag.current?.stop(); drag.current = null; }, []);

  const close = () => { endDrag(false); onOpenChange(false); };

  const onGripDown = (e: React.PointerEvent<HTMLButtonElement>, key: string) => {
    if (drag.current) return; // another finger is already dragging
    const startIndex = orderRef.current.findIndex((s) => s.key === key);
    if (startIndex < 0 || !Number.isFinite(e.clientY)) return;
    const row = e.currentTarget.closest('li');
    const pointerId = e.pointerId;
    const d: Drag = { key, pointerId, startY: e.clientY, startIndex, rowPx: row && row.offsetHeight > 0 ? row.offsetHeight + 4 : ROW_PX, stop: () => {} };
    const move = (ev: PointerEvent) => {
      if (drag.current !== d || ev.pointerId !== pointerId || !Number.isFinite(ev.clientY)) return;
      const cur = orderRef.current;
      const from = cur.findIndex((s) => s.key === key);
      const to = Math.max(0, Math.min(cur.length - 1, d.startIndex + Math.round((ev.clientY - d.startY) / d.rowPx)));
      if (from >= 0 && to !== from) setOrder(moveItem(cur, from, to));
    };
    const up = (ev: PointerEvent) => { if (drag.current === d && ev.pointerId === pointerId) endDrag(true); };
    const cancel = (ev: PointerEvent) => { if (drag.current === d && ev.pointerId === pointerId) endDrag(false); };
    // On the window, so the finger can leave the grip (and the list can redraw under it) without losing the drag.
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    d.stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
    };
    drag.current = d;
    setDragKey(key);
    try { e.currentTarget.setPointerCapture?.(pointerId); } catch { /* the window listeners carry the drag */ }
  };

  const nudge = (index: number, by: number) => {
    if (drag.current) return;
    commit(moveItem(orderRef.current, index, index + by));
  };
  const runNow = (index: number) => {
    if (drag.current) return; // the list is a draft while a finger drags: its places are not the game's
    onRunNow(index);
    close();
  };

  return (
    <Sheet open={open} onOpenChange={(o) => { if (o) onOpenChange(true); else close(); }}>
      <SheetContent side="bottom" className="flex max-h-[88dvh] flex-col gap-2 rounded-t-xl px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-4" data-testid="rotation-sheet">
        <SheetHeader className="space-y-0.5 text-left">
          <SheetTitle className="text-base">Plays in order{planName ? `: ${planName}` : ''}</SheetTitle>
          <SheetDescription className="text-xs">
            Drag a play by its grip, or tap the arrows. Tap a play to run it now. Today's order only: the saved game plan is not changed.
          </SheetDescription>
        </SheetHeader>

        {order.length === 0 ? (
          <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground" data-testid="rotation-empty">No plays picked yet.</p>
        ) : (
          <ol className="min-h-0 flex-1 space-y-1 overflow-y-auto" data-testid="rotation-list">
            {order.map((slot, i) => {
              const p = slot.play;
              const up = slot.from === upIndex;
              return (
                <li
                  key={slot.key}
                  className={cn(
                    'flex items-center gap-1 rounded-lg border bg-card pr-1',
                    up && 'border-primary bg-primary/10',
                    dragKey === slot.key && 'relative z-10 shadow-lg ring-2 ring-primary',
                  )}
                  data-testid="rotation-row"
                  data-play-id={p.id}
                  data-up={up ? 'true' : 'false'}
                >
                  <button
                    type="button"
                    className="flex h-12 w-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-l-lg text-muted-foreground active:cursor-grabbing"
                    aria-label={`Drag ${p.name} to another place`}
                    onPointerDown={(e) => onGripDown(e, slot.key)}
                    onLostPointerCapture={(e) => { if (drag.current?.pointerId === e.pointerId) endDrag(false); }}
                    data-testid="rotation-grip"
                  >
                    <GripVertical className="h-5 w-5" aria-hidden />
                  </button>
                  <button
                    type="button"
                    className="flex min-h-12 min-w-0 flex-1 items-center gap-2 text-left"
                    onClick={() => runNow(i)}
                    aria-label={up ? `${p.name}, up now` : `Run ${p.name} now`}
                    data-testid="rotation-run"
                  >
                    <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-full border font-mono text-xs', up && 'border-primary bg-primary text-primary-foreground')}>{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{p.name}</span>
                    {up && <span className="shrink-0 rounded bg-primary px-1.5 py-0.5 text-[10px] font-bold uppercase text-primary-foreground">Up now</span>}
                  </button>
                  <Button type="button" variant="ghost" className="h-11 w-11 shrink-0 p-0" onClick={() => nudge(i, -1)} disabled={i === 0} aria-label={`Move ${p.name} earlier`} data-testid="rotation-up">
                    <ArrowUp className="h-5 w-5" aria-hidden />
                  </Button>
                  <Button type="button" variant="ghost" className="h-11 w-11 shrink-0 p-0" onClick={() => nudge(i, 1)} disabled={i === order.length - 1} aria-label={`Move ${p.name} later`} data-testid="rotation-down">
                    <ArrowDown className="h-5 w-5" aria-hidden />
                  </Button>
                </li>
              );
            })}
          </ol>
        )}

        <div className="grid shrink-0 grid-cols-2 gap-2">
          <Button type="button" variant="outline" className="min-h-11 gap-1.5 text-sm" onClick={() => { close(); onChangePlays(); }} data-testid="rotation-change-plays">
            <ListPlus className="h-4 w-4" aria-hidden /> Add or load plays
          </Button>
          <Button type="button" className="min-h-11 text-sm" onClick={close} data-testid="rotation-done">Done</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

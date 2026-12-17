import { captionIndex } from '@/lib/drillCaptions';
import { cn } from '@/lib/utils';

/**
 * Step captions over the drills board while the animation plays: each caption appears when the
 * animation reaches its share of the timeline. Hidden when the board is at rest (progress 1).
 */
export function DrillCaptions({ captions, progress, className }: { captions: string[]; progress: number; className?: string }) {
  const idx = captionIndex(captions.length, progress);
  if (idx < 0) return null;
  return (
    <div
      className={cn('pointer-events-none absolute inset-x-2 bottom-2 z-10 flex flex-col items-center gap-1', className)}
      data-testid="drill-captions"
    >
      <p
        key={idx}
        role="status"
        aria-live="polite"
        data-testid="drill-caption"
        className="max-w-full rounded-lg bg-black/80 px-3 py-2 text-center text-base font-semibold leading-tight text-white shadow-lg"
      >
        <span className="mr-1 text-white/70">{idx + 1}/{captions.length}</span>
        {captions[idx]}
      </p>
      <div className="flex gap-1" aria-hidden="true">
        {captions.map((c, i) => <span key={`${i}-${c}`} className={cn('h-1.5 w-5 rounded-full', i === idx ? 'bg-white' : 'bg-white/40')} />)}
      </div>
    </div>
  );
}

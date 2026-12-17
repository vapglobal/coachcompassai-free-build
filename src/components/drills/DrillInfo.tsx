import { ExternalLink } from 'lucide-react';
import { skillLabel } from '@/lib/drillCatalog';
import type { CatalogDrill } from '@/lib/drillCatalogTypes';

/** Plain read-only view of a drill's text: goal, gear, steps and coaching points. */
export function DrillInfo({ drill }: { drill: CatalogDrill }) {
  return (
    <div className="space-y-3 text-sm" data-testid="drill-info">
      {drill.explanation && <p>{drill.explanation}</p>}
      <p><span className="font-semibold">Goal:</span> {drill.goal}</p>
      <p><span className="font-semibold">Time and reps:</span> {drill.minutes} min - {drill.reps}</p>
      <p><span className="font-semibold">Skill:</span> {skillLabel(drill.skill)}</p>
      <p><span className="font-semibold">Equipment:</span> {drill.equipment.length > 0 ? drill.equipment.join(', ') : 'none'}</p>
      <section>
        <h4 className="mb-1 font-semibold">Steps</h4>
        <ol className="list-decimal space-y-1 pl-5">{drill.steps.map((s, i) => <li key={`${i}-${s}`}>{s}</li>)}</ol>
      </section>
      <section>
        <h4 className="mb-1 font-semibold">Coaching points</h4>
        <ul className="list-disc space-y-1 pl-5">{drill.coachingPoints.map((s, i) => <li key={`${i}-${s}`}>{s}</li>)}</ul>
      </section>
      {drill.source && (
        <a href={drill.source.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 text-primary underline">
          {drill.source.label} <ExternalLink className="h-3 w-3" />
        </a>
      )}
    </div>
  );
}

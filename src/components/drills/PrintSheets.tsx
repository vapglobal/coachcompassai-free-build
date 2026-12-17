import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Button } from '@/components/ui/button';
import {
  ageLabel, equipmentLabel, equipmentTags, levelLabel, skillLabel, sportLabel,
} from '@/lib/drillCatalog';
import type { CatalogDrill } from '@/lib/drillCatalogTypes';
import { drillFocus, focusToViewBox, type Drill, type DrillObject } from '@/lib/drills';
import { formatMinutes, minutesBySkill, planTotalMinutes, startOffsets, type PracticePlan } from '@/lib/practicePlans';
import { BLOCK_SKILLS } from '@/lib/drillCatalogTypes';
import { buildPrintMeta, drillTraceId, planTraceId, printMetaParts, type PrintMeta } from '@/lib/printMeta';
import { getActiveTeamContext, subscribeActiveTeamContext, type ActiveTeamContext } from '@/lib/teamIdentityActive';
import { printAccent } from '@/lib/teamIdentityTheme';

/* ------------------------------------------------------------------ print job state */
export type PrintJob =
  | { kind: 'tearsheets'; drills: CatalogDrill[] }
  | { kind: 'plan'; plan: PracticePlan; catalog: CatalogDrill[] };

export function usePrintJob() {
  const [job, setJob] = useState<PrintJob | null>(null);
  const printTearsheets = useCallback((drills: CatalogDrill[]) => setJob({ kind: 'tearsheets', drills }), []);
  const printPlan = useCallback((plan: PracticePlan, catalog: CatalogDrill[]) => setJob({ kind: 'plan', plan, catalog }), []);
  const close = useCallback(() => setJob(null), []);
  return { job, printTearsheets, printPlan, close };
}

/* ------------------------------------------------------------------ diagram */
const INK = '#111111';

function Equipment({ obj }: { obj: DrillObject }) {
  const rot = obj.rotation ?? 0;
  return (
    <g transform={`translate(${obj.x} ${obj.y})${rot ? ` rotate(${rot})` : ''}`} fill="none" stroke={INK} strokeWidth="0.7">
      {obj.type === 'cone' && <polygon points="0,-3.4 2.8,2.6 -2.8,2.6" fill="#FFFFFF" />}
      {obj.type === 'ladder' && (
        <>
          <rect x="-2.8" y="-9" width="5.6" height="18" />
          {Array.from({ length: 7 }, (_, i) => <line key={i} x1="-2.8" y1={-9 + (i + 1) * 2.25} x2="2.8" y2={-9 + (i + 1) * 2.25} />)}
        </>
      )}
      {obj.type === 'dot' && <circle r="2.2" fill="#FFFFFF" />}
      {obj.type === 'flag' && (
        <>
          <line x1="0" y1="3.2" x2="0" y2="-5" />
          <polygon points="0,-5 4.6,-3.4 0,-1.8" fill={INK} />
        </>
      )}
      {obj.type === 'hurdle' && (
        <>
          <line x1="-4.8" y1="0" x2="4.8" y2="0" strokeWidth="1.2" />
          <line x1="-4.8" y1="0" x2="-4.8" y2="2.6" />
          <line x1="4.8" y1="0" x2="4.8" y2="2.6" />
        </>
      )}
      {obj.type === 'ball' && <ellipse rx="3" ry="1.9" fill="#FFFFFF" transform="rotate(-30)" />}
      {obj.type === 'coach' && (
        <>
          <circle r="3.2" fill="#FFFFFF" />
          <text textAnchor="middle" dy="1.3" fill={INK} stroke="none" fontSize="3.6" fontWeight="bold">C</text>
        </>
      )}
    </g>
  );
}

/** Black-and-white setup diagram drawn from a drill's board layout. */
export function DrillDiagram({ drill, className }: { drill: Drill; className?: string }) {
  const focus = drillFocus(drill);
  const scale = Math.max(0.8, Math.min(1.6, 100 / focus.w));
  return (
    <svg
      viewBox={focusToViewBox(focus)}
      className={className}
      role="img"
      aria-label={`Setup diagram for ${drill.name}`}
      data-testid="drill-diagram"
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <marker id={`arrow-${drill.id}`} viewBox="0 0 6 6" refX="5" refY="3" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
          <path d="M0,0 L6,3 L0,6 z" fill={INK} />
        </marker>
      </defs>
      <rect x={focus.x} y={focus.y} width={focus.w} height={focus.h} fill="#FFFFFF" stroke={INK} strokeWidth="0.6" />
      {drill.paths.map((p) => (
        <polyline
          key={p.player}
          points={p.points.map((pt) => `${pt.x},${pt.y}`).join(' ')}
          fill="none"
          stroke={INK}
          strokeWidth={0.8 * scale / 1.2}
          strokeDasharray="2.4 1.6"
          strokeLinejoin="round"
          markerEnd={`url(#arrow-${drill.id})`}
        />
      ))}
      <g transform={`translate(0 0)`}>
        {drill.objects.map((o) => <Equipment key={o.id} obj={o} />)}
      </g>
      {drill.players.map((p) => (
        <g key={p.id} transform={`translate(${p.x} ${p.y})`}>
          <circle r={3.6} fill="#FFFFFF" stroke={INK} strokeWidth="0.8" />
          <text textAnchor="middle" dy="1.3" fill={INK} fontSize={p.id.length > 2 ? 2.6 : 3.4} fontWeight="bold">{p.id}</text>
        </g>
      ))}
    </svg>
  );
}

/* ------------------------------------------------------------------ branding on every sheet */
/** Who and what a sheet is for: team, coach, time printed, app version and trace ID, plus the team's look. */
export interface PrintBrand {
  meta: PrintMeta;
  teamName: string;
  logoUrl: string | null;
  /** The team colour, already safe on white paper. Used for thin rules only. */
  accent: string;
}

export type PrintAudience = 'coach' | 'parent';
export interface SheetPosition { index: number; total: number }

/** The app's public footer wording (see PoweredByFooter). */
const POWERED_BY = 'powered by engineware.ai';

export function buildPrintBrand(traceId: string, ctx: ActiveTeamContext = getActiveTeamContext(), now?: Date): PrintBrand {
  return {
    meta: buildPrintMeta({ teamName: ctx.teamName, coachName: ctx.coachName, traceId, now }),
    teamName: ctx.teamName || ctx.identity.displayName,
    logoUrl: ctx.identity.logoUrl,
    accent: printAccent(ctx.identity),
  };
}

function SheetHead({ brand, title, subtitle }: { brand: PrintBrand; title: string; subtitle: string }) {
  return (
    <header className="cc-sheet-head">
      <div className="cc-brandbar">
        <div className="cc-team" data-testid="print-team">
          {brand.logoUrl && <img src={brand.logoUrl} alt="" className="cc-logo" />}
          {brand.teamName && <span className="cc-team-name">{brand.teamName}</span>}
        </div>
        <span className="cc-wordmark" data-testid="print-wordmark">CoachCompass</span>
      </div>
      <div className="cc-rule" />
      <div className="cc-titlebar">
        <div className="cc-title">
          <h2>{title}</h2>
          <p className="cc-meta">{subtitle}</p>
        </div>
        <div className="cc-trace" data-testid="print-trace">
          <QRCodeSVG value={brand.meta.traceId} size={48} level="M" marginSize={0} bgColor="#FFFFFF" fgColor="#000000" title="Trace ID" />
          <p>
            <b>Trace ID {brand.meta.traceShort}</b>
            <span className="cc-trace-full">{brand.meta.traceId}</span>
            <span>Quote this code if a sheet looks wrong.</span>
          </p>
        </div>
      </div>
      <p className="cc-metaline" data-testid="print-meta">
        {printMetaParts(brand.meta).map((part) => (
          <span key={part.label}><b>{part.label}:</b> {part.value}</span>
        ))}
      </p>
    </header>
  );
}

function NoteLines({ count }: { count: number }) {
  return (
    <div className="cc-lines" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => <span key={i} />)}
    </div>
  );
}

function SheetFoot({ brand, sheet }: { brand: PrintBrand; sheet: SheetPosition }) {
  return (
    <footer className="cc-foot" data-testid="print-footer">
      <span className="cc-foot-brand">CoachCompass</span>
      <span>Sheet {sheet.index} of {sheet.total}</span>
      <span className="cc-foot-powered">{POWERED_BY}</span>
    </footer>
  );
}

const ONE_SHEET: SheetPosition = { index: 1, total: 1 };
const accentStyle = (brand: PrintBrand) => ({ '--cc-accent': brand.accent }) as CSSProperties;

/* ------------------------------------------------------------------ sheets */
export function DrillTearsheet({ drill, brand, sheet = ONE_SHEET }: { drill: CatalogDrill; brand?: PrintBrand; sheet?: SheetPosition }) {
  const b = brand ?? buildPrintBrand(drillTraceId(drill.id));
  const gear = drill.equipment.length > 0 ? drill.equipment.map((e) => e).join(', ') : equipmentLabel(equipmentTags(drill)[0]);
  return (
    <article className="cc-sheet" data-testid="tearsheet" data-drill-id={drill.id} style={accentStyle(b)}>
      <SheetHead
        brand={b}
        title={drill.name}
        subtitle={`${sportLabel(drill.sport)} - ${skillLabel(drill.skill)} - ${ageLabel(drill.ageBand)} - ${levelLabel(drill.level)}`}
      />
      <div className="cc-grid">
        <div>
          <p><strong>Goal:</strong> {drill.goal}</p>
          <p><strong>Time:</strong> {drill.minutes} min</p>
          <p><strong>Reps:</strong> {drill.reps}</p>
          <p><strong>Equipment:</strong> {gear}</p>
        </div>
        {drill.layout && (
          <div className="cc-diagram">
            <DrillDiagram drill={drill.layout} />
            <p className="cc-legend">Letters are players. Dashed lines show where they run.</p>
          </div>
        )}
      </div>
      <h3>Steps</h3>
      <ol>{drill.steps.map((s, i) => <li key={`${i}-${s}`}>{s}</li>)}</ol>
      <h3>Coaching points</h3>
      <ul>{drill.coachingPoints.map((s, i) => <li key={`${i}-${s}`}>{s}</li>)}</ul>
      <div className="cc-block">
        <h3>Coach notes</h3>
        <NoteLines count={4} />
      </div>
      <SheetFoot brand={b} sheet={sheet} />
    </article>
  );
}

export function PracticePlanSheet({
  plan, catalog, brand, sheet = ONE_SHEET, audience = 'coach',
}: {
  plan: PracticePlan;
  catalog: CatalogDrill[];
  brand?: PrintBrand;
  sheet?: SheetPosition;
  /** The parent copy leaves out the coach's notes, the tick boxes and the write-in column. */
  audience?: PrintAudience;
}) {
  const b = brand ?? buildPrintBrand(planTraceId(plan));
  const coach = audience === 'coach';
  const total = planTotalMinutes(plan.items);
  const offsets = startOffsets(plan.items);
  const by = minutesBySkill(plan.items);
  const focus = Object.entries(by).filter(([k]) => !BLOCK_SKILLS.includes(k as never)).sort((a, b2) => b2[1] - a[1]);
  return (
    <article className="cc-sheet" data-testid="plan-sheet" data-audience={audience} data-trace-id={b.meta.traceId} style={accentStyle(b)}>
      <SheetHead
        brand={b}
        title={`${coach ? 'Practice plan' : 'Practice plan for families'}: ${plan.name}`}
        subtitle={`${sportLabel(plan.sport)} - ${plan.items.length} drills - ${formatMinutes(total)} total`}
      />
      <p className="cc-line cc-fill">
        <span><strong>Date:</strong> <i /></span>
        <span><strong>Start time:</strong> <i /></span>
        <span><strong>Field:</strong> <i /></span>
      </p>
      <table className="cc-table">
        <thead>
          <tr>
            <th className="cc-col-start">Start</th><th>Drill</th><th className="cc-col-skill">Skill</th><th className="cc-col-min">Min</th>
            {coach && <th className="cc-col-done">Done</th>}
            {coach && <th className="cc-col-notes">Notes</th>}
          </tr>
        </thead>
        <tbody>
          {plan.items.map((i, idx) => {
            const d = catalog.find((c) => c.id === i.drillId);
            return (
              <tr key={i.uid}>
                <td>{offsets[idx]}</td>
                <td><strong>{i.name}</strong>{d ? <span className="cc-sub"> - {d.goal}</span> : null}</td>
                <td>{skillLabel(i.skill)}</td>
                <td>{i.minutes}</td>
                {coach && <td className="cc-box"><span className="cc-check" role="img" aria-label="Tick box" /></td>}
                {coach && <td aria-label="Space for notes" />}
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={2}><strong>Total time</strong></td>
            <td colSpan={coach ? 4 : 2}><strong>{total} min ({formatMinutes(total)})</strong></td>
          </tr>
        </tfoot>
      </table>
      {coach && focus.length > 0 && (
        <p className="cc-line"><strong>Skill minutes:</strong> {focus.map(([k, v]) => `${skillLabel(k)} ${v}`).join(', ')}</p>
      )}
      {coach ? (
        <div className="cc-block">
          <h3>Notes</h3>
          {plan.notes.trim() && <p className="cc-notes">{plan.notes}</p>}
          <NoteLines count={plan.notes.trim() ? 4 : 5} />
        </div>
      ) : (
        <div className="cc-block">
          <h3>What to bring</h3>
          <NoteLines count={4} />
        </div>
      )}
      <SheetFoot brand={b} sheet={sheet} />
    </article>
  );
}

/* ------------------------------------------------------------------ preview + print */
/*
 * Ink-saving rules: white paper, black text, thin rules, outlined boxes, no filled bands. The team colour
 * appears only as thin lines (borders print even when "background graphics" is off, and they come out as a
 * grey line on a black-and-white printer). No page size is set, so US Letter and A4 both work.
 * Browsers that support page margin boxes (Chromium) print the footer and "Page X of Y" on every page;
 * others fall back to the footer at the end of each sheet.
 */
const PRINT_CSS = `
.cc-print-overlay{position:fixed;inset:0;z-index:200;background:#e5e7eb;overflow:auto;pointer-events:auto;-webkit-overflow-scrolling:touch}
.cc-toolbar{position:sticky;top:0;z-index:2;display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:8px 12px;background:#111;color:#fff}
.cc-toolbar h1{font-size:16px;margin:0;flex:1;min-width:120px;overflow-wrap:anywhere}
.cc-audience{display:inline-flex;border:1px solid #fff;border-radius:6px;overflow:hidden}
.cc-audience button{min-height:44px;padding:0 12px;font-size:14px;font-weight:600;color:#fff;background:transparent;border:0;cursor:pointer}
.cc-audience button[aria-pressed="true"]{background:#fff;color:#000}
.cc-pages{padding:12px;display:flex;flex-direction:column;gap:16px;align-items:center}
.cc-sheet{--cc-accent:#111;background:#fff;color:#000;width:100%;max-width:8.5in;padding:.4in .5in;border:1px solid #9ca3af;box-shadow:0 2px 8px rgba(0,0,0,.2);font:14px/1.45 Arial,Helvetica,sans-serif;position:relative;box-sizing:border-box;overflow-wrap:break-word}
.cc-sheet *{box-sizing:border-box}
.cc-brandbar{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:34px}
.cc-team{display:flex;align-items:center;gap:8px;min-width:0}
.cc-logo{height:34px;width:auto;max-width:90px;object-fit:contain;display:block}
.cc-team-name{font-size:17px;font-weight:700;letter-spacing:.01em}
.cc-wordmark{font-size:13px;font-weight:700;letter-spacing:.04em;white-space:nowrap}
.cc-rule{border-top:2px solid var(--cc-accent);margin:5px 0 10px}
.cc-sheet h2{font-size:22px;line-height:1.2;margin:0 0 2px;font-weight:700}
.cc-sheet h3{font-size:15px;margin:14px 0 4px;border-bottom:1px solid #000;padding-bottom:2px;font-weight:700;break-after:avoid;page-break-after:avoid}
.cc-sheet p{margin:3px 0}
.cc-sheet ol,.cc-sheet ul{margin:4px 0 0;padding-left:22px}
.cc-sheet ol{list-style:decimal}
.cc-sheet ul{list-style:disc}
.cc-sheet li{margin:2px 0;break-inside:avoid;page-break-inside:avoid}
.cc-meta{color:#333;font-size:13px}
.cc-metaline{display:flex;flex-wrap:wrap;gap:2px 14px;font-size:10.5px;color:#444;border-top:1px solid #bbb;border-bottom:1px solid #bbb;padding:3px 0;margin:6px 0 8px !important}
.cc-metaline b{font-weight:700;color:#000}
.cc-grid{display:grid;grid-template-columns:1fr 200px;gap:16px;align-items:start;margin-top:8px;break-inside:avoid;page-break-inside:avoid}
.cc-diagram svg{width:100%;height:auto;max-height:280px;display:block}
.cc-legend{font-size:11px;color:#333}
.cc-fill{display:flex;flex-wrap:wrap;gap:6px 18px}
.cc-fill span{display:flex;align-items:flex-end;gap:6px;flex:1 1 150px}
.cc-fill i{flex:1;border-bottom:1px solid #000;min-width:70px;height:18px}
.cc-table{width:100%;border-collapse:collapse;margin-top:8px}
.cc-table th,.cc-table td{border:1px solid #777;padding:6px 6px;text-align:left;vertical-align:top}
.cc-table th{font-size:12px;border-bottom:2px solid var(--cc-accent)}
.cc-table tr{break-inside:avoid;page-break-inside:avoid}
.cc-table tbody td{height:34px}
.cc-col-start{width:48px}.cc-col-skill{width:92px}.cc-col-min{width:40px}.cc-col-done{width:46px}.cc-col-notes{width:28%}
.cc-sub{color:#333;font-size:12px}
.cc-box{text-align:center;white-space:nowrap}
.cc-check{display:inline-block;width:14px;height:14px;border:1.2px solid #000;border-radius:2px;vertical-align:middle}
.cc-block{break-before:auto}
.cc-lines span{display:block;border-bottom:1px solid #555;height:28px;break-inside:avoid;page-break-inside:avoid}
.cc-notes{white-space:pre-wrap}
.cc-titlebar{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:8px 16px}
.cc-title{flex:1 1 260px;min-width:0}
.cc-trace{display:flex;align-items:center;gap:8px;flex:none;break-inside:avoid;page-break-inside:avoid}
.cc-trace svg{flex:none;display:block}
.cc-trace p{margin:0;font-size:9.5px;line-height:1.35;color:#444}
.cc-trace b{font-size:11px;color:#000}
.cc-trace span{display:block}
.cc-trace-full{font-family:"Courier New",Courier,monospace}
.cc-foot{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-top:16px;padding-top:5px;border-top:1px solid #777;font-size:10.5px;color:#444;break-inside:avoid;page-break-inside:avoid}
.cc-foot-brand{font-weight:700;color:#000}
.cc-foot-powered{font-style:italic;color:#777}
@media (max-width:560px){
  .cc-sheet{padding:.3in .2in}
  .cc-grid{grid-template-columns:1fr}
  .cc-table{font-size:12.5px}
  .cc-col-start,.cc-col-skill,.cc-col-min,.cc-col-done{width:auto}
  .cc-col-notes{width:16%}
  .cc-table th,.cc-table td{padding:5px 4px}
}
@media print{
  body > *:not(#cc-print-root){display:none !important}
  html,body{background:#fff !important;height:auto !important;overflow:visible !important}
  #cc-print-root,.cc-print-overlay{position:static !important;overflow:visible !important;background:#fff !important;display:block !important}
  .cc-no-print{display:none !important}
  .cc-pages{padding:0;gap:0;display:block}
  .cc-sheet{max-width:none;width:auto;border:0;box-shadow:none;padding:0;margin:0;font-size:11pt;break-after:page;page-break-after:always}
  .cc-sheet:last-child{break-after:auto;page-break-after:auto}
  .cc-grid{grid-template-columns:1fr 200px}
  .cc-table{font-size:inherit}
  .cc-col-start{width:48px}.cc-col-skill{width:92px}.cc-col-min{width:40px}.cc-col-done{width:46px}.cc-col-notes{width:28%}
  .cc-table thead{display:table-header-group}
  @page{margin:12mm 12mm 16mm}
}`;

/**
 * The traditional footer in the page margin, on every page: CoachCompass left, "Page X of Y" centre,
 * powered-by right. Added only where the browser supports page margin boxes; the footer at the end of
 * each sheet is then hidden so it does not print twice.
 */
export const PAGE_FOOTER_CSS = `
@media print{
  .cc-foot{display:none}
  @page{
    @bottom-left{content:"CoachCompass";font:bold 8pt Arial,Helvetica,sans-serif;color:#000}
    @bottom-center{content:"Page " counter(page) " of " counter(pages);font:8pt Arial,Helvetica,sans-serif;color:#444}
    @bottom-right{content:"${POWERED_BY}";font:italic 8pt Arial,Helvetica,sans-serif;color:#777}
  }
}`;

function printRoot(): HTMLElement {
  let el = document.getElementById('cc-print-root');
  if (!el) {
    el = document.createElement('div');
    el.id = 'cc-print-root';
    document.body.appendChild(el);
  }
  return el;
}

/** True where the browser can print a footer and page numbers in the page margin (Chromium 131 and later). */
const hasMarginBoxes = (): boolean => typeof window !== 'undefined' && 'CSSMarginRule' in window;

/** Full-screen preview of the sheets with a Print button; the browser print path does the rest. */
export function PrintPreview({ job, onClose }: { job: PrintJob | null; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const [audience, setAudience] = useState<PrintAudience>('coach');
  const ctx = useSyncExternalStore(subscribeActiveTeamContext, getActiveTeamContext, getActiveTeamContext);
  // One timestamp per preview, so every sheet in a job says the same time.
  const printedAt = useMemo(() => new Date(), [job]); // eslint-disable-line react-hooks/exhaustive-deps

  const title = !job ? '' : job.kind === 'tearsheets'
    ? `Drill tearsheets (${job.drills.length})`
    : `Practice plan: ${job.plan.name}`;

  useEffect(() => {
    if (!job) return undefined;
    setAudience('coach');
    const prev = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    // The browser uses the page title as the PDF file name and its own header.
    const prevTitle = document.title;
    document.title = [title, ctx.teamName, 'CoachCompass'].filter(Boolean).join(' - ');
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.title = prevTitle;
      prev?.focus?.();
    };
  }, [job, onClose]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!job) return null;
  const body: ReactNode = job.kind === 'tearsheets'
    ? job.drills.map((d, i) => (
      <DrillTearsheet
        key={d.id}
        drill={d}
        brand={buildPrintBrand(drillTraceId(d.id), ctx, printedAt)}
        sheet={{ index: i + 1, total: job.drills.length }}
      />
    ))
    : <PracticePlanSheet plan={job.plan} catalog={job.catalog} brand={buildPrintBrand(planTraceId(job.plan), ctx, printedAt)} audience={audience} />;

  return createPortal(
    <div className="cc-print-overlay" role="dialog" aria-modal="true" aria-label={title} data-testid="print-preview">
      <style>{PRINT_CSS}</style>
      {hasMarginBoxes() && <style data-testid="print-page-footer">{PAGE_FOOTER_CSS}</style>}
      <div className="cc-toolbar cc-no-print">
        <h1>{title}</h1>
        {job.kind === 'plan' && (
          <div className="cc-audience" role="group" aria-label="Who this copy is for">
            <button type="button" aria-pressed={audience === 'coach'} onClick={() => setAudience('coach')} data-testid="print-audience-coach">Coach copy</button>
            <button type="button" aria-pressed={audience === 'parent'} onClick={() => setAudience('parent')} data-testid="print-audience-parent">Parent copy</button>
          </div>
        )}
        <Button type="button" className="h-11 gap-2 bg-white text-black hover:bg-gray-200" onClick={() => window.print()} data-testid="print-now">
          <Printer className="h-5 w-5" /> Print
        </Button>
        <Button ref={closeRef} type="button" variant="outline" className="h-11 gap-2 border-white bg-transparent text-white hover:bg-white/20 hover:text-white" onClick={onClose} aria-label="Close print preview">
          <X className="h-5 w-5" /> Close
        </Button>
      </div>
      <div className="cc-pages">{body}</div>
    </div>,
    printRoot(),
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown, ArrowUp, ClipboardList, Copy, GripVertical, Minus, Plus, Printer, Save, Trash2, Wand2, X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DrillBrowser } from './DrillBrowser';
import { PlanTierLabel } from './PlanTierLabel';
import { RuleReminders } from '@/components/leagues/RuleReminders';
import { skillLabel, sportLabel } from '@/lib/drillCatalog';
import { SPORTS, type CatalogDrill, type SkillId, type SportId } from '@/lib/drillCatalogTypes';
import {
  FEATURE_TIERS, WEIGHT_DEFAULT, WEIGHT_MAX, WEIGHT_MIN, applySuggestion, clampMinutes, copyPlan, emptyPlan, formatMinutes,
  insertByStructure, itemFromDrill, moveItem, planTotalMinutes, prebuiltPlansFor, removeItem, setItemMinutes, skillBalance,
  suggestAdjustments, weightOf, weightableSkills, type PracticePlan,
} from '@/lib/practicePlans';
import { usePracticePlans } from '@/hooks/usePracticePlans';
import { GoogleDocsPlanButton } from '@/components/integrations/GoogleDocsPlanButton';
import { cn } from '@/lib/utils';

const asSport = (s?: string | null): SportId => (SPORTS.some((x) => x.id === s) ? (s as SportId) : 'flag_football');

/* ------------------------------------------------------------------ plan cards */
function PlanCards({
  plan, onChange,
}: {
  plan: PracticePlan;
  onChange: (items: PracticePlan['items']) => void;
}) {
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const items = plan.items;

  const drop = (to: number) => {
    if (dragFrom !== null) onChange(moveItem(items, dragFrom, to));
    setDragFrom(null);
    setDragOver(null);
  };

  if (items.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground" data-testid="plan-empty">
        No drills yet. Pick drills on the left and tap Add to plan, or start from a pre-built plan.
      </p>
    );
  }

  return (
    <ol className="space-y-2" data-testid="plan-cards" aria-label="Plan drills in order">
      {items.map((item, idx) => (
        <li
          key={item.uid}
          data-testid={`plan-card-${idx}`}
          data-drill-id={item.drillId}
          onDragOver={(e) => { if (dragFrom !== null) { e.preventDefault(); setDragOver(idx); } }}
          onDrop={(e) => { e.preventDefault(); drop(idx); }}
          className={cn(
            'rounded-lg border bg-card p-2 transition-colors',
            dragFrom === idx && 'opacity-50',
            dragOver === idx && dragFrom !== null && dragFrom !== idx && 'border-primary ring-2 ring-primary/40',
          )}
        >
          <div className="flex items-center gap-1">
            <div
              draggable
              role="button"
              tabIndex={-1}
              aria-label={`Drag ${item.name} to reorder`}
              data-testid={`plan-handle-${idx}`}
              onDragStart={(e) => {
                setDragFrom(idx);
                e.dataTransfer.effectAllowed = 'move';
                try { e.dataTransfer.setData('text/plain', item.uid); } catch { /* ignore */ }
                const li = (e.currentTarget as HTMLElement).closest('li');
                if (li && e.dataTransfer.setDragImage) e.dataTransfer.setDragImage(li, 16, 16);
              }}
              onDragEnd={() => { setDragFrom(null); setDragOver(null); }}
              className="flex h-11 w-11 shrink-0 cursor-grab items-center justify-center text-muted-foreground active:cursor-grabbing"
            >
              <GripVertical className="h-5 w-5" aria-hidden />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold"><span className="mr-1 text-muted-foreground">{idx + 1}.</span>{item.name}</div>
              <div className="text-xs text-muted-foreground">{skillLabel(item.skill)}</div>
            </div>
            <div className="flex shrink-0 flex-col">
              <Button type="button" variant="ghost" className="h-11 w-11 p-0" disabled={idx === 0} aria-label={`Move ${item.name} up`} data-testid={`plan-up-${idx}`} onClick={() => onChange(moveItem(items, idx, idx - 1))}>
                <ArrowUp className="h-5 w-5" />
              </Button>
            </div>
            <Button type="button" variant="ghost" className="h-11 w-11 shrink-0 p-0" disabled={idx === items.length - 1} aria-label={`Move ${item.name} down`} data-testid={`plan-down-${idx}`} onClick={() => onChange(moveItem(items, idx, idx + 1))}>
              <ArrowDown className="h-5 w-5" />
            </Button>
            <Button type="button" variant="ghost" className="h-11 w-11 shrink-0 p-0 text-destructive" aria-label={`Remove ${item.name}`} data-testid={`plan-remove-${idx}`} onClick={() => onChange(removeItem(items, item.uid))}>
              <Trash2 className="h-5 w-5" />
            </Button>
          </div>
          <div className="mt-1 flex items-center gap-1 pl-11">
            <Button type="button" variant="outline" className="h-11 w-11 p-0" aria-label={`Less time for ${item.name}`} onClick={() => onChange(setItemMinutes(items, item.uid, item.minutes - 1))}>
              <Minus className="h-4 w-4" />
            </Button>
            <Input
              type="number"
              inputMode="numeric"
              min={3}
              max={60}
              value={item.minutes}
              aria-label={`Minutes for ${item.name}`}
              data-testid={`plan-minutes-${idx}`}
              onChange={(e) => onChange(setItemMinutes(items, item.uid, Number(e.target.value)))}
              className="h-11 w-20 text-center text-base"
            />
            <Button type="button" variant="outline" className="h-11 w-11 p-0" aria-label={`More time for ${item.name}`} onClick={() => onChange(setItemMinutes(items, item.uid, item.minutes + 1))}>
              <Plus className="h-4 w-4" />
            </Button>
            <span className="text-sm text-muted-foreground">min</span>
          </div>
        </li>
      ))}
    </ol>
  );
}

/* ------------------------------------------------------------------ weights */
function WeightsPanel({
  plan, catalog, onChange,
}: {
  plan: PracticePlan;
  catalog: CatalogDrill[];
  onChange: (next: PracticePlan) => void;
}) {
  const skills = useMemo(() => weightableSkills(catalog, plan.sport), [catalog, plan.sport]);
  const rows = skillBalance(plan, skills);
  const suggestions = suggestAdjustments(plan, catalog, skills);

  const setWeight = (skill: SkillId, v: number) => onChange({ ...plan, weights: { ...plan.weights, [skill]: v } });

  return (
    <section className="rounded-lg border p-3" data-testid="weights-panel" aria-labelledby="weights-title">
      <div className="flex flex-wrap items-center gap-2">
        <h3 id="weights-title" className="text-sm font-bold">Skill weights</h3>
        <PlanTierLabel tier={FEATURE_TIERS.weights} />
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Slide a skill up when the team is behind on it and down when they are ahead. The plan shows how many minutes each skill would get, and suggests drills to add or trim.
      </p>
      <ul className="mt-2 space-y-2">
        {rows.map((r) => (
          <li key={r.skill} data-testid={`weight-row-${r.skill}`}>
            <div className="flex items-center justify-between text-sm">
              <label htmlFor={`weight-${r.skill}`} className="font-medium">{skillLabel(r.skill)}</label>
              <span className="text-xs text-muted-foreground">
                {r.active
                  ? `${r.actual} min now, ${r.target} min wanted${r.gap >= 4 ? ' (behind)' : r.gap <= -4 ? ' (ahead)' : ''}`
                  : 'not in this plan'}
              </span>
            </div>
            <input
              id={`weight-${r.skill}`}
              type="range"
              min={WEIGHT_MIN}
              max={WEIGHT_MAX}
              step={1}
              value={weightOf(plan.weights, r.skill)}
              onChange={(e) => setWeight(r.skill, Number(e.target.value))}
              aria-label={`${skillLabel(r.skill)} weight`}
              aria-valuetext={`${weightOf(plan.weights, r.skill)} of ${WEIGHT_MAX}`}
              data-testid={`weight-${r.skill}`}
              className="h-11 w-full cursor-pointer accent-primary"
            />
          </li>
        ))}
      </ul>
      <div className="mt-2 border-t pt-2" data-testid="suggestions">
        <div className="flex items-center justify-between gap-2">
          <h4 className="flex items-center gap-1 text-sm font-semibold"><Wand2 className="h-4 w-4" /> Suggestions</h4>
          {suggestions.length > 1 && (
            <Button
              type="button"
              variant="outline"
              className="h-11"
              data-testid="apply-all-suggestions"
              onClick={() => onChange(suggestions.reduce((p, s) => applySuggestion(p, s, catalog), plan))}
            >
              Apply all
            </Button>
          )}
        </div>
        {suggestions.length === 0 ? (
          <p className="text-xs text-muted-foreground" data-testid="no-suggestions">The plan matches the weights. Move a slider to see suggestions.</p>
        ) : (
          <ul className="mt-1 space-y-1">
            {suggestions.map((s) => (
              <li key={s.id} className="flex items-center gap-2 rounded border p-2 text-sm" data-testid={`suggestion-${s.id}`}>
                <span className="flex-1">{s.text}</span>
                <Button type="button" className="h-11 shrink-0" onClick={() => onChange(applySuggestion(plan, s, catalog))}>
                  {s.kind === 'add' ? 'Add' : s.kind === 'trim' ? 'Trim' : 'Drop'}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ the planner */
export interface PracticePlannerProps {
  open: boolean;
  onClose: () => void;
  catalog: CatalogDrill[];
  defaultSport?: string | null;
  /** Drills picked in a list elsewhere, added when the planner opens. */
  incoming?: CatalogDrill[];
  onIncomingHandled?: () => void;
  onPrintPlan: (plan: PracticePlan, catalog: CatalogDrill[]) => void;
  onPrintTearsheets: (drills: CatalogDrill[]) => void;
}

/** The plan being edited survives closing the planner (until the page is reloaded). */
let draftPlan: PracticePlan | null = null;
export const resetPlannerDraft = (): void => { draftPlan = null; };
/** Makes the planner open on this plan next time (used by the global search). */
export const setPlannerDraft = (plan: PracticePlan): void => { draftPlan = plan; };

export default function PlannerInner({
  onClose, catalog, defaultSport, incoming, onIncomingHandled, onPrintPlan, onPrintTearsheets,
}: PracticePlannerProps) {
  const { plans, save, remove } = usePracticePlans();
  const [plan, setPlan] = useState<PracticePlan>(() => draftPlan ?? emptyPlan(asSport(defaultSport)));
  useEffect(() => { draftPlan = plan; }, [plan]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [tab, setTab] = useState<'pick' | 'plan'>('plan');
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [onClose]);

  const update = useCallback((patch: Partial<PracticePlan>) => setPlan((p) => ({ ...p, ...patch })), []);
  const sport = plan.sport;
  const prebuilt = useMemo(() => prebuiltPlansFor(sport), [sport]);
  const total = planTotalMinutes(plan.items);
  const isSaved = plans.some((p) => p.id === plan.id);

  const addDrills = (drills: CatalogDrill[]) => {
    setPlan((p) => ({ ...p, items: drills.reduce((items, d) => insertByStructure(items, itemFromDrill(d)), p.items) }));
    setSelected(new Set());
    setTab('plan');
  };

  useEffect(() => {
    if (incoming && incoming.length > 0) {
      addDrills(incoming);
      onIncomingHandled?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incoming]);

  const startNew = () => setPlan(emptyPlan(sport));
  const loadPrebuilt = (p: PracticePlan) => setPlan(copyPlan(p));

  const doSave = async () => {
    const name = plan.name.trim() || 'My practice plan';
    const saved = await save({ ...plan, name });
    if (saved) setPlan({ ...saved, name });
  };

  const pickPane = (
    <DrillBrowser
      drills={catalog}
      defaultSport={sport}
      selectedIds={selected}
      onSelectedChange={setSelected}
      onPrintTearsheets={onPrintTearsheets}
      onAddToPlan={addDrills}
      showDetails
      className="h-full min-h-0"
      listClassName="flex-1 overflow-y-auto"
    />
  );

  const builderPane = (
    <div className="space-y-4 p-3" data-testid="plan-builder">
      {/* start from */}
      <section aria-labelledby="start-title" className="space-y-2">
        <h3 id="start-title" className="text-sm font-bold">Start from a {sportLabel(sport)} plan</h3>
        <ul className="grid gap-2 sm:grid-cols-3" data-testid="prebuilt-plans">
          {prebuilt.map((p) => (
            <li key={p.id} className="flex flex-col rounded-lg border p-2" data-testid={`prebuilt-${p.id}`}>
              <div className="text-sm font-semibold leading-tight">{p.name}</div>
              <div className="text-xs text-muted-foreground">{p.items.length} drills - {formatMinutes(planTotalMinutes(p.items))}</div>
              <p className="my-1 flex-1 text-xs">{p.blurb}</p>
              <div className="flex items-center justify-between gap-1">
                <PlanTierLabel tier={p.tier ?? 'free'} />
                <Button type="button" variant="outline" className="ml-auto h-11" onClick={() => loadPrebuilt(p)} data-testid={`use-${p.id}`}>Use this plan</Button>
              </div>
            </li>
          ))}
        </ul>
        {plans.length > 0 && (
          <div data-testid="saved-plans">
            <h4 className="mb-1 text-xs font-semibold uppercase text-muted-foreground">Your saved plans</h4>
            <ul className="space-y-1">
              {plans.map((p) => (
                <li key={p.id} className={cn('flex items-center gap-1 rounded border pl-2', p.id === plan.id && 'border-primary bg-primary/10')} data-testid={`saved-${p.id}`}>
                  <button type="button" className="min-h-11 min-w-0 flex-1 text-left text-sm" onClick={() => setPlan({ ...p })} aria-label={`Open saved plan ${p.name}`}>
                    <span className="font-semibold">{p.name}</span>
                    <span className="ml-1 text-xs text-muted-foreground">{sportLabel(p.sport)} - {formatMinutes(planTotalMinutes(p.items))}</span>
                  </button>
                  <Button type="button" variant="ghost" className="h-11 w-11 p-0" aria-label={`Delete saved plan ${p.name}`} onClick={() => void remove(p.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* League rules the plan should respect (substitutions, flag pulling, contact) */}
      <RuleReminders context={{ surface: 'plan', limit: 3 }} prompt={false} />

      {/* name + sport */}
      <section className="grid gap-2 sm:grid-cols-[1fr_11rem]" aria-label="Plan details">
        <div>
          <label htmlFor="plan-name" className="mb-0.5 block text-xs font-medium text-muted-foreground">Plan name</label>
          <Input id="plan-name" value={plan.name} onChange={(e) => update({ name: e.target.value })} maxLength={80} className="h-11 text-base" data-testid="plan-name" />
        </div>
        <div>
          <span className="mb-0.5 block text-xs font-medium text-muted-foreground">Sport</span>
          <Select value={sport} onValueChange={(v) => setPlan({ ...emptyPlan(v as SportId, plan.name), id: plan.id, notes: plan.notes })}>
            <SelectTrigger className="h-11 text-base md:text-sm" aria-label="Plan sport"><SelectValue /></SelectTrigger>
            <SelectContent>{SPORTS.map((s) => <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </section>

      <PlanCards plan={plan} onChange={(items) => update({ items })} />

      <div className="flex items-center justify-between rounded-lg bg-muted px-3 py-2 text-sm font-semibold" data-testid="plan-total">
        <span>Total time</span>
        <span>{total} min ({formatMinutes(total)})</span>
      </div>

      <WeightsPanel plan={plan} catalog={catalog} onChange={setPlan} />

      <div>
        <label htmlFor="plan-notes" className="mb-0.5 block text-xs font-medium text-muted-foreground">Notes for the printed plan</label>
        <Textarea id="plan-notes" value={plan.notes} onChange={(e) => update({ notes: e.target.value })} maxLength={1000} className="min-h-24 text-base" placeholder="Field, equipment to bring, reminders" />
      </div>

      <div className="flex flex-wrap gap-2 pb-4">
        <Button type="button" className="h-11 gap-2" disabled={plan.items.length === 0} onClick={() => void doSave()} data-testid="save-plan">
          <Save className="h-4 w-4" /> Save plan
        </Button>
        <Button type="button" variant="outline" className="h-11 gap-2" disabled={plan.items.length === 0} onClick={() => onPrintPlan({ ...plan, name: plan.name.trim() || 'My practice plan' }, catalog)} data-testid="print-plan">
          <Printer className="h-4 w-4" /> Print practice plan
        </Button>
        <GoogleDocsPlanButton plan={plan} disabled={!isSaved || plan.items.length === 0} />
        <Button type="button" variant="outline" className="h-11 gap-2" onClick={() => setPlan(copyPlan(plan))} disabled={!isSaved} data-testid="duplicate-plan">
          <Copy className="h-4 w-4" /> Duplicate
        </Button>
        <Button type="button" variant="ghost" className="h-11" onClick={startNew} data-testid="new-plan">New plan</Button>
      </div>
    </div>
  );

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex flex-col bg-background text-foreground"
      style={{ pointerEvents: 'auto' }}
      role="dialog"
      aria-modal="true"
      aria-label="Practice plans"
      data-testid="practice-planner"
    >
      <header className="flex shrink-0 items-center gap-2 border-b px-3 py-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <ClipboardList className="h-5 w-5 text-primary" aria-hidden />
        <h2 className="flex-1 text-base font-bold">Practice plans</h2>
        <Button ref={closeRef} type="button" variant="outline" className="h-11 gap-1" onClick={onClose} aria-label="Close practice plans">
          <X className="h-4 w-4" /> Close
        </Button>
      </header>
      {/* phone and tablet: one pane at a time */}
      <div className="flex shrink-0 gap-2 border-b p-2 lg:hidden" role="tablist" aria-label="Planner panes">
        <Button type="button" role="tab" aria-selected={tab === 'pick'} variant={tab === 'pick' ? 'default' : 'outline'} className="h-11 flex-1" onClick={() => setTab('pick')} data-testid="tab-pick">
          Pick drills
        </Button>
        <Button type="button" role="tab" aria-selected={tab === 'plan'} variant={tab === 'plan' ? 'default' : 'outline'} className="h-11 flex-1" onClick={() => setTab('plan')} data-testid="tab-plan">
          My plan ({plan.items.length})
        </Button>
      </div>
      <div className="grid min-h-0 flex-1 lg:grid-cols-2">
        <div className={cn('min-h-0 overflow-hidden border-r lg:block', tab === 'pick' ? 'block' : 'hidden')}>{pickPane}</div>
        <div className={cn('min-h-0 overflow-y-auto lg:block', tab === 'plan' ? 'block' : 'hidden')}>{builderPane}</div>
      </div>
    </div>,
    document.body,
  );
}

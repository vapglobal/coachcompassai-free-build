import { useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Camera, CheckCircle2, ChevronDown, ClipboardPaste, FileUp, Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { isDemoMode } from '@/lib/demoTeam';
import { invokeAi, notifyAiBlocked } from '@/lib/aiConsent';
import { uploadToCloudinary } from '@/lib/cloudinaryUpload';
import {
  checkContact, contactProgress, formatPhone, isEmail, isPhone, matchRows, parseContactFile, parseContactText,
  type ContactRow,
} from '@/lib/roster/contacts';
import type { PlayerWithAttributes } from '@/types';

interface Draft { name: string; phone: string; email: string }
type Matched = { playerId: string | null; row: ContactRow };

const KEY = 'cc-parent-contacts-open';

/**
 * Parent / guardian contact per player (name + phone + email), with progress ("12 of 18 complete") and fast imports:
 * a CSV or XLSX file, pasted text or a pasted screenshot, or a photo scan (ocr-lineup, contacts mode). Saved as the
 * first row of player_contacts. Contacts stay inside the team (row-level security: coaches of the team only).
 */
export function ParentContactsPanel({ players }: { players: PlayerWithAttributes[] }) {
  const qc = useQueryClient();
  const progress = useMemo(() => contactProgress(players), [players]);
  const [open, setOpen] = useState<boolean>(() => {
    try { const v = localStorage.getItem(KEY); return v === null ? window.innerWidth >= 768 || progress.complete < progress.total : v === '1'; } catch { return true; }
  });
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [importRows, setImportRows] = useState<Matched[] | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);

  const toggle = () => setOpen((o) => { try { localStorage.setItem(KEY, o ? '0' : '1'); } catch { /* private mode */ } return !o; });
  const draftFor = (p: PlayerWithAttributes): Draft => drafts[p.id] ?? {
    name: p.contacts?.[0]?.contact_name ?? '', phone: p.contacts?.[0]?.phone ?? '', email: p.contacts?.[0]?.email ?? '',
  };
  const setDraft = (id: string, patch: Partial<Draft>, p: PlayerWithAttributes) => setDrafts((d) => ({ ...d, [id]: { ...draftFor(p), ...patch } }));

  const upsert = async (p: PlayerWithAttributes, d: Draft) => {
    const row = { contact_name: d.name.trim(), phone: d.phone.trim() ? formatPhone(d.phone) : null, email: d.email.trim().toLowerCase() || null };
    const existing = p.contacts?.[0];
    const { error } = existing
      ? await supabase.from('player_contacts').update(row).eq('id', existing.id)
      : await supabase.from('player_contacts').insert({ ...row, player_id: p.id, contact_order: 1, relationship: 'Parent/Guardian' });
    if (error) throw error;
  };

  const saveOne = async (p: PlayerWithAttributes) => {
    const d = draftFor(p);
    const c = checkContact({ contact_name: d.name, phone: d.phone, email: d.email });
    if (!c.name) { toast.error('Add the parent or guardian name.'); return; }
    if (d.phone && !c.phone) { toast.error('That phone number looks short. Use 10 digits, or + and the country code.'); return; }
    if (d.email && !c.email) { toast.error('That email address looks wrong.'); return; }
    if (isDemoMode()) { toast.info('Demo mode: contacts are not saved.'); return; }
    setSaving(p.id);
    try {
      await upsert(p, d);
      setDrafts((x) => { const n = { ...x }; delete n[p.id]; return n; });
      await qc.invalidateQueries({ queryKey: ['players'] });
      toast.success(c.complete ? 'Contact complete' : 'Saved. Add the missing details when you have them.');
    } catch (e) {
      toast.error(`Could not save: ${(e as Error).message}`);
    } finally {
      setSaving(null);
    }
  };

  const review = (rows: ContactRow[]) => {
    if (rows.length === 0) { toast.error('No contact rows found. Check the file has a header row (Player, Parent, Phone, Email).'); return; }
    setImportRows(matchRows(rows, players));
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    try { review(await parseContactFile(f)); } catch (e) { toast.error((e as Error).message || 'Could not read that file.'); } finally { setBusy(false); if (fileRef.current) fileRef.current.value = ''; }
  };

  const scanImage = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    try {
      const up = await uploadToCloudinary(f, `contacts-${Date.now()}.png`);
      const rosterNames = players.map((p) => ({ name: `${p.name} ${p.last_name ?? ''}`.trim(), jersey: p.jersey_number, id: p.id }));
      const { data, error } = await invokeAi<{ contacts?: ContactRow[] }>('ocr-lineup', 'Contact sheet scan', { body: { imageUrl: up.url, rosterNames, mode: 'contacts' } });
      if (error) throw error;
      const rows = (data?.contacts ?? []).map((r) => ({ player: r.player ?? '', number: String(r.number ?? ''), guardian: r.guardian ?? '', phone: r.phone ?? '', email: r.email ?? '', relationship: r.relationship ?? '' }));
      review(rows);
    } catch (e) {
      if (!notifyAiBlocked(e)) toast.error(`Scan failed: ${(e as Error).message}`);
    } finally {
      setBusy(false);
      if (photoRef.current) photoRef.current.value = '';
    }
  };

  const onPaste = (e: React.ClipboardEvent) => {
    const img = [...e.clipboardData.items].find((i) => i.type.startsWith('image/'));
    if (img) { e.preventDefault(); setPasteOpen(false); void scanImage(img.getAsFile() ?? undefined); }
  };

  const applyImport = async () => {
    if (!importRows) return;
    if (isDemoMode()) { toast.info('Demo mode: contacts are not saved.'); setImportRows(null); return; }
    setBusy(true);
    let ok = 0;
    for (const m of importRows) {
      const p = players.find((x) => x.id === m.playerId);
      if (!p || !m.row.guardian.trim()) continue;
      try {
        await upsert(p, { name: m.row.guardian, phone: isPhone(m.row.phone) ? m.row.phone : '', email: isEmail(m.row.email) ? m.row.email : '' });
        ok += 1;
      } catch { /* counted below */ }
    }
    await qc.invalidateQueries({ queryKey: ['players'] });
    setBusy(false);
    setImportRows(null);
    toast.success(`Saved ${ok} of ${importRows.length} contacts`);
  };

  const pct = progress.total ? Math.round((progress.complete / progress.total) * 100) : 0;

  return (
    <section id="parent-contacts" className="rounded-lg border" data-testid="parent-contacts">
      <button type="button" onClick={toggle} className="flex min-h-[44px] w-full items-center justify-between gap-2 p-4 text-left" aria-expanded={open}>
        <span>
          <span className="block font-semibold">Parent contacts</span>
          <span className="text-sm text-muted-foreground" data-testid="contacts-progress-text">{progress.complete} of {progress.total} complete (name, phone and email)</span>
        </span>
        <ChevronDown className={`h-5 w-5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <div className="px-4 pb-2"><Progress value={pct} aria-label={`${progress.complete} of ${progress.total} contacts complete`} /></div>
      {open && (
        <div className="space-y-3 p-4 pt-2">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" className="h-[44px] gap-2" disabled={busy} onClick={() => photoRef.current?.click()} data-testid="contacts-scan"><Camera className="h-4 w-4" /> Scan a photo</Button>
            <Button type="button" variant="outline" className="h-[44px] gap-2" disabled={busy} onClick={() => fileRef.current?.click()} data-testid="contacts-file"><FileUp className="h-4 w-4" /> CSV or Excel file</Button>
            <Button type="button" variant="outline" className="h-[44px] gap-2" disabled={busy} onClick={() => setPasteOpen(true)} data-testid="contacts-paste"><ClipboardPaste className="h-4 w-4" /> Paste text or screenshot</Button>
            {busy && <Loader2 className="h-5 w-5 animate-spin self-center" aria-label="Working" />}
            <input ref={fileRef} type="file" accept=".csv,.tsv,.txt,.xlsx" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
            <input ref={photoRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => void scanImage(e.target.files?.[0])} />
          </div>
          <p className="text-xs text-muted-foreground">Only coaches on this team can see these. Parent emails are used for team messages, never shared or sold.</p>
          <ul className="divide-y rounded-md border">
            {players.map((p) => {
              const d = draftFor(p);
              const c = checkContact({ contact_name: d.name, phone: d.phone, email: d.email });
              const dirty = !!drafts[p.id];
              return (
                <li key={p.id} className="grid gap-2 p-3 md:grid-cols-[10rem_1fr_1fr_1fr_auto] md:items-center" data-testid="contact-row">
                  <span className="flex items-center gap-1 text-sm font-medium">
                    {c.complete ? <CheckCircle2 className="h-4 w-4 text-green-600" aria-label="Complete" /> : <span className="inline-block h-4 w-4 rounded-full border-2 border-amber-500" aria-label="Missing details" />}
                    #{p.jersey_number} {p.name}
                  </span>
                  <Input aria-label={`Parent name for ${p.name}`} placeholder="Parent or guardian" value={d.name} onChange={(e) => setDraft(p.id, { name: e.target.value }, p)} className="h-[44px] text-base md:text-sm" aria-invalid={dirty && !c.name} />
                  <Input aria-label={`Parent phone for ${p.name}`} placeholder="Phone" type="tel" inputMode="tel" value={d.phone} onChange={(e) => setDraft(p.id, { phone: e.target.value }, p)} className="h-[44px] text-base md:text-sm" aria-invalid={!!d.phone && !c.phone} />
                  <Input aria-label={`Parent email for ${p.name}`} placeholder="Email" type="email" inputMode="email" value={d.email} onChange={(e) => setDraft(p.id, { email: e.target.value }, p)} className="h-[44px] text-base md:text-sm" aria-invalid={!!d.email && !c.email} />
                  <Button type="button" variant={dirty ? 'default' : 'ghost'} className="h-[44px] gap-1" disabled={!dirty || saving === p.id} onClick={() => void saveOne(p)} aria-label={`Save contact for ${p.name}`}>
                    <Save className="h-4 w-4" /> Save
                  </Button>
                </li>
              );
            })}
          </ul>
          {players.length === 0 && <p className="text-sm text-muted-foreground">Add players first, then their parents.</p>}
        </div>
      )}

      <Dialog open={pasteOpen} onOpenChange={setPasteOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Paste contacts</DialogTitle>
            <DialogDescription>Paste rows copied from a spreadsheet or an email, one player per line. Or paste a screenshot to scan it.</DialogDescription>
          </DialogHeader>
          <Textarea value={pasteText} onChange={(e) => setPasteText(e.target.value)} onPaste={onPaste} className="min-h-40 text-base md:text-sm" placeholder={'Player\tParent\tPhone\tEmail\n12 Avery\tPat Parent\t415 555 0100\tpat@example.com'} data-testid="contacts-paste-text" />
          <DialogFooter>
            <Button type="button" className="h-[44px]" onClick={() => { setPasteOpen(false); review(parseContactText(pasteText)); }}>Review</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!importRows} onOpenChange={(o) => !o && setImportRows(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Check before saving</DialogTitle>
            <DialogDescription>{importRows?.filter((m) => m.playerId).length ?? 0} of {importRows?.length ?? 0} rows match a player on your roster. Rows without a match are skipped.</DialogDescription>
          </DialogHeader>
          <ul className="divide-y rounded-md border text-sm" data-testid="contacts-import-review">
            {importRows?.map((m, i) => {
              const p = players.find((x) => x.id === m.playerId);
              return (
                <li key={i} className="grid gap-1 p-2 sm:grid-cols-[9rem_1fr]">
                  <span className={p ? 'font-medium' : 'text-muted-foreground'}>{p ? `#${p.jersey_number} ${p.name}` : `No match: ${m.row.player || '(blank)'}`}</span>
                  <span>{m.row.guardian || '(no name)'} | {m.row.phone ? (isPhone(m.row.phone) ? formatPhone(m.row.phone) : `${m.row.phone} (check)`) : 'no phone'} | {m.row.email ? (isEmail(m.row.email) ? m.row.email : `${m.row.email} (check)`) : 'no email'}</span>
                </li>
              );
            })}
          </ul>
          <DialogFooter>
            <Button type="button" variant="outline" className="h-[44px]" onClick={() => setImportRows(null)}>Cancel</Button>
            <Button type="button" className="h-[44px]" disabled={busy} onClick={() => void applyImport()} data-testid="contacts-import-apply">Save matched contacts</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

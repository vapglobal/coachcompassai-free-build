import Papa from 'papaparse';

/**
 * Parent / guardian contacts for the roster (table player_contacts, first contact = contact_order 1).
 * A player is "complete" with a guardian name, a phone and an email. Imports (CSV, XLSX, pasted text,
 * scanned photo) all end as ContactRow[] matched to roster players by jersey number or name.
 */
export interface ContactRow { player: string; number: string; guardian: string; phone: string; email: string; relationship: string }
export interface RosterLike { id: string; name: string; last_name?: string | null; jersey_number?: number | null; contacts?: { contact_name: string; email: string | null; phone: string | null }[] }

const EMAIL = /^[^@\s<>"']+@[^@\s<>"']+\.[A-Za-z]{2,}$/;
export const isEmail = (v: string): boolean => EMAIL.test(v.trim());
export const digits = (v: string): string => v.replace(/\D/g, '');
/** US-style: 10 digits, or 11 starting with 1; international numbers with + and 8 to 15 digits. */
export const isPhone = (v: string): boolean => {
  const d = digits(v);
  return v.trim().startsWith('+') ? d.length >= 8 && d.length <= 15 : d.length === 10 || (d.length === 11 && d.startsWith('1'));
};
export function formatPhone(v: string): string {
  const d = digits(v);
  const t = d.length === 11 && d.startsWith('1') ? d.slice(1) : d;
  return !v.trim().startsWith('+') && t.length === 10 ? `(${t.slice(0, 3)}) ${t.slice(3, 6)}-${t.slice(6)}` : v.trim();
}

export interface ContactCheck { name: boolean; phone: boolean; email: boolean; complete: boolean }
export function checkContact(c: { contact_name?: string | null; phone?: string | null; email?: string | null } | undefined): ContactCheck {
  const name = !!c?.contact_name && c.contact_name.trim().length >= 2;
  const phone = !!c?.phone && isPhone(c.phone);
  const email = !!c?.email && isEmail(c.email);
  return { name, phone, email, complete: name && phone && email };
}

export function contactProgress(players: RosterLike[]): { total: number; complete: number; withEmail: number } {
  let complete = 0;
  let withEmail = 0;
  for (const p of players) {
    const first = p.contacts?.[0];
    if (checkContact(first).complete) complete += 1;
    if ((p.contacts ?? []).some((c) => c.email && isEmail(c.email))) withEmail += 1;
  }
  return { total: players.length, complete, withEmail };
}

const HEAD: Record<keyof ContactRow, RegExp> = {
  player: /^(player|athlete|child|kid|student|name|player name|first name)$/i,
  number: /^(#|no\.?|num|number|jersey|jersey number)$/i,
  guardian: /^(parent|guardian|parent name|guardian name|parent\/guardian|contact|contact name|mom|dad)$/i,
  phone: /^(phone|cell|mobile|parent phone|phone number|tel)$/i,
  email: /^(email|e-mail|parent email|email address)$/i,
  relationship: /^(relationship|relation)$/i,
};

function fromCells(cells: string[][]): ContactRow[] {
  const rows = cells.map((r) => r.map((c) => String(c ?? '').trim())).filter((r) => r.some(Boolean));
  if (rows.length === 0) return [];
  const header = rows[0];
  const col: Partial<Record<keyof ContactRow, number>> = {};
  header.forEach((h, i) => {
    (Object.keys(HEAD) as (keyof ContactRow)[]).forEach((k) => { if (col[k] === undefined && HEAD[k].test(h)) col[k] = i; });
  });
  const hasHeader = Object.keys(col).length >= 2;
  const body = hasHeader ? rows.slice(1) : rows;
  return body.map((r) => {
    if (hasHeader) {
      const g = (k: keyof ContactRow) => (col[k] !== undefined ? r[col[k] as number] ?? '' : '');
      return { player: g('player'), number: g('number').replace(/^#/, ''), guardian: g('guardian'), phone: g('phone'), email: g('email'), relationship: g('relationship') };
    }
    return guessRow(r.join(' '));
  }).filter((r) => r.player || r.guardian || r.email || r.phone);
}

/** One free-text line ("12 Avery Test - Pat Parent 415-555-0100 pat@example.com"): pull email, phone, number, names. */
export function guessRow(line: string): ContactRow {
  let rest = line;
  const email = (rest.match(/[^\s<>,;]+@[^\s<>,;]+\.[A-Za-z]{2,}/) ?? [''])[0];
  rest = rest.replace(email, ' ');
  const phone = (rest.match(/\+?\d[\d\s().-]{8,}\d/) ?? [''])[0];
  rest = rest.replace(phone, ' ');
  const number = (rest.match(/(?:^|\s)#?(\d{1,3})(?=\s|$)/) ?? ['', ''])[1];
  if (number) rest = rest.replace(new RegExp(`(^|\\s)#?${number}(?=\\s|$)`), ' ');
  const parts = rest.split(/\s[-|:,]\s|\t|;|,/).map((s) => s.trim()).filter((s) => /[A-Za-z]/.test(s));
  return { player: parts[0] ?? '', number, guardian: parts[1] ?? '', phone: phone.trim(), email, relationship: '' };
}

export function parseContactText(text: string): ContactRow[] {
  const t = text.replace(/\r\n/g, '\n').trim();
  if (!t) return [];
  const firstLine = t.split('\n')[0];
  if (firstLine.includes('\t') || firstLine.split(',').length >= 3) {
    const parsed = Papa.parse<string[]>(t, { delimiter: firstLine.includes('\t') ? '\t' : ',', skipEmptyLines: true });
    return fromCells(parsed.data);
  }
  return t.split('\n').map(guessRow).filter((r) => r.player || r.email || r.phone);
}

/* ---------- XLSX (first sheet) without a library: zip central directory + inflate-raw + sheet XML ---------- */

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream('deflate-raw');
  const out = new Response(new Blob([data as BlobPart]).stream().pipeThrough(ds));
  return new Uint8Array(await out.arrayBuffer());
}

async function unzip(buf: ArrayBuffer, wanted: (name: string) => boolean): Promise<Record<string, string>> {
  const b = new Uint8Array(buf);
  const v = new DataView(buf);
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 66000); i -= 1) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('Not an Excel file');
  const count = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  const files: Record<string, string> = {};
  const dec = new TextDecoder();
  for (let n = 0; n < count; n += 1) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const method = v.getUint16(p + 10, true);
    const size = v.getUint32(p + 20, true);
    const nameLen = v.getUint16(p + 28, true);
    const extraLen = v.getUint16(p + 30, true);
    const commentLen = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const name = dec.decode(b.subarray(p + 46, p + 46 + nameLen));
    if (wanted(name)) {
      const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
      const raw = b.subarray(start, start + size);
      files[name] = dec.decode(method === 8 ? await inflateRaw(raw) : raw);
    }
    p += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}

const colIndex = (ref: string): number => [...ref.replace(/\d/g, '')].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;

export async function parseXlsx(buf: ArrayBuffer): Promise<ContactRow[]> {
  const files = await unzip(buf, (n) => n === 'xl/sharedStrings.xml' || n === 'xl/worksheets/sheet1.xml');
  const sheet = files['xl/worksheets/sheet1.xml'];
  if (!sheet) throw new Error('The first sheet is empty');
  const dom = new DOMParser();
  const shared = files['xl/sharedStrings.xml']
    ? [...dom.parseFromString(files['xl/sharedStrings.xml'], 'application/xml').getElementsByTagName('si')].map((si) => [...si.getElementsByTagName('t')].map((t) => t.textContent ?? '').join(''))
    : [];
  const doc = dom.parseFromString(sheet, 'application/xml');
  const cells: string[][] = [];
  for (const row of [...doc.getElementsByTagName('row')]) {
    const r: string[] = [];
    for (const c of [...row.getElementsByTagName('c')]) {
      const i = colIndex(c.getAttribute('r') ?? 'A1');
      const t = c.getAttribute('t');
      const val = c.getElementsByTagName('v')[0]?.textContent ?? [...c.getElementsByTagName('t')].map((x) => x.textContent).join('');
      r[i] = t === 's' ? shared[Number(val)] ?? '' : val ?? '';
    }
    cells.push(Array.from(r, (x) => x ?? ''));
  }
  return fromCells(cells);
}

export async function parseContactFile(file: File): Promise<ContactRow[]> {
  if (/\.xlsx$/i.test(file.name)) return parseXlsx(await file.arrayBuffer());
  if (/\.xls$/i.test(file.name)) throw new Error('Old .xls files are not supported. Save it as .xlsx or .csv and try again.');
  return parseContactText(await file.text());
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

/** Match imported rows to roster players: jersey number first, then full name, then first name if unique. */
export function matchRows(rows: ContactRow[], players: RosterLike[]): { playerId: string | null; row: ContactRow }[] {
  return rows.map((row) => {
    const byNum = row.number ? players.filter((p) => p.jersey_number != null && String(p.jersey_number) === row.number.trim()) : [];
    if (byNum.length === 1) return { playerId: byNum[0].id, row };
    const full = norm(row.player);
    const byFull = players.filter((p) => full && (norm(`${p.name}${p.last_name ?? ''}`) === full || norm(p.name) === full));
    if (byFull.length === 1) return { playerId: byFull[0].id, row };
    const first = norm(row.player.split(/\s+/)[0] ?? '');
    const byFirst = players.filter((p) => first && norm(p.name.split(/\s+/)[0]) === first);
    return { playerId: byFirst.length === 1 ? byFirst[0].id : null, row };
  });
}

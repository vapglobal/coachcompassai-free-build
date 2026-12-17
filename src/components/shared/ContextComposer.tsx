import { useRef, useState, type ClipboardEvent, type ReactNode } from 'react';
import { FileText, ImageIcon, Loader2, Mic, MicOff, Paperclip, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSpeechInput } from '@/lib/speechInput';

/**
 * CoachCompass copy of the EngineWare global context composer (hub: src/components/shared/ContextComposer.tsx).
 * Every free-text form entry gets the same five inputs: typing, microphone dictation, pasted screenshots
 * (Ctrl+V / long-press Paste), file upload and drag-and-drop. The caller decides what to do with the payload.
 * Never build a one-off textarea for a form that takes context; use this.
 */
export interface ComposerAttachment {
  id: string;
  name: string;
  mime: string;
  size: number;
  file: File;
  /** Image preview (object URL) for thumbnails. */
  preview?: string;
}
export interface ComposerPayload { text: string; attachments: ComposerAttachment[] }

const kb = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1000))} KB`);
let seq = 0;

export function ContextComposer({
  id, label, placeholder, busy, actions, accept, maxFiles = 10, maxBytes = 15_000_000, rows = 4, testId = id,
}: {
  id: string;
  label?: string;
  placeholder?: string;
  busy?: boolean;
  /** e.g. "image/*" to take screenshots only. */
  accept?: string;
  maxFiles?: number;
  maxBytes?: number;
  rows?: number;
  testId?: string;
  /** Render the submit buttons. `has` is true when there is text or an attachment; call `reset` after a save. */
  actions: (payload: ComposerPayload, reset: () => void, has: boolean) => ReactNode;
}) {
  const [text, setText] = useState('');
  const [atts, setAtts] = useState<ComposerAttachment[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const speech = useSpeechInput((t) => setText((c) => (c.trim() ? `${c.trimEnd()} ${t}` : t)));

  const allowed = (f: File) => {
    if (!accept) return true;
    return accept.split(',').map((a) => a.trim()).some((a) => (a.endsWith('/*') ? f.type.startsWith(a.slice(0, -1)) : f.type === a || f.name.endsWith(a)));
  };

  const addFiles = (files: File[]) => {
    if (!files.length) return;
    setErr(null);
    const room = maxFiles - atts.length;
    const out: ComposerAttachment[] = [];
    for (const f of files) {
      if (!allowed(f)) { setErr(`${f.name || 'That file'} is not a supported type${accept === 'image/*' ? ' (images only)' : ''}.`); continue; }
      if (f.size > maxBytes) { setErr(`${f.name || 'That file'} is larger than ${kb(maxBytes)}.`); continue; }
      if (out.length >= room) { setErr(`Up to ${maxFiles} attachment${maxFiles === 1 ? '' : 's'}.`); break; }
      seq += 1;
      const preview = f.type.startsWith('image/') && typeof URL.createObjectURL === 'function' ? URL.createObjectURL(f) : undefined;
      out.push({ id: `cc-${id}-${seq}`, name: f.name || `screenshot-${seq}.png`, mime: f.type || 'application/octet-stream', size: f.size, file: f, preview });
    }
    if (out.length) setAtts((cur) => [...cur, ...out]);
  };

  const onPaste = (e: ClipboardEvent<HTMLDivElement>) => {
    const files = Array.from(e.clipboardData?.files || []);
    if (files.length) { e.preventDefault(); addFiles(files); }
  };

  const reset = () => { setText(''); setAtts([]); setErr(null); };
  const has = Boolean(text.trim()) || atts.length > 0;
  const shown = speech.listening && speech.interim ? `${text}${text ? ' ' : ''}${speech.interim}` : text;

  return (
    <div
      className={`space-y-2 rounded-md border p-2 ${drag ? 'border-primary bg-primary/5' : ''}`}
      data-testid={`composer-${testId}`}
      onPaste={onPaste}
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); addFiles(Array.from(e.dataTransfer?.files || [])); }}
    >
      <label htmlFor={`composer-input-${id}`} className="block text-sm font-medium">
        {label ?? 'Details'}
        <span className="block text-xs font-normal text-muted-foreground">
          Type, tap the mic to talk, paste a screenshot, or attach one. Never paste a password.
        </span>
      </label>
      <textarea
        id={`composer-input-${id}`}
        value={shown}
        onChange={(e) => setText(e.target.value)}
        rows={rows}
        maxLength={6000}
        className="w-full rounded-md border bg-background p-2 text-base"
        placeholder={placeholder ?? 'What happened, or what would help?'}
        data-testid={`composer-text-${testId}`}
      />
      {atts.length ? (
        <ul className="flex flex-wrap gap-2" aria-label="Attachments to send">
          {atts.map((a) => (
            <li key={a.id} className="flex max-w-full items-center gap-2 rounded-md border bg-muted/40 p-1.5 text-xs" data-testid={`composer-att-${testId}`}>
              {a.preview ? <img src={a.preview} alt="" className="h-10 w-10 shrink-0 rounded object-cover" />
                : a.mime.startsWith('image/') ? <ImageIcon className="h-4 w-4 shrink-0" /> : <FileText className="h-4 w-4 shrink-0" />}
              <span className="min-w-0 max-w-[10rem] truncate">{a.name}</span>
              <span className="shrink-0 text-muted-foreground">{kb(a.size)}</span>
              <button
                type="button"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded hover:bg-muted"
                aria-label={`Remove ${a.name}`}
                onClick={() => setAtts((c) => c.filter((x) => x.id !== a.id))}
              >
                <X className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant={speech.listening ? 'destructive' : 'outline'}
          className="min-h-11 min-w-11"
          disabled={busy || !speech.supported}
          title={speech.supported ? 'Dictate with the microphone' : 'This browser has no voice input; use Safari, Chrome or Edge'}
          aria-label={speech.listening ? 'Stop dictation' : 'Dictate with the microphone'}
          aria-pressed={speech.listening}
          onClick={() => (speech.listening ? speech.stop() : speech.start())}
          data-testid={`composer-mic-${testId}`}
        >
          {speech.listening ? <MicOff className="h-4 w-4 sm:mr-2" /> : <Mic className="h-4 w-4 sm:mr-2" />}
          <span className="hidden sm:inline">{speech.listening ? 'Stop' : 'Dictate'}</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 min-w-11"
          disabled={busy || atts.length >= maxFiles}
          onClick={() => fileRef.current?.click()}
          aria-label={accept === 'image/*' ? 'Attach a screenshot' : 'Attach files or screenshots'}
          data-testid={`composer-attach-${testId}`}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin sm:mr-2" /> : <Paperclip className="h-4 w-4 sm:mr-2" />}
          <span className="hidden sm:inline">{accept === 'image/*' ? 'Screenshot' : 'Attach'}</span>
        </Button>
        <input
          ref={fileRef}
          type="file"
          multiple={maxFiles > 1}
          accept={accept}
          className="hidden"
          data-testid={`composer-file-${testId}`}
          onChange={(e) => { addFiles(Array.from(e.target.files || [])); e.target.value = ''; }}
        />
        <div className="flex flex-1 flex-wrap justify-end gap-2">{actions({ text: text.trim(), attachments: atts }, reset, has)}</div>
      </div>
      {speech.listening ? <p className="text-xs text-primary" role="status">Listening... speak now.</p> : null}
      {speech.error ? <p className="text-xs text-destructive" role="alert">Microphone: {speech.error}</p> : null}
      {err ? <p className="text-xs text-destructive" role="alert">{err}</p> : null}
    </div>
  );
}

export default ContextComposer;

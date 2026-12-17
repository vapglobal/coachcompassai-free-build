import { useRef, useState, type ClipboardEvent, type DragEvent } from 'react';
import { ClipboardPaste, ImagePlus, Link2, Loader2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import {
  fetchLogoFromLink, LOGO_RIGHTS_NOTICE, LOGO_TYPES, prepareLogo, storeLogo,
} from '@/lib/teamIdentityLogo';

const HTTPS = /^https:\/\/\S+$/i;

/**
 * The team's own logo: choose a file, drop one, paste one, or paste a link to one. Whatever the route, a
 * small copy (512 px or less) is stored with the team; the original link is not kept or shown.
 */
export function LogoInput({ teamId, logoUrl, onChange }: { teamId: string; logoUrl: string | null; onChange: (url: string | null) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [link, setLink] = useState('');
  const [over, setOver] = useState(false);

  const take = async (source: Blob | string) => {
    setBusy(true);
    setError('');
    try {
      const blob = typeof source === 'string' ? await fetchLogoFromLink(source) : source;
      const prepared = await prepareLogo(blob);
      onChange(await storeLogo(prepared, teamId));
      setLink('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That image could not be used.');
    } finally {
      setBusy(false);
    }
  };

  const fromTransfer = (data: DataTransfer | null): Blob | string | null => {
    if (!data) return null;
    const file = Array.from(data.files ?? []).find((f) => f.type.startsWith('image/'));
    if (file) return file;
    const text = (data.getData('text/uri-list') || data.getData('text/plain') || '').trim().split(/\s+/)[0] ?? '';
    return HTTPS.test(text) ? text : null;
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setOver(false);
    const source = fromTransfer(e.dataTransfer);
    if (source) void take(source);
    else setError('Drop an image file, or a link to an image that starts with https://');
  };

  const onPaste = (e: ClipboardEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).tagName === 'INPUT') return;
    const source = fromTransfer(e.clipboardData);
    if (!source) return;
    e.preventDefault();
    void take(source);
  };

  const pasteFromClipboard = async () => {
    setError('');
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const type = item.types.find((t) => t.startsWith('image/'));
        if (type) { void take(await item.getType(type)); return; }
      }
      const text = (await navigator.clipboard.readText()).trim();
      if (HTTPS.test(text)) { void take(text); return; }
      setError('There is no image on the clipboard. Copy an image first.');
    } catch {
      setError('This browser did not allow reading the clipboard. Tap the box and paste, or upload the image.');
    }
  };

  return (
    <div className="space-y-2" data-testid="logo-input">
      <Label>Team logo (optional)</Label>
      <div
        tabIndex={0}
        role="group"
        aria-label="Team logo. Drop or paste an image here."
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        onPaste={onPaste}
        data-testid="logo-dropzone"
        className={cn(
          'flex flex-col items-center gap-3 rounded-md border-2 border-dashed p-4 text-center outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-row sm:text-left',
          over ? 'border-primary bg-muted' : 'border-border',
        )}
      >
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-white">
          {busy ? <Loader2 className="h-6 w-6 animate-spin text-neutral-500" aria-label="Working" />
            : logoUrl ? <img src={logoUrl} alt="Team logo" className="h-full w-full object-contain" data-testid="logo-preview" />
              : <ImagePlus className="h-7 w-7 text-neutral-400" aria-hidden="true" />}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-sm text-muted-foreground">Drop an image here, paste one, or choose a file. PNG, JPG, WebP or GIF, 2 MB or less.</p>
          <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
            <Button type="button" variant="outline" className="min-h-11 gap-2" disabled={busy} onClick={() => fileRef.current?.click()} data-testid="logo-upload">
              <ImagePlus className="h-4 w-4" /> Choose image
            </Button>
            <Button type="button" variant="outline" className="min-h-11 gap-2" disabled={busy} onClick={pasteFromClipboard} data-testid="logo-paste">
              <ClipboardPaste className="h-4 w-4" /> Paste image
            </Button>
            {logoUrl && (
              <Button type="button" variant="ghost" className="min-h-11 gap-2" disabled={busy} onClick={() => onChange(null)} data-testid="logo-remove">
                <Trash2 className="h-4 w-4" /> Remove
              </Button>
            )}
          </div>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept={LOGO_TYPES.join(',')}
          className="sr-only"
          aria-label="Choose a logo image"
          data-testid="logo-file"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void take(file);
          }}
        />
      </div>
      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => { e.preventDefault(); if (link.trim()) void take(link.trim()); }}
      >
        <div className="relative flex-1">
          <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            type="url"
            inputMode="url"
            aria-label="Link to a logo image"
            placeholder="Or paste a link to an image (https://...)"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            className="min-h-11 pl-9 text-base"
            data-testid="logo-link"
          />
        </div>
        <Button type="submit" variant="outline" className="min-h-11" disabled={busy || !link.trim()} data-testid="logo-link-fetch">Copy image from link</Button>
      </form>
      {error && <p role="alert" className="text-sm text-destructive" data-testid="logo-error">{error}</p>}
      <p className="text-xs text-muted-foreground" data-testid="logo-notice">{LOGO_RIGHTS_NOTICE}</p>
    </div>
  );
}

import { useState } from 'react';
import { Camera } from 'lucide-react';

/**
 * Shown once, the first time a coach turns the camera on. A friendly heads-up, not a warning: what filming
 * is for, who can see it, one box to tick, one button.
 */
export function CameraNotice({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [ok, setOk] = useState(false);
  return (
    <div className="absolute inset-0 z-10 flex items-end justify-center bg-black/60 p-3 landscape:items-center" data-testid="camera-notice">
      <div role="dialog" aria-modal="true" aria-labelledby="camera-notice-title" className="w-full max-w-md space-y-3 rounded-2xl bg-white p-5 text-neutral-900 shadow-xl">
        <div className="flex items-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><Camera className="h-5 w-5" /></span>
          <h2 id="camera-notice-title" className="text-xl font-black leading-tight">Quick note before you film</h2>
        </div>
        <p className="text-base leading-snug">Filming a run is a great way to show a player how they are doing.</p>
        <p className="text-base leading-snug">Clips stay with your team: in CoachCompass, only your team’s coaches and members can see them. We never publish them.</p>
        <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-neutral-200 p-3 text-base font-semibold leading-snug">
          <input type="checkbox" className="mt-0.5 h-6 w-6 shrink-0 accent-emerald-600" checked={ok} onChange={(e) => setOk(e.target.checked)} data-testid="camera-notice-check" />
          <span>I’ll only record my own team’s players, with their parents’ OK</span>
        </label>
        <button type="button" disabled={!ok} onClick={onDone} data-testid="camera-notice-ok"
          className="flex h-14 w-full items-center justify-center rounded-xl bg-emerald-500 text-lg font-black text-black disabled:opacity-40">
          Got it
        </button>
        <div className="flex items-center justify-between text-sm">
          <button type="button" className="min-h-11 px-1 font-semibold text-neutral-600 underline" onClick={onCancel} data-testid="camera-notice-cancel">Not now</button>
          <a href="/terms" target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center px-1 text-neutral-600 underline">Terms: photos and video</a>
        </div>
      </div>
    </div>
  );
}

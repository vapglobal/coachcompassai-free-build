import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Microphone dictation through the browser's Web Speech API (same behavior as the EngineWare hub's
 * useSpeechInput). Final phrases go to onFinal; the in-progress phrase is exposed as `interim`.
 * Browsers without the API (Firefox, some webviews) report supported=false and the mic button explains why.
 */
type Rec = {
  continuous: boolean; interimResults: boolean; lang: string;
  start: () => void; stop: () => void; abort: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
};

function recognitionCtor(): (new () => Rec) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

const ERRORS: Record<string, string> = {
  'not-allowed': 'Microphone access was blocked. Allow it in your browser or phone settings.',
  'service-not-allowed': 'Microphone access was blocked. Allow it in your browser or phone settings.',
  'no-speech': 'No speech heard. Tap the mic and try again.',
  'audio-capture': 'No microphone was found.',
  network: 'Voice input needs a connection.',
};

export function useSpeechInput(onFinal: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<Rec | null>(null);
  const finalRef = useRef(onFinal);
  finalRef.current = onFinal;
  const supported = recognitionCtor() !== null;

  const stop = useCallback(() => {
    recRef.current?.stop();
  }, []);

  const start = useCallback(() => {
    const Ctor = recognitionCtor();
    if (!Ctor) { setError('This browser has no voice input. Use Safari, Chrome or Edge.'); return; }
    setError(null);
    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = navigator.language || 'en-US';
    rec.onresult = (e) => {
      let live = '';
      for (let i = e.resultIndex; i < e.results.length; i += 1) {
        const r = e.results[i];
        const t = r[0]?.transcript ?? '';
        if (r.isFinal) { if (t.trim()) finalRef.current(t.trim()); } else live += t;
      }
      setInterim(live.trim());
    };
    rec.onerror = (e) => { setError(ERRORS[e.error || ''] || 'Voice input stopped. Try again.'); };
    rec.onend = () => { setListening(false); setInterim(''); recRef.current = null; };
    recRef.current = rec;
    try { rec.start(); setListening(true); } catch { setError('Voice input could not start. Try again.'); }
  }, []);

  useEffect(() => () => recRef.current?.abort(), []);

  return { supported, listening, interim, error, start, stop };
}

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * One-tap "maximize" for a whiteboard: the board fills the whole screen and the
 * app header, sidebar and toolbars get out of the way (the caller hides them
 * while `maximized` is true and shows a small floating exit button).
 *
 * Layout always works through CSS (the caller renders `fixed inset-0`), so it
 * behaves the same on the web, in the iOS app (WKWebView has no Fullscreen API)
 * and on iPhone Safari. Where the browser does have the Fullscreen API
 * (desktop browsers, Android, iPad) we also ask for real fullscreen so the
 * browser chrome disappears too. The whole document goes fullscreen, not just
 * the board, so dialogs and menus portaled to <body> stay visible.
 *
 * `data-board-maximized` is set on <html> while maximized so global chrome
 * (floating helper buttons and similar) can hide itself with CSS.
 */

type FullscreenDoc = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};
type FullscreenEl = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };

export const MAXIMIZED_ATTR = 'data-board-maximized';

const nativeElement = (): Element | null => {
  const d = document as FullscreenDoc;
  return d.fullscreenElement ?? d.webkitFullscreenElement ?? null;
};

export function useBoardMaximize() {
  const [maximized, setMaximized] = useState(false);
  const asked = useRef(false); // we are the ones who put the document in native fullscreen

  const exit = useCallback(async () => {
    setMaximized(false);
    if (asked.current && nativeElement()) {
      const d = document as FullscreenDoc;
      try {
        if (d.exitFullscreen) await d.exitFullscreen();
        else await d.webkitExitFullscreen?.();
      } catch { /* already out */ }
    }
    asked.current = false;
  }, []);

  const enter = useCallback(async () => {
    setMaximized(true);
    const el = document.documentElement as FullscreenEl;
    try {
      if (el.requestFullscreen) {
        await el.requestFullscreen({ navigationUI: 'hide' });
        asked.current = true;
      } else if (el.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
        asked.current = true;
      }
    } catch {
      asked.current = false; // denied or unsupported: the CSS layout still maximizes
    }
  }, []);

  const toggle = useCallback(() => (maximized ? exit() : enter()), [maximized, enter, exit]);

  // The user left native fullscreen with the system gesture / Esc.
  useEffect(() => {
    const onChange = () => {
      if (asked.current && !nativeElement()) {
        asked.current = false;
        setMaximized(false);
      }
    };
    document.addEventListener('fullscreenchange', onChange);
    document.addEventListener('webkitfullscreenchange', onChange);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      document.removeEventListener('webkitfullscreenchange', onChange);
    };
  }, []);

  // Esc exits the CSS-only mode too; the page behind must not scroll.
  useEffect(() => {
    if (!maximized) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') void exit(); };
    window.addEventListener('keydown', onKey);
    const html = document.documentElement;
    const prevOverflow = document.body.style.overflow;
    html.setAttribute(MAXIMIZED_ATTR, '');
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      html.removeAttribute(MAXIMIZED_ATTR);
      document.body.style.overflow = prevOverflow;
    };
  }, [maximized, exit]);

  // Never leave the document fullscreen behind when the board unmounts.
  useEffect(() => () => {
    if (asked.current && nativeElement()) {
      const d = document as FullscreenDoc;
      try { void (d.exitFullscreen?.() ?? d.webkitExitFullscreen?.()); } catch { /* ignore */ }
    }
  }, []);

  return { maximized, enter, exit, toggle };
}

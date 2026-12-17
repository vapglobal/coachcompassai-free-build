import { Capacitor } from "@capacitor/core";

/**
 * Saving and printing a QR code that is already drawn on screen as an SVG.
 * buildQrPrintHtml is pure; the rest needs a browser.
 */

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

export interface QrPrintInput {
  /** Big line at the top: the team name, or "CoachCompass". */
  heading: string;
  /** "Scan to join" or "Scan to get the app". */
  caption: string;
  /** Outer markup of the QR <svg>. */
  svgMarkup: string;
  /** Short address people can type if they cannot scan. */
  typedLink: string;
  /** Optional extra line, such as the team code. */
  detail?: string;
}

/** A plain white page: heading, caption, one large QR code, the address. Black on white, no fills, saves ink. */
export function buildQrPrintHtml(input: QrPrintInput): string {
  const detail = input.detail ? `<p class="detail">${escapeHtml(input.detail)}</p>` : "";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(input.heading)} - ${escapeHtml(input.caption)}</title>
<style>
  @page { margin: 18mm; }
  * { box-sizing: border-box; }
  html, body { margin: 0; background: #fff; color: #000; font-family: system-ui, -apple-system, "Segoe UI", Arial, sans-serif; }
  main { display: flex; min-height: 100vh; flex-direction: column; align-items: center; justify-content: center; gap: 8mm; text-align: center; padding: 10mm; }
  h1 { margin: 0; font-size: 30pt; line-height: 1.15; overflow-wrap: anywhere; }
  .caption { margin: 0; font-size: 20pt; font-weight: 600; }
  .qr svg { display: block; width: 95mm; height: 95mm; }
  .link { margin: 0; font-size: 12pt; overflow-wrap: anywhere; }
  .detail { margin: 0; font-size: 14pt; font-weight: 600; letter-spacing: 0.08em; }
  .brand { margin: 0; font-size: 10pt; color: #444; }
</style>
</head>
<body>
<main>
  <h1>${escapeHtml(input.heading)}</h1>
  <p class="caption">${escapeHtml(input.caption)}</p>
  <div class="qr">${input.svgMarkup}</div>
  <p class="link">${escapeHtml(input.typedLink)}</p>
  ${detail}
  <p class="brand">CoachCompass</p>
</main>
</body>
</html>`;
}

/** Prints the page from a hidden frame so the app screen itself is never printed. False when printing is unavailable. */
export function printHtml(html: string): boolean {
  if (typeof document === "undefined" || typeof window.print !== "function") return false;
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.setAttribute("title", "Print");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  frame.onload = () => {
    try {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    } finally {
      window.setTimeout(() => frame.remove(), 60_000);
    }
  };
  frame.srcdoc = html;
  document.body.appendChild(frame);
  return true;
}

/** Draws the on-screen QR svg onto a white square PNG. */
export async function svgToPngBlob(svg: SVGSVGElement, size = 1024): Promise<Blob> {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("width", String(size));
  copy.setAttribute("height", String(size));
  const source = new XMLSerializer().serializeToString(copy);
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("QR image could not be drawn"));
    img.src = url;
  });
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(img, 0, 0, size, size);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("QR image could not be saved"))), "image/png");
  });
}

export type SaveOutcome = "shared" | "saved" | "cancelled" | "failed";

/**
 * Saves the QR as a PNG. Phones get their own share sheet with the image (Save Image, AirDrop, Messages);
 * computers get a download. Says which happened so the screen can tell the person.
 */
export async function saveQrImage(svg: SVGSVGElement | null, filename: string): Promise<SaveOutcome> {
  if (!svg) return "failed";
  try {
    const blob = await svgToPngBlob(svg);
    const file = new File([blob], filename, { type: "image/png" });
    const touch = typeof navigator !== "undefined" && navigator.maxTouchPoints > 0;
    if (touch && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: filename });
        return "shared";
      } catch (err) {
        if (/abort|cancel/i.test(String(err))) return "cancelled";
      }
    }
    // The iPhone app's web view ignores downloads, so never claim a save that did not happen there.
    if (Capacitor.isNativePlatform()) return "failed";
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(href), 10_000);
    return "saved";
  } catch {
    return "failed";
  }
}

export const HIGHLIGHT_PRESETS = {
  fire: { label: 'Fire feet', headline: 'LIGHT IT UP', flames: true, lightning: false, trail: false, target: false },
  touchdown: { label: 'Touchdown', headline: 'TOUCHDOWN', flames: false, lightning: true, trail: false, target: false },
  player: { label: 'Player spotlight', headline: 'PLAYER SPOTLIGHT', flames: false, lightning: false, trail: true, target: true },
  comic: { label: 'Comic burst', headline: 'BIG PLAY!', flames: false, lightning: true, trail: false, target: false },
} as const;

export type HighlightPreset = keyof typeof HIGHLIGHT_PRESETS;
export interface HighlightPoint { time: number; x: number; y: number }
export interface HighlightEffects {
  preset: HighlightPreset;
  headline: string;
  flames: boolean;
  lightning: boolean;
  trail: boolean;
  target: boolean;
  pulse: boolean;
  fullResolution: boolean;
  points: HighlightPoint[];
}

export function highlightPreset(preset: HighlightPreset): HighlightEffects {
  return { preset, ...HIGHLIGHT_PRESETS[preset], pulse: false, fullResolution: false, points: [] };
}

/** Recognize a small set of commands locally. Other words remain the headline. */
export function applyHighlightDictation(current: HighlightEffects, text: string): HighlightEffects {
  const spoken = text.trim().slice(0, 240);
  const flags = {
    flames: /\b(flam(?:e|es|ing)|fire feet|feet on fire)\b/i.test(spoken),
    lightning: /\b(lightning|thunder)\b/i.test(spoken),
    trail: /\b(trail|trace|path)\b/i.test(spoken),
    target: /\b(circle|target|spotlight)\b/i.test(spoken),
    pulse: /\b(music|beat|soundtrack)\b/i.test(spoken),
  };
  const headline = /(?:say|text|headline|caption)\s*[:\s]\s*(.+)$/i.exec(spoken)?.[1];
  const next = { ...current };
  for (const name of ['flames', 'lightning', 'trail', 'target', 'pulse'] as const) {
    if (flags[name]) next[name] = true;
  }
  if (headline || !Object.values(flags).some(Boolean)) next.headline = (headline || spoken).slice(0, 48);
  return next;
}

export function pointAt(points: readonly HighlightPoint[], time: number): HighlightPoint | undefined {
  const first = points[0];
  if (!first) return undefined;
  if (time <= first.time) return first;
  for (let i = 1; i < points.length; i++) {
    const before = points[i - 1];
    const after = points[i];
    if (time <= after.time) {
      const blend = after.time === before.time ? 1 : (time - before.time) / (after.time - before.time);
      return { time, x: before.x + (after.x - before.x) * blend, y: before.y + (after.y - before.y) * blend };
    }
  }
  return points[points.length - 1];
}

export function drawHighlightEffects(ctx: CanvasRenderingContext2D, effects: HighlightEffects, time: number) {
  const { width: w, height: h } = ctx.canvas;
  const unit = Math.min(w, h);
  const pink = '#ff3887';
  const yellow = '#ffdd57';
  const point = pointAt(effects.points, time);
  const ink = (color: string, width: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  };
  ctx.save();

  if (effects.trail && point) {
    const points = [...effects.points.filter(p => p.time < time), point];
    const trace = () => {
      ctx.beginPath();
      points.forEach((p, i) => i === 0 ? ctx.moveTo(p.x * w, p.y * h) : ctx.lineTo(p.x * w, p.y * h));
      ctx.stroke();
    };
    ink('rgba(16,8,25,.72)', unit * .018); trace();
    ink(pink, unit * .010); trace();
  }

  if (point && effects.target) {
    const x = point.x * w, y = point.y * h;
    ink(yellow, unit * .007);
    ctx.beginPath();
    ctx.ellipse(x, y, unit * .070, unit * .028, 0, 0, Math.PI * 2);
    ctx.stroke();
    ink(pink, unit * .003);
    ctx.beginPath();
    ctx.ellipse(x, y, unit * .082, unit * .036, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (point && effects.flames) {
    for (let i = -2; i <= 2; i++) {
      const x = point.x * w + i * unit * .019;
      const y = point.y * h;
      const size = unit * (.05 + .026 * (1 + Math.sin(time * 16 + i * 2)) / 2);
      const gradient = ctx.createLinearGradient(x, y, x, y - size);
      gradient.addColorStop(0, '#fff3a2');
      gradient.addColorStop(.45, '#ff9e28');
      gradient.addColorStop(1, '#ff345e');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(x - size * .26, y);
      ctx.quadraticCurveTo(x - size * .56, y - size * .38, x + size * .12, y - size);
      ctx.quadraticCurveTo(x + size * .02, y - size * .54, x + size * .52, y - size * .31);
      ctx.quadraticCurveTo(x + size * .49, y, x - size * .26, y);
      ctx.fill();
    }
  }

  if (effects.lightning) {
    const x = point ? point.x * w : .76 * w;
    const y = point ? point.y * h : .47 * h;
    const flicker = Math.sin(time * 19) * unit * .012;
    const bolt = () => {
      ctx.beginPath();
      ctx.moveTo(x + unit * .15 + flicker, 0);
      ctx.lineTo(x + unit * .02, y * .42);
      ctx.lineTo(x + unit * .08 + flicker, y * .34);
      ctx.lineTo(x - unit * .05, y * .78);
      ctx.stroke();
    };
    ink('rgba(255,56,135,.55)', unit * .018); bolt();
    ink('#fff5fa', unit * .005); bolt();
  }

  if (effects.headline.trim()) {
    const size = Math.round(unit * .080);
    const slide = (1 - Math.min(1, time * 4)) * unit * .06;
    const x = w * .075 - slide;
    const y = h * .095;
    ctx.save();
    ctx.translate(x, y);
    ctx.font = `900 ${size}px Inter, system-ui, sans-serif`;
    ctx.textBaseline = 'top';
    const headline = effects.headline.trim().toUpperCase();
    const maxWidth = w * .85;
    if (effects.preset === 'comic') {
      ctx.fillStyle = 'rgba(26,8,27,.8)';
      ctx.fillRect(-unit * .025, -unit * .01, Math.min(maxWidth, ctx.measureText(headline).width) + unit * .05, size * 1.35);
    }
    ink('#200b21', size * .14);
    ctx.strokeText(headline, 0, 0, maxWidth);
    ctx.fillStyle = effects.preset === 'fire' ? yellow : '#fff';
    ctx.fillText(headline, 0, 0, maxWidth);
    ctx.fillStyle = pink;
    ctx.fillRect(0, size * 1.13, Math.min(unit * .27, maxWidth), Math.max(2, unit * .009));
    ctx.restore();
  }
  ctx.restore();
}

/** Original percussion pulse, mixed into the export only. */
export function addHighlightPulse(audio: AudioContext, output: AudioNode, duration: number) {
  for (let i = 0; i < Math.min(300, Math.ceil(duration / .34)); i++) {
    const when = audio.currentTime + i * .34;
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    tone.type = i % 4 === 0 ? 'sine' : 'triangle';
    tone.frequency.setValueAtTime(i % 4 === 0 ? 105 : 180, when);
    tone.frequency.exponentialRampToValueAtTime(i % 4 === 0 ? 45 : 105, when + .12);
    gain.gain.setValueAtTime(i % 4 === 0 ? .15 : .04, when);
    gain.gain.exponentialRampToValueAtTime(.001, when + .14);
    tone.connect(gain).connect(output);
    tone.start(when);
    tone.stop(when + .15);
  }
}

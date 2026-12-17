import { memo } from 'react';
import { BASEBALL_FIELD, FULL_COURT, HALF_COURT, SOCCER_PITCH, type SurfaceId } from '@/lib/surfaces';

/**
 * Markings for every whiteboard surface, all in the shared 100 x 140 viewBox.
 * Real-world dimensions are scaled uniformly (one scale per surface), so the
 * proportions are accurate: lane 16 ft x 19 ft, three-point radius 23.75 ft,
 * penalty box 40.3 m x 16.5 m, bases 90 ft apart, and so on.
 */

const LINE = '#FFFFFF';

// ------------------------------------------------------------------ football
function FootballArt({ showRushLine }: { showRushLine: boolean }) {
  return (
    <>
      <rect x="0" y="0" width="100" height="140" fill="#1a5f1a" />
      <rect x="0" y="0" width="100" height="20" fill="#8B0000" opacity="0.3" />
      <rect x="0" y="120" width="100" height="20" fill="#8B0000" opacity="0.3" />
      <text x="50" y="12" textAnchor="middle" fill="white" fontSize="6" fontWeight="bold" opacity="0.5">END ZONE</text>
      <text x="50" y="132" textAnchor="middle" fill="white" fontSize="6" fontWeight="bold" opacity="0.5">END ZONE</text>
      {[20, 40, 60, 80, 100, 120].map((y, i) => (
        <g key={`yard-${i}`}>
          <line x1="0" y1={y} x2="100" y2={y} stroke="white" strokeWidth="0.5" opacity="0.7" />
          <text x="3" y={y - 1.5} fill="white" fontSize="4" opacity="0.6">{i === 0 || i === 5 ? 'GL' : `${i * 10}`}</text>
        </g>
      ))}
      <line x1="0" y1="70" x2="100" y2="70" stroke="white" strokeWidth="1.5" />
      <text x="50" y="67" textAnchor="middle" fill="white" fontSize="5" fontWeight="bold">50</text>
      <rect x="0" y="10" width="100" height="10" fill="#FFD700" opacity="0.12" />
      <rect x="0" y="110" width="100" height="10" fill="#FFD700" opacity="0.12" />
      {showRushLine && (
        <line x1="0" y1="56" x2="100" y2="56" stroke="#FF4444" strokeWidth="0.5" strokeDasharray="4,2" opacity="0.6" />
      )}
      {[30, 50, 70, 90, 110].map((y) => (
        <g key={`hash-${y}`}>
          <line x1="33" y1={y} x2="33" y2={y + 3} stroke="white" strokeWidth="0.4" opacity="0.5" />
          <line x1="67" y1={y} x2="67" y2={y + 3} stroke="white" strokeWidth="0.4" opacity="0.5" />
        </g>
      ))}
    </>
  );
}

// ---------------------------------------------------------------- basketball
interface CourtGeo {
  /** feet across the court (0..50) to x */
  fx: (ft: number) => number;
  /** feet in from this end's baseline to y */
  fy: (ft: number) => number;
  /** units per foot */
  s: number;
  /** true for the bottom basket (everything mirrors vertically) */
  flip: boolean;
}

/** One basket end: lane, free-throw circle, restricted area, backboard, rim, three-point line. */
function BasketEnd({ fx, fy, s, flip }: CourtGeo) {
  const sw = (v: 0 | 1): 0 | 1 => (flip ? ((1 - v) as 0 | 1) : v);
  const cx = fx(25);
  const rimY = fy(5.25);
  const laneL = fx(17);
  const laneR = fx(33);
  const baseY = fy(0);
  const ftY = fy(19);
  const r3 = 23.75 * s;
  // The arc meets the corner lines where x = 3 ft: dy = sqrt(23.75^2 - 22^2) = 8.95 ft past the rim.
  const cornerY = fy(5.25 + Math.sqrt(23.75 * 23.75 - 22 * 22));
  const rimR = Math.max(1.05, 0.75 * s);
  return (
    <g>
      <rect x={laneL} y={Math.min(baseY, ftY)} width={laneR - laneL} height={Math.abs(ftY - baseY)} fill="#B5532A" opacity="0.42" />
      <path d={`M ${laneL} ${baseY} L ${laneL} ${ftY} L ${laneR} ${ftY} L ${laneR} ${baseY}`} fill="none" stroke={LINE} strokeWidth="0.7" />
      <path d={`M ${fx(19)} ${ftY} A ${6 * s} ${6 * s} 0 0 ${sw(0)} ${fx(31)} ${ftY}`} fill="none" stroke={LINE} strokeWidth="0.7" />
      <path d={`M ${fx(19)} ${ftY} A ${6 * s} ${6 * s} 0 0 ${sw(1)} ${fx(31)} ${ftY}`} fill="none" stroke={LINE} strokeWidth="0.6" strokeDasharray="1.6,1.2" />
      <path d={`M ${fx(21)} ${rimY} A ${4 * s} ${4 * s} 0 0 ${sw(0)} ${fx(29)} ${rimY}`} fill="none" stroke={LINE} strokeWidth="0.5" />
      <path d={`M ${fx(3)} ${baseY} L ${fx(3)} ${cornerY} A ${r3} ${r3} 0 0 ${sw(0)} ${fx(47)} ${cornerY} L ${fx(47)} ${baseY}`} fill="none" stroke={LINE} strokeWidth="0.8" />
      <line x1={fx(22)} y1={fy(4)} x2={fx(28)} y2={fy(4)} stroke={LINE} strokeWidth="1" />
      <line x1={cx} y1={fy(4)} x2={cx} y2={flip ? rimY + rimR : rimY - rimR} stroke={LINE} strokeWidth="0.5" />
      <circle cx={cx} cy={rimY} r={rimR} fill="none" stroke="#FF6A00" strokeWidth="0.8" />
    </g>
  );
}

function BasketballHalfArt() {
  const { s, x0, y0 } = HALF_COURT; // 50 ft across -> 96 units
  const geo: CourtGeo = { fx: (ft) => x0 + ft * s, fy: (ft) => y0 + ft * s, s, flip: false };
  const midY = y0 + 47 * s; // half-court line
  return (
    <>
      <rect x="0" y="0" width="100" height="140" fill="#8A5A2B" />
      <rect x={x0} y={y0} width={50 * s} height={47 * s} fill="#D9A566" />
      <rect x={x0} y={midY} width={50 * s} height={140 - midY} fill="#CF9A5B" opacity="0.85" />
      <rect x={x0} y={y0} width={50 * s} height={47 * s} fill="none" stroke={LINE} strokeWidth="0.9" />
      <line x1={x0} y1={midY} x2={x0 + 50 * s} y2={midY} stroke={LINE} strokeWidth="0.9" />
      <line x1={x0} y1={midY} x2={x0} y2="140" stroke={LINE} strokeWidth="0.6" strokeDasharray="2,1.6" opacity="0.7" />
      <line x1={x0 + 50 * s} y1={midY} x2={x0 + 50 * s} y2="140" stroke={LINE} strokeWidth="0.6" strokeDasharray="2,1.6" opacity="0.7" />
      <path d={`M ${50 - 6 * s} ${midY} A ${6 * s} ${6 * s} 0 0 1 ${50 + 6 * s} ${midY}`} fill="none" stroke={LINE} strokeWidth="0.8" />
      <text x="50" y="124" textAnchor="middle" fill="white" fontSize="5" fontWeight="bold" opacity="0.35">BACKCOURT</text>
      <BasketEnd {...geo} />
    </>
  );
}

function BasketballFullArt() {
  const { lengthFt: L, widthFt: W, y0, s, x0 } = FULL_COURT;
  const top: CourtGeo = { fx: (ft) => x0 + ft * s, fy: (ft) => y0 + ft * s, s, flip: false };
  const bottom: CourtGeo = { fx: (ft) => x0 + ft * s, fy: (ft) => y0 + (L - ft) * s, s, flip: true };
  const midY = y0 + (L / 2) * s;
  return (
    <>
      <rect x="0" y="0" width="100" height="140" fill="#8A5A2B" />
      <rect x={x0} y={y0} width={W * s} height={L * s} fill="#D9A566" />
      <rect x={x0} y={y0} width={W * s} height={L * s} fill="none" stroke={LINE} strokeWidth="0.9" />
      <line x1={x0} y1={midY} x2={x0 + W * s} y2={midY} stroke={LINE} strokeWidth="0.9" />
      <circle cx="50" cy={midY} r={6 * s} fill="none" stroke={LINE} strokeWidth="0.8" />
      <circle cx="50" cy={midY} r={2 * s} fill="none" stroke={LINE} strokeWidth="0.6" />
      <BasketEnd {...top} />
      <BasketEnd {...bottom} />
    </>
  );
}

// -------------------------------------------------------------------- soccer
function SoccerArt() {
  const { lengthM: L, widthM: W, y0, s, x0 } = SOCCER_PITCH;
  const x1 = x0 + W * s;
  const y1 = y0 + L * s;
  const midX = x0 + (W / 2) * s;
  const midY = y0 + (L / 2) * s;
  const stripes = Array.from({ length: 10 }, (_, i) => i);
  const end = (flip: boolean) => {
    const fx = (m: number) => x0 + m * s;
    const fy = (m: number) => (flip ? y1 - m * s : y0 + m * s);
    const sw = flip ? 1 : 0;
    const arcDx = Math.sqrt(9.15 * 9.15 - 5.5 * 5.5); // penalty arc meets the box line
    return (
      <g key={flip ? 'bottom' : 'top'}>
        <rect x={fx(34 - 20.16)} y={Math.min(fy(0), fy(16.5))} width={40.32 * s} height={16.5 * s} fill="none" stroke={LINE} strokeWidth="0.6" />
        <rect x={fx(34 - 9.16)} y={Math.min(fy(0), fy(5.5))} width={18.32 * s} height={5.5 * s} fill="none" stroke={LINE} strokeWidth="0.6" />
        <circle cx={fx(34)} cy={fy(11)} r="0.7" fill={LINE} />
        <path d={`M ${fx(34 - arcDx)} ${fy(16.5)} A ${9.15 * s} ${9.15 * s} 0 0 ${sw} ${fx(34 + arcDx)} ${fy(16.5)}`} fill="none" stroke={LINE} strokeWidth="0.6" />
        <rect x={fx(34 - 3.66)} y={Math.min(fy(0), fy(-2))} width={7.32 * s} height={2 * s} fill="rgba(255,255,255,0.15)" stroke={LINE} strokeWidth="0.6" />
      </g>
    );
  };
  const r = 1 * s; // corner arc radius, 1 m
  return (
    <>
      <rect x="0" y="0" width="100" height="140" fill="#1F5E26" />
      {stripes.map((i) => (
        <rect key={i} x={x0} y={y0 + (i * L * s) / 10} width={W * s} height={(L * s) / 10} fill={i % 2 ? '#2E7D32' : '#2A7230'} />
      ))}
      <rect x={x0} y={y0} width={W * s} height={L * s} fill="none" stroke={LINE} strokeWidth="0.8" />
      <line x1={x0} y1={midY} x2={x1} y2={midY} stroke={LINE} strokeWidth="0.7" />
      <circle cx={midX} cy={midY} r={9.15 * s} fill="none" stroke={LINE} strokeWidth="0.7" />
      <circle cx={midX} cy={midY} r="0.8" fill={LINE} />
      {end(false)}
      {end(true)}
      <path d={`M ${x0 + r} ${y0} A ${r} ${r} 0 0 1 ${x0} ${y0 + r}`} fill="none" stroke={LINE} strokeWidth="0.6" />
      <path d={`M ${x1 - r} ${y0} A ${r} ${r} 0 0 0 ${x1} ${y0 + r}`} fill="none" stroke={LINE} strokeWidth="0.6" />
      <path d={`M ${x0 + r} ${y1} A ${r} ${r} 0 0 0 ${x0} ${y1 - r}`} fill="none" stroke={LINE} strokeWidth="0.6" />
      <path d={`M ${x1 - r} ${y1} A ${r} ${r} 0 0 1 ${x1} ${y1 - r}`} fill="none" stroke={LINE} strokeWidth="0.6" />
    </>
  );
}

// ------------------------------------------------------------------ baseball
function BaseballArt() {
  const { s, home } = BASEBALL_FIELD; // units per foot: 90 ft bases, 330 ft to the fence
  const d = 90 * Math.SQRT1_2 * s; // base offset along each axis
  const first = { x: home.x + d, y: home.y - d };
  const third = { x: home.x - d, y: home.y - d };
  const second = { x: home.x, y: home.y - 2 * d };
  const mound = { x: 50, y: home.y - 60.5 * s };
  const fence = 330 * s;
  const track = fence - 30 * s;
  const fenceEdgeY = home.y - Math.sqrt(fence * fence - 50 * 50);
  const trackEdgeY = home.y - Math.sqrt(track * track - 50 * 50);
  const base = (p: { x: number; y: number }, key: string) => (
    <rect key={key} x={p.x - 1.5} y={p.y - 1.5} width="3" height="3" fill="#FFFFFF" transform={`rotate(45 ${p.x} ${p.y})`} />
  );
  return (
    <>
      <defs>
        <clipPath id="bb-fair-clip">
          <polygon points={`${home.x},${home.y} ${home.x + 120},${home.y - 120} ${home.x - 120},${home.y - 120}`} />
        </clipPath>
      </defs>
      {/* beyond the fence */}
      <rect x="0" y="0" width="100" height="140" fill="#14301A" />
      {/* foul territory and outfield grass inside the fence */}
      <path d={`M 0 ${fenceEdgeY} A ${fence} ${fence} 0 0 1 100 ${fenceEdgeY} L 100 140 L 0 140 Z`} fill="#2E7D32" />
      <path d={`M 0 ${trackEdgeY} A ${track} ${track} 0 0 1 100 ${trackEdgeY} L 100 ${fenceEdgeY} A ${fence} ${fence} 0 0 0 0 ${fenceEdgeY} Z`} fill="#A0673B" opacity="0.8" />
      <path d={`M 0 ${fenceEdgeY} A ${fence} ${fence} 0 0 1 100 ${fenceEdgeY}`} fill="none" stroke="#F5C518" strokeWidth="1.4" />
      {/* infield dirt (95 ft arc from the mound) and home plate circle, fair territory only */}
      <g clipPath="url(#bb-fair-clip)">
        <circle cx={mound.x} cy={mound.y} r={95 * s} fill="#B9803F" />
        <circle cx={home.x} cy={home.y} r={13 * s + 2.5} fill="#B9803F" />
        {/* infield grass inside the base paths */}
        <polygon
          points={`${home.x},${home.y - 7} ${first.x - 5},${first.y} ${second.x},${second.y + 6} ${third.x + 5},${third.y}`}
          fill="#2E7D32"
        />
      </g>
      {/* base paths */}
      <polyline points={`${home.x},${home.y} ${first.x},${first.y} ${second.x},${second.y} ${third.x},${third.y} ${home.x},${home.y}`} fill="none" stroke="#FFFFFF" strokeWidth="0.5" opacity="0.7" />
      {/* foul lines */}
      <line x1={home.x} y1={home.y} x2={home.x + 80} y2={home.y - 80} stroke={LINE} strokeWidth="0.8" />
      <line x1={home.x} y1={home.y} x2={home.x - 80} y2={home.y - 80} stroke={LINE} strokeWidth="0.8" />
      {/* mound and rubber */}
      <circle cx={mound.x} cy={mound.y} r={9 * s + 0.6} fill="#C99455" stroke="#A9743A" strokeWidth="0.4" />
      <rect x={mound.x - 1.4} y={mound.y - 0.4} width="2.8" height="0.8" fill={LINE} />
      {/* batter's boxes */}
      <rect x={home.x - 8} y={home.y - 4} width="5" height="9" fill="none" stroke={LINE} strokeWidth="0.4" />
      <rect x={home.x + 3} y={home.y - 4} width="5" height="9" fill="none" stroke={LINE} strokeWidth="0.4" />
      {/* bases and home plate */}
      {base(first, 'first')}
      {base(second, 'second')}
      {base(third, 'third')}
      <polygon points={`${home.x - 2},${home.y - 1} ${home.x + 2},${home.y - 1} ${home.x + 2},${home.y + 1} ${home.x},${home.y + 3} ${home.x - 2},${home.y + 1}`} fill={LINE} />
    </>
  );
}

// ------------------------------------------------------------------ practice
function PracticeArt() {
  const lines = Array.from({ length: 9 }, (_, i) => (i + 1) * 10);
  return (
    <>
      <rect x="0" y="0" width="100" height="140" fill="#2F7D3A" />
      {lines.map((x) => (
        <line key={`v${x}`} x1={x} y1="0" x2={x} y2="140" stroke={LINE} strokeWidth="0.25" opacity={x % 20 === 0 ? 0.2 : 0.1} />
      ))}
      {Array.from({ length: 13 }, (_, i) => (i + 1) * 10).map((y) => (
        <line key={`h${y}`} x1="0" y1={y} x2="100" y2={y} stroke={LINE} strokeWidth="0.25" opacity={y % 20 === 0 ? 0.2 : 0.1} />
      ))}
      <rect x="1" y="1" width="98" height="138" fill="none" stroke={LINE} strokeWidth="0.6" opacity="0.5" />
    </>
  );
}

export const SurfaceArt = memo(function SurfaceArt({
  surface,
  showRushLine = true,
}: {
  surface: SurfaceId;
  showRushLine?: boolean;
}) {
  return (
    <g data-testid={`surface-art-${surface}`} data-surface-art={surface}>
      {surface === 'football' && <FootballArt showRushLine={showRushLine} />}
      {surface === 'basketball-half' && <BasketballHalfArt />}
      {surface === 'basketball-full' && <BasketballFullArt />}
      {surface === 'soccer' && <SoccerArt />}
      {surface === 'baseball' && <BaseballArt />}
      {surface === 'practice' && <PracticeArt />}
    </g>
  );
});

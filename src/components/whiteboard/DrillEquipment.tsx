import type { DrillObject } from '@/lib/drills';

/** SVG symbol for one piece of drill equipment, centered on (0, 0) in field units. */
export function EquipmentSymbol({ obj, selected = false }: { obj: DrillObject; selected?: boolean }) {
  const rot = obj.rotation ?? 0;
  return (
    <g transform={rot ? `rotate(${rot})` : undefined}>
      {selected && <circle r="7" fill="none" stroke="#FFFFFF" strokeWidth="0.7" strokeDasharray="1.6,1.2" />}
      {obj.type === 'cone' && (
        <>
          <ellipse cx="0" cy="2.6" rx="3.6" ry="1.2" fill="#C2410C" />
          <polygon points="0,-3.6 2.9,2.6 -2.9,2.6" fill="#FF7A1A" stroke="#7A3300" strokeWidth="0.35" />
          <line x1="-1.5" y1="0.2" x2="1.5" y2="0.2" stroke="#FFFFFF" strokeWidth="0.8" />
        </>
      )}
      {obj.type === 'disc' && (
        <>
          <ellipse rx="3.2" ry="1.7" fill="#F97316" stroke="#7A3300" strokeWidth="0.35" />
          <ellipse rx="1.1" ry="0.6" fill="#431407" />
        </>
      )}
      {obj.type === 'bag' && (
        <>
          <ellipse cx="0" cy="3.6" rx="2.9" ry="1.1" fill="#1E3A8A" />
          <rect x="-2.1" y="-5" width="4.2" height="8.6" rx="2" fill="#2563EB" stroke="#172554" strokeWidth="0.4" />
          <line x1="-2.1" y1="-1" x2="2.1" y2="-1" stroke="#FFFFFF" strokeWidth="0.6" />
        </>
      )}
      {obj.type === 'sled' && (
        <>
          <rect x="-4.6" y="1.6" width="9.2" height="1.6" rx="0.6" fill="#6B7280" stroke="#1F2937" strokeWidth="0.3" />
          <rect x="-3.2" y="-4.4" width="6.4" height="6" rx="1.2" fill="#DC2626" stroke="#7F1D1D" strokeWidth="0.4" />
          <line x1="0" y1="-4.4" x2="0" y2="1.6" stroke="#7F1D1D" strokeWidth="0.4" />
        </>
      )}
      {obj.type === 'marker' && (
        <>
          <rect x="-3.4" y="-2.6" width="6.8" height="5.2" rx="0.9" fill="#FFFFFF" stroke="#111827" strokeWidth="0.4" />
          <text textAnchor="middle" dy="1.3" fill="#111827" fontSize="3.4" fontWeight="bold" style={{ pointerEvents: 'none' }}>{obj.label ?? ''}</text>
        </>
      )}
      {obj.type === 'ladder' && (
        <>
          <line x1="-2.8" y1="-9" x2="-2.8" y2="9" stroke="#FACC15" strokeWidth="0.8" />
          <line x1="2.8" y1="-9" x2="2.8" y2="9" stroke="#FACC15" strokeWidth="0.8" />
          {Array.from({ length: 9 }, (_, i) => (
            <line key={i} x1="-2.8" y1={-9 + i * 2.25} x2="2.8" y2={-9 + i * 2.25} stroke="#FACC15" strokeWidth="0.7" />
          ))}
        </>
      )}
      {obj.type === 'dot' && (
        <>
          <circle r="2.4" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="0.6" />
          <circle r="0.8" fill="#FFFFFF" />
        </>
      )}
      {obj.type === 'flag' && (
        <>
          <line x1="0" y1="3.4" x2="0" y2="-5.2" stroke="#E5E7EB" strokeWidth="0.7" />
          <polygon points="0,-5.2 5,-3.4 0,-1.6" fill="#EF4444" stroke="#7F1D1D" strokeWidth="0.3" />
        </>
      )}
      {obj.type === 'hurdle' && (
        <>
          <line x1="-4.8" y1="0" x2="4.8" y2="0" stroke="#A3E635" strokeWidth="1.3" strokeLinecap="round" />
          <line x1="-4.8" y1="0" x2="-4.8" y2="2.6" stroke="#65A30D" strokeWidth="0.9" />
          <line x1="4.8" y1="0" x2="4.8" y2="2.6" stroke="#65A30D" strokeWidth="0.9" />
        </>
      )}
      {obj.type === 'ball' && (
        <g transform="rotate(-30)">
          <ellipse rx="3" ry="1.9" fill="#8B4513" stroke="#3B1D08" strokeWidth="0.4" />
          <line x1="-1" y1="0" x2="1" y2="0" stroke="#FFFFFF" strokeWidth="0.5" />
        </g>
      )}
      {obj.type === 'coach' && (
        <>
          <circle r="3.4" fill="#111827" stroke="#FFFFFF" strokeWidth="0.8" />
          <text textAnchor="middle" dy="1.3" fill="#FFFFFF" fontSize="3.6" fontWeight="bold" style={{ pointerEvents: 'none' }}>C</text>
        </>
      )}
      {obj.label && obj.type !== 'marker' && (
        <text y="-6" textAnchor="middle" fill="#FFFFFF" fontSize="2.8" fontWeight="bold" style={{ pointerEvents: 'none' }}>{obj.label}</text>
      )}
    </g>
  );
}

import { POSITION_COLORS, OFFENSIVE_POSITIONS, DEFENSIVE_POSITIONS, PlayType } from '@/types/playbook';
import { cn } from '@/lib/utils';

interface PositionPaletteProps {
  playType: PlayType;
  onPositionAdd: (position: string) => void;
  disabled?: boolean;
}

export function PositionPalette({ playType, onPositionAdd, disabled }: PositionPaletteProps) {
  const positions = playType === 'offense' ? OFFENSIVE_POSITIONS : DEFENSIVE_POSITIONS;

  return (
    <div className="flex flex-wrap gap-2">
      {positions.map((pos) => (
        <button
          key={pos}
          onClick={() => onPositionAdd(pos)}
          disabled={disabled}
          className={cn(
            "w-12 h-12 rounded-full flex items-center justify-center",
            "text-xs font-bold border-2 transition-all",
            "hover:scale-110 active:scale-95",
            disabled && "opacity-50 cursor-not-allowed"
          )}
          style={{
            backgroundColor: POSITION_COLORS[pos],
            borderColor: '#000',
            color: pos === 'QB' ? '#000' : '#FFF',
          }}
        >
          {pos}
        </button>
      ))}
    </div>
  );
}

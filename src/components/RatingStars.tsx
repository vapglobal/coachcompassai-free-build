import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';

interface RatingStarsProps {
  value: number;
  onChange?: (value: number) => void;
  max?: number;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function RatingStars({ 
  value, 
  onChange, 
  max = 5, 
  disabled = false,
  size = 'md' 
}: RatingStarsProps) {
  const sizeClasses = {
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-6 h-6',
  };

  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: max }, (_, i) => (
        <button
          key={i}
          type="button"
          disabled={disabled}
          onClick={() => onChange?.(i + 1)}
          className={cn(
            "transition-all duration-150",
            !disabled && "hover:scale-110 cursor-pointer",
            disabled && "cursor-default"
          )}
        >
          <Star
            className={cn(
              sizeClasses[size],
              "rating-star",
              i < value ? "rating-star-filled fill-primary" : "rating-star-empty"
            )}
          />
        </button>
      ))}
    </div>
  );
}

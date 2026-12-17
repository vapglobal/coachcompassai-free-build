import { useState } from 'react';
import { MetricType, METRIC_LABELS } from '@/types';
import { cn } from '@/lib/utils';

interface StatButtonProps {
  metricType: MetricType;
  count: number;
  onRecord: () => void;
  disabled?: boolean;
}

export function StatButton({ metricType, count, onRecord, disabled }: StatButtonProps) {
  const [flash, setFlash] = useState<'green' | 'gold' | null>(null);
  const config = METRIC_LABELS[metricType];

  const handleClick = () => {
    if (disabled) return;
    
    onRecord();
    
    // Flash animation
    const flashColor = config.color === 'success' ? 'green' : 'gold';
    setFlash(flashColor);
    setTimeout(() => setFlash(null), 300);
  };

  return (
    <button
      onClick={handleClick}
      disabled={disabled}
      className={cn(
        "stat-btn",
        flash === 'green' && "flash-green",
        flash === 'gold' && "flash-gold",
        disabled && "opacity-50 cursor-not-allowed"
      )}
    >
      <span className="text-3xl">{config.icon}</span>
      <span className="font-semibold text-sm">{config.label}</span>
      <span className="text-2xl font-black text-primary">{count}</span>
    </button>
  );
}

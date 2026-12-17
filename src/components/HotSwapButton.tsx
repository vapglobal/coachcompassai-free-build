import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface HotSwapButtonProps {
  onClick: () => void;
  disabled?: boolean;
}

export function HotSwapButton({ onClick, disabled }: HotSwapButtonProps) {
  return (
    <Button
      onClick={onClick}
      disabled={disabled}
      className="hot-swap-btn w-full py-6 text-lg gap-2"
      variant="destructive"
      size="lg"
    >
      <AlertTriangle className="w-6 h-6" />
      RED ALERT - SWITCH TO COMPETITIVE
      <AlertTriangle className="w-6 h-6" />
    </Button>
  );
}

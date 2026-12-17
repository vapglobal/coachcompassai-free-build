import { cn } from '@/lib/utils';

interface PoweredByFooterProps {
  className?: string;
  variant?: 'fixed' | 'inline' | 'print-only';
}

/**
 * Branding footer component - now primarily for printouts
 * The main branding is in the header - this is only for print contexts
 */
export function PoweredByFooter({ className, variant = 'print-only' }: PoweredByFooterProps) {
  // Print-only variant - hidden on screen, visible on print
  if (variant === 'print-only') {
    return (
      <div className={cn(
        "hidden print:block text-center py-4 border-t mt-8",
        className
      )}>
        <p className="text-xs italic text-gray-500">
          <span className="font-semibold">CoachCompass</span> powered by <span className="font-medium">engineware.ai</span>
        </p>
      </div>
    );
  }

  // Inline variant for documents and exports
  if (variant === 'inline') {
    return (
      <p className={cn("text-[10px] italic text-muted-foreground/60 text-center py-2", className)}>
        <span className="font-semibold">CoachCompass</span> powered by <span className="font-medium">engineware.ai</span>
      </p>
    );
  }

  // Fixed variant (deprecated - no longer used in UI)
  return null;
}

/**
 * Print header with branding - for use at the top of printed documents
 */
export function PrintHeader({ title, subtitle }: { title?: string; subtitle?: string }) {
  return (
    <div className="hidden print:flex print:items-center print:justify-between print:pb-4 print:border-b print:mb-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center">
          <span className="text-lg font-bold text-primary-foreground">CC</span>
        </div>
        <div>
          <h1 className="text-lg font-bold">CoachCompass</h1>
          <p className="text-xs text-gray-500">powered by engineware.ai</p>
        </div>
      </div>
      {title && (
        <div className="text-right">
          <h2 className="text-lg font-semibold">{title}</h2>
          {subtitle && <p className="text-sm text-gray-500">{subtitle}</p>}
        </div>
      )}
    </div>
  );
}

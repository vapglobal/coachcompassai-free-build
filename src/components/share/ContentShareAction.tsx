import { Share2 } from 'lucide-react';
import { forwardRef, type ComponentProps } from 'react';
import { Button } from '@/components/ui/button';

type Props = Omit<ComponentProps<typeof Button>, 'children'> & { label?: string; iconOnly?: boolean };

export const ContentShareAction = forwardRef<HTMLButtonElement, Props>(function ContentShareAction(
  {label = 'Share', iconOnly = false, ...props}, ref,
) {
  return (
    <Button ref={ref} type="button" aria-label={label} title={label} {...props}>
      <Share2 className="h-4 w-4" aria-hidden="true" />
      {!iconOnly && <span className="ml-2">{label}</span>}
    </Button>
  );
});

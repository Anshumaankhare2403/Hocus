import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-sm border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] font-medium transition-colors',
  {
    variants: {
      variant: {
        default: 'border-primary/40 bg-primary/10 text-foreground',
        secondary: 'border-border bg-secondary text-secondary-foreground',
        success: 'border-success/40 bg-success/15 text-success',
        warning: 'border-warning/50 bg-warning/15 text-amber-700 dark:text-amber-300',
        destructive: 'border-destructive/50 bg-destructive/15 text-destructive',
        outline: 'text-foreground border-border',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

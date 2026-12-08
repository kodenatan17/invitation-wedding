import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide whitespace-nowrap',
  {
    variants: {
      variant: {
        default: 'border-gold/30 bg-gold-soft text-gold',
        sage: 'border-sage-border bg-sage-soft text-sage',
        neutral: 'border-line bg-surface-subtle text-ink-secondary',
        warning: 'border-warning/30 bg-warning-soft text-warning',
        danger: 'border-danger/30 bg-danger-soft text-danger',
        navy: 'border-[#3B5998]/30 bg-[#3B5998]/12 text-[#3B5998] dark:text-[#93B4F5]',
        plum: 'border-[#7A5980]/30 bg-[#7A5980]/12 text-[#7A5980] dark:text-[#D0A9D8]',
        outline: 'border-line-strong bg-transparent text-ink-secondary',
      },
    },
    defaultVariants: {
      variant: 'neutral',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-semibold tracking-wide transition-colors',
  {
    variants: {
      variant: {
        default: 'border-lime/50 bg-lime/25 text-forest-900',
        secondary: 'border-forest-900/10 bg-forest-900/[0.04] text-forest-800',
        amber: 'border-ochre/40 bg-ochre/15 text-[#8a5a10]',
        blue: 'border-sky-300/50 bg-sky-100/60 text-sky-900',
        outline: 'border-forest-900/15 bg-white/50 text-forest-800',
        destructive: 'border-clay/30 bg-clay/10 text-clay',
        dark: 'border-transparent bg-forest-900 text-lime',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
)

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />
}

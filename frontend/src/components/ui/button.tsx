import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime focus-visible:ring-offset-2 focus-visible:ring-offset-sand disabled:pointer-events-none disabled:opacity-50 active:scale-[0.97] cursor-pointer',
  {
    variants: {
      variant: {
        default: 'pill-lime-glass-3d text-forest-950 hover:brightness-105',
        dark: 'pill-glass-3d text-lime hover:brightness-110',
        secondary: 'pill-white-glass-3d text-forest-900 hover:brightness-[1.03]',
        outline: 'pill-white-glass-3d text-forest-900 hover:brightness-[1.03]',
        ghost: 'text-forest-800 hover:bg-forest-900/5',
        glass: 'glass-light text-white shadow-[0_1.5px_1px_rgba(255,255,255,0.45)_inset,0_-2px_5px_rgba(0,0,0,0.28)_inset,0_10px_22px_-8px_rgba(0,0,0,0.35)] hover:bg-white/25',
        amber: 'pill-glass-3d text-lime hover:brightness-110',
        destructive: 'border border-white/25 bg-gradient-to-b from-clay to-[#9e3f2a] text-white shadow-[0_1.5px_1px_rgba(255,255,255,0.35)_inset,0_-2.5px_5px_rgba(0,0,0,0.45)_inset,0_10px_20px_-8px_rgba(200,85,61,0.5)] hover:brightness-110',
      },
      size: {
        default: 'h-11 px-5',
        sm: 'h-9 px-4 text-xs',
        lg: 'h-12 px-7 text-[15px]',
        icon: 'h-11 w-11',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button'
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
  }
)
Button.displayName = 'Button'

import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime focus-visible:ring-offset-2 focus-visible:ring-offset-sand disabled:pointer-events-none disabled:opacity-50 active:scale-[0.97] cursor-pointer',
  {
    variants: {
      variant: {
        default: 'bg-lime text-forest-950 shadow-sm hover:bg-lime-soft',
        dark: 'bg-forest-900 text-lime shadow-sm hover:bg-forest-800',
        secondary: 'bg-forest-900/5 text-forest-900 hover:bg-forest-900/10',
        outline: 'border border-forest-900/15 bg-white text-forest-900 shadow-xs hover:border-forest-900/25 hover:bg-sand/50',
        ghost: 'text-forest-800 hover:bg-forest-900/5',
        glass: 'border border-white/25 bg-white/15 text-white backdrop-blur-md hover:bg-white/25',
        amber: 'bg-forest-900 text-lime shadow-sm hover:bg-forest-800',
        destructive: 'bg-clay text-white shadow-sm hover:bg-clay/90',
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

import * as React from 'react'
import { cn } from '@/lib/utils'

const fieldBase =
  'flex w-full rounded-2xl border border-forest-900/8 bg-white/80 px-4 text-sm text-forest-900 placeholder:text-forest-700/45 backdrop-blur transition-all duration-300 hover:border-forest-900/15 focus-visible:outline-none focus-visible:border-forest-900/25 focus-visible:bg-white focus-visible:ring-4 focus-visible:ring-lime/25 disabled:cursor-not-allowed disabled:opacity-50'

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => (
    <input type={type} className={cn(fieldBase, 'h-12', className)} ref={ref} {...props} />
  )
)
Input.displayName = 'Input'

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea className={cn(fieldBase, 'min-h-[110px] py-3', className)} ref={ref} {...props} />
  )
)
Textarea.displayName = 'Textarea'

import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface NotchedCardProps {
  /** Floating dark 3D water-glass pill seated inside the top-right cutout notch. */
  notchBadge: ReactNode
  children: ReactNode
  footer?: ReactNode
  className?: string
}

/**
 * Deep dark 3D water/liquid-glass card with a smooth top-right cutout notch
 * and elevated bottom footer band.
 */
export function NotchedCard({ notchBadge, children, footer, className }: NotchedCardProps) {
  return (
    <div className={cn('lift group relative flex h-full flex-col', className)}>
      {/* Pill seated down neatly inside the 44px cutout notch */}
      <div className="absolute right-1 top-1.5 z-20 flex items-center">
        {notchBadge}
      </div>

      {/* Main notched dark 3D Liquid Glass card shell */}
      <div className="notched-card-shell card-liquid-3d relative flex flex-1 flex-col overflow-hidden rounded-[26px] text-white">
        <div className="relative z-10 flex flex-1 flex-col p-4 sm:p-6">{children}</div>

        {footer && (
          <div className="relative z-10 border-t border-white/10 bg-black/35 px-4 py-3.5 sm:px-6 sm:py-4">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}

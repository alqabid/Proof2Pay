import { useRef, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

interface FadedCarouselRowProps {
  children: ReactNode
  className?: string
  itemWidthClass?: string
}

/**
 * Horizontal snap carousel with soft left/right edge fade overlays
 * that bind the outer cards seamlessly into the #f8f7f3 page background.
 */
export function FadedCarouselRow({ children, className }: FadedCarouselRowProps) {
  const trackRef = useRef<HTMLDivElement | null>(null)

  const scrollByCard = (dir: -1 | 1) => {
    if (!trackRef.current) return
    const step = Math.max(320, trackRef.current.clientWidth * 0.65)
    trackRef.current.scrollBy({ left: dir * step, behavior: 'smooth' })
  }

  return (
    <div className={cn('relative', className)}>
      {/* Left & right background-binding fade shadows */}
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 hidden w-12 bg-gradient-to-r from-[#f8f7f3] via-[#f8f7f3]/75 to-transparent sm:block md:w-20" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 hidden w-12 bg-gradient-to-l from-[#f8f7f3] via-[#f8f7f3]/75 to-transparent sm:block md:w-20" />

      {/* Scroll controls */}
      <button
        type="button"
        onClick={() => scrollByCard(-1)}
        aria-label="Previous cards"
        className="absolute left-2 top-1/2 z-20 hidden h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-forest-900/10 bg-white/95 text-forest-900 shadow-sm transition hover:bg-lime sm:flex"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => scrollByCard(1)}
        aria-label="Next cards"
        className="absolute right-2 top-1/2 z-20 hidden h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-forest-900/10 bg-white/95 text-forest-900 shadow-sm transition hover:bg-lime sm:flex"
      >
        <ChevronRight className="h-4 w-4" />
      </button>

      <div
        ref={trackRef}
        className="no-scrollbar flex snap-x snap-mandatory gap-5 overflow-x-auto px-1 py-2 sm:px-10"
      >
        {children}
      </div>
    </div>
  )
}

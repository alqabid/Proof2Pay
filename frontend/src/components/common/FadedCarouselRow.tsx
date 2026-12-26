import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

interface FadedCarouselRowProps {
  children: ReactNode
  className?: string
  autoIntervalMs?: number
}

/**
 * Horizontal auto-gliding carousel with a clean CSS edge-fade mask
 * so the outer edges dissolve naturally into the page background without
 * covering card text in a heavy shadow box.
 */
export function FadedCarouselRow({
  children,
  className,
  autoIntervalMs = 3400,
}: FadedCarouselRowProps) {
  const trackRef = useRef<HTMLDivElement | null>(null)
  const [paused, setPaused] = useState(false)

  const scrollByCard = (dir: -1 | 1) => {
    const el = trackRef.current
    if (!el) return
    const step = 390
    if (dir === 1 && el.scrollLeft + el.clientWidth >= el.scrollWidth - 16) {
      el.scrollTo({ left: 0, behavior: 'smooth' })
      return
    }
    if (dir === -1 && el.scrollLeft <= 16) {
      el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' })
      return
    }
    el.scrollBy({ left: dir * step, behavior: 'smooth' })
  }

  useEffect(() => {
    if (paused) return
    const timer = window.setInterval(() => {
      scrollByCard(1)
    }, autoIntervalMs)
    return () => window.clearInterval(timer)
  }, [paused, autoIntervalMs])

  return (
    <div
      className={cn('relative', className)}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
    >
      {/* Scroll controls */}
      <button
        type="button"
        onClick={() => scrollByCard(-1)}
        aria-label="Previous cards"
        className="absolute left-1 top-1/2 z-20 hidden h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-forest-900/10 bg-white/95 text-forest-900 shadow-sm transition hover:bg-lime sm:flex"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => scrollByCard(1)}
        aria-label="Next cards"
        className="absolute right-1 top-1/2 z-20 hidden h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-forest-900/10 bg-white/95 text-forest-900 shadow-sm transition hover:bg-lime sm:flex"
      >
        <ChevronRight className="h-4 w-4" />
      </button>

      <div
        ref={trackRef}
        style={{
          WebkitMaskImage:
            'linear-gradient(to right, transparent 0%, black 28px, black calc(100% - 28px), transparent 100%)',
          maskImage:
            'linear-gradient(to right, transparent 0%, black 28px, black calc(100% - 28px), transparent 100%)',
        }}
        className="no-scrollbar flex snap-x snap-mandatory gap-5 overflow-x-auto px-6 py-2 sm:px-10"
      >
        {children}
      </div>
    </div>
  )
}

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

interface FadedCarouselRowProps {
  children: ReactNode
  className?: string
  /** Speed in pixels per second for the quiet continuous glide (default: 22px/s). */
  speedPxPerSec?: number
}

/**
 * Seamless, ultra-slow continuous horizontal carousel with a clean edge-fade mask.
 * Pauses immediately in place while hovered, touched, or focused, and resumes smoothly when released.
 */
export function FadedCarouselRow({
  children,
  className,
  speedPxPerSec = 22,
}: FadedCarouselRowProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null)
  const trackRef = useRef<HTMLDivElement | null>(null)
  const firstSetRef = useRef<HTMLDivElement | null>(null)
  const offsetRef = useRef(0)
  const [paused, setPaused] = useState(false)

  const applyTransform = (x: number) => {
    if (trackRef.current) {
      trackRef.current.style.transform = `translate3d(-${x}px, 0, 0)`
    }
  }

  const nudgeBy = (dir: -1 | 1) => {
    const setWidth = firstSetRef.current?.offsetWidth ?? 0
    if (setWidth <= 0) return
    const step = 360 * dir
    let next = offsetRef.current + step
    if (next < 0) next = setWidth + (next % setWidth)
    if (next >= setWidth) next = next % setWidth
    offsetRef.current = next
    applyTransform(next)
  }

  useEffect(() => {
    if (paused) return
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return
    }

    let rafId = 0
    let lastTime = performance.now()

    const tick = (now: number) => {
      const dt = Math.min(now - lastTime, 100)
      lastTime = now

      const setWidth = firstSetRef.current?.offsetWidth ?? 0
      if (setWidth > 0) {
        let next = offsetRef.current + (dt / 1000) * speedPxPerSec
        if (next >= setWidth) {
          next -= setWidth
        }
        offsetRef.current = next
        applyTransform(next)
      }

      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [paused, speedPxPerSec])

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
      {/* Manual nudge controls */}
      <button
        type="button"
        onClick={() => nudgeBy(-1)}
        aria-label="Previous cards"
        className="absolute left-1 top-1/2 z-20 hidden h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-forest-900/10 bg-white/95 text-forest-900 shadow-sm transition hover:bg-lime sm:flex"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => nudgeBy(1)}
        aria-label="Next cards"
        className="absolute right-1 top-1/2 z-20 hidden h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-forest-900/10 bg-white/95 text-forest-900 shadow-sm transition hover:bg-lime sm:flex"
      >
        <ChevronRight className="h-4 w-4" />
      </button>

      <div
        ref={viewportRef}
        style={{
          WebkitMaskImage:
            'linear-gradient(to right, transparent 0%, black 28px, black calc(100% - 28px), transparent 100%)',
          maskImage:
            'linear-gradient(to right, transparent 0%, black 28px, black calc(100% - 28px), transparent 100%)',
        }}
        className="overflow-hidden py-2"
      >
        <div ref={trackRef} className="flex w-max will-change-transform">
          <div ref={firstSetRef} className="flex shrink-0 gap-5 pr-5">
            {children}
          </div>
          <div aria-hidden className="flex shrink-0 gap-5 pr-5">
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}

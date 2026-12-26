import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'

const RING_SLIDES = [
  {
    id: 'accra',
    rings: [
      { pos: '-right-24 top-28 h-[420px] w-[420px]', border: 'border-[36px] border-sand-deep/55', anim: 'animate-[ring-drift-a_16s_ease-in-out_infinite]' },
      { pos: '-left-28 top-[42%] h-[360px] w-[360px]', border: 'border-[28px] border-forest-900/[0.03]', anim: 'animate-[ring-drift-b_18s_ease-in-out_infinite]' },
      { pos: 'right-[18%] bottom-24 h-[260px] w-[260px]', border: 'border-[22px] border-sand-deep/45', anim: 'animate-[ring-drift-a_20s_ease-in-out_infinite]' },
    ],
  },
  {
    id: 'lagos',
    rings: [
      { pos: '-left-20 top-36 h-[440px] w-[440px]', border: 'border-[38px] border-sand-deep/50', anim: 'animate-[ring-drift-b_17s_ease-in-out_infinite]' },
      { pos: '-right-28 top-[48%] h-[380px] w-[380px]', border: 'border-[30px] border-forest-900/[0.03]', anim: 'animate-[ring-drift-a_19s_ease-in-out_infinite]' },
      { pos: 'left-[22%] bottom-20 h-[240px] w-[240px]', border: 'border-[20px] border-sand-deep/45', anim: 'animate-[ring-drift-b_21s_ease-in-out_infinite]' },
    ],
  },
  {
    id: 'nairobi',
    rings: [
      { pos: 'left-1/3 -top-28 h-[380px] w-[380px]', border: 'border-[32px] border-forest-900/[0.03]', anim: 'animate-[ring-drift-a_18s_ease-in-out_infinite]' },
      { pos: '-right-20 bottom-28 h-[420px] w-[420px]', border: 'border-[36px] border-sand-deep/55', anim: 'animate-[ring-drift-b_16s_ease-in-out_infinite]' },
      { pos: '-left-16 bottom-12 h-[280px] w-[280px]', border: 'border-[24px] border-forest-900/[0.025]', anim: 'animate-[ring-drift-a_22s_ease-in-out_infinite]' },
    ],
  },
] as const

/**
 * Animated carousel of crisp decorative geometric ring accents on a solid white canvas.
 * Zero blur/glow — just clean hollow circles cycling gently in the background.
 */
export function BackgroundRings() {
  const [slide, setSlide] = useState(0)

  useEffect(() => {
    const t = window.setInterval(() => {
      setSlide((prev) => (prev + 1) % RING_SLIDES.length)
    }, 8000)
    return () => window.clearInterval(t)
  }, [])

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-white">
      {RING_SLIDES.map((group, idx) => (
        <div
          key={group.id}
          className={cn(
            'absolute inset-0 transition-all duration-[2200ms] ease-in-out',
            idx === slide ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
          )}
        >
          {group.rings.map((ring, rIdx) => (
            <div
              key={rIdx}
              className={cn('absolute rounded-full', ring.pos, ring.border, ring.anim)}
            />
          ))}
        </div>
      ))}
    </div>
  )
}

import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface CarouselSlide {
  image: string
  alt: string
  kicker?: string
  title?: string
  caption?: string
}

interface ImageCarouselProps {
  slides: CarouselSlide[]
  interval?: number
  className?: string
  /** Rendered over the image, on top of the gradient. */
  overlay?: (slide: CarouselSlide, index: number) => ReactNode
  showCaption?: boolean
  showArrows?: boolean
}

/** Crossfading Ken-Burns photo carousel with progress-bar pagination. Dependency-free. */
export function ImageCarousel({
  slides,
  interval = 6000,
  className,
  overlay,
  showCaption = true,
  showArrows = true,
}: ImageCarouselProps) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)

  const go = useCallback(
    (dir: number) => setIndex((i) => (i + dir + slides.length) % slides.length),
    [slides.length]
  )

  useEffect(() => {
    if (paused || slides.length < 2) return
    const t = window.setTimeout(() => go(1), interval)
    return () => window.clearTimeout(t)
  }, [index, paused, interval, go, slides.length])

  const current = slides[index]

  return (
    <div
      className={cn('group relative isolate overflow-hidden bg-forest-900', className)}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {slides.map((slide, i) => (
        <div
          key={slide.image + i}
          aria-hidden={i !== index}
          className={cn(
            'absolute inset-0 transition-opacity duration-[1400ms] ease-out',
            i === index ? 'opacity-100' : 'opacity-0'
          )}
        >
          <img
            src={slide.image}
            alt={slide.alt}
            className={cn('h-full w-full object-cover', i === index && 'animate-kenburns')}
          />
        </div>
      ))}

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-forest-950/85 via-forest-950/15 to-forest-950/10" />

      {overlay?.(current, index)}

      {showCaption && (current.title || current.caption) && (
        <div key={index} className="absolute inset-x-0 bottom-0 z-10 p-6 sm:p-8">
          {current.kicker && (
            <p className="animate-fade-up text-[11px] font-semibold uppercase tracking-[0.2em] text-lime">
              {current.kicker}
            </p>
          )}
          {current.title && (
            <h3
              className="mt-2 max-w-xl animate-fade-up font-display text-2xl font-semibold leading-tight text-white sm:text-3xl"
              style={{ animationDelay: '120ms' }}
            >
              {current.title}
            </h3>
          )}
          {current.caption && (
            <p
              className="mt-2 max-w-lg animate-fade-up text-sm leading-relaxed text-white/70"
              style={{ animationDelay: '220ms' }}
            >
              {current.caption}
            </p>
          )}
        </div>
      )}

      {/* progress pagination */}
      <div className="absolute right-6 top-6 z-20 flex gap-1.5 sm:right-8 sm:top-8">
        {slides.map((_, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Go to slide ${i + 1}`}
            onClick={() => setIndex(i)}
            className="relative h-1 w-8 cursor-pointer overflow-hidden rounded-full bg-white/25"
          >
            {i < index && <span className="absolute inset-0 bg-white" />}
            {i === index && (
              <span
                key={`${index}-${paused}`}
                className="progress-bar absolute inset-0 bg-lime"
                style={{ ['--duration' as string]: `${interval}ms`, animationPlayState: paused ? 'paused' : 'running' }}
              />
            )}
          </button>
        ))}
      </div>

      {showArrows && slides.length > 1 && (
        <div className="absolute bottom-6 right-6 z-20 flex gap-2 opacity-0 transition-opacity duration-300 group-hover:opacity-100 sm:bottom-8 sm:right-8">
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label="Previous slide"
            className="glass-light flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-white transition hover:bg-white hover:text-forest-900"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => go(1)}
            aria-label="Next slide"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-lime text-forest-950 transition hover:scale-105"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  )
}

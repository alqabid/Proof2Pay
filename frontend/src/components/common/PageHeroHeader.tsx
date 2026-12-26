import type { ReactNode } from 'react'
import { Eyebrow } from '@/components/common/SectionHeading'
import { cn } from '@/lib/utils'

interface PageHeroHeaderProps {
  badge: string
  title: string
  highlight?: string
  description: string
  image: string
  imageAlt?: string
  children?: ReactNode
  /** Glass strip pinned to the bottom of the hero (stats, filters…). */
  footer?: ReactNode
  className?: string
}

/** Dark, photographic, rounded hero — the same language as the home page, reused on every inner page. */
export function PageHeroHeader({
  badge,
  title,
  highlight,
  description,
  image,
  imageAlt = '',
  children,
  footer,
  className,
}: PageHeroHeaderProps) {
  return (
    <section className={cn('relative overflow-hidden bg-[#f8f7f3]', className)}>
      <div className="relative mx-auto flex min-h-[420px] max-w-[1440px] flex-col sm:min-h-[460px]">
        {/* Photographic backdrop with soft edge & bottom fade that binds into #f8f7f3 */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <img src={image} alt={imageAlt} className="h-full w-full animate-kenburns object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-forest-950/90 via-forest-950/60 to-forest-950/20" />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(12,24,18,0.68) 0%, rgba(12,24,18,0.38) 52%, rgba(248,247,243,0.82) 86%, #f8f7f3 100%)',
            }}
          />
          <div className="absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-[#f8f7f3] to-transparent sm:w-20" />
          <div className="absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#f8f7f3] to-transparent sm:w-20" />
        </div>

        <div className="h-24 shrink-0 sm:h-28" />

        <div className="relative z-10 mx-auto flex w-full max-w-[1260px] flex-1 items-center px-6 pb-8 sm:px-10">
          <div className="max-w-2xl">
            <div className="animate-fade-up">
              <Eyebrow tone="dark">{badge}</Eyebrow>
            </div>
            <h1
              className="mt-4 animate-fade-up text-balance font-display text-4xl font-semibold leading-[1.02] text-white sm:text-5xl lg:text-6xl"
              style={{ animationDelay: '100ms' }}
            >
              {title} {highlight && <span className="serif-accent text-lime">{highlight}</span>}
            </h1>
            <p
              className="mt-4 max-w-xl animate-fade-up text-base leading-relaxed text-white/80 sm:text-lg"
              style={{ animationDelay: '200ms' }}
            >
              {description}
            </p>
            {children && (
              <div className="mt-7 animate-fade-up" style={{ animationDelay: '300ms' }}>
                {children}
              </div>
            )}
          </div>
        </div>

        {footer && (
          <div className="relative z-10 mx-auto w-full max-w-[1260px] animate-fade-up px-6 pb-6 sm:px-10 sm:pb-8" style={{ animationDelay: '400ms' }}>
            {footer}
          </div>
        )}
      </div>
    </section>
  )
}

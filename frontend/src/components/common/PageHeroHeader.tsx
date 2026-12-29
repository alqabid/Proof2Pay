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
      <div className="relative mx-auto flex min-h-[300px] max-w-[1440px] flex-col sm:min-h-[460px]">
        {/* Photographic backdrop with clean dark scrim for text + subtle bottom-only blend into #f8f7f3 */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <img src={image} alt={imageAlt} className="h-full w-full animate-kenburns object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-forest-950/92 via-forest-950/70 to-forest-950/30" />
          <div className="absolute inset-0 bg-gradient-to-b from-forest-950/55 via-forest-950/25 to-forest-950/75" />
          <div
            className="absolute inset-x-0 bottom-0 h-20"
            style={{
              background:
                'linear-gradient(180deg, rgba(248,247,243,0) 0%, rgba(248,247,243,0.55) 55%, #f8f7f3 100%)',
            }}
          />
        </div>

        <div className="h-20 shrink-0 sm:h-28" />

        <div className="relative z-10 mx-auto flex w-full max-w-[1260px] flex-1 items-center px-4 pb-5 sm:px-10 sm:pb-8">
          <div className="max-w-2xl">
            <div className="animate-fade-up">
              <Eyebrow tone="dark">{badge}</Eyebrow>
            </div>
            <h1
              className="mt-3 animate-fade-up text-balance font-display text-[1.95rem] font-semibold leading-[1.06] text-white sm:mt-4 sm:text-5xl lg:text-6xl"
              style={{ animationDelay: '100ms' }}
            >
              {title} {highlight && <span className="serif-accent text-lime">{highlight}</span>}
            </h1>
            <p
              className="mt-3 max-w-xl animate-fade-up text-sm leading-relaxed text-white/80 sm:mt-4 sm:text-lg"
              style={{ animationDelay: '200ms' }}
            >
              {description}
            </p>
            {children && (
              <div className="mt-5 animate-fade-up sm:mt-7" style={{ animationDelay: '300ms' }}>
                {children}
              </div>
            )}
          </div>
        </div>

        {footer && (
          <div className="relative z-10 mx-auto w-full max-w-[1260px] animate-fade-up px-4 pb-5 sm:px-10 sm:pb-8" style={{ animationDelay: '400ms' }}>
            {footer}
          </div>
        )}
      </div>
    </section>
  )
}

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
    <section className={cn('px-3 pt-3 sm:px-5 sm:pt-4', className)}>
      <div className="grain relative mx-auto flex min-h-[480px] max-w-[1380px] flex-col overflow-hidden rounded-[32px] bg-forest-900 sm:min-h-[540px]">
        <div className="absolute inset-0 overflow-hidden">
          <img src={image} alt={imageAlt} className="h-full w-full animate-kenburns object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-forest-950/90 via-forest-950/55 to-forest-950/10" />
          <div className="absolute inset-0 bg-gradient-to-t from-forest-950/80 via-transparent to-forest-950/40" />
        </div>

        <div className="h-28 shrink-0" />

        <div className="relative z-10 mx-auto flex w-full max-w-[1260px] flex-1 items-center px-6 pb-10 sm:px-10">
          <div className="max-w-2xl">
            <div className="animate-fade-up">
              <Eyebrow tone="dark">{badge}</Eyebrow>
            </div>
            <h1
              className="mt-5 animate-fade-up text-balance font-display text-4xl font-semibold leading-[1.02] text-white sm:text-6xl"
              style={{ animationDelay: '100ms' }}
            >
              {title} {highlight && <span className="serif-accent text-lime">{highlight}</span>}
            </h1>
            <p
              className="mt-5 max-w-xl animate-fade-up text-base leading-relaxed text-white/70 sm:text-lg"
              style={{ animationDelay: '200ms' }}
            >
              {description}
            </p>
            {children && (
              <div className="mt-8 animate-fade-up" style={{ animationDelay: '300ms' }}>
                {children}
              </div>
            )}
          </div>
        </div>

        {footer && (
          <div className="relative z-10 mx-auto w-full max-w-[1260px] animate-fade-up px-4 pb-5 sm:px-8 sm:pb-7" style={{ animationDelay: '400ms' }}>
            {footer}
          </div>
        )}
      </div>
    </section>
  )
}

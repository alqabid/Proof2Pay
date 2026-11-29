import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Reveal } from '@/components/motion/Reveal'

/** Clean, unboxed editorial kicker label (no pill/oval container). */
export function Eyebrow({
  children,
  tone = 'light',
  className,
}: {
  children: ReactNode
  tone?: 'light' | 'dark'
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-block text-[11px] font-semibold uppercase tracking-[0.2em]',
        tone === 'light' ? 'text-forest-700/75' : 'text-lime',
        className
      )}
    >
      {children}
    </span>
  )
}

interface SectionHeadingProps {
  eyebrow: string
  title: ReactNode
  description?: ReactNode
  align?: 'left' | 'center'
  tone?: 'light' | 'dark'
  action?: ReactNode
  className?: string
}

/** Editorial section header: clean eyebrow text, bold tight headline, copy. */
export function SectionHeading({
  eyebrow,
  title,
  description,
  align = 'left',
  tone = 'light',
  action,
  className,
}: SectionHeadingProps) {
  return (
    <div
      className={cn(
        'flex flex-col gap-6',
        align === 'center' ? 'items-center text-center' : 'md:flex-row md:items-end md:justify-between',
        className
      )}
    >
      <Reveal className={cn('max-w-2xl', align === 'center' && 'mx-auto')}>
        <Eyebrow tone={tone}>{eyebrow}</Eyebrow>
        <h2
          className={cn(
            'mt-3 text-balance font-display text-[2.1rem] font-semibold leading-[1.05] sm:text-5xl',
            tone === 'light' ? 'text-forest-900' : 'text-white'
          )}
        >
          {title}
        </h2>
        {description && (
          <p
            className={cn(
              'mt-4 text-base leading-relaxed',
              align === 'center' && 'mx-auto max-w-xl',
              tone === 'light' ? 'text-forest-700/80' : 'text-white/65'
            )}
          >
            {description}
          </p>
        )}
      </Reveal>
      {action && <Reveal delay={150}>{action}</Reveal>}
    </div>
  )
}

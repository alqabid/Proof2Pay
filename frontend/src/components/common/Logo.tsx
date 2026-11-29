import { Link } from 'react-router-dom'
import logoDark from '@/assets/logo-dark.png'
import logoLime from '@/assets/logo-lime.png'
import logoWhite from '@/assets/logo-white.png'
import { cn } from '@/lib/utils'

export type LogoTone = 'lime' | 'white' | 'dark' | 'light'

interface LogoProps {
  className?: string
  imgClassName?: string
  to?: string
  /**
   * - `lime` / `light`: lime wordmark for dark forest or photographic backgrounds
   * - `white`: pure white wordmark for lime-green or high-contrast dark surfaces
   * - `dark`: deep forest wordmark for light sand or frosted glass surfaces
   */
  tone?: LogoTone
}

const LOGO_SRC: Record<LogoTone, string> = {
  lime: logoLime,
  light: logoLime,
  white: logoWhite,
  dark: logoDark,
}

export function Logo({ className, imgClassName, to = '/', tone = 'dark' }: LogoProps) {
  return (
    <Link to={to} className={cn('group inline-flex items-center', className)} aria-label="Proof2Pay Africa">
      <img
        src={LOGO_SRC[tone]}
        alt="Proof2Pay"
        className={cn(
          'h-7 w-auto object-contain transition-transform duration-300 group-hover:scale-[1.03] sm:h-8',
          imgClassName
        )}
      />
    </Link>
  )
}

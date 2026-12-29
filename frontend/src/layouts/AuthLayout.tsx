import { useEffect, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import authSigninImg from '@/assets/auth-signin.jpg'
import authSignupImg from '@/assets/auth-signup.jpg'
import personaKojoImg from '@/assets/persona-kojo.jpg'
import { AfricaMap } from '@/components/common/AfricaMap'
import { Logo } from '@/components/common/Logo'
import { Eyebrow } from '@/components/common/SectionHeading'
import { AmbientBackdrop } from '@/layouts/PublicLayout'
import { cn } from '@/lib/utils'

const AUTH_SLIDES = [
  {
    image: authSigninImg,
    alt: 'Young African professional working on a laptop at golden hour',
    location: 'Nairobi · East Africa',
    quote: '“One small shop brief turned into three verified projects in my portfolio.”',
    author: 'Amina Wanjiku · Marketing Graduate',
  },
  {
    image: authSignupImg,
    alt: 'Two young African creatives celebrating a completed project in a sunny courtyard',
    location: 'Lagos & Accra · West Africa',
    quote: '“We stopped asking for 3 years of experience and started hiring people who can build.”',
    author: 'Adire Studio · Lagos',
  },
  {
    image: personaKojoImg,
    alt: 'Self-taught African developer coding on a laptop',
    location: 'Pan-African · Self-taught builder',
    quote: '“No fancy CV. Just real work that speaks for itself and clients across borders.”',
    author: 'Kojo Boateng · Full-Stack Developer',
  },
]

export function AuthLayout() {
  const { pathname } = useLocation()
  const isSignup = pathname.includes('signup')
  const [slide, setSlide] = useState(isSignup ? 1 : 0)

  useEffect(() => {
    setSlide(isSignup ? 1 : 0)
  }, [isSignup])

  useEffect(() => {
    const t = window.setInterval(() => setSlide((s) => (s + 1) % AUTH_SLIDES.length), 6500)
    return () => window.clearInterval(t)
  }, [])

  const current = AUTH_SLIDES[slide]

  return (
    <div className="relative isolate flex min-h-screen bg-transparent p-2.5 sm:p-5">
      <AmbientBackdrop />

      <div className="mx-auto grid w-full max-w-[1380px] gap-4 lg:grid-cols-[1.05fr_1fr]">
        {/* Left editorial showcase — locked/sticky while the form scrolls */}
        <aside className="hidden lg:sticky lg:top-5 lg:block lg:h-[calc(100vh-2.5rem)] lg:self-start">
          <div className="grain relative flex h-full flex-col justify-between overflow-hidden rounded-[32px] bg-forest-900 p-8 text-white">
          {AUTH_SLIDES.map((s, i) => (
            <div
              key={s.image}
              className={cn(
                'absolute inset-0 transition-opacity duration-[1500ms] ease-out',
                i === slide ? 'opacity-100' : 'opacity-0'
              )}
            >
              <img
                src={s.image}
                alt={s.alt}
                className={cn('h-full w-full object-cover', i === slide && 'animate-kenburns')}
              />
            </div>
          ))}

          <div className="absolute inset-0 bg-gradient-to-t from-forest-950/90 via-forest-950/30 to-forest-950/50" />
          <div className="kente absolute inset-x-0 top-0 z-10 h-1.5 opacity-90" />

          {/* Subtle Africa Map watermark top-right */}
          <div className="pointer-events-none absolute -right-10 top-12 z-10 h-56 w-56 opacity-25">
            <AfricaMap showLabels={false} step={2.6} interactive={false} />
          </div>

          <div className="relative z-10 flex items-center justify-between">
            <Logo tone="light" />
            <Link
              to="/"
              className="glass-light inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-white transition hover:bg-white hover:text-forest-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to home
            </Link>
          </div>

          <div className="relative z-10 space-y-6">
            <Eyebrow tone="dark">{current.location}</Eyebrow>
            <blockquote key={slide} className="animate-fade-up space-y-3">
              <p className="font-display text-2xl font-medium leading-snug text-white xl:text-[1.7rem]">
                {current.quote}
              </p>
              <footer className="text-xs font-medium uppercase tracking-[0.16em] text-lime">
                {current.author}
              </footer>
            </blockquote>

            <div className="flex items-center gap-2 pt-2">
              {AUTH_SLIDES.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`Slide ${i + 1}`}
                  onClick={() => setSlide(i)}
                  className={cn(
                    'h-1.5 cursor-pointer rounded-full transition-all duration-500',
                    i === slide ? 'w-10 bg-lime' : 'w-3 bg-white/30 hover:bg-white/60'
                  )}
                />
              ))}
            </div>
          </div>
          </div>
        </aside>

        {/* Right frosted glass form area */}
        <section className="flex flex-col justify-between rounded-[32px] py-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between rounded-2xl border border-forest-900/10 bg-white/90 px-4 py-2.5 shadow-sm lg:hidden">
            <Logo tone="dark" />
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-forest-900/15 bg-sand px-3.5 py-1.5 text-xs font-medium text-forest-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Home
            </Link>
          </div>

          <div className="mx-auto my-auto w-full max-w-[460px] py-6 animate-fade-up">
            <Outlet />
          </div>

          <p className="text-center text-xs text-forest-700/55">
            Proof2Pay Africa · Connecting businesses &amp; talent across all 54 African nations
          </p>
        </section>
      </div>
    </div>
  )
}

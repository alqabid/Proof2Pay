import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { AfricaMap } from '@/components/common/AfricaMap'
import { Logo } from '@/components/common/Logo'
import { Marquee } from '@/components/common/Marquee'
import { Reveal } from '@/components/motion/Reveal'

const CURRENT_YEAR = new Date().getFullYear()

const columns = [
  {
    title: 'Platform',
    links: [
      { to: '/opportunities', label: 'Browse opportunities' },
      { to: '/proof-of-work', label: 'Proof of Work registry' },
      { to: '/signup?role=client', label: 'For businesses' },
      { to: '/signup?role=contributor', label: 'For contributors' },
    ],
  },
  {
    title: 'Intelligence',
    links: [
      { to: '/client/ai-assistant', label: 'AI project brief' },
      { to: '/contributors/con-kojo', label: 'Talent matching' },
      { to: '/contributors/con-abena', label: 'Graduate pathways' },
    ],
  },
  {
    title: 'Account',
    links: [
      { to: '/login', label: 'Sign in' },
      { to: '/signup', label: 'Create account' },
      { to: '/forgot-password', label: 'Reset password' },
    ],
  },
]

const markets = ['West Africa', 'East Africa', 'North Africa', 'Central Africa', 'Southern Africa', 'Accra', 'Lagos', 'Nairobi', 'Cairo', 'Kinshasa', 'Johannesburg', 'Dakar', 'Kigali', 'Addis Ababa']

export function Footer() {
  return (
    <footer className="px-3 pb-3 sm:px-5 sm:pb-5">
      <div className="grain relative mx-auto max-w-[1380px] overflow-hidden rounded-[32px] bg-forest-900 text-white">
        <div className="kente h-1.5 w-full opacity-90" />
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full border-[34px] border-white/[0.04]" />
        <div className="pointer-events-none absolute -bottom-24 -left-20 h-64 w-64 rounded-full border-[28px] border-lime/[0.06]" />

        <div className="relative grid gap-12 px-6 pb-10 pt-14 sm:px-12 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <Reveal>
              <Logo tone="light" />
              <h3 className="mt-8 max-w-md text-balance font-display text-3xl font-semibold leading-tight sm:text-4xl">
                Skills are everywhere in Africa. <span className="serif-accent text-lime">Opportunity</span> should be too.
              </h3>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-white/60">
                Proof2Pay turns everyday business needs into clear, paid projects, and every finished project into proof
                that a young professional can deliver.
              </p>
              <Link
                to="/signup"
                className="pill-lime-glass-3d group mt-8 inline-flex h-12 items-center gap-3 rounded-full pl-6 pr-1.5 text-sm font-semibold text-forest-950 transition hover:brightness-105"
              >
                Join Proof2Pay
                <span className="pill-glass-3d flex h-9 w-9 items-center justify-center rounded-full text-lime transition-transform duration-300 group-hover:rotate-45">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </Link>
            </Reveal>

            <div className="mt-14 grid grid-cols-2 gap-8 sm:grid-cols-3">
              {columns.map((col, i) => (
                <Reveal key={col.title} delay={i * 100}>
                  <h4 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/40">{col.title}</h4>
                  <ul className="mt-4 space-y-2.5 text-sm">
                    {col.links.map((l) => (
                      <li key={l.to}>
                        <Link to={l.to} className="text-white/75 transition hover:text-lime">
                          {l.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </Reveal>
              ))}
            </div>
          </div>

          <Reveal variant="zoom" className="relative mx-auto w-full max-w-[460px]">
            <AfricaMap className="aspect-square w-full" showLabels={false} step={1.9} />
            <div className="glass-dark absolute bottom-6 left-0 rounded-2xl px-4 py-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/50">Pan-African network</p>
              <p className="mt-1 text-sm font-medium">West · East · North · Central · Southern Africa, All 54 nations</p>
            </div>
          </Reveal>
        </div>

        <div className="relative border-y border-white/10 py-4">
          <Marquee>
            {markets.map((m) => (
              <span key={m} className="mx-6 inline-flex items-center gap-6 font-display text-2xl font-medium text-white/25 sm:text-3xl">
                {m}
                <span className="h-2 w-2 rounded-full bg-lime/60" />
              </span>
            ))}
          </Marquee>
        </div>

        <div className="relative flex flex-col items-start justify-between gap-3 px-6 py-6 text-xs text-white/40 sm:flex-row sm:items-center sm:px-12">
          <p>© {CURRENT_YEAR} Proof2Pay Africa. Built for the entire continent.</p>
          <p>Pan-African · Local currencies & USD · Multi-language support coming</p>
        </div>
      </div>
    </footer>
  )
}

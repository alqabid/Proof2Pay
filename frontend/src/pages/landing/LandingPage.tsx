import { useEffect, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Briefcase,
  Croissant,
  FileText,
  GraduationCap,
  MessageSquareText,
  Play,
  Quote,
  Terminal,
  Users,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import authSignupImg from '@/assets/auth-signup.jpg'
import authSigninImg from '@/assets/auth-signin.jpg'
import bentoTeamImg from '@/assets/bento-team.jpg'
import heroConsultationImg from '@/assets/hero-consultation.jpg'
import personaAbenaImg from '@/assets/persona-abena.jpg'
import personaKojoImg from '@/assets/persona-kojo.jpg'
import servicesYouthImg from '@/assets/services-youth.jpg'
import slideLagosImg from '@/assets/slide-lagos.jpg'
import slideNairobiImg from '@/assets/slide-nairobi.jpg'
import { AFRICA_CITIES, AfricaMap } from '@/components/common/AfricaMap'
import { FadedCarouselRow } from '@/components/common/FadedCarouselRow'
import { ImageCarousel } from '@/components/common/ImageCarousel'
import { Marquee } from '@/components/common/Marquee'
import { Eyebrow, SectionHeading } from '@/components/common/SectionHeading'
import { BriefDemo } from '@/components/home/BriefDemo'
import { CountUp } from '@/components/motion/CountUp'
import { Reveal } from '@/components/motion/Reveal'
import { ProofOfWorkCard } from '@/components/profiles/ProofOfWorkCard'
import { ProjectCard } from '@/components/projects/ProjectCard'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/contexts/AuthContext'
import { buildLoginRedirectState } from '@/lib/authRedirect'
import { useProjects, useProofOfWork } from '@/hooks/useQueries'
import { cn } from '@/lib/utils'

const HERO_SCENES = [
  {
    id: 'business',
    tab: 'For business owners',
    image: heroConsultationImg,
    alt: 'An African business owner explaining her plans to a collaborator across a table',
    title: 'Describe the problem.',
    accent: "We'll shape the project.",
    copy: 'Tell us what is holding your business back, in your own words. Proof2Pay turns it into a clear brief: the services you need, what gets delivered, and a fair budget.',
    cta: { label: 'Write my brief', to: '/client/ai-assistant' },
  },
  {
    id: 'talent',
    tab: 'For self-taught talent',
    image: personaKojoImg,
    alt: 'A young African developer coding on a laptop',
    title: 'Skills, not CVs.',
    accent: 'Land the first real client.',
    copy: 'Taught yourself React on a borrowed laptop? Good. Here, businesses pick you for what you can build, not for the years of experience you have not had the chance to get.',
    cta: { label: 'Find opportunities', to: '/opportunities' },
  },
  {
    id: 'proof',
    tab: 'For fresh graduates',
    image: personaAbenaImg,
    alt: 'A young African graduate holding a tablet in a co-working space',
    title: 'Every finished job',
    accent: 'becomes proof.',
    copy: 'Each project you deliver is approved by the client and saved to your Proof of Work record, so your next client can see what you have actually done.',
    cta: { label: 'See the registry', to: '/proof-of-work' },
  },
] as const

const SCENE_MS = 7000

const SERVICES = [
  'Brand identity',
  'Business website',
  'Social media management',
  'Product photography',
  'Bookkeeping setup',
  'Mobile money checkout',
  'Copywriting',
  'Sales decks',
  'Data dashboards',
  'Packaging design',
]

export function LandingPage() {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const { data: projects } = useProjects()
  const { data: powRecords } = useProofOfWork()
  const [scene, setScene] = useState(0)
  const [howTab, setHowTab] = useState<'business' | 'talent'>('business')

  useEffect(() => {
    const t = window.setTimeout(() => setScene((s) => (s + 1) % HERO_SCENES.length), SCENE_MS)
    return () => window.clearTimeout(t)
  }, [scene])

  const current = HERO_SCENES[scene]

  return (
    <div className="text-forest-900">
      {/* ───────────────────────── 1. HERO ───────────────────────── */}
      <section className="px-3 pt-20 sm:px-5 sm:pt-20">
        <div className="grain relative mx-auto flex min-h-[600px] max-w-[1380px] flex-col overflow-hidden rounded-[24px] bg-forest-900 sm:min-h-[780px] sm:rounded-[32px]">
          {HERO_SCENES.map((s, i) => (
            <div
              key={s.id}
              className={cn('absolute inset-0 transition-opacity duration-[1600ms] ease-out', i === scene ? 'opacity-100' : 'opacity-0')}
            >
              <img src={s.image} alt={s.alt} className={cn('h-full w-full object-cover', i === scene && 'animate-kenburns')} />
            </div>
          ))}
          <div className="absolute inset-0 bg-gradient-to-r from-forest-950/90 via-forest-950/50 to-forest-950/5" />
          <div className="absolute inset-0 bg-gradient-to-t from-forest-950/85 via-transparent to-forest-950/40" />

          <div className="h-24 shrink-0 sm:h-32" />

          <div className="relative z-10 mx-auto grid w-full max-w-[1260px] flex-1 items-center gap-10 px-6 sm:px-10 lg:grid-cols-[1.25fr_1fr]">
            <div key={current.id} className="max-w-2xl">
              <div className="animate-fade-up">
                <Eyebrow tone="dark">Proof2Pay Africa · {current.tab}</Eyebrow>
              </div>
              <h1
                className="mt-6 animate-fade-up text-balance font-display text-[2.7rem] font-semibold leading-[0.98] text-white sm:text-7xl"
                style={{ animationDelay: '120ms' }}
              >
                {current.title}
                <br />
                <span className="serif-accent text-lime">{current.accent}</span>
              </h1>
              <p className="mt-6 max-w-lg animate-fade-up text-base leading-relaxed text-white/75 sm:text-lg" style={{ animationDelay: '240ms' }}>
                {current.copy}
              </p>
              <div className="mt-9 flex animate-fade-up flex-wrap items-center gap-3" style={{ animationDelay: '360ms' }}>
                <Link
                  to={current.cta.to}
                  className="pill-lime-glass-3d group inline-flex h-13 items-center gap-3 rounded-full py-1.5 pl-6 pr-1.5 text-[15px] font-semibold text-forest-950 transition hover:brightness-105"
                >
                  {current.cta.label}
                  <span className="pill-glass-3d flex h-10 w-10 items-center justify-center rounded-full text-lime transition-transform duration-300 group-hover:rotate-45">
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </Link>
                <a href="#how" className="group inline-flex items-center gap-3 rounded-full px-2 py-2 text-sm font-medium text-white/85 hover:text-white">
                  <span className="glass-light flex h-11 w-11 items-center justify-center rounded-full transition group-hover:bg-white group-hover:text-forest-900">
                    <Play className="h-4 w-4 fill-current" />
                  </span>
                  See how it works
                </a>
              </div>
            </div>

            {/* floating brief preview */}
            <div className="relative hidden lg:block">
              <div className="animate-float">
                <BriefDemo className="ml-auto max-w-[430px]" />
              </div>
            </div>
          </div>

          {/* vertical scene index, like a magazine page counter */}
          <div className="glass-light absolute right-5 top-1/2 z-10 hidden -translate-y-1/2 flex-col items-center gap-3 rounded-full px-2 py-4 xl:flex">
            {HERO_SCENES.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setScene(i)}
                className={cn('cursor-pointer font-display text-xs font-semibold transition', i === scene ? 'text-lime' : 'text-white/40 hover:text-white')}
              >
                0{i + 1}
              </button>
            ))}
          </div>

          {/* glass tabs with live progress */}
          <div className="relative z-10 mx-auto w-full max-w-[1260px] px-4 pb-5 pt-8 sm:px-8 sm:pb-7">
            <div className="grid gap-2.5 sm:grid-cols-3">
              {HERO_SCENES.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setScene(i)}
                  className={cn(
                    'relative cursor-pointer overflow-hidden rounded-full px-5 py-3.5 text-left text-[11px] font-semibold uppercase tracking-[0.16em] transition-all duration-500',
                    i === scene
                      ? 'bg-white text-forest-900 shadow-lg'
                      : 'border border-white/15 bg-forest-950/45 text-white/80 backdrop-blur-md hover:bg-forest-950/65 hover:text-white'
                  )}
                >
                  <span className="relative z-10 flex items-center justify-between">
                    {s.tab}
                    <ArrowRight className={cn('h-3.5 w-3.5 transition', i === scene ? 'opacity-100' : 'opacity-40')} />
                  </span>
                  {i === scene && (
                    <span
                      key={scene}
                      className="progress-bar absolute inset-x-0 bottom-0 h-[3px] bg-lime"
                      style={{ ['--duration' as string]: `${SCENE_MS}ms` }}
                    />
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ───────────────────────── 2. SERVICES TICKER ───────────────────────── */}
      <section className="py-10">
        <Marquee>
          {SERVICES.map((s) => (
            <span key={s} className="mx-5 inline-flex items-center gap-5 font-display text-2xl font-medium text-forest-900/70 sm:text-[2rem]">
              {s}
              <span className="h-2 w-2 rounded-full bg-lime-deep" />
            </span>
          ))}
        </Marquee>
      </section>

      {/* ───────────────────────── 3. PEOPLE (bento) ───────────────────────── */}
      <section className="mx-auto max-w-[1300px] px-4 pb-24 sm:px-6">
        <SectionHeading
          eyebrow="The people behind it"
          title={
            <>
              Built for Kojo, Abena <span className="serif-accent">and</span> Mr. Mensah.
            </>
          }
          description="Across Africa, talented people have skills with no track record, graduates have degrees with no first job, and growing businesses have real needs with no clear brief. Proof2Pay puts everyone in the same room."
          action={
            <Button variant="outline" size="lg" asChild>
              <Link to="/signup">
                Pick your side <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          }
        />

        <div className="mt-14 grid gap-5 lg:grid-cols-3">
          {/* Kojo */}
          <Reveal className="lift group glass flex flex-col overflow-hidden rounded-[30px] p-3">
            <div className="relative h-64 overflow-hidden rounded-[24px]">
              <img src={personaKojoImg} alt="Kojo, a self-taught developer, coding on his veranda" className="h-full w-full object-cover transition-transform duration-[1200ms] group-hover:scale-105" />
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(255,255,255,0) 45%, rgba(255,255,255,0.88) 88%, #ffffff 100%)',
                }}
              />
              <span className="glass-dark absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold text-white">
                <Terminal className="h-3.5 w-3.5 text-lime" /> Self-taught developer
              </span>
            </div>
            <div className="flex flex-1 flex-col p-4 pt-3">
              <h3 className="font-display text-2xl font-semibold">Kojo, 24 · Accra</h3>
              <p className="mt-2 text-sm leading-relaxed text-forest-700/80">
                “Every job post asked for three years of experience. I had five personal projects and nobody to show them to.”
              </p>
              <div className="mt-auto flex items-center justify-between pt-5">
                <span className="text-xs font-medium text-forest-700/60">React · Python · APIs</span>
                <Link to="/contributors/con-kojo" aria-label="View Kojo's profile" className="pill-glass-3d flex h-10 w-10 items-center justify-center rounded-full text-lime transition group-hover:rotate-45">
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </Reveal>

          {/* Mr. Mensah, signature lime card */}
          <Reveal delay={120} className="lift relative flex flex-col justify-between overflow-hidden rounded-[30px] bg-lime p-7 text-forest-950">
            <div className="pointer-events-none absolute -right-10 -top-10 h-56 w-56 rounded-full border-[28px] border-forest-950/[0.06]" />
            <div className="pointer-events-none absolute -bottom-16 -left-10 h-48 w-48 rounded-full border-[22px] border-white/30" />
            <div className="relative">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-forest-950 px-3 py-1.5 text-[11px] font-semibold text-lime">
                <Croissant className="h-3.5 w-3.5" /> Business owner
              </span>
              <Quote className="mt-8 h-10 w-10 opacity-25" />
              <p className="mt-3 font-display text-[1.55rem] font-semibold leading-snug">
                I make the best meat pies in Kumasi. I just didn't know if I needed a website, a logo or{' '}
                <span className="serif-accent text-[1.75rem]">someone to post on Instagram.</span>
              </p>
            </div>
            <div className="relative mt-10 flex items-end justify-between gap-4">
              <div>
                <p className="font-display text-lg font-semibold">Mr. Mensah, 54</p>
                <p className="text-sm text-forest-950/65">Mensah Pastries · Kumasi</p>
              </div>
              <Link to="/client/ai-assistant" className="pill-glass-3d inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold text-lime transition hover:gap-3">
                Try his brief <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </Reveal>

          {/* Abena */}
          <Reveal delay={240} className="lift group glass flex flex-col overflow-hidden rounded-[30px] p-3">
            <div className="flex flex-1 flex-col p-4 pb-3">
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-forest-900/10 px-3 py-1.5 text-[11px] font-semibold text-forest-800">
                <GraduationCap className="h-3.5 w-3.5" /> Fresh graduate
              </span>
              <h3 className="mt-5 font-display text-2xl font-semibold">Abena, 23 · Legon</h3>
              <p className="mt-2 text-sm leading-relaxed text-forest-700/80">
                “I graduated with a first class in marketing. Then I spent eight months sending CVs into silence.”
              </p>
            </div>
            <div className="relative h-64 overflow-hidden rounded-[24px]">
              <img src={personaAbenaImg} alt="Abena, a fresh graduate, holding a tablet" className="h-full w-full object-cover object-top transition-transform duration-[1200ms] group-hover:scale-105" />
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'linear-gradient(0deg, rgba(12,24,18,0.55) 0%, rgba(255,255,255,0) 55%, rgba(255,255,255,0.75) 100%)',
                }}
              />
              <div className="glass absolute inset-x-3 bottom-3 flex items-center justify-between rounded-2xl px-4 py-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-forest-700/60">Proof of Work</p>
                  <p className="text-sm font-semibold">2 verified projects</p>
                </div>
                <BadgeCheck className="h-6 w-6 text-forest-700" />
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ───────────────────────── 4. HOW IT WORKS (dark) ───────────────────────── */}
      <section id="how" className="scroll-mt-24 px-3 sm:px-5">
        <div className="grain relative mx-auto max-w-[1380px] overflow-hidden rounded-[32px] bg-forest-900 px-6 py-20 sm:px-12 lg:py-24">
          <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full border-[34px] border-white/[0.03]" />
          <div className="pointer-events-none absolute -bottom-28 -left-20 h-72 w-72 rounded-full border-[28px] border-white/[0.025]" />

          <div className="relative flex flex-col justify-between gap-6 border-b border-white/10 pb-8 lg:flex-row lg:items-end">
            <SectionHeading
              tone="dark"
              eyebrow={howTab === 'business' ? 'How it works · Businesses' : 'How it works · Talent & Graduates'}
              title={
                howTab === 'business' ? (
                  <>
                    From one sentence <span className="serif-accent text-lime">to verified pay.</span>
                  </>
                ) : (
                  <>
                    From raw skills <span className="serif-accent text-lime">to paid proof.</span>
                  </>
                )
              }
              description={
                howTab === 'business'
                  ? 'Describe your business need in plain English. AI structures the work, matches verified talent, and protects payment until you approve.'
                  : 'Skip the 3-year CV trap. Apply to project gigs or company vacancies with your real skills, get paid safely, and keep verified Proof of Work.'
              }
            />

            <div className="inline-flex w-fit shrink-0 rounded-full border border-white/15 bg-white/5 p-1">
              <button
                type="button"
                onClick={() => setHowTab('business')}
                className={cn(
                  'cursor-pointer rounded-full px-4 py-2 text-xs font-semibold transition',
                  howTab === 'business'
                    ? 'bg-lime text-forest-950'
                    : 'text-white/75 hover:text-white'
                )}
              >
                For Businesses
              </button>
              <button
                type="button"
                onClick={() => setHowTab('talent')}
                className={cn(
                  'cursor-pointer rounded-full px-4 py-2 text-xs font-semibold transition',
                  howTab === 'talent'
                    ? 'bg-lime text-forest-950'
                    : 'text-white/75 hover:text-white'
                )}
              >
                For Talent &amp; Graduates
              </button>
            </div>
          </div>

          <div className="relative mt-10 grid gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
            <div>
              <ol className="space-y-3">
                {(howTab === 'business'
                  ? [
                      {
                        icon: MessageSquareText,
                        title: '1. Explain what you need in plain words',
                        text: 'Type or speak your business problem. No tech jargon needed. Our AI understands what your business actually needs.',
                      },
                      {
                        icon: FileText,
                        title: '2. Split into clear jobs & set your budget',
                        text: 'AI breaks big needs into separate specialist jobs (website, design, marketing) so you can price each part fairly, or post a company vacancy.',
                      },
                      {
                        icon: Users,
                        title: '3. Pick talent by Proof of Work',
                        text: 'Review applicants ranked on verified past deliverables and real skills, then message and hire directly.',
                      },
                      {
                        icon: BadgeCheck,
                        title: '4. Approve milestones & release pay',
                        text: 'Funds stay safe in escrow until you approve each deliverable. Finished work issues a permanent Proof of Work certificate.',
                      },
                    ]
                  : [
                      {
                        icon: Terminal,
                        title: '1. Build a skill-first profile',
                        text: 'Add your core skills, portfolio links, or personal projects. You do not need years of formal CV experience to get started.',
                      },
                      {
                        icon: Briefcase,
                        title: '2. Apply to Project Jobs or Vacancies',
                        text: 'Browse short milestone-based projects or full-time and part-time company vacancies across 54 African countries.',
                      },
                      {
                        icon: MessageSquareText,
                        title: '3. Deliver in a clear workspace',
                        text: 'Chat with the client, submit milestones on time, and receive secure payouts in your preferred currency or Mobile Money.',
                      },
                      {
                        icon: BadgeCheck,
                        title: '4. Keep your verified Proof of Work',
                        text: 'Every approved project creates a verifiable certificate you can share with future employers and clients anywhere.',
                      },
                    ]
                ).map((step) => {
                  const Icon = step.icon
                  return (
                    <li
                      key={step.title}
                      className="group flex gap-4 rounded-[22px] border border-white/10 bg-white/[0.03] p-5 transition duration-300 hover:border-lime/40 hover:bg-white/[0.06]"
                    >
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-lime/15 text-lime transition group-hover:bg-lime group-hover:text-forest-950">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="font-display text-base font-semibold text-white sm:text-lg">
                          {step.title}
                        </p>
                        <p className="mt-1 text-sm leading-relaxed text-white/65">{step.text}</p>
                      </div>
                    </li>
                  )
                })}
              </ol>

              {/* 3-pillar plain-English glossary so new users immediately understand the platform */}
              <div className="mt-6 grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
                  <p className="text-xs font-semibold text-lime">Jobs (Project Gigs)</p>
                  <p className="mt-1 text-xs leading-relaxed text-white/60">
                    Fixed-scope tasks broken down by AI with milestone payouts.
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
                  <p className="text-xs font-semibold text-lime">Vacancies</p>
                  <p className="mt-1 text-xs leading-relaxed text-white/60">
                    Ongoing full-time, part-time, or contract roles posted by companies.
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
                  <p className="text-xs font-semibold text-lime">Proof of Work</p>
                  <p className="mt-1 text-xs leading-relaxed text-white/60">
                    Client-verified certificates proving real delivered work.
                  </p>
                </div>
              </div>
            </div>

            <Reveal variant="zoom" className="lg:sticky lg:top-28 lg:self-start">
              <div className="relative">
                <BriefDemo className="relative" />
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-4">
                  <p className="text-xs text-white/70">
                    {howTab === 'business'
                      ? 'Ready to turn your idea into structured jobs?'
                      : 'Ready to find your next project or role?'}
                  </p>
                  <Link
                    to={howTab === 'business' ? '/post-project' : '/opportunities'}
                    className="inline-flex items-center gap-1.5 rounded-full bg-lime px-4 py-2 text-xs font-semibold text-forest-950 transition hover:bg-lime-soft"
                  >
                    {howTab === 'business' ? 'Try AI Assistant' : 'Browse Open Work'}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ───────────────────────── 5. AFRICA MAP ───────────────────────── */}
      <section className="mx-auto max-w-[1300px] px-4 py-24 sm:px-6 lg:py-32">
        <div className="grid items-center gap-14 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <SectionHeading
              eyebrow="Across all 54 nations"
              title={
                <>
                  Built for Africa. <span className="serif-accent">Open</span> to every corner.
                </>
              }
              description="Whether you run a bakery in West Africa, a coffee roaster in East Africa, a studio in Southern Africa, or a growing shop in North or Central Africa, no one is left out. Hire verified talent or win real work across borders, and set your own budget in local currency or USD."
            />

            <div className="mt-10 grid grid-cols-2 gap-3">
              {[
                { n: 54, s: '', label: 'African nations welcomed' },
                { n: AFRICA_CITIES.length, s: '+', label: 'Hubs across 5 regions' },
                { n: 5, s: '+', label: 'Categories & custom skills' },
                { n: 0, s: ' yrs', label: 'Experience required' },
              ].map((stat, i) => (
                <Reveal key={stat.label} delay={i * 90} className="glass rounded-[22px] p-5">
                  <p className="font-display text-4xl font-semibold tracking-tight">
                    <CountUp to={stat.n} suffix={stat.s} />
                  </p>
                  <p className="mt-1 text-sm text-forest-700/70">{stat.label}</p>
                </Reveal>
              ))}
            </div>

            <Reveal delay={200} className="mt-8 flex flex-wrap gap-2">
              {['West Africa', 'East Africa', 'North Africa', 'Central Africa', 'Southern Africa', 'Island Nations'].map((region) => (
                <span key={region} className="pill-glass-3d rounded-full px-3 py-1.5 text-xs font-semibold text-lime">
                  {region}
                </span>
              ))}
              {AFRICA_CITIES.slice(0, 8).map((c) => (
                <span key={c.name} className="pill-white-glass-3d rounded-full px-3 py-1.5 text-xs font-semibold text-forest-900">
                  {c.name}
                </span>
              ))}
            </Reveal>
          </div>

          <Reveal variant="zoom">
            <div className="relative">
              <AfricaMap
                tone="light"
                showArcs={false}
                className="mx-auto aspect-square w-full max-w-[560px]"
              />
              <p className="mt-2 text-center text-xs font-medium text-forest-700/65">
                Hover any city pin to see what&apos;s being built there
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ───────────────────────── 6. CAROUSEL ───────────────────────── */}
      <section className="mx-auto max-w-[1300px] px-4 pb-24 sm:px-6">
        <SectionHeading
          eyebrow="On the ground"
          title={
            <>
              Real work, <span className="serif-accent">happening</span> every day.
            </>
          }
          description="From solo makers and family shops to growing studios and graduates in every corner of Africa, this is who Proof2Pay is for."
        />

        <div className="mt-12 grid gap-5 lg:grid-cols-[1.6fr_1fr]">
          <Reveal variant="zoom">
            <ImageCarousel
              className="h-[460px] rounded-[30px] sm:h-[560px]"
              slides={[
                { image: slideLagosImg, alt: 'Designers reviewing brand mockups in a Lagos studio', kicker: 'Lagos · Brand identity', title: 'A four-person studio rebranding a family pharmacy.', caption: 'Matched through Proof2Pay in under a week. Two of the four had never had a paying client before.' },
                { image: slideNairobiImg, alt: 'A photographer shooting coffee packaging in Nairobi', kicker: 'Nairobi · Product photography', title: 'Making a small coffee roaster look like a big one.', caption: 'Eighteen product shots, one afternoon, delivered on milestone and approved by the client.' },
                { image: servicesYouthImg, alt: 'Young Africans learning technology in a community hub', kicker: 'Pan-African · The next wave', title: 'The talent pipeline starts much earlier than a CV.', caption: 'Coding clubs and community hubs across the continent are where tomorrow’s contributors are learning today.' },
                { image: authSignupImg, alt: 'Two young creatives celebrating in a tech hub courtyard', kicker: 'Kigali · Delivered', title: 'Milestone approved. Payment released. Proof recorded.', caption: 'The moment a project stops being a promise and becomes evidence.' },
              ]}
            />
          </Reveal>

          <div className="grid gap-5">
            <Reveal delay={120} className="lift relative overflow-hidden rounded-[30px]">
              <img src={bentoTeamImg} alt="A mixed team collaborating around a laptop" className="h-full min-h-[240px] w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-forest-950/80 to-transparent" />
              <div className="glass-dark absolute inset-x-4 bottom-4 rounded-2xl p-4 text-white">
                <p className="text-sm leading-relaxed">“We hired a recent graduate for our online store and social media. Today she supports shops across three cities.”</p>
                <p className="mt-2 text-xs text-white/55">Nadia · Boutique owner, Dakar</p>
              </div>
            </Reveal>
            <Reveal delay={220} className="lift relative flex flex-col justify-between overflow-hidden rounded-[30px] bg-forest-900 p-7 text-white">
              <div className="kente absolute inset-x-0 top-0 h-1.5" />
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-lime">Fair by design</p>
              <p className="mt-4 font-display text-2xl font-semibold leading-snug">
                No experience filter. No hidden ranking by university. <span className="serif-accent text-lime">Just the work.</span>
              </p>
              <Link to="/opportunities" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-lime hover:gap-3 transition-all">
                Browse open projects <ArrowRight className="h-4 w-4" />
              </Link>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ───────────────────────── 7. OPPORTUNITIES ───────────────────────── */}
      <section className="mx-auto max-w-[1300px] px-4 pb-24 sm:px-6">
        <SectionHeading
          eyebrow="Open right now"
          title={
            <>
              Projects <span className="serif-accent">waiting</span> for someone like you.
            </>
          }
          action={
            <Button variant="dark" size="lg" asChild>
              <Link to="/opportunities">
                All opportunities <ArrowUpRight className="h-4 w-4" />
              </Link>
            </Button>
          }
        />
        <FadedCarouselRow className="mt-10">
          {projects?.slice(0, 6).map((project, i) => (
            <Reveal key={project.id} delay={i * 90} className="w-[86vw] max-w-[380px] shrink-0 snap-center sm:w-[370px]">
              <ProjectCard
                project={project}
                onViewDetails={() => navigate('/opportunities')}
                onApply={() => {
                  if (!isAuthenticated) {
                    navigate('/login', {
                      state: buildLoginRedirectState(
                        `/opportunities?apply=${encodeURIComponent(project.id)}`,
                        `Sign in or create a Talent account to apply for "${project.title}".`,
                        'contributor'
                      ),
                    })
                    return
                  }
                  navigate(`/opportunities?apply=${encodeURIComponent(project.id)}`)
                }}
              />
            </Reveal>
          ))}
        </FadedCarouselRow>
      </section>

      {/* ───────────────────────── 8. PROOF OF WORK ───────────────────────── */}
      <section className="mx-auto max-w-[1300px] px-4 pb-24 sm:px-6">
        <SectionHeading
          eyebrow="Verified records"
          title={
            <>
              Proof that <span className="serif-accent">travels</span> with you.
            </>
          }
          description="Client-approved records of real projects, the thing a CV could never show."
          action={
            <Button variant="outline" size="lg" asChild>
              <Link to="/proof-of-work">
                Open the registry <ArrowUpRight className="h-4 w-4" />
              </Link>
            </Button>
          }
        />
        <FadedCarouselRow className="mt-10">
          {powRecords?.slice(0, 6).map((record, i) => (
            <Reveal key={record.id} delay={i * 90} className="w-[86vw] max-w-[380px] shrink-0 snap-center sm:w-[370px]">
              <ProofOfWorkCard record={record} />
            </Reveal>
          ))}
        </FadedCarouselRow>
      </section>

      {/* ───────────────────────── 9. FINAL CTA ───────────────────────── */}
      <section className="px-3 pb-5 sm:px-5">
        <Reveal variant="zoom" className="grain relative mx-auto max-w-[1380px] overflow-hidden rounded-[32px]">
          <img src={authSigninImg} alt="A young African woman with a laptop on a rooftop at golden hour" className="absolute inset-0 h-full w-full animate-kenburns object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-forest-950/85 via-forest-950/50 to-forest-950/20" />
          <div className="relative grid gap-10 px-6 py-20 sm:px-12 lg:grid-cols-[1.3fr_1fr] lg:py-28">
            <div>
              <Eyebrow tone="dark">Start this week</Eyebrow>
              <h2 className="mt-6 max-w-xl text-balance font-display text-4xl font-semibold leading-[1.02] text-white sm:text-6xl">
                Your next project <span className="serif-accent text-lime">starts with one sentence.</span>
              </h2>
            </div>
            <div className="glass-dark self-end rounded-[28px] p-6 text-white">
              <p className="text-sm leading-relaxed text-white/75">
                Businesses post for free and only pay for approved milestones. Contributors keep every verified project on their record, forever.
              </p>
              <div className="mt-6 grid gap-2.5">
                <Link to="/signup?role=client" className="pill-lime-glass-3d group flex h-13 items-center justify-between rounded-full py-1.5 pl-6 pr-1.5 font-semibold text-forest-950 transition hover:brightness-105">
                  <span className="flex items-center gap-2">
                    <Briefcase className="h-4 w-4" /> I need work done
                  </span>
                  <span className="pill-glass-3d flex h-10 w-10 items-center justify-center rounded-full text-lime transition-transform group-hover:rotate-45">
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </Link>
                <Link to="/signup?role=contributor" className="group flex h-13 items-center justify-between rounded-full border border-white/25 py-1.5 pl-6 pr-1.5 font-semibold text-white transition hover:bg-white/10">
                  <span className="flex items-center gap-2">
                    <Terminal className="h-4 w-4" /> I want to do the work
                  </span>
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 transition-transform group-hover:rotate-45">
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  )
}

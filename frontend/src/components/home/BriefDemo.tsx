import { useEffect, useState } from 'react'
import { CalendarDays, CheckCircle2, Loader2, Users, Wallet } from 'lucide-react'
import logoLime from '@/assets/logo-lime.png'
import { cn } from '@/lib/utils'

const EXAMPLES = [
  {
    who: 'Mensah Pastries · Kumasi',
    prompt: 'I bake meat pies and cakes in Kumasi. People love them but only my street knows us. I want more customers.',
    services: ['Brand identity', 'Instagram & WhatsApp setup', 'Product photography', 'Simple order website'],
    budget: 'GH₵ 4,800 – 7,200',
    weeks: '4–6 weeks',
    talent: ['Kojo · Web', 'Abena · Brand', 'Esi · Photo'],
  },
  {
    who: 'Ada Stitches · Lagos',
    prompt: 'I run a small tailoring shop in Yaba. Customers keep asking if they can see my styles online and pay with transfer.',
    services: ['Lookbook photoshoot', 'Instagram catalogue', 'Payment link setup', 'Customer care templates'],
    budget: '₦ 650k – 980k',
    weeks: '3–5 weeks',
    talent: ['Tobi · Social', 'Ngozi · Photo', 'Femi · Payments'],
  },
  {
    who: 'Highland Roast · Nairobi',
    prompt: 'We roast coffee in Nairobi and want to sell to offices, but we have no sales deck and our packaging looks old.',
    services: ['Packaging redesign', 'B2B sales deck', 'Price list & catalogue', 'LinkedIn outreach plan'],
    budget: 'KSh 120k – 180k',
    weeks: '5–7 weeks',
    talent: ['Wanjiru · Design', 'Otieno · Sales', 'Amina · Copy'],
  },
]

type Phase = 'typing' | 'thinking' | 'result'

/** Live demo: a business owner types a plain-English need, the AI shapes it into a brief. */
export function BriefDemo({ className }: { className?: string }) {
  const [idx, setIdx] = useState(0)
  const [chars, setChars] = useState(0)
  const [phase, setPhase] = useState<Phase>('typing')
  const ex = EXAMPLES[idx]

  useEffect(() => {
    let t: number
    if (phase === 'typing') {
      if (chars < ex.prompt.length) t = window.setTimeout(() => setChars((c) => c + 1), 22)
      else t = window.setTimeout(() => setPhase('thinking'), 500)
    } else if (phase === 'thinking') {
      t = window.setTimeout(() => setPhase('result'), 1300)
    } else {
      t = window.setTimeout(() => {
        setIdx((i) => (i + 1) % EXAMPLES.length)
        setChars(0)
        setPhase('typing')
      }, 6500)
    }
    return () => window.clearTimeout(t)
  }, [phase, chars, ex.prompt.length])

  return (
    <div className={cn('glass-dark grain overflow-hidden rounded-[28px] text-white', className)}>
      <div className="kente h-1 w-full opacity-85" />
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
        <img src={logoLime} alt="Proof2Pay" className="h-4 w-auto object-contain" />
        <span className="text-[11px] font-medium text-white/55">{ex.who}</span>
      </div>

      <div className="space-y-5 p-5 sm:p-6">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/40">The owner says</p>
          <p className={cn('mt-2 min-h-[72px] text-[15px] leading-relaxed text-white/90', phase === 'typing' && 'typing-caret')}>
            “{ex.prompt.slice(0, chars)}
            {phase !== 'typing' && '”'}
          </p>
        </div>

        <div className="h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />

        {phase === 'thinking' && (
          <div className="flex items-center gap-3 py-6 text-sm text-white/70">
            <Loader2 className="h-4 w-4 animate-spin text-lime" />
            <span
              className="bg-gradient-to-r from-white/40 via-white to-white/40 bg-[length:200%_100%] bg-clip-text text-transparent animate-shimmer"
            >
              Understanding the business, finding the real need…
            </span>
          </div>
        )}

        {phase === 'result' && (
          <div key={idx} className="space-y-4">
            <div className="animate-fade-up">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-lime">Proof2Pay suggests</p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {ex.services.map((s, i) => (
                  <span
                    key={s}
                    className="inline-flex animate-fade-up items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium"
                    style={{ animationDelay: `${i * 110}ms` }}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-lime" />
                    {s}
                  </span>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 animate-fade-up" style={{ animationDelay: '450ms' }}>
              <div className="rounded-2xl bg-white/[0.06] p-3">
                <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-white/45">
                  <Wallet className="h-3 w-3" /> Indicative budget
                </p>
                <p className="mt-1 font-display text-sm font-semibold">{ex.budget}</p>
              </div>
              <div className="rounded-2xl bg-white/[0.06] p-3">
                <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-white/45">
                  <CalendarDays className="h-3 w-3" /> Timeline
                </p>
                <p className="mt-1 font-display text-sm font-semibold">{ex.weeks}</p>
              </div>
            </div>
            <div className="flex items-center justify-between animate-fade-up" style={{ animationDelay: '650ms' }}>
              <p className="flex items-center gap-1.5 text-xs text-white/55">
                <Users className="h-3.5 w-3.5" /> Matched contributors
              </p>
              <div className="flex gap-1">
                {ex.talent.map((t) => (
                  <span key={t} className="rounded-full bg-lime px-2.5 py-1 text-[10.5px] font-semibold text-forest-950">
                    {t}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

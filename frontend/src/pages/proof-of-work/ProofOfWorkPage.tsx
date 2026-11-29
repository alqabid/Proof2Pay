import { Award, BadgeCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import personaAbenaImg from '@/assets/persona-abena.jpg'
import { PageHeroHeader } from '@/components/common/PageHeroHeader'
import { ErrorState, LoadingState } from '@/components/common/StateFeedback'
import { CountUp } from '@/components/motion/CountUp'
import { Reveal } from '@/components/motion/Reveal'
import { ProofOfWorkCard } from '@/components/profiles/ProofOfWorkCard'
import { useProofOfWork } from '@/hooks/useQueries'

export function ProofOfWorkPage() {
  const { data: records, isLoading, isError, refetch } = useProofOfWork()

  return (
    <div className="pb-20">
      <PageHeroHeader
        badge="Verified Professional Evidence"
        title="Proof of Work"
        highlight="Registry."
        description="Every record below is a real business project delivered on Proof2Pay and signed off by the client — turning completed engagements into career evidence that travels with you."
        image={personaAbenaImg}
        imageAlt="Young African graduate smiling with a tablet in a co-working space"
        footer={
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { label: 'Verified engagements', value: records?.length ?? 3, suffix: '' },
              { label: 'Client sign-off rate', value: 100, suffix: '%' },
              { label: 'CV years required', value: 0, suffix: ' yrs' },
            ].map((s) => (
              <div key={s.label} className="glass-dark rounded-2xl px-5 py-3.5 text-white">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/55">
                  {s.label}
                </p>
                <p className="mt-1 font-display text-2xl font-semibold text-lime">
                  <CountUp to={s.value} suffix={s.suffix} />
                </p>
              </div>
            ))}
          </div>
        }
      />

      <div className="mx-auto max-w-[1300px] px-4 pt-12 sm:px-6">
        {isLoading ? (
          <LoadingState label="Loading verified Proof of Work..." />
        ) : isError ? (
          <ErrorState onRetry={() => refetch()} />
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {records?.map((record, i) => (
              <Reveal key={record.id} delay={(i % 6) * 80} className="space-y-2.5">
                <Link
                  to={`/contributors/${record.contributorId}`}
                  className="glass inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold text-forest-900 transition hover:bg-white"
                >
                  <BadgeCheck className="h-3.5 w-3.5 text-lime-deep" />
                  <span>{record.contributorName}</span>
                  <Award className="h-3 w-3 text-forest-600" />
                </Link>
                <ProofOfWorkCard record={record} />
              </Reveal>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

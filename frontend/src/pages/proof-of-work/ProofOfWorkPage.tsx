import { Award, BadgeCheck } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import personaAbenaImg from '@/assets/persona-abena.jpg'
import { PageHeroHeader } from '@/components/common/PageHeroHeader'
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateFeedback'
import { CountUp } from '@/components/motion/CountUp'
import { Reveal } from '@/components/motion/Reveal'
import { ProofOfWorkCard } from '@/components/profiles/ProofOfWorkCard'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/contexts/AuthContext'
import { MOCK_PROOF_OF_WORK } from '@/data/mockData'
import { useProofOfWork } from '@/hooks/useQueries'

export function ProofOfWorkPage() {
  const { isAuthenticated, user } = useAuth()
  const navigate = useNavigate()
  const { data: records, isLoading, isError, refetch } = useProofOfWork()

  const isDemoAccount = user?.id === 'usr-kojo' || user?.id === 'con-kojo'
  const personalRecords = (records ?? []).filter(
    (r) =>
      r.contributorId === user?.id ||
      (user?.fullName && r.clientOrOrganisation.toLowerCase() === user.fullName.toLowerCase()),
  )
  const displayRecords =
    isAuthenticated && !isDemoAccount
      ? personalRecords
      : records && records.length > 0
        ? records
        : MOCK_PROOF_OF_WORK

  return (
    <div className="pb-20">
      <PageHeroHeader
        badge={isAuthenticated ? 'Your Verified Evidence' : 'Verified Professional Evidence'}
        title={isAuthenticated ? 'Your Proof' : 'Proof of Work'}
        highlight={isAuthenticated ? 'of Work.' : 'Registry.'}
        description={
          isAuthenticated
            ? 'Every client-approved project and verifiable certificate you earn on Proof2Pay appears here.'
            : 'Every record below is a real business project delivered on Proof2Pay and signed off by the client, turning completed engagements into career evidence that travels with you.'
        }
        image={personaAbenaImg}
        imageAlt="Young African graduate smiling with a tablet in a co-working space"
        footer={
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {[
              { label: isAuthenticated ? 'Verified' : 'Engagements', value: displayRecords.length, suffix: '' },
              { label: 'Sign-off rate', value: 100, suffix: '%' },
              { label: 'CV years req.', value: 0, suffix: ' yrs' },
            ].map((s) => (
              <div key={s.label} className="glass-dark rounded-2xl px-3 py-2.5 text-white sm:px-5 sm:py-3.5">
                <p className="truncate text-[9px] font-semibold uppercase tracking-[0.12em] text-white/60 sm:text-[10px] sm:tracking-[0.18em]">
                  {s.label}
                </p>
                <p className="mt-0.5 font-display text-lg font-semibold text-lime sm:mt-1 sm:text-2xl">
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
        ) : displayRecords.length === 0 ? (
          <EmptyState
            title="No verified Proof of Work yet"
            description="Complete a project milestone on Proof2Pay and receive client approval to earn your first verifiable certificate."
            actionLabel={user?.role === 'client' ? 'Post a Job with AI' : 'Browse Matching Jobs'}
            onAction={() => {
              navigate(user?.role === 'client' ? '/client/ai-assistant' : '/opportunities')
            }}
          />
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-forest-700">
                Showing {displayRecords.length}{' '}
                {isAuthenticated ? 'of your verified Proof of Work records.' : 'verified client-approved Proof of Work records.'}
              </p>
              <Link to="/verify">
                <Button variant="outline" size="sm">
                  Verify a Certificate Number
                </Button>
              </Link>
            </div>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {displayRecords.map((record, i) => (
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
          </div>
        )}
      </div>
    </div>
  )
}

import { ArrowUpRight, Award, BadgeCheck, Code2, GraduationCap, UserCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { NotchedCard } from '@/components/ui/NotchedCard'
import type { ContributorProfile } from '@/types'

interface ContributorCardProps {
  contributor: ContributorProfile
  showMatchScore?: boolean
}

export function ContributorCard({ contributor, showMatchScore = false }: ContributorCardProps) {
  const backgroundLabels: Record<ContributorProfile['backgroundType'], string> = {
    self_taught: 'SELF-TAUGHT',
    recent_graduate: 'GRADUATE',
    freelancer: 'INDEPENDENT',
  }

  const BgIcon =
    contributor.backgroundType === 'self_taught'
      ? Code2
      : contributor.backgroundType === 'recent_graduate'
        ? GraduationCap
        : UserCheck

  return (
    <NotchedCard
      notchBadge={
        <span className="liquid-glass inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-white">
          <BgIcon className="h-3.5 w-3.5 text-lime" />
          {backgroundLabels[contributor.backgroundType]}
        </span>
      }
      footer={
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Award className="h-4 w-4 text-lime" />
            <span>
              {contributor.proofOfWork.length > 0
                ? `${contributor.proofOfWork.length} Verified Proof`
                : 'Self-Reported Profile'}
            </span>
          </div>

          <Button size="sm" asChild>
            <Link to={`/contributors/${contributor.id}`}>
              View Profile
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      }
    >
      {/* Top Row: Kept safely left of the 156px notch */}
      <div className="flex max-w-[calc(100%-164px)] items-center gap-2.5">
        {contributor.avatarUrl ? (
          <img
            src={contributor.avatarUrl}
            alt={contributor.fullName}
            className="h-10 w-10 shrink-0 rounded-xl object-cover object-top ring-1 ring-white/20"
          />
        ) : (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-forest-700 font-display text-xs font-bold text-lime">
            {contributor.fullName
              .split(' ')
              .map((n) => n[0])
              .join('')}
          </div>
        )}
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-sm font-medium text-white/90">
            {contributor.fullName}
          </span>
          <BadgeCheck className="h-4 w-4 shrink-0 text-lime" />
        </div>
      </div>

      {/* Headline */}
      <h3 className="mt-6 font-display text-lg font-semibold leading-snug tracking-tight text-white">
        {contributor.headline}
      </h3>

      {/* 3-Column Metadata Strip */}
      <div className="mt-4 grid grid-cols-3 divide-x divide-white/15 py-1">
        <div className="pr-3">
          <span className="block text-[11px] text-white/45">Location</span>
          <span className="mt-0.5 block truncate text-xs font-semibold text-white">
            {contributor.city}
          </span>
        </div>
        <div className="px-3">
          <span className="block text-[11px] text-white/45">Completed</span>
          <span className="mt-0.5 block text-xs font-semibold text-white">
            {contributor.completedProjectsCount} projects
          </span>
        </div>
        <div className="pl-3">
          <span className="block text-[11px] text-white/45">
            {showMatchScore && contributor.matchScore ? 'AI Match' : 'Status'}
          </span>
          <span className="mt-0.5 block text-xs font-semibold text-lime">
            {showMatchScore && contributor.matchScore ? `${contributor.matchScore}%` : 'Available'}
          </span>
        </div>
      </div>

      <p className="mt-4 line-clamp-2 text-[13px] leading-relaxed text-white/60">
        {contributor.bio}
      </p>

      {showMatchScore && contributor.matchReason && (
        <p className="mt-3 rounded-xl border border-lime/25 bg-lime/10 p-2.5 text-xs text-lime-soft">
          {contributor.matchReason}
        </p>
      )}

      <div className="mt-auto flex flex-wrap gap-1.5 pt-4">
        {contributor.skills.slice(0, 4).map((skill) => (
          <span
            key={skill}
            className="rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-1 text-[10.5px] font-medium text-white/75"
          >
            {skill}
          </span>
        ))}
      </div>
    </NotchedCard>
  )
}

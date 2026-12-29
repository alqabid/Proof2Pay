import { BadgeCheck, Briefcase, Code2, FileText, Megaphone, PenTool } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { NotchedCard } from '@/components/ui/NotchedCard'
import { formatCurrency } from '@/lib/utils'
import type { Project, ServiceCategory } from '@/types'

interface ProjectCardProps {
  project: Project
  onViewDetails?: (project: Project) => void
  onApply?: (project: Project) => void
  actionLabel?: string
}

const CATEGORY_ICON: Record<ServiceCategory, typeof Code2> = {
  'Technology & Software': Code2,
  'Graphic Design & Creative': PenTool,
  'Digital Marketing': Megaphone,
  'Business & Professional': Briefcase,
  'Writing & Communication': FileText,
}

const SHORT_CATEGORY: Record<ServiceCategory, string> = {
  'Technology & Software': 'TECH & WEB',
  'Graphic Design & Creative': 'CREATIVE',
  'Digital Marketing': 'MARKETING',
  'Business & Professional': 'BUSINESS',
  'Writing & Communication': 'WRITING',
}

export function ProjectCard({
  project,
  onViewDetails,
  onApply,
  actionLabel = 'Apply Now',
}: ProjectCardProps) {
  const Icon = CATEGORY_ICON[project.category] ?? Briefcase
  const shortLabel = SHORT_CATEGORY[project.category] ?? project.category.toUpperCase()
  const isSample = project.id.startsWith('proj-')

  return (
    <NotchedCard
      notchBadge={
        <span className="liquid-glass inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-white sm:px-3.5 sm:py-2 sm:text-[10px] sm:tracking-[0.14em]">
          <Icon className="h-3.5 w-3.5 text-ochre" />
          {shortLabel}
        </span>
      }
      footer={
        <div className="flex items-center justify-between gap-3">
          <span className="font-display text-lg font-bold tracking-tight text-white sm:text-xl">
            {formatCurrency(project.budgetMin, project.currency)} –{' '}
            {formatCurrency(project.budgetMax, project.currency)}
          </span>

          <div className="flex items-center gap-2">
            {onViewDetails && (
              <button
                type="button"
                onClick={() => onViewDetails(project)}
                className="cursor-pointer rounded-full px-3 py-2 text-xs font-medium text-white/70 transition hover:bg-white/10 hover:text-white"
              >
                Brief
              </button>
            )}
            {onApply && project.status === 'open' && (
              <Button size="sm" onClick={() => onApply(project)}>
                {actionLabel}
              </Button>
            )}
          </div>
        </div>
      }
    >
      {/* Top Row: Kept safely left of the notch so verified check is cleanly inside */}
      <div className="flex max-w-[calc(100%-138px)] items-center gap-2 sm:max-w-[calc(100%-164px)] sm:gap-2.5">
        {project.clientAvatarUrl ? (
          <img
            src={project.clientAvatarUrl}
            alt={project.clientName}
            className="h-8 w-8 shrink-0 rounded-xl object-cover object-top ring-1 ring-white/20 sm:h-10 sm:w-10"
          />
        ) : (
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-forest-700 font-display text-xs font-bold text-lime sm:h-10 sm:w-10">
            {project.clientBusiness
              .split(' ')
              .slice(0, 2)
              .map((w) => w[0])
              .join('')}
          </div>
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-sm font-medium text-white/90">
              {project.clientBusiness}
            </span>
            <BadgeCheck className="h-4 w-4 shrink-0 text-lime" />
          </div>
          {isSample && (
            <span className="block text-[10px] font-medium uppercase tracking-[0.12em] text-white/45">
              Sample
            </span>
          )}
        </div>
      </div>

      {/* Project Title */}
      <h3 className="mt-6 font-display text-xl font-semibold leading-snug tracking-tight text-white">
        {project.title}
      </h3>

      {/* 3-Column Metadata Strip with Vertical Dividers */}
      <div className="mt-4 grid grid-cols-3 divide-x divide-white/15 py-1">
        <div className="pr-3">
          <span className="block text-[11px] text-white/45">Duration</span>
          <span className="mt-0.5 block text-xs font-semibold text-white">
            {project.durationWeeks} weeks
          </span>
        </div>
        <div className="px-3">
          <span className="block text-[11px] text-white/45">Location</span>
          <span className="mt-0.5 block truncate text-xs font-semibold text-white">
            {project.location.split(',')[0]}
          </span>
        </div>
        <div className="pl-3">
          <span className="block text-[11px] text-white/45">Interest</span>
          <span className="mt-0.5 block text-xs font-semibold text-white">
            {project.applicantCount} applied
          </span>
        </div>
      </div>

      {/* Summary */}
      <p className="mt-4 line-clamp-3 text-[13px] leading-relaxed text-white/60">
        {project.overview}
      </p>

      {/* Skills */}
      <div className="mt-auto flex flex-wrap gap-1.5 pt-4">
        {project.requiredSkills.slice(0, 3).map((skill) => (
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

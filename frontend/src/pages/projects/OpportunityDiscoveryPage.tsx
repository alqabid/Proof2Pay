import { useEffect, useState } from 'react'
import { CheckCircle2, Search, SlidersHorizontal, X } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import personaKojoImg from '@/assets/persona-kojo.jpg'
import { PageHeroHeader } from '@/components/common/PageHeroHeader'
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateFeedback'
import { Reveal } from '@/components/motion/Reveal'
import { ProjectCard } from '@/components/projects/ProjectCard'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input, Textarea } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Label,
} from '@/components/ui/primitives'
import { useAuth } from '@/contexts/AuthContext'
import { useApplyToProject, useContributor, useProjects } from '@/hooks/useQueries'
import { buildLoginRedirectState } from '@/lib/authRedirect'
import { cn, formatCurrency } from '@/lib/utils'
import type { Project, ServiceCategory } from '@/types'

const CATEGORIES: Array<ServiceCategory | 'All'> = [
  'All',
  'Technology & Software',
  'Graphic Design & Creative',
  'Digital Marketing',
  'Business & Professional',
  'Writing & Communication',
]

function scoreProjectMatch(
  project: Project,
  terms: string[],
): number {
  if (!terms.length) return 0
  const haystack = [
    project.title,
    project.overview,
    project.category,
    ...project.requiredSkills,
    ...project.services,
  ]
    .join(' ')
    .toLowerCase()

  let hits = 0
  for (const term of terms) {
    if (term.length >= 2 && haystack.includes(term)) hits += 1
  }
  return hits
}

export function OpportunityDiscoveryPage() {
  const { isAuthenticated, user } = useAuth()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { data: myProfile } = useContributor(
    isAuthenticated && user?.role === 'contributor' ? user.id : '',
  )
  const [feedMode, setFeedMode] = useState<'matched' | 'all'>('matched')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<ServiceCategory | 'All'>('All')
  const [skill, setSkill] = useState('')
  const [maxBudget, setMaxBudget] = useState<string>('')
  const [maxWeeks, setMaxWeeks] = useState<string>('')
  const [sortBy, setSortBy] = useState<'newest' | 'budget_high' | 'fastest'>('newest')
  const [visibleCount, setVisibleCount] = useState(6)

  const [selectedProject, setSelectedProject] = useState<Project | null>(null)
  const [applyingProject, setApplyingProject] = useState<Project | null>(null)
  const [coverNote, setCoverNote] = useState('')
  const [proposedBudget, setProposedBudget] = useState<number>(400)
  const [estimatedWeeks, setEstimatedWeeks] = useState<number>(4)
  const [appliedSuccess, setAppliedSuccess] = useState(false)
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)
  const [pageNotice, setPageNotice] = useState<string | null>(null)
  const [applyError, setApplyError] = useState<string | null>(null)

  const { data: projects, isLoading, isError, refetch } = useProjects({
    search: search || undefined,
    category,
    skill: skill || undefined,
    maxBudget: maxBudget ? Number(maxBudget) : undefined,
    maxWeeks: maxWeeks ? Number(maxWeeks) : undefined,
  })

  const applyMutation = useApplyToProject()

  const profileTerms = Array.from(
    new Set(
      [
        ...(myProfile?.skills ?? []),
        ...(myProfile?.offeredFields ?? []),
        ...(myProfile?.interests ?? []),
        myProfile?.primaryField ?? '',
      ]
        .map((t) => t.trim().toLowerCase())
        .filter((t) => t.length >= 2),
    ),
  )
  const hasProfileSignals =
    isAuthenticated && user?.role === 'contributor' && profileTerms.length > 0
  const hasManualSearch =
    Boolean(search.trim()) || Boolean(skill.trim()) || category !== 'All' || Boolean(maxBudget) || Boolean(maxWeeks)

  const liveProjects = isAuthenticated
    ? (projects ?? []).filter((p) => !p.id.startsWith('proj-'))
    : (projects ?? [])

  const matchedProjects = hasProfileSignals
    ? liveProjects
        .map((p) => ({ project: p, score: scoreProjectMatch(p, profileTerms) }))
        .filter((entry) => entry.score > 0)
        .sort((a, b) => b.score - a.score)
        .map((entry) => entry.project)
    : liveProjects

  // Upwork pattern: personalized feed by default; manual search/filters override across all open jobs
  const displayedProjects =
    hasProfileSignals && feedMode === 'matched' && !hasManualSearch
      ? matchedProjects
      : liveProjects

  const handleOpenApply = (project: Project) => {
    if (!isAuthenticated || !user) {
      navigate('/login', {
        state: buildLoginRedirectState(
          `/opportunities?apply=${encodeURIComponent(project.id)}`,
          `Sign in or create a Talent account to apply for "${project.title}".`,
          'contributor'
        ),
      })
      return
    }
    if (user.role === 'client') {
      setPageNotice(
        'You are signed in with a Business account. Only Talent accounts can apply to jobs; use Post with AI to hire builders.'
      )
      return
    }
    if (project.id.startsWith('proj-')) {
      setPageNotice(
        'This card is a sample preview listing. Live business jobs posted on Proof2Pay accept real applications.'
      )
      return
    }
    setPageNotice(null)
    setApplyError(null)
    setApplyingProject(project)
    setProposedBudget(project.budgetMin)
    setEstimatedWeeks(project.durationWeeks)
    setCoverNote('')
    setAppliedSuccess(false)
  }

  useEffect(() => {
    const applyId = searchParams.get('apply')
    if (!applyId || !isAuthenticated || !user || isLoading) return
    const match = liveProjects.find((p) => p.id === applyId && p.status === 'open')
    if (match) {
      setSearchParams({}, { replace: true })
      handleOpenApply(match)
    } else if (projects && projects.length > 0) {
      setSearchParams({}, { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, isAuthenticated, user, isLoading, projects])

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!applyingProject) return
    if (coverNote.trim().length < 10) {
      setApplyError('Please write at least 10 characters explaining how you will deliver this job.')
      return
    }
    setApplyError(null)
    try {
      await applyMutation.mutateAsync({
        projectId: applyingProject.id,
        projectTitle: applyingProject.title,
        clientBusiness: applyingProject.clientBusiness,
        coverNote: coverNote.trim(),
        proposedBudget,
        estimatedWeeks,
      })
      setAppliedSuccess(true)
    } catch (err) {
      setApplyError(err instanceof Error ? err.message : 'Could not submit application. Please try again.')
    }
  }

  return (
    <div className="pb-20">
      <PageHeroHeader
        badge="Scoped Jobs & Freelance Work"
        title="Deliver real jobs."
        highlight="Get paid with proof."
        description="Scoped, milestone-paid jobs posted by African businesses and founders (often created with Post with AI). Deliver work, get paid via Paystack, and earn a verified Proof of Work certificate."
        image={personaKojoImg}
        imageAlt="Young African developer working on a laptop"
        footer={
          <div className="grid gap-2.5 md:grid-cols-[2fr_1fr_1fr] md:gap-3">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-4 top-3.5 h-4 w-4 text-forest-700/60" />
                <input
                  className="h-11 w-full rounded-full border border-white/30 bg-white/95 pl-11 pr-4 text-sm font-medium text-forest-900 shadow-sm placeholder:text-forest-700/55 focus:border-lime focus:bg-white focus:outline-none focus:ring-2 focus:ring-lime/40"
                  placeholder="Search jobs or skills..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen((prev) => !prev)}
                aria-expanded={mobileFiltersOpen}
                aria-label="Toggle filters"
                className={cn(
                  'inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-4 text-xs font-semibold shadow-sm transition md:hidden',
                  mobileFiltersOpen ? 'bg-lime text-forest-950' : 'bg-white/95 text-forest-900'
                )}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Filters
              </button>
            </div>
            <div className={cn('gap-2.5 md:contents', mobileFiltersOpen ? 'grid' : 'hidden')}>
              <input
                className="h-11 w-full rounded-full border border-white/30 bg-white/95 px-4 text-sm font-medium text-forest-900 shadow-sm placeholder:text-forest-700/55 focus:border-lime focus:bg-white focus:outline-none focus:ring-2 focus:ring-lime/40"
                placeholder="Skill (e.g. Python)"
                value={skill}
                onChange={(e) => setSkill(e.target.value)}
              />
              <div className="grid grid-cols-2 gap-2.5 md:gap-3">
                <input
                  type="number"
                  className="h-11 w-full rounded-full border border-white/30 bg-white/95 px-4 text-sm font-medium text-forest-900 shadow-sm placeholder:text-forest-700/55 focus:border-lime focus:bg-white focus:outline-none focus:ring-2 focus:ring-lime/40"
                  placeholder="Max $"
                  value={maxBudget}
                  onChange={(e) => setMaxBudget(e.target.value)}
                />
                <input
                  type="number"
                  className="h-11 w-full rounded-full border border-white/30 bg-white/95 px-4 text-sm font-medium text-forest-900 shadow-sm placeholder:text-forest-700/55 focus:border-lime focus:bg-white focus:outline-none focus:ring-2 focus:ring-lime/40"
                  placeholder="Max weeks"
                  value={maxWeeks}
                  onChange={(e) => setMaxWeeks(e.target.value)}
                />
              </div>
            </div>
          </div>
        }
      />

      <div className="mx-auto max-w-[1300px] px-4 pt-10 sm:px-6">
        {pageNotice && (
          <div className="mb-5 flex items-start justify-between gap-3 rounded-2xl border border-forest-900/15 bg-sand px-4 py-3 text-sm font-medium text-forest-900">
            <span>{pageNotice}</span>
            <button
              type="button"
              onClick={() => setPageNotice(null)}
              aria-label="Dismiss notice"
              className="shrink-0 cursor-pointer text-forest-700 hover:text-forest-950"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Personalized Feed Switcher (Best Matches vs All Available Jobs) */}
        {hasProfileSignals && !hasManualSearch && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-forest-900/10 bg-white px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setFeedMode('matched')}
                className={cn(
                  'cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition',
                  feedMode === 'matched'
                    ? 'bg-forest-900 text-lime'
                    : 'bg-sand text-forest-800 hover:bg-sand-deep',
                )}
              >
                Matched to Your Profile ({matchedProjects.length})
              </button>
              <button
                type="button"
                onClick={() => setFeedMode('all')}
                className={cn(
                  'cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition',
                  feedMode === 'all'
                    ? 'bg-forest-900 text-lime'
                    : 'bg-sand text-forest-800 hover:bg-sand-deep',
                )}
              >
                All Open Jobs ({liveProjects.length})
              </button>
            </div>
            <p className="text-xs text-forest-700/75">
              Ranked by your CV, skills &amp; interests. Type in search above to explore any field.
            </p>
          </div>
        )}

        {/* Category + Sort bar */}
        <div className="mb-6 flex flex-col gap-3 sm:mb-8 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="no-scrollbar flex flex-nowrap items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-forest-900/10 bg-white/60 px-3.5 py-1.5 text-xs font-semibold text-forest-800 backdrop-blur">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Category
            </span>
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={cn(
                  'shrink-0 cursor-pointer whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-300',
                  category === cat
                    ? 'bg-forest-900 text-lime shadow-sm'
                    : 'glass text-forest-800 hover:bg-white'
                )}
              >
                {cat}
              </button>
            ))}
          </div>
          <select
            aria-label="Sort projects"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'newest' | 'budget_high' | 'fastest')}
            className="select-pill h-9 w-full rounded-full border border-forest-900/15 bg-white pl-3.5 text-xs font-semibold text-forest-900 focus:outline-none sm:w-auto"
          >
            <option value="newest">Sort: Newest</option>
            <option value="budget_high">Sort: Highest Budget</option>
            <option value="fastest">Sort: Shortest Timeline</option>
          </select>
        </div>

        {/* Results */}
        {isLoading ? (
          <LoadingState label="Searching opportunities..." />
        ) : isError ? (
          <ErrorState onRetry={() => refetch()} />
        ) : !displayedProjects.length ? (
          <EmptyState
            title={
              hasProfileSignals && feedMode === 'matched' && !hasManualSearch
                ? 'No open jobs match your profile yet'
                : 'No matching opportunities'
            }
            description={
              hasProfileSignals && feedMode === 'matched' && !hasManualSearch
                ? 'Switch to All Open Jobs or search by keyword to explore work outside your saved skills.'
                : 'Try clearing a filter or searching for another skill.'
            }
            actionLabel={
              hasProfileSignals && feedMode === 'matched' && !hasManualSearch
                ? 'View All Open Jobs'
                : 'Reset Filters'
            }
            onAction={() => {
              if (hasProfileSignals && feedMode === 'matched' && !hasManualSearch) {
                setFeedMode('all')
              } else {
                setSearch('')
                setCategory('All')
                setSkill('')
                setMaxBudget('')
                setMaxWeeks('')
              }
            }}
          />
        ) : (
          <div className="space-y-8">
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {[...displayedProjects]
                .sort((a, b) => {
                  if (sortBy === 'budget_high') return b.budgetMax - a.budgetMax
                  if (sortBy === 'fastest') return a.durationWeeks - b.durationWeeks
                  if (hasProfileSignals && feedMode === 'matched' && !hasManualSearch) return 0
                  return b.createdAt.localeCompare(a.createdAt)
                })
                .slice(0, visibleCount)
                .map((project, i) => (
                  <Reveal key={project.id} delay={(i % 6) * 70}>
                    <ProjectCard
                      project={project}
                      onViewDetails={setSelectedProject}
                      onApply={handleOpenApply}
                    />
                  </Reveal>
                ))}
            </div>
            {displayedProjects.length > visibleCount && (
              <div className="flex justify-center">
                <Button variant="outline" onClick={() => setVisibleCount((c) => c + 6)}>
                  Load More Projects ({displayedProjects.length - visibleCount} remaining)
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Details Modal */}
        <Dialog open={Boolean(selectedProject)} onOpenChange={() => setSelectedProject(null)}>
          <DialogContent className="max-w-xl">
            {selectedProject && (
              <div className="space-y-4">
                <DialogHeader>
                  <Badge variant="secondary" className="w-fit">
                    {selectedProject.category}
                  </Badge>
                  <DialogTitle className="mt-2">{selectedProject.title}</DialogTitle>
                  <p className="text-xs font-semibold text-forest-600">
                    {selectedProject.clientBusiness} • {selectedProject.location}
                  </p>
                </DialogHeader>

                <p className="text-sm leading-relaxed text-forest-800/80">{selectedProject.overview}</p>

                <div className="rounded-2xl border border-forest-900/10 bg-sand/70 p-4 text-xs leading-relaxed text-forest-800">
                  <strong>Problem Statement:</strong> {selectedProject.problemStatement}
                </div>

                <div>
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-forest-700/60">
                    Deliverables
                  </p>
                  <ul className="space-y-1.5 text-sm text-forest-900">
                    {selectedProject.deliverables.map((d) => (
                      <li key={d} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-lime-deep" />
                        <span>{d}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Poster Identity Card (Picture + Company/Personal Name) */}
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-forest-900/10 bg-sand/60 p-3.5">
                  <div className="flex items-center gap-3">
                    {selectedProject.clientAvatarUrl ? (
                      <img
                        src={selectedProject.clientAvatarUrl}
                        alt={selectedProject.clientName}
                        className="h-12 w-12 shrink-0 rounded-xl object-cover object-top ring-1 ring-forest-900/15"
                      />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-forest-900 font-display text-sm font-bold text-lime">
                        {selectedProject.clientName
                          .split(' ')
                          .map((n) => n[0])
                          .join('')}
                      </div>
                    )}
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-forest-700/60">
                        Posted by
                      </p>
                      <p className="font-display text-sm font-semibold text-forest-900">
                        {selectedProject.clientName}
                      </p>
                      <p className="text-xs text-forest-700/75">
                        {selectedProject.clientBusiness} · {selectedProject.location}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-forest-900/10 pt-4 text-sm">
                  <span className="text-forest-800">
                    Budget:{' '}
                    <strong className="font-display text-forest-900">
                      {formatCurrency(selectedProject.budgetMin)} –{' '}
                      {formatCurrency(selectedProject.budgetMax)}
                    </strong>
                  </span>
                  {selectedProject.status === 'open' && (
                    <Button
                      onClick={() => {
                        const target = selectedProject
                        setSelectedProject(null)
                        handleOpenApply(target)
                      }}
                    >
                      Apply for Project
                    </Button>
                  )}
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Apply Modal */}
        <Dialog open={Boolean(applyingProject)} onOpenChange={() => setApplyingProject(null)}>
          <DialogContent>
            {applyingProject && (
              <div className="space-y-4">
                <DialogHeader>
                  <DialogTitle>Apply to {applyingProject.title}</DialogTitle>
                  <p className="text-xs font-medium text-forest-600">{applyingProject.clientBusiness}</p>
                </DialogHeader>

                {appliedSuccess ? (
                  <div className="space-y-4 py-4 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-forest-900 text-lime">
                      <CheckCircle2 className="h-6 w-6" />
                    </div>
                    <p className="text-sm font-medium text-forest-900">
                      Application submitted! Track its status in your Contributor Dashboard.
                    </p>
                    <Button onClick={() => setApplyingProject(null)}>Done</Button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitApplication} className="space-y-4">
                    {applyError && (
                      <div className="rounded-2xl border border-clay/30 bg-clay/10 p-3 text-xs font-medium text-clay">
                        {applyError}
                      </div>
                    )}
                    <div className="space-y-1.5">
                      <Label htmlFor="cover-note">How you will deliver this project</Label>
                      <Textarea
                        id="cover-note"
                        rows={4}
                        required
                        placeholder="Highlight relevant personal builds, portfolio work, or how you would approach the deliverables..."
                        value={coverNote}
                        onChange={(e) => setCoverNote(e.target.value)}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="prop-budget">Proposed Budget (USD)</Label>
                        <Input
                          id="prop-budget"
                          type="number"
                          value={proposedBudget}
                          onChange={(e) => setProposedBudget(Number(e.target.value))}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="est-weeks">Estimated Weeks</Label>
                        <Input
                          id="est-weeks"
                          type="number"
                          value={estimatedWeeks}
                          onChange={(e) => setEstimatedWeeks(Number(e.target.value))}
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => setApplyingProject(null)}
                      >
                        Cancel
                      </Button>
                      <Button type="submit" disabled={applyMutation.isPending}>
                        {applyMutation.isPending ? 'Submitting...' : 'Submit Application'}
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}

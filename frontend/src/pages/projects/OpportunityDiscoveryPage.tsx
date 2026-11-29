import { useState } from 'react'
import { CheckCircle2, Search, SlidersHorizontal } from 'lucide-react'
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
import { useApplyToProject, useProjects } from '@/hooks/useQueries'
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

export function OpportunityDiscoveryPage() {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<ServiceCategory | 'All'>('All')
  const [skill, setSkill] = useState('')
  const [maxBudget, setMaxBudget] = useState<string>('')
  const [maxWeeks, setMaxWeeks] = useState<string>('')

  const [selectedProject, setSelectedProject] = useState<Project | null>(null)
  const [applyingProject, setApplyingProject] = useState<Project | null>(null)
  const [coverNote, setCoverNote] = useState('')
  const [proposedBudget, setProposedBudget] = useState<number>(400)
  const [estimatedWeeks, setEstimatedWeeks] = useState<number>(4)
  const [appliedSuccess, setAppliedSuccess] = useState(false)

  const { data: projects, isLoading, isError, refetch } = useProjects({
    search: search || undefined,
    category,
    skill: skill || undefined,
    maxBudget: maxBudget ? Number(maxBudget) : undefined,
    maxWeeks: maxWeeks ? Number(maxWeeks) : undefined,
  })

  const applyMutation = useApplyToProject()

  const handleOpenApply = (project: Project) => {
    setApplyingProject(project)
    setProposedBudget(project.budgetMin)
    setEstimatedWeeks(project.durationWeeks)
    setCoverNote('')
    setAppliedSuccess(false)
  }

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!applyingProject || coverNote.trim().length < 10) return
    await applyMutation.mutateAsync({
      projectId: applyingProject.id,
      projectTitle: applyingProject.title,
      clientBusiness: applyingProject.clientBusiness,
      coverNote,
      proposedBudget,
      estimatedWeeks,
    })
    setAppliedSuccess(true)
  }

  return (
    <div className="pb-20">
      <PageHeroHeader
        badge="Open African SME Briefs"
        title="Real work."
        highlight="Zero CV gates."
        description="Every brief below starts from an actual business need — structured with clear deliverables, indicative local budgets, and milestone sign-off."
        image={personaKojoImg}
        imageAlt="Young African developer working on a laptop"
        footer={
          <div className="grid gap-3.5 md:grid-cols-[2fr_1fr_1fr]">
            <div className="liquid-glass-bezel rounded-full p-1.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-4 top-3.5 h-4 w-4 text-forest-950/75" />
                <input
                  className="h-11 w-full rounded-full border border-white/60 bg-white/45 pl-11 pr-4 text-sm font-medium text-forest-950 backdrop-blur-md shadow-[0_1.5px_1px_rgba(255,255,255,0.75)_inset,0_-2px_6px_rgba(12,26,19,0.10)_inset] placeholder:text-forest-950/65 focus:bg-white/65 focus:outline-none focus:ring-2 focus:ring-lime"
                  placeholder="Search by project, problem, or skill (React, Branding)..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
            <div className="liquid-glass-bezel rounded-full p-1.5">
              <input
                className="h-11 w-full rounded-full border border-white/60 bg-white/45 px-4 text-sm font-medium text-forest-950 backdrop-blur-md shadow-[0_1.5px_1px_rgba(255,255,255,0.75)_inset,0_-2px_6px_rgba(12,26,19,0.10)_inset] placeholder:text-forest-950/65 focus:bg-white/65 focus:outline-none focus:ring-2 focus:ring-lime"
                placeholder="Skill (e.g. Python)"
                value={skill}
                onChange={(e) => setSkill(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="liquid-glass-bezel rounded-full p-1.5">
                <input
                  type="number"
                  className="h-11 w-full rounded-full border border-white/60 bg-white/45 px-4 text-sm font-medium text-forest-950 backdrop-blur-md shadow-[0_1.5px_1px_rgba(255,255,255,0.75)_inset,0_-2px_6px_rgba(12,26,19,0.10)_inset] placeholder:text-forest-950/65 focus:bg-white/65 focus:outline-none focus:ring-2 focus:ring-lime"
                  placeholder="Max $"
                  value={maxBudget}
                  onChange={(e) => setMaxBudget(e.target.value)}
                />
              </div>
              <div className="liquid-glass-bezel rounded-full p-1.5">
                <input
                  type="number"
                  className="h-11 w-full rounded-full border border-white/60 bg-white/45 px-4 text-sm font-medium text-forest-950 backdrop-blur-md shadow-[0_1.5px_1px_rgba(255,255,255,0.75)_inset,0_-2px_6px_rgba(12,26,19,0.10)_inset] placeholder:text-forest-950/65 focus:bg-white/65 focus:outline-none focus:ring-2 focus:ring-lime"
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
        {/* Category Pills */}
        <div className="mb-8 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-forest-900/10 bg-white/60 px-3.5 py-1.5 text-xs font-semibold text-forest-800 backdrop-blur">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Category
          </span>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={cn(
                'cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-300',
                category === cat
                  ? 'pill-glass-3d text-lime'
                  : 'glass text-forest-800 hover:bg-white'
              )}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Results */}
        {isLoading ? (
          <LoadingState label="Searching opportunities..." />
        ) : isError ? (
          <ErrorState onRetry={() => refetch()} />
        ) : !projects?.length ? (
          <EmptyState
            title="No matching opportunities"
            description="Try clearing a filter or searching for another skill."
            actionLabel="Reset Filters"
            onAction={() => {
              setSearch('')
              setCategory('All')
              setSkill('')
              setMaxBudget('')
              setMaxWeeks('')
            }}
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {projects.map((project, i) => (
              <Reveal key={project.id} delay={(i % 6) * 70}>
                <ProjectCard
                  project={project}
                  onViewDetails={setSelectedProject}
                  onApply={handleOpenApply}
                />
              </Reveal>
            ))}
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

import { Briefcase, FileText, FolderKanban, Users, Wallet } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { EmptyState, LoadingState } from '@/components/common/StateFeedback'
import { StatCard } from '@/components/dashboard/StatCard'
import { ContributorCard } from '@/components/profiles/ContributorCard'
import { ProjectCard } from '@/components/projects/ProjectCard'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useAuth } from '@/contexts/AuthContext'
import { useMatchedContributors, usePayments, useProjects } from '@/hooks/useQueries'
import { formatCurrency } from '@/lib/utils'

export function ClientDashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { data: allProjects, isLoading: loadingProjects } = useProjects()
  const projects = allProjects?.filter(
    (p) =>
      p.clientId === user?.id ||
      p.clientName.toLowerCase() === (user?.fullName || '').toLowerCase()
  )
  const firstProjectId = projects?.[0]?.id || ''
  const { data: contributors } = useMatchedContributors(firstProjectId)
  const { data: payments } = usePayments()

  const activeEngagements =
    projects?.filter((p) => p.status === 'in_progress' || p.status === 'in_review').length ?? 0

  const escrowTotal =
    payments?.filter((p) => p.status === 'escrow').reduce((acc, p) => acc + p.amount, 0) ?? 0

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Welcome, {user?.fullName}
          </h1>
          <p className="text-sm text-slate-500">
            Manage your business projects, AI briefs, and matched talent.
          </p>
        </div>
        <Button asChild>
          <Link to="/client/ai-assistant">
            <FileText className="h-4 w-4" />
            New AI Project Brief
          </Link>
        </Button>
      </div>

      {/* First-time Getting Started Checklist */}
      {!loadingProjects && (projects?.length ?? 0) === 0 && (
        <Card className="border-forest-900/10 bg-white">
          <CardContent className="p-5 sm:p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-forest-700/60">
                  Getting Started
                </p>
                <h2 className="mt-1 font-display text-lg font-semibold text-forest-900">
                  3 quick steps to hire your first talent
                </h2>
              </div>
              <Button size="sm" asChild>
                <Link to="/client/ai-assistant">Start with AI</Link>
              </Button>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {[
                { step: '1', title: 'Describe your need', desc: 'Tell the AI what your business wants to fix or build.' },
                { step: '2', title: 'Pick & price branches', desc: 'Choose the exact deliverables and budget per role.' },
                { step: '3', title: 'Review matched talent', desc: 'Compare Proof of Work and fund your first milestone.' },
              ].map((item) => (
                <div key={item.step} className="rounded-2xl border border-forest-900/8 bg-sand/50 p-3.5">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-forest-900 text-xs font-bold text-lime">
                    {item.step}
                  </span>
                  <p className="mt-2 font-display text-sm font-semibold text-forest-900">{item.title}</p>
                  <p className="mt-0.5 text-xs text-forest-700/75">{item.desc}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="My Posted Jobs"
          value={projects?.length ?? 0}
          subtitle={`${projects?.length ?? 0} total posted`}
          icon={FolderKanban}
        />
        <StatCard
          title="Matched Talent"
          value={projects?.length ? (contributors?.length ?? 0) : 0}
          subtitle="Ranked by skills & proof"
          icon={Users}
          tone="amber"
        />
        <StatCard
          title="Active Workspaces"
          value={activeEngagements}
          subtitle={activeEngagements > 0 ? 'In progress' : 'No active workspaces yet'}
          icon={Briefcase}
        />
        <StatCard
          title="In Escrow"
          value={formatCurrency(escrowTotal)}
          subtitle="Released on approval"
          icon={Wallet}
          tone="slate"
        />
      </div>

      {/* AI Assistant Banner */}
      <Card className="border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50">
        <CardContent className="flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-emerald-950">
              Not sure what technical services you need next?
            </h2>
            <p className="mt-1 text-sm text-emerald-800">
              Describe your goal in your own words, our AI breaks it down into deliverables, skills,
              and an indicative budget.
            </p>
          </div>
          <Button asChild className="shrink-0">
            <Link to="/client/ai-assistant">Launch AI Assistant</Link>
          </Button>
        </CardContent>
      </Card>

      {/* Recommended Talent (only once client has posted a job) */}
      {projects && projects.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Recommended Talent
            </h2>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/client/contributors">See all matches</Link>
            </Button>
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            {contributors?.slice(0, 2).map((c) => (
              <ContributorCard key={c.id} contributor={c} showMatchScore />
            ))}
          </div>
        </section>
      )}

      {/* Recent Jobs */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-slate-900">Your Posted Jobs</h2>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/client/projects">View all</Link>
          </Button>
        </div>
        {loadingProjects ? (
          <LoadingState label="Loading your jobs..." />
        ) : !projects?.length ? (
          <EmptyState
            title="No jobs posted yet"
            description="Describe what your business needs with Post with AI to get matched with specialists."
            actionLabel="Post a Job with AI"
            onAction={() => navigate('/client/ai-assistant')}
          />
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {projects.slice(0, 2).map((p) => (
              <ProjectCard
                key={p.id}
                project={p}
                onViewDetails={() => navigate(`/workspace/${p.id}`)}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

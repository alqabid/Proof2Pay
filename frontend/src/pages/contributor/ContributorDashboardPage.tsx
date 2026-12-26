import { Award, Briefcase, CheckCircle2, FileText, Search, Wallet } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { EmptyState, LoadingState, StatusBadge } from '@/components/common/StateFeedback'
import { StatCard } from '@/components/dashboard/StatCard'
import { ProofOfWorkCard } from '@/components/profiles/ProofOfWorkCard'
import { ProjectCard } from '@/components/projects/ProjectCard'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useAuth } from '@/contexts/AuthContext'
import { useApplications, useContributor, useProjects, useProofOfWork } from '@/hooks/useQueries'
import { formatCurrency } from '@/lib/utils'

export function ContributorDashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { data: projects, isLoading: loadingProjects } = useProjects()
  const { data: applications } = useApplications()
  const { data: powRecords } = useProofOfWork(user?.id)
  const { data: profile } = useContributor(user?.id || '')

  const isDemoAccount = user?.id === 'usr-kojo' || user?.id === 'con-kojo'
  const myPow = isDemoAccount ? (powRecords ?? []) : (powRecords ?? []).filter((r) => r.contributorId === user?.id)
  const myApps = isDemoAccount ? (applications ?? []) : (applications ?? []).filter((a) => a.contributorId === user?.id)
  const activeCount = myApps.filter((a) => a.status === 'accepted').length
  const shortlistedCount = myApps.filter((a) => a.status === 'shortlisted').length
  const earnedTotal = isDemoAccount ? 620 : 0
  const userSkills = profile?.skills ?? []
  const hasPortfolioOrSkills = userSkills.length > 0 || (profile?.portfolio?.length ?? 0) > 0

  const matchedProjects = hasPortfolioOrSkills
    ? (projects ?? []).filter((p) =>
        p.requiredSkills.some((req) =>
          userSkills.some((s) => s.toLowerCase() === req.toLowerCase())
        )
      )
    : []

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Welcome, {user?.fullName}
          </h1>
          <p className="text-sm text-slate-500">
            Track your applications, active milestones, and verified Proof of Work.
          </p>
        </div>
        <Button asChild>
          <Link to="/opportunities">
            <Search className="h-4 w-4" />
            Browse Jobs
          </Link>
        </Button>
      </div>

      {/* First-time Getting Started Checklist */}
      {(!hasPortfolioOrSkills || myApps.length === 0) && (
        <Card className="border-forest-900/10 bg-white">
          <CardContent className="p-5 sm:p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-forest-700/60">
                  Getting Started
                </p>
                <h2 className="mt-1 font-display text-lg font-semibold text-forest-900">
                  3 quick steps to win your first paid work
                </h2>
              </div>
              <Button size="sm" asChild>
                <Link to={hasPortfolioOrSkills ? '/opportunities' : '/contributor/settings'}>
                  {hasPortfolioOrSkills ? 'Browse Work' : 'Complete Profile'}
                </Link>
              </Button>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {[
                {
                  step: '1',
                  done: hasPortfolioOrSkills,
                  title: 'Add skills & portfolio',
                  desc: 'List at least 3 skills and a sample link so clients can match you.',
                },
                {
                  step: '2',
                  done: myApps.length > 0,
                  title: 'Apply to a gig or vacancy',
                  desc: 'Send a short pitch on a scoped project or company role.',
                },
                {
                  step: '3',
                  done: myPow.length > 0,
                  title: 'Earn Proof of Work',
                  desc: 'Deliver milestones, get paid, and unlock a verified certificate.',
                },
              ].map((item) => (
                <div key={item.step} className="rounded-2xl border border-forest-900/8 bg-sand/50 p-3.5">
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                      item.done ? 'bg-lime text-forest-950' : 'bg-forest-900 text-lime'
                    }`}
                  >
                    {item.done ? '✓' : item.step}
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
          title="Verified Proof of Work"
          value={myPow.length}
          subtitle={myPow.length > 0 ? 'Client-approved records' : 'Complete a job to earn proof'}
          icon={Award}
        />
        <StatCard
          title="Applications"
          value={myApps.length}
          subtitle={`${shortlistedCount} shortlisted`}
          icon={FileText}
          tone="amber"
        />
        <StatCard
          title="Active Jobs"
          value={activeCount}
          subtitle={activeCount > 0 ? 'In progress' : 'No active jobs yet'}
          icon={Briefcase}
        />
        <StatCard
          title="Total Earned"
          value={formatCurrency(earnedTotal)}
          subtitle="Escrow + released"
          icon={Wallet}
          tone="slate"
        />
      </div>

      {/* Skills Demonstrated or Onboarding Prompt */}
      <Card>
        <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {hasPortfolioOrSkills ? 'Your Profile Skills' : 'Complete Your Profile First'}
            </p>
            {hasPortfolioOrSkills ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {userSkills.map((skill) => (
                  <Badge key={skill} variant="default">
                    <CheckCircle2 className="h-3 w-3" />
                    {skill}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="mt-1.5 text-sm text-slate-600">
                Add your skills, portfolio links, or CV so Proof2Pay can match you with relevant jobs.
              </p>
            )}
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link to={hasPortfolioOrSkills && user?.id ? `/contributors/${user.id}` : '/contributor/settings'}>
              {hasPortfolioOrSkills ? 'View Public Profile' : 'Add Skills & Portfolio'}
            </Link>
          </Button>
        </CardContent>
      </Card>

      {/* Recommended Jobs (only shown once user has added skills/portfolio) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Recommended Jobs
          </h2>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/opportunities">See all</Link>
          </Button>
        </div>
        {!hasPortfolioOrSkills ? (
          <EmptyState
            title="No job recommendations yet"
            description="Upload your portfolio or add your skills in Profile Settings to receive matched job recommendations."
            actionLabel="Add Skills & Portfolio"
            onAction={() => navigate('/contributor/settings')}
          />
        ) : loadingProjects ? (
          <LoadingState />
        ) : matchedProjects.length === 0 ? (
          <EmptyState
            title="No exact skill matches right now"
            description="Browse all open jobs to find work that fits your craft."
            actionLabel="Browse All Jobs"
            onAction={() => navigate('/opportunities')}
          />
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {matchedProjects.slice(0, 2).map((p) => (
              <ProjectCard
                key={p.id}
                project={p}
                onApply={() => navigate('/opportunities')}
                onViewDetails={() => navigate('/opportunities')}
              />
            ))}
          </div>
        )}
      </section>

      {/* Recent Applications */}
      {myApps.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900">Recent Applications</h2>
          <div className="space-y-3">
            {myApps.map((app) => (
              <Card key={app.id}>
                <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
                  <div>
                    <p className="font-semibold text-slate-900">{app.projectTitle}</p>
                    <p className="text-xs text-slate-500">
                      {app.clientBusiness} • Proposed {formatCurrency(app.proposedBudget, app.currency)} •{' '}
                      {app.estimatedWeeks} weeks
                    </p>
                  </div>
                  <StatusBadge status={app.status} />
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* Proof of Work */}
      {myPow.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900">Latest Proof of Work</h2>
          <div className="grid gap-6 md:grid-cols-2">
            {myPow.map((r) => (
              <ProofOfWorkCard key={r.id} record={r} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

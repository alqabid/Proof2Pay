import { Award, Briefcase, CheckCircle2, FileText, Search, Wallet } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { LoadingState, StatusBadge } from '@/components/common/StateFeedback'
import { StatCard } from '@/components/dashboard/StatCard'
import { ProofOfWorkCard } from '@/components/profiles/ProofOfWorkCard'
import { ProjectCard } from '@/components/projects/ProjectCard'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useAuth } from '@/contexts/AuthContext'
import { useApplications, useProjects, useProofOfWork } from '@/hooks/useQueries'
import { formatCurrency } from '@/lib/utils'

export function ContributorDashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { data: projects, isLoading: loadingProjects } = useProjects()
  const { data: applications } = useApplications()
  const { data: powRecords } = useProofOfWork('con-kojo')

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Welcome back, {user?.fullName}
          </h1>
          <p className="text-sm text-slate-500">
            Track your applications, active milestones, and verified Proof of Work.
          </p>
        </div>
        <Button asChild>
          <Link to="/opportunities">
            <Search className="h-4 w-4" />
            Browse Opportunities
          </Link>
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Verified Proof of Work"
          value={powRecords?.length ?? 1}
          subtitle="Client-approved records"
          icon={Award}
        />
        <StatCard
          title="Applications"
          value={applications?.length ?? 0}
          subtitle="1 shortlisted"
          icon={FileText}
          tone="amber"
        />
        <StatCard
          title="Active Projects"
          value={1}
          subtitle="Mensah Pastries Website"
          icon={Briefcase}
        />
        <StatCard
          title="Total Earned"
          value={formatCurrency(620)}
          subtitle="Escrow + released"
          icon={Wallet}
          tone="slate"
        />
      </div>

      {/* Skills Demonstrated */}
      <Card>
        <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Skills Demonstrated Through Completed Work
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {['React', 'TypeScript', 'Python', 'FastAPI', 'REST APIs', 'PostgreSQL'].map(
                (skill) => (
                  <Badge key={skill} variant="default">
                    <CheckCircle2 className="h-3 w-3" />
                    {skill}
                  </Badge>
                )
              )}
            </div>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link to="/contributors/con-kojo">View Public Profile</Link>
          </Button>
        </CardContent>
      </Card>

      {/* Recommended Projects */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Recommended Opportunities
          </h2>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/opportunities">See all</Link>
          </Button>
        </div>
        {loadingProjects ? (
          <LoadingState />
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {projects?.slice(0, 2).map((p) => (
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
      <section className="space-y-4">
        <h2 className="font-display text-lg font-bold text-slate-900">Recent Applications</h2>
        <div className="space-y-3">
          {applications?.map((app) => (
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

      {/* Proof of Work */}
      {powRecords && powRecords.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900">Latest Proof of Work</h2>
          <div className="grid gap-6 md:grid-cols-2">
            {powRecords.map((r) => (
              <ProofOfWorkCard key={r.id} record={r} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Award,
  Briefcase,
  Building2,
  CheckCircle2,
  MapPin,
  MessageSquare,
  Plus,
  Search,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react'
import heroConsultationImg from '@/assets/hero-consultation.jpg'
import { PageHeroHeader } from '@/components/common/PageHeroHeader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Textarea } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Label,
} from '@/components/ui/primitives'
import { useAuth } from '@/contexts/AuthContext'
import { buildLoginRedirectState } from '@/lib/authRedirect'
import { cn, formatCurrency } from '@/lib/utils'
import {
  hiringService,
  type JobVacancy,
  type VacancyApplication,
} from '@/services/hiringService'
import { storageService } from '@/services/storageService'

const EMPLOYMENT_TYPES = ['All', 'Full-time', 'Part-time', 'Contract', 'Internship']
const WORK_MODES = ['All', 'Remote', 'Hybrid', 'On-site']
const CATEGORIES = [
  'Technology & Software',
  'Graphic Design & Creative',
  'Digital Marketing',
  'Business & Professional',
  'Writing & Communication',
  'Operations & Retail',
]
const CURRENCIES = ['USD', 'GHS', 'NGN', 'KES', 'ZAR', 'RWF', 'EGP', 'XOF']

export function HiringPage() {
  const { user, isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [vacancies, setVacancies] = useState<JobVacancy[]>([])
  const [loading, setLoading] = useState(true)
  const [pageNotice, setPageNotice] = useState<string | null>(null)

  // Filters
  const [search, setSearch] = useState('')
  const [employmentType, setEmploymentType] = useState('All')
  const [workMode, setWorkMode] = useState('All')

  // Post Vacancy Modal
  const [postOpen, setPostOpen] = useState(false)
  const [postAs, setPostAs] = useState<'personal' | 'company'>('company')
  const [posterName, setPosterName] = useState(user?.fullName ?? '')
  const [companyName, setCompanyName] = useState(user?.businessName ?? '')
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState(CATEGORIES[0])
  const [newEmpType, setNewEmpType] = useState('Full-time')
  const [newWorkMode, setNewWorkMode] = useState('Remote')
  const [location, setLocation] = useState(
    user ? `${user.city}, ${user.country}` : 'Pan-African Remote'
  )
  const [salaryMin, setSalaryMin] = useState('300')
  const [salaryMax, setSalaryMax] = useState('700')
  const [currency, setCurrency] = useState('USD')
  const [payPeriod, setPayPeriod] = useState('month')
  const [summary, setSummary] = useState('')
  const [requirements, setRequirements] = useState<string[]>([
    'Practical portfolio or Proof of Work',
  ])
  const [reqDraft, setReqDraft] = useState('')
  const [responsibilities, setResponsibilities] = useState<string[]>([])
  const [respDraft, setRespDraft] = useState('')
  const [posting, setPosting] = useState(false)
  const [postNotice, setPostNotice] = useState(false)
  const [postError, setPostError] = useState<string | null>(null)

  // Apply Modal
  const [applyingVacancy, setApplyingVacancy] = useState<JobVacancy | null>(null)
  const [appName, setAppName] = useState(user?.fullName ?? '')
  const [appEmail, setAppEmail] = useState(user?.email ?? '')
  const [appPhone, setAppPhone] = useState(user?.whatsappNumber ?? '')
  const [appLocation, setAppLocation] = useState(
    user ? `${user.city}, ${user.country}` : ''
  )
  const [appPortfolio, setAppPortfolio] = useState('')
  const [uploadingCv, setUploadingCv] = useState(false)
  const [appCover, setAppCover] = useState('')
  const [submittingApp, setSubmittingApp] = useState(false)
  const [appSuccess, setAppSuccess] = useState(false)
  const [applyError, setApplyError] = useState<string | null>(null)

  // Applicants Review Modal
  const [reviewingVacancy, setReviewingVacancy] = useState<JobVacancy | null>(null)
  const [applicants, setApplicants] = useState<VacancyApplication[]>([])
  const [loadingApps, setLoadingApps] = useState(false)
  const [reviewError, setReviewError] = useState<string | null>(null)
  const [pipelineFilter, setPipelineFilter] = useState<'all' | 'pending' | 'shortlisted' | 'hired'>('all')

  useEffect(() => {
    hiringService
      .listVacancies()
      .then((data) => setVacancies(data))
      .finally(() => setLoading(false))
  }, [])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return vacancies.filter((v) => {
      if (employmentType !== 'All' && v.employmentType !== employmentType) return false
      if (workMode !== 'All' && v.workMode !== workMode) return false
      if (q) {
        const match =
          v.title.toLowerCase().includes(q) ||
          v.summary.toLowerCase().includes(q) ||
          (v.companyName || '').toLowerCase().includes(q) ||
          v.posterName.toLowerCase().includes(q) ||
          v.location.toLowerCase().includes(q) ||
          v.requirements.some((r) => r.toLowerCase().includes(q))
        if (!match) return false
      }
      return true
    })
  }, [vacancies, search, employmentType, workMode])

  const canManageVacancy = (v: JobVacancy) =>
    Boolean(
      isAuthenticated &&
        user &&
        (v.posterId === user.id || (user.role as string) === 'admin')
    )

  const handleOpenPost = () => {
    if (!isAuthenticated || !user) {
      navigate('/login', {
        state: buildLoginRedirectState(
          '/hiring?action=post',
          'Sign in or create a Business account to post a job vacancy.',
          'client'
        ),
      })
      return
    }
    if (user.role !== 'client' && (user.role as string) !== 'admin') {
      setPageNotice(
        'Only Business accounts can post company vacancies. Sign in with a Business account to hire talent.'
      )
      return
    }
    setPageNotice(null)
    setPostError(null)
    setPosterName(user.fullName ?? '')
    setCompanyName(user.businessName ?? '')
    setPostNotice(false)
    setPostOpen(true)
  }

  const handleCreateVacancy = async (e: React.FormEvent) => {
    e.preventDefault()
    setPostError(null)
    if (!title.trim() || !summary.trim() || !posterName.trim()) {
      setPostError('Please fill in your name, job title, and role summary.')
      return
    }
    if (postAs === 'company' && !companyName.trim()) {
      setPostError('Please enter your company name.')
      return
    }

    setPosting(true)
    try {
      const created = await hiringService.createVacancy({
        posterName: posterName.trim(),
        companyName: postAs === 'company' ? companyName.trim() : undefined,
        postAs,
        posterAvatarUrl: user?.avatarUrl,
        title: title.trim(),
        category,
        employmentType: newEmpType,
        workMode: newWorkMode,
        location: location.trim() || 'Pan-African Remote',
        salaryMin: salaryMin ? Number(salaryMin) : undefined,
        salaryMax: salaryMax ? Number(salaryMax) : undefined,
        currency,
        payPeriod,
        summary: summary.trim(),
        requirements,
        responsibilities,
      })
      setVacancies((prev) => [created, ...prev])
      setTitle('')
      setSummary('')
      setResponsibilities([])
      setPostNotice(true)
      setPostOpen(false)
    } catch (err) {
      setPostError(err instanceof Error ? err.message : 'Could not publish vacancy. Please try again.')
    } finally {
      setPosting(false)
    }
  }

  const handleOpenApply = (v: JobVacancy) => {
    if (!isAuthenticated || !user) {
      navigate('/login', {
        state: buildLoginRedirectState(
          `/hiring?apply=${encodeURIComponent(v.id)}`,
          `Sign in or create a Talent account to apply for "${v.title}".`,
          'contributor'
        ),
      })
      return
    }
    if (v.id.startsWith('vac-')) {
      setPageNotice(
        'This is a sample vacancy preview. Live company vacancies accept real applications.'
      )
      return
    }
    setPageNotice(null)
    setApplyError(null)
    setApplyingVacancy(v)
    setAppName(user.fullName ?? '')
    setAppEmail(user.email ?? '')
    setAppPhone(user.whatsappNumber ?? '')
    setAppLocation(`${user.city}, ${user.country}`)
    setAppCover('')
    setAppSuccess(false)
  }

  useEffect(() => {
    if (loading || !isAuthenticated || !user) return
    const action = searchParams.get('action')
    const applyId = searchParams.get('apply')
    if (action === 'post') {
      setSearchParams({}, { replace: true })
      handleOpenPost()
      return
    }
    if (applyId) {
      const match = vacancies.find((v) => v.id === applyId)
      setSearchParams({}, { replace: true })
      if (match) handleOpenApply(match)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, loading, isAuthenticated, user, vacancies])

  const handleSubmitApply = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!applyingVacancy) return
    if (!appName.trim() || !appEmail.trim() || !appCover.trim()) {
      setApplyError('Please complete your name, email, and application note.')
      return
    }
    setApplyError(null)
    setSubmittingApp(true)
    try {
      await hiringService.applyToVacancy(applyingVacancy.id, {
        applicantName: appName.trim(),
        applicantEmail: appEmail.trim(),
        applicantPhone: appPhone.trim() || undefined,
        location: appLocation.trim(),
        portfolioOrCvUrl: appPortfolio.trim() || undefined,
        coverNote: appCover.trim(),
      })
      setVacancies((prev) =>
        prev.map((v) =>
          v.id === applyingVacancy.id ? { ...v, applicantCount: v.applicantCount + 1 } : v
        )
      )
      setAppSuccess(true)
    } catch (err) {
      setApplyError(err instanceof Error ? err.message : 'Could not submit application. Please try again.')
    } finally {
      setSubmittingApp(false)
    }
  }

  const handleOpenApplicants = async (v: JobVacancy) => {
    setReviewError(null)
    setReviewingVacancy(v)
    setLoadingApps(true)
    try {
      const list = await hiringService.listApplications(v.id)
      setApplicants(list)
    } catch (err) {
      setApplicants([])
      setReviewError(err instanceof Error ? err.message : 'Could not load applicants for this vacancy.')
    } finally {
      setLoadingApps(false)
    }
  }

  const handleUpdateStatus = async (appId: string, status: VacancyApplication['status']) => {
    setReviewError(null)
    try {
      await hiringService.updateApplicationStatus(appId, status)
      setApplicants((prev) => prev.map((a) => (a.id === appId ? { ...a, status } : a)))
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Could not update applicant status.')
    }
  }

  const handleDeleteVacancy = async (vacancyId: string) => {
    setPageNotice(null)
    try {
      await hiringService.deleteVacancy(vacancyId)
      setVacancies((prev) => prev.filter((item) => item.id !== vacancyId))
    } catch (err) {
      setPageNotice(err instanceof Error ? err.message : 'Could not delete this job vacancy.')
    }
  }

  return (
    <div className="pb-20">
      <PageHeroHeader
        badge="Business & Company Vacancies"
        title="Hire great people."
        highlight="Post a vacancy."
        description="Ongoing full-time, part-time, and contract vacancies posted by businesses and organisations across Africa. Looking for quick scoped work instead? Browse Jobs."
        image={heroConsultationImg}
        imageAlt="African business team reviewing hiring candidates"
        footer={
          <div className="grid gap-2.5 md:grid-cols-[2fr_1fr_auto] md:gap-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-3.5 h-4 w-4 text-forest-700/60" />
              <input
                className="h-11 w-full rounded-full border border-white/30 bg-white/95 pl-11 pr-4 text-sm font-medium text-forest-900 shadow-sm placeholder:text-forest-700/55 focus:border-lime focus:bg-white focus:outline-none focus:ring-2 focus:ring-lime/40"
                placeholder="Search title, company, skill, or city..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5 md:contents">
              <select
                aria-label="Work mode filter"
                value={workMode}
                onChange={(e) => setWorkMode(e.target.value)}
                className="select-pill h-11 w-full rounded-full border border-white/30 bg-white/95 pl-4 text-sm font-medium text-forest-900 shadow-sm focus:border-lime focus:bg-white focus:outline-none"
              >
                {WORK_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m === 'All' ? 'All Modes' : m}
                  </option>
                ))}
              </select>
              <Button size="lg" onClick={handleOpenPost} className="h-11 whitespace-nowrap px-4">
                <Plus className="h-4 w-4" />
                <span className="sm:hidden">Post Vacancy</span>
                <span className="hidden sm:inline">Post a Job Vacancy</span>
              </Button>
            </div>
          </div>
        }
      />

      <div className="mx-auto w-full min-w-0 max-w-[1300px] px-4 pt-8 sm:px-6 sm:pt-10">
        {pageNotice && (
          <div className="mb-6 flex items-start justify-between gap-3 rounded-2xl border border-forest-900/15 bg-sand px-4 py-3 text-sm font-medium text-forest-900">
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

        {postNotice && (
          <div className="mb-6 flex items-center justify-between rounded-2xl border border-lime/50 bg-lime/20 px-4 py-3 text-sm font-medium text-forest-900">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-forest-900" />
              Your job vacancy is now live and open for applications!
            </span>
            <button
              type="button"
              onClick={() => setPostNotice(false)}
              className="cursor-pointer text-forest-800 hover:text-forest-950"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Employment type filter pills */}
        <div className="w-full min-w-0 max-w-full overflow-x-auto no-scrollbar mb-6 pb-1 sm:mb-8 sm:overflow-visible sm:pb-0">
          <div className="flex w-max flex-nowrap items-center gap-2 sm:w-auto sm:flex-wrap">
          {EMPLOYMENT_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setEmploymentType(type)}
              className={cn(
                'shrink-0 cursor-pointer whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold transition',
                employmentType === type
                  ? 'bg-forest-900 text-lime shadow-sm'
                  : 'glass text-forest-800 hover:bg-white'
              )}
            >
              {type}
            </button>
          ))}
          </div>
        </div>

        {loading ? (
          <p className="py-12 text-center text-sm text-forest-700/70">Loading job vacancies...</p>
        ) : filtered.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="font-display text-lg font-semibold text-forest-900">
                No matching job vacancies yet
              </p>
              <p className="mt-1 text-sm text-forest-700/70">
                Try clearing your filters or be the first to post this role.
              </p>
              <Button className="mt-5" onClick={handleOpenPost}>
                Post a Job Vacancy
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 md:gap-6">
            {filtered.map((v) => {
              const headerName =
                v.postAs === 'company' && v.companyName ? v.companyName : v.posterName
              return (
                <Card key={v.id} className="flex flex-col justify-between overflow-hidden">
                  <CardHeader className="space-y-3 p-4 sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-2.5 sm:flex-nowrap sm:gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        {v.posterAvatarUrl ? (
                          <img
                            src={v.posterAvatarUrl}
                            alt={headerName}
                            className="h-11 w-11 shrink-0 rounded-full border border-forest-900/10 object-cover object-top"
                          />
                        ) : (
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-forest-900 text-sm font-bold text-lime">
                            {headerName.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate font-display text-sm font-semibold text-forest-900">
                            {headerName}
                          </p>
                          <p className="truncate text-xs text-forest-700/70">
                            Posted by {v.posterName} · {v.category}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {v.id.startsWith('vac-') && (
                          <span className="text-[10px] font-medium uppercase tracking-wider text-forest-700/60">
                            Sample
                          </span>
                        )}
                        <Badge variant="dark">{v.employmentType}</Badge>
                      </div>
                    </div>

                    <div>
                      <CardTitle className="text-xl">{v.title}</CardTitle>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-forest-700/75">
                        <span className="inline-flex items-center gap-1 rounded-full bg-sand px-2.5 py-1 font-medium text-forest-900">
                          <MapPin className="h-3 w-3" />
                          {v.location}
                        </span>
                        <Badge variant="outline">{v.workMode}</Badge>
                        {v.salaryMin != null && (
                          <span className="rounded-full bg-lime/25 px-2.5 py-1 font-semibold text-forest-950">
                            {formatCurrency(v.salaryMin, v.currency)}
                            {v.salaryMax ? ` - ${formatCurrency(v.salaryMax, v.currency)}` : ''} /{' '}
                            {v.payPeriod}
                          </span>
                        )}
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="flex flex-1 flex-col justify-between space-y-4 px-4 pb-4 sm:px-6 sm:pb-6">
                    <div className="min-w-0 space-y-3">
                      <p className="break-words text-sm leading-relaxed text-forest-800/85">{v.summary}</p>

                      {v.requirements.length > 0 && (
                        <div className="rounded-2xl bg-sand/65 p-3 sm:p-3.5">
                          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-forest-700/65">
                            Requirements
                          </p>
                          <ul className="space-y-1 text-xs text-forest-900">
                            {v.requirements.map((req) => (
                              <li key={req} className="flex items-start gap-2">
                                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lime-deep" />
                                <span className="min-w-0 break-words">{req}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-forest-900/10 pt-4">
                      {canManageVacancy(v) ? (
                        <button
                          type="button"
                          onClick={() => handleOpenApplicants(v)}
                          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-forest-700 hover:text-forest-950"
                        >
                          <Users className="h-3.5 w-3.5" />
                          {v.applicantCount} applicant{v.applicantCount === 1 ? '' : 's'} · Review
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-forest-700/75">
                          <Users className="h-3.5 w-3.5" />
                          {v.applicantCount} applicant{v.applicantCount === 1 ? '' : 's'}
                        </span>
                      )}
                      <div className="flex items-center gap-2">
                        {canManageVacancy(v) && (
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label="Delete job vacancy"
                            onClick={() => handleDeleteVacancy(v.id)}
                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </Button>
                        )}
                        <Button size="sm" onClick={() => handleOpenApply(v)}>
                          Apply for Role
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </div>

      {/* Post a Job Vacancy Modal */}
      <Dialog open={postOpen} onOpenChange={setPostOpen}>
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto no-scrollbar">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Briefcase className="h-5 w-5 text-forest-900" />
              Post a Job Vacancy
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateVacancy} className="space-y-4 pt-2">
            {postError && (
              <div className="rounded-2xl border border-clay/30 bg-clay/10 p-3 text-xs font-medium text-clay">
                {postError}
              </div>
            )}
            <div className="space-y-2">
              <Label>Hiring as</Label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setPostAs('company')}
                  className={cn(
                    'flex cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold transition',
                    postAs === 'company'
                      ? 'bg-forest-900 text-lime'
                      : 'border border-forest-900/15 bg-white text-forest-900'
                  )}
                >
                  <Building2 className="h-3.5 w-3.5" />
                  Company / Business
                </button>
                <button
                  type="button"
                  onClick={() => setPostAs('personal')}
                  className={cn(
                    'flex cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold transition',
                    postAs === 'personal'
                      ? 'bg-forest-900 text-lime'
                      : 'border border-forest-900/15 bg-white text-forest-900'
                  )}
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  Individual (My Name)
                </button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Your Name *</Label>
                <Input
                  value={posterName}
                  onChange={(e) => setPosterName(e.target.value)}
                  placeholder="e.g. Kwame Mensah"
                  required
                />
              </div>
              {postAs === 'company' && (
                <div className="space-y-1">
                  <Label>Company Name *</Label>
                  <Input
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Type your company name..."
                    required
                  />
                </div>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Job Title *</Label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Junior Web Developer"
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Category</Label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="h-12 w-full rounded-2xl border border-forest-900/10 bg-white/80 px-3 text-sm text-forest-900"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label>Employment Type</Label>
                <select
                  value={newEmpType}
                  onChange={(e) => setNewEmpType(e.target.value)}
                  className="h-12 w-full rounded-2xl border border-forest-900/10 bg-white/80 px-3 text-sm text-forest-900"
                >
                  {EMPLOYMENT_TYPES.filter((t) => t !== 'All').map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Work Mode</Label>
                <select
                  value={newWorkMode}
                  onChange={(e) => setNewWorkMode(e.target.value)}
                  className="h-12 w-full rounded-2xl border border-forest-900/10 bg-white/80 px-3 text-sm text-forest-900"
                >
                  {WORK_MODES.filter((m) => m !== 'All').map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Location</Label>
                <Input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="City, Country"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="space-y-1">
                <Label>Min Pay</Label>
                <Input
                  type="number"
                  min={0}
                  value={salaryMin}
                  onChange={(e) => setSalaryMin(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Max Pay</Label>
                <Input
                  type="number"
                  min={0}
                  value={salaryMax}
                  onChange={(e) => setSalaryMax(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Currency</Label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="h-12 w-full rounded-2xl border border-forest-900/10 bg-white/80 px-3 text-sm text-forest-900"
                >
                  {CURRENCIES.map((cur) => (
                    <option key={cur} value={cur}>
                      {cur}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Per</Label>
                <select
                  value={payPeriod}
                  onChange={(e) => setPayPeriod(e.target.value)}
                  className="h-12 w-full rounded-2xl border border-forest-900/10 bg-white/80 px-3 text-sm text-forest-900"
                >
                  <option value="month">Month</option>
                  <option value="year">Year</option>
                  <option value="project">Project</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <Label>Role Summary *</Label>
              <Textarea
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Describe what the person will do and what success looks like..."
                required
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Requirements</Label>
                <button
                  type="button"
                  onClick={() => {
                    const text = 'No prior formal CV or degree required'
                    if (!requirements.includes(text)) setRequirements((p) => [...p, text])
                  }}
                  className="cursor-pointer text-[11px] font-semibold text-forest-700 underline"
                >
                  + No CV gate
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {requirements.map((req) => (
                  <button
                    key={req}
                    type="button"
                    onClick={() => setRequirements((p) => p.filter((x) => x !== req))}
                    className="cursor-pointer rounded-full bg-forest-900 px-3 py-1 text-xs font-medium text-lime"
                  >
                    {req} ×
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <Input
                  value={reqDraft}
                  onChange={(e) => setReqDraft(e.target.value)}
                  placeholder="Add requirement (e.g. React, Canva, Driving license)..."
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && reqDraft.trim()) {
                      e.preventDefault()
                      setRequirements((p) => [...p, reqDraft.trim()])
                      setReqDraft('')
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    if (reqDraft.trim()) setRequirements((p) => [...p, reqDraft.trim()])
                    setReqDraft('')
                  }}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Responsibilities (optional)</Label>
              <div className="flex flex-wrap gap-1.5">
                {responsibilities.map((resp) => (
                  <button
                    key={resp}
                    type="button"
                    onClick={() => setResponsibilities((p) => p.filter((x) => x !== resp))}
                    className="cursor-pointer rounded-full border border-forest-900/15 bg-white px-3 py-1 text-xs font-medium text-forest-900"
                  >
                    {resp} ×
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <Input
                  value={respDraft}
                  onChange={(e) => setRespDraft(e.target.value)}
                  placeholder="Add a key responsibility..."
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    if (respDraft.trim()) setResponsibilities((p) => [...p, respDraft.trim()])
                    setRespDraft('')
                  }}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={posting}>
              {posting ? 'Publishing Vacancy...' : 'Publish Job Vacancy'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Apply Modal */}
      <Dialog open={Boolean(applyingVacancy)} onOpenChange={() => setApplyingVacancy(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Apply: {applyingVacancy?.title}</DialogTitle>
          </DialogHeader>
          {appSuccess ? (
            <div className="space-y-4 py-4 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-lime-deep" />
              <p className="font-display text-lg font-semibold text-forest-900">
                Application Sent!
              </p>
              <p className="text-sm text-forest-700/75">
                {applyingVacancy?.companyName || applyingVacancy?.posterName} has received your
                application.
              </p>
              <Button onClick={() => setApplyingVacancy(null)}>Done</Button>
            </div>
          ) : (
            <form onSubmit={handleSubmitApply} className="space-y-3.5 pt-2">
              {applyError && (
                <div className="rounded-2xl border border-clay/30 bg-clay/10 p-3 text-xs font-medium text-clay">
                  {applyError}
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Full Name *</Label>
                  <Input
                    value={appName}
                    onChange={(e) => setAppName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Email *</Label>
                  <Input
                    type="email"
                    value={appEmail}
                    onChange={(e) => setAppEmail(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>WhatsApp / Phone</Label>
                  <Input
                    value={appPhone}
                    onChange={(e) => setAppPhone(e.target.value)}
                    placeholder="+233..."
                  />
                </div>
                <div className="space-y-1">
                  <Label>City &amp; Country</Label>
                  <Input
                    value={appLocation}
                    onChange={(e) => setAppLocation(e.target.value)}
                    placeholder="e.g. Lagos, Nigeria"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Portfolio / GitHub / CV Link or File Upload (optional)</Label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    value={appPortfolio}
                    onChange={(e) => setAppPortfolio(e.target.value)}
                    placeholder="https://... or upload CV"
                  />
                  <label className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-forest-900/15 bg-white px-4 text-xs font-semibold text-forest-900 hover:bg-sand">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingCv ? 'Uploading...' : 'Upload CV'}
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0]
                        if (!file) return
                        setApplyError(null)
                        setUploadingCv(true)
                        try {
                          const res = await storageService.uploadFile(file, 'cvs')
                          setAppPortfolio(res.url)
                        } catch (err) {
                          setApplyError(err instanceof Error ? err.message : 'Could not upload CV file.')
                        } finally {
                          setUploadingCv(false)
                        }
                      }}
                    />
                  </label>
                </div>
              </div>
              <div className="space-y-1">
                <Label>Why are you a great fit? *</Label>
                <Textarea
                  rows={4}
                  value={appCover}
                  onChange={(e) => setAppCover(e.target.value)}
                  placeholder="Share the skills or projects you've built that match this role..."
                  required
                />
              </div>
              <Button type="submit" size="lg" className="w-full" disabled={submittingApp}>
                {submittingApp ? 'Submitting...' : 'Submit Application'}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Applicants Review Modal */}
      <Dialog open={Boolean(reviewingVacancy)} onOpenChange={() => setReviewingVacancy(null)}>
        <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto no-scrollbar">
          <DialogHeader>
            <DialogTitle>Applicants for {reviewingVacancy?.title}</DialogTitle>
          </DialogHeader>
          {loadingApps ? (
            <p className="py-6 text-center text-sm text-forest-700/70">Loading applicants...</p>
          ) : reviewError ? (
            <div className="rounded-2xl border border-clay/30 bg-clay/10 p-4 text-xs font-medium text-clay">
              {reviewError}
            </div>
          ) : applicants.length === 0 ? (
            <p className="py-6 text-center text-sm text-forest-700/70">
              No applications submitted yet for this vacancy.
            </p>
          ) : (
            <div className="space-y-3 pt-2">
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'pending', 'shortlisted', 'hired'] as const).map((stage) => {
                  const count =
                    stage === 'all'
                      ? applicants.length
                      : applicants.filter((a) => a.status === stage).length
                  return (
                    <button
                      key={stage}
                      type="button"
                      onClick={() => setPipelineFilter(stage)}
                      className={cn(
                        'cursor-pointer rounded-full px-3 py-1 text-xs font-semibold capitalize transition-colors',
                        pipelineFilter === stage
                          ? 'bg-forest-900 text-lime'
                          : 'bg-sand text-forest-700 hover:bg-forest-900/10',
                      )}
                    >
                      {stage} ({count})
                    </button>
                  )
                })}
              </div>
              {applicants
                .filter((a) => pipelineFilter === 'all' || a.status === pipelineFilter)
                .map((app) => (
                <div key={app.id} className="rounded-2xl border border-forest-900/10 bg-sand/50 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      {app.applicantAvatarUrl ? (
                        <img
                          src={app.applicantAvatarUrl}
                          alt={app.applicantName}
                          className="h-11 w-11 rounded-full object-cover object-top ring-2 ring-forest-900/10"
                        />
                      ) : (
                        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-forest-900 font-display text-sm font-bold text-lime">
                          {app.applicantName
                            .split(' ')
                            .slice(0, 2)
                            .map((n) => n[0])
                            .join('')}
                        </div>
                      )}
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="font-display text-sm font-semibold text-forest-900">
                            {app.applicantName}
                          </p>
                          {(app.applicantVerifiedPowCount ?? 0) > 0 && (
                            <Badge variant="default" className="gap-1 text-[10px]">
                              <Award className="h-3 w-3" />
                              {app.applicantVerifiedPowCount} Verified PoW
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-forest-700/70">
                          {app.applicantEmail}
                          {app.applicantPhone ? ` · ${app.applicantPhone}` : ''}
                          {app.location ? ` · ${app.location}` : ''}
                        </p>
                      </div>
                    </div>
                    <Badge variant={app.status === 'hired' ? 'default' : 'outline'}>
                      {app.status}
                    </Badge>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-forest-800">{app.coverNote}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    {app.portfolioOrCvUrl && (
                      <a
                        href={app.portfolioOrCvUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-block text-xs font-semibold text-forest-900 underline"
                      >
                        View Portfolio / CV
                      </a>
                    )}
                    {app.applicantId && (
                      <Link
                        to={`/contributors/${app.applicantId}`}
                        className="text-xs font-semibold text-forest-800 underline"
                      >
                        View Talent Profile
                      </Link>
                    )}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleUpdateStatus(app.id, 'shortlisted')}
                    >
                      Shortlist
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => handleUpdateStatus(app.id, 'hired')}
                    >
                      Hire Candidate
                    </Button>
                    <Link to="/client/messages">
                      <Button size="sm" variant="ghost">
                        <MessageSquare className="h-3.5 w-3.5" />
                        Message
                      </Button>
                    </Link>
                    {app.applicantPhone && (
                      <a
                        href={`https://wa.me/${app.applicantPhone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                          `Hi ${app.applicantName}, update from Proof2Pay Africa regarding your application for "${reviewingVacancy?.title || 'our role'}" (status: ${app.status}).`
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Button size="sm" variant="outline">
                          Notify on WhatsApp
                        </Button>
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

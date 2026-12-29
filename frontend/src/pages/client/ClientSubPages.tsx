import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Camera, CheckCircle2, ExternalLink, ShieldCheck, Star, Trash2 } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { KycVerificationCard } from '@/components/common/KycVerificationCard'
import { MessagesInbox } from '@/components/messages/MessagesInbox'
import { EmptyState, LoadingState, StatusBadge } from '@/components/common/StateFeedback'
import { ContributorCard } from '@/components/profiles/ContributorCard'
import { ProjectCard } from '@/components/projects/ProjectCard'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Textarea } from '@/components/ui/input'
import { Label } from '@/components/ui/primitives'
import { useAuth } from '@/contexts/AuthContext'
import { useMatchedContributors, usePayments, useProjects } from '@/hooks/useQueries'
import { apiClient } from '@/lib/apiClient'
import { env } from '@/lib/env'
import { cn, formatCurrency, formatDate } from '@/lib/utils'
import { communicationService } from '@/services/communicationService'
import { projectService } from '@/services/projectService'
import { storageService } from '@/services/storageService'
import { paymentService, type MyPlanStatus } from '@/services/workspaceService'

export function ClientProjectsPage() {
  const { user } = useAuth()
  const { data: allProjects, isLoading } = useProjects()
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  // Only show projects created by this client (never other people's jobs)
  const projects = allProjects?.filter(
    (p) =>
      p.clientId === user?.id ||
      p.clientName.toLowerCase() === (user?.fullName || '').toLowerCase()
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">My Projects</h1>
          <p className="text-sm text-slate-500">Draft, open, and active business projects</p>
        </div>
        <Button asChild className="w-fit">
          <Link to="/client/ai-assistant">Create with AI</Link>
        </Button>
      </div>

      {isLoading ? (
        <LoadingState />
      ) : !projects?.length ? (
        <EmptyState
          title="No projects yet"
          description="Use the AI Project Assistant to turn your business need into a structured brief."
          actionLabel="Open AI Assistant"
          onAction={() => navigate('/client/ai-assistant')}
        />
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {projects.map((p) => (
            <div key={p.id} className="space-y-2">
              <ProjectCard
                project={p}
                onViewDetails={() => navigate(`/workspace/${p.id}`)}
              />
              <div className="flex justify-end px-2">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    await projectService.deleteProject(p.id)
                    await queryClient.invalidateQueries({ queryKey: ['projects'] })
                  }}
                  className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Project
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function ClientContributorsPage() {
  const { data: contributors, isLoading } = useMatchedContributors('proj-mensah-pastry')

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">
          Recommended Contributors
        </h1>
        <p className="text-sm text-slate-500">
          Matched by demonstrated skills, portfolio relevance, and verified Proof of Work, not just
          years on a CV.
        </p>
      </div>
      {isLoading ? (
        <LoadingState label="Matching contributors..." />
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {contributors?.map((c) => (
            <ContributorCard key={c.id} contributor={c} showMatchScore />
          ))}
        </div>
      )}
    </div>
  )
}

export function ClientMessagesPage() {
  return <MessagesInbox />
}

function defaultCurrencyForCountry(country?: string): 'GHS' | 'NGN' | 'KES' | 'ZAR' | 'USD' {
  const c = (country || '').toLowerCase()
  if (c.includes('nigeria')) return 'NGN'
  if (c.includes('kenya')) return 'KES'
  if (c.includes('south africa')) return 'ZAR'
  return 'GHS'
}

export function ClientPaymentsPage() {
  const { user } = useAuth()
  const { data: payments, isLoading } = usePayments()
  const { data: allProjects } = useProjects()
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const [billingCurrency, setBillingCurrency] = useState<'GHS' | 'NGN' | 'KES' | 'ZAR' | 'USD'>(() =>
    defaultCurrencyForCountry(user?.country)
  )
  const [planStatus, setPlanStatus] = useState<MyPlanStatus | null>(null)
  const [funding, setFunding] = useState(false)
  const [payNotice, setPayNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)
  const [activeCheckoutUrl, setActiveCheckoutUrl] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    paymentService
      .getMyPlan()
      .then((s) => {
        if (active) setPlanStatus(s)
      })
      .catch(() => {
        // Non-blocking
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const ref = searchParams.get('reference') || searchParams.get('trxref')
    if (!ref) return
    let active = true
    paymentService
      .verifyReference(ref)
      .then(async (res) => {
        if (!active) return
        setPayNotice({
          kind: res.verified ? 'ok' : 'err',
          text: res.message,
        })
        const updatedPlan = await paymentService.getMyPlan().catch(() => null)
        if (active && updatedPlan) setPlanStatus(updatedPlan)
        await queryClient.invalidateQueries({ queryKey: ['payments'] })
        setSearchParams({}, { replace: true })
      })
      .catch((err) => {
        if (!active) return
        setPayNotice({
          kind: 'err',
          text: err instanceof Error ? err.message : 'Could not verify payment.',
        })
      })
    return () => {
      active = false
    }
  }, [searchParams, setSearchParams, queryClient])

  const openPaystackCheckout = (url: string, label: string) => {
    setActiveCheckoutUrl(url)
    setPayNotice({
      kind: 'ok',
      text: `Redirecting to Paystack secure checkout for ${label}...`,
    })
    window.location.assign(url)
  }

  const handleFundEscrow = async () => {
    const targetProject = allProjects?.[0]
    if (!targetProject) {
      setPayNotice({ kind: 'err', text: 'Post a job first before funding project escrow.' })
      return
    }
    setFunding(true)
    setPayNotice(null)
    setActiveCheckoutUrl(null)
    try {
      const { data } = await apiClient.post<{
        id: string
        checkout_url?: string | null
        provider_reference?: string | null
      }>('/payments/initialize', {
        project_id: targetProject.id,
        amount: targetProject.budgetMin || 250,
        currency: targetProject.currency || billingCurrency,
        provider: 'paystack',
        idempotency_key: `p2p-pay-${Date.now()}`,
      })
      await queryClient.invalidateQueries({ queryKey: ['payments'] })
      if (data.checkout_url) {
        openPaystackCheckout(data.checkout_url, targetProject.title)
      } else {
        setPayNotice({
          kind: 'err',
          text: 'Paystack checkout link was not returned. Make sure PAYSTACK_SECRET_KEY is set on the backend server.',
        })
      }
    } catch (err) {
      setPayNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Could not initialize Paystack payment.',
      })
    } finally {
      setFunding(false)
    }
  }

  const handlePlanCheckout = async (planCode: 'job_boost' | 'business_pro') => {
    setFunding(true)
    setPayNotice(null)
    setActiveCheckoutUrl(null)
    try {
      const data = await paymentService.checkoutPlan(planCode, billingCurrency)
      if (data.checkout_url) {
        openPaystackCheckout(
          data.checkout_url,
          `${data.plan_name} (${data.charged_amount ?? data.amount} ${data.charged_currency ?? data.currency})`
        )
      } else {
        setPayNotice({
          kind: 'err',
          text:
            data.gateway_message ||
            'Paystack checkout could not open. Check that PAYSTACK_SECRET_KEY is configured in Render.',
        })
      }
    } catch (err) {
      setPayNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Could not initialize plan checkout.',
      })
    } finally {
      setFunding(false)
    }
  }

  const isProActive = planStatus?.plan_tier === 'business_pro' || planStatus?.plan_tier === 'cohort_pack'

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold text-slate-900">Payments &amp; Escrow</h1>
            {planStatus && (
              <Badge variant={planStatus.paystack_configured ? 'default' : 'outline'}>
                <ShieldCheck className="mr-1 h-3 w-3" />
                {planStatus.paystack_mode === 'live'
                  ? 'Paystack Live'
                  : planStatus.paystack_mode === 'test'
                    ? 'Paystack Test Mode'
                    : planStatus.paystack_configured
                      ? 'Paystack Connected'
                      : 'Paystack Key Missing'}
              </Badge>
            )}
            {isProActive && (
              <Badge className="bg-lime text-forest-950">Business Pro Active</Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Pay with Mobile Money or Card via Paystack (5% escrow fee on project milestones).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Checkout currency"
            value={billingCurrency}
            onChange={(e) => setBillingCurrency(e.target.value as typeof billingCurrency)}
            className="h-10 rounded-full border border-forest-900/15 bg-white px-3.5 text-xs font-semibold text-forest-900 focus:outline-none"
          >
            <option value="GHS">GHS (MoMo / Card)</option>
            <option value="NGN">NGN (Transfer / Card)</option>
            <option value="KES">KES (M-Pesa / Card)</option>
            <option value="ZAR">ZAR (Card / EFT)</option>
            <option value="USD">USD (Card)</option>
          </select>
          <Button onClick={handleFundEscrow} disabled={funding}>
            {funding ? 'Opening Paystack...' : 'Fund Escrow via Paystack'}
          </Button>
        </div>
      </div>

      {payNotice && (
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-medium',
            payNotice.kind === 'ok'
              ? 'border-lime/60 bg-lime/20 text-forest-950'
              : 'border-clay/30 bg-clay/10 text-clay'
          )}
        >
          <span>{payNotice.text}</span>
          {activeCheckoutUrl && (
            <a
              href={activeCheckoutUrl}
              className="inline-flex items-center gap-1 rounded-full bg-forest-900 px-3 py-1.5 text-[11px] font-semibold text-lime hover:bg-forest-800"
            >
              Open Paystack Checkout
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      )}

      {/* Monetization Plans: Featured Boost & Business Pro */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-forest-700/70">
                7-Day Visibility Add-On
              </p>
              <h2 className="font-display text-base font-bold text-forest-950">
                Featured Job / Vacancy Boost · $5
              </h2>
              <p className="mt-1 text-xs text-forest-700/75">
                Pin your open brief or vacancy at the top of discovery lists to attract top talent faster.
              </p>
            </div>
            <Button size="sm" variant="outline" disabled={funding} onClick={() => handlePlanCheckout('job_boost')}>
              {funding ? 'Opening...' : 'Boost for $5'}
            </Button>
          </CardContent>
        </Card>

        <Card className="border-forest-900/15 bg-forest-900 text-white">
          <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-lime">
                Business Pro SaaS
              </p>
              <h2 className="font-display text-base font-bold text-white">
                Unlimited Vacancies &amp; AI Ranking · $29/mo
              </h2>
              <p className="mt-1 text-xs text-white/75">
                Post unlimited company vacancies, rank applicants by Proof of Work, and manage team hiring.
              </p>
            </div>
            <Button size="sm" disabled={funding || isProActive} onClick={() => handlePlanCheckout('business_pro')}>
              {isProActive ? 'Active' : funding ? 'Opening...' : 'Upgrade $29/mo'}
            </Button>
          </CardContent>
        </Card>
      </div>

      {isLoading ? (
        <LoadingState />
      ) : !payments?.length ? (
        <EmptyState
          title="No escrow payments yet"
          description="When you fund a job milestone via Paystack, it will appear here."
        />
      ) : (
        <div className="space-y-3">
          {payments.map((pay) => {
            const fee = Math.round(pay.amount * 0.05 * 100) / 100
            const net = Math.round((pay.amount - fee) * 100) / 100
            return (
              <Card key={pay.id}>
                <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
                  <div>
                    <p className="font-semibold text-slate-900">{pay.projectTitle}</p>
                    <p className="text-xs text-slate-500">
                      Counterparty: {pay.counterparty} · {formatDate(pay.date)}
                      {pay.reference ? ` · Ref: ${pay.reference}` : ''}
                    </p>
                    <p className="mt-1 text-[11px] text-forest-700/75">
                      5% Escrow Fee: {formatCurrency(fee, pay.currency)} · Net to Talent: {formatCurrency(net, pay.currency)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-display text-base font-bold text-slate-900">
                      {formatCurrency(pay.amount, pay.currency)}
                    </span>
                    <StatusBadge status={pay.status} />
                    {pay.escrowStatus === 'initialized' && pay.checkoutUrl && (
                      <Button
                        size="sm"
                        onClick={() => openPaystackCheckout(pay.checkoutUrl!, pay.projectTitle)}
                      >
                        Pay Now
                      </Button>
                    )}
                    {pay.escrowStatus === 'held_in_escrow' && !pay.id.startsWith('pay-') && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          await apiClient.post(`/payments/${pay.id}/release?payout_channel=momo`)
                          await queryClient.invalidateQueries({ queryKey: ['payments'] })
                        }}
                      >
                        Release Payout
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}

interface ClientReviewItem {
  id: string
  contributorName: string
  projectTitle: string
  rating: number
  comment: string
  date: string
}

const INITIAL_REVIEWS: ClientReviewItem[] = [
  {
    id: 'rev-1',
    contributorName: 'Abena Osei',
    projectTitle: 'Social Media Launch Pack',
    rating: 5,
    comment: 'Delivered clean templates on schedule and communicated clearly throughout.',
    date: 'Nov 2026',
  },
]

export function ClientReviewsPage() {
  const [reviews, setReviews] = useState<ClientReviewItem[]>(() => {
    try {
      const saved = localStorage.getItem('proof2pay_client_reviews')
      if (saved) return JSON.parse(saved)
    } catch {
      // ignore storage errors
    }
    return INITIAL_REVIEWS
  })
  const [contributorName, setContributorName] = useState('Kojo Boateng')
  const [projectTitle, setProjectTitle] = useState('Mensah Artisan Pastries, Web & Ordering')
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [submittedNotice, setSubmittedNotice] = useState(false)

  useEffect(() => {
    if (env.useMockData) return
    let cancelled = false
    communicationService
      .listReviews()
      .then((remote) => {
        if (!cancelled && remote.length > 0) setReviews(remote)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!comment.trim()) return
    let next: ClientReviewItem = {
      id: `rev-${Date.now()}`,
      contributorName,
      projectTitle,
      rating,
      comment: comment.trim(),
      date: new Date().toLocaleDateString(undefined, { month: 'short', year: 'numeric' }),
    }
    if (!env.useMockData) {
      try {
        next = await communicationService.createReview({
          contributorName,
          projectTitle,
          rating,
          comment: comment.trim(),
        })
      } catch {
        // fallback locally if offline
      }
    }
    const updated = [next, ...reviews]
    setReviews(updated)
    try {
      localStorage.setItem('proof2pay_client_reviews', JSON.stringify(updated))
    } catch {
      // ignore
    }
    setComment('')
    setSubmittedNotice(true)
    window.setTimeout(() => setSubmittedNotice(false), 3000)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-forest-900">Reviews &amp; Proof Verification</h1>
        <p className="text-sm text-forest-700/70">
          Your feedback directly powers each contributor&apos;s verified Proof of Work record.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Write a Completion Review</CardTitle>
          <CardDescription>
            Rate completed work so future businesses across Africa can hire with confidence.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Contributor</Label>
                <Input
                  value={contributorName}
                  onChange={(e) => setContributorName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Project</Label>
                <Input
                  value={projectTitle}
                  onChange={(e) => setProjectTitle(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Rating</Label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className="cursor-pointer rounded-full p-1 transition hover:scale-110"
                    aria-label={`Rate ${star} stars`}
                  >
                    <Star
                      className={cn(
                        'h-6 w-6 transition',
                        star <= rating
                          ? 'fill-ochre text-ochre'
                          : 'text-forest-900/20'
                      )}
                    />
                  </button>
                ))}
                <span className="ml-2 text-xs font-semibold text-forest-800">{rating}.0 / 5.0</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Review Feedback</Label>
              <Textarea
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="How was the quality, communication, and delivery?"
                required
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" variant="dark">
                Publish Verified Review
              </Button>
              {submittedNotice && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest-700">
                  <CheckCircle2 className="h-4 w-4 text-lime-deep" />
                  Review published to Proof of Work!
                </span>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-forest-900">Published Reviews</h2>
        {reviews.map((rev) => (
          <Card key={rev.id}>
            <CardContent className="space-y-2 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-forest-900">{rev.contributorName}</p>
                  <p className="text-xs text-forest-700/70">{rev.projectTitle}</p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Star
                        key={i}
                        className={cn(
                          'h-4 w-4',
                          i <= rev.rating ? 'fill-ochre text-ochre' : 'text-forest-900/15'
                        )}
                      />
                    ))}
                  </div>
                  <Badge variant="secondary">{rev.date}</Badge>
                </div>
              </div>
              <p className="text-sm leading-relaxed text-forest-800">{rev.comment}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

export function ClientSettingsPage() {
  const { user, updateUser } = useAuth()
  const fileRef = useRef<HTMLInputElement>(null)
  const [fullName, setFullName] = useState(user?.fullName ?? '')
  const [companyName, setCompanyName] = useState(user?.businessName ?? '')
  const [publishAs, setPublishAs] = useState<'personal' | 'company'>(user?.displayAs ?? 'personal')
  const [city, setCity] = useState(user?.city ?? '')
  const [country, setCountry] = useState(user?.country ?? '')
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl ?? '')
  const [saved, setSaved] = useState(false)

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const uploaded = await storageService.uploadFile(file, 'avatars')
      setAvatarUrl(uploaded.url)
    } catch {
      const reader = new FileReader()
      reader.onload = () => {
        if (typeof reader.result === 'string') setAvatarUrl(reader.result)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanAvatar = avatarUrl || ''
    const patch = {
      fullName: fullName.trim() || user?.fullName,
      businessName: companyName.trim() || undefined,
      displayAs: companyName.trim() ? publishAs : ('personal' as const),
      city: city.trim(),
      country: country.trim(),
      avatarUrl: cleanAvatar || undefined,
    }
    updateUser(patch)
    try {
      await communicationService.updateProfile({ ...patch, avatarUrl: cleanAvatar })
    } catch {
      // local state already updated
    }
    setSaved(true)
    window.setTimeout(() => setSaved(false), 3000)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-forest-900">Account Settings</h1>
        <p className="text-sm text-forest-700/70">
          Manage your profile, passport photo, and how your name or company appears on posted jobs.
        </p>
      </div>

      <Card>
        <CardContent className="p-6">
          <form onSubmit={handleSave} className="space-y-6">
            <div className="flex flex-wrap items-center gap-4">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={fullName}
                  className="h-20 w-18 rounded-2xl border border-forest-900/15 object-cover object-top"
                />
              ) : (
                <div className="flex h-20 w-18 items-center justify-center rounded-2xl bg-forest-900/10 font-display text-xl font-bold text-forest-900">
                  {fullName.slice(0, 2).toUpperCase() || 'P2'}
                </div>
              )}
              <div className="space-y-2">
                <p className="text-sm font-semibold text-forest-900">Passport / Profile Photo</p>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handlePhotoUpload}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
                    <Camera className="h-4 w-4" />
                    {avatarUrl ? 'Change Photo' : 'Upload Photo'}
                  </Button>
                  {avatarUrl && (
                    <Button type="button" variant="outline" size="sm" onClick={() => setAvatarUrl('')}>
                      Remove
                    </Button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Full Name</Label>
                <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label>Email</Label>
                <Input value={user?.email ?? ''} disabled />
              </div>
              <div className="space-y-1.5">
                <Label>Company / Business Name (optional)</Label>
                <Input
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g. Mensah Ghana Ltd"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Show on Job Posts</Label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setPublishAs('personal')}
                    className={cn(
                      'flex-1 cursor-pointer rounded-full px-3 py-2 text-xs font-semibold transition',
                      publishAs === 'personal'
                        ? 'bg-forest-900 text-lime shadow-sm'
                        : 'border border-forest-900/15 bg-white/70 text-forest-800'
                    )}
                  >
                    My Name
                  </button>
                  <button
                    type="button"
                    disabled={!companyName.trim()}
                    onClick={() => setPublishAs('company')}
                    className={cn(
                      'flex-1 cursor-pointer rounded-full px-3 py-2 text-xs font-semibold transition disabled:opacity-40',
                      publishAs === 'company' && companyName.trim()
                        ? 'bg-forest-900 text-lime shadow-sm'
                        : 'border border-forest-900/15 bg-white/70 text-forest-800'
                    )}
                  >
                    Company Name
                  </button>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>City</Label>
                <Input value={city} onChange={(e) => setCity(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Country</Label>
                <Input value={country} onChange={(e) => setCountry(e.target.value)} />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" variant="dark">
                Save Settings
              </Button>
              {saved && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest-700">
                  <CheckCircle2 className="h-4 w-4 text-lime-deep" />
                  Settings saved!
                </span>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      <KycVerificationCard />
    </div>
  )
}

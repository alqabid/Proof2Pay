import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Camera, CheckCircle2, Eye, FileText, Globe, Image as ImageIcon, ImagePlus, Loader2, Plus, RotateCcw, Trash2, Upload, Wand2 } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { KycVerificationCard } from '@/components/common/KycVerificationCard'
import { MessagesInbox } from '@/components/messages/MessagesInbox'
import { EmptyState, LoadingState, StatusBadge } from '@/components/common/StateFeedback'
import { GitHubIcon, SOCIAL_PLATFORMS } from '@/components/common/SocialIcons'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Textarea } from '@/components/ui/input'
import { Label } from '@/components/ui/primitives'
import { useAuth } from '@/contexts/AuthContext'
import { useApplications, useContributor, usePayments } from '@/hooks/useQueries'
import { matchWorkFields } from '@/data/workFields'
import { cn, formatCurrency, formatDate } from '@/lib/utils'
import { communicationService } from '@/services/communicationService'
import { contributorService } from '@/services/contributorService'
import { storageService } from '@/services/storageService'
import type { ContributorProfile, PortfolioItem } from '@/types'

const SETTINGS_COVER_PRESETS = [
  { id: 'preset:forest', label: 'Classic Forest', className: 'bg-gradient-to-br from-[#0c1c14] via-[#132a1e] to-[#1a3a29]' },
  { id: 'preset:slate', label: 'Deep Slate', className: 'bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#162032]' },
  { id: 'preset:charcoal', label: 'Warm Charcoal', className: 'bg-gradient-to-br from-[#181715] via-[#26231f] to-[#1f2922]' },
  { id: 'preset:olive', label: 'Olive Dusk', className: 'bg-gradient-to-br from-[#142016] via-[#233322] to-[#2e3b24]' },
] as const

export function ContributorApplicationsPage() {
  const { data: applications, isLoading } = useApplications()

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">My Applications</h1>
          <p className="text-sm text-slate-500">Track proposals you have submitted to SMEs</p>
        </div>
        <Button asChild className="w-fit">
          <Link to="/opportunities">Find More Projects</Link>
        </Button>
      </div>

      {isLoading ? (
        <LoadingState />
      ) : !applications?.length ? (
        <EmptyState
          title="No applications yet"
          description="Browse open business projects and submit your first proposal."
        />
      ) : (
        <div className="space-y-3">
          {applications.map((app) => (
            <Card key={app.id}>
              <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <p className="font-semibold text-slate-900">{app.projectTitle}</p>
                  <p className="text-xs text-slate-500">
                    {app.clientBusiness} • Applied {formatDate(app.appliedAt)} • Proposed{' '}
                    {formatCurrency(app.proposedBudget, app.currency)}
                  </p>
                  <p className="text-sm text-slate-600">{app.coverNote}</p>
                </div>
                <StatusBadge status={app.status} />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

export function ContributorEarningsPage() {
  const { data: payments, isLoading } = usePayments()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">Earnings</h1>
        <p className="text-sm text-slate-500">
          Milestone payouts and active escrow (95% net payout to Mobile Money or bank; 5% Proof2Pay escrow protection fee)
        </p>
      </div>
      {isLoading ? (
        <LoadingState />
      ) : (
        <div className="space-y-3">
          {payments?.map((p) => {
            const fee = Math.round(p.amount * 0.05 * 100) / 100
            const net = Math.round((p.amount - fee) * 100) / 100
            return (
              <Card key={p.id}>
                <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
                  <div>
                    <p className="font-semibold text-slate-900">{p.projectTitle}</p>
                    <p className="text-xs text-slate-500">{formatDate(p.date)}</p>
                    <p className="mt-1 text-[11px] text-forest-700/75">
                      Gross: {formatCurrency(p.amount, p.currency)} · 5% Fee: {formatCurrency(fee, p.currency)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <span className="block font-display text-base font-bold text-slate-900">
                        {formatCurrency(net, p.currency)}
                      </span>
                      <span className="text-[10px] text-forest-700/70">Net payout</span>
                    </div>
                    <StatusBadge status={p.status} />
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

export function ContributorMessagesPage() {
  return <MessagesInbox />
}

export function ContributorSettingsPage() {
  const { user, updateUser } = useAuth()
  const queryClient = useQueryClient()
  const location = useLocation()
  const cvWarning = (location.state as { cvWarning?: string } | null)?.cvWarning ?? null
  const { data: savedProfile } = useContributor(user?.id || '')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const avatarInputRef = useRef<HTMLInputElement>(null)
  const coverInputRef = useRef<HTMLInputElement>(null)
  const hydratedRef = useRef(false)

  const [avatarUrl, setAvatarUrl] = useState<string>(user?.avatarUrl ?? '')
  const [coverImageUrl, setCoverImageUrl] = useState<string>('')
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [uploadingCover, setUploadingCover] = useState(false)
  const [resumeFilename, setResumeFilename] = useState<string>('')
  const [resumeText, setResumeText] = useState<string>('')
  const [headline, setHeadline] = useState<string>('')
  const [bio, setBio] = useState<string>('')
  const [backgroundType, setBackgroundType] =
    useState<ContributorProfile['backgroundType']>('self_taught')
  const [skills, setSkills] = useState<string[]>([])
  const [skillDraft, setSkillDraft] = useState('')
  const [qualifications, setQualifications] = useState<string[]>([])
  const [qualDraft, setQualDraft] = useState('')
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([])
  const [projectTitle, setProjectTitle] = useState('')
  const [projectDesc, setProjectDesc] = useState('')
  const [projectField, setProjectField] = useState('')
  const [offeredFields, setOfferedFields] = useState<string[]>([])
  const [showFieldMatches, setShowFieldMatches] = useState(false)
  const [projectGithub, setProjectGithub] = useState('')
  const [projectLink, setProjectLink] = useState('')
  const [linkPreview, setLinkPreview] = useState<{
    url: string
    domain: string
    title: string
    description: string
    imageUrl?: string
  } | null>(null)
  const [previewingLink, setPreviewingLink] = useState(false)
  const [projectImage, setProjectImage] = useState<string | undefined>(undefined)
  const [structuringWork, setStructuringWork] = useState(false)
  const [socialLinks, setSocialLinks] = useState<Record<string, string>>({
    github: '',
    linkedin: '',
    instagram: '',
    x: '',
  })
  const workImageInputRef = useRef<HTMLInputElement>(null)
  const fieldMatches = matchWorkFields(projectField)

  const [parsing, setParsing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(cvWarning)

  useEffect(() => {
    if (!savedProfile || hydratedRef.current) return
    hydratedRef.current = true
    if (savedProfile.headline) setHeadline(savedProfile.headline)
    if (savedProfile.bio) setBio(savedProfile.bio)
    if (savedProfile.backgroundType) setBackgroundType(savedProfile.backgroundType)
    if (savedProfile.skills?.length) setSkills(savedProfile.skills)
    if (savedProfile.qualifications?.length) setQualifications(savedProfile.qualifications)
    if (savedProfile.portfolio?.length) setPortfolio(savedProfile.portfolio)
    if (savedProfile.primaryField) setProjectField(savedProfile.primaryField)
    if (savedProfile.offeredFields?.length) setOfferedFields(savedProfile.offeredFields)
    if (savedProfile.socialLinks) setSocialLinks((prev) => ({ ...prev, ...savedProfile.socialLinks }))
    if (savedProfile.resumeFilename) setResumeFilename(savedProfile.resumeFilename)
    if (savedProfile.resumeText) setResumeText(savedProfile.resumeText)
    if (savedProfile.coverImageUrl) setCoverImageUrl(savedProfile.coverImageUrl)
    if (savedProfile.avatarUrl) setAvatarUrl(savedProfile.avatarUrl)
  }, [savedProfile])

  const readImageAsDataUrl = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => (typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read file')))
      reader.onerror = () => reject(new Error('Could not read file'))
      reader.readAsDataURL(file)
    })

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploadingAvatar(true)
    setErrorMessage(null)
    try {
      let url: string
      try {
        const uploaded = await storageService.uploadFile(file, 'avatars')
        url = uploaded.url
      } catch {
        url = await readImageAsDataUrl(file)
      }
      await communicationService.updateProfile({ avatarUrl: url })
      setAvatarUrl(url)
      updateUser({ avatarUrl: url })
      queryClient.invalidateQueries({ queryKey: ['contributor'] })
      queryClient.invalidateQueries({ queryKey: ['contributors'] })
      setStatusMessage('Profile photo updated.')
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not upload profile photo.')
    } finally {
      setUploadingAvatar(false)
    }
  }

  const handleRemoveAvatar = async () => {
    setUploadingAvatar(true)
    setErrorMessage(null)
    try {
      await communicationService.updateProfile({ avatarUrl: '' })
      setAvatarUrl('')
      updateUser({ avatarUrl: undefined })
      queryClient.invalidateQueries({ queryKey: ['contributor'] })
      queryClient.invalidateQueries({ queryKey: ['contributors'] })
      setStatusMessage('Profile photo removed.')
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not remove profile photo.')
    } finally {
      setUploadingAvatar(false)
    }
  }

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploadingCover(true)
    setErrorMessage(null)
    try {
      let url: string
      try {
        const uploaded = await storageService.uploadFile(file, 'covers')
        url = uploaded.url
      } catch {
        url = await readImageAsDataUrl(file)
      }
      await contributorService.updateCoverImage(url)
      setCoverImageUrl(url)
      queryClient.invalidateQueries({ queryKey: ['contributor'] })
      queryClient.invalidateQueries({ queryKey: ['contributors'] })
      setStatusMessage('Cover photo updated.')
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not upload cover photo.')
    } finally {
      setUploadingCover(false)
    }
  }

  const handleSetCoverValue = async (value: string) => {
    setUploadingCover(true)
    setErrorMessage(null)
    try {
      await contributorService.updateCoverImage(value)
      setCoverImageUrl(value)
      queryClient.invalidateQueries({ queryKey: ['contributor'] })
      queryClient.invalidateQueries({ queryKey: ['contributors'] })
      setStatusMessage(value ? 'Cover theme updated.' : 'Cover reset to default.')
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not update cover.')
    } finally {
      setUploadingCover(false)
    }
  }

  const applyParsedResult = (res: Awaited<ReturnType<typeof contributorService.parseResumeFile>>) => {
    setHeadline(res.headline)
    setBio(res.bio)
    setBackgroundType(res.backgroundType)
    if (res.skills.length) {
      setSkills((prev) => Array.from(new Set([...prev, ...res.skills])))
    }
    if (res.qualifications.length) setQualifications(res.qualifications)
    if (res.portfolioItems.length) setPortfolio(res.portfolioItems)
    setResumeFilename(res.filename)
    setResumeText(res.extractedText)
    setStatusMessage(
      `AI extracted your profile from "${res.filename}". Review the fields below and save.`
    )
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setErrorMessage(null)
    setStatusMessage(null)
    setParsing(true)
    try {
      const res = await contributorService.parseResumeFile(file)
      applyParsedResult(res)
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not parse resume file.')
    } finally {
      setParsing(false)
      e.target.value = ''
    }
  }

  const handleParseTypedText = async () => {
    if (resumeText.trim().length < 20) {
      setErrorMessage('Please type or paste at least a couple of sentences about your skills, school, or projects.')
      return
    }
    setErrorMessage(null)
    setStatusMessage(null)
    setParsing(true)
    try {
      const res = await contributorService.parseResumeText(resumeText, resumeFilename || 'my-resume.txt')
      applyParsedResult(res)
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not extract profile from text.')
    } finally {
      setParsing(false)
    }
  }

  const handleSaveProfile = async () => {
    setSaving(true)
    setErrorMessage(null)
    try {
      await contributorService.updateProfile({
        headline,
        bio,
        primaryField: projectField,
        offeredFields,
        coverImageUrl: coverImageUrl || undefined,
        backgroundType,
        availability: 'available',
        skills,
        qualifications,
        socialLinks,
        portfolio,
        resumeFilename: resumeFilename || undefined,
        resumeText: resumeText || undefined,
      })
      queryClient.invalidateQueries({ queryKey: ['contributor'] })
      queryClient.invalidateQueries({ queryKey: ['contributors'] })
      setStatusMessage('Profile & resume saved! Clients can now review your full profile before assigning work.')
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save profile.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-forest-900">
            Profile &amp; Resume Builder
          </h1>
          <p className="text-sm text-forest-700/75">
            Upload your CV or type what you&apos;ve learned and built, clients review this before assigning work.
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link to={user ? `/contributors/${user.id}` : '/talent'}>Preview Public Profile</Link>
        </Button>
      </div>

      {statusMessage && (
        <div className="flex items-center gap-2 rounded-2xl border border-lime/60 bg-lime/20 px-4 py-3 text-sm font-medium text-forest-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-forest-800" />
          <span>{statusMessage}</span>
        </div>
      )}
      {errorMessage && (
        <div className="rounded-2xl border border-clay/30 bg-clay/10 px-4 py-3 text-sm font-medium text-clay">
          {errorMessage}
        </div>
      )}

      {/* 0. Profile Photo & Cover Photo */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ImageIcon className="h-5 w-5 text-forest-700" />
            Profile Photo &amp; Cover Photo
          </CardTitle>
          <CardDescription>
            Upload your own profile photo. Proof2Pay does not use your Google account picture.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex flex-wrap items-center gap-4">
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleAvatarUpload}
            />
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={user?.fullName || 'Profile'}
                className="h-24 w-20 shrink-0 rounded-2xl border border-forest-900/15 object-cover object-top"
              />
            ) : (
              <div className="flex h-24 w-20 shrink-0 items-center justify-center rounded-2xl border border-forest-900/15 bg-lime font-display text-2xl font-bold text-forest-950">
                {(user?.fullName || 'P2')
                  .split(' ')
                  .slice(0, 2)
                  .map((n) => n[0])
                  .join('')
                  .toUpperCase()}
              </div>
            )}
            <div className="space-y-2">
              <p className="text-sm font-semibold text-forest-900">Your Profile Photo</p>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={uploadingAvatar}
                  onClick={() => avatarInputRef.current?.click()}
                >
                  {uploadingAvatar ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
                  {avatarUrl ? 'Change Photo' : 'Upload Photo'}
                </Button>
                {avatarUrl && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={uploadingAvatar}
                    onClick={handleRemoveAvatar}
                  >
                    Remove
                  </Button>
                )}
              </div>
              <p className="text-xs text-forest-700/70">JPG, PNG, or WEBP. Shown on your profile, directory card, and applications.</p>
            </div>
          </div>

          <div className="space-y-3 border-t border-forest-900/10 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-forest-900">Profile Cover Photo</p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleCoverUpload}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={uploadingCover}
                  onClick={() => coverInputRef.current?.click()}
                >
                  {uploadingCover ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  Upload Cover Photo
                </Button>
                {coverImageUrl && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={uploadingCover}
                    onClick={() => handleSetCoverValue('')}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset
                  </Button>
                )}
              </div>
            </div>

            <div className="relative h-32 overflow-hidden rounded-2xl border border-forest-900/15">
              {coverImageUrl && !coverImageUrl.startsWith('preset:') ? (
                <img
                  src={coverImageUrl}
                  alt="Cover preview"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div
                  className={cn(
                    'h-full w-full',
                    (SETTINGS_COVER_PRESETS.find((p) => p.id === coverImageUrl) ?? SETTINGS_COVER_PRESETS[0]).className
                  )}
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-r from-forest-950/65 via-transparent to-transparent" />
              <span className="absolute bottom-3 left-4 text-xs font-medium text-white/85">
                {coverImageUrl && !coverImageUrl.startsWith('preset:')
                  ? 'Custom cover photo active'
                  : (SETTINGS_COVER_PRESETS.find((p) => p.id === coverImageUrl) ?? SETTINGS_COVER_PRESETS[0]).label}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {SETTINGS_COVER_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  disabled={uploadingCover}
                  onClick={() => handleSetCoverValue(preset.id)}
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition',
                    coverImageUrl === preset.id
                      ? 'border-forest-900 bg-forest-900 text-lime'
                      : 'border-forest-900/15 bg-white text-forest-900 hover:bg-sand'
                  )}
                >
                  <span className={cn('h-3.5 w-3.5 rounded-full border border-white/30', preset.className)} />
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 1. Resume Upload & AI Auto-Fill */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-forest-700" />
            Upload Resume or Type Your Background
          </CardTitle>
          <CardDescription>
            No formal job history required. Include school courses, self-taught skills, or personal projects, our AI fills out your profile automatically.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.txt,.md"
            className="hidden"
            onChange={handleFileUpload}
          />
          <div
            onClick={() => fileInputRef.current?.click()}
            className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-forest-900/20 bg-sand/60 px-6 py-8 text-center transition hover:border-forest-900/40 hover:bg-white/70"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-forest-900 text-lime">
              {parsing ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
            </div>
            <p className="mt-3 font-display text-sm font-semibold text-forest-900">
              {parsing ? 'Reading your resume and filling profile...' : 'Click to upload your Resume / CV'}
            </p>
            <p className="mt-1 text-xs text-forest-700/70">
              Supports PDF, DOCX, TXT, or Markdown {resumeFilename && `· Current: ${resumeFilename}`}
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="resume-text">Or type / paste your resume or personal story</Label>
            <Textarea
              id="resume-text"
              rows={5}
              placeholder="Example: I am a self-taught graphic designer in Kumasi. I completed Google Digital Marketing on Coursera and built a brand identity + packaging mockup for a local soap business (unpublished personal project). Skills: Figma, Canva, Adobe Illustrator, Social Media..."
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
            />
            <div className="flex justify-end">
              <Button type="button" variant="dark" size="sm" onClick={handleParseTypedText} disabled={parsing}>
                {parsing ? 'Extracting...' : 'Auto-fill Profile from Text'}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 2. Basic & Editable Profile Fields */}
      <Card>
        <CardHeader>
          <CardTitle>Your Profile Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Full Name</Label>
              <Input defaultValue={user?.fullName} />
            </div>
            <div className="space-y-1.5">
              <Label>Location</Label>
              <Input defaultValue={`${user?.city ?? 'Accra'}, ${user?.country ?? 'Ghana'}`} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="headline">Headline</Label>
            <Input
              id="headline"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="bio">About You</Label>
            <Textarea
              id="bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label>Your Background</Label>
            <div className="grid gap-2 sm:grid-cols-3">
              {[
                { id: 'self_taught', label: 'Self-Taught Builder' },
                { id: 'recent_graduate', label: 'Student / Fresh Graduate' },
                { id: 'freelancer', label: 'Independent Pro' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setBackgroundType(opt.id as ContributorProfile['backgroundType'])}
                  className={cn(
                    'cursor-pointer rounded-2xl border px-4 py-2.5 text-left text-xs font-semibold transition',
                    backgroundType === opt.id
                      ? 'border-forest-900 bg-forest-900 text-lime'
                      : 'border-forest-900/15 bg-white/60 text-forest-900 hover:bg-white'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Skills */}
          <div className="space-y-2">
            <Label>Skills</Label>
            <div className="flex flex-wrap gap-1.5">
              {skills.map((sk) => (
                <Badge key={sk} variant="default" className="gap-1.5 pr-2">
                  {sk}
                  <button
                    type="button"
                    aria-label={`Remove ${sk}`}
                    onClick={() => setSkills((prev) => prev.filter((s) => s !== sk))}
                    className="cursor-pointer rounded-full hover:text-clay"
                  >
                    ×
                  </button>
                </Badge>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                placeholder="Add a skill (e.g. Figma, Python, Copywriting)"
                value={skillDraft}
                onChange={(e) => setSkillDraft(e.target.value)}
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  const clean = skillDraft.trim()
                  if (clean && !skills.includes(clean)) setSkills((prev) => [...prev, clean])
                  setSkillDraft('')
                }}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Education & Courses */}
          <div className="space-y-2">
            <Label>School, Courses &amp; Self-Directed Learning</Label>
            <ul className="space-y-1.5">
              {qualifications.map((q) => (
                <li
                  key={q}
                  className="flex items-center justify-between rounded-xl border border-forest-900/10 bg-sand/60 px-3.5 py-2 text-xs font-medium text-forest-900"
                >
                  <span>{q}</span>
                  <button
                    type="button"
                    onClick={() => setQualifications((prev) => prev.filter((x) => x !== q))}
                    className="cursor-pointer text-forest-700/60 hover:text-clay"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex gap-2">
              <Input
                placeholder="Add school, degree, bootcamp, or online course..."
                value={qualDraft}
                onChange={(e) => setQualDraft(e.target.value)}
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  const clean = qualDraft.trim()
                  if (clean) setQualifications((prev) => [...prev, clean])
                  setQualDraft('')
                }}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 3. Post Your Work: Pictures, GitHub Repo & AI Structuring */}
      <Card>
        <CardHeader>
          <CardTitle>Post Your Work (Showcase &amp; Proof)</CardTitle>
          <CardDescription>
            Upload pictures of websites, apps, or graphic designs you&apos;ve built, attach your GitHub repo if you&apos;re a developer, and let AI structure it cleanly for clients.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {portfolio.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-forest-900/10 bg-white/80"
              >
                {item.imageUrl && (
                  <div className="relative h-32 w-full overflow-hidden">
                    <img src={item.imageUrl} alt={item.title} className="h-full w-full object-cover" />
                    <div
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.92) 92%, #ffffff 100%)',
                      }}
                    />
                  </div>
                )}
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-display text-sm font-semibold text-forest-900">{item.title}</p>
                    <button
                      type="button"
                      onClick={() => setPortfolio((prev) => prev.filter((p) => p.id !== item.id))}
                      className="cursor-pointer text-forest-700/60 hover:text-clay"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-forest-800/80">{item.description}</p>
                  {item.githubUrl && (
                    <a
                      href={item.githubUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex items-center gap-1 rounded-full bg-forest-900 px-2.5 py-1 text-[10.5px] font-semibold text-lime"
                    >
                      <GitHubIcon className="h-3 w-3" />
                      GitHub Repo
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="grid gap-3 rounded-2xl border border-forest-900/10 bg-sand/50 p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="relative space-y-1.5">
                <Label htmlFor="work-field">Works &amp; professions you offer (add as many as you want)</Label>
                <Input
                  id="work-field"
                  placeholder="Type e.g. Graphic, Web, Modeling, Fashion..."
                  value={projectField}
                  onFocus={() => setShowFieldMatches(true)}
                  onChange={(e) => {
                    setProjectField(e.target.value)
                    setShowFieldMatches(true)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && projectField.trim()) {
                      e.preventDefault()
                      if (!offeredFields.includes(projectField.trim())) {
                        setOfferedFields((prev) => [...prev, projectField.trim()])
                      }
                      setShowFieldMatches(false)
                    }
                  }}
                />
                {showFieldMatches && fieldMatches.length > 0 && (
                  <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-48 space-y-1 overflow-y-auto rounded-xl border border-forest-900/10 bg-white p-1.5 shadow-xl">
                    {fieldMatches.map((opt) => (
                      <button
                        key={opt.field}
                        type="button"
                        onClick={() => {
                          setProjectField(opt.field)
                          if (!offeredFields.includes(opt.field)) {
                            setOfferedFields((prev) => [...prev, opt.field])
                          }
                          setShowFieldMatches(false)
                          opt.suggestedSkills.slice(0, 3).forEach((s) => {
                            if (!skills.includes(s)) setSkills((prev) => [...prev, s])
                          })
                        }}
                        className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-forest-900 hover:bg-sand"
                      >
                        <span>{opt.field}</span>
                        <span className="text-[10px] text-forest-700/60">{opt.category}</span>
                      </button>
                    ))}
                  </div>
                )}
                {offeredFields.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {offeredFields.map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setOfferedFields((prev) => prev.filter((x) => x !== f))}
                        className="cursor-pointer rounded-full bg-forest-900 px-2.5 py-1 text-[10.5px] font-semibold text-lime"
                      >
                        {f} ×
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="space-y-1">
                <Label htmlFor="work-title">Project Title</Label>
                <Input
                  id="work-title"
                  placeholder="e.g. Kumasi Pastry Shop Landing Page"
                  value={projectTitle}
                  onChange={(e) => setProjectTitle(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="work-desc">Describe what you built or designed</Label>
              <Textarea
                id="work-desc"
                rows={3}
                placeholder="Write rough notes (e.g. built an ordering website in React and FastAPI with mobile money checkout, or designed a logo and packaging in Illustrator)..."
                value={projectDesc}
                onChange={(e) => setProjectDesc(e.target.value)}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="work-github">GitHub Repository URL (for developers)</Label>
                <Input
                  id="work-github"
                  type="url"
                  placeholder="https://github.com/username/project"
                  value={projectGithub}
                  onChange={(e) => setProjectGithub(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="work-live">Work Link (tap Preview to embed on profile)</Label>
                <div className="flex gap-2">
                  <Input
                    id="work-live"
                    type="url"
                    placeholder="https://mywork.com"
                    value={projectLink}
                    onChange={(e) => setProjectLink(e.target.value)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={previewingLink || !projectLink.trim()}
                    onClick={async () => {
                      setPreviewingLink(true)
                      try {
                        const prev = await contributorService.previewWorkLink(projectLink)
                        setLinkPreview(prev)
                      } finally {
                        setPreviewingLink(false)
                      }
                    }}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    {previewingLink ? 'Loading...' : 'Preview'}
                  </Button>
                </div>
              </div>
            </div>

            {linkPreview && (
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-forest-900/10 bg-white p-3">
                <div className="min-w-0">
                  <p className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-forest-700/60">
                    <Globe className="h-3 w-3" />
                    {linkPreview.domain}
                  </p>
                  <p className="truncate text-xs font-semibold text-forest-900">{linkPreview.title}</p>
                  <p className="truncate text-[11px] text-forest-700/70">{linkPreview.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setLinkPreview(null)}
                  className="cursor-pointer text-xs text-forest-700/60 hover:text-clay"
                >
                  Remove
                </button>
              </div>
            )}

            {/* Work Picture Upload */}
            <input
              ref={workImageInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (!file) return
                const reader = new FileReader()
                reader.onload = () => {
                  if (typeof reader.result === 'string') setProjectImage(reader.result)
                }
                reader.readAsDataURL(file)
              }}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => workImageInputRef.current?.click()}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                {projectImage ? 'Change Work Picture' : 'Upload Work Picture'}
              </Button>

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="dark"
                  size="sm"
                  disabled={structuringWork || projectDesc.trim().length < 10}
                  onClick={async () => {
                    setStructuringWork(true)
                    try {
                      const structured = await contributorService.structureWorkItem({
                        workField: projectField || 'Software Engineer',
                        rawNotes: projectDesc,
                        githubUrl: projectGithub,
                        liveUrl: projectLink,
                      })
                      setProjectTitle(structured.title)
                      setProjectDesc(structured.description)
                      setStatusMessage('AI structured your work showcase! Click "Add Work to Profile" below.')
                    } finally {
                      setStructuringWork(false)
                    }
                  }}
                >
                  {structuringWork ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5 text-lime" />}
                  Structure with AI
                </Button>

                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    if (!projectTitle.trim() || !projectDesc.trim()) return
                    setPortfolio((prev) => [
                      ...prev,
                      {
                        id: `port-${Date.now()}`,
                        title: projectTitle.trim(),
                        description: projectDesc.trim(),
                        skillsUsed: skills.slice(0, 4),
                        category: projectField || 'Personal Build',
                        githubUrl: projectGithub.trim() || undefined,
                        link: projectLink.trim() || undefined,
                        imageUrl: projectImage,
                        previewTitle: linkPreview?.title,
                        previewDescription: linkPreview?.description,
                        previewImage: linkPreview?.imageUrl,
                        previewDomain: linkPreview?.domain,
                        aiStructured: true,
                      },
                    ])
                    setProjectTitle('')
                    setProjectDesc('')
                    setProjectGithub('')
                    setProjectLink('')
                    setLinkPreview(null)
                    setProjectImage(undefined)
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Work to Profile
                </Button>
              </div>
            </div>

            {projectImage && (
              <div className="relative h-28 w-48 overflow-hidden rounded-xl border border-forest-900/10">
                <img src={projectImage} alt="Preview" className="h-full w-full object-cover" />
              </div>
            )}
          </div>

          <div className="flex justify-end pt-2">
            <Button type="button" size="lg" onClick={handleSaveProfile} disabled={saving}>
              {saving ? 'Saving...' : 'Save Profile & Resume'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 4. Social Media Handles with Real Brand Icons */}
      <Card>
        <CardHeader>
          <CardTitle>Social Media &amp; Developer Handles</CardTitle>
          <CardDescription>
            Add your real handles so clients can check your GitHub, LinkedIn, Behance, Instagram, or reach you on WhatsApp.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {SOCIAL_PLATFORMS.map(({ key, label, placeholder, Icon }) => (
              <div key={key} className="space-y-1.5">
                <Label htmlFor={`social-${key}`} className="inline-flex items-center gap-1.5">
                  <Icon className="h-3.5 w-3.5 text-forest-900" />
                  {label}
                </Label>
                <Input
                  id={`social-${key}`}
                  placeholder={placeholder}
                  value={socialLinks[key] || ''}
                  onChange={(e) =>
                    setSocialLinks((prev) => ({ ...prev, [key]: e.target.value }))
                  }
                />
              </div>
            ))}
          </div>
          <div className="flex justify-end">
            <Button type="button" size="lg" onClick={handleSaveProfile} disabled={saving}>
              {saving ? 'Saving...' : 'Save Handles & Profile'}
            </Button>
          </div>
        </CardContent>
      </Card>

      <KycVerificationCard />
    </div>
  )
}

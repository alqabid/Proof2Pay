import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Award, Camera, CheckCircle2, ChevronDown, ChevronUp, ExternalLink, FileText, Globe, GraduationCap, Image as ImageIcon, Loader2, Lock, MapPin, RotateCcw, Star, Upload } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { Eyebrow } from '@/components/common/SectionHeading'
import { GitHubIcon, SOCIAL_PLATFORMS } from '@/components/common/SocialIcons'
import { ErrorState, LoadingState } from '@/components/common/StateFeedback'
import { Reveal } from '@/components/motion/Reveal'
import { ProofOfWorkCard } from '@/components/profiles/ProofOfWorkCard'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useContributor } from '@/hooks/useQueries'
import { buildLoginRedirectState } from '@/lib/authRedirect'
import { formatDate } from '@/lib/utils'
import { communicationService } from '@/services/communicationService'
import { contributorService } from '@/services/contributorService'
import { storageService } from '@/services/storageService'

const COVER_PRESETS = [
  { id: 'preset:forest', label: 'Classic Forest', className: 'bg-gradient-to-br from-[#0c1c14] via-[#132a1e] to-[#1a3a29]' },
  { id: 'preset:slate', label: 'Deep Slate', className: 'bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#162032]' },
  { id: 'preset:charcoal', label: 'Warm Charcoal', className: 'bg-gradient-to-br from-[#181715] via-[#26231f] to-[#1f2922]' },
  { id: 'preset:olive', label: 'Olive Dusk', className: 'bg-gradient-to-br from-[#142016] via-[#233322] to-[#2e3b24]' },
] as const

export function ContributorProfilePage() {
  const { id = 'con-kojo' } = useParams()
  const routerLocation = useLocation()
  const { isAuthenticated, user, updateUser } = useAuth()
  const queryClient = useQueryClient()
  const { data: contributor, isLoading, isError } = useContributor(id)
  const [resumeExpanded, setResumeExpanded] = useState(false)
  const [coverMenuOpen, setCoverMenuOpen] = useState(false)
  const [localCover, setLocalCover] = useState<string | null | undefined>(undefined)
  const [localAvatar, setLocalAvatar] = useState<string | null | undefined>(undefined)
  const [uploadingCover, setUploadingCover] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [mediaNotice, setMediaNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)
  const avatarInputRef = useRef<HTMLInputElement>(null)
  const coverInputRef = useRef<HTMLInputElement>(null)
  const isOwnProfile = Boolean(user && (user.id === id || user.id === contributor?.id || user.id === contributor?.userId))

  if (isLoading) {
    return (
      <div className="pb-20">
        <div className="mx-auto max-w-[1380px] px-3 pt-3 sm:px-5 sm:pt-4">
          <div className="h-28 rounded-[32px] bg-forest-900" />
        </div>
        <div className="mx-auto max-w-[1300px] px-4 pt-10 sm:px-6">
          <LoadingState label="Loading contributor profile..." />
        </div>
      </div>
    )
  }
  if (isError || !contributor) {
    return (
      <div className="pb-20">
        <div className="mx-auto max-w-[1380px] px-3 pt-3 sm:px-5 sm:pt-4">
          <div className="h-28 rounded-[32px] bg-forest-900" />
        </div>
        <div className="mx-auto max-w-[1300px] px-4 pt-10 sm:px-6">
          <ErrorState message="Contributor profile not found." />
        </div>
      </div>
    )
  }

  const activeCover = localCover !== undefined ? (localCover || undefined) : contributor.coverImageUrl
  const activeAvatar = localAvatar !== undefined ? (localAvatar || undefined) : contributor.avatarUrl
  const isPresetCover = Boolean(activeCover && activeCover.startsWith('preset:'))
  const matchedPreset = COVER_PRESETS.find((p) => p.id === activeCover) ?? COVER_PRESETS[0]
  const hasCustomCoverImage = Boolean(activeCover && !isPresetCover)

  const readFileAsDataUrl = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => (typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read file')))
      reader.onerror = () => reject(new Error('Could not read file'))
      reader.readAsDataURL(file)
    })

  const showNotice = (kind: 'ok' | 'err', text: string) => {
    setMediaNotice({ kind, text })
    window.setTimeout(() => setMediaNotice((curr) => (curr?.text === text ? null : curr)), 3500)
  }

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploadingAvatar(true)
    try {
      let url: string
      try {
        const uploaded = await storageService.uploadFile(file, 'avatars')
        url = uploaded.url
      } catch {
        url = await readFileAsDataUrl(file)
      }
      await communicationService.updateProfile({ avatarUrl: url })
      updateUser({ avatarUrl: url })
      setLocalAvatar(url)
      queryClient.invalidateQueries({ queryKey: ['contributor'] })
      queryClient.invalidateQueries({ queryKey: ['contributors'] })
      showNotice('ok', 'Profile photo updated.')
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Could not update profile photo.')
    } finally {
      setUploadingAvatar(false)
    }
  }

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setCoverMenuOpen(false)
    setUploadingCover(true)
    try {
      let url: string
      try {
        const uploaded = await storageService.uploadFile(file, 'covers')
        url = uploaded.url
      } catch {
        url = await readFileAsDataUrl(file)
      }
      await contributorService.updateCoverImage(url)
      setLocalCover(url)
      queryClient.invalidateQueries({ queryKey: ['contributor'] })
      queryClient.invalidateQueries({ queryKey: ['contributors'] })
      showNotice('ok', 'Cover photo updated.')
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Could not update cover photo.')
    } finally {
      setUploadingCover(false)
    }
  }

  const handleSelectCoverValue = async (value: string) => {
    setCoverMenuOpen(false)
    setUploadingCover(true)
    try {
      await contributorService.updateCoverImage(value)
      setLocalCover(value || null)
      queryClient.invalidateQueries({ queryKey: ['contributor'] })
      queryClient.invalidateQueries({ queryKey: ['contributors'] })
      showNotice('ok', value ? 'Cover theme updated.' : 'Cover reset to default.')
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Could not update cover.')
    } finally {
      setUploadingCover(false)
    }
  }

  return (
    <div className="pb-20">
      {/* User-chosen Profile Cover Hero bound seamlessly into #f8f7f3 */}
      <section className="relative overflow-hidden bg-[#f8f7f3]">
        <div className="relative mx-auto max-w-[1440px] text-white">
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            {hasCustomCoverImage ? (
              <>
                <img
                  src={activeCover}
                  alt={`${contributor.fullName} cover`}
                  className="h-full w-full object-cover opacity-55"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-forest-950/90 via-forest-950/70 to-forest-950/35" />
                <div className="absolute inset-0 bg-gradient-to-b from-forest-950/45 via-transparent to-forest-950/70" />
              </>
            ) : (
              <div className={`h-full w-full ${matchedPreset.className}`} />
            )}
            <div
              className="absolute inset-x-0 bottom-0 h-16"
              style={{
                background:
                  'linear-gradient(180deg, rgba(248,247,243,0) 0%, rgba(248,247,243,0.55) 55%, #f8f7f3 100%)',
              }}
            />
          </div>

          <div className="h-20 shrink-0 sm:h-28" />

          <div className="relative z-10 mx-auto max-w-[1260px] px-4 pb-10 pt-3 sm:px-10 sm:pb-14 sm:pt-4">
            {isOwnProfile && (
              <div className="mb-4 flex flex-wrap items-center justify-end gap-2">
                {mediaNotice && (
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      mediaNotice.kind === 'ok'
                        ? 'bg-lime/20 text-lime'
                        : 'bg-clay/25 text-white'
                    }`}
                  >
                    {mediaNotice.text}
                  </span>
                )}
                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleCoverUpload}
                />
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setCoverMenuOpen((prev) => !prev)}
                    disabled={uploadingCover}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/20 bg-forest-950/55 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-forest-950/80 disabled:opacity-60"
                  >
                    {uploadingCover ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ImageIcon className="h-3.5 w-3.5 text-lime" />
                    )}
                    {activeCover ? 'Change cover' : 'Add cover photo'}
                  </button>

                  {coverMenuOpen && (
                    <div className="absolute right-0 top-10 z-30 w-64 rounded-2xl border border-forest-900/15 bg-white p-3 text-forest-900 shadow-xl">
                      <button
                        type="button"
                        onClick={() => coverInputRef.current?.click()}
                        className="flex w-full cursor-pointer items-center gap-2 rounded-xl bg-forest-900 px-3 py-2 text-xs font-semibold text-lime transition hover:bg-forest-800"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        Upload cover image
                      </button>

                      <div className="mt-3">
                        <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-forest-700/70">
                          Background themes
                        </p>
                        <div className="grid grid-cols-2 gap-1.5">
                          {COVER_PRESETS.map((preset) => (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => handleSelectCoverValue(preset.id)}
                              className={`flex cursor-pointer items-center gap-2 rounded-lg border p-1.5 text-left text-[11px] font-medium transition ${
                                activeCover === preset.id
                                  ? 'border-forest-900 bg-sand'
                                  : 'border-forest-900/10 hover:bg-sand/60'
                              }`}
                            >
                              <span className={`h-4 w-4 shrink-0 rounded-full ${preset.className}`} />
                              <span className="truncate">{preset.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {activeCover && (
                        <button
                          type="button"
                          onClick={() => handleSelectCoverValue('')}
                          className="mt-2.5 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-forest-900/10 py-1.5 text-[11px] font-medium text-forest-700 transition hover:bg-sand"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Reset to default
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
              <div className="flex items-center gap-4 sm:contents">
                <div className="relative shrink-0">
                  {activeAvatar ? (
                    <img
                      src={activeAvatar}
                      alt={contributor.fullName}
                      className="h-20 w-[72px] shrink-0 rounded-[18px] border-2 border-lime/70 object-cover object-top shadow-lg sm:h-28 sm:w-24 sm:rounded-[22px]"
                    />
                  ) : (
                    <div className="flex h-20 w-[72px] shrink-0 items-center justify-center rounded-[18px] border-2 border-lime/40 bg-lime font-display text-2xl font-bold text-forest-950 shadow-lg sm:h-28 sm:w-24 sm:rounded-[22px] sm:text-3xl">
                      {contributor.fullName
                        .split(' ')
                        .slice(0, 2)
                        .map((n) => n[0])
                        .join('')
                        .toUpperCase()}
                    </div>
                  )}

                  {isOwnProfile && (
                    <>
                      <input
                        ref={avatarInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={handleAvatarChange}
                      />
                      <button
                        type="button"
                        onClick={() => avatarInputRef.current?.click()}
                        disabled={uploadingAvatar}
                        title={activeAvatar ? 'Change profile photo' : 'Add profile photo'}
                        aria-label={activeAvatar ? 'Change profile photo' : 'Add profile photo'}
                        className="absolute -bottom-1.5 -right-1.5 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-2 border-forest-950 bg-white text-forest-950 shadow-md transition hover:bg-lime disabled:opacity-60 sm:-bottom-2 sm:-right-2 sm:h-8 sm:w-8"
                      >
                        {uploadingAvatar ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Camera className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </>
                  )}
                </div>

                <div className="min-w-0 sm:hidden">
                  <h1 className="truncate font-display text-2xl font-semibold tracking-tight text-white">
                    {contributor.fullName}
                  </h1>
                  <p className="mt-0.5 line-clamp-2 text-xs font-medium text-lime">
                    {contributor.headline}
                  </p>
                  <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-white/75">
                    <MapPin className="h-3 w-3 text-lime" />
                    {contributor.city}, {contributor.country}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5 sm:space-y-3">
                <div className="hidden flex-wrap items-center gap-3 sm:flex">
                  <Eyebrow tone="dark">
                    {contributor.availability === 'available' ? 'Available for Work' : 'Limited Availability'}
                  </Eyebrow>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white/70">
                    <MapPin className="h-3.5 w-3.5 text-lime" />
                    {contributor.city}, {contributor.country}
                  </span>
                </div>

                <h1 className="hidden font-display text-3xl font-semibold tracking-tight text-white sm:block sm:text-5xl">
                  {contributor.fullName}
                </h1>
                <p className="hidden text-base font-medium text-lime sm:block">{contributor.headline}</p>
                <p className="max-w-2xl text-sm leading-relaxed text-white/75 sm:text-base">
                  {contributor.bio}
                </p>

                <div className="flex flex-wrap items-center gap-5 pt-2 text-xs text-white/80">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <Award className="h-4 w-4 text-lime" />
                    {contributor.proofOfWork.length} Verified Proof of Work
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-lime" />
                    {contributor.completedProjectsCount} Completed Projects
                  </span>
                  {isOwnProfile && (
                    <Link
                      to="/contributor/settings"
                      className="inline-flex items-center gap-1.5 rounded-full bg-lime px-3.5 py-1 text-xs font-semibold text-forest-950 transition hover:bg-lime-soft"
                    >
                      Edit My Portfolio &amp; CV
                    </Link>
                  )}
                </div>

                {/* Public Portfolio Links (WhatsApp direct phone gated behind sign-in) */}
                {contributor.socialLinks && Object.keys(contributor.socialLinks).length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    {SOCIAL_PLATFORMS.map(({ key, label, Icon }) => {
                      if (key === 'whatsapp' && !isAuthenticated) return null
                      const url = contributor.socialLinks?.[key]
                      if (!url) return null
                      return (
                        <a
                          key={key}
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={label}
                          title={label}
                          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white/90 transition hover:bg-lime hover:text-forest-950"
                        >
                          <Icon className="h-3.5 w-3.5" />
                          <span>{label}</span>
                        </a>
                      )
                    })}
                    {!isAuthenticated && (
                      <Link
                        to="/login"
                        state={buildLoginRedirectState(
                          routerLocation.pathname,
                          `Sign in to view ${contributor.fullName}'s direct contact details.`
                        )}
                        className="inline-flex items-center gap-1.5 rounded-full border border-lime/40 bg-lime/15 px-3 py-1.5 text-xs font-semibold text-lime transition hover:bg-lime hover:text-forest-950"
                      >
                        <Lock className="h-3.5 w-3.5" />
                        <span>Sign in to contact directly</span>
                      </Link>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1300px] space-y-10 px-4 pt-10 sm:px-6">
        {/* Proof-First Trust & Rating Breakdown */}
        <Reveal>
          <Card className="border-forest-900/12">
            <CardContent className="grid gap-6 p-6 md:grid-cols-[1.2fr_1fr] md:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={contributor.proofOfWork.length > 0 ? 'default' : 'outline'}>
                    {contributor.proofOfWork.length > 0
                      ? `Platform-Verified (${contributor.proofOfWork.length} Proof of Work)`
                      : 'Newcomer · 0 Platform Jobs Completed Yet'}
                  </Badge>
                  {(contributor.resumeText || contributor.socialLinks?.linkedin) && (
                    <span className="rounded-full bg-sand px-2.5 py-0.5 text-[11px] font-medium text-forest-800">
                      Self-Reported CV / LinkedIn Attached
                    </span>
                  )}
                </div>
                <h2 className="mt-3 font-display text-xl font-semibold text-forest-950">
                  Rated primarily by real work delivered on Proof2Pay
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-forest-700/80">
                  Uploaded CVs and LinkedIn summaries help fill out a profile quickly, but Proof2Pay ranks and rates contributors mainly on client-approved deliverables and verified milestones.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                <div className="rounded-2xl border border-forest-900/10 bg-forest-900 p-3 text-white sm:p-4">
                  <p className="text-[9.5px] font-semibold uppercase tracking-wider text-lime sm:text-[10px]">
                    Platform Proof (80%)
                  </p>
                  <p className="mt-1 font-display text-xl font-bold sm:text-2xl">
                    {contributor.proofOfWork.length} verified
                  </p>
                  <p className="mt-0.5 text-[10.5px] text-white/65 sm:text-[11px]">
                    {contributor.completedProjectsCount} completed on Proof2Pay
                  </p>
                </div>
                <div className="rounded-2xl border border-forest-900/10 bg-sand/55 p-3 text-forest-950 sm:p-4">
                  <p className="text-[9.5px] font-semibold uppercase tracking-wider text-forest-700/70 sm:text-[10px]">
                    CV / LinkedIn
                  </p>
                  <p className="mt-1 font-display text-xl font-bold sm:text-2xl">
                    {contributor.resumeText || contributor.socialLinks?.linkedin ? 'Provided' : 'None'}
                  </p>
                  <p className="mt-0.5 text-[10.5px] text-forest-700/75 sm:text-[11px]">
                    Self-reported context
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </Reveal>

        {/* Skills, Interests, Qualifications */}
        <div className="grid gap-6 md:grid-cols-3">
          <Reveal className="md:col-span-2">
            <Card className="h-full">
              <CardHeader>
                <CardTitle>Demonstrated Skills &amp; Interests</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <div>
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-forest-700/55">
                    Core Skills
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {contributor.skills.map((s) => (
                      <Badge key={s} variant="default">
                        {s}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-forest-700/55">
                    Focus Areas
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {contributor.interests.map((i) => (
                      <Badge key={i} variant="secondary">
                        {i}
                      </Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </Reveal>

          <Reveal delay={100}>
            <Card className="h-full">
              <CardHeader>
                <CardTitle>Background &amp; Learning</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3 text-sm text-forest-800">
                  {contributor.qualifications.map((q) => (
                    <li key={q} className="flex items-start gap-2.5">
                      <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-forest-700" />
                      <span>{q}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </Reveal>
        </div>

        {/* Resume / CV Summary (for clients reviewing before assigning work) */}
        {(contributor.resumeText || contributor.hasResume) && (
          <Reveal>
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-forest-900 text-lime">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle>Resume / CV</CardTitle>
                      <span className="rounded-full bg-sand px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-forest-700">
                        Self-Reported · Unverified
                      </span>
                    </div>
                    <p className="text-xs text-forest-700/70">
                      {contributor.resumeFilename || 'Uploaded Resume'}
                      {contributor.resumeUpdatedAt ? ` · Updated ${formatDate(contributor.resumeUpdatedAt)}` : ''}
                    </p>
                  </div>
                </div>
                {isAuthenticated ? (
                  <button
                    type="button"
                    onClick={() => setResumeExpanded((prev) => !prev)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-forest-900/15 bg-white/70 px-4 py-1.5 text-xs font-semibold text-forest-900 transition hover:bg-white"
                  >
                    {resumeExpanded ? 'Hide full resume' : 'Read full resume'}
                    {resumeExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  </button>
                ) : (
                  <Link
                    to="/login"
                    state={buildLoginRedirectState(
                      routerLocation.pathname,
                      `Sign in to read ${contributor.fullName}'s full CV.`
                    )}
                    className="inline-flex items-center gap-1.5 rounded-full border border-forest-900/15 bg-white/80 px-4 py-1.5 text-xs font-semibold text-forest-900 transition hover:bg-white"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    Sign in to read full CV
                  </Link>
                )}
              </CardHeader>
              {isAuthenticated && resumeExpanded && (
                <CardContent>
                  <pre className="whitespace-pre-wrap rounded-2xl border border-forest-900/10 bg-sand/70 p-4 font-sans text-xs leading-relaxed text-forest-800">
                    {contributor.resumeText}
                  </pre>
                </CardContent>
              )}
            </Card>
          </Reveal>
        )}

        {/* Verified Proof of Work */}
        <section className="space-y-5">
          <div>
            <h2 className="font-display text-2xl font-semibold text-forest-900 sm:text-3xl">
              Verified Proof of Work
            </h2>
            <p className="mt-1 text-sm text-forest-700/75">
              Evidence of completed client engagements approved through Proof2Pay milestones.
            </p>
          </div>
          {contributor.proofOfWork.length > 0 ? (
            <div className="grid gap-6 md:grid-cols-2">
              {contributor.proofOfWork.map((record, i) => (
                <Reveal key={record.id} delay={i * 90}>
                  <ProofOfWorkCard record={record} />
                </Reveal>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="p-6 text-sm text-forest-700/75">
                No completed Proof2Pay engagements yet, see portfolio builds below.
              </CardContent>
            </Card>
          )}
        </section>

        {/* Portfolio & Reviews */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="min-w-0 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-forest-900">Portfolio &amp; Uploaded Work</h2>
            {contributor.portfolio.length > 0 ? contributor.portfolio.map((item, i) => (
              <Reveal key={item.id} delay={i * 80}>
                <Card className="lift overflow-hidden">
                  {item.imageUrl && (
                    <div className="relative h-40 w-full overflow-hidden">
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="h-full w-full object-cover"
                      />
                      <div
                        className="pointer-events-none absolute inset-0"
                        style={{
                          background:
                            'linear-gradient(180deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.28) 50%, rgba(255,255,255,0.92) 90%, #ffffff 100%)',
                          boxShadow: 'inset 0 0 24px 10px rgba(255, 255, 255, 0.45)',
                        }}
                      />
                    </div>
                  )}
                  <CardContent className="space-y-2.5 p-4 sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="min-w-0 flex-1 break-words font-display text-base font-semibold text-forest-900">
                        {item.title}
                      </h3>
                      <Badge variant="outline" className="shrink-0">{item.category}</Badge>
                    </div>
                    <p className="break-words text-sm leading-relaxed text-forest-800/80">{item.description}</p>
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {item.skillsUsed.map((sk) => (
                        <Badge key={sk} variant="secondary" className="text-[11px]">
                          {sk}
                        </Badge>
                      ))}
                      {item.githubUrl && (
                        <a
                          href={item.githubUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-full bg-forest-900 px-2.5 py-1 text-[11px] font-semibold text-lime transition hover:bg-forest-800"
                        >
                          <GitHubIcon className="h-3 w-3" />
                          GitHub Repo
                        </a>
                      )}
                    </div>

                    {/* Link Preview Card */}
                    {item.link && (item.previewTitle || item.previewDomain) && (
                      <a
                        href={item.link}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 flex items-center justify-between gap-3 rounded-2xl border border-forest-900/10 bg-sand/60 p-3 transition hover:bg-sand"
                      >
                        <div className="min-w-0">
                          <p className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-forest-700/60">
                            <Globe className="h-3 w-3" />
                            {item.previewDomain || 'Live Preview'}
                          </p>
                          <p className="truncate text-xs font-semibold text-forest-900">
                            {item.previewTitle || item.title}
                          </p>
                          {item.previewDescription && (
                            <p className="truncate text-[11px] text-forest-700/70">
                              {item.previewDescription}
                            </p>
                          )}
                        </div>
                        <ExternalLink className="h-4 w-4 shrink-0 text-forest-700" />
                      </a>
                    )}

                    {item.link && !item.previewTitle && !item.previewDomain && (
                      <a
                        href={item.link}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 pt-1 text-xs font-semibold text-forest-700 hover:underline"
                      >
                        View build <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </CardContent>
                </Card>
              </Reveal>
            )) : (
              <Card>
                <CardContent className="p-6 text-sm text-forest-700/75">
                  No portfolio uploads recorded yet.
                </CardContent>
              </Card>
            )}
          </section>

          <section className="min-w-0 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-forest-900">Client Reviews</h2>
            {contributor.reviews.length > 0 ? (
              contributor.reviews.map((rev, i) => (
                <Reveal key={rev.id} delay={i * 80}>
                  <Card className="lift">
                    <CardContent className="space-y-2.5 p-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-semibold text-forest-900">{rev.clientName}</p>
                          <p className="text-xs text-forest-700/65">
                            {rev.clientBusiness} • {formatDate(rev.createdAt)}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 text-sm font-semibold text-forest-900">
                          <Star className="h-4 w-4 fill-ochre text-ochre" />
                          {rev.rating.toFixed(1)}
                        </span>
                      </div>
                      <p className="text-sm italic leading-relaxed text-forest-800/80">
                        &ldquo;{rev.comment}&rdquo;
                      </p>
                    </CardContent>
                  </Card>
                </Reveal>
              ))
            ) : (
              <Card>
                <CardContent className="p-6 text-sm text-forest-700/75">
                  No client reviews recorded yet.
                </CardContent>
              </Card>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}

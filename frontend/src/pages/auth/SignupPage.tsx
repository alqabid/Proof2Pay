import { useRef, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Camera,
  CheckCircle2,
  Code2,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  Plus,
  Upload,
  User,
} from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { z } from 'zod'
import { Eyebrow } from '@/components/common/SectionHeading'
import { GitHubIcon, GoogleIcon, LinkedInIcon, WhatsAppIcon } from '@/components/common/SocialIcons'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/primitives'
import { useAuth } from '@/contexts/AuthContext'
import { matchWorkFields, type WorkFieldOption } from '@/data/workFields'
import { resolvePostAuthPath, type AuthRedirectState } from '@/lib/authRedirect'
import { promptGoogleSignIn } from '@/lib/googleAuth'
import { cn } from '@/lib/utils'
import { authService } from '@/services/authService'
import { communicationService } from '@/services/communicationService'
import { contributorService } from '@/services/contributorService'
import { storageService } from '@/services/storageService'

const step1Schema = z.object({
  fullName: z.string().min(2, 'Please enter your full name'),
  email: z.string().email('Enter a valid Gmail / email address'),
  whatsappNumber: z.string().min(7, 'Enter your WhatsApp number (e.g. +233240001122)'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.enum(['client', 'contributor']),
  country: z.string().min(2, 'Country is required'),
  city: z.string().min(2, 'City is required'),
})

type Step1Values = z.infer<typeof step1Schema>

export function SignupPage() {
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const authState = (location.state as AuthRedirectState | null) ?? null
  const redirectGoogleUser = authState?.googleUser
  const roleParam = searchParams.get('role')
  const initialRole =
    roleParam === 'client' || roleParam === 'contributor'
      ? roleParam
      : authState?.roleHint ?? 'contributor'
  const { signup, loginWithGoogle, isAuthenticated, user, updateUser } = useAuth()
  const navigate = useNavigate()

  const [step, setStep] = useState<1 | 2>(1)
  const [step1Data, setStep1Data] = useState<Step1Values | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)

  // WhatsApp OTP verification
  const [otpSent, setOtpSent] = useState(false)
  const [otpCode, setOtpCode] = useState('')
  const [otpStatus, setOtpStatus] = useState<string | null>(null)
  const [whatsappVerified, setWhatsappVerified] = useState(false)
  const [sendingOtp, setSendingOtp] = useState(false)

  // Step 1 Client Company / Display Preference
  const [accountType, setAccountType] = useState<'individual' | 'company'>('company')
  const [businessName, setBusinessName] = useState('')
  const [displayAs, setDisplayAs] = useState<'company' | 'personal'>('company')

  // Step 2: Photo + Multi-Work Picker + LinkedIn/GitHub + CV Upload
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(undefined)
  const photoInputRef = useRef<HTMLInputElement>(null)
  const cvInputRef = useRef<HTMLInputElement>(null)

  const [fieldQuery, setFieldQuery] = useState('')
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [offeredFields, setOfferedFields] = useState<string[]>([])
  const [selectedSkills, setSelectedSkills] = useState<string[]>([])
  const [linkedinUrl, setLinkedinUrl] = useState('')
  const [linkedinSummary, setLinkedinSummary] = useState('')
  const [showLinkedinImport, setShowLinkedinImport] = useState(false)
  const [githubUrl, setGithubUrl] = useState('')
  const [cvFilename, setCvFilename] = useState('')
  const [pendingCvFile, setPendingCvFile] = useState<File | null>(null)
  const [parsingCv, setParsingCv] = useState(false)
  const [submittingFinal, setSubmittingFinal] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)

  const matchingFields = matchWorkFields(fieldQuery)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<Step1Values>({
    resolver: zodResolver(step1Schema),
    defaultValues: {
      role: initialRole,
      fullName: redirectGoogleUser?.fullName ?? '',
      email: redirectGoogleUser?.email ?? '',
      country: 'Ghana',
      city: 'Accra',
      whatsappNumber: '+233',
    },
  })

  const selectedRole = watch('role')
  const whatsappNumber = watch('whatsappNumber')

  const addWorkField = (fieldName: string, suggestedSkills: string[] = []) => {
    const clean = fieldName.trim()
    if (!clean) return
    if (!offeredFields.includes(clean)) {
      setOfferedFields((prev) => [...prev, clean])
    }
    if (suggestedSkills.length) {
      setSelectedSkills((prev) => Array.from(new Set([...prev, ...suggestedSkills.slice(0, 4)])))
    }
    setFieldQuery('')
    setShowSuggestions(false)
  }

  const handlePickField = (opt: WorkFieldOption) => {
    addWorkField(opt.field, opt.suggestedSkills)
  }

  const handleSendWhatsAppOtp = async () => {
    if (!whatsappNumber || whatsappNumber.trim().length < 7) {
      setServerError('Enter a valid WhatsApp number first (e.g. +233240001122).')
      return
    }
    setServerError(null)
    setSendingOtp(true)
    try {
      const res = await authService.sendWhatsAppCode(whatsappNumber.trim())
      setOtpSent(true)
      setOtpStatus(res.demoCode ? `${res.message} (Preview code: ${res.demoCode})` : res.message)
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Could not send WhatsApp code.')
    } finally {
      setSendingOtp(false)
    }
  }

  const handleVerifyWhatsAppOtp = async () => {
    if (!otpCode.trim()) return
    setServerError(null)
    try {
      const res = await authService.verifyWhatsAppCode(whatsappNumber.trim(), otpCode.trim())
      if (res.verified) {
        setWhatsappVerified(true)
        setOtpStatus('WhatsApp number verified!')
      }
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Invalid WhatsApp verification code.')
    }
  }

  const handleGoogleContinue = async () => {
    setServerError(null)
    setGoogleLoading(true)
    try {
      const googleUser = await promptGoogleSignIn()
      const user = await loginWithGoogle({
        email: googleUser.email,
        fullName: googleUser.fullName,
        accessToken: googleUser.accessToken,
        role: selectedRole,
      })
      if (user.role === 'contributor') {
        setStep1Data({
          fullName: user.fullName,
          email: user.email,
          whatsappNumber: '',
          password: 'google-oauth-user',
          role: 'contributor',
          country: user.country,
          city: user.city,
        })
        setStep(2)
      } else {
        navigate(resolvePostAuthPath(authState, 'client', '/client/dashboard'), { replace: true })
      }
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Google sign-in failed')
    } finally {
      setGoogleLoading(false)
    }
  }

  const onStep1Submit = async (values: Step1Values) => {
    setServerError(null)
    if (values.role === 'client') {
      try {
        await signup({
          ...values,
          avatarUrl,
          accountType,
          businessName: accountType === 'company' ? businessName.trim() || `${values.fullName}'s Business` : values.fullName,
          displayAs: accountType === 'company' ? displayAs : 'personal',
        })
        navigate(resolvePostAuthPath(authState, 'client', '/client/dashboard'), { replace: true })
      } catch (err) {
        setServerError(err instanceof Error ? err.message : 'Signup failed')
      }
      return
    }
    setStep1Data(values)
    setStep(2)
  }

  const handleCvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setPendingCvFile(file)
    setCvFilename(file.name)
    setServerError(null)

    // If user already signed in via Google in Step 1, parse immediately; otherwise parse right after signup()
    if (isAuthenticated) {
      setParsingCv(true)
      try {
        const parsed = await contributorService.parseResumeFile(file)
        if (parsed.skills.length) {
          setSelectedSkills((prev) => Array.from(new Set([...prev, ...parsed.skills])))
        }
      } catch (err) {
        setServerError(err instanceof Error ? err.message : 'Could not parse CV.')
      } finally {
        setParsingCv(false)
      }
    }
    e.target.value = ''
  }

  const handleFinishContributorSignup = async () => {
    if (!step1Data) return
    setSubmittingFinal(true)
    setServerError(null)
    try {
      const socialLinks: Record<string, string> = {}
      if (linkedinUrl.trim()) socialLinks.linkedin = linkedinUrl.trim()
      if (githubUrl.trim()) socialLinks.github = githubUrl.trim()

      let targetUserId: string
      if (isAuthenticated && user) {
        if (avatarUrl) {
          await communicationService.updateProfile({ avatarUrl })
          updateUser({ avatarUrl })
        }
        await contributorService.updateProfile({
          headline: offeredFields.slice(0, 3).join(' · '),
          bio: '',
          primaryField: offeredFields[0],
          offeredFields,
          backgroundType: 'self_taught',
          availability: 'available',
          skills: selectedSkills,
          qualifications: [],
          socialLinks,
          portfolio: [],
        })
        targetUserId = user.id
      } else {
        const createdUser = await signup({
          ...step1Data,
          avatarUrl,
          primaryField: offeredFields[0],
          offeredFields,
          skills: selectedSkills,
          socialLinks,
        })
        targetUserId = createdUser.id
      }

      // Auto-fill portfolio, headline, bio, skills & resume from uploaded CV or LinkedIn summary
      if (pendingCvFile) {
        try {
          await contributorService.parseResumeFile(pendingCvFile)
        } catch (cvErr) {
          const msg = cvErr instanceof Error ? cvErr.message : 'Could not read your CV file.'
          navigate('/contributor/settings', {
            state: {
              cvWarning: `Your account was created, but CV parsing failed: ${msg} You can upload a different file or paste your CV text below.`,
            },
          })
          return
        }
      } else if (linkedinSummary.trim().length >= 20) {
        try {
          await contributorService.parseResumeText(linkedinSummary.trim(), 'linkedin-import.txt')
        } catch {
          // Non-blocking
        }
      }

      navigate(resolvePostAuthPath(authState, 'contributor', `/contributors/${targetUserId}`), {
        replace: true,
      })
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Could not complete signup')
    } finally {
      setSubmittingFinal(false)
    }
  }

  return (
    <Card className="overflow-hidden border-forest-900/10 bg-white shadow-[0_28px_64px_-30px_rgba(12,26,19,0.22)]">
      <CardHeader className="space-y-2 pb-4">
        <div className="flex items-center justify-between">
          <Eyebrow>Step {step} of {selectedRole === 'contributor' ? 2 : 1}</Eyebrow>
          {step === 2 && (
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-forest-700 hover:text-forest-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
          )}
        </div>
        <CardTitle className="font-display text-3xl font-semibold">
          {step === 1 ? (
            <>
              Create your <span className="serif-accent text-forest-700">account</span>
            </>
          ) : (
            <>
              Show what <span className="serif-accent text-forest-700">you offer</span>
            </>
          )}
        </CardTitle>
        <CardDescription>
          {step === 1
            ? 'Sign up with your Gmail / credentials and WhatsApp number.'
            : 'Add your photo, pick as many works as you offer, link LinkedIn/GitHub, and upload your CV.'}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {authState?.reason && (
          <div className="rounded-2xl border border-forest-900/15 bg-sand p-3.5 text-xs text-forest-900">
            <p className="font-semibold text-forest-950">{authState.reason}</p>
            <p className="mt-0.5 text-forest-700/80">
              Finish creating your account and we will take you straight back where you left off.
            </p>
          </div>
        )}

        {serverError && (
          <div className="rounded-2xl border border-clay/30 bg-clay/10 p-3.5 text-xs font-medium text-clay">
            {serverError}
          </div>
        )}

        {step === 1 ? (
          <>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setValue('role', 'client')}
                className={cn(
                  'flex cursor-pointer flex-col items-start rounded-2xl p-3.5 text-left transition-all duration-300',
                  selectedRole === 'client'
                    ? 'pill-glass-3d text-white'
                    : 'pill-white-glass-3d text-forest-900 hover:brightness-[1.02]'
                )}
              >
                <div
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-full',
                    selectedRole === 'client' ? 'pill-lime-glass-3d text-forest-950' : 'bg-forest-900/10 text-forest-800'
                  )}
                >
                  <Briefcase className="h-4 w-4" />
                </div>
                <span className="mt-2.5 text-sm font-semibold">Business / Client</span>
                <span className={cn('text-[11px]', selectedRole === 'client' ? 'text-white/70' : 'text-forest-700/65')}>
                  Post needs &amp; hire
                </span>
              </button>

              <button
                type="button"
                onClick={() => setValue('role', 'contributor')}
                className={cn(
                  'flex cursor-pointer flex-col items-start rounded-2xl p-3.5 text-left transition-all duration-300',
                  selectedRole === 'contributor'
                    ? 'pill-glass-3d text-white'
                    : 'pill-white-glass-3d text-forest-900 hover:brightness-[1.02]'
                )}
              >
                <div
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-full',
                    selectedRole === 'contributor' ? 'pill-lime-glass-3d text-forest-950' : 'bg-forest-900/10 text-forest-800'
                  )}
                >
                  <Code2 className="h-4 w-4" />
                </div>
                <span className="mt-2.5 text-sm font-semibold">Contributor</span>
                <span className={cn('text-[11px]', selectedRole === 'contributor' ? 'text-white/70' : 'text-forest-700/65')}>
                  Offer multiple skills
                </span>
              </button>
            </div>

            {/* Continue with Google / Gmail */}
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={googleLoading}
              className="w-full justify-center gap-2.5"
              onClick={handleGoogleContinue}
            >
              {googleLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Connecting Google Account...
                </>
              ) : (
                <>
                  <GoogleIcon className="h-4 w-4" />
                  Continue with Google (Gmail)
                </>
              )}
            </Button>

            <div className="flex items-center gap-3 text-[11px] uppercase tracking-widest text-forest-700/45">
              <span className="h-px flex-1 bg-forest-900/10" />
              <span>or enter details</span>
              <span className="h-px flex-1 bg-forest-900/10" />
            </div>

            <form onSubmit={handleSubmit(onStep1Submit)} className="space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="fullName">Full Name</Label>
                <Input id="fullName" placeholder="e.g. Kwame Mensah" {...register('fullName')} />
                {errors.fullName && <p className="text-xs text-clay">{errors.fullName.message}</p>}
              </div>

              {selectedRole === 'client' && (
                <div className="space-y-2.5 rounded-2xl border border-forest-900/10 bg-sand/40 p-3.5">
                  <Label>Posting as</Label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setAccountType('company')}
                      className={cn(
                        'cursor-pointer rounded-full px-3 py-2 text-xs font-semibold transition',
                        accountType === 'company'
                          ? 'pill-glass-3d text-lime'
                          : 'pill-white-glass-3d text-forest-900'
                      )}
                    >
                      Company / Business
                    </button>
                    <button
                      type="button"
                      onClick={() => setAccountType('individual')}
                      className={cn(
                        'cursor-pointer rounded-full px-3 py-2 text-xs font-semibold transition',
                        accountType === 'individual'
                          ? 'pill-glass-3d text-lime'
                          : 'pill-white-glass-3d text-forest-900'
                      )}
                    >
                      Individual
                    </button>
                  </div>

                  {accountType === 'company' && (
                    <>
                      <div className="space-y-1">
                        <Label htmlFor="businessName">Company / Business Name</Label>
                        <Input
                          id="businessName"
                          placeholder="e.g. Mens Ghana"
                          value={businessName}
                          onChange={(e) => setBusinessName(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label>Name shown on top of your posted jobs</Label>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setDisplayAs('company')}
                            className={cn(
                              'cursor-pointer rounded-full px-3 py-1.5 text-[11px] font-semibold transition',
                              displayAs === 'company'
                                ? 'pill-glass-3d text-lime'
                                : 'pill-white-glass-3d text-forest-800'
                            )}
                          >
                            {businessName.trim() || 'Company Name'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDisplayAs('personal')}
                            className={cn(
                              'cursor-pointer rounded-full px-3 py-1.5 text-[11px] font-semibold transition',
                              displayAs === 'personal'
                                ? 'pill-glass-3d text-lime'
                                : 'pill-white-glass-3d text-forest-800'
                            )}
                          >
                            My Personal Name
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="email">Gmail / Email</Label>
                <Input id="email" type="email" placeholder="you@gmail.com" {...register('email')} />
                {errors.email && <p className="text-xs text-clay">{errors.email.message}</p>}
              </div>

              {/* WhatsApp Number + Verification Code */}
              <div className="space-y-2 rounded-2xl border border-forest-900/10 bg-sand/40 p-3.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="whatsappNumber" className="inline-flex items-center gap-1.5">
                    <WhatsAppIcon className="h-4 w-4 text-[#25D366]" />
                    WhatsApp Number
                  </Label>
                  {whatsappVerified && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-forest-800">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#25D366]" />
                      Verified
                    </span>
                  )}
                </div>
                <div className="flex gap-2">
                  <Input id="whatsappNumber" placeholder="+233 24 000 1122" {...register('whatsappNumber')} />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="shrink-0"
                    disabled={sendingOtp}
                    onClick={handleSendWhatsAppOtp}
                  >
                    {sendingOtp ? 'Sending...' : otpSent ? 'Resend' : 'Send Code'}
                  </Button>
                </div>
                {errors.whatsappNumber && <p className="text-xs text-clay">{errors.whatsappNumber.message}</p>}

                {otpSent && !whatsappVerified && (
                  <div className="flex gap-2 pt-1">
                    <Input
                      placeholder="Enter 6-digit WhatsApp code"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                    />
                    <Button type="button" size="sm" onClick={handleVerifyWhatsAppOtp}>
                      Verify
                    </Button>
                  </div>
                )}
                {otpStatus && <p className="text-[11px] font-medium text-forest-700">{otpStatus}</p>}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1.5">
                  <Label htmlFor="country">Country</Label>
                  <Input id="country" placeholder="Ghana" {...register('country')} />
                  {errors.country && <p className="text-xs text-clay">{errors.country.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="city">City</Label>
                  <Input id="city" placeholder="Accra" {...register('city')} />
                  {errors.city && <p className="text-xs text-clay">{errors.city.message}</p>}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    className="pr-11"
                    placeholder="Minimum 8 characters"
                    {...register('password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3.5 top-3 cursor-pointer rounded-full p-1 text-forest-700/50 hover:text-forest-900"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && <p className="text-xs text-clay">{errors.password.message}</p>}
              </div>

              <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
                {selectedRole === 'contributor' ? 'Continue to Profile & Works' : 'Create Business Account'}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>
          </>
        ) : (
          /* STEP 2: Photo, Multi-Work Picker, LinkedIn/GitHub & CV Upload */
          <div className="space-y-4">
            {/* Passport Photo */}
            <div className="flex items-center gap-4 rounded-2xl border border-forest-900/10 bg-sand/40 p-3.5">
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0]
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
                }}
              />
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="group relative flex h-16 w-14 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-forest-900/15 bg-white shadow-xs"
              >
                {avatarUrl ? (
                  <img src={avatarUrl} alt="Profile preview" className="h-full w-full object-cover object-top" />
                ) : (
                  <User className="h-6 w-6 text-forest-700/45" />
                )}
                <span className="absolute inset-0 flex items-center justify-center bg-forest-950/45 text-white opacity-0 transition group-hover:opacity-100">
                  <Camera className="h-4 w-4" />
                </span>
              </button>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-forest-900">Your Profile Photo</p>
                <p className="mt-0.5 text-[11px] text-forest-700/70">
                  Upload your own photo (we never use your Google picture).
                </p>
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="mt-1 cursor-pointer text-[11px] font-semibold text-forest-900 underline decoration-lime decoration-2 underline-offset-2"
                >
                  {avatarUrl ? 'Change photo' : 'Upload photo'}
                </button>
              </div>
            </div>

            {/* Multi-Work Picker (NOT limited to one!) */}
            <div className="relative space-y-2 rounded-2xl border border-forest-900/10 bg-sand/40 p-3.5">
              <Label htmlFor="multi-work">Jobs &amp; works you offer (pick as many as you want)</Label>
              <div className="flex gap-2">
                <Input
                  id="multi-work"
                  placeholder="Type e.g. Graphic, Web, Modeling, Fashion..."
                  value={fieldQuery}
                  onFocus={() => setShowSuggestions(true)}
                  onChange={(e) => {
                    setFieldQuery(e.target.value)
                    setShowSuggestions(true)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && fieldQuery.trim()) {
                      e.preventDefault()
                      addWorkField(fieldQuery)
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => addWorkField(fieldQuery)}
                  disabled={!fieldQuery.trim()}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>

              {showSuggestions && matchingFields.length > 0 && (
                <div className="max-h-44 space-y-1 overflow-y-auto rounded-xl border border-forest-900/10 bg-white p-1.5 shadow-lg">
                  {matchingFields.map((item) => (
                    <button
                      key={item.field}
                      type="button"
                      onClick={() => handlePickField(item)}
                      className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-forest-900 transition hover:bg-sand"
                    >
                      <span>{item.field}</span>
                      <span className="text-[10px] text-forest-700/60">{item.category}</span>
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
                      className="pill-glass-3d cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold text-lime"
                    >
                      {f} ×
                    </button>
                  ))}
                </div>
              )}

              {selectedSkills.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {selectedSkills.slice(0, 8).map((sk) => (
                    <button
                      key={sk}
                      type="button"
                      onClick={() => setSelectedSkills((prev) => prev.filter((s) => s !== sk))}
                      className="pill-white-glass-3d cursor-pointer rounded-full px-2.5 py-0.5 text-[10.5px] font-medium text-forest-800"
                    >
                      {sk} ×
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* LinkedIn & GitHub */}
            <div className="space-y-2.5">
              <div className="grid gap-2.5 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="signup-linkedin" className="inline-flex items-center gap-1.5">
                    <LinkedInIcon className="h-3.5 w-3.5 text-[#0A66C2]" />
                    LinkedIn URL (optional)
                  </Label>
                  <Input
                    id="signup-linkedin"
                    placeholder="https://linkedin.com/in/..."
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="signup-github" className="inline-flex items-center gap-1.5">
                    <GitHubIcon className="h-3.5 w-3.5 text-forest-900" />
                    GitHub (optional)
                  </Label>
                  <Input
                    id="signup-github"
                    placeholder="https://github.com/..."
                    value={githubUrl}
                    onChange={(e) => setGithubUrl(e.target.value)}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowLinkedinImport((p) => !p)}
                className="cursor-pointer text-[11px] font-semibold text-[#0A66C2] underline underline-offset-2"
              >
                {showLinkedinImport
                  ? 'Hide LinkedIn bio auto-fill'
                  : 'Or paste your LinkedIn About / Experience to auto-fill your portfolio'}
              </button>

              {showLinkedinImport && (
                <textarea
                  rows={3}
                  value={linkedinSummary}
                  onChange={(e) => setLinkedinSummary(e.target.value)}
                  placeholder="Paste your LinkedIn About, Skills, or Experience here. We will extract your skills, headline, and portfolio automatically..."
                  className="w-full rounded-2xl border border-forest-900/15 bg-sand/35 p-3 text-xs text-forest-900 placeholder:text-forest-700/55 focus:border-forest-900 focus:outline-none"
                />
              )}
            </div>

            {/* Direct CV Upload */}
            <input
              ref={cvInputRef}
              type="file"
              accept=".pdf,.docx,.txt,.md"
              className="hidden"
              onChange={handleCvUpload}
            />
            <button
              type="button"
              onClick={() => cvInputRef.current?.click()}
              className="pill-white-glass-3d flex w-full cursor-pointer items-center justify-between rounded-2xl px-4 py-3 text-left transition hover:brightness-[1.02]"
            >
              <div className="flex items-center gap-3">
                <div className="pill-glass-3d flex h-9 w-9 items-center justify-center rounded-full text-lime">
                  {parsingCv ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                </div>
                <div>
                  <p className="text-xs font-semibold text-forest-900">
                    {cvFilename ? `CV ready: ${cvFilename}` : 'Upload CV / Resume to auto-fill portfolio'}
                  </p>
                  <p className="text-[11px] text-forest-700/65">
                    PDF, DOCX, or TXT. Platform Proof of Work still counts highest in your rating.
                  </p>
                </div>
              </div>
              <FileText className="h-4 w-4 text-forest-700/55" />
            </button>

            <Button
              type="button"
              size="lg"
              className="w-full"
              disabled={submittingFinal}
              onClick={handleFinishContributorSignup}
            >
              {submittingFinal ? 'Creating account...' : 'Create Account & Continue'}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        )}

        <p className="text-center text-sm text-forest-700/80">
          Already have an account?{' '}
          <Link
            to="/login"
            state={authState ?? undefined}
            className="font-semibold text-forest-900 underline decoration-lime decoration-2 underline-offset-4"
          >
            Sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  )
}

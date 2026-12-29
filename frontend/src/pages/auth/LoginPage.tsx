import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowRight, Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { Eyebrow } from '@/components/common/SectionHeading'
import { GoogleIcon } from '@/components/common/SocialIcons'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/primitives'
import { useAuth } from '@/contexts/AuthContext'
import { resolvePostAuthPath, type AuthRedirectState } from '@/lib/authRedirect'
import { env } from '@/lib/env'
import { promptGoogleSignIn, type GoogleAccountResult } from '@/lib/googleAuth'

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
})

type LoginValues = z.infer<typeof loginSchema>

export function LoginPage() {
  const { login, loginWithGoogle, switchDemoRole } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const authState = (location.state as AuthRedirectState | null) ?? null
  const [serverError, setServerError] = useState<string | null>(null)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [pendingGoogleUser, setPendingGoogleUser] = useState<GoogleAccountResult | null>(null)
  const [showPassword, setShowPassword] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  })

  const onSubmit = async (values: LoginValues) => {
    setServerError(null)
    try {
      const user = await login(values)
      navigate(resolvePostAuthPath(authState, user.role), { replace: true })
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Sign in failed')
    }
  }

  const handleDemo = async (role: 'client' | 'contributor') => {
    const user = await switchDemoRole(role)
    navigate(resolvePostAuthPath(authState, user.role), { replace: true })
  }

  return (
    <Card className="overflow-hidden border-white/80 shadow-[0_30px_70px_-30px_rgba(12,26,19,0.3)]">
      <CardHeader className="space-y-3 pb-4">
        <Eyebrow>Welcome back</Eyebrow>
        <CardTitle className="font-display text-3xl font-semibold">
          Sign in to <span className="serif-accent text-forest-700">Proof2Pay</span>
        </CardTitle>
        <CardDescription>
          Pick up your briefs, active milestones, and verified Proof of Work.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        {authState?.reason && (
          <div className="flex items-start gap-3 rounded-2xl border border-forest-900/15 bg-sand p-3.5 text-xs text-forest-900">
            <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-forest-900 text-lime">
              <Lock className="h-3 w-3" />
            </div>
            <div className="space-y-0.5">
              <p className="font-semibold text-forest-950">{authState.reason}</p>
              <p className="text-forest-700/80">
                New here? Click Create an account below and we will bring you right back afterward.
              </p>
            </div>
          </div>
        )}

        {serverError && (
          <div className="rounded-2xl border border-clay/30 bg-clay/10 p-3.5 text-xs font-medium text-clay">
            {serverError}
          </div>
        )}

        {pendingGoogleUser && (
          <div className="rounded-2xl border border-forest-900/15 bg-sand p-4 text-left">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-forest-900 font-display text-xs font-bold text-lime">
                {pendingGoogleUser.fullName
                  .split(' ')
                  .slice(0, 2)
                  .map((n) => n[0])
                  .join('')
                  .toUpperCase()}
              </div>
              <div>
                <p className="text-xs font-semibold text-forest-950">
                  We noticed you&apos;re new here, {pendingGoogleUser.fullName}
                </p>
                <p className="text-xs text-forest-700">
                  No Proof2Pay account exists for {pendingGoogleUser.email} yet.
                </p>
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              className="mt-3 w-full"
              onClick={() =>
                navigate('/signup', {
                  state: { ...authState, googleUser: pendingGoogleUser },
                })
              }
            >
              Finish Creating Account with Google
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}

        <Button
          type="button"
          variant="outline"
          size="lg"
          disabled={googleLoading}
          className="w-full justify-center gap-2.5 bg-white"
          onClick={async () => {
            setServerError(null)
            setPendingGoogleUser(null)
            setGoogleLoading(true)
            try {
              const googleUser = await promptGoogleSignIn()
              try {
                const user = await loginWithGoogle({
                  email: googleUser.email,
                  fullName: googleUser.fullName,
                  accessToken: googleUser.accessToken,
                  role: authState?.roleHint ?? 'contributor',
                  createIfMissing: false,
                })
                navigate(resolvePostAuthPath(authState, user.role), { replace: true })
              } catch (err) {
                const status = (err as { status?: number })?.status
                if (status === 404) {
                  setPendingGoogleUser(googleUser)
                  setTimeout(() => {
                    navigate('/signup', { state: { ...authState, googleUser } })
                  }, 900)
                } else {
                  throw err
                }
              }
            } catch (err) {
              setServerError(err instanceof Error ? err.message : 'Google sign-in failed')
            } finally {
              setGoogleLoading(false)
            }
          }}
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
          <span>or with email</span>
          <span className="h-px flex-1 bg-forest-900/10" />
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email address</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-4 top-3.5 z-10 h-4 w-4 text-forest-700/75" />
              <Input
                id="email"
                type="email"
                className="pl-11"
                placeholder="mensah@mensahpastries.gh"
                {...register('email')}
              />
            </div>
            {errors.email && <p className="text-xs text-clay">{errors.email.message}</p>}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              <Link
                to="/forgot-password"
                className="text-xs font-semibold text-forest-700 hover:text-forest-900 hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-4 top-3.5 z-10 h-4 w-4 text-forest-700/75" />
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                className="pl-11 pr-11"
                placeholder="••••••••"
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((p) => !p)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3.5 top-3 rounded-full p-1 text-forest-700/50 hover:text-forest-900 cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && <p className="text-xs text-clay">{errors.password.message}</p>}
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? 'Signing in...' : 'Sign in'}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </form>

        {env.useMockData && (
          <div className="border-t border-forest-900/10 pt-4">
            <p className="mb-3 text-center text-[11px] font-semibold uppercase tracking-[0.16em] text-forest-700/55">
              Instant Demo Preview
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <Button type="button" variant="outline" size="sm" onClick={() => handleDemo('client')}>
                Mr. Mensah (Client)
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => handleDemo('contributor')}>
                Kojo (Builder)
              </Button>
            </div>
          </div>
        )}

        <p className="text-center text-sm text-forest-700/80">
          New to Proof2Pay?{' '}
          <Link
            to="/signup"
            state={authState ?? undefined}
            className="font-semibold text-forest-900 underline decoration-lime decoration-2 underline-offset-4"
          >
            Create an account
          </Link>
        </p>
      </CardContent>
    </Card>
  )
}

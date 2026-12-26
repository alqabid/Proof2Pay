import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowRight } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { z } from 'zod'
import { Eyebrow } from '@/components/common/SectionHeading'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/primitives'
import { authService } from '@/services/authService'

const schema = z.object({
  email: z.string().email('Enter a valid email address'),
})

export function ForgotPasswordPage() {
  const [message, setMessage] = useState<string | null>(null)
  const [devResetToken, setDevResetToken] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<{ email: string }>({ resolver: zodResolver(schema) })

  const onSubmit = async (values: { email: string }) => {
    const res = await authService.requestPasswordReset(values.email)
    setMessage(res.message)
    setDevResetToken(res.reset_token ?? null)
  }

  return (
    <Card className="overflow-hidden border-white/80 shadow-[0_30px_70px_-30px_rgba(12,26,19,0.3)]">
      <CardHeader className="space-y-2.5 pb-4">
        <Eyebrow>Account Recovery</Eyebrow>
        <CardTitle className="font-display text-2xl font-semibold">Reset your password</CardTitle>
        <CardDescription>We&apos;ll send a reset link straight to your inbox.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {message && (
          <div className="space-y-2 rounded-2xl border border-lime/50 bg-lime/20 p-3.5 text-xs font-medium text-forest-900">
            <p>{message}</p>
            {devResetToken && (
              <Link
                to={`/reset-password?token=${encodeURIComponent(devResetToken)}`}
                className="inline-flex items-center gap-1 font-semibold underline"
              >
                Open Reset Link <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        )}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email address</Label>
            <Input id="email" type="email" placeholder="you@example.com" {...register('email')} />
            {errors.email && <p className="text-xs text-clay">{errors.email.message}</p>}
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? 'Sending link...' : 'Send Reset Link'}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </form>
        <p className="text-center text-sm text-forest-700/80">
          <Link to="/login" className="font-semibold text-forest-900 underline decoration-lime decoration-2 underline-offset-4">
            Back to sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  )
}

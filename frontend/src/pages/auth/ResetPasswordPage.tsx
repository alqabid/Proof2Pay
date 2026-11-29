import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowRight } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link, useSearchParams } from 'react-router-dom'
import { z } from 'zod'
import { Eyebrow } from '@/components/common/SectionHeading'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/primitives'
import { authService } from '@/services/authService'

const schema = z
  .object({
    password: z.string().min(8, 'Minimum 8 characters'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || 'demo-token'
  const [done, setDone] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) })

  const onSubmit = async (values: z.infer<typeof schema>) => {
    const res = await authService.resetPassword(token, values.password)
    setDone(res.message)
  }

  return (
    <Card className="overflow-hidden border-white/80 shadow-[0_30px_70px_-30px_rgba(12,26,19,0.3)]">
      <CardHeader className="space-y-2.5 pb-4">
        <Eyebrow>New Credentials</Eyebrow>
        <CardTitle className="font-display text-2xl font-semibold">Choose a new password</CardTitle>
        <CardDescription>Enter a strong password for your Proof2Pay account.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {done ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-lime/50 bg-lime/20 p-3.5 text-sm font-medium text-forest-900">
              {done}
            </div>
            <Button size="lg" className="w-full" asChild>
              <Link to="/login">Go to Sign in</Link>
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="password">New Password</Label>
              <Input id="password" type="password" {...register('password')} />
              {errors.password && <p className="text-xs text-clay">{errors.password.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirmPassword">Confirm Password</Label>
              <Input id="confirmPassword" type="password" {...register('confirmPassword')} />
              {errors.confirmPassword && (
                <p className="text-xs text-clay">{errors.confirmPassword.message}</p>
              )}
            </div>
            <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Updating...' : 'Reset Password'}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  )
}

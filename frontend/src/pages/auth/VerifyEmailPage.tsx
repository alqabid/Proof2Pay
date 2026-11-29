import { useEffect, useState } from 'react'
import { ArrowRight, CheckCircle2, MailCheck } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { authService } from '@/services/authService'

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const [verified, setVerified] = useState(false)

  useEffect(() => {
    if (token) {
      authService.verifyEmail(token).then((res) => setVerified(res.verified))
    }
  }, [token])

  return (
    <Card className="overflow-hidden border-white/80 shadow-[0_30px_70px_-30px_rgba(12,26,19,0.3)]">
      <CardHeader className="text-center">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-forest-900 text-lime">
          {verified ? <CheckCircle2 className="h-6 w-6" /> : <MailCheck className="h-6 w-6" />}
        </div>
        <CardTitle className="font-display text-2xl font-semibold">
          {verified ? 'Email Verified!' : 'Verify your email'}
        </CardTitle>
        <CardDescription>
          {verified
            ? 'Your Proof2Pay account is active and ready.'
            : 'Check your inbox for a verification link from Proof2Pay Africa.'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button size="lg" className="w-full" asChild>
          <Link to="/login">
            Continue to Sign in <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </CardContent>
    </Card>
  )
}

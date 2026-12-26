import { useState } from 'react'
import { CheckCircle2, ShieldCheck } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/primitives'
import { useAuth } from '@/contexts/AuthContext'
import { apiClient } from '@/lib/apiClient'

const ID_TYPES = ['Ghana Card', 'Nigeria NIN', 'Nigeria BVN', 'Kenya National ID', 'South Africa ID', 'International Passport']

export function KycVerificationCard() {
  const { user, updateUser } = useAuth()
  const [country, setCountry] = useState(user?.country || 'Ghana')
  const [idType, setIdType] = useState(ID_TYPES[0])
  const [idNumber, setIdNumber] = useState('')
  const [provider, setProvider] = useState<'smile_id' | 'dojah'>('smile_id')
  const [submitting, setSubmitting] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [kycStatus, setKycStatus] = useState<string>(
    (user as { kyc_status?: string } | null)?.kyc_status || 'unverified',
  )

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    if (idNumber.trim().length < 6) return
    setSubmitting(true)
    setStatusMessage(null)
    try {
      const form = new FormData()
      form.append('country', country)
      form.append('id_type', idType)
      form.append('id_number', idNumber.trim())
      form.append('provider', provider)
      const { data } = await apiClient.post<{ kyc_status?: string }>('/users/me/kyc', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      const next = data.kyc_status || 'verified'
      setKycStatus(next)
      updateUser({ country })
      setStatusMessage(
        next === 'verified'
          ? 'Identity verified! Your profile now carries the Pan-African KYC Verified badge.'
          : 'KYC check submitted and pending confirmation.',
      )
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Could not submit verification right now.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <div>
          <CardTitle className="flex items-center gap-2 text-lg">
            <ShieldCheck className="h-5 w-5 text-forest-800" />
            Pan-African Identity Verification (KYC)
          </CardTitle>
          <CardDescription>
            Verify your national ID via Smile ID or Dojah to build instant trust for cross-border payouts and hiring.
          </CardDescription>
        </div>
        <Badge variant={kycStatus === 'verified' ? 'default' : 'outline'}>
          {kycStatus === 'verified' ? (
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Verified
            </span>
          ) : (
            kycStatus
          )}
        </Badge>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleVerify} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Country</Label>
              <Input value={country} onChange={(e) => setCountry(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label>Verification Provider</Label>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value as 'smile_id' | 'dojah')}
                className="h-10 w-full rounded-full border border-forest-900/15 bg-white px-4 text-sm text-forest-900 focus:outline-none"
              >
                <option value="smile_id">Smile ID (Pan-African)</option>
                <option value="dojah">Dojah (NIN / BVN / West Africa)</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>ID Document Type</Label>
              <select
                value={idType}
                onChange={(e) => setIdType(e.target.value)}
                className="h-10 w-full rounded-full border border-forest-900/15 bg-white px-4 text-sm text-forest-900 focus:outline-none"
              >
                {ID_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>ID Number</Label>
              <Input
                value={idNumber}
                onChange={(e) => setIdNumber(e.target.value)}
                placeholder="e.g. GHA-123456789-0"
                required
              />
            </div>
          </div>

          {statusMessage && (
            <p className="rounded-2xl border border-lime/50 bg-lime/20 px-4 py-2.5 text-xs font-medium text-forest-900">
              {statusMessage}
            </p>
          )}

          <Button type="submit" variant="outline" disabled={submitting || idNumber.trim().length < 6}>
            {submitting ? 'Verifying...' : 'Verify Identity'}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

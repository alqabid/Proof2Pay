import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Award, Check, CheckCircle2, Copy, Search, ShieldCheck } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { apiClient } from '@/lib/apiClient'
import { MOCK_PROOF_OF_WORK } from '@/data/mockData'

interface VerifiedCertificate {
  id: string
  certificate_number: string
  recipient_name: string
  project_title: string
  client_or_organisation: string
  role_performed: string
  skills_demonstrated: string[]
  deliverables: string[]
  issued_at: string
  verification_hash: string
  contributor_id: string
}

export function VerifyCertificatePage() {
  const { certificateNumber } = useParams<{ certificateNumber: string }>()
  const navigate = useNavigate()
  const [lookupInput, setLookupInput] = useState(certificateNumber ?? '')
  const [cert, setCert] = useState<VerifiedCertificate | null>(null)
  const [loading, setLoading] = useState(false)
  const [notFound, setNotFound] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)

  useEffect(() => {
    const code = (certificateNumber ?? '').trim()
    if (!code) return

    let cancelled = false

    const loadCertificate = async () => {
      setLoading(true)
      setNotFound(false)
      try {
        const { data } = await apiClient.get<VerifiedCertificate>(
          `/certificates/${encodeURIComponent(code)}`,
        )
        if (!cancelled) setCert(data)
      } catch {
        const local = MOCK_PROOF_OF_WORK.find(
          (r) => r.certificate?.certificateNumber?.toLowerCase() === code.toLowerCase(),
        )
        if (!cancelled) {
          if (local?.certificate) {
            setCert({
              id: local.certificate.id,
              certificate_number: local.certificate.certificateNumber,
              recipient_name: local.certificate.recipientName,
              project_title: local.certificate.projectTitle,
              client_or_organisation: local.certificate.clientOrOrganisation,
              role_performed: local.certificate.rolePerformed,
              skills_demonstrated: local.certificate.skillsDemonstrated,
              deliverables: local.certificate.deliverables,
              issued_at: local.certificate.issuedAt,
              verification_hash: local.certificate.verificationHash,
              contributor_id: local.contributorId,
            })
          } else {
            setCert(null)
            setNotFound(true)
          }
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void loadCertificate()

    return () => {
      cancelled = true
    }
  }, [certificateNumber])

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = lookupInput.trim()
    if (trimmed) navigate(`/verify/${encodeURIComponent(trimmed)}`)
  }

  return (
    <div className="min-h-screen bg-ivory pt-28 pb-20">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 inline-flex items-center gap-2 rounded-full bg-forest-900 px-3.5 py-1.5 text-xs font-semibold text-lime">
            <ShieldCheck className="h-4 w-4" />
            Proof2Pay Public Certificate Registry
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-forest-950 sm:text-4xl">
            Verify Proof of Work Certificate
          </h1>
          <p className="mt-2 text-sm text-forest-700">
            Enter a Proof2Pay certificate number to confirm authentic client sign-off and SHA-256 verification hash.
          </p>
        </div>

        <form onSubmit={handleLookup} className="mb-4 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-forest-500" />
            <Input
              value={lookupInput}
              onChange={(e) => setLookupInput(e.target.value)}
              placeholder="e.g. P2P-2026-GH-0041"
              className="pl-11"
            />
          </div>
          <Button type="submit" size="lg">
            Verify Certificate
          </Button>
        </form>

        <div className="mb-8 flex flex-wrap items-center justify-center gap-2 text-xs text-forest-700">
          <span>Try sample certificate:</span>
          {['P2P-2026-GH-0041', 'P2P-2026-NG-0018'].map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => navigate(`/verify/${sample}`)}
              className="cursor-pointer rounded-full border border-forest-900/15 bg-white px-3 py-1 font-mono text-xs font-semibold text-forest-900 transition hover:bg-lime/30"
            >
              {sample}
            </button>
          ))}
        </div>

        {loading && (
          <Card className="p-8 text-center text-sm text-forest-700">
            Checking certificate registry...
          </Card>
        )}

        {!loading && notFound && (
          <Card className="border-amber-200 bg-amber-50/70 p-8 text-center">
            <p className="font-semibold text-forest-950">Certificate not found</p>
            <p className="mt-1 text-sm text-forest-700">
              No verified record matched &ldquo;{certificateNumber}&rdquo;. Check the certificate number and try again.
            </p>
          </Card>
        )}

        {!loading && cert && (
          <Card className="overflow-hidden border-forest-200 bg-white p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-forest-100 pb-6">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-forest-900 text-lime">
                  <Award className="h-6 w-6" />
                </div>
                <div>
                  <Badge variant="default" className="mb-1">
                    <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                    Verified Authentic
                  </Badge>
                  <h2 className="text-xl font-bold text-forest-950">{cert.recipient_name}</h2>
                  <p className="text-xs text-forest-600">{cert.certificate_number}</p>
                </div>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-xs font-medium uppercase tracking-wider text-forest-500">Issued</p>
                <p className="text-sm font-semibold text-forest-900">{cert.issued_at}</p>
              </div>
            </div>

            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-forest-500">Project</p>
                <p className="mt-1 font-semibold text-forest-950">{cert.project_title}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-forest-500">Client / Organisation</p>
                <p className="mt-1 font-semibold text-forest-950">{cert.client_or_organisation}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-forest-500">Role Performed</p>
                <p className="mt-1 text-sm text-forest-800">{cert.role_performed}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-forest-500">Verification Hash</p>
                <p className="mt-1 break-all font-mono text-xs text-forest-700">{cert.verification_hash}</p>
              </div>
            </div>

            {cert.skills_demonstrated.length > 0 && (
              <div className="mt-6">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-forest-500">
                  Skills Demonstrated
                </p>
                <div className="flex flex-wrap gap-2">
                  {cert.skills_demonstrated.map((skill) => (
                    <Badge key={skill} variant="outline">
                      {skill}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-forest-100 pt-5">
              <div className="flex flex-wrap items-center gap-2">
                <Link to={`/contributors/${cert.contributor_id}`}>
                  <Button variant="outline">View Talent Profile</Button>
                </Link>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    const url = `${window.location.origin}/verify/${encodeURIComponent(cert.certificate_number)}`
                    navigator.clipboard?.writeText(url)
                    setCopiedLink(true)
                    window.setTimeout(() => setCopiedLink(false), 2000)
                  }}
                >
                  {copiedLink ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copiedLink ? 'Verification Link Copied' : 'Copy Verification Link'}
                </Button>
              </div>
              <Link to="/proof-of-work">
                <Button variant="ghost">Browse Proof of Work Registry</Button>
              </Link>
            </div>
          </Card>
        )}
      </div>
    </div>
  )
}

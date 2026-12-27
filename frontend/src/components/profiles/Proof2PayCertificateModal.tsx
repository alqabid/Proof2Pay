import { useState } from 'react'
import { Award, Check, CheckCircle2, Copy, Printer, Share2, ShieldCheck } from 'lucide-react'
import logoLime from '@/assets/logo-lime.png'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/primitives'
import { formatDate } from '@/lib/utils'
import type { Proof2PayCertificate } from '@/types'

interface Proof2PayCertificateModalProps {
  certificate: Proof2PayCertificate | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Branded, print-ready Proof2Pay Africa Completion Certificate. */
export function Proof2PayCertificateModal({
  certificate,
  open,
  onOpenChange,
}: Proof2PayCertificateModalProps) {
  const [copied, setCopied] = useState(false)

  if (!certificate) return null

  const verifyUrl = `https://proof2pay.vercel.app/verify/${encodeURIComponent(certificate.certificateNumber)}`

  const handleCopy = () => {
    navigator.clipboard?.writeText(verifyUrl)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }

  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(
    `Verified Proof of Work on Proof2Pay Africa: ${certificate.recipientName} delivered "${certificate.projectTitle}" for ${certificate.clientOrOrganisation}. Verify here: ${verifyUrl}`
  )}`

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl overflow-hidden p-0">
        {/* Official Certificate Canvas */}
        <div id="proof2pay-certificate" className="relative bg-sand text-forest-900">
          {/* Top Kente Ribbon */}
          <div className="kente h-2 w-full" />

          {/* Dark Forest Header Band with Cropped Logo */}
          <div className="grain relative bg-forest-900 px-8 py-6 text-white">
            <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full border-[20px] border-white/[0.05]" />
            <div className="pointer-events-none absolute -bottom-12 -left-10 h-32 w-32 rounded-full border-[16px] border-lime/[0.08]" />
            <div className="relative flex flex-wrap items-center justify-between gap-4">
              <img src={logoLime} alt="Proof2Pay" className="h-7 w-auto object-contain" />
              <div className="text-right">
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-lime">
                  Certificate of Verified Work
                </p>
                <p className="mt-0.5 font-mono text-xs text-white/75">
                  {certificate.certificateNumber}
                </p>
              </div>
            </div>
          </div>

          {/* Certificate Body */}
          <div className="space-y-6 px-8 py-8">
            <div className="space-y-2 border-b border-forest-900/10 pb-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-forest-700/65">
                This certifies that
              </p>
              <h2 className="font-display text-3xl font-bold tracking-tight text-forest-900 sm:text-4xl">
                {certificate.recipientName}
              </h2>
              <p className="text-sm leading-relaxed text-forest-800/80">
                successfully delivered and received client sign-off on{' '}
                <strong className="font-semibold text-forest-900">
                  {certificate.projectTitle}
                </strong>{' '}
                for <strong className="font-semibold text-forest-900">{certificate.clientOrOrganisation}</strong>{' '}
                in the capacity of <strong className="font-semibold text-forest-900">{certificate.rolePerformed}</strong>.
              </p>
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-forest-700/60">
                  Verified Deliverables
                </p>
                <ul className="space-y-1.5">
                  {certificate.deliverables.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-xs font-medium text-forest-900">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lime-deep" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-forest-700/60">
                  Skills Demonstrated
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {certificate.skillsDemonstrated.map((skill) => (
                    <Badge key={skill} variant="default" className="text-[11px]">
                      {skill}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>

            {/* Seal & Verification Footer */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-forest-900/10 bg-white/75 p-4 backdrop-blur">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-forest-900 text-lime">
                  <Award className="h-5 w-5" />
                </div>
                <div>
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest-900">
                    <ShieldCheck className="h-3.5 w-3.5 text-lime-deep" />
                    Client-Approved Proof of Work
                  </p>
                  <p className="text-[11px] text-forest-700/65">
                    Issued {formatDate(certificate.issuedAt)} · Hash {certificate.verificationHash}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 print:hidden">
                <Button type="button" variant="outline" size="sm" onClick={handleCopy}>
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Link Copied' : 'Copy Verify Link'}
                </Button>
                <Button type="button" variant="outline" size="sm" asChild>
                  <a href={whatsappShareUrl} target="_blank" rel="noreferrer">
                    <Share2 className="h-3.5 w-3.5" />
                    Share on WhatsApp
                  </a>
                </Button>
                <Button type="button" size="sm" onClick={() => window.print()}>
                  <Printer className="h-3.5 w-3.5" />
                  Print / PDF
                </Button>
              </div>
            </div>
          </div>

          <div className="kente h-1.5 w-full opacity-90" />
        </div>
      </DialogContent>
    </Dialog>
  )
}

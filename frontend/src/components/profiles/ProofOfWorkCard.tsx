import { useState } from 'react'
import { ArrowUpRight, Award, CheckCircle2, ShieldCheck, Star } from 'lucide-react'
import { GitHubIcon } from '@/components/common/SocialIcons'
import { Proof2PayCertificateModal } from '@/components/profiles/Proof2PayCertificateModal'
import { cn, formatDate } from '@/lib/utils'
import type { Proof2PayCertificate, ProofOfWorkRecord } from '@/types'

type CardTheme = 'silk-ochre' | 'minimal' | 'silk-forest'

function pickTheme(id: string): CardTheme {
  if (id.endsWith('1')) return 'silk-ochre'
  if (id.endsWith('2')) return 'minimal'
  if (id.endsWith('3')) return 'silk-forest'
  const sum = id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
  return (['silk-ochre', 'minimal', 'silk-forest'] as const)[sum % 3]
}

/**
 * Proof of Work card:
 * - If a work photo is attached, displays it at the top with a soft shadow & gradient fade
 *   so the photo edges dissolve smoothly into the crisp white card.
 * - Otherwise alternates between organic silk-glass waves and minimal white stat cards.
 */
export function ProofOfWorkCard({ record }: { record: ProofOfWorkRecord }) {
  const [certOpen, setCertOpen] = useState(false)
  const theme = pickTheme(record.id)
  const hasWorkPhoto = Boolean(record.workImageUrl)

  const certificate: Proof2PayCertificate | null =
    record.certificate ??
    (record.verificationStatus === 'verified'
      ? {
          id: `cert-${record.id}`,
          certificateNumber: `P2P-${record.completionDate.slice(0, 4)}-AF-${record.id.slice(-4).toUpperCase()}`,
          recipientName: record.contributorName,
          projectTitle: record.projectTitle,
          clientOrOrganisation: record.clientOrOrganisation,
          rolePerformed: record.role,
          skillsDemonstrated: record.skillsDemonstrated,
          deliverables: record.deliverables,
          issuedAt: record.completionDate,
          verificationHash: `p2p-${record.id}-${record.completionDate}`,
        }
      : null)

  return (
    <>
      <article className="lift group relative flex h-full flex-col overflow-hidden rounded-[24px] border border-forest-900/[0.07] bg-white text-forest-900 shadow-[0_18px_45px_-28px_rgba(12,26,19,0.22)]">
        {/* Top Visual: Work Photo (with edge-dissolving shadow) OR Silk Wave OR Minimal Stat */}
        {hasWorkPhoto ? (
          <div className="relative h-44 w-full overflow-hidden">
            <img
              src={record.workImageUrl}
              alt={record.projectTitle}
              className="h-full w-full object-cover transition-transform duration-[1400ms] ease-out group-hover:scale-105"
            />
            {/* Soft shadow + white dissolve so the image edges fade seamlessly into the card */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0.22) 48%, rgba(255,255,255,0.92) 86%, #ffffff 100%)',
                boxShadow: 'inset 0 0 28px 12px rgba(255, 255, 255, 0.55)',
              }}
            />

            <div className="relative z-10 flex items-center justify-between px-6 pt-5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-forest-900 backdrop-blur-md">
                <ShieldCheck className="h-3 w-3 text-lime-deep" />
                {record.verificationStatus === 'verified' ? 'Verified Proof' : 'Pending'}
              </span>
              <span className="rounded-full bg-white/85 px-2.5 py-1 font-mono text-[10px] font-medium text-forest-800 backdrop-blur-md">
                {formatDate(record.completionDate)}
              </span>
            </div>
          </div>
        ) : theme !== 'minimal' ? (
          <div className="relative h-36 w-full overflow-hidden">
            <div
              className="absolute -inset-6 scale-110 transition-transform duration-[1400ms] ease-out group-hover:scale-125"
              style={{
                background:
                  theme === 'silk-ochre'
                    ? 'radial-gradient(85% 95% at 25% 15%, #f5d076 0%, #c87a19 42%, #592607 78%, transparent 100%), radial-gradient(75% 85% at 85% 20%, #e2a63b 0%, #7a3b0c 55%, transparent 100%)'
                    : 'radial-gradient(85% 95% at 25% 15%, #d9f39a 0%, #78a818 45%, #12271c 82%, transparent 100%), radial-gradient(75% 85% at 85% 20%, #b4e628 0%, #1b3a2a 60%, transparent 100%)',
                filter: 'saturate(1.15)',
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-b from-transparent via-white/35 to-white" />

            <div className="relative z-10 flex items-center justify-between px-6 pt-5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-forest-900 backdrop-blur-md">
                <ShieldCheck className="h-3 w-3 text-lime-deep" />
                {record.verificationStatus === 'verified' ? 'Verified Proof' : 'Pending'}
              </span>
              <span className="rounded-full bg-white/80 px-2.5 py-1 font-mono text-[10px] font-medium text-forest-800 backdrop-blur-md">
                {formatDate(record.completionDate)}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex items-start justify-between px-7 pt-7">
            <div>
              <p className="font-display text-4xl font-bold tracking-tight text-forest-900">
                {record.deliverables.length}+
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-forest-700/60">
                Approved Deliverables
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-forest-900/10 bg-sand/70 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-forest-900">
              <ShieldCheck className="h-3 w-3 text-lime-deep" />
              Verified
            </span>
          </div>
        )}

        {/* Card Content */}
        <div
          className={cn(
            'flex flex-1 flex-col px-7 pb-7',
            hasWorkPhoto ? '-mt-4 relative z-10' : theme === 'minimal' ? 'pt-5' : 'pt-1'
          )}
        >
          {(hasWorkPhoto || theme !== 'minimal') && (
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <span className="font-display text-3xl font-bold tracking-tight text-forest-900">
                {record.rating ? `${record.rating.toFixed(1)}★` : `${record.deliverables.length}+`}
              </span>
              <span className="text-[11px] font-medium text-forest-700/60">{record.role}</span>
            </div>
          )}

          <h3 className="font-display text-lg font-semibold leading-snug text-forest-900">
            {record.projectTitle}
          </h3>
          <p className="mt-1 text-xs font-medium text-forest-700/65">
            {record.clientOrOrganisation}
            {!hasWorkPhoto && theme === 'minimal' ? ` · ${record.role}` : ''}
          </p>

          <p className="mt-3 line-clamp-3 text-[13px] leading-relaxed text-forest-800/70">
            {record.summary}
          </p>

          {/* Compact Deliverables */}
          <ul className="mt-4 space-y-1.5">
            {record.deliverables.slice(0, 3).map((item) => (
              <li key={item} className="flex items-start gap-2 text-xs text-forest-900/85">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lime-deep" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          {/* Skills + optional GitHub Repo */}
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            {record.skillsDemonstrated.slice(0, 4).map((skill) => (
              <span
                key={skill}
                className="rounded-full bg-sand px-2.5 py-1 text-[10.5px] font-medium text-forest-800"
              >
                {skill}
              </span>
            ))}
            {record.githubUrl && (
              <a
                href={record.githubUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-full bg-forest-900 px-2.5 py-1 text-[10.5px] font-semibold text-lime transition hover:bg-forest-800"
              >
                <GitHubIcon className="h-3 w-3" />
                GitHub
              </a>
            )}
          </div>

          {record.clientFeedback && (
            <p className="mt-4 border-l-2 border-lime pl-3 text-xs italic leading-relaxed text-forest-700/75">
              &ldquo;{record.clientFeedback}&rdquo;
            </p>
          )}

          {/* Clean Editorial Footer */}
          <div className="mt-auto flex items-center justify-between border-t border-forest-900/[0.07] pt-4 mt-5">
            <div className="flex items-center gap-2 text-xs text-forest-700/65">
              {record.rating && (
                <span className="inline-flex items-center gap-1 font-semibold text-forest-900">
                  <Star className="h-3.5 w-3.5 fill-ochre text-ochre" />
                  {record.rating.toFixed(1)}
                </span>
              )}
              {certificate && (
                <span className="font-mono text-[10.5px] text-forest-700/55">
                  {certificate.certificateNumber}
                </span>
              )}
            </div>

            {certificate && (
              <button
                type="button"
                onClick={() => setCertOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-forest-900 underline decoration-lime decoration-2 underline-offset-4 transition hover:text-forest-700"
              >
                <Award className="h-3.5 w-3.5 text-lime-deep" />
                Certificate
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </article>

      <Proof2PayCertificateModal
        certificate={certificate}
        open={certOpen}
        onOpenChange={setCertOpen}
      />
    </>
  )
}

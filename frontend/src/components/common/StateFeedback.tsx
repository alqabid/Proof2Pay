import { AlertCircle, Inbox, Loader2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

export function LoadingState({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="glass flex flex-col items-center justify-center rounded-[28px] py-16 text-center">
      <Loader2 className="h-7 w-7 animate-spin text-forest-800" />
      <p className="mt-3 text-sm font-medium text-forest-700/80">{label}</p>
    </div>
  )
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string
  description: string
  actionLabel?: string
  onAction?: () => void
}) {
  return (
    <div className="glass flex flex-col items-center justify-center rounded-[28px] px-6 py-16 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-forest-900/10 text-forest-800">
        <Inbox className="h-6 w-6" />
      </div>
      <h3 className="mt-4 font-display text-lg font-semibold text-forest-900">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-forest-700/75">{description}</p>
      {actionLabel && onAction && (
        <Button className="mt-6" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  )
}

export function ErrorState({
  message = 'Something went wrong while loading this data.',
  onRetry,
}: {
  message?: string
  onRetry?: () => void
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[28px] border border-clay/30 bg-clay/10 px-6 py-12 text-center backdrop-blur">
      <AlertCircle className="h-8 w-8 text-clay" />
      <p className="mt-3 text-sm font-medium text-clay">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; variant: 'default' | 'secondary' | 'amber' | 'blue' | 'destructive' | 'dark' }> = {
    open: { label: 'Open', variant: 'default' },
    in_progress: { label: 'In Progress', variant: 'blue' },
    in_review: { label: 'In Review', variant: 'amber' },
    completed: { label: 'Completed', variant: 'dark' },
    draft: { label: 'Draft', variant: 'secondary' },
    verified: { label: 'Verified Proof', variant: 'dark' },
    pending_client_approval: { label: 'Pending Sign-Off', variant: 'amber' },
    approved: { label: 'Approved', variant: 'default' },
    submitted: { label: 'Submitted', variant: 'amber' },
    pending: { label: 'Pending', variant: 'secondary' },
    shortlisted: { label: 'Shortlisted', variant: 'blue' },
    accepted: { label: 'Accepted', variant: 'default' },
    declined: { label: 'Declined', variant: 'destructive' },
    revision_requested: { label: 'Revision Requested', variant: 'amber' },
    escrow: { label: 'In Escrow', variant: 'blue' },
    released: { label: 'Released', variant: 'default' },
  }

  const config = map[status] ?? { label: status, variant: 'secondary' as const }
  return <Badge variant={config.variant}>{config.label}</Badge>
}

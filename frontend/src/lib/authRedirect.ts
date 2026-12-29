import type { GoogleAccountResult } from '@/lib/googleAuth'
import type { AIChatMessage, ProjectTrack, ServiceCategory, UserRole } from '@/types'

export interface AuthRedirectLocation {
  pathname: string
  search?: string
  hash?: string
}

export interface AuthRedirectState {
  from?: string | AuthRedirectLocation
  reason?: string
  roleHint?: UserRole
  expired?: boolean
  googleUser?: GoogleAccountResult
}

const AUTH_ROUTE_PREFIXES = [
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
]

export const PENDING_AI_DRAFT_KEY = 'p2p_pending_ai_draft'

export function buildLoginRedirectState(
  from: string,
  reason: string,
  roleHint?: UserRole
): AuthRedirectState {
  return { from, reason, roleHint }
}

export function normalizeReturnPath(from?: AuthRedirectState['from']): string | null {
  if (!from) return null
  const raw =
    typeof from === 'string'
      ? from
      : `${from.pathname || ''}${from.search || ''}${from.hash || ''}`
  const trimmed = raw.trim()
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('://')) {
    return null
  }
  const pathname = trimmed.split('?')[0].split('#')[0]
  if (AUTH_ROUTE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    return null
  }
  return trimmed
}

export function resolvePostAuthPath(
  state: AuthRedirectState | null | undefined,
  role: UserRole,
  defaultFallback?: string
): string {
  const fallback =
    defaultFallback ?? (role === 'client' ? '/client/dashboard' : '/contributor/dashboard')
  const normalized = normalizeReturnPath(state?.from)
  if (!normalized) return fallback

  const pathname = normalized.split('?')[0].split('#')[0]
  const suffix = normalized.slice(pathname.length)

  if (pathname === '/messages') {
    return `${role === 'client' ? '/client/messages' : '/contributor/messages'}${suffix}`
  }

  if (pathname === '/post-project' && role === 'client') {
    return `/client/ai-assistant${suffix}`
  }

  if (pathname.startsWith('/client/') && role !== 'client') {
    return fallback
  }

  if (pathname.startsWith('/contributor/') && role !== 'contributor') {
    return fallback
  }

  return normalized
}

export interface PendingAiDraft {
  mode: 'visual' | 'ai'
  category: ServiceCategory
  title: string
  overview: string
  services: string[]
  skills: string[]
  deliverables: string[]
  budgetMin: number
  budgetMax: number
  durationWeeks: number
  country: string
  currency: 'USD' | 'GHS' | 'NGN' | 'KES' | 'ZAR' | 'RWF' | 'EGP' | 'XOF'
  postAs: 'personal' | 'company'
  customCompanyName: string
  editableTracks: ProjectTrack[]
  selectedTrackIds: string[]
  chatMessages: AIChatMessage[]
  description: string
}

export function savePendingAiDraft(draft: PendingAiDraft): void {
  try {
    sessionStorage.setItem(PENDING_AI_DRAFT_KEY, JSON.stringify(draft))
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}

export function loadPendingAiDraft(): PendingAiDraft | null {
  try {
    const raw = sessionStorage.getItem(PENDING_AI_DRAFT_KEY)
    if (!raw) return null
    return JSON.parse(raw) as PendingAiDraft
  } catch {
    return null
  }
}

export function clearPendingAiDraft(): void {
  try {
    sessionStorage.removeItem(PENDING_AI_DRAFT_KEY)
  } catch {
    // Ignore storage errors
  }
}

import { MOCK_NOTIFICATIONS, MOCK_PAYMENTS, MOCK_WORKSPACE } from '@/data/mockData'
import { apiClient } from '@/lib/apiClient'
import { env } from '@/lib/env'
import type { NotificationItem, PaymentRecord, ProjectWorkspace } from '@/types'

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export const workspaceService = {
  async getWorkspace(projectId: string): Promise<ProjectWorkspace> {
    if (env.useMockData) {
      await delay(250)
      return { ...MOCK_WORKSPACE, project: { ...MOCK_WORKSPACE.project, id: projectId } }
    }
    const { data } = await apiClient.get<ProjectWorkspace>(`/projects/${projectId}/workspace`)
    return data
  },
}

interface BackendPaymentOut {
  id: string
  project_id: string
  project_title?: string | null
  counterparty?: string | null
  provider: string
  amount: number
  currency: string
  status: string
  escrow_status?: string
  checkout_url?: string | null
  provider_reference?: string | null
  created_at?: string | null
}

export interface MyPlanStatus {
  plan_tier: string
  plan_reference?: string | null
  paystack_configured: boolean
  paystack_mode: 'live' | 'test' | 'custom' | 'unconfigured'
  default_currency: string
}

export interface PlanCheckoutResponse {
  plan_code: string
  plan_name: string
  amount: number
  currency: string
  charged_amount?: number | null
  charged_currency?: string | null
  reference: string
  checkout_url?: string | null
  status: string
  paystack_configured: boolean
  gateway_message?: string | null
}

export interface PaymentVerifyResponse {
  verified: boolean
  status: string
  reference: string
  amount?: number | null
  currency?: string | null
  plan_code?: string | null
  plan_tier?: string | null
  message: string
}

function mapPaymentRow(p: BackendPaymentOut): PaymentRecord {
  const esc = p.escrow_status || p.status
  const status: PaymentRecord['status'] =
    esc === 'released'
      ? 'released'
      : esc === 'held_in_escrow' || p.status === 'settled'
        ? 'escrow'
        : 'pending'
  return {
    id: p.id,
    projectTitle: p.project_title || 'Project Escrow',
    counterparty: p.counterparty || 'Proof2Pay User',
    amount: Number(p.amount ?? 0),
    currency: p.currency || 'USD',
    status,
    escrowStatus: esc,
    checkoutUrl: p.checkout_url ?? null,
    reference: p.provider_reference ?? null,
    date: p.created_at || new Date().toISOString(),
  }
}

export const paymentService = {
  async listPayments(): Promise<PaymentRecord[]> {
    if (env.useMockData) {
      await delay(200)
      return MOCK_PAYMENTS
    }
    const { data } = await apiClient.get<BackendPaymentOut[]>('/payments')
    return data.map(mapPaymentRow)
  },

  async getMyPlan(): Promise<MyPlanStatus> {
    if (env.useMockData) {
      return {
        plan_tier: 'free',
        paystack_configured: false,
        paystack_mode: 'unconfigured',
        default_currency: 'GHS',
      }
    }
    const { data } = await apiClient.get<MyPlanStatus>('/payments/my-plan')
    return data
  },

  async checkoutPlan(
    planCode: 'job_boost' | 'business_pro' | 'cohort_pack',
    currency: 'USD' | 'GHS' | 'NGN' | 'KES' | 'ZAR' | 'XOF'
  ): Promise<PlanCheckoutResponse> {
    const { data } = await apiClient.post<PlanCheckoutResponse>('/payments/checkout-plan', {
      plan_code: planCode,
      currency,
      idempotency_key: `p2p-${planCode}-${Date.now()}`,
    })
    return data
  },

  async verifyReference(reference: string): Promise<PaymentVerifyResponse> {
    const { data } = await apiClient.get<PaymentVerifyResponse>(
      `/payments/verify/${encodeURIComponent(reference)}`
    )
    return data
  },
}

export const notificationService = {
  async listNotifications(): Promise<NotificationItem[]> {
    if (env.useMockData) {
      await delay(200)
      return MOCK_NOTIFICATIONS
    }
    const { data } = await apiClient.get<NotificationItem[]>('/notifications')
    return data
  },
}

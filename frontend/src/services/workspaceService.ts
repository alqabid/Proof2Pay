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

export const paymentService = {
  async listPayments(): Promise<PaymentRecord[]> {
    if (env.useMockData) {
      await delay(200)
      return MOCK_PAYMENTS
    }
    const { data } = await apiClient.get<PaymentRecord[]>('/payments')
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

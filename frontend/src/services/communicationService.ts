import { apiClient } from '@/lib/apiClient'
import { env } from '@/lib/env'
import type { User } from '@/types'

export interface InboxMessage {
  id: string
  senderRole: 'me' | 'them'
  senderName: string
  text: string
  messageType?: 'text' | 'shortlist' | 'interview' | 'offer' | 'escrow' | 'deliverable'
  actionLabel?: string | null
  time: string
}

export interface InboxConversation {
  id: string
  projectId: string
  threadKind?: 'project' | 'hiring'
  projectTitle: string
  counterpartyName: string
  counterpartyRole: string
  counterpartyAvatar?: string | null
  location: string
  unread: number
  messages: InboxMessage[]
}

export interface ReviewRecord {
  id: string
  contributorName: string
  projectTitle: string
  rating: number
  comment: string
  date: string
}

export const communicationService = {
  async listConversations(): Promise<InboxConversation[]> {
    if (env.useMockData) return []
    const { data } = await apiClient.get<
      Array<{
        id: string
        project_id: string
        project_title: string
        counterparty_name: string
        counterparty_role: string
        counterparty_avatar?: string | null
        location: string
        unread: number
        messages: Array<{
          id: string
          sender_role: 'me' | 'them'
          sender_name: string
          text: string
          time: string
        }>
      }>
    >('/conversations')

    return data.map((c) => ({
      id: c.id,
      projectId: c.project_id,
      projectTitle: c.project_title,
      counterpartyName: c.counterparty_name,
      counterpartyRole: c.counterparty_role,
      counterpartyAvatar: c.counterparty_avatar,
      location: c.location,
      unread: c.unread,
      messages: c.messages.map((m) => ({
        id: m.id,
        senderRole: m.sender_role,
        senderName: m.sender_name,
        text: m.text,
        messageType: ((m as { message_type?: string }).message_type as InboxMessage['messageType']) || 'text',
        actionLabel: (m as { action_label?: string | null }).action_label ?? null,
        time: m.time,
      })),
    }))
  },

  async sendMessage(conversationId: string, content: string): Promise<InboxMessage | null> {
    if (env.useMockData) return null
    const { data } = await apiClient.post<{
      id: string
      sender_role: 'me' | 'them'
      sender_name: string
      text: string
      time: string
    }>(`/conversations/${conversationId}/messages`, { content })
    return {
      id: data.id,
      senderRole: data.sender_role,
      senderName: data.sender_name,
      text: data.text,
      time: data.time,
    }
  },

  async markAllNotificationsRead(): Promise<void> {
    if (env.useMockData) return
    await apiClient.post('/notifications/read-all')
  },

  async markNotificationRead(notificationId: string): Promise<void> {
    if (env.useMockData) return
    await apiClient.post(`/notifications/${notificationId}/read`)
  },

  async listReviews(): Promise<ReviewRecord[]> {
    if (env.useMockData) return []
    const { data } = await apiClient.get<
      Array<{
        id: string
        contributor_name: string
        project_title: string
        rating: number
        comment: string
        date: string
      }>
    >('/reviews')
    return data.map((r) => ({
      id: r.id,
      contributorName: r.contributor_name,
      projectTitle: r.project_title,
      rating: r.rating,
      comment: r.comment,
      date: r.date,
    }))
  },

  async createReview(payload: {
    contributorName: string
    projectTitle: string
    rating: number
    comment: string
  }): Promise<ReviewRecord> {
    const { data } = await apiClient.post<{
      id: string
      contributor_name: string
      project_title: string
      rating: number
      comment: string
      date: string
    }>('/reviews', {
      contributor_name: payload.contributorName,
      project_title: payload.projectTitle,
      rating: payload.rating,
      comment: payload.comment,
    })
    return {
      id: data.id,
      contributorName: data.contributor_name,
      projectTitle: data.project_title,
      rating: data.rating,
      comment: data.comment,
      date: data.date,
    }
  },

  async updateProfile(patch: Partial<User>): Promise<void> {
    if (env.useMockData) return
    await apiClient.patch('/users/me', {
      full_name: patch.fullName,
      country: patch.country,
      city: patch.city,
      avatar_url: patch.avatarUrl,
      business_name: patch.businessName,
      display_as: patch.displayAs,
    })
  },
}

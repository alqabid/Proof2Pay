import { MOCK_USERS } from '@/data/mockData'
import { apiClient } from '@/lib/apiClient'
import { env } from '@/lib/env'
import type { AuthResponse, LoginPayload, SignupPayload, User, UserRole } from '@/types'

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export const authService = {
  async login(payload: LoginPayload): Promise<AuthResponse> {
    if (env.useMockData) {
      await delay(500)
      const isContributor = payload.email.toLowerCase().includes('kojo') || payload.email.toLowerCase().includes('abena')
      const user: User = isContributor
        ? { ...MOCK_USERS.contributor, email: payload.email }
        : { ...MOCK_USERS.client, email: payload.email }
      return {
        accessToken: 'mock-jwt-token-proof2pay',
        tokenType: 'bearer',
        user,
      }
    }
    const { data } = await apiClient.post<AuthResponse>('/auth/login', payload)
    return data
  },

  async signup(payload: SignupPayload): Promise<AuthResponse> {
    if (env.useMockData) {
      await delay(600)
      const user: User = {
        id: `usr-${Date.now()}`,
        fullName: payload.fullName,
        email: payload.email,
        role: payload.role,
        country: payload.country,
        city: payload.city,
        avatarUrl: payload.avatarUrl,
        whatsappNumber: payload.whatsappNumber,
        whatsappVerified: Boolean(payload.whatsappNumber),
        emailVerified: false,
        accountType: payload.accountType,
        businessName: payload.businessName,
        displayAs: payload.displayAs,
        createdAt: new Date().toISOString(),
      }
      return {
        accessToken: 'mock-jwt-token-proof2pay',
        tokenType: 'bearer',
        user,
      }
    }
    const { data } = await apiClient.post<AuthResponse>('/auth/signup', payload)
    return data
  },

  async loginWithGoogle(payload: { email: string; fullName: string; role?: UserRole }): Promise<AuthResponse> {
    if (env.useMockData) {
      await delay(450)
      const user: User = {
        id: `usr-google-${Date.now()}`,
        fullName: payload.fullName,
        email: payload.email,
        role: payload.role ?? 'contributor',
        country: 'Ghana',
        city: 'Accra',
        emailVerified: true,
        createdAt: new Date().toISOString(),
      }
      return {
        accessToken: 'mock-jwt-token-proof2pay',
        tokenType: 'bearer',
        user,
      }
    }
    const { data } = await apiClient.post<AuthResponse>('/auth/google', {
      email: payload.email,
      full_name: payload.fullName,
      role: payload.role ?? 'contributor',
    })
    return data
  },

  async switchDemoRole(role: UserRole): Promise<AuthResponse> {
    await delay(200)
    return {
      accessToken: 'mock-jwt-token-proof2pay',
      tokenType: 'bearer',
      user: MOCK_USERS[role],
    }
  },

  async requestPasswordReset(email: string): Promise<{ message: string }> {
    if (env.useMockData) {
      await delay(400)
      return { message: `If an account exists for ${email}, a reset link has been sent.` }
    }
    const { data } = await apiClient.post<{ message: string }>('/auth/forgot-password', { email })
    return data
  },

  async resetPassword(token: string, newPassword: string): Promise<{ message: string }> {
    if (env.useMockData) {
      await delay(400)
      return { message: 'Your password has been updated. You can now sign in.' }
    }
    const { data } = await apiClient.post<{ message: string }>('/auth/reset-password', {
      token,
      new_password: newPassword,
    })
    return data
  },

  async verifyEmail(token: string): Promise<{ verified: boolean }> {
    if (env.useMockData) {
      await delay(400)
      return { verified: Boolean(token) }
    }
    const { data } = await apiClient.post<{ verified: boolean }>('/auth/verify-email', { token })
    return data
  },

  async sendWhatsAppCode(whatsappNumber: string): Promise<{ sent: boolean; message: string; demoCode?: string }> {
    if (env.useMockData) {
      await delay(450)
      const code = '482910'
      return {
        sent: true,
        message: `Verification code sent via WhatsApp to ${whatsappNumber}.`,
        demoCode: code,
      }
    }
    const { data } = await apiClient.post<{ sent: boolean; message: string; demo_code?: string }>(
      '/auth/whatsapp/send-code',
      { whatsapp_number: whatsappNumber }
    )
    return { sent: data.sent, message: data.message, demoCode: data.demo_code }
  },

  async verifyWhatsAppCode(whatsappNumber: string, code: string): Promise<{ verified: boolean }> {
    if (env.useMockData) {
      await delay(350)
      return { verified: code.trim().length >= 4 }
    }
    const { data } = await apiClient.post<{ verified: boolean }>('/auth/whatsapp/verify-code', {
      whatsapp_number: whatsappNumber,
      code,
    })
    return data
  },
}

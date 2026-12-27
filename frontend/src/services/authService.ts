import { MOCK_USERS } from '@/data/mockData'
import { apiClient } from '@/lib/apiClient'
import { env } from '@/lib/env'
import type { AuthResponse, LoginPayload, SignupPayload, User, UserRole } from '@/types'

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

interface BackendUserOut {
  id: string
  full_name: string
  email: string
  role: UserRole
  country: string
  city: string
  avatar_url?: string | null
  whatsapp_number?: string | null
  whatsapp_verified?: boolean
  email_verified: boolean
  business_name?: string | null
  display_as?: 'company' | 'personal'
}

interface BackendTokenResponse {
  access_token: string
  refresh_token?: string
  token_type: string
  user: BackendUserOut
}

function mapBackendAuth(raw: BackendTokenResponse): AuthResponse {
  const u = raw.user
  const rawAvatar = u.avatar_url || undefined
  const avatarUrl =
    rawAvatar && !rawAvatar.toLowerCase().includes('googleusercontent.com')
      ? rawAvatar
      : undefined
  return {
    accessToken: raw.access_token,
    tokenType: raw.token_type || 'bearer',
    user: {
      id: u.id,
      fullName: u.full_name,
      email: u.email,
      role: u.role,
      country: u.country,
      city: u.city,
      avatarUrl,
      whatsappNumber: u.whatsapp_number || undefined,
      whatsappVerified: Boolean(u.whatsapp_verified),
      emailVerified: Boolean(u.email_verified),
      accountType: u.business_name ? 'company' : 'individual',
      businessName: u.business_name || undefined,
      displayAs: u.display_as || 'company',
      createdAt: new Date().toISOString(),
    },
  }
}

export const authService = {
  async login(payload: LoginPayload): Promise<AuthResponse> {
    if (env.useMockData) {
      await delay(500)
      const isContributor =
        payload.email.toLowerCase().includes('kojo') ||
        payload.email.toLowerCase().includes('abena')
      const user: User = isContributor
        ? { ...MOCK_USERS.contributor, email: payload.email }
        : { ...MOCK_USERS.client, email: payload.email }
      return {
        accessToken: 'mock-jwt-token-proof2pay',
        tokenType: 'bearer',
        user,
      }
    }
    const { data } = await apiClient.post<BackendTokenResponse>('/auth/login', payload)
    return mapBackendAuth(data)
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
    const { data } = await apiClient.post<BackendTokenResponse>('/auth/register', {
      full_name: payload.fullName,
      email: payload.email,
      password: payload.password,
      role: payload.role,
      country: payload.country,
      city: payload.city,
      avatar_url: payload.avatarUrl,
      whatsapp_number: payload.whatsappNumber,
      account_type: payload.accountType || 'individual',
      display_as: payload.displayAs || 'company',
      business_name: payload.businessName,
      primary_field: payload.primaryField,
      offered_fields: payload.offeredFields,
      skills: payload.skills,
      social_links: payload.socialLinks,
    })
    return mapBackendAuth(data)
  },

  async loginWithGoogle(payload: {
    email: string
    fullName: string
    role?: UserRole
    avatarUrl?: string
    accessToken?: string
    createIfMissing?: boolean
  }): Promise<AuthResponse> {
    if (env.useMockData) {
      await delay(450)
      const user: User = {
        id: `usr-google-${Date.now()}`,
        fullName: payload.fullName,
        email: payload.email,
        role: payload.role ?? 'contributor',
        country: 'Ghana',
        city: 'Accra',
        avatarUrl: undefined,
        emailVerified: true,
        createdAt: new Date().toISOString(),
      }
      return {
        accessToken: 'mock-jwt-token-proof2pay',
        tokenType: 'bearer',
        user,
      }
    }
    const { data } = await apiClient.post<BackendTokenResponse>('/auth/google', {
      email: payload.email,
      full_name: payload.fullName,
      role: payload.role ?? 'contributor',
      access_token: payload.accessToken,
      create_if_missing: payload.createIfMissing ?? true,
    })
    return mapBackendAuth(data)
  },

  async switchDemoRole(role: UserRole): Promise<AuthResponse> {
    await delay(200)
    return {
      accessToken: 'mock-jwt-token-proof2pay',
      tokenType: 'bearer',
      user: MOCK_USERS[role],
    }
  },

  async requestPasswordReset(
    email: string
  ): Promise<{ message: string; reset_token?: string | null; email_dispatched?: boolean }> {
    if (env.useMockData) {
      await delay(400)
      return { message: `If an account exists for ${email}, a reset link has been sent.` }
    }
    const { data } = await apiClient.post<{
      message: string
      reset_token?: string | null
      email_dispatched?: boolean
    }>('/auth/forgot-password', { email })
    return data
  },

  async resendVerification(email: string): Promise<{ message: string }> {
    const { data } = await apiClient.post<{ message: string }>('/auth/resend-verification', { email })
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

  async sendWhatsAppCode(
    whatsappNumber: string
  ): Promise<{ sent: boolean; message: string; demoCode?: string }> {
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

  async verifyWhatsAppCode(
    whatsappNumber: string,
    code: string
  ): Promise<{ verified: boolean }> {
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

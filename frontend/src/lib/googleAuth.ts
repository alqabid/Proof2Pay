import { env } from '@/lib/env'

export interface GoogleAccountResult {
  email: string
  fullName: string
  avatarUrl?: string
  accessToken: string
}

interface GoogleTokenResponse {
  access_token?: string
  error?: string
  error_description?: string
}

interface GoogleOAuth2Api {
  initTokenClient: (config: {
    client_id: string
    scope: string
    prompt?: string
    callback: (response: GoogleTokenResponse) => void
    error_callback?: (error: { message?: string; type?: string }) => void
  }) => {
    requestAccessToken: (overrideConfig?: { prompt?: string }) => void
  }
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: GoogleOAuth2Api
      }
    }
  }
}

let gsiLoadPromise: Promise<void> | null = null

function loadGoogleIdentityScript(): Promise<void> {
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve()
  }
  if (gsiLoadPromise) {
    return gsiLoadPromise
  }

  gsiLoadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    )
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true })
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Sign-In')), {
        once: true,
      })
      return
    }

    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.defer = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Failed to load Google Sign-In script'))
    document.head.appendChild(script)
  })

  return gsiLoadPromise
}

export async function promptGoogleSignIn(): Promise<GoogleAccountResult> {
  if (!env.googleClientId) {
    throw new Error('Google Client ID is not configured.')
  }

  await loadGoogleIdentityScript()
  const oauth2 = window.google?.accounts?.oauth2
  if (!oauth2) {
    throw new Error('Google Sign-In is unavailable in this browser.')
  }

  const token = await new Promise<string>((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: env.googleClientId,
      scope: 'openid email profile',
      prompt: 'select_account',
      callback: (response) => {
        if (response.error || !response.access_token) {
          reject(new Error(response.error_description || response.error || 'Google sign-in cancelled'))
          return
        }
        resolve(response.access_token)
      },
      error_callback: (err) => {
        reject(new Error(err.message || 'Google sign-in popup was closed or blocked'))
      },
    })
    client.requestAccessToken({ prompt: 'select_account' })
  })

  const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!userInfoRes.ok) {
    throw new Error('Could not retrieve your Google profile.')
  }

  const profile = (await userInfoRes.json()) as {
    email?: string
    name?: string
    picture?: string
  }

  if (!profile.email) {
    throw new Error('Google account did not provide an email address.')
  }

  return {
    email: profile.email,
    fullName: profile.name || profile.email.split('@')[0],
    avatarUrl: profile.picture,
    accessToken: token,
  }
}

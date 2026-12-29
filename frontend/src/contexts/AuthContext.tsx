import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { authService } from '@/services/authService'
import type { LoginPayload, SignupPayload, User, UserRole } from '@/types'

interface AuthContextValue {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (payload: LoginPayload) => Promise<User>
  signup: (payload: SignupPayload) => Promise<User>
  loginWithGoogle: (payload: {
    email: string
    fullName: string
    role?: UserRole
    avatarUrl?: string
    accessToken?: string
    createIfMissing?: boolean
  }) => Promise<User>
  switchDemoRole: (role: UserRole) => Promise<User>
  updateUser: (patch: Partial<User>) => void
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

const USER_STORAGE_KEY = 'p2p_user'
const TOKEN_STORAGE_KEY = 'p2p_access_token'

function sanitizeAvatarUrl(url?: string): string | undefined {
  if (!url || url.toLowerCase().includes('googleusercontent.com')) return undefined
  return url
}

function getInitialUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY)
    const token = localStorage.getItem(TOKEN_STORAGE_KEY)
    if (!raw) return null
    if (!token) {
      localStorage.removeItem(USER_STORAGE_KEY)
      return null
    }
    const parsed = JSON.parse(raw) as User
    const cleanAvatar = sanitizeAvatarUrl(parsed.avatarUrl)
    if (cleanAvatar !== parsed.avatarUrl) {
      const cleaned = { ...parsed, avatarUrl: cleanAvatar }
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(cleaned))
      return cleaned
    }
    return parsed
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(getInitialUser)
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    const handleExpired = () => {
      localStorage.removeItem(USER_STORAGE_KEY)
      localStorage.removeItem(TOKEN_STORAGE_KEY)
      setUser(null)
    }
    window.addEventListener('p2p:session-expired', handleExpired)
    return () => window.removeEventListener('p2p:session-expired', handleExpired)
  }, [])

  const persistSession = (nextUser: User, token: string) => {
    const cleaned = { ...nextUser, avatarUrl: sanitizeAvatarUrl(nextUser.avatarUrl) }
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(cleaned))
    localStorage.setItem(TOKEN_STORAGE_KEY, token)
    setUser(cleaned)
  }

  const login = async (payload: LoginPayload) => {
    setIsLoading(true)
    try {
      const res = await authService.login(payload)
      persistSession(res.user, res.accessToken)
      return res.user
    } finally {
      setIsLoading(false)
    }
  }

  const signup = async (payload: SignupPayload) => {
    setIsLoading(true)
    try {
      const res = await authService.signup(payload)
      persistSession(res.user, res.accessToken)
      return res.user
    } finally {
      setIsLoading(false)
    }
  }

  const loginWithGoogle = async (payload: {
    email: string
    fullName: string
    role?: UserRole
    avatarUrl?: string
    accessToken?: string
    createIfMissing?: boolean
  }) => {
    setIsLoading(true)
    try {
      const res = await authService.loginWithGoogle(payload)
      persistSession(res.user, res.accessToken)
      return res.user
    } finally {
      setIsLoading(false)
    }
  }

  const switchDemoRole = async (role: UserRole) => {
    setIsLoading(true)
    try {
      const res = await authService.switchDemoRole(role)
      persistSession(res.user, res.accessToken)
      return res.user
    } finally {
      setIsLoading(false)
    }
  }

  const updateUser = (patch: Partial<User>) => {
    setUser((prev) => {
      if (!prev) return prev
      const next = { ...prev, ...patch }
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(next))
      return next
    })
  }

  const logout = () => {
    localStorage.removeItem(USER_STORAGE_KEY)
    localStorage.removeItem(TOKEN_STORAGE_KEY)
    setUser(null)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        login,
        signup,
        loginWithGoogle,
        switchDemoRole,
        updateUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return ctx
}

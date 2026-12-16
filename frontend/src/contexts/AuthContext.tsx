import { createContext, useContext, useState, type ReactNode } from 'react'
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

function getInitialUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY)
    return raw ? (JSON.parse(raw) as User) : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(getInitialUser)
  const [isLoading, setIsLoading] = useState(false)

  const persistSession = (nextUser: User, token: string) => {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(nextUser))
    localStorage.setItem(TOKEN_STORAGE_KEY, token)
    setUser(nextUser)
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

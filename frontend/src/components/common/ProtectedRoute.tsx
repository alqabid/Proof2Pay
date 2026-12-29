import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { buildLoginRedirectState } from '@/lib/authRedirect'
import type { UserRole } from '@/types'

interface ProtectedRouteProps {
  children: ReactNode
  allowedRole?: UserRole
}

export function ProtectedRoute({ children, allowedRole }: ProtectedRouteProps) {
  const { isAuthenticated, user } = useAuth()
  const location = useLocation()

  if (!isAuthenticated || !user) {
    const from = `${location.pathname}${location.search}${location.hash}`
    const reason =
      allowedRole === 'client'
        ? 'Sign in with a Business account to access this section.'
        : allowedRole === 'contributor'
          ? 'Sign in with a Talent account to access this section.'
          : 'Please sign in to continue.'
    return (
      <Navigate
        to="/login"
        state={buildLoginRedirectState(from, reason, allowedRole)}
        replace
      />
    )
  }

  if (allowedRole && user.role !== allowedRole) {
    const fallback = user.role === 'client' ? '/client/dashboard' : '/contributor/dashboard'
    return <Navigate to={fallback} replace />
  }

  return <>{children}</>
}

import { Navigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { buildLoginRedirectState } from '@/lib/authRedirect'

export function MessagesGatePage() {
  const { isAuthenticated, user } = useAuth()

  if (isAuthenticated && user) {
    return (
      <Navigate
        to={user.role === 'client' ? '/client/messages' : '/contributor/messages'}
        replace
      />
    )
  }

  return (
    <Navigate
      to="/login"
      state={buildLoginRedirectState(
        '/messages',
        'Sign in or create an account to open your Proof2Pay Messages inbox.'
      )}
      replace
    />
  )
}

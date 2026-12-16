import { MessageSquare, ArrowRight } from 'lucide-react'
import { Link, Navigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useAuth } from '@/contexts/AuthContext'

export function MessagesGatePage() {
  const { isAuthenticated, user } = useAuth()

  if (isAuthenticated && user) {
    return <Navigate to={user.role === 'client' ? '/client/messages' : '/contributor/messages'} replace />
  }

  return (
    <div className="min-h-screen bg-ivory pt-28 pb-20">
      <div className="mx-auto max-w-xl px-4 sm:px-6">
        <Card className="p-8 text-center">
          <CardContent className="space-y-4 p-0">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-forest-900 text-lime">
              <MessageSquare className="h-6 w-6" />
            </div>
            <h1 className="font-display text-2xl font-bold text-forest-950">
              Project &amp; Hiring Messages
            </h1>
            <p className="text-sm leading-relaxed text-forest-700">
              Sign in to message matched builders, discuss project milestones, review shortlisted job applicants, and track deliverable updates in one inbox.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link to="/login">
                <Button size="lg">
                  Sign In to Open Inbox
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/signup">
                <Button size="lg" variant="outline">
                  Create Account
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

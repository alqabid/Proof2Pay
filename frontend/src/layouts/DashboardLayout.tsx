import { useState } from 'react'
import {
  Award,
  Bell,
  Briefcase,
  CreditCard,
  FileText,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Search,
  Settings,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Logo } from '@/components/common/Logo'
import { MobileBottomNav } from '@/components/layout/MobileBottomNav'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/contexts/AuthContext'
import { useNotifications } from '@/hooks/useQueries'
import { AmbientBackdrop } from '@/layouts/PublicLayout'
import { cn } from '@/lib/utils'
import { communicationService } from '@/services/communicationService'

interface NavItem {
  to: string
  label: string
  icon: React.ComponentType<{ className?: string }>
}

interface NavGroup {
  section: string
  items: NavItem[]
}

function getClientNavGroups(): NavGroup[] {
  return [
    {
      section: 'Work & Hiring',
      items: [
        { to: '/client/dashboard', label: 'Overview', icon: LayoutDashboard },
        { to: '/client/ai-assistant', label: 'Post with AI', icon: FileText },
        { to: '/client/projects', label: 'My Posted Jobs', icon: FolderKanban },
        { to: '/hiring', label: 'Company Vacancies', icon: UserCheck },
      ],
    },
    {
      section: 'People & Chat',
      items: [
        { to: '/client/contributors', label: 'Matched Talent', icon: Users },
        { to: '/client/messages', label: 'Messages', icon: MessageSquare },
      ],
    },
    {
      section: 'Money & Account',
      items: [
        { to: '/client/payments', label: 'Payments & Escrow', icon: CreditCard },
        { to: '/client/settings', label: 'Account Settings', icon: Settings },
      ],
    },
  ]
}

function getContributorNavGroups(userId?: string): NavGroup[] {
  return [
    {
      section: 'Find & Track Work',
      items: [
        { to: '/contributor/dashboard', label: 'Overview', icon: LayoutDashboard },
        { to: '/opportunities', label: 'Project Jobs', icon: Search },
        { to: '/hiring', label: 'Company Vacancies', icon: Briefcase },
        { to: '/contributor/applications', label: 'My Applications', icon: FileText },
      ],
    },
    {
      section: 'Profile & Proof',
      items: [
        { to: userId ? `/contributors/${userId}` : '/contributor/settings', label: 'My Portfolio', icon: UserCheck },
        { to: '/proof-of-work', label: 'Proof of Work', icon: Award },
        { to: '/contributor/messages', label: 'Messages', icon: MessageSquare },
      ],
    },
    {
      section: 'Money & Account',
      items: [
        { to: '/contributor/earnings', label: 'Earnings', icon: Wallet },
        { to: '/contributor/settings', label: 'Profile Settings', icon: Settings },
      ],
    },
  ]
}

export function DashboardLayout() {
  const { user, logout } = useAuth()
  const { data: notifications } = useNotifications()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [readNotifIds, setReadNotifIds] = useState<string[]>([])

  const navGroups = user?.role === 'client' ? getClientNavGroups() : getContributorNavGroups(user?.id)
  const unreadCount =
    notifications?.filter((n) => !n.read && !readNotifIds.includes(n.id)).length ?? 0

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between px-4 py-6">
      <div>
        <div className="px-2 pb-5">
          <Logo tone="dark" />
        </div>

        <div className="mb-4 px-2">
          <Badge variant="dark">
            {user?.role === 'client' ? 'Business / Client' : 'Talent / Contributor'}
          </Badge>
        </div>

        <nav className="space-y-4">
          {navGroups.map((group) => (
            <div key={group.section} className="space-y-1">
              <p className="px-4 text-[10px] font-semibold uppercase tracking-[0.16em] text-forest-700/55">
                {group.section}
              </p>
              {group.items.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-full px-4 py-2 text-sm font-medium transition-all duration-200',
                        isActive
                          ? 'pill-glass-3d font-semibold text-lime'
                          : 'text-forest-800/75 hover:bg-forest-900/5 hover:text-forest-900'
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                )
              })}
            </div>
          ))}
        </nav>
      </div>

      <div className="border-t border-forest-900/10 pt-4">
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start text-xs text-forest-800/70"
          onClick={() => {
            logout()
            navigate('/')
          }}
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </Button>
      </div>
    </div>
  )

  return (
    <div className="relative isolate flex min-h-screen bg-transparent">
      <AmbientBackdrop />

      {/* Desktop frosted glass sidebar */}
      <aside className="glass no-scrollbar sticky top-0 hidden h-screen w-68 shrink-0 self-start overflow-y-auto rounded-none border-y-0 border-l-0 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile sidebar drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-forest-950/50 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="glass no-scrollbar relative z-10 h-full w-72 max-w-[85vw] overflow-y-auto rounded-r-[28px]">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="absolute right-3 top-4 rounded-full p-1.5 text-forest-700 hover:bg-forest-900/10"
              aria-label="Close sidebar"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass sticky top-0 z-30 flex h-16 items-center justify-between rounded-none border-x-0 border-t-0 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-full p-2 text-forest-800 hover:bg-forest-900/5 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2.5">
              {user?.avatarUrl && (
                <img
                  src={user.avatarUrl}
                  alt={user.fullName}
                  className="h-9 w-9 shrink-0 rounded-full border border-forest-900/15 object-cover object-top"
                />
              )}
              <div className="min-w-0">
                <p className="truncate font-display text-sm font-semibold text-forest-900">{user?.fullName}</p>
                <p className="truncate text-xs text-forest-700/65">
                  {user?.city}, {user?.country}
                </p>
              </div>
            </div>
          </div>

          <div className="relative flex items-center gap-3">
            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              className="relative rounded-full border border-forest-900/10 bg-white/70 p-2.5 text-forest-800 backdrop-blur transition hover:bg-white cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-lime text-[10px] font-bold text-forest-950">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="glass absolute right-0 top-12 z-50 w-[calc(100vw-2rem)] max-w-80 overflow-hidden rounded-2xl border border-forest-900/15 p-3 shadow-xl">
                <div className="mb-2 flex items-center justify-between px-1">
                  <p className="font-display text-xs font-semibold uppercase tracking-wider text-forest-900">
                    Notifications
                  </p>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setReadNotifIds((notifications ?? []).map((n) => n.id))
                        communicationService.markAllNotificationsRead().catch(() => {})
                      }}
                      className="cursor-pointer text-[11px] font-semibold text-forest-700 hover:text-forest-950"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-72 space-y-1.5 overflow-y-auto no-scrollbar">
                  {!notifications?.length ? (
                    <p className="px-2 py-4 text-center text-xs text-forest-700/65">
                      You&apos;re all caught up.
                    </p>
                  ) : (
                    notifications.map((n) => {
                      const isUnread = !n.read && !readNotifIds.includes(n.id)
                      return (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setReadNotifIds((prev) =>
                              prev.includes(n.id) ? prev : [...prev, n.id]
                            )
                            communicationService.markNotificationRead(n.id).catch(() => {})
                            setNotifOpen(false)
                          }}
                          className={cn(
                            'w-full cursor-pointer rounded-xl p-2.5 text-left transition',
                            isUnread ? 'bg-lime/20 hover:bg-lime/30' : 'hover:bg-forest-900/5'
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-forest-900">{n.title}</p>
                            {isUnread && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-lime-deep" />}
                          </div>
                          <p className="mt-0.5 text-[11px] leading-snug text-forest-700/80">
                            {n.message}
                          </p>
                        </button>
                      )
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 px-3.5 pt-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-8">
          <div className="mx-auto max-w-6xl animate-fade-in">
            <Outlet />
          </div>
        </main>
      </div>

      <MobileBottomNav onOpenMenu={() => setSidebarOpen(true)} />
    </div>
  )
}

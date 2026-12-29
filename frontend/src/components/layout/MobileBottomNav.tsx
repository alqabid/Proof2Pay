import {
  Briefcase,
  FileText,
  FolderKanban,
  LayoutDashboard,
  LogIn,
  Menu,
  MessageSquare,
  Search,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { cn } from '@/lib/utils'

interface MobileTab {
  to: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  primary?: boolean
  end?: boolean
}

const HIDDEN_PREFIXES = [
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
]

export function MobileBottomNav({ onOpenMenu }: { onOpenMenu?: () => void }) {
  const { isAuthenticated, user } = useAuth()
  const { pathname } = useLocation()

  if (
    pathname === '/' ||
    HIDDEN_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
  ) {
    return null
  }

  let tabs: MobileTab[]
  let showMoreButton = false

  if (isAuthenticated && user?.role === 'client') {
    tabs = [
      { to: '/client/dashboard', label: 'Home', icon: LayoutDashboard, end: true },
      { to: '/client/projects', label: 'My Jobs', icon: FolderKanban },
      { to: '/client/ai-assistant', label: 'Post AI', icon: FileText, primary: true },
      { to: '/client/messages', label: 'Chat', icon: MessageSquare },
    ]
    if (onOpenMenu) {
      showMoreButton = true
    } else {
      tabs.push({ to: '/client/settings', label: 'More', icon: Menu })
    }
  } else if (isAuthenticated && user?.role === 'contributor') {
    tabs = [
      { to: '/contributor/dashboard', label: 'Home', icon: LayoutDashboard, end: true },
      { to: '/opportunities', label: 'Jobs', icon: Search },
      { to: '/hiring', label: 'Vacancies', icon: Briefcase },
      { to: '/contributor/messages', label: 'Chat', icon: MessageSquare },
      {
        to: user.id ? `/contributors/${user.id}` : '/contributor/settings',
        label: 'Profile',
        icon: UserCheck,
      },
    ]
  } else {
    tabs = [
      { to: '/opportunities', label: 'Jobs', icon: Search },
      { to: '/hiring', label: 'Vacancies', icon: Briefcase },
      { to: '/post-project', label: 'Post AI', icon: Sparkles, primary: true },
      { to: '/talent', label: 'Talent', icon: Users },
      { to: '/login', label: 'Sign in', icon: LogIn },
    ]
  }

  return (
    <nav
      aria-label="Mobile navigation"
      className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-forest-900/10 bg-white/95 backdrop-blur-lg lg:hidden"
    >
      <div className="mx-auto grid h-16 max-w-lg grid-cols-5 items-center px-1.5">
        {tabs.map((tab) => {
          const Icon = tab.icon
          if (tab.primary) {
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                className="flex flex-col items-center justify-center gap-0.5"
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={cn(
                        'flex h-10 w-10 items-center justify-center rounded-full shadow-sm transition-transform active:scale-95',
                        isActive
                          ? 'bg-lime text-forest-950 ring-2 ring-forest-900/15'
                          : 'bg-forest-900 text-lime'
                      )}
                    >
                      <Icon className="h-[18px] w-[18px]" />
                    </span>
                    <span className="text-[10px] font-semibold leading-none text-forest-950">
                      {tab.label}
                    </span>
                  </>
                )}
              </NavLink>
            )
          }

          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className="flex flex-col items-center justify-center gap-1 py-1"
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cn(
                      'flex h-7 w-11 items-center justify-center rounded-full transition-colors',
                      isActive ? 'bg-forest-900 text-lime' : 'text-forest-700/75'
                    )}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <span
                    className={cn(
                      'max-w-full truncate text-[10px] leading-none',
                      isActive ? 'font-semibold text-forest-950' : 'font-medium text-forest-700/70'
                    )}
                  >
                    {tab.label}
                  </span>
                </>
              )}
            </NavLink>
          )
        })}

        {showMoreButton && onOpenMenu && (
          <button
            type="button"
            onClick={onOpenMenu}
            className="flex cursor-pointer flex-col items-center justify-center gap-1 py-1 text-forest-700/75"
          >
            <span className="flex h-7 w-11 items-center justify-center rounded-full">
              <Menu className="h-[18px] w-[18px]" />
            </span>
            <span className="text-[10px] font-medium leading-none text-forest-700/70">More</span>
          </button>
        )}
      </div>
    </nav>
  )
}

import { useEffect, useState } from 'react'
import { ArrowUpRight, ChevronDown, Menu, MessageSquare, Search, X } from 'lucide-react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Logo } from '@/components/common/Logo'
import { useAuth } from '@/contexts/AuthContext'
import { cn } from '@/lib/utils'

const guestLinks = [
  { to: '/opportunities', label: 'Find Work' },
  { to: '/hiring', label: 'Vacancies' },
  { to: '/talent', label: 'Talent' },
  { to: '/proof-of-work', label: 'Proof of Work' },
  { to: '/post-project', label: 'Post with AI' },
]

function getRoleLinks(role?: 'client' | 'contributor', userId?: string) {
  if (role === 'client') {
    return [
      { to: '/client/dashboard', label: 'Dashboard' },
      { to: '/client/ai-assistant', label: 'Post with AI' },
      { to: '/client/projects', label: 'My Jobs' },
      { to: '/hiring', label: 'Vacancies' },
      { to: '/talent', label: 'Talent' },
    ]
  }
  if (role === 'contributor') {
    return [
      { to: '/contributor/dashboard', label: 'Dashboard' },
      { to: '/opportunities', label: 'Find Jobs' },
      { to: '/hiring', label: 'Vacancies' },
      { to: userId ? `/contributors/${userId}` : '/contributor/settings', label: 'My Portfolio' },
      { to: '/proof-of-work', label: 'Proof of Work' },
    ]
  }
  return guestLinks
}

/**
 * Clean white top-locked navigation bar with Proof2Pay's forest + lime brand accents.
 */
export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [hireMenuOpen, setHireMenuOpen] = useState(false)
  const { isAuthenticated, user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    setMobileOpen(false)
    setHireMenuOpen(false)
  }, [location.pathname])

  const navLinks = isAuthenticated && user ? getRoleLinks(user.role, user.id) : guestLinks
  const dashboardPath = user?.role === 'client' ? '/client/dashboard' : '/contributor/dashboard'
  const messagesPath =
    user?.role === 'client'
      ? '/client/messages'
      : user?.role === 'contributor'
        ? '/contributor/messages'
        : '/messages'

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-forest-900/10 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between px-4 sm:px-8">
        <div className="flex items-center gap-8">
          <Logo tone="dark" />

          {/* Desktop clean text links */}
          <nav className="hidden items-center gap-1 lg:flex">
            {!isAuthenticated && (
              <div
                className="relative"
                onMouseEnter={() => setHireMenuOpen(true)}
                onMouseLeave={() => setHireMenuOpen(false)}
              >
                <button
                  type="button"
                  onClick={() => setHireMenuOpen((p) => !p)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full px-3.5 py-2 text-[13.5px] font-medium text-forest-900/80 transition hover:bg-sand hover:text-forest-950"
                >
                  Hire Talent
                  <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                </button>
                {hireMenuOpen && (
                  <div className="absolute left-0 top-full pt-1.5">
                    <div className="w-56 rounded-2xl border border-forest-900/10 bg-white p-2 shadow-lg">
                      <Link
                        to="/post-project"
                        className="block rounded-xl px-3.5 py-2.5 text-xs font-semibold text-forest-950 transition hover:bg-sand"
                      >
                        Post a Job with AI
                        <span className="mt-0.5 block font-normal text-forest-700/70">
                          Split needs into specialist briefs
                        </span>
                      </Link>
                      <Link
                        to="/hiring"
                        className="block rounded-xl px-3.5 py-2.5 text-xs font-semibold text-forest-950 transition hover:bg-sand"
                      >
                        Post a Company Vacancy
                        <span className="mt-0.5 block font-normal text-forest-700/70">
                          Hire full-time or contract roles
                        </span>
                      </Link>
                      <Link
                        to="/talent"
                        className="block rounded-xl px-3.5 py-2.5 text-xs font-semibold text-forest-950 transition hover:bg-sand"
                      >
                        Browse Verified Talent
                        <span className="mt-0.5 block font-normal text-forest-700/70">
                          Ranked by real Proof of Work
                        </span>
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            )}

            {navLinks
              .filter((l) => isAuthenticated || (l.to !== '/post-project' && l.to !== '/talent'))
              .map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.to === '/'}
                  className={({ isActive }) =>
                    cn(
                      'rounded-full px-3.5 py-2 text-[13.5px] font-medium transition',
                      isActive
                        ? 'bg-sand font-semibold text-forest-950'
                        : 'text-forest-900/80 hover:bg-sand/60 hover:text-forest-950'
                    )
                  }
                >
                  {link.label}
                </NavLink>
              ))}
          </nav>
        </div>

        {/* Right actions */}
        <div className="hidden items-center gap-2.5 lg:flex">
          {(!isAuthenticated || user?.role === 'contributor') && (
            <button
              type="button"
              onClick={() => navigate('/opportunities')}
              aria-label="Search jobs"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-forest-800 transition hover:bg-sand hover:text-forest-950"
            >
              <Search className="h-4 w-4" />
            </button>
          )}

          {isAuthenticated && user ? (
            <>
              <Link
                to={messagesPath}
                aria-label="Messages"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-forest-900/12 bg-white px-3.5 text-[13px] font-medium text-forest-900 transition hover:bg-sand"
              >
                <MessageSquare className="h-4 w-4" />
                <span>Messages</span>
              </Link>
              <button
                type="button"
                onClick={logout}
                className="cursor-pointer rounded-full px-3 py-2 text-[13px] font-medium text-forest-800/80 transition hover:text-forest-950"
              >
                Sign out
              </button>
              <Link
                to={dashboardPath}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-forest-900 pl-4 pr-2 text-[13px] font-semibold text-lime transition hover:bg-forest-800"
              >
                <span>{user.role === 'client' ? 'Business Hub' : 'Talent Hub'}</span>
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-lime text-forest-950">
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-full px-3.5 py-2 text-[13.5px] font-medium text-forest-900 transition hover:bg-sand"
              >
                Sign in
              </Link>
              <Link
                to="/signup"
                className="inline-flex h-10 items-center gap-2 rounded-full bg-forest-900 px-5 text-[13.5px] font-semibold text-lime transition hover:bg-forest-800"
              >
                Get started
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-forest-900/12 bg-white text-forest-900 lg:hidden"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile clean white drawer */}
      <div
        className={cn(
          'overflow-hidden border-t border-forest-900/10 bg-white transition-all duration-300 lg:hidden',
          mobileOpen ? 'max-h-[560px] opacity-100' : 'pointer-events-none max-h-0 border-t-0 opacity-0'
        )}
      >
        <div className="flex flex-col gap-1 p-4">
          {navLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              className={({ isActive }) =>
                cn(
                  'flex items-center justify-between rounded-2xl px-4 py-3 font-display text-base font-medium transition',
                  isActive ? 'bg-sand font-semibold text-forest-950' : 'text-forest-800 hover:bg-sand/60'
                )
              }
            >
              {link.label}
              <ArrowUpRight className="h-4 w-4 opacity-50" />
            </NavLink>
          ))}
          {isAuthenticated && (
            <Link
              to={messagesPath}
              className="flex items-center justify-between rounded-2xl px-4 py-3 font-display text-base font-medium text-forest-800 transition hover:bg-sand/60"
            >
              Messages
              <MessageSquare className="h-4 w-4 opacity-70" />
            </Link>
          )}
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-forest-900/10 pt-4">
            {isAuthenticated ? (
              <>
                <button
                  type="button"
                  onClick={logout}
                  className="cursor-pointer rounded-full border border-forest-900/15 py-2.5 text-sm font-medium text-forest-900"
                >
                  Sign out
                </button>
                <Link
                  to={dashboardPath}
                  className="rounded-full bg-forest-900 py-2.5 text-center text-sm font-semibold text-lime"
                >
                  {user?.role === 'client' ? 'Business Hub' : 'Talent Hub'}
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-full border border-forest-900/15 py-2.5 text-center text-sm font-medium text-forest-900"
                >
                  Sign in
                </Link>
                <Link
                  to="/signup"
                  className="rounded-full bg-forest-900 py-2.5 text-center text-sm font-semibold text-lime"
                >
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}

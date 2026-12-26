import { useEffect, useState } from 'react'
import { ArrowUpRight, Menu, MessageSquare, Search, X } from 'lucide-react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Logo } from '@/components/common/Logo'
import { useAuth } from '@/contexts/AuthContext'
import { cn } from '@/lib/utils'

const guestLinks = [
  { to: '/', label: 'Home' },
  { to: '/opportunities', label: 'Jobs' },
  { to: '/hiring', label: 'Vacancies' },
  { to: '/proof-of-work', label: 'Proof of Work' },
  { to: '/talent', label: 'Talent' },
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
 * Title bar blends cleanly into the page at the top (no glass box),
 * then morphs into a dark, shadowed, gently flowing liquid-glass bar on scroll.
 * Avoids stacking glass-inside-glass.
 */
export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const { isAuthenticated, user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  const navLinks = isAuthenticated && user ? getRoleLinks(user.role, user.id) : guestLinks
  const dashboardPath = user?.role === 'client' ? '/client/dashboard' : '/contributor/dashboard'
  const messagesPath = user?.role === 'client' ? '/client/messages' : user?.role === 'contributor' ? '/contributor/messages' : '/messages'

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50 transition-all duration-300',
        scrolled ? 'px-0 pt-0' : 'px-3 pt-3 sm:px-5 sm:pt-4'
      )}
    >
      <div
        className={cn(
          'flex items-center justify-between transition-all duration-300',
          scrolled
            ? 'liquid-glass h-14 w-full rounded-none border-x-0 border-t-0 px-5 sm:px-10'
            : 'mx-auto mt-2 h-16 max-w-[1340px] rounded-full border border-white/10 bg-forest-950/60 px-5 backdrop-blur-md sm:px-6'
        )}
      >
        <div
          className={cn(
            'flex w-full items-center justify-between',
            scrolled && 'mx-auto max-w-[1340px]'
          )}
        >
        <Logo tone="light" />

        {/* Clean inline links (no nested glass box) */}
        <nav className="hidden items-center gap-1 lg:flex">
          {navLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              className={({ isActive }) =>
                cn(
                  'relative rounded-full px-4 py-1.5 text-[13.5px] font-medium transition-all duration-300',
                  isActive
                    ? 'bg-white/14 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                    : 'text-white/70 hover:text-white'
                )
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 lg:flex">
          {(!isAuthenticated || user?.role === 'contributor') && (
            <button
              type="button"
              onClick={() => navigate('/opportunities')}
              aria-label="Search jobs"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-black/20 text-white/85 transition hover:border-white/30 hover:bg-black/35 hover:text-white"
            >
              <Search className="h-4 w-4" />
            </button>
          )}

          {isAuthenticated && user ? (
            <>
              <Link
                to={messagesPath}
                aria-label="Messages"
                title="Messages"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/15 bg-black/20 px-3 text-[13px] font-medium text-white/85 transition hover:border-white/30 hover:bg-black/35 hover:text-white"
              >
                <MessageSquare className="h-4 w-4" />
                <span>Messages</span>
              </Link>
              <button
                type="button"
                onClick={logout}
                className="cursor-pointer rounded-full px-3.5 py-2 text-[13px] font-medium text-white/75 transition hover:text-white"
              >
                Sign out
              </button>
              <Link
                to={dashboardPath}
                className="pill-lime-glass-3d group inline-flex h-10 items-center gap-2 rounded-full pl-5 pr-1.5 text-[13px] font-semibold text-forest-950 transition hover:brightness-105"
              >
                {user.role === 'client' ? 'Business Hub' : 'Talent Hub'}
                <span className="pill-glass-3d flex h-7 w-7 items-center justify-center rounded-full text-lime transition-transform duration-300 group-hover:rotate-45">
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-full px-3.5 py-2 text-[13px] font-medium text-white/80 transition hover:text-white"
              >
                Sign in
              </Link>
              <Link
                to="/signup"
                className="pill-lime-glass-3d group inline-flex h-10 items-center gap-2 rounded-full pl-5 pr-1.5 text-[13px] font-semibold text-forest-950 transition hover:brightness-105"
              >
                Get started
                <span className="pill-glass-3d flex h-7 w-7 items-center justify-center rounded-full text-lime transition-transform duration-300 group-hover:rotate-45">
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-black/25 text-white lg:hidden"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
        </div>
      </div>

      {/* Mobile dark liquid-glass drawer */}
      <div
        className={cn(
          'mx-auto mt-2 max-w-[1340px] origin-top overflow-hidden rounded-[28px] transition-all duration-500 lg:hidden',
          mobileOpen ? 'liquid-glass max-h-[560px] opacity-100' : 'pointer-events-none max-h-0 opacity-0'
        )}
      >
        <div className="flex flex-col gap-1 p-4">
          {navLinks.map((link, i) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              style={{ transitionDelay: `${i * 40}ms` }}
              className={({ isActive }) =>
                cn(
                  'flex items-center justify-between rounded-2xl px-4 py-3 font-display text-lg font-medium transition',
                  isActive ? 'bg-white/12 text-lime' : 'text-white/85 hover:bg-white/5'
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
              className="flex items-center justify-between rounded-2xl px-4 py-3 font-display text-lg font-medium text-white/85 transition hover:bg-white/5"
            >
              Messages
              <MessageSquare className="h-4 w-4 opacity-70" />
            </Link>
          )}
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/10 pt-4">
            {isAuthenticated ? (
              <>
                <button
                  type="button"
                  onClick={logout}
                  className="cursor-pointer rounded-full border border-white/20 py-3 text-sm font-medium text-white"
                >
                  Sign out
                </button>
                <Link
                  to={dashboardPath}
                  className="rounded-full bg-lime py-3 text-center text-sm font-semibold text-forest-950"
                >
                  Dashboard
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-full border border-white/20 py-3 text-center text-sm font-medium text-white"
                >
                  Sign in
                </Link>
                <Link
                  to="/signup"
                  className="rounded-full bg-lime py-3 text-center text-sm font-semibold text-forest-950"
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

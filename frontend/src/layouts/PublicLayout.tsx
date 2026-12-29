import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { BackgroundRings } from '@/components/common/BackgroundRings'
import { Footer } from '@/components/layout/Footer'
import { MobileBottomNav } from '@/components/layout/MobileBottomNav'
import { Navbar } from '@/components/layout/Navbar'
import { cn } from '@/lib/utils'

export function AmbientBackdrop() {
  return <BackgroundRings />
}

export function PublicLayout() {
  const { pathname } = useLocation()
  const isHome = pathname === '/'

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [pathname])

  return (
    <div
      className={cn(
        'relative isolate flex min-h-screen flex-col bg-transparent',
        !isHome && 'pb-20 lg:pb-0'
      )}
    >
      <BackgroundRings />
      <Navbar />
      <main key={pathname} className="w-full min-w-0 flex-1 overflow-x-clip animate-fade-in">
        <Outlet />
      </main>
      <Footer />
      {!isHome && <MobileBottomNav />}
    </div>
  )
}

import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { BackgroundRings } from '@/components/common/BackgroundRings'
import { Footer } from '@/components/layout/Footer'
import { Navbar } from '@/components/layout/Navbar'

export function AmbientBackdrop() {
  return <BackgroundRings />
}

export function PublicLayout() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [pathname])

  return (
    <div className="relative isolate flex min-h-screen flex-col bg-transparent">
      <BackgroundRings />
      <Navbar />
      <main key={pathname} className="flex-1 animate-fade-in">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}

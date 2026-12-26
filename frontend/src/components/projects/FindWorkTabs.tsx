import { Briefcase, FolderKanban } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { cn } from '@/lib/utils'

/**
 * Unified switcher between scoped Project Gigs (/opportunities) and
 * ongoing Company Vacancies (/hiring) so users navigate by intent.
 */
export function FindWorkTabs() {
  const { pathname } = useLocation()
  const isHiring = pathname.startsWith('/hiring')

  return (
    <div className="mb-6 inline-flex rounded-full border border-forest-900/10 bg-white p-1 shadow-xs">
      <Link
        to="/opportunities"
        className={cn(
          'inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition',
          !isHiring
            ? 'bg-forest-900 text-lime'
            : 'text-forest-800/70 hover:text-forest-900'
        )}
      >
        <FolderKanban className="h-3.5 w-3.5" />
        Project Gigs
      </Link>
      <Link
        to="/hiring"
        className={cn(
          'inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition',
          isHiring
            ? 'bg-forest-900 text-lime'
            : 'text-forest-800/70 hover:text-forest-900'
        )}
      >
        <Briefcase className="h-3.5 w-3.5" />
        Company Vacancies
      </Link>
    </div>
  )
}

import type { LucideIcon } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'

interface StatCardProps {
  title: string
  value: string | number
  subtitle?: string
  icon: LucideIcon
  tone?: 'emerald' | 'amber' | 'slate'
}

export function StatCard({ title, value, subtitle, icon: Icon, tone = 'emerald' }: StatCardProps) {
  const toneClasses = {
    emerald: 'bg-lime/25 text-forest-900',
    amber: 'bg-ochre/20 text-[#8a5a10]',
    slate: 'bg-forest-900/10 text-forest-900',
  }

  return (
    <Card className="lift">
      <CardContent className="flex items-start justify-between gap-2 p-3.5 sm:p-5">
        <div className="min-w-0">
          <p className="truncate text-[10px] font-semibold uppercase tracking-[0.1em] text-forest-700/60 sm:text-[11px] sm:tracking-[0.14em]">
            {title}
          </p>
          <p className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-forest-900 sm:mt-2 sm:text-3xl">
            {value}
          </p>
          {subtitle && <p className="mt-0.5 line-clamp-1 text-[11px] text-forest-700/65 sm:mt-1 sm:text-xs">{subtitle}</p>}
        </div>
        <div className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:h-11 sm:w-11 sm:rounded-2xl', toneClasses[tone])}>
          <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
        </div>
      </CardContent>
    </Card>
  )
}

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
      <CardContent className="flex items-start justify-between p-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-forest-700/60">
            {title}
          </p>
          <p className="mt-2 font-display text-3xl font-semibold tracking-tight text-forest-900">
            {value}
          </p>
          {subtitle && <p className="mt-1 text-xs text-forest-700/65">{subtitle}</p>}
        </div>
        <div className={cn('flex h-11 w-11 items-center justify-center rounded-2xl', toneClasses[tone])}>
          <Icon className="h-5 w-5" />
        </div>
      </CardContent>
    </Card>
  )
}

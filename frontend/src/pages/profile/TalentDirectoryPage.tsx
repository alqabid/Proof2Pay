import { useMemo, useState } from 'react'
import { Award, CheckCircle2, MapPin, Search, Star } from 'lucide-react'
import { Link } from 'react-router-dom'
import heroConsultationImg from '@/assets/hero-consultation.jpg'
import { PageHeroHeader } from '@/components/common/PageHeroHeader'
import { ErrorState, LoadingState } from '@/components/common/StateFeedback'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { MOCK_CONTRIBUTORS } from '@/data/mockData'
import { useContributors } from '@/hooks/useQueries'

export function TalentDirectoryPage() {
  const { data: contributors, isLoading, isError, refetch } = useContributors()
  const [query, setQuery] = useState('')
  const [countryFilter, setCountryFilter] = useState('All')

  const directory = useMemo(
    () => (contributors && contributors.length > 0 ? contributors : MOCK_CONTRIBUTORS),
    [contributors],
  )

  const countries = useMemo(
    () => ['All', ...Array.from(new Set(directory.map((c) => c.country).filter(Boolean)))],
    [directory],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return directory.filter((c) => {
      if (countryFilter !== 'All' && c.country !== countryFilter) return false
      if (!q) return true
      return (
        c.fullName.toLowerCase().includes(q) ||
        c.headline.toLowerCase().includes(q) ||
        c.skills.some((s) => s.toLowerCase().includes(q)) ||
        c.city.toLowerCase().includes(q)
      )
    })
  }, [directory, query, countryFilter])

  return (
    <div className="pb-20">
      <PageHeroHeader
        badge="Pan-African Verified Talent"
        title="Hire builders,"
        highlight="verified by work."
        description="Browse skilled developers, designers, marketers, and operations talent across Africa. Direct contact details stay protected until you sign in."
        image={heroConsultationImg}
        imageAlt="African creative and technical talent collaborating"
        footer={
          <div className="grid gap-3 md:grid-cols-[2fr_1fr]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-forest-700" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by skill, role, name, or city..."
                className="h-11 rounded-full border-white/30 bg-white/95 pl-11 text-sm text-forest-900"
              />
            </div>
            <select
              aria-label="Filter by country"
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
              className="select-pill h-11 w-full rounded-full border border-white/30 bg-white/95 pl-4 text-sm font-medium text-forest-900 focus:border-lime focus:outline-none"
            >
              {countries.map((c) => (
                <option key={c} value={c}>
                  {c === 'All' ? 'All Countries' : c}
                </option>
              ))}
            </select>
          </div>
        }
      />

      <div className="mx-auto max-w-[1300px] px-4 pt-10 sm:px-6">
        {isLoading ? (
          <LoadingState label="Loading Pan-African talent..." />
        ) : isError ? (
          <ErrorState onRetry={() => refetch()} />
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((person) => (
              <Card key={person.id} className="flex flex-col justify-between overflow-hidden">
                <CardContent className="space-y-4 p-6">
                  <div className="flex items-start gap-4">
                    {person.avatarUrl ? (
                      <img
                        src={person.avatarUrl}
                        alt={person.fullName}
                        className="h-16 w-16 shrink-0 rounded-2xl object-cover object-top ring-2 ring-forest-900/10"
                      />
                    ) : (
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-forest-900 font-display text-lg font-bold text-lime">
                        {person.fullName
                          .split(' ')
                          .slice(0, 2)
                          .map((n) => n[0])
                          .join('')}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate font-display text-lg font-semibold text-forest-950">
                        {person.fullName}
                      </h2>
                      <p className="line-clamp-2 text-xs font-medium text-forest-700">
                        {person.headline}
                      </p>
                      <p className="mt-1 inline-flex items-center gap-1 text-xs text-forest-600">
                        <MapPin className="h-3.5 w-3.5" />
                        {person.city}, {person.country}
                      </p>
                    </div>
                  </div>

                  {person.bio?.trim() && (
                    <p className="line-clamp-3 text-sm leading-relaxed text-forest-800">{person.bio}</p>
                  )}

                  <div className="flex flex-wrap gap-1.5">
                    {person.skills.slice(0, 4).map((skill) => (
                      <Badge key={skill} variant="outline" className="text-xs">
                        {skill}
                      </Badge>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-forest-900/10 pt-4 text-xs text-forest-700">
                    <span className="inline-flex items-center gap-1 font-semibold text-forest-900">
                      <Award className="h-3.5 w-3.5 text-forest-700" />
                      {person.proofOfWork.length} Verified PoW
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5 text-forest-700" />
                      {person.completedProjectsCount} Projects
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-forest-900">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {person.availability === 'available' ? 'Available' : 'Limited'}
                    </span>
                  </div>

                  <Link to={`/contributors/${person.id}`} className="block">
                    <Button variant="outline" className="w-full">
                      View Verified Profile
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

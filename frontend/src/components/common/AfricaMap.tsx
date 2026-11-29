import { useMemo, useState } from 'react'
import { cn } from '@/lib/utils'

/* Simplified outline of mainland Africa + Madagascar as [lon, lat]. Rendered as a dot matrix,
   so small inaccuracies disappear into the grid. */
const MAINLAND: Array<[number, number]> = [
  [-5.9, 35.8], [-1, 35.1], [3, 36.8], [10.2, 37.2], [11, 35.2], [10.2, 33.8], [15.3, 32.3],
  [19.9, 30.9], [20.1, 32.1], [23, 32.6], [25.1, 31.6], [29.9, 31.2], [32.3, 31.3], [32.6, 29.9],
  [33.9, 26.6], [35.6, 23.9], [37.2, 21], [38.6, 18], [39.7, 15.5], [43.3, 12.5], [44.6, 10.4],
  [51.2, 11.8], [51, 10.4], [49.8, 6.5], [47.9, 4.3], [45.3, 2], [42.5, -0.5], [40.1, -3.3],
  [39.3, -6.8], [40.4, -10.5], [40.6, -14.5], [40, -16.4], [36.8, -18], [35.3, -21.5], [35.5, -24],
  [32.9, -25.9], [32.6, -28.5], [30.9, -30.5], [27.9, -33], [25.6, -33.9], [22.1, -34.2],
  [20, -34.8], [18.4, -34.2], [18.2, -31.6], [16.5, -28.6], [15.2, -26.7], [14.5, -22.9],
  [13.2, -20], [11.8, -17.2], [12.2, -14.2], [13.6, -11.5], [13.2, -8.8], [12.3, -6.1],
  [11.9, -4.8], [9.4, -0.7], [9.8, 2.3], [9.6, 4], [8.5, 4.5], [6, 4.3], [4.4, 6.4], [2.4, 6.35],
  [-0.2, 5.5], [-2, 4.75], [-4, 5.25], [-7.5, 4.4], [-9.3, 5.5], [-11.5, 6.9], [-13.3, 8.5],
  [-15, 10.9], [-16.7, 12.4], [-17.5, 14.7], [-16.5, 16.4], [-16.1, 19], [-17, 21], [-14.9, 24.5],
  [-13, 27.5], [-9.8, 29.9], [-9.5, 32.5], [-6.8, 34],
]
const MADAGASCAR: Array<[number, number]> = [
  [49.3, -12], [50.4, -15.5], [49.8, -17.5], [47.1, -24.9], [45.1, -25.5], [43.7, -23],
  [44.2, -19.5], [44.4, -16.2], [47, -15.6], [48.7, -13.4],
]

export interface MapCity {
  name: string
  country: string
  lon: number
  lat: number
  note?: string
}

export const AFRICA_CITIES: MapCity[] = [
  { name: 'Accra', country: 'Ghana', lon: -0.19, lat: 5.6, note: 'West Africa · pastry shops to fintech' },
  { name: 'Kumasi', country: 'Ghana', lon: -1.62, lat: 6.69, note: 'Artisans & family businesses' },
  { name: 'Lagos', country: 'Nigeria', lon: 3.38, lat: 6.52, note: 'West Africa · brand studios & e-commerce' },
  { name: 'Abidjan', country: "Côte d'Ivoire", lon: -4.0, lat: 5.36, note: 'Francophone West · retail & logistics' },
  { name: 'Dakar', country: 'Senegal', lon: -17.45, lat: 14.7, note: 'West Africa · creative agencies' },
  { name: 'Kinshasa', country: 'DR Congo', lon: 15.32, lat: -4.32, note: 'Central Africa · commerce & digital talent' },
  { name: 'Douala', country: 'Cameroon', lon: 9.7, lat: 4.05, note: 'Central Africa · trade & tech' },
  { name: 'Nairobi', country: 'Kenya', lon: 36.82, lat: -1.29, note: 'East Africa · product & data talent' },
  { name: 'Kampala', country: 'Uganda', lon: 32.58, lat: 0.35, note: 'East Africa · agri-business & co-ops' },
  { name: 'Kigali', country: 'Rwanda', lon: 30.06, lat: -1.95, note: 'East Africa · hospitality & tourism' },
  { name: 'Dar es Salaam', country: 'Tanzania', lon: 39.28, lat: -6.8, note: 'East Africa · trade & import SMEs' },
  { name: 'Addis Ababa', country: 'Ethiopia', lon: 38.75, lat: 9.0, note: 'Horn of Africa · coffee & manufacturing' },
  { name: 'Johannesburg', country: 'South Africa', lon: 28.05, lat: -26.2, note: 'Southern Africa · professional services' },
  { name: 'Cape Town', country: 'South Africa', lon: 18.42, lat: -33.92, note: 'Southern Africa · design & tourism' },
  { name: 'Lusaka', country: 'Zambia', lon: 28.28, lat: -15.42, note: 'Southern Africa · growing SMEs' },
  { name: 'Cairo', country: 'Egypt', lon: 31.24, lat: 30.04, note: 'North Africa · engineering & tech' },
  { name: 'Casablanca', country: 'Morocco', lon: -7.6, lat: 33.57, note: 'North Africa · manufacturing & retail' },
]

const MAP_LABEL_CARDS: Record<
  string,
  { title: string; dx: number; dy: number }
> = {
  Casablanca: { title: 'Morocco · North', dx: 14, dy: -16 },
  Cairo: { title: 'Egypt · Cairo', dx: -136, dy: -28 },
  Dakar: { title: 'Senegal · Dakar', dx: 12, dy: -26 },
  Accra: { title: 'Ghana · Accra', dx: -158, dy: 14 },
  Lagos: { title: 'Nigeria · Lagos', dx: 14, dy: -28 },
  Kinshasa: { title: 'DR Congo · Central', dx: -168, dy: 12 },
  'Addis Ababa': { title: 'Ethiopia · Horn', dx: -156, dy: -30 },
  Nairobi: { title: 'Kenya · Nairobi', dx: 14, dy: -16 },
  Kigali: { title: 'Rwanda · Kigali', dx: -146, dy: 16 },
  Johannesburg: { title: 'South Africa', dx: -124, dy: -28 },
}
const LON0 = -20
const LAT0 = 38
const SCALE = 10 // px per degree
const W = 75 * SCALE
const H = 74 * SCALE

const project = (lon: number, lat: number) => ({ x: (lon - LON0) * SCALE, y: (LAT0 - lat) * SCALE })

function inside(lon: number, lat: number, poly: Array<[number, number]>) {
  let hit = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]
    const [xj, yj] = poly[j]
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) hit = !hit
  }
  return hit
}

interface AfricaMapProps {
  className?: string
  tone?: 'dark' | 'light'
  step?: number
  hub?: string
  showLabels?: boolean
  showArcs?: boolean
  interactive?: boolean
}

/** Animated dot-matrix map of Africa with pulsing city hubs and optional connection arcs. */
export function AfricaMap({
  className,
  tone = 'dark',
  step = 1.6,
  hub = 'Accra',
  showLabels = true,
  showArcs = true,
  interactive = true,
}: AfricaMapProps) {
  const [active, setActive] = useState<MapCity | null>(null)

  const dots = useMemo(() => {
    const out: Array<{ x: number; y: number; d: number }> = []
    for (let lat = LAT0; lat > -36; lat -= step) {
      for (let lon = LON0; lon < 55; lon += step) {
        if (inside(lon, lat, MAINLAND) || inside(lon, lat, MADAGASCAR)) {
          const p = project(lon, lat)
          // distance-based shading from the hub for depth
          out.push({ ...p, d: Math.hypot(lon - 0, lat - 6) })
        }
      }
    }
    return out
  }, [step])

  const hubCity = AFRICA_CITIES.find((c) => c.name === hub) ?? AFRICA_CITIES[0]
  const h = project(hubCity.lon, hubCity.lat)
  const dotColor = tone === 'dark' ? '255,255,255' : '12,26,19'

  return (
    <div className={cn('relative', className)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full" role="img" aria-label="Map of Africa showing Proof2Pay's pan-African network">
        <defs>
          <linearGradient id="whiteGlass3d" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(255,255,255,0.97)" />
            <stop offset="55%" stopColor="rgba(241,245,242,0.92)" />
            <stop offset="100%" stopColor="rgba(220,227,222,0.95)" />
          </linearGradient>
          <linearGradient id="whiteGlassShine" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(255,255,255,0.98)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0)" />
          </linearGradient>
          <linearGradient id="darkGlass3d" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(18,39,28,0.94)" />
            <stop offset="55%" stopColor="rgba(7,17,12,0.96)" />
            <stop offset="100%" stopColor="rgba(12,26,19,0.94)" />
          </linearGradient>
          <filter id="pill3dShadow" x="-20%" y="-25%" width="140%" height="165%">
            <feDropShadow dx="0" dy="5" stdDeviation="4.5" floodColor="#07110c" floodOpacity="0.28" />
          </filter>
        </defs>
        {dots.map((p, i) => (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={step * 2.5}
            fill={
              tone === 'light'
                ? `rgba(10,16,13,${Math.max(0.55, 0.92 - p.d * 0.005)})`
                : `rgba(${dotColor},${Math.max(0.14, 0.32 - p.d * 0.004)})`
            }
          />
        ))}

        {showArcs &&
          AFRICA_CITIES.filter((c) => c.name !== hubCity.name).map((c, i) => {
            const p = project(c.lon, c.lat)
            const mx = (h.x + p.x) / 2
            const my = (h.y + p.y) / 2 - Math.hypot(p.x - h.x, p.y - h.y) * 0.28
            return (
              <path
                key={c.name}
                d={`M${h.x},${h.y} Q${mx},${my} ${p.x},${p.y}`}
                fill="none"
                stroke={tone === 'dark' ? 'rgba(255,255,255,0.34)' : 'rgba(12,26,19,0.25)'}
                strokeWidth={1.6}
                strokeLinecap="round"
                className="arc-draw"
                style={{ animationDelay: `${300 + i * 140}ms` }}
              />
            )
          })}

        {AFRICA_CITIES.map((c, i) => {
          const p = project(c.lon, c.lat)
          const isHub = c.name === hubCity.name
          const isHovered = active?.name === c.name
          return (
            <g
              key={c.name}
              className={cn(interactive && 'cursor-pointer')}
              onMouseEnter={() => interactive && setActive(c)}
              onMouseLeave={() => interactive && setActive(null)}
            >
              <circle
                cx={p.x}
                cy={p.y}
                r={isHub ? 15 : 10}
                fill="none"
                stroke={isHub ? '#e2a63b' : '#b4e628'}
                strokeWidth={2}
                opacity={0.75}
                className="animate-pulse-ring"
                style={{ transformOrigin: 'center', transformBox: 'fill-box', animationDelay: `${i * 180}ms` }}
              />
              <circle
                cx={p.x}
                cy={p.y}
                r={isHovered ? 10 : isHub ? 8 : 5.5}
                fill={isHub || isHovered ? '#e2a63b' : '#b4e628'}
                stroke={tone === 'dark' ? '#0c1a13' : '#fff'}
                strokeWidth={2.5}
                className="transition-all duration-200"
              />
              {showLabels && MAP_LABEL_CARDS[c.name] && (() => {
                const card = MAP_LABEL_CARDS[c.name]
                const cardW = card.title.length * 9.6 + 24
                const cardH = 30
                const rx = p.x + card.dx
                const ry = p.y + card.dy
                const cardBg = isHovered
                  ? '#b4e628'
                  : tone === 'light'
                    ? 'url(#whiteGlass3d)'
                    : 'url(#darkGlass3d)'
                const cardText = isHovered
                  ? '#07110c'
                  : tone === 'light'
                    ? '#0c1a13'
                    : '#ffffff'
                const cardStroke = isHovered
                  ? '#d9f39a'
                  : tone === 'light'
                    ? 'rgba(255,255,255,0.95)'
                    : 'rgba(180,230,40,0.28)'
                return (
                  <g filter="url(#pill3dShadow)">
                    <rect
                      x={rx}
                      y={ry}
                      width={cardW}
                      height={cardH}
                      rx={15}
                      fill={cardBg}
                      stroke={cardStroke}
                      strokeWidth={1.5}
                    />
                    {!isHovered && tone === 'light' && (
                      <rect
                        x={rx + 2}
                        y={ry + 1.5}
                        width={cardW - 4}
                        height={cardH * 0.48}
                        rx={13}
                        fill="url(#whiteGlassShine)"
                        pointerEvents="none"
                      />
                    )}
                    <text
                      x={rx + cardW / 2}
                      y={ry + 19.5}
                      textAnchor="middle"
                      fontSize={14}
                      fontWeight={700}
                      fontFamily="Inter, sans-serif"
                      fill={cardText}
                    >
                      {card.title}
                    </text>
                  </g>
                )
              })()}
            </g>
          )
        })}
      </svg>

      {active && (
        <div className="pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 animate-fade-up">
          <div className="rounded-2xl border border-forest-900/15 bg-sand px-4 py-2.5 text-center text-forest-950 shadow-xl">
            <p className="font-display text-sm font-semibold">
              {active.name}, <span className="text-forest-700/75">{active.country}</span>
            </p>
            {active.note && <p className="mt-0.5 text-[11px] font-medium text-forest-800">{active.note}</p>}
          </div>
        </div>
      )}
    </div>
  )
}

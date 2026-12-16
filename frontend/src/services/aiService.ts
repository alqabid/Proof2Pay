import { apiClient } from '@/lib/apiClient'
import { env } from '@/lib/env'
import type {
  AIProjectAnalysisResponse,
  BusinessAnalysisRequest,
  ClarificationSubmission,
} from '@/types'

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

interface BackendGeneratedProject {
  analysis_id: string
  original_request: string
  business_type: string
  identified_problem: string
  business_objective: string
  recommended_services: Array<{ service: string; priority?: string; reason?: string } | string>
  required_skills: string[]
  suggested_deliverables: string[]
  missing_information?: string[]
  project_ready: boolean
  project_title: string
  project_overview: string
  estimated_duration_weeks_min: number
  estimated_duration_weeks_max: number
  budget_estimate: {
    minimum?: number
    maximum?: number
    estimated_min?: number
    estimated_max?: number
    currency?: string
    confidence?: 'low' | 'medium' | 'high'
    pricing_note?: string
    note?: string
  }
  clarification_questions?: string[]
  assumptions?: string[]
  project_tracks?: Array<{
    track_id: string
    category: string
    title: string
    overview: string
    services: string[]
    required_skills: string[]
    deliverables: string[]
    budget_min: number
    budget_max: number
    duration_weeks: number
    why_separate: string
  }>
}

function mapBackendAnalysis(raw: BackendGeneratedProject): AIProjectAnalysisResponse {
  const services = (raw.recommended_services || []).map((s) =>
    typeof s === 'string' ? s : s.service
  )
  const deliverables = raw.suggested_deliverables || []
  const minWeeks = raw.estimated_duration_weeks_min ?? 2
  const maxWeeks = raw.estimated_duration_weeks_max ?? 4
  const milestones = (deliverables.length ? deliverables : ['Initial setup', 'Core delivery', 'Final review'])
    .slice(0, 3)
    .map((deliv, idx) => ({
      id: `ms-ai-${idx + 1}`,
      title: `Milestone ${idx + 1}: ${deliv.split(' ').slice(0, 4).join(' ')}`,
      description: deliv,
      deliverables: [deliv],
      estimatedDays: Math.max(4, Math.round((maxWeeks * 7) / Math.min(3, Math.max(1, deliverables.length)))),
    }))

  const b = raw.budget_estimate || {}
  return {
    analysisId: raw.analysis_id,
    originalRequest: raw.original_request,
    businessType: raw.business_type,
    identifiedProblem: raw.identified_problem,
    primaryObjective: raw.business_objective,
    projectTitle: raw.project_title,
    projectOverview: raw.project_overview,
    recommendedServices: services,
    requiredSkills: raw.required_skills || [],
    deliverables,
    suggestedMilestones: milestones,
    estimatedDuration: {
      minimumWeeks: minWeeks,
      maximumWeeks: maxWeeks,
    },
    budgetEstimate: {
      minimum: Number(b.minimum ?? b.estimated_min ?? 250),
      maximum: Number(b.maximum ?? b.estimated_max ?? 600),
      currency: b.currency || 'USD',
      confidence: b.confidence || 'medium',
      isIndicative: true,
      factors: [b.note || b.pricing_note || 'Indicative budget based on scope and regional rates.'],
    },
    requiresClarification: !raw.project_ready && (raw.clarification_questions?.length ?? 0) > 0,
    clarificationQuestions: raw.clarification_questions || [],
    assumptions: raw.assumptions || [],
    projectTracks: (raw.project_tracks || []).map((t) => ({
      trackId: t.track_id,
      category: t.category as AIProjectAnalysisResponse['projectTracks'] extends Array<infer U>
        ? U extends { category: infer C }
          ? C
          : never
        : never,
      title: t.title,
      overview: t.overview,
      services: t.services || [],
      requiredSkills: t.required_skills || [],
      deliverables: t.deliverables || [],
      budgetMin: Number(t.budget_min ?? 150),
      budgetMax: Number(t.budget_max ?? 400),
      durationWeeks: Number(t.duration_weeks ?? 3),
      whySeparate: t.why_separate,
    })),
  }
}

function buildLocalFallbackAnalysis(payload: BusinessAnalysisRequest): AIProjectAnalysisResponse {
  const raw = payload.description.trim()
  const lower = raw.toLowerCase()

  let businessType = 'Growing Business'
  let subject = 'your business'
  if (/gas station|fuel|petrol|filling station|diesel|energy/.test(lower)) {
    businessType = 'Fuel & Energy Retail'
    subject = 'your gas station'
  } else if (/bakery|pastry|cake|restaurant|food|kitchen|coffee/.test(lower)) {
    businessType = 'Food & Hospitality'
    subject = 'your food business'
  } else if (/fashion|clothing|boutique|tailor|apparel/.test(lower)) {
    businessType = 'Fashion & Retail'
    subject = 'your fashion brand'
  } else if (/salon|barber|hair|spa|beauty|skincare/.test(lower)) {
    businessType = 'Beauty & Personal Care'
    subject = 'your salon'
  } else if (/clinic|pharmacy|hospital|health|medical/.test(lower)) {
    businessType = 'Healthcare & Pharmacy'
    subject = 'your healthcare practice'
  } else if (/logistics|delivery|courier|transport|fleet/.test(lower)) {
    businessType = 'Logistics & Transport'
    subject = 'your logistics operation'
  }

  const isRebrand = /rebrand|brand|logo|identity|signage|packaging|flyer|poster|design/.test(lower)
  const isWeb = /website|web|online store|ecommerce|e-commerce|portal/.test(lower)
  const isApp = /app|software|pos|inventory|system|booking|dashboard/.test(lower)
  const isMarketing = /marketing|social|instagram|tiktok|facebook|ads|customers/.test(lower)

  const services: string[] = []
  const skills: string[] = []
  const deliverables: string[] = []

  if (isRebrand) {
    services.push('Brand Identity Design')
    skills.push('Brand Identity', 'Logo Design', 'Graphic Design')
    deliverables.push('Logo suite, color palette & brand guidelines')
    if (businessType === 'Fuel & Energy Retail') {
      services.push('Signage & Environmental Graphics')
      skills.push('Signage & Print Design', 'Uniform & Collateral Mockups')
      deliverables.push('Forecourt canopy, pump & roadside signage mockups', 'Staff uniform & station collateral templates')
    } else {
      deliverables.push('Signage, packaging & social media brand kit')
    }
  }
  if (isWeb) {
    services.push('Website Development')
    skills.push('React', 'Responsive Web Design', 'UI/UX Design')
    deliverables.push('Mobile-first responsive website with inquiry / WhatsApp flow')
  }
  if (isApp) {
    services.push('Web & Software Development')
    skills.push('Full-Stack Development', 'Database Design', 'API Integration')
    deliverables.push('Custom operational dashboard & staff walkthrough')
  }
  if (isMarketing) {
    services.push('Social Media & Digital Marketing')
    skills.push('Digital Marketing', 'Copywriting', 'Social Media Strategy')
    deliverables.push('30-day promotional campaign & ad creatives')
  }
  if (!services.length) {
    services.push('Brand Identity & Strategy', 'Website & Digital Presence')
    skills.push('Graphic Design', 'Web Development', 'Digital Marketing')
    deliverables.push(`Tailored project deliverables for ${subject}`, 'Launch-ready digital assets')
  }

  const projectTitle =
    isRebrand && businessType === 'Fuel & Energy Retail'
      ? 'Gas Station Rebrand, Signage & Visual Identity'
      : isRebrand
        ? `${businessType} Rebrand & Visual Identity Refresh`
        : isWeb
          ? `${businessType} Website & Digital Launch`
          : `${businessType} Project Brief`

  const milestones = deliverables.slice(0, 3).map((d, idx) => ({
    id: `ms-local-${idx + 1}`,
    title: `Milestone ${idx + 1}: ${d.split(' ').slice(0, 4).join(' ')}`,
    description: d,
    deliverables: [d],
    estimatedDays: 7,
  }))

  const serviceListStr = services.slice(0, 3).map((s) => s.toLowerCase()).join(', ')
  const identifiedProblem =
    isRebrand && businessType === 'Fuel & Energy Retail'
      ? 'Outdated station branding and forecourt visuals reduce roadside visibility and weaken customer trust.'
      : isRebrand
        ? `Current visual identity for ${subject} lacks consistency and strong market differentiation.`
        : isWeb || isApp
          ? `Manual customer handling and limited digital infrastructure slow down growth for ${subject}.`
          : `Inconsistent outreach and operational bottlenecks limit customer growth for ${subject}.`

  const projectOverview =
    isRebrand && businessType === 'Fuel & Energy Retail'
      ? `Comprehensive ${businessType.toLowerCase()} rebranding engagement covering ${serviceListStr}. Built to replace dated visuals with a high-visibility brand system ready for canopy signage, fuel pumps, staff uniforms, and digital channels.`
      : isRebrand
        ? `End-to-end ${businessType.toLowerCase()} brand refresh focused on ${serviceListStr}, giving the business a cohesive, professional identity across print, signage, and digital touchpoints.`
        : `Structured ${businessType.toLowerCase()} engagement delivering ${serviceListStr}, scoped around clear commercial milestones and measurable business impact.`

  return {
    analysisId: `ai-${Date.now()}`,
    originalRequest: raw,
    businessType,
    identifiedProblem,
    primaryObjective: `Strengthen market positioning and customer conversion for ${subject}.`,
    projectTitle,
    projectOverview,
    recommendedServices: services,
    requiredSkills: Array.from(new Set(skills)),
    deliverables,
    suggestedMilestones: milestones,
    estimatedDuration: { minimumWeeks: 2, maximumWeeks: 4 },
    budgetEstimate: {
      minimum: 250,
      maximum: 650,
      currency: payload.currency || 'USD',
      confidence: 'medium',
      isIndicative: true,
      factors: ['Indicative range based on selected scope, adjust any digit freely.'],
    },
    requiresClarification: true,
    clarificationQuestions: [
      'Do you have existing brand colors or a logo to update, or are we starting fresh?',
      'What is your ideal timeline to launch?',
    ],
    assumptions: ['You can edit any service, skill, deliverable, or budget before publishing.'],
  }
}

export const aiService = {
  async analyzeBusinessRequest(
    payload: BusinessAnalysisRequest
  ): Promise<AIProjectAnalysisResponse> {
    if (env.useMockData) {
      await delay(500)
      return buildLocalFallbackAnalysis(payload)
    }

    try {
      const { data } = await apiClient.post<BackendGeneratedProject>(
        '/ai/generate-project',
        payload
      )
      return mapBackendAnalysis(data)
    } catch {
      return buildLocalFallbackAnalysis(payload)
    }
  },

  async submitClarifications(
    payload: ClarificationSubmission
  ): Promise<AIProjectAnalysisResponse> {
    if (env.useMockData) {
      await delay(400)
      return {
        ...buildLocalFallbackAnalysis({
          description: Object.values(payload.answers).join(' '),
          country: 'Africa',
        }),
        analysisId: payload.analysisId,
        requiresClarification: false,
        clarificationQuestions: [],
      }
    }

    try {
      const { data } = await apiClient.post<BackendGeneratedProject>(
        '/ai/clarify-request',
        {
          analysis_id: payload.analysisId,
          answers: payload.answers,
        }
      )
      return mapBackendAnalysis(data)
    } catch {
      return {
        ...buildLocalFallbackAnalysis({
          description: Object.values(payload.answers).join(' '),
          country: 'Africa',
        }),
        analysisId: payload.analysisId,
        requiresClarification: false,
        clarificationQuestions: [],
      }
    }
  },
}

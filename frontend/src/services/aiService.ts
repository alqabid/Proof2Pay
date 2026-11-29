import { MOCK_AI_ANALYSIS } from '@/data/mockData'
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
  }
}

function buildLocalFallbackAnalysis(payload: BusinessAnalysisRequest): AIProjectAnalysisResponse {
  const lower = payload.description.toLowerCase()
  if (lower.includes('cloth') || lower.includes('fashion') || lower.includes('whatsapp')) {
    return {
      ...MOCK_AI_ANALYSIS,
      analysisId: `ai-${Date.now()}`,
      originalRequest: payload.description,
      businessType: 'Fashion & Retail SME',
      identifiedProblem:
        'Manual WhatsApp order handling limits customer reach and slows down catalogue browsing.',
      primaryObjective:
        'Launch an online storefront and structured social media funnel to increase online sales.',
      projectTitle: 'Fashion Storefront & Social Commerce Setup',
      projectOverview:
        'Build an easy-to-browse digital catalogue connected to online ordering and supported by a 30-day social growth plan.',
      recommendedServices: [
        'E-commerce Development',
        'Social Media Management',
        'Digital Marketing',
        'Copywriting',
      ],
      requiredSkills: ['React', 'E-commerce', 'Social Media Strategy', 'Content Creation'],
      deliverables: [
        'Mobile-friendly online clothing store',
        'Categorised product catalogue with size/colour options',
        'Online ordering & payment integration',
        '30-day Instagram & TikTok launch strategy',
      ],
      budgetEstimate: {
        ...MOCK_AI_ANALYSIS.budgetEstimate,
        minimum: 380,
        maximum: 720,
        currency: payload.currency || 'USD',
      },
    }
  }

  return {
    ...MOCK_AI_ANALYSIS,
    analysisId: `ai-${Date.now()}`,
    originalRequest: payload.description,
    budgetEstimate: {
      ...MOCK_AI_ANALYSIS.budgetEstimate,
      currency: payload.currency || 'USD',
    },
  }
}

export const aiService = {
  async analyzeBusinessRequest(
    payload: BusinessAnalysisRequest
  ): Promise<AIProjectAnalysisResponse> {
    if (env.useMockData) {
      await delay(900)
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
      await delay(650)
      const answeredCount = Object.values(payload.answers).filter((v) => v.trim().length > 0).length
      return {
        ...MOCK_AI_ANALYSIS,
        analysisId: payload.analysisId,
        requiresClarification: false,
        clarificationQuestions: [],
        assumptions: [
          ...MOCK_AI_ANALYSIS.assumptions,
          `Updated using ${answeredCount} client clarification response(s).`,
        ],
        budgetEstimate: {
          ...MOCK_AI_ANALYSIS.budgetEstimate,
          confidence: 'high',
        },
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
        ...MOCK_AI_ANALYSIS,
        analysisId: payload.analysisId,
        requiresClarification: false,
        clarificationQuestions: [],
      }
    }
  },
}

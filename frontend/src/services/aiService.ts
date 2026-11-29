import { MOCK_AI_ANALYSIS } from '@/data/mockData'
import { apiClient } from '@/lib/apiClient'
import { env } from '@/lib/env'
import type {
  AIProjectAnalysisResponse,
  BusinessAnalysisRequest,
  ClarificationSubmission,
} from '@/types'

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export const aiService = {
  async analyzeBusinessRequest(
    payload: BusinessAnalysisRequest
  ): Promise<AIProjectAnalysisResponse> {
    if (env.useMockData) {
      await delay(900)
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

    const { data } = await apiClient.post<AIProjectAnalysisResponse>(
      '/ai/generate-project',
      payload
    )
    return data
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

    const { data } = await apiClient.post<AIProjectAnalysisResponse>(
      '/ai/ask-clarification',
      payload
    )
    return data
  },
}

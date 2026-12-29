import { apiClient } from '@/lib/apiClient'
import { env } from '@/lib/env'
import type {
  AIChatAttachment,
  AIChatResponse,
  AIProjectAnalysisResponse,
  BusinessAnalysisRequest,
  ClarificationSubmission,
  ProjectTrack,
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

  const isFlyer = /flyer|handbill|poster|banner|brochure|leaflet|invitation|billboard/.test(lower)
  const isRebrand = /rebrand|brand identity|brand refresh|signage|packaging|better branding|branding/.test(lower)
  const isLogoOnly = /\blogo\b/.test(lower) && !isRebrand
  const isTranslation = /translat|transcrib|subtitle/.test(lower)
  const isVideo = /video|reel|animation|motion graphic|voiceover|podcast/.test(lower)
  const isWeb = /website|web|online store|ecommerce|e-commerce|portal|landing page/.test(lower)
  const isApp = /app|software|pos|inventory|system|booking|dashboard|bot|automate/.test(lower)
  const isMarketing = /marketing|social|instagram|tiktok|facebook|ads|customers/.test(lower)

  const services: string[] = []
  const skills: string[] = []
  const deliverables: string[] = []
  let minBudget = 250
  let maxBudget = 600
  let minWeeks = 2
  let maxWeeks = 4
  let projectTitle = `${businessType} Project Brief`
  let projectOverview = ''
  let category: 'Graphic Design & Creative' | 'Technology & Software' | 'Digital Marketing' | 'Writing & Communication' | 'Business & Professional' = 'Business & Professional'

  if (isFlyer && !isWeb && !isApp && !isRebrand) {
    services.push('Campaign Flyer Design', 'Print & Social Media Size Adaptations')
    skills.push('Graphic Design', 'Flyer Design', 'Adobe Photoshop', 'Canva', 'Typography')
    deliverables.push(
      'High-resolution flyer (JPG/PNG) ready for WhatsApp & social media',
      'Print-ready CMYK PDF (300 DPI)',
      'Editable source file + 2 revision rounds',
    )
    minBudget = 25
    maxBudget = 80
    minWeeks = 1
    maxWeeks = 1
    projectTitle = /campaign/.test(lower) ? 'Campaign Flyer Design' : 'Promotional Flyer & Poster Design'
    projectOverview = 'Design a crisp, high-impact flyer tailored to your target audience with print-ready and social-media formats.'
    category = 'Graphic Design & Creative'
  } else if (isLogoOnly && !isWeb && !isApp) {
    services.push('Logo Design')
    skills.push('Logo Design', 'Adobe Illustrator', 'Vector Graphics')
    deliverables.push('2 to 3 initial concepts', 'Final SVG, PNG, and PDF logo files', 'Light & dark versions')
    minBudget = 40
    maxBudget = 120
    minWeeks = 1
    maxWeeks = 1
    projectTitle = 'Logo Design & File Kit'
    projectOverview = 'Design a clean, versatile logo that works clearly on social media profiles, websites, and print.'
    category = 'Graphic Design & Creative'
  } else if (isTranslation && !isWeb && !isApp) {
    services.push('Translation & Transcription')
    skills.push('Translation', 'Proofreading', 'Localization')
    deliverables.push('Translated editable document', 'Proofread quality check')
    minBudget = 30
    maxBudget = 110
    minWeeks = 1
    maxWeeks = 1
    projectTitle = 'Translation & Transcription Project'
    projectOverview = 'Deliver accurate, natural translation that preserves tone and terminology.'
    category = 'Writing & Communication'
  } else if (isVideo && !isWeb && !isApp) {
    services.push('Video Editing & Reels')
    skills.push('Video Editing', 'Motion Graphics', 'Captions')
    deliverables.push('Final edited HD/4K MP4 export', 'Vertical & landscape versions as needed')
    minBudget = 50
    maxBudget = 180
    minWeeks = 1
    maxWeeks = 1
    projectTitle = 'Video Editing & Motion Content'
    projectOverview = 'Cut, pace, caption, and polish engaging video content ready for social media or ads.'
    category = 'Graphic Design & Creative'
  } else {
    if (isRebrand) {
      services.push('Brand Identity Design')
      skills.push('Brand Identity', 'Logo Design', 'Graphic Design')
      deliverables.push('Logo suite, color palette & brand guidelines')
      if (businessType === 'Fuel & Energy Retail') {
        services.push('Signage & Environmental Graphics')
        skills.push('Signage & Print Design', 'Uniform & Collateral Mockups')
        deliverables.push('Forecourt canopy, pump & roadside signage mockups')
      } else {
        deliverables.push('Signage, packaging & social media brand kit')
      }
      category = 'Graphic Design & Creative'
    }
    if (isWeb) {
      services.push('Website Development')
      skills.push('React', 'Responsive Web Design', 'UI/UX Design')
      deliverables.push('Mobile-first responsive website with inquiry / WhatsApp flow')
      category = 'Technology & Software'
    }
    if (isApp) {
      services.push('Web & Software Development')
      skills.push('Full-Stack Development', 'Database Design', 'API Integration')
      deliverables.push('Custom operational dashboard & staff walkthrough')
      category = 'Technology & Software'
    }
    if (isMarketing) {
      services.push('Social Media & Digital Marketing')
      skills.push('Digital Marketing', 'Copywriting', 'Social Media Strategy')
      deliverables.push('30-day promotional campaign & ad creatives')
      if (services.length === 1) category = 'Digital Marketing'
    }
    if (!services.length) {
      services.push('Custom Specialist Work')
      skills.push('Project Execution', 'Communication', 'Domain Expertise')
      deliverables.push('Completed deliverable matching your brief', '1 round of review & handover')
      minBudget = 60
      maxBudget = 180
      minWeeks = 1
      maxWeeks = 2
      projectTitle = raw.slice(0, 56).replace(/[.,!?]+$/, '')
    } else {
      projectTitle =
        isRebrand && businessType === 'Fuel & Energy Retail'
          ? 'Gas Station Rebrand, Signage & Visual Identity'
          : isRebrand
            ? `${businessType} Rebrand & Visual Identity Refresh`
            : isWeb
              ? `${businessType} Website & Digital Launch`
              : `${businessType} Project Brief`
    }
  }

  const milestones = deliverables.slice(0, 3).map((d, idx) => ({
    id: `ms-local-${idx + 1}`,
    title: `Milestone ${idx + 1}: ${d.split(' ').slice(0, 4).join(' ')}`,
    description: d,
    deliverables: [d],
    estimatedDays: maxWeeks === 1 ? 2 : 7,
  }))

  const serviceListStr = services.slice(0, 3).map((s) => s.toLowerCase()).join(', ')
  const identifiedProblem =
    maxWeeks === 1
      ? `Need a reliable specialist to deliver ${projectTitle.toLowerCase()} cleanly and on time.`
      : isRebrand && businessType === 'Fuel & Energy Retail'
        ? 'Outdated station branding and forecourt visuals reduce roadside visibility and weaken customer trust.'
        : isRebrand
          ? `Current visual identity for ${subject} lacks consistency and strong market differentiation.`
          : isWeb || isApp
            ? `Manual customer handling and limited digital infrastructure slow down growth for ${subject}.`
            : `Inconsistent outreach and operational bottlenecks limit growth for ${subject}.`

  if (!projectOverview) {
    projectOverview =
      isRebrand && businessType === 'Fuel & Energy Retail'
        ? `Comprehensive ${businessType.toLowerCase()} rebranding engagement covering ${serviceListStr}.`
        : `Structured ${businessType.toLowerCase()} engagement delivering ${serviceListStr}, scoped around clear milestones.`
  }

  return {
    analysisId: `ai-${Date.now()}`,
    originalRequest: raw,
    businessType,
    identifiedProblem,
    primaryObjective: `Deliver a clear, high-quality outcome for ${projectTitle.toLowerCase()}.`,
    projectTitle,
    projectOverview,
    recommendedServices: services,
    requiredSkills: Array.from(new Set(skills)),
    deliverables,
    suggestedMilestones: milestones,
    estimatedDuration: { minimumWeeks: minWeeks, maximumWeeks: maxWeeks },
    budgetEstimate: {
      minimum: minBudget,
      maximum: maxBudget,
      currency: payload.currency || 'USD',
      confidence: 'medium',
      isIndicative: true,
      factors: ['Indicative range based on selected scope, adjust any digit freely.'],
    },
    requiresClarification: true,
    clarificationQuestions: isFlyer
      ? [
          'What exact text, date, venue, or call-to-action should appear on the flyer?',
          'Will you share it mostly on WhatsApp/social media, print it, or both?',
        ]
      : [
          'What exact outcome or final files do you expect at delivery?',
          'What is your ideal timeline to launch?',
        ],
    assumptions: ['You can edit any service, skill, deliverable, or budget before publishing.'],
    projectTracks: [
      {
        trackId: 'track-1',
        category,
        title: projectTitle,
        overview: projectOverview,
        services,
        requiredSkills: Array.from(new Set(skills)),
        deliverables,
        budgetMin: minBudget,
        budgetMax: maxBudget,
        durationWeeks: maxWeeks,
        whySeparate: 'Focused scope so the right specialist can deliver cleanly.',
      },
    ],
  }
}

function buildLocalChatFallback(payload: {
  message: string
  history: Array<{ role: 'user' | 'assistant'; content: string }>
  country: string
  currency?: string
  currentAnalysisId?: string
  currentTracks?: Array<ProjectTrack & { included: boolean }>
  attachment?: AIChatAttachment
}): AIChatResponse {
  const msg = payload.message.trim()
  const low = msg.toLowerCase().replace(/\s+/g, ' ').trim()
  const budgetMatch = msg.match(/(?:(?:\$|usd|ghs|ngn|kes|zar|budget(?:\s+of|\s+is|:)?)\s*)(\d[\d,]*(?:\.\d{1,2})?)/i)
  const budgetHint = budgetMatch ? Number(budgetMatch[1].replace(/,/g, '')) : null
  const isNewScope = /add |also add|include |new job|website|video|translation|logo|marketing|ads/.test(low)

  if (payload.currentTracks && payload.currentTracks.length > 0 && budgetHint && budgetHint >= 10 && !isNewScope) {
    const updatedTracks = payload.currentTracks.map((t, i) => ({
      ...t,
      budgetMin: i === 0 || payload.currentTracks?.length === 1 ? Math.max(10, Math.round(budgetHint * 0.8)) : t.budgetMin,
      budgetMax: i === 0 || payload.currentTracks?.length === 1 ? Math.round(budgetHint) : t.budgetMax,
    }))
    const base = buildLocalFallbackAnalysis({
      description: updatedTracks[0].title,
      country: payload.country,
      currency: payload.currency,
    })
    return {
      reply: 'Updated your budget while keeping your existing card titles and edits intact.',
      intent: 'refinement',
      suggestedReplies: ['Add another deliverable', 'How does Paystack escrow work?', 'Adjust timeline'],
      brief: {
        ...base,
        projectTitle: updatedTracks[0].title,
        projectOverview: updatedTracks[0].overview,
        projectTracks: updatedTracks,
      },
      aiProvider: 'local_fallback',
    }
  }
  const isGreeting = /^(hi+|hello+|hey+|yo+|hola|good\s*(morning|afternoon|evening|day)|how\s*are\s*you|what'?s\s*up|sup|greetings?)[!?. ,]*$/.test(low)
  const isAck = /^(ok(ay)?|cool|nice|great|thanks|thank\s*you|got\s*it|alright|sure|yes|yep|yeah|no|nope|hmm+)[!?. ,]*$/.test(low)

  if (isGreeting) {
    return {
      reply:
        "Hi! I am Proof2Pay's Business and Tech Specialist. You do not need any tech terms here. Tell me what you run, what you want to launch, or what problem you are trying to solve, and I will help shape it into clear specialist jobs you can post.",
      intent: 'greeting',
      suggestedReplies: [
        'I want to grow an offline business',
        'I am launching something new',
        "I'm not sure what I need yet, ask me questions",
      ],
      brief: null,
    }
  }

  if (/how does|how do i|how it works|escrow|paystack|platform fee|proof of work|split job|is it safe/.test(low)) {
    return {
      reply:
        'Here is how Proof2Pay works: describe your business goal in plain words, and I will recommend the right services and split multi-skill work into separate specialist jobs (for example, branding separate from web development). You control every title and budget, fund milestones with Paystack escrow, and release payment only when you approve the work.',
      intent: 'platform_help',
      suggestedReplies: [
        'Help me structure a job now',
        "I'm not sure which specialists I need",
        'I want to modernize my business',
      ],
      brief: null,
    }
  }

  if (/joke|weather|football|soccer|movie|music|song|bored|who are you|won the/.test(low) && !/flyer|poster|video|design|write|business|website|logo|brand|app|marketing|sales|shop|store|hire/.test(low)) {
    return {
      reply:
        "Oh, that sounds fun, though I can't go further with that one here. Since I'm built as Proof2Pay's work and business assistant, my focus is strictly helping you plan jobs, hire the right specialists, or grow a business. Whenever you have a task or business need in mind, come back with it and I will help you structure it!",
      intent: 'off_topic',
      suggestedReplies: [
        'Plan a quick task (flyer, video, writing)',
        'Help me plan a business project',
        'Ask me questions to figure out what I need',
      ],
      brief: null,
      aiProvider: 'local_fallback',
    }
  }

  if (isAck) {
    return {
      reply: payload.currentAnalysisId
        ? 'Great! Review or edit the job cards on the left, tick the services you want below, or tell me anything you want to add or change.'
        : 'Sounds good! Share a quick sentence about your business or idea whenever you are ready and we will map it out together.',
      intent: 'off_topic',
      suggestedReplies: payload.currentAnalysisId
        ? ['Also add marketing and customer growth', 'Keep the budget lean', 'How does Paystack escrow work?']
        : ['I want to grow an offline business', 'I am launching something new', 'Ask me questions to figure out what I need'],
      brief: null,
    }
  }

  if (/not sure|don't know|dont know|unsure|guide me|ask me|where do i start|what can you do|ideas/.test(low) && low.length < 70) {
    return {
      reply:
        'No problem at all, let us figure it out in two quick steps:\n1. What do you currently sell, offer, or plan to launch?\n2. What matters most right now: getting more customers, looking more professional, selling online, or organizing daily operations?',
      intent: 'discovery',
      suggestedReplies: [
        'We need more customers and visibility',
        'We need a professional brand and online presence',
        'We want to organize orders, stock, or records',
      ],
      brief: null,
    }
  }

  const hasWorkSignal =
    /flyer|poster|handbill|banner|brochure|logo|brand|rebrand|signage|packaging|pitch deck|slides|ui\/ux|figma|3d|cad|render|video|reel|animation|voiceover|podcast|photo|shoot|business plan|proposal|copywrit|article|blog|cv|resume|translat|transcrib|subtitles|landing page|website|web|online store|ecommerce|bug|fix|seo|app|software|pos|inventory|dashboard|bot|automate|social|instagram|tiktok|facebook|ads|marketing|promote|customer|sales|bookkeep|account|excel|data|virtual assist|business|company|shop|store|launch|grow|modernize|offline|online|build|create|hire|sell|service|product|startup|venture|campaign/.test(low)

  const isAdvice =
    /^(what should|what goes|what do i put|how do i|how much|tips for|best way to|what makes a good|should i|do i need)/.test(low) &&
    !/i need |i want |need someone|hire |build me|make me|design me/.test(low)

  if (hasWorkSignal && isAdvice) {
    return {
      reply: /flyer|poster|banner/.test(low)
        ? 'A strong campaign flyer stays focused and easy to scan in 3 seconds: bold headline, one focal visual, key details (date, venue, or core benefit), one clear call to action (WhatsApp, phone, QR, or link), and clean colors with breathing room. Tell me what it promotes and I can scope a focused job brief for you.'
        : 'For best results, keep one clear deliverable per specialist with exact files, timeline, and budget. Tell me your exact goal and I can recommend the smartest approach or turn it into a job brief.',
      intent: 'business_advice',
      suggestedReplies: [
        'Turn this into a job brief',
        'I need a campaign flyer',
        'How does Paystack escrow work?',
      ],
      brief: null,
      aiProvider: 'local_fallback',
    }
  }

  if (hasWorkSignal) {
    const prior = payload.history
      .filter((m) => m.role === 'user')
      .map((m) => m.content)
      .slice(-2)
    const combined = [...prior, msg].join(' ')
    const brief = buildLocalFallbackAnalysis({
      description: combined,
      country: payload.country,
      currency: payload.currency,
    })
    const isRefine = Boolean(payload.currentAnalysisId)
    return {
      reply: isRefine
        ? 'Updated your plan! Review the revised brief below and adjust any title, service, or budget before publishing.'
        : `Got it! I scoped this as **${brief.projectTitle}** (${brief.budgetEstimate.currency} ${brief.budgetEstimate.minimum} to ${brief.budgetEstimate.maximum}). Review the card on the left, tweak any detail, or reply here to add or adjust anything.`,
      intent: isRefine ? 'refinement' : 'project_brief',
      suggestedReplies: [
        'Also add social media promotion',
        'Keep this lean for a smaller budget',
        'How does Paystack escrow work?',
      ],
      brief,
      aiProvider: 'local_fallback',
    }
  }

  return {
    reply:
      "Oh, I see what you mean, though I can't go further on that topic here. Because I am Proof2Pay's work and business assistant, I am built to help you scope jobs, hire specialists, and grow a business. Share a task or business need whenever you are ready!",
    intent: 'off_topic',
    suggestedReplies: [
      'I need a specific task done (flyer, video, writing)',
      'I want to grow a business',
      'Ask me questions to figure out what I need',
    ],
    brief: null,
    aiProvider: 'local_fallback',
  }
}

export const aiService = {
  async sendChatMessage(payload: {
    message: string
    history: Array<{ role: 'user' | 'assistant'; content: string }>
    country: string
    currency?: string
    currentAnalysisId?: string
    currentTracks?: Array<ProjectTrack & { included: boolean }>
    attachment?: AIChatAttachment
  }): Promise<AIChatResponse> {
    if (env.useMockData) {
      await delay(350)
      return buildLocalChatFallback(payload)
    }

    try {
      const { data } = await apiClient.post<{
        reply: string
        intent: AIChatResponse['intent']
        suggested_replies?: string[]
        brief?: BackendGeneratedProject | null
        ai_provider?: string
        model_used?: string | null
      }>('/ai/chat', {
        message: payload.message,
        history: payload.history.slice(-16),
        country: payload.country,
        currency: payload.currency,
        current_analysis_id: payload.currentAnalysisId,
        current_tracks: (payload.currentTracks || []).map((t) => ({
          track_id: t.trackId,
          category: t.category,
          title: t.title,
          overview: t.overview,
          services: t.services,
          required_skills: t.requiredSkills,
          deliverables: t.deliverables,
          budget_min: t.budgetMin,
          budget_max: t.budgetMax,
          duration_weeks: t.durationWeeks,
          included: t.included,
        })),
        attachment: payload.attachment
          ? {
              filename: payload.attachment.filename,
              mime_type: payload.attachment.mimeType,
              data_base64: payload.attachment.dataBase64,
            }
          : undefined,
      })
      return {
        reply: data.reply,
        intent: data.intent,
        suggestedReplies: data.suggested_replies || [],
        brief: data.brief ? mapBackendAnalysis(data.brief) : null,
        aiProvider: data.ai_provider,
        modelUsed: data.model_used ?? null,
      }
    } catch {
      return buildLocalChatFallback(payload)
    }
  },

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

import { MOCK_APPLICATIONS, MOCK_PROJECTS } from '@/data/mockData'
import { apiClient } from '@/lib/apiClient'
import { env } from '@/lib/env'
import type { Project, ProjectApplication, ServiceCategory } from '@/types'

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const LOCAL_PROJECTS_KEY = 'proof2pay_local_projects'

export interface ProjectFilters {
  search?: string
  category?: ServiceCategory | 'All'
  skill?: string
  maxBudget?: number
  maxWeeks?: number
}

interface BackendProjectOut {
  id: string
  client_id: string
  client_name?: string | null
  client_business?: string | null
  client_avatar_url?: string | null
  title: string
  overview: string
  business_context?: string | null
  problem_statement?: string | null
  category: ServiceCategory
  recommended_services?: string[]
  required_skills?: string[]
  deliverables?: string[]
  country?: string
  currency?: string
  budget_min?: number | null
  budget_max?: number | null
  duration_weeks?: number
  status?: Project['status']
  ai_generated?: boolean
  applicant_count?: number
  created_at?: string | null
}

function mapBackendProject(raw: BackendProjectOut): Project {
  return {
    id: raw.id,
    clientId: raw.client_id,
    clientName: raw.client_name || 'Business Owner',
    clientBusiness: raw.client_business || raw.client_name || 'Business Owner',
    clientAvatarUrl: raw.client_avatar_url || undefined,
    title: raw.title,
    overview: raw.overview,
    businessContext: raw.business_context || '',
    problemStatement: raw.problem_statement || '',
    category: raw.category,
    services: raw.recommended_services || [],
    requiredSkills: raw.required_skills || [],
    deliverables: raw.deliverables || [],
    budgetMin: Number(raw.budget_min ?? 100),
    budgetMax: Number(raw.budget_max ?? raw.budget_min ?? 300),
    currency: raw.currency || 'USD',
    durationWeeks: raw.duration_weeks ?? 4,
    location: raw.country ? `${raw.country} (Remote)` : 'Africa (Remote)',
    status: raw.status || 'open',
    aiGenerated: Boolean(raw.ai_generated),
    applicantCount: raw.applicant_count ?? 0,
    createdAt: raw.created_at || new Date().toISOString(),
  }
}

function getLocalProjects(): Project[] {
  try {
    const raw = localStorage.getItem(LOCAL_PROJECTS_KEY)
    return raw ? (JSON.parse(raw) as Project[]) : []
  } catch {
    return []
  }
}

function saveLocalProject(proj: Project) {
  try {
    const current = getLocalProjects()
    localStorage.setItem(LOCAL_PROJECTS_KEY, JSON.stringify([proj, ...current]))
  } catch {
    // ignore storage errors
  }
}

function filterProjects(items: Project[], filters?: ProjectFilters): Project[] {
  return items.filter((p) => {
    if (filters?.search) {
      const q = filters.search.toLowerCase()
      const matchesText =
        p.title.toLowerCase().includes(q) ||
        p.overview.toLowerCase().includes(q) ||
        p.requiredSkills.some((s) => s.toLowerCase().includes(q))
      if (!matchesText) return false
    }
    if (filters?.category && filters.category !== 'All' && p.category !== filters.category) {
      return false
    }
    if (filters?.skill) {
      const sk = filters.skill.toLowerCase()
      if (!p.requiredSkills.some((s) => s.toLowerCase().includes(sk))) return false
    }
    if (filters?.maxBudget && p.budgetMin > filters.maxBudget) {
      return false
    }
    if (filters?.maxWeeks && p.durationWeeks > filters.maxWeeks) {
      return false
    }
    return true
  })
}

export const projectService = {
  async listProjects(filters?: ProjectFilters): Promise<Project[]> {
    const localSaved = getLocalProjects()
    if (env.useMockData) {
      await delay(300)
      return filterProjects([...localSaved, ...MOCK_PROJECTS], filters)
    }
    try {
      const { data } = await apiClient.get<BackendProjectOut[]>('/projects', {
        params: {
          category: filters?.category && filters.category !== 'All' ? filters.category : undefined,
        },
      })
      const remote = data.map(mapBackendProject)
      const combined = [...localSaved, ...remote, ...MOCK_PROJECTS.filter((m) => !remote.some((r) => r.id === m.id))]
      return filterProjects(combined, filters)
    } catch {
      return filterProjects([...localSaved, ...MOCK_PROJECTS], filters)
    }
  },

  async createProject(payload: Omit<Project, 'id' | 'applicantCount' | 'createdAt'>): Promise<Project> {
    const token = localStorage.getItem('p2p_access_token')
    const isDemoSession = env.useMockData || !token || token === 'mock-jwt-token-proof2pay'

    if (isDemoSession) {
      await delay(350)
      const created: Project = {
        ...payload,
        id: `proj-${Date.now()}`,
        applicantCount: 0,
        createdAt: new Date().toISOString(),
      }
      MOCK_PROJECTS.unshift(created)
      saveLocalProject(created)
      return created
    }

    try {
      const country = payload.location.split(',').pop()?.replace('(Remote)', '').trim() || 'Africa'
      const { data } = await apiClient.post<BackendProjectOut>('/projects', {
        title: payload.title,
        overview: payload.overview || payload.title,
        business_context: payload.businessContext || '',
        problem_statement: payload.problemStatement || '',
        category: payload.category,
        recommended_services: payload.services,
        required_skills: payload.requiredSkills,
        deliverables: payload.deliverables,
        country,
        currency: payload.currency || 'USD',
        budget_min: payload.budgetMin,
        budget_max: payload.budgetMax,
        duration_weeks: payload.durationWeeks,
        ai_generated: payload.aiGenerated,
        client_business: payload.clientBusiness,
      })

      if (payload.status === 'open') {
        await apiClient.post(`/projects/${data.id}/publish`).catch(() => {})
        data.status = 'open'
      }

      const mapped = mapBackendProject(data)
      if (payload.clientBusiness) mapped.clientBusiness = payload.clientBusiness
      return mapped
    } catch {
      // Graceful fallback if token is stale or backend rejects
      const created: Project = {
        ...payload,
        id: `proj-${Date.now()}`,
        applicantCount: 0,
        createdAt: new Date().toISOString(),
      }
      MOCK_PROJECTS.unshift(created)
      saveLocalProject(created)
      return created
    }
  },

  async createProjectsBatch(
    payloads: Array<Omit<Project, 'id' | 'applicantCount' | 'createdAt'>>,
  ): Promise<Project[]> {
    const token = localStorage.getItem('p2p_access_token')
    const isDemoSession = env.useMockData || !token || token === 'mock-jwt-token-proof2pay'
    if (isDemoSession) {
      return Promise.all(payloads.map((p) => this.createProject(p)))
    }

    try {
      const body = payloads.map((p) => ({
        title: p.title,
        overview: p.overview,
        business_context: p.businessContext,
        problem_statement: p.problemStatement,
        category: p.category,
        recommended_services: p.services,
        required_skills: p.requiredSkills,
        deliverables: p.deliverables,
        country: p.location.split(',').pop()?.replace('(Remote)', '').trim() || 'Africa',
        currency: p.currency,
        budget_min: p.budgetMin,
        budget_max: p.budgetMax,
        duration_weeks: p.durationWeeks,
        ai_generated: p.aiGenerated,
        client_business: p.clientBusiness,
      }))
      const { data } = await apiClient.post<BackendProjectOut[]>('/projects/batch?publish=true', body)
      return data.map(mapBackendProject)
    } catch {
      return Promise.all(payloads.map((p) => this.createProject(p)))
    }
  },

  async deleteProject(projectId: string): Promise<void> {
    const localIdx = MOCK_PROJECTS.findIndex((p) => p.id === projectId)
    if (localIdx !== -1) MOCK_PROJECTS.splice(localIdx, 1)
    try {
      const saved = getLocalProjects().filter((p) => p.id !== projectId)
      localStorage.setItem(LOCAL_PROJECTS_KEY, JSON.stringify(saved))
    } catch {
      // ignore storage errors
    }

    const token = localStorage.getItem('p2p_access_token')
    const isDemoSession = env.useMockData || !token || token === 'mock-jwt-token-proof2pay'
    if (!isDemoSession && !projectId.startsWith('proj-')) {
      await apiClient.delete(`/projects/${projectId}`)
    }
  },

  async listApplications(): Promise<ProjectApplication[]> {
    if (env.useMockData) {
      await delay(250)
      return MOCK_APPLICATIONS
    }
    try {
      const { data } = await apiClient.get<ProjectApplication[]>('/applications')
      return data
    } catch {
      return MOCK_APPLICATIONS
    }
  },

  async applyToProject(payload: {
    projectId: string
    projectTitle: string
    clientBusiness: string
    coverNote: string
    proposedBudget: number
    estimatedWeeks: number
  }): Promise<ProjectApplication> {
    const token = localStorage.getItem('p2p_access_token')
    const isDemoSession = env.useMockData || !token || token === 'mock-jwt-token-proof2pay'

    if (isDemoSession) {
      await delay(350)
      const app: ProjectApplication = {
        id: `app-${Date.now()}`,
        projectId: payload.projectId,
        projectTitle: payload.projectTitle,
        clientBusiness: payload.clientBusiness,
        contributorId: 'con-kojo',
        contributorName: 'Kojo Boateng',
        coverNote: payload.coverNote,
        proposedBudget: payload.proposedBudget,
        currency: 'USD',
        estimatedWeeks: payload.estimatedWeeks,
        status: 'pending',
        appliedAt: new Date().toISOString(),
      }
      MOCK_APPLICATIONS.unshift(app)
      return app
    }

    const { data } = await apiClient.post<ProjectApplication>(`/projects/${payload.projectId}/apply`, {
      cover_note: payload.coverNote,
      proposed_budget: payload.proposedBudget,
      estimated_weeks: payload.estimatedWeeks,
    })
    return data
  },
}

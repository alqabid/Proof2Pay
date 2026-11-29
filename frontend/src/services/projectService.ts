import { MOCK_APPLICATIONS, MOCK_PROJECTS } from '@/data/mockData'
import { apiClient } from '@/lib/apiClient'
import { env } from '@/lib/env'
import type { Project, ProjectApplication, ServiceCategory } from '@/types'

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export interface ProjectFilters {
  search?: string
  category?: ServiceCategory | 'All'
  skill?: string
  maxBudget?: number
  maxWeeks?: number
}

export const projectService = {
  async listProjects(filters?: ProjectFilters): Promise<Project[]> {
    if (env.useMockData) {
      await delay(300)
      return MOCK_PROJECTS.filter((p) => {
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
    const { data } = await apiClient.get<Project[]>('/projects', { params: filters })
    return data
  },

  async createProject(payload: Omit<Project, 'id' | 'applicantCount' | 'createdAt'>): Promise<Project> {
    if (env.useMockData) {
      await delay(500)
      const created: Project = {
        ...payload,
        id: `proj-${Date.now()}`,
        applicantCount: 0,
        createdAt: new Date().toISOString(),
      }
      MOCK_PROJECTS.unshift(created)
      return created
    }
    const { data } = await apiClient.post<Project>('/projects', payload)
    return data
  },

  async listApplications(): Promise<ProjectApplication[]> {
    if (env.useMockData) {
      await delay(250)
      return MOCK_APPLICATIONS
    }
    const { data } = await apiClient.get<ProjectApplication[]>('/applications')
    return data
  },

  async applyToProject(payload: {
    projectId: string
    projectTitle: string
    clientBusiness: string
    coverNote: string
    proposedBudget: number
    estimatedWeeks: number
  }): Promise<ProjectApplication> {
    if (env.useMockData) {
      await delay(450)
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
    const { data } = await apiClient.post<ProjectApplication>('/applications', payload)
    return data
  },
}

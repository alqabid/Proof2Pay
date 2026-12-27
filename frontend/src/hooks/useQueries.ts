import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { aiService } from '@/services/aiService'
import { contributorService } from '@/services/contributorService'
import { projectService, type ProjectFilters } from '@/services/projectService'
import { proofOfWorkService } from '@/services/proofOfWorkService'
import {
  notificationService,
  paymentService,
  workspaceService,
} from '@/services/workspaceService'

export function useProjects(filters?: ProjectFilters) {
  return useQuery({
    queryKey: ['projects', filters],
    queryFn: () => projectService.listProjects(filters),
  })
}

export function useCreateProject() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: projectService.createProject,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] })
    },
  })
}

export function useApplications() {
  return useQuery({
    queryKey: ['applications'],
    queryFn: projectService.listApplications,
  })
}

export function useApplyToProject() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: projectService.applyToProject,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['applications'] })
    },
  })
}

export function useContributors() {
  return useQuery({
    queryKey: ['contributors'],
    queryFn: contributorService.listContributors,
  })
}

export function useContributor(id: string) {
  return useQuery({
    queryKey: ['contributor', id],
    queryFn: () => contributorService.getContributorById(id),
    enabled: Boolean(id),
  })
}

export function useMatchedContributors(projectId: string) {
  return useQuery({
    queryKey: ['matched-contributors', projectId],
    queryFn: () => contributorService.matchContributorsForProject(projectId),
    enabled: Boolean(projectId),
  })
}

export function useProofOfWork(contributorId?: string) {
  return useQuery({
    queryKey: ['proof-of-work', contributorId],
    queryFn: () => proofOfWorkService.listRecords(contributorId),
  })
}

export function useWorkspace(projectId: string) {
  return useQuery({
    queryKey: ['workspace', projectId],
    queryFn: () => workspaceService.getWorkspace(projectId),
    enabled: Boolean(projectId),
  })
}

export function usePayments() {
  return useQuery({
    queryKey: ['payments'],
    queryFn: paymentService.listPayments,
  })
}

export function useNotifications() {
  return useQuery({
    queryKey: ['notifications'],
    queryFn: notificationService.listNotifications,
  })
}

export function useAnalyzeBusinessRequest() {
  return useMutation({
    mutationFn: aiService.analyzeBusinessRequest,
  })
}

export function useAIChatMessage() {
  return useMutation({
    mutationFn: aiService.sendChatMessage,
  })
}

export function useSubmitClarifications() {
  return useMutation({
    mutationFn: aiService.submitClarifications,
  })
}

import { MOCK_PROOF_OF_WORK } from '@/data/mockData'
import { apiClient } from '@/lib/apiClient'
import { env } from '@/lib/env'
import type { ProofOfWorkRecord } from '@/types'

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export const proofOfWorkService = {
  async listRecords(contributorId?: string): Promise<ProofOfWorkRecord[]> {
    if (env.useMockData) {
      await delay(250)
      if (!contributorId) return MOCK_PROOF_OF_WORK
      return MOCK_PROOF_OF_WORK.filter((r) => r.contributorId === contributorId)
    }
    const { data } = await apiClient.get<ProofOfWorkRecord[]>('/proof-of-work', {
      params: contributorId ? { contributor_id: contributorId } : undefined,
    })
    return data
  },
}

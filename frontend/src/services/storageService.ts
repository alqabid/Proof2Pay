import { apiClient } from '@/lib/apiClient'

export interface UploadedFileResult {
  url: string
  provider: string
  path: string
}

export const storageService = {
  async uploadFile(file: File, folder = 'documents'): Promise<UploadedFileResult> {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('folder', folder)

    const { data } = await apiClient.post<UploadedFileResult>('/storage/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return data
  },
}

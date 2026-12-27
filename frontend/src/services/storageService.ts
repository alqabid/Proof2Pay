import { apiClient } from '@/lib/apiClient'
import { env } from '@/lib/env'

export interface UploadedFileResult {
  url: string
  provider: string
  path: string
}

function resolveUploadedUrl(url: string): string {
  if (!url || /^https?:\/\//i.test(url) || url.startsWith('data:')) return url
  const origin = env.apiBaseUrl.replace(/\/api\/v1\/?$/, '')
  return `${origin}${url.startsWith('/') ? url : `/${url}`}`
}

export const storageService = {
  async uploadFile(file: File, folder = 'documents'): Promise<UploadedFileResult> {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('folder', folder)

    const { data } = await apiClient.post<UploadedFileResult>('/storage/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return { ...data, url: resolveUploadedUrl(data.url) }
  },
}

import axios from 'axios'
import { env } from '@/lib/env'

const PRODUCTION_FALLBACK_API = 'https://proof2pay-backend.onrender.com/api/v1'

export const apiClient = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: 65000,
  headers: {
    'Content-Type': 'application/json',
  },
})

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('p2p_access_token')
  if (token && token !== 'mock-jwt-token-proof2pay') {
    config.headers.Authorization = `Bearer ${token}`
  }
  if (config.data instanceof FormData && config.headers) {
    delete config.headers['Content-Type']
  }
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error?.config as (typeof error.config & { _retriedFallback?: boolean }) | undefined
    const isLocalhostApi = (config?.baseURL || env.apiBaseUrl).includes('localhost:8000')
    const isNetworkError = error?.code === 'ERR_NETWORK' || error?.message === 'Network Error'

    if (config && isLocalhostApi && isNetworkError && !config._retriedFallback) {
      config._retriedFallback = true
      config.baseURL = PRODUCTION_FALLBACK_API
      return apiClient.request(config)
    }

    const status = error?.response?.status
    const requestUrl = String(config?.url || '')
    const isAuthRequest = requestUrl.includes('/auth/')
    const storedToken = localStorage.getItem('p2p_access_token')
    const isSessionExpired = status === 401 && !isAuthRequest && Boolean(storedToken)

    if (isSessionExpired) {
      localStorage.removeItem('p2p_user')
      localStorage.removeItem('p2p_access_token')
      window.dispatchEvent(new CustomEvent('p2p:session-expired'))
    }

    const isTimeout =
      error?.code === 'ECONNABORTED' ||
      String(error?.message || '').toLowerCase().includes('timeout')
    const message = isSessionExpired
      ? 'Your session expired. Please sign in again to continue.'
      : isTimeout
        ? 'The server is waking up from sleep. Please wait a few seconds and try again.'
        : error?.response?.data?.detail ||
          error?.message ||
          'An unexpected network error occurred.'
    const wrapped = new Error(message) as Error & { status?: number }
    wrapped.status = status
    return Promise.reject(wrapped)
  }
)

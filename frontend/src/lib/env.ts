export const env = {
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1',
  useMockData: import.meta.env.VITE_USE_MOCK_DATA !== 'false',
  googleClientId:
    import.meta.env.VITE_GOOGLE_CLIENT_ID ||
    '831576362036-s1nin0g39v48mssm8rqpgnfleb487okd.apps.googleusercontent.com',
} as const

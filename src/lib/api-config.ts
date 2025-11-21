// API configuration
// In production, this should be set via environment variables
// Note: VITE_API_BASE_URL should include the /v1 version prefix
const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/v1'
export const API_BASE_URL = BASE_URL.endsWith('/v1') ? BASE_URL : `${BASE_URL}/v1`

/**
 * Get headers for API requests
 * Note: Authentication is not required for UI-related endpoints
 */
export function getAuthHeaders(): HeadersInit {
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  }
  
  // Add client type header (required by backend)
  headers['Client-Type'] = 'web_app'
  
  return headers
}

/**
 * Make an API request with proper error handling
 */
export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`
  const response = await fetch(url, {
    ...options,
    headers: {
      ...getAuthHeaders(),
      ...options.headers,
    },
  })

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    throw new Error(errorData.errors?.message || errorData.message || `API request failed: ${response.statusText}`)
  }

  const data = await response.json()
  return data.data || data
}


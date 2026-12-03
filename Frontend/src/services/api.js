const API_BASE = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/$/, '')

export function getToken() {
  return Boolean(localStorage.getItem('giro_user'))
}

let refreshPromise = null

async function tryRefreshSession() {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

export async function apiRequest(path, options = {}) {
  const { _retried, ...fetchOptions } = options
  const response = await fetch(`${API_BASE}${path}`, {
    ...fetchOptions,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(fetchOptions.headers || {}),
    },
  })

  if (
    response.status === 401 &&
    !_retried &&
    !path.startsWith('/auth/login') &&
    !path.startsWith('/auth/register') &&
    !path.startsWith('/auth/refresh')
  ) {
    const refreshed = await tryRefreshSession()
    if (refreshed) {
      return apiRequest(path, { ...options, _retried: true })
    }
  }

  const body = await response.json().catch(() => null)
  if (!response.ok) {
    const error = new Error(body?.error || 'Erro ao comunicar com o servidor')
    error.status = response.status
    error.details = body?.details
    throw error
  }
  return body
}

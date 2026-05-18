const DEFAULT_APP_ORIGIN = 'https://alt-tab-iota.vercel.app'

export function getAppOrigin() {
  if (typeof window !== 'undefined') return window.location.origin

  return (import.meta.env.VITE_APP_BASE_URL ?? DEFAULT_APP_ORIGIN).replace(/\/+$/, '')
}

export function getAppUrl(path = '/') {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  return `${getAppOrigin()}${normalizedPath}`
}

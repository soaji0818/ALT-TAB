type AuthPersistenceMode = 'local' | 'session'

const AUTH_PERSISTENCE_KEY = 'alt-tab-auth-persistence'

function getBrowserStorage(mode: AuthPersistenceMode): Storage | null {
  if (typeof window === 'undefined') return null
  return mode === 'local' ? window.localStorage : window.sessionStorage
}

function getPersistenceMode(): AuthPersistenceMode {
  if (typeof window === 'undefined') return 'local'
  return window.localStorage.getItem(AUTH_PERSISTENCE_KEY) === 'session'
    ? 'session'
    : 'local'
}

export function setAuthPersistence(remember: boolean) {
  if (typeof window === 'undefined') return

  window.localStorage.setItem(AUTH_PERSISTENCE_KEY, remember ? 'local' : 'session')
}

export const authStorage: Storage = {
  get length() {
    return getBrowserStorage(getPersistenceMode())?.length ?? 0
  },
  clear() {
    // Supabase auth uses removeItem for session cleanup; avoid wiping unrelated app data.
  },
  getItem(key: string) {
    return getBrowserStorage(getPersistenceMode())?.getItem(key) ?? null
  },
  key(index: number) {
    return getBrowserStorage(getPersistenceMode())?.key(index) ?? null
  },
  removeItem(key: string) {
    window.localStorage.removeItem(key)
    window.sessionStorage.removeItem(key)
  },
  setItem(key: string, value: string) {
    const mode = getPersistenceMode()
    const storage = getBrowserStorage(mode)
    const otherStorage = getBrowserStorage(mode === 'local' ? 'session' : 'local')

    storage?.setItem(key, value)
    otherStorage?.removeItem(key)
  },
}

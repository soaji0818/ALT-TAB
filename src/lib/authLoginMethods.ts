import { supabase } from './supabaseClient.ts'

export type LoginProvider = 'email' | 'google' | 'github'

type AuthLoginMethodUnavailableReason = 'migration_missing' | 'rpc_error'

type AuthLoginMethod =
  | { status: 'password'; providers: LoginProvider[] }
  | { status: 'social'; providers: LoginProvider[] }
  | { status: 'not_found'; providers: [] }
  | {
      status: 'unavailable'
      providers: LoginProvider[]
      reason: AuthLoginMethodUnavailableReason
    }

type SessionLike = {
  user?: {
    email?: string | null
    app_metadata?: { provider?: string }
    identities?: Array<{ provider?: string | null }> | null
  } | null
} | null

const STORAGE_KEY = 'alt_tab_auth_login_methods'

const normalizeEmail = (email: string) => email.trim().toLowerCase()

const getUnavailableReason = (error: {
  code?: string | null
  message?: string | null
  details?: string | null
}): AuthLoginMethodUnavailableReason => {
  if (error.code === 'PGRST202') return 'migration_missing'

  const normalizedErrorMessage = [error.message, error.details]
    .filter((value): value is string => Boolean(value))
    .join(' ')
    .toLowerCase()

  if (normalizedErrorMessage.includes('get_auth_login_methods') && normalizedErrorMessage.includes('schema cache')) {
    return 'migration_missing'
  }

  return 'rpc_error'
}

const normalizeProvider = (provider?: string | null): LoginProvider | null => {
  if (provider === 'email' || provider === 'password') return 'email'
  if (provider === 'google' || provider === 'github') return provider
  return null
}

const uniqueProviders = (providers: Array<LoginProvider | null>) =>
  Array.from(new Set(providers.filter((provider): provider is LoginProvider => !!provider)))

const getStoredProviders = (email: string): LoginProvider[] => {
  if (typeof window === 'undefined') return []

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    if (!stored) return []

    const methods = JSON.parse(stored) as Record<string, LoginProvider[]>
    return methods[normalizeEmail(email)] ?? []
  } catch {
    return []
  }
}

export const rememberLoginProviders = (email: string, providers: LoginProvider[]) => {
  if (typeof window === 'undefined') return

  const normalizedEmail = normalizeEmail(email)
  if (!normalizedEmail || providers.length === 0) return

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    const methods = stored ? (JSON.parse(stored) as Record<string, LoginProvider[]>) : {}
    methods[normalizedEmail] = uniqueProviders([...(methods[normalizedEmail] ?? []), ...providers])
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(methods))
  } catch {
    // Local storage is only a convenience fallback; auth still works without it.
  }
}

export const rememberSessionLoginProviders = (session: SessionLike) => {
  const email = session?.user?.email
  if (!email) return

  const identityProviders = session.user?.identities?.map((identity) => normalizeProvider(identity.provider)) ?? []
  const metadataProvider = normalizeProvider(session.user?.app_metadata?.provider)
  const providers = uniqueProviders([...identityProviders, metadataProvider])

  rememberLoginProviders(email, providers)
}

export const getAuthLoginMethod = async (email: string): Promise<AuthLoginMethod> => {
  const normalizedEmail = normalizeEmail(email)
  if (!normalizedEmail) return { status: 'not_found', providers: [] }

  const { data, error } = await supabase.rpc('get_auth_login_methods', {
    target_email: normalizedEmail,
  })

  if (!error) {
    const providers = uniqueProviders(((data ?? []) as string[]).map((provider) => normalizeProvider(provider)))

    if (providers.includes('email')) return { status: 'password', providers }
    if (providers.length > 0) return { status: 'social', providers }
    return { status: 'not_found', providers: [] }
  }

  const rememberedProviders = getStoredProviders(normalizedEmail)
  if (rememberedProviders.includes('email')) return { status: 'password', providers: rememberedProviders }
  if (rememberedProviders.length > 0) return { status: 'social', providers: rememberedProviders }

  return {
    status: 'unavailable',
    providers: [],
    reason: getUnavailableReason(error),
  }
}

export const getSocialProviderLabel = (providers: LoginProvider[]) => {
  const labels = providers
    .filter((provider) => provider !== 'email')
    .map((provider) => (provider === 'github' ? 'GitHub' : 'Google'))

  return labels.length > 0 ? labels.join(' 또는 ') : '소셜 로그인'
}

import { createClient } from '@supabase/supabase-js'
import { getAppOrigin, getAppUrl } from './appUrl'
import { authStorage } from './authPersistence'

export const appBaseUrl = getAppOrigin()
export const getAppRedirectUrl = getAppUrl

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      storage: authStorage,
      persistSession: true,
    },
  }
)

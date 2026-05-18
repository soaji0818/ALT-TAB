import { useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'

function getSafeNextPath(next: string | null) {
  if (!next || !next.startsWith('/') || next.startsWith('//')) return '/'
  return next
}

export default function AuthCallbackPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  useEffect(() => {
    const nextPath = getSafeNextPath(searchParams.get('next'))
    const timeoutId = window.setTimeout(() => {
      navigate(nextPath, { replace: true })
    }, 250)

    void supabase.auth.getSession().finally(() => {
      window.clearTimeout(timeoutId)
      navigate(nextPath, { replace: true })
    })

    return () => window.clearTimeout(timeoutId)
  }, [navigate, searchParams])

  return null
}

import { useEffect, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { rememberSessionLoginProviders } from '../lib/authLoginMethods'
import { supabase } from '../lib/supabaseClient'

type ProtectedRouteProps = {
  children: ReactNode
}

export default function ProtectedRoute({ children }: ProtectedRouteProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const [authReady, setAuthReady] = useState(false)
  const [isLoggedIn, setIsLoggedIn] = useState(false)

  useEffect(() => {
    let isMounted = true

    void supabase.auth.getSession().then(({ data }) => {
      if (!isMounted) return
      rememberSessionLoginProviders(data.session)
      setIsLoggedIn(!!data.session)
      setAuthReady(true)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      rememberSessionLoginProviders(session)
      setIsLoggedIn(!!session)
      setAuthReady(true)
    })

    return () => {
      isMounted = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!authReady || isLoggedIn) return

    const redirectTimer = window.setTimeout(() => {
      navigate('/login', { replace: true, state: { from: location } })
    }, 500)

    return () => window.clearTimeout(redirectTimer)
  }, [authReady, isLoggedIn, location, navigate])

  if (!authReady) return null

  if (!isLoggedIn) {
    return (
      <main
        style={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          background: '#0D1117',
          color: '#E6EDF3',
          fontFamily: "'Noto Sans KR', system-ui, sans-serif",
        }}
      >
        <section
          role="status"
          aria-live="polite"
          style={{
            width: 'min(360px, calc(100vw - 40px))',
            padding: '28px 24px',
            border: '1px solid rgba(0, 204, 106, 0.28)',
            borderRadius: 8,
            background: 'rgba(28, 35, 51, 0.92)',
            boxShadow: '0 18px 45px rgba(0,0,0,.34)',
            textAlign: 'center',
          }}
        >
          <h1 style={{ marginBottom: 8, fontSize: 20, fontWeight: 700 }}>
            로그인이 필요한 페이지입니다
          </h1>
          <p style={{ color: '#8B949E', fontSize: 14 }}>로그인 페이지로 이동합니다.</p>
        </section>
      </main>
    )
  }

  return children
}

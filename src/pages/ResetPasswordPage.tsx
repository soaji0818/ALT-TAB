import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import altTabLogo from '../assets/ALT_TAB_LOGO.png'
import { rememberLoginProviders } from '../lib/authLoginMethods.ts'
import { supabase } from '../lib/supabaseClient.ts'

const Login001 = '/Login_001.webp'
const Login002 = '/Login_002.webp'

const EyeIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
    <circle cx="12" cy="12" r="3"/>
  </svg>
)

const EyeOffIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
    <line x1="1" y1="1" x2="23" y2="23"/>
  </svg>
)

export default function ResetPasswordPage() {
  const navigate = useNavigate()

  const [checkingSession, setCheckingSession] = useState(true)
  const [hasSession, setHasSession] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showPasswordConfirm, setShowPasswordConfirm] = useState(false)
  const [loading, setLoading] = useState(false)

  const passwordsMatch = passwordConfirm.length > 0 && password === passwordConfirm
  const canSubmit = password.length >= 6 && passwordsMatch

  useEffect(() => {
    let isMounted = true

    void supabase.auth.getSession().then(({ data }) => {
      if (!isMounted) return
      setHasSession(!!data.session)
      setEmail(data.session?.user.email ?? '')
      setCheckingSession(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || session) {
        setHasSession(!!session)
        setEmail(session?.user.email ?? '')
        setCheckingSession(false)
      }
    })

    return () => {
      isMounted = false
      subscription.unsubscribe()
    }
  }, [])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return

    try {
      setLoading(true)
      const { error } = await supabase.auth.updateUser({ password })

      if (error) {
        alert(error.message)
        return
      }

      if (email) {
        rememberLoginProviders(email, ['email'])
      }

      alert('비밀번호가 재설정되었습니다. 다시 로그인해주세요.')
      await supabase.auth.signOut()
      navigate('/login')
    } catch (err) {
      console.error(err)
      alert('비밀번호 재설정 중 오류가 발생했습니다.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#0D1117] text-[#E6EDF3]">
      <Link to="/" className="absolute left-6 top-4 z-20" aria-label="메인 페이지로 이동">
        <img src={altTabLogo} alt="ALT TAB logo" className="w-20" />
      </Link>

      <img src={Login001} alt="" className="pointer-events-none absolute left-20 top-9/10 z-0 w-[630px] -translate-x-1/2 -translate-y-1/2" />
      <img src={Login002} alt="" className="pointer-events-none absolute right-[-170px] top-[-150px] z-0 w-[400px] -rotate-80" />

      <div className="flex min-h-screen items-center justify-center py-12">
        <div
          className="relative z-10 rounded-2xl border border-[#00CC6A]/25 bg-[rgba(28,35,51,0.88)] shadow-[0_24px_80px_rgba(0,0,0,0.38)]"
          style={{ width: '440px', maxWidth: 'calc(100vw - 48px)' }}
        >
          <div style={{ padding: '44px 52px' }}>
            <h1 className="mb-2 text-center text-2xl font-bold text-[#E6EDF3]">비밀번호 재설정</h1>
            <p className="text-center text-xs text-[#8B949E]" style={{ marginBottom: '32px' }}>
              새 비밀번호를 입력해주세요
            </p>

            {checkingSession ? (
              <p className="text-center text-sm text-[#8B949E]">재설정 링크를 확인하는 중입니다...</p>
            ) : !hasSession ? (
              <div className="text-center">
                <p className="mb-6 text-sm leading-6 text-[#8B949E]">
                  재설정 링크가 만료되었거나 유효하지 않습니다.<br />
                  비밀번호 찾기를 다시 진행해주세요.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="h-11 w-full rounded-lg bg-[#00FF88] text-sm font-bold text-[#0D1117] transition hover:bg-[#00CC6A]"
                >
                  로그인 화면으로 돌아가기
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label htmlFor="new-password" className="text-xs font-medium text-[#8B949E]">새 비밀번호</label>
                  <div style={{ position: 'relative' }}>
                    <input
                      id="new-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="새 비밀번호를 입력하세요"
                      style={{ height: '44px', borderRadius: '8px', border: '1px solid rgba(0, 204, 106, 0.32)', background: 'rgba(28, 35, 51, 0.62)', padding: '0 44px 0 16px', fontSize: '14px', color: '#E6EDF3', outline: 'none', width: '100%', boxSizing: 'border-box' }}
                      onFocus={(e) => { e.target.style.borderColor = '#00FF88'; e.target.style.background = 'rgba(28, 35, 51, 0.78)' }}
                      onBlur={(e) => { e.target.style.borderColor = 'rgba(0, 204, 106, 0.32)'; e.target.style.background = 'rgba(28, 35, 51, 0.78)' }}
                    />
                    <button type="button" tabIndex={-1} onClick={() => setShowPassword((value) => !value)}
                      style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: '#8B949E', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
                      {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                    </button>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label htmlFor="new-password-confirm" className="text-xs font-medium text-[#8B949E]">새 비밀번호 확인</label>
                  <div style={{ position: 'relative' }}>
                    <input
                      id="new-password-confirm"
                      type={showPasswordConfirm ? 'text' : 'password'}
                      value={passwordConfirm}
                      onChange={(e) => setPasswordConfirm(e.target.value)}
                      placeholder="새 비밀번호를 다시 입력하세요"
                      style={{
                        height: '44px', borderRadius: '8px',
                        border: `1px solid ${passwordConfirm.length === 0 ? 'rgba(0, 204, 106, 0.32)' : passwordsMatch ? '#00CC6A' : '#FF6B6B'}`,
                        background: '#0D1117', padding: '0 44px 0 16px',
                        fontSize: '14px', color: '#E6EDF3', outline: 'none',
                        width: '100%', boxSizing: 'border-box'
                      }}
                      onFocus={(e) => { e.target.style.background = 'rgba(28, 35, 51, 0.78)' }}
                      onBlur={(e) => { e.target.style.background = 'rgba(28, 35, 51, 0.78)' }}
                    />
                    <button type="button" tabIndex={-1} onClick={() => setShowPasswordConfirm((value) => !value)}
                      style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: '#8B949E', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
                      {showPasswordConfirm ? <EyeOffIcon /> : <EyeIcon />}
                    </button>
                  </div>
                  {passwordConfirm.length > 0 && (
                    <p style={{ fontSize: '12px', color: passwordsMatch ? '#00CC6A' : '#FF6B6B', margin: 0 }}>
                      {passwordsMatch ? '비밀번호가 일치합니다' : '비밀번호가 일치하지 않습니다'}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading || !canSubmit}
                  style={{
                    height: '44px', width: '100%', borderRadius: '8px',
                    background: canSubmit ? '#00FF88' : '#253044',
                    color: '#0D1117', fontSize: '14px', fontWeight: 700,
                    border: 'none', cursor: canSubmit ? 'pointer' : 'not-allowed',
                    transition: 'opacity 0.2s'
                  }}
                >
                  {loading ? '변경 중...' : '비밀번호 변경'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

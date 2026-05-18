import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import altTabLogo from '../assets/ALT_TAB_LOGO.png'
import {
  getAuthLoginMethod,
  rememberLoginProviders,
} from '../lib/authLoginMethods.ts'
import { getAppUrl } from '../lib/appUrl.ts'
import { setAuthPersistence } from '../lib/authPersistence.ts'
import { supabase } from '../lib/supabaseClient.ts'

const Login001 = '/Login_001.webp'
const Login002 = '/Login_002.webp'

const authMotionCss = `
  @keyframes authBlobFloat {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(-18px); }
  }

  @keyframes authCardEnter {
    from {
      opacity: 0;
      transform: translateY(22px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  @keyframes authCardExit {
    0% {
      opacity: 1;
      transform: scale(1);
    }
    42% {
      opacity: 1;
      transform: scale(1.02);
    }
    100% {
      opacity: 0;
      transform: scale(1.02);
    }
  }

  @keyframes authShake {
    0%, 100% { transform: translateX(0); }
    18% { transform: translateX(-8px); }
    36% { transform: translateX(7px); }
    54% { transform: translateX(-5px); }
    72% { transform: translateX(4px); }
  }

  @keyframes authIconPop {
    0% { transform: scale(0.85); }
    62% { transform: scale(1.08); }
    100% { transform: scale(1); }
  }

  .auth-blob {
    animation: authBlobFloat 6s ease-in-out infinite;
  }

  .auth-blob.delay {
    animation-delay: -2.4s;
  }

  .auth-card-enter {
    animation: authCardEnter 0.55s ease-out both;
  }

  .auth-card-success {
    animation: authCardExit 0.34s ease-in both;
    pointer-events: none;
  }

  .auth-login-shake {
    animation: authShake 0.42s ease-in-out;
  }

  .auth-eye-pop svg {
    animation: authIconPop 0.18s ease-out;
  }
`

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

const RESET_LOOKUP_SETUP_NOTICE =
  '\uacc4\uc815 \uc548\ub0b4 \uc124\uc815\uc744 \ud655\uc778\ud558\uc9c0 \ubabb\ud588\uc5b4\uc694. \uc785\ub825\ud55c \uc774\uba54\uc77c\uc758 \uac00\uc785 \ubc29\uc2dd\uc5d0 \ub9de\ub294 \uc548\ub0b4\ub97c \ud655\uc778\ud574\uc8fc\uc138\uc694.'
const RESET_LOOKUP_FALLBACK_NOTICE =
  '\uacc4\uc815 \uc720\ud615\uc744 \ud655\uc778\ud558\uc9c0 \ubabb\ud588\uc9c0\ub9cc, \ube44\ubc00\ubc88\ud638 \ub85c\uadf8\uc778 \uacc4\uc815\uc774\ub77c\uba74 \uc7ac\uc124\uc815 \uba54\uc77c\uc744 \ubc1b\uc744 \uc218 \uc788\uc5b4\uc694.'

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const locationState = location.state as
    | { from?: { pathname: string; search: string; hash: string } }
    | null
  const redirectPath = locationState?.from
    ? `${locationState.from.pathname}${locationState.from.search}${locationState.from.hash}`
    : '/'

  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [remember, setRemember] = useState(false)
  const [loading, setLoading] = useState(false)
  const [loginError, setLoginError] = useState<string | null>(null)
  const [hasCardEntered, setHasCardEntered] = useState(false)
  const [isLoginShaking, setIsLoginShaking] = useState(false)
  const [isLoginSuccess, setIsLoginSuccess] = useState(false)
  const [isPwToggleAnimating, setIsPwToggleAnimating] = useState(false)
  const [isResetModalOpen, setIsResetModalOpen] = useState(false)
  const [resetEmail, setResetEmail] = useState('')
  const [resetSentEmail, setResetSentEmail] = useState('')
  const [resetStep, setResetStep] = useState<'request' | 'sent'>('request')
  const [resetLookupNotice, setResetLookupNotice] = useState<string | null>(null)
  const [resetLoading, setResetLoading] = useState(false)

  const canSubmit = !!email.trim() && !!pw.trim()
  const canRequestReset = !!resetEmail.trim()
  const socialButtonClassName =
    'flex h-12 w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#1C2333] text-sm font-medium text-[#E6EDF3] transition hover:border-[#00FF88]/40 hover:bg-[#253044]'

  const triggerLoginError = (message: string) => {
    setLoginError(message)
    setIsLoginShaking(false)
    window.requestAnimationFrame(() => setIsLoginShaking(true))
  }

  const handleOAuth = async (provider: 'google' | 'github') => {
    setAuthPersistence(remember)

    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: getAppUrl(`/auth/callback?next=${encodeURIComponent(redirectPath)}`),
      },
    })

    if (error) {
      alert(error.message)
    }
  }

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    let shouldKeepLoading = false
    try {
      setLoading(true)
      setLoginError(null)
      setAuthPersistence(remember)

      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password: pw.trim(),
      })
      if (error) {
        triggerLoginError('이메일 또는 비밀번호가 올바르지 않습니다.')
        return
      }
      rememberLoginProviders(email.trim(), ['email'])
      shouldKeepLoading = true
      setIsLoginSuccess(true)
      window.setTimeout(() => {
        navigate(redirectPath, { replace: true })
      }, 340)
    } catch (err) {
      console.error(err)
      triggerLoginError('로그인 중 오류가 발생했습니다.')
    } finally {
      if (!shouldKeepLoading) setLoading(false)
    }
  }

  const handlePasswordVisibilityToggle = () => {
    setShowPw((value) => !value)
    setIsPwToggleAnimating(true)
    window.setTimeout(() => setIsPwToggleAnimating(false), 190)
  }

  const openResetModal = () => {
    setResetEmail(email.trim())
    setResetSentEmail('')
    setResetLookupNotice(null)
    setResetStep('request')
    setIsResetModalOpen(true)
  }

  const closeResetModal = () => {
    setIsResetModalOpen(false)
    setResetLoading(false)
    setResetLookupNotice(null)
  }

  const handlePasswordReset = async (e: FormEvent) => {
    e.preventDefault()
    if (!canRequestReset) return

    try {
      setResetLoading(true)
      setResetLookupNotice(null)
      const targetEmail = resetEmail.trim()
      const loginMethod = await getAuthLoginMethod(targetEmail)

      if (loginMethod.status === 'social') {
        setResetSentEmail(targetEmail)
        setResetLookupNotice(null)
        setResetStep('sent')
        return
      }

      if (loginMethod.status === 'not_found') {
        setResetSentEmail(targetEmail)
        setResetLookupNotice(null)
        setResetStep('sent')
        return
      }

      if (loginMethod.status === 'unavailable') {
        setResetLookupNotice(
          loginMethod.reason === 'migration_missing'
            ? RESET_LOOKUP_SETUP_NOTICE
            : RESET_LOOKUP_FALLBACK_NOTICE,
        )
      }

      const { error } = await supabase.auth.resetPasswordForEmail(targetEmail, {
        redirectTo: getAppUrl('/reset-password'),
      })

      if (error) {
        alert(error.message)
        return
      }

      setResetSentEmail(targetEmail)
      setResetStep('sent')
    } catch (err) {
      console.error(err)
      alert('비밀번호 재설정 메일 발송 중 오류가 발생했습니다.')
    } finally {
      setResetLoading(false)
    }
  }

  const handleGoogle = () => void handleOAuth('google')
  const handleGitHub = () => void handleOAuth('github')

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#0D1117] text-[#E6EDF3]">
      <style>{authMotionCss}</style>

      {/* 좌상단 로고 */}
      <Link to="/" className="absolute left-6 top-4 z-20" aria-label="메인 페이지로 이동">
        <img src={altTabLogo} alt="ALT TAB logo" className="w-20" />
      </Link>

      {/* 배경 데코 */}
      <div className="auth-blob pointer-events-none absolute left-20 top-9/10 z-0 -translate-x-1/2 -translate-y-1/2">
        <img src={Login001} alt="" className="w-[630px]" />
      </div>
      <div className="auth-blob delay pointer-events-none absolute right-[-170px] top-[-150px] z-0">
        <img src={Login002} alt="" className="w-[400px] -rotate-80" />
      </div>

      {/* 중앙 정렬 */}
      <div className="flex min-h-screen items-center justify-center py-12">

        {/* 카드 */}
        <div
          className={`${hasCardEntered ? '' : 'auth-card-enter'} relative z-10 rounded-2xl border border-[#00CC6A]/25 bg-[rgba(28,35,51,0.88)] shadow-[0_24px_80px_rgba(0,0,0,0.38)] ${isLoginShaking ? 'auth-login-shake' : ''} ${isLoginSuccess ? 'auth-card-success' : ''}`}
          style={{ width: '440px', maxWidth: 'calc(100vw - 48px)' }}
          onAnimationEnd={(event) => {
            if (event.animationName === 'authCardEnter') setHasCardEntered(true)
            if (event.animationName === 'authShake') setIsLoginShaking(false)
          }}
        >
          <div style={{ padding: '44px 52px' }}>

            {/* 타이틀 */}
            <h1 className="mb-2 text-center text-2xl font-bold text-[#E6EDF3]">로그인</h1>
            <p className="text-center text-xs text-[#8B949E]" style={{ marginBottom: '24px' }}>ALT_TAB과 함께 시작하세요</p>

            {/* 소셜 버튼 */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '32px' }}>
              <button
                type="button"
                onClick={handleGoogle}
                className={socialButtonClassName}
              >
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                  <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908C16.658 14.083 17.64 11.827 17.64 9.2z" fill="#4285F4"/>
                  <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z" fill="#34A853"/>
                  <path d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05"/>
                  <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335"/>
                </svg>
                Google로 계속하기
              </button>

              <button
                type="button"
                onClick={handleGitHub}
                className={socialButtonClassName}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 0C5.37 0 0 5.37 0 12c0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.09-.745.083-.729.083-.729 1.205.085 1.84 1.237 1.84 1.237 1.07 1.834 2.809 1.304 3.495.997.108-.775.418-1.305.762-1.605-2.665-.3-5.467-1.334-5.467-5.931 0-1.31.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.3 1.23A11.51 11.51 0 0 1 12 5.803c1.02.005 2.047.138 3.006.404 2.29-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.628-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .322.218.694.825.576C20.565 21.796 24 17.3 24 12c0-6.63-5.37-12-12-12z"/>
                </svg>
                GitHub로 계속하기
              </button>
            </div>

            {/* 구분선 */}
            <div className="my-8 flex items-center gap-3">
              <div className="h-px flex-1 bg-[#00CC6A]/20" />
              <span className="text-xs text-[#8B949E]">또는 이메일로 로그인</span>
              <div className="h-px flex-1 bg-[#00CC6A]/20" />
            </div>

            {/* 폼 */}
            <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

              {/* 이메일 / ID */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label htmlFor="login-email" className="text-xs font-medium text-[#8B949E]">이메일 / ID</label>
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    if (loginError) setLoginError(null)
                  }}
                  placeholder="아이디를 입력하세요"
                  style={{ height: '44px', borderRadius: '8px', border: '1px solid rgba(0, 204, 106, 0.32)', background: 'rgba(28, 35, 51, 0.62)', padding: '0 16px', fontSize: '14px', color: '#E6EDF3', outline: 'none', width: '100%', boxSizing: 'border-box' }}
                  onFocus={(e) => { e.target.style.borderColor = '#00FF88'; e.target.style.background = 'rgba(28, 35, 51, 0.78)' }}
                  onBlur={(e) => { e.target.style.borderColor = 'rgba(0, 204, 106, 0.32)'; e.target.style.background = 'rgba(28, 35, 51, 0.78)' }}
                />
              </div>

              {/* 비밀번호 */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label htmlFor="login-pw" className="text-xs font-medium text-[#8B949E]">비밀번호</label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="login-pw"
                    type={showPw ? 'text' : 'password'}
                    value={pw}
                    onChange={(e) => {
                      setPw(e.target.value)
                      if (loginError) setLoginError(null)
                    }}
                    placeholder="비밀번호를 입력하세요"
                    style={{ height: '44px', borderRadius: '8px', border: '1px solid rgba(0, 204, 106, 0.32)', background: 'rgba(28, 35, 51, 0.62)', padding: '0 44px 0 16px', fontSize: '14px', color: '#E6EDF3', outline: 'none', width: '100%', boxSizing: 'border-box' }}
                    onFocus={(e) => { e.target.style.borderColor = '#00FF88'; e.target.style.background = 'rgba(28, 35, 51, 0.78)' }}
                    onBlur={(e) => { e.target.style.borderColor = 'rgba(0, 204, 106, 0.32)'; e.target.style.background = 'rgba(28, 35, 51, 0.78)' }}
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={handlePasswordVisibilityToggle}
                    className={isPwToggleAnimating ? 'auth-eye-pop' : undefined}
                    aria-label={showPw ? '비밀번호 숨기기' : '비밀번호 보기'}
                    style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: showPw ? '#1D9E75' : '#8B949E', background: 'none', border: 'none', cursor: 'pointer', padding: 0, transition: 'color 0.16s ease' }}
                  >
                    {showPw ? <EyeOffIcon /> : <EyeIcon />}
                  </button>
                </div>
              </div>

              {loginError && (
                <p className="rounded-lg border border-[#FF6B6B]/30 bg-[#FF6B6B]/10 px-3 py-2 text-xs font-medium leading-5 text-[#FF8A8A]" role="alert">
                  {loginError}
                </p>
              )}

              {/* 로그인 상태 유지 + 비밀번호 찾기 */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '12px', color: '#6b7280' }}>
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    style={{ width: '16px', height: '16px', accentColor: '#00FF88' }}
                  />
                  로그인 상태 유지
                </label>
                <button
                  type="button"
                  onClick={openResetModal}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, fontSize: '12px', fontWeight: 600, color: '#00FF88', textDecoration: 'none' }}
                  onMouseEnter={(e) => (e.currentTarget.style.textDecoration = 'underline')}
                  onMouseLeave={(e) => (e.currentTarget.style.textDecoration = 'none')}
                >
                  비밀번호 찾기
                </button>
              </div>

              {/* 로그인 버튼 */}
              <button
                type="submit"
                disabled={loading || isLoginSuccess || !canSubmit}
                style={{
                  height: '44px', width: '100%', borderRadius: '8px',
                  background: canSubmit ? '#00FF88' : '#253044',
                  color: '#0D1117', fontSize: '14px', fontWeight: 700,
                  border: 'none', cursor: canSubmit ? 'pointer' : 'not-allowed',
                  transition: 'opacity 0.2s',
                }}
              >
                {loading || isLoginSuccess ? '로그인 중...' : '로그인'}
              </button>
            </form>

            {/* 회원가입 링크 */}
            <p className="mt-6 text-center text-xs text-[#8B949E]">
              계정이 없으신가요?{' '}
              <Link to="/signup" className="font-semibold text-[#00CC6A] hover:underline">
                회원가입
              </Link>
            </p>

          </div>
        </div>
      </div>

      {isResetModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 px-5 backdrop-blur-[6px]"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeResetModal()
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="password-reset-title"
            className="relative rounded-[18px] border border-[#00CC6A]/25 bg-[rgba(28,35,51,0.94)] shadow-[0_24px_80px_rgba(0,0,0,0.45)]"
            style={{ width: '444px', maxWidth: 'calc(100vw - 40px)', padding: '38px 0 34px' }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={closeResetModal}
              className="absolute right-7 top-7 text-2xl leading-none text-[#8B949E] transition hover:text-[#E6EDF3]"
              aria-label="비밀번호 찾기 팝업 닫기"
            >
              ×
            </button>

            <div style={{ width: '368px', maxWidth: 'calc(100% - 64px)', margin: '0 auto' }}>
              {resetStep === 'request' ? (
                <>
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#00CC6A]/15 text-[#00CC6A]" style={{ marginBottom: '30px' }}>
                    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="5" y="11" width="14" height="10" rx="2" />
                      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                    </svg>
                  </div>

                  <div style={{ marginBottom: '32px' }}>
                    <h2 id="password-reset-title" className="text-2xl font-bold text-[#E6EDF3]" style={{ marginBottom: '8px' }}>비밀번호 찾기</h2>
                    <p className="text-sm text-[#8B949E]">가입한 이메일로 재설정 링크를 보내드려요</p>
                  </div>

                  <form onSubmit={handlePasswordReset} className="flex flex-col gap-6">
                    <div className="flex flex-col gap-3">
                      <label htmlFor="reset-email" className="text-xs font-semibold text-[#8B949E]">이메일</label>
                      <input
                        id="reset-email"
                        type="email"
                        value={resetEmail}
                        onChange={(e) => setResetEmail(e.target.value)}
                        placeholder="example@email.com"
                        className="h-12 rounded-lg border border-[#00CC6A]/30 bg-[#0D1117] px-4 text-sm text-[#E6EDF3] outline-none transition focus:border-[#00FF88]"
                        style={{ width: '100%', boxSizing: 'border-box' }}
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={resetLoading || !canRequestReset}
                      className="h-12 rounded-lg bg-[#00FF88] text-sm font-bold text-[#0D1117] transition hover:bg-[#00CC6A] disabled:cursor-not-allowed disabled:bg-[#253044] disabled:text-[#8B949E]"
                      style={{ width: '100%' }}
                    >
                      {resetLoading ? '보내는 중...' : '재설정 링크 보내기'}
                    </button>
                  </form>

                  <p className="mt-7 text-center text-sm text-[#8B949E]">
                    로그인 화면으로{' '}
                    <button type="button" onClick={closeResetModal} className="font-semibold text-[#00CC6A] hover:underline">
                      돌아가기
                    </button>
                  </p>
                </>
              ) : (
                <div className="py-2 text-center">
                  <div className="mx-auto mb-8 flex h-12 w-12 items-center justify-center rounded-full bg-[#00CC6A]/15 text-[#00FF88]">
                    <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4 4h16v16H4z" />
                      <path d="m22 6-10 7L2 6" />
                    </svg>
                  </div>

                  <h2 id="password-reset-title" className="mb-5 text-2xl font-bold text-[#E6EDF3]">이메일을 확인해주세요.</h2>
                  <p className="mb-4 text-sm font-bold text-[#E6EDF3]">{resetSentEmail}</p>
                  {resetLookupNotice && (
                    <p className="mb-6 rounded-lg bg-[#FF6B6B]/10 px-4 py-3 text-left text-xs leading-5 text-[#FF6B6B]">
                      {resetLookupNotice}
                    </p>
                  )}
                  <p className="mb-10 text-sm leading-7 text-[#8B949E]">
                    비밀번호 재설정 요청이 접수되었어요.<br />
                    이메일 로그인 계정인 경우 재설정 메일이 발송됩니다.
                  </p>

                  <button
                    type="button"
                    onClick={closeResetModal}
                    className="h-12 w-full rounded-lg border border-[#00CC6A]/30 bg-[#0D1117] text-sm font-medium text-[#E6EDF3] transition hover:border-[#00FF88]"
                  >
                    로그인 화면으로 돌아가기
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

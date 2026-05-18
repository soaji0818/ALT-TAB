import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import altTabLogo from '../assets/ALT_TAB_LOGO.png'
import { getAppUrl } from '../lib/appUrl.ts'
import { getAuthLoginMethod, rememberLoginProviders } from '../lib/authLoginMethods.ts'
import { supabase } from '../lib/supabaseClient.ts'

const Login001 = '/Login_001.webp'
const Login002 = '/Login_002.webp'
const ALREADY_SIGNED_UP_MESSAGE = '이미 가입된 이메일입니다. 로그인해주세요.'

type PolicyModal = 'terms' | 'privacy' | null

const policyContent = {
  terms: {
    title: '이용약관',
    paragraphs: [
      'ALT TAB은 학습 및 업무형 미니게임 서비스를 제공합니다.',
      '사용자는 타인의 계정을 사용하거나 서비스 운영을 방해하는 행위를 해서는 안 됩니다.',
      '서비스 기록, 점수, 랭킹은 운영 및 품질 개선을 위해 저장될 수 있습니다.',
      '서비스는 사전 안내 후 변경되거나 중단될 수 있습니다.',
    ],
  },
  privacy: {
    title: '개인정보처리방침',
    paragraphs: [
      '회원가입과 로그인 처리를 위해 이메일, 닉네임, 인증 제공자 정보를 처리합니다.',
      '게임 점수, 완료 수, 플레이 기록은 랭킹 제공과 서비스 개선을 위해 저장될 수 있습니다.',
      '수집된 정보는 인증, 랭킹, 고객 지원 목적 외로 사용하지 않습니다.',
      '사용자는 관련 법령에 따라 개인정보 열람, 정정, 삭제를 요청할 수 있습니다.',
    ],
  },
} as const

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

  .auth-blob {
    animation: authBlobFloat 6s ease-in-out infinite;
  }

  .auth-blob.delay {
    animation-delay: -2.4s;
  }

  .auth-card-enter {
    animation: authCardEnter 0.55s ease-out both;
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

export default function SignupPage() {
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [pwConfirm, setPwConfirm] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [showPwConfirm, setShowPwConfirm] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const [loading, setLoading] = useState(false)
  const [policyModal, setPolicyModal] = useState<PolicyModal>(null)

  const pwMatch = pwConfirm.length > 0 && pw === pwConfirm
  const canSubmit = !!name.trim() && !!email.trim() && !!pw.trim() && pwMatch && agreed

  const handleOAuth = async (provider: 'google' | 'github') => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: getAppUrl('/auth/callback?next=%2F'),
      },
    })

    if (error) {
      alert(error.message)
    }
  }

  const handleSignup = async (e: FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    try {
      setLoading(true)
      const targetEmail = email.trim()
      const loginMethod = await getAuthLoginMethod(targetEmail)

      if (loginMethod.status === 'password' || loginMethod.status === 'social') {
        alert(ALREADY_SIGNED_UP_MESSAGE)
        navigate('/login')
        return
      }

      const { data, error } = await supabase.auth.signUp({
        email: targetEmail,
        password: pw.trim(),
        options: {
          data: { nickname: name.trim() },
          emailRedirectTo: getAppUrl('/login'),
        },
      })

      if (error) {
        const normalizedMessage = error.message.toLowerCase()
        if (
          normalizedMessage.includes('already') ||
          normalizedMessage.includes('registered') ||
          normalizedMessage.includes('exists')
        ) {
          alert(ALREADY_SIGNED_UP_MESSAGE)
          navigate('/login')
          return
        }

        alert(error.message)
        return
      }

      if (data.user && data.user.identities?.length === 0) {
        alert(ALREADY_SIGNED_UP_MESSAGE)
        navigate('/login')
        return
      }

      rememberLoginProviders(targetEmail, ['email'])
      if (data.session) { alert('회원가입이 완료되었습니다.'); navigate('/'); return }
      alert('회원가입이 완료되었습니다. 이메일 인증 후 로그인해주세요.')
      navigate('/login')
    } catch (err) {
      console.error(err)
      alert('회원가입 중 오류가 발생했습니다.')
    } finally {
      setLoading(false)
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

        {/* 카드: 너비 고정, 좌우 마진으로 화면 이탈 방지 */}
        <div
          className="auth-card-enter relative z-10 rounded-2xl border border-[#00CC6A]/25 bg-[rgba(28,35,51,0.88)] shadow-[0_24px_80px_rgba(0,0,0,0.38)]"
          style={{ width: '440px', maxWidth: 'calc(100vw - 48px)' }}
        >
          {/* 내부 패딩을 inline style로 확실하게 고정 */}
          <div style={{ padding: '44px 52px' }}>

            {/* 타이틀 */}
            <h1 className="mb-2 text-center text-2xl font-bold text-[#E6EDF3]">회원가입</h1>
            <p className="text-center text-xs text-[#8B949E]" style={{ marginBottom: '24px' }}>ALT_TAB과 함께 시작하세요</p>

            {/* 소셜 버튼 */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '32px' }}>
              <button
                type="button"
                onClick={handleGoogle}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#1C2333] text-sm font-medium text-[#E6EDF3] transition hover:border-[#00FF88]/40 hover:bg-[#253044]"
              >
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                  <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908C16.658 14.083 17.64 11.827 17.64 9.2z" fill="#4285F4"/>
                  <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z" fill="#34A853"/>
                  <path d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05"/>
                  <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335"/>
                </svg>
                Google로 가입하기
              </button>

              <button
                type="button"
                onClick={handleGitHub}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#1C2333] text-sm font-medium text-[#E6EDF3] transition hover:border-[#00FF88]/40 hover:bg-[#253044]"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 0C5.37 0 0 5.37 0 12c0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.09-.745.083-.729.083-.729 1.205.085 1.84 1.237 1.84 1.237 1.07 1.834 2.809 1.304 3.495.997.108-.775.418-1.305.762-1.605-2.665-.3-5.467-1.334-5.467-5.931 0-1.31.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.3 1.23A11.51 11.51 0 0 1 12 5.803c1.02.005 2.047.138 3.006.404 2.29-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.628-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .322.218.694.825.576C20.565 21.796 24 17.3 24 12c0-6.63-5.37-12-12-12z"/>
                </svg>
                GitHub로 가입하기
              </button>
            </div>

            {/* 구분선 */}
            <div className="my-8 flex items-center gap-3">
              <div className="h-px flex-1 bg-[#00CC6A]/20" />
              <span className="text-xs text-[#8B949E]">또는 이메일로 가입</span>
              <div className="h-px flex-1 bg-[#00CC6A]/20" />
            </div>

            {/* 폼 */}
            <form onSubmit={handleSignup} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

              {/* 이름 */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label htmlFor="signup-name" className="text-xs font-medium text-[#8B949E]">이름</label>
                <input
                  id="signup-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="이름을 입력하세요"
                  style={{ height: '44px', borderRadius: '8px', border: '1px solid rgba(0, 204, 106, 0.32)', background: 'rgba(28, 35, 51, 0.62)', padding: '0 16px', fontSize: '14px', color: '#E6EDF3', outline: 'none', width: '100%', boxSizing: 'border-box' }}
                  onFocus={(e) => { e.target.style.borderColor = '#00FF88'; e.target.style.background = 'rgba(28, 35, 51, 0.78)' }}
                  onBlur={(e) => { e.target.style.borderColor = 'rgba(0, 204, 106, 0.32)'; e.target.style.background = 'rgba(28, 35, 51, 0.78)' }}
                />
              </div>

              {/* 이메일 */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label htmlFor="signup-email" className="text-xs font-medium text-[#8B949E]">이메일</label>
                <input
                  id="signup-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="이메일을 입력하세요"
                  style={{ height: '44px', borderRadius: '8px', border: '1px solid rgba(0, 204, 106, 0.32)', background: 'rgba(28, 35, 51, 0.62)', padding: '0 16px', fontSize: '14px', color: '#E6EDF3', outline: 'none', width: '100%', boxSizing: 'border-box' }}
                  onFocus={(e) => { e.target.style.borderColor = '#00FF88'; e.target.style.background = 'rgba(28, 35, 51, 0.78)' }}
                  onBlur={(e) => { e.target.style.borderColor = 'rgba(0, 204, 106, 0.32)'; e.target.style.background = 'rgba(28, 35, 51, 0.78)' }}
                />
              </div>

              {/* 비밀번호 */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label htmlFor="signup-pw" className="text-xs font-medium text-[#8B949E]">비밀번호</label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="signup-pw"
                    type={showPw ? 'text' : 'password'}
                    value={pw}
                    onChange={(e) => setPw(e.target.value)}
                    placeholder="비밀번호를 입력하세요"
                    style={{ height: '44px', borderRadius: '8px', border: '1px solid rgba(0, 204, 106, 0.32)', background: 'rgba(28, 35, 51, 0.62)', padding: '0 44px 0 16px', fontSize: '14px', color: '#E6EDF3', outline: 'none', width: '100%', boxSizing: 'border-box' }}
                    onFocus={(e) => { e.target.style.borderColor = '#00FF88'; e.target.style.background = 'rgba(28, 35, 51, 0.78)' }}
                    onBlur={(e) => { e.target.style.borderColor = 'rgba(0, 204, 106, 0.32)'; e.target.style.background = 'rgba(28, 35, 51, 0.78)' }}
                  />
                  <button type="button" tabIndex={-1} onClick={() => setShowPw(v => !v)}
                    style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: '#8B949E', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
                    {showPw ? <EyeOffIcon /> : <EyeIcon />}
                  </button>
                </div>
              </div>

              {/* 비밀번호 확인 */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label htmlFor="signup-pw-confirm" className="text-xs font-medium text-[#8B949E]">비밀번호 확인</label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="signup-pw-confirm"
                    type={showPwConfirm ? 'text' : 'password'}
                    value={pwConfirm}
                    onChange={(e) => setPwConfirm(e.target.value)}
                    placeholder="비밀번호를 다시 입력하세요"
                    style={{
                      height: '44px', borderRadius: '8px',
                      border: `1px solid ${pwConfirm.length === 0 ? 'rgba(0, 204, 106, 0.32)' : pwMatch ? '#00CC6A' : '#FF6B6B'}`,
                      background: '#0D1117', padding: '0 44px 0 16px',
                      fontSize: '14px', color: '#E6EDF3', outline: 'none',
                      width: '100%', boxSizing: 'border-box'
                    }}
                    onFocus={(e) => { e.target.style.background = 'rgba(28, 35, 51, 0.78)' }}
                    onBlur={(e) => { e.target.style.background = 'rgba(28, 35, 51, 0.78)' }}
                  />
                  <button type="button" tabIndex={-1} onClick={() => setShowPwConfirm(v => !v)}
                    style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: '#8B949E', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
                    {showPwConfirm ? <EyeOffIcon /> : <EyeIcon />}
                  </button>
                </div>
                {pwConfirm.length > 0 && (
                  <p style={{ fontSize: '12px', color: pwMatch ? '#00CC6A' : '#FF6B6B', margin: 0 }}>
                    {pwMatch ? '비밀번호가 일치합니다' : '비밀번호가 일치하지 않습니다'}
                  </p>
                )}
              </div>

              {/* 약관 동의 */}
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '12px', color: '#6b7280' }}>
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  style={{ width: '16px', height: '16px', accentColor: '#00FF88' }}
                />
                <span>
                  <button type="button" onClick={(e) => { e.preventDefault(); setPolicyModal('terms') }} style={{ fontWeight: 600, color: '#00FF88', background: 'none', border: 'none', cursor: 'pointer', padding: 0, fontSize: '12px' }}>이용약관</button>
                  {' '}및{' '}
                  <button type="button" onClick={(e) => { e.preventDefault(); setPolicyModal('privacy') }} style={{ fontWeight: 600, color: '#00FF88', background: 'none', border: 'none', cursor: 'pointer', padding: 0, fontSize: '12px' }}>개인정보처리방침</button>
                  에 동의합니다
                </span>
              </label>

              {/* 회원가입 버튼 */}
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
                {loading ? '가입 중...' : '회원가입'}
              </button>
            </form>

            {/* 로그인 링크 */}
            <p className="mt-6 text-center text-xs text-[#8B949E]">
              이미 계정이 있으신가요?{' '}
              <Link to="/login" className="font-semibold text-[#00CC6A] hover:underline">
                로그인
              </Link>
            </p>

          </div>
        </div>
      </div>

      {policyModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="policy-modal-title"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setPolicyModal(null)
          }}
          style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.62)', padding: '24px' }}
        >
          <div style={{ width: 'min(520px, 100%)', borderRadius: '16px', border: '1px solid rgba(0, 204, 106, 0.28)', background: '#161B22', boxShadow: '0 24px 70px rgba(0,0,0,0.42)', padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '16px', alignItems: 'center', marginBottom: '16px' }}>
              <h2 id="policy-modal-title" style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: '#E6EDF3' }}>
                {policyContent[policyModal].title}
              </h2>
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                aria-label="닫기"
                style={{ border: 'none', background: 'transparent', color: '#8B949E', cursor: 'pointer', fontSize: '24px', lineHeight: 1 }}
              >
                ×
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', color: '#C9D1D9', fontSize: '14px', lineHeight: 1.7 }}>
              {policyContent[policyModal].paragraphs.map((paragraph) => (
                <p key={paragraph} style={{ margin: 0 }}>{paragraph}</p>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setPolicyModal(null)}
              style={{ marginTop: '20px', width: '100%', height: '42px', borderRadius: '8px', border: 'none', background: '#00FF88', color: '#0D1117', fontWeight: 800, cursor: 'pointer' }}
            >
              확인
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

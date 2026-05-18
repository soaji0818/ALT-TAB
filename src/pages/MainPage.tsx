import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import altTabLogo from '../assets/ALT_TAB_LOGO.png'
import { rememberSessionLoginProviders } from '../lib/authLoginMethods.ts'
import { supabase } from '../lib/supabaseClient.ts'

const colors = {
  accent: '#00FF88',
  accentDark: '#00CC6A',
  base: '#0D1117',
  surface: '#1C2333',
  text: '#E6EDF3',
  bg: '#0D1117',
  muted: '#8B949E',
  green: '#22c55e',
  blue: '#3b82f6',
  red: '#FF6B6B',
  yellow: '#f59e0b',
}

const titlePhrases = ['진행중인_업무현황.pptx', '쉿, 업무화면입니다.']
const INTRO_SEEN_KEY = 'alt_tab_main_intro_seen'

const globalCss = `
  @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;700;900&family=Space+Mono:wght@700&display=swap');

  .main-page {
    height: 100vh;
    overflow-x: hidden;
    overflow-y: auto;
    background-color: #0D1117;
    background-image: radial-gradient(circle, rgba(0, 255, 136, 0.14) 1px, transparent 1.5px);
    background-size: 28px 28px;
    color: #E6EDF3;
    font-family: 'Noto Sans KR', sans-serif;
    scrollbar-width: none;
    -ms-overflow-style: none;
  }

  .main-page::-webkit-scrollbar {
    display: none;
  }

  .nav-bar {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    z-index: 100;
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 72px;
    padding: 16px 48px;
    background: rgba(13, 17, 23, 0.88);
    backdrop-filter: blur(14px);
    border-bottom: 1px solid rgba(0, 204, 106, 0.24);
  }

  .nav-link-button,
  .float-card {
    font: inherit;
    border: 0;
    cursor: pointer;
  }

  .brand-button {
    display: none;
  }

  .logo-icon {
    display: grid;
    width: 36px;
    height: 36px;
    place-items: center;
    border-radius: 10px;
    background: #00FF88;
    color: rgba(28, 35, 51, 0.88);
    font-size: 18px;
  }

  .logo-badge,
  .hero-badge,
  .game-badge {
    border: 1px solid rgba(0, 204, 106, 0.46);
    background: rgba(0, 204, 106, 0.12);
    color: #00FF88;
  }

  .logo-badge {
    padding: 2px 6px;
    border-radius: 4px;
    font-size: 10px;
    letter-spacing: 1px;
  }

  .nav-actions {
    display: flex;
    align-items: center;
    gap: 20px;
    margin-left: auto;
  }

  .nav-link-button {
    padding: 9px 16px;
    border: 1px solid #00FF88;
    border-radius: 10px;
    background: transparent;
    color: #00FF88;
    font-size: 13px;
    font-weight: 700;
    transition: transform 0.15s ease, background-color 0.2s ease, color 0.2s ease;
  }

  .nav-link-button:hover {
    transform: translateY(-2px);
    background: rgba(0, 255, 136, 0.1);
    color: #E6EDF3;
  }

  .btn-primary,
  .btn-ghost {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    border-radius: 10px;
    font-family: inherit;
    font-weight: 700;
    cursor: pointer;
    transition: transform 0.15s, box-shadow 0.15s, border-color 0.2s;
  }

  .btn-primary {
    border: 0;
    background: #00FF88;
    color: rgba(28, 35, 51, 0.88);
    padding: 9px 16px;
    font-size: 13px;
  }

  .btn-primary:hover,
  .btn-ghost:hover,
  .float-card:hover {
    transform: translateY(-3px);
  }

  .btn-primary:hover {
    box-shadow: 0 8px 24px rgba(0, 255, 136, 0.28);
  }

  .btn-ghost {
    border: 1.5px solid rgba(0, 204, 106, 0.35);
    background: rgba(28, 35, 51, 0.88);
    color: #E6EDF3;
    padding: 12px 22px;
    font-size: 15px;
  }

  .btn-ghost:hover {
    border-color: #00FF88;
  }

  .hero {
    position: relative;
    z-index: 1;
    display: flex;
    min-height: 100vh;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 120px 24px 80px;
    text-align: center;
  }

  .hero-badge {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 28px;
    padding: 6px 16px;
    border-radius: 999px;
    font-size: 13px;
    font-weight: 700;
    opacity: 1;
    transform: translateY(0) scale(1);
    transform-origin: center;
    transition: opacity 0.55s ease 0.45s, transform 0.8s cubic-bezier(0.16, 1, 0.3, 1), margin-bottom 0.8s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .hero-title {
    display: flex;
    min-height: 1.1em;
    align-items: center;
    justify-content: center;
    margin-bottom: 20px;
    font-size: clamp(48px, 8vw, 88px);
    font-weight: 900;
    line-height: 1.1;
    letter-spacing: -2px;
    transform: translateY(0);
    transition: font-size 1s cubic-bezier(0.16, 1, 0.3, 1), margin-bottom 1s cubic-bezier(0.16, 1, 0.3, 1), transform 1s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .hero:not(.settled) .hero-title {
    margin-bottom: 0;
    font-size: clamp(64px, 10vw, 116px);
    transform: translateY(86px);
  }

  .hero:not(.settled) .hero-badge {
    margin-bottom: 34px;
    opacity: 0;
    transform: translateY(68px) scale(0.96);
    transition-delay: 0s;
  }

  .hero-title span {
    color: #00FF88;
  }

  .typing-caret {
    display: inline-block;
    width: 0.08em;
    height: 0.9em;
    margin-left: 0.1em;
    background: #00FF88;
    animation: caretBlink 0.85s steps(1) infinite;
  }

  @keyframes caretBlink {
    50% {
      opacity: 0;
    }
  }

  .hero-sub {
    margin-bottom: 12px;
    color: #8B949E;
    font-size: 18px;
    font-weight: 600;
  }

  .hero-desc {
    max-width: 520px;
    margin: 0 auto 40px;
    color: #8B949E;
    font-size: 15px;
    line-height: 1.8;
  }

  .hero-copy {
    min-height: 72px;
    margin-bottom: 40px;
    opacity: 0;
    transform: translateY(18px);
    transition: opacity 1.8s ease, transform 1.8s ease;
  }

  .hero-copy.visible {
    opacity: 1;
    transform: translateY(0);
  }

  .cards-scene {
    position: relative;
    width: 100%;
    max-width: 1100px;
    min-height: 440px;
    margin: 50px auto 0;
  }

  .slack-notice {
    position: absolute;
    right: 20%;
    top: 178px;
    z-index: 4;
    display: grid;
    gap: 4px;
    min-width: 220px;
    padding: 14px 16px;
    border: 1px solid rgba(0, 255, 136, 0.34);
    border-radius: 12px;
    background: rgba(13, 17, 23, 0.94);
    box-shadow: 0 16px 42px rgba(0, 0, 0, 0.28);
    color: #E6EDF3;
    text-align: left;
    opacity: 0;
    pointer-events: none;
    transform: translateY(10px);
    transition: opacity 0.22s ease, transform 0.22s ease;
  }

  .slack-notice.visible {
    opacity: 1;
    transform: translateY(0);
  }

  .slack-notice-title {
    color: #00FF88;
    font-size: 13px;
    font-weight: 900;
  }

  .slack-notice-text {
    color: #C9D1D9;
    font-size: 12px;
    font-weight: 700;
  }

  .float-card {
    position: absolute;
    opacity: 0;
    transform: translateY(96px);
    padding: 20px;
    border-radius: 18px;
    border: 1px solid rgba(0, 0, 0, 0.06);
    background: rgba(28, 35, 51, 0.88);
    box-shadow: 0 4px 32px rgba(0, 0, 0, 0.08), 0 1px 4px rgba(0, 0, 0, 0.04);
    text-align: left;
    transition: opacity 0.9s ease, transform 0.9s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.2s ease, border-color 0.2s ease;
  }

  button.float-card {
    font: inherit;
  }

  .cards-scene.in-view .float-card {
    opacity: 1;
    transform: translateY(0);
    transition-delay: 0.18s;
  }

  .cards-scene.in-view .float-card:hover {
    transform: translateY(-6px);
  }

  .cards-scene.in-view .float-card:nth-child(2) {
    transition-delay: 0.28s;
  }

  .cards-scene.in-view .float-card:nth-child(3) {
    transition-delay: 0.46s;
  }

  .cards-scene.in-view .float-card:nth-child(4) {
    transition-delay: 0.64s;
  }

  .float-card:hover {
    transform: translateY(-6px);
    border-color: rgba(0, 255, 136, 0.4);
    box-shadow: 0 8px 24px rgba(0, 255, 136, 0.08);
  }

  .float-card.focus-pulse {
    border-color: rgba(0, 255, 136, 0.82);
    box-shadow: 0 0 0 3px rgba(0, 255, 136, 0.2), 0 18px 42px rgba(0, 255, 136, 0.18);
    animation: cardFocusPulse 1.1s ease both;
  }

  @keyframes cardFocusPulse {
    0% {
      transform: translateY(0) scale(1);
    }
    35% {
      transform: translateY(-5px) scale(1.025);
    }
    100% {
      transform: translateY(0) scale(1);
    }
  }

  .card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 14px;
  }

  .card-title {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 15px;
    font-weight: 800;
  }

  .app-icon {
    display: grid;
    width: 28px;
    height: 28px;
    place-items: center;
    border-radius: 8px;
    color: rgba(28, 35, 51, 0.88);
    font-size: 13px;
    font-weight: 900;
  }

  .game-badge {
    padding: 3px 8px;
    border-radius: 999px;
    font-size: 10px;
    font-weight: 800;
  }

  .section {
    position: relative;
    z-index: 1;
    max-width: 1100px;
    margin: 0 auto;
    padding: 80px 24px;
  }

  .feature-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: 20px;
  }

  .feature-card {
    padding: 28px;
    border-radius: 20px;
    border: 1px solid rgba(0, 0, 0, 0.06);
    background: rgba(28, 35, 51, 0.88);
  }

  .site-footer {
    position: relative;
    z-index: 1;
    padding: 34px 48px 38px;
    border-top: 1px solid rgba(230, 237, 243, 0.14);
    background: rgba(0, 0, 0, 0.58);
    color: #8B949E;
  }

  .footer-inner {
    display: grid;
    max-width: 1300px;
    margin: 0 auto;
    gap: 28px;
  }

  .footer-bottom {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 24px;
  }

  .footer-main {
    display: grid;
    grid-template-columns: minmax(180px, 0.55fr) minmax(360px, 1.45fr) auto;
    align-items: center;
    gap: 44px;
  }

  .footer-brand-logo {
    width: 96px;
  }

  .footer-team-title {
    margin: 0 0 12px;
    color: #E6EDF3;
    font-size: 20px;
    font-weight: 900;
  }

  .footer-info {
    display: grid;
    gap: 6px;
    margin: 0;
    color: #C9D1D9;
    font-size: 12px;
    font-weight: 700;
    line-height: 1.7;
  }

  .footer-socials {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
  }

  .footer-social {
    display: grid;
    width: 42px;
    height: 42px;
    place-items: center;
    border: 1px solid rgba(230, 237, 243, 0.22);
    border-radius: 50%;
    background: transparent;
    color: #E6EDF3;
    cursor: pointer;
    font: inherit;
    font-size: 13px;
    font-weight: 900;
    transition: border-color 0.2s ease, color 0.2s ease, transform 0.15s ease;
  }

  .footer-social:hover,
  .footer-social:focus-visible {
    transform: translateY(-2px);
    border-color: #00FF88;
    color: #00FF88;
    outline: none;
  }

  .footer-copy {
    color: #E6EDF3;
    font-size: 12px;
    font-weight: 700;
    text-align: right;
  }

  @media (max-width: 768px) {
    .nav-bar {
      padding: 14px 20px;
    }

    .cards-scene {
      display: none;
    }

    .site-footer {
      padding: 30px 24px 34px;
    }

    .footer-bottom {
      align-items: flex-start;
      flex-direction: column;
    }

    .footer-main {
      grid-template-columns: 1fr;
      gap: 26px;
    }

    .footer-socials {
      justify-content: flex-start;
    }

    .footer-copy {
      text-align: left;
    }
  }

  @media (min-width: 769px) and (max-width: 1366px) {
    .hero {
      padding-top: 104px;
    }

    .cards-scene {
      max-width: 980px;
      min-height: 410px;
      margin-top: 34px;
      transform: scale(0.94);
      transform-origin: top center;
    }
  }
`

type AppCardProps = {
  onClick: () => void
  cardRef?: { current: HTMLButtonElement | null }
  focused?: boolean
}

function CardHeader({
  letter,
  color,
  name,
  badge,
}: {
  letter: string
  color: string
  name: string
  badge?: string
}) {
  return (
    <div className="card-header">
      <div className="card-title">
        <span className="app-icon" style={{ background: color }}>
          {letter}
        </span>
        {name}
      </div>
      {badge && <span className="game-badge">{badge}</span>}
    </div>
  )
}

function ExcelCard({ onClick, cardRef, focused }: AppCardProps) {
  return (
    <button
      ref={cardRef}
      type="button"
      onClick={onClick}
      className={`float-card${focused ? ' focus-pulse' : ''}`}
      style={{ left: '4%', top: -42, width: 220 }}
    >
      <CardHeader letter="E" color="#217346" name="Excel" badge="타자게임" />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 2 }}>
        {['A', 'B', 'C', 'D', '학번', '이름', '점수', ''].map((cell, index) => (
          <div
            key={`${cell}-${index}`}
            style={{
              padding: '6px 4px',
              border: '1px solid rgba(0, 204, 106, 0.2)',
              borderRadius: 4,
              background: cell === '이름' ? 'rgba(0, 255, 136, 0.16)' : 'rgba(13, 17, 23, 0.5)',
              color: index < 4 ? colors.muted : colors.text,
              textAlign: 'center',
              fontSize: index < 4 ? 11 : 14,
              fontWeight: cell === '이름' ? 800 : 500,
            }}
          >
            {cell}
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10 }}>
        <span style={{ color: colors.muted, fontSize: 12 }}>⏱ 01:30</span>
        <span style={{ color: colors.accent, fontSize: 13, fontWeight: 800 }}>Score 850</span>
      </div>
    </button>
  )
}

function JiraCard({ onClick, cardRef, focused }: AppCardProps) {
  const columns = [
    [colors.red, colors.red, colors.green],
    [colors.blue, colors.blue, colors.green],
    [colors.yellow, colors.red],
    [],
  ]

  return (
    <button
      ref={cardRef}
      type="button"
      onClick={onClick}
      className={`float-card${focused ? ' focus-pulse' : ''}`}
      style={{ left: '20%', top: 170, width: 240 }}
    >
      <CardHeader letter="J" color="#0052cc" name="Jira" badge="공 정리" />
      <div style={{ display: 'flex', justifyContent: 'center', gap: 8 }}>
        {columns.map((balls, columnIndex) => (
          <div key={columnIndex} style={{ textAlign: 'center' }}>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column-reverse',
                alignItems: 'center',
                gap: 4,
                width: 42,
                minHeight: 80,
                padding: 6,
                border: '1.5px solid rgba(0, 204, 106, 0.35)',
                borderRadius: 8,
                background: 'rgba(13, 17, 23, 0.5)',
              }}
            >
              {balls.map((ball, ballIndex) => (
                <span
                  key={`${ball}-${ballIndex}`}
                  style={{ width: 28, height: 28, borderRadius: '50%', background: ball }}
                />
              ))}
            </div>
            <div style={{ marginTop: 4, color: colors.muted, fontSize: 10 }}>
              {['Bug', 'Test', 'Urgent', 'Done'][columnIndex]}
            </div>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10 }}>
        <span style={{ color: colors.muted, fontSize: 12 }}>Stage 2</span>
        <span style={{ color: colors.accent, fontSize: 13, fontWeight: 800 }}>Score 11,320</span>
      </div>
    </button>
  )
}

function CalendarCard({ onClick, cardRef, focused }: AppCardProps) {
  return (
    <button
      ref={cardRef}
      type="button"
      onClick={onClick}
      className={`float-card${focused ? ' focus-pulse' : ''}`}
      style={{ right: '4%', top: 0, width: 230 }}
    >
      <CardHeader letter="C" color={colors.accent} name="Calendar" badge="벽돌깨기" />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {[
          ['월', '화', '수', '목', '금'],
          ['회의', '16일', '테스트', '배포', '개발'],
        ].map((row, rowIndex) => (
          <div key={rowIndex} style={{ display: 'flex', justifyContent: 'center', gap: 4 }}>
            {row.map((tile, index) => (
              <span
                key={`${tile}-${index}`}
                style={{
                  display: 'grid',
                  width: 34,
                  height: 34,
                  placeItems: 'center',
                  borderRadius: 6,
                  background:
                    index % 3 === 0 ? colors.green : index % 2 === 0 ? '#8B949E' : colors.yellow,
                  color: 'rgba(28, 35, 51, 0.88)',
                  fontSize: 12,
                  fontWeight: 900,
                }}
              >
                {tile}
              </span>
            ))}
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10 }}>
        <span style={{ color: colors.red }}>♥ ♥ ♥</span>
        <span style={{ color: colors.muted, fontSize: 12, fontWeight: 800 }}>Stage 3</span>
      </div>
    </button>
  )
}

function SlackCard({
  cardRef,
  onClick,
  focused,
}: {
  cardRef?: { current: HTMLButtonElement | null }
  onClick: () => void
  focused?: boolean
}) {
  return (
    <button
      ref={cardRef}
      type="button"
      className={`float-card${focused ? ' focus-pulse' : ''}`}
      onClick={onClick}
      style={{ right: '27%', top: 235, width: 220 }}
    >
      <CardHeader letter="S" color="#4a154b" name="Slack" badge="준비 중" />
      <div style={{ marginBottom: 8, color: colors.muted, fontSize: 12 }}>#준비중</div>
      <p style={{ marginBottom: 6, fontSize: 13 }}>
        <strong>Lupin</strong> 점수 1200점 달성!
      </p>
      <p style={{ marginBottom: 6, fontSize: 13 }}>
        <strong>team</strong> 이거 어떻게 했어요?
      </p>
      <p style={{ fontSize: 13 }}>
        <strong>Lupin</strong> 비밀입니다
      </p>
    </button>
  )
}

export default function MainPage() {
  const navigate = useNavigate()
  const hasSeenIntro =
    typeof window !== 'undefined' && window.sessionStorage.getItem(INTRO_SEEN_KEY) === 'true'
  const [scrolled, setScrolled] = useState(false)
  const [authReady, setAuthReady] = useState(false)
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [typedTitle, setTypedTitle] = useState(hasSeenIntro ? titlePhrases[1] : '')
  const [titleSettled, setTitleSettled] = useState(hasSeenIntro)
  const [titleDone, setTitleDone] = useState(hasSeenIntro)
  const [cardsInView, setCardsInView] = useState(hasSeenIntro)
  const cardsSceneRef = useRef<HTMLDivElement | null>(null)
  const excelCardRef = useRef<HTMLButtonElement | null>(null)
  const jiraCardRef = useRef<HTMLButtonElement | null>(null)
  const calendarCardRef = useRef<HTMLButtonElement | null>(null)
  const slackCardRef = useRef<HTMLButtonElement | null>(null)
  const [showSlackNotice, setShowSlackNotice] = useState(false)
  const [focusedCard, setFocusedCard] = useState<string | null>(null)
  const slackNoticeTimerRef = useRef<number | null>(null)
  const focusPulseTimerRef = useRef<number | null>(null)

  useEffect(() => {
    if (hasSeenIntro) return

    let timeoutId: number | undefined
    let charIndex = 0
    let phraseIndex = 0
    let isDeleting = false

    const tick = () => {
      const current = titlePhrases[phraseIndex]
      setTypedTitle(current.slice(0, charIndex))

      if (!isDeleting && charIndex < current.length) {
        charIndex += 1
        timeoutId = window.setTimeout(tick, 80)
        return
      }

      if (!isDeleting && charIndex === current.length) {
        if (phraseIndex === titlePhrases.length - 1) {
          setTitleDone(true)
          window.sessionStorage.setItem(INTRO_SEEN_KEY, 'true')
          return
        }
        isDeleting = true
        timeoutId = window.setTimeout(tick, 1000)
        return
      }

      if (isDeleting && charIndex > 0) {
        charIndex -= 1
        timeoutId = window.setTimeout(tick, 40)
        return
      }

      isDeleting = false
      phraseIndex += 1
      if (phraseIndex === titlePhrases.length - 1) {
        setTitleSettled(true)
      }
      timeoutId = window.setTimeout(tick, 300)
    }

    tick()

    return () => {
      if (timeoutId) window.clearTimeout(timeoutId)
    }
  }, [hasSeenIntro])

  useEffect(() => {
    const scene = cardsSceneRef.current

    if (!scene) return
    if (!('IntersectionObserver' in window)) {
      setCardsInView(true)
      return
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        setCardsInView(true)
        observer.disconnect()
      },
      { threshold: 0.1 },
    )

    observer.observe(scene)

    return () => observer.disconnect()
  }, [])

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

  const renderHeroTitle = () => {
    const keyword = '업무화면'
    const keywordIndex = typedTitle.indexOf(keyword)

    if (keywordIndex === -1) return typedTitle

    return (
      <>
        {typedTitle.slice(0, keywordIndex)}
        <span>{keyword}</span>
        {typedTitle.slice(keywordIndex + keyword.length)}
      </>
    )
  }

  const handleLogout = async () => {
    try {
      setIsLoggingOut(true)
      const { error } = await supabase.auth.signOut()

      if (error) {
        alert(error.message)
        return
      }

      navigate('/')
    } finally {
      setIsLoggingOut(false)
    }
  }

  const focusCard = (cardName: string, cardRef: { current: HTMLElement | null }) => {
    window.sessionStorage.setItem(INTRO_SEEN_KEY, 'true')
    setTitleSettled(true)
    setTitleDone(true)
    setCardsInView(true)
    setFocusedCard(cardName)

    if (focusPulseTimerRef.current !== null) {
      window.clearTimeout(focusPulseTimerRef.current)
    }
    focusPulseTimerRef.current = window.setTimeout(() => {
      setFocusedCard(null)
      focusPulseTimerRef.current = null
    }, 1200)

    window.requestAnimationFrame(() => {
      cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' })
      window.setTimeout(() => cardRef.current?.focus({ preventScroll: true }), 250)
    })
  }

  const showSlackPreparing = () => {
    setShowSlackNotice(true)
    if (slackNoticeTimerRef.current !== null) {
      window.clearTimeout(slackNoticeTimerRef.current)
    }
    slackNoticeTimerRef.current = window.setTimeout(() => {
      setShowSlackNotice(false)
      slackNoticeTimerRef.current = null
    }, 2200)
  }

  useEffect(() => {
    return () => {
      if (slackNoticeTimerRef.current !== null) {
        window.clearTimeout(slackNoticeTimerRef.current)
      }
      if (focusPulseTimerRef.current !== null) {
        window.clearTimeout(focusPulseTimerRef.current)
      }
    }
  }, [])

  return (
    <main
      className="main-page notranslate"
      translate="no"
      onScroll={(event) => setScrolled(event.currentTarget.scrollTop > 10)}
    >
      <style>{globalCss}</style>

      <nav className={`nav-bar${scrolled ? ' scrolled' : ''}`}>
        <Link to="/" className="absolute left-6 top-4 z-20" aria-label="메인 페이지로 이동">
          <img src={altTabLogo} alt="ALT TAB logo" className="w-20" draggable={false} />
        </Link>
        <button type="button" onClick={() => navigate('/')} className="brand-button">
          <img src={altTabLogo} alt="ALT_TAB" className="brand-logo" draggable={false} />
          <span className="logo-badge">BETA</span>
        </button>

        {authReady && (
          <div className="nav-actions">
            {isLoggedIn ? (
              <button
                type="button"
                onClick={() => void handleLogout()}
                disabled={isLoggingOut}
                className="nav-link-button"
              >
                {isLoggingOut ? '로그아웃 중...' : '로그아웃'}
              </button>
            ) : (
              <>
                <button type="button" onClick={() => navigate('/login')} className="nav-link-button">
                  로그인
                </button>
                <button type="button" onClick={() => navigate('/signup')} className="btn-primary">
                  회원가입
                </button>
              </>
            )}
          </div>
        )}
      </nav>

      <section className={`hero${titleSettled ? ' settled' : ''}`}>
        <div className="hero-badge">업무 시간에 즐기는 미니게임</div>
        <h1 className="hero-title" aria-label={typedTitle || titlePhrases[0]}>
          {renderHeroTitle()}
          <i className="typing-caret" aria-hidden="true" />
        </h1>
        <div className={`hero-copy${titleDone ? ' visible' : ''}`}>
          <p className="hero-sub">정말입니다. 아마도요?</p>
        </div>

        <div
          ref={cardsSceneRef}
          className={`cards-scene${cardsInView && titleDone ? ' in-view' : ''}`}
        >
          <ExcelCard
            cardRef={excelCardRef}
            focused={focusedCard === 'excel'}
            onClick={() => navigate('/excel')}
          />
          <JiraCard
            cardRef={jiraCardRef}
            focused={focusedCard === 'jira'}
            onClick={() => navigate('/jira')}
          />
          <CalendarCard
            cardRef={calendarCardRef}
            focused={focusedCard === 'calendar'}
            onClick={() => navigate('/calendar')}
          />
          <SlackCard
            cardRef={slackCardRef}
            focused={focusedCard === 'slack'}
            onClick={showSlackPreparing}
          />
          <div className={`slack-notice${showSlackNotice ? ' visible' : ''}`} role="status">
            <div className="slack-notice-title">Slack 준비 중</div>
            <div className="slack-notice-text">팀 채팅 미니게임은 곧 열립니다.</div>
          </div>
        </div>
      </section>

      <footer className="site-footer">
        <div className="footer-inner">
          <div className="footer-main">
            <div>
              <img src={altTabLogo} alt="ALT_TAB" className="footer-brand-logo" draggable={false} />
            </div>

            <div>
              <h2 className="footer-team-title">ALT_TAB Team</h2>
              <p className="footer-info">
                <span>업무 화면 콘셉트 미니게임 서비스</span>
                <span>Excel · Jira · Calendar · Slack</span>
                <span>업무 중인 척, 게임 중입니다.</span>
              </p>
            </div>

            <div className="footer-socials" aria-label="서비스 바로가기">
              <button type="button" className="footer-social" onClick={() => focusCard('excel', excelCardRef)}>
                EX
              </button>
              <button type="button" className="footer-social" onClick={() => focusCard('jira', jiraCardRef)}>
                JI
              </button>
              <button type="button" className="footer-social" onClick={() => focusCard('calendar', calendarCardRef)}>
                CA
              </button>
              <button type="button" className="footer-social" onClick={() => focusCard('slack', slackCardRef)}>
                SL
              </button>
            </div>
          </div>

          <div className="footer-bottom">
            <div className="footer-copy">Copyright © 2026 ALT_TAB Team. All rights reserved.</div>
          </div>
        </div>
      </footer>

    </main>
  )
}

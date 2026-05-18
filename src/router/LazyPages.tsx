import { lazy, Suspense, type ReactNode } from 'react'

export const ExcelPage = lazy(() => import('../pages/ExcelPage'))
export const JiraPage = lazy(() => import('../pages/JiraPage'))
export const CalendarPage = lazy(() => import('../pages/CalendarPage'))

function PageFallback() {
  return (
    <main
      role="status"
      aria-live="polite"
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        background: '#0D1117',
        color: '#E6EDF3',
        fontFamily: "'Noto Sans KR', system-ui, sans-serif",
      }}
    >
      <span style={{ fontSize: 14, fontWeight: 700, color: '#00FF88' }}>불러오는 중...</span>
    </main>
  )
}

type RouteSuspenseProps = {
  children: ReactNode
}

export function RouteSuspense({ children }: RouteSuspenseProps) {
  return <Suspense fallback={<PageFallback />}>{children}</Suspense>
}

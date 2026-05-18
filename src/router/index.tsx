import { createBrowserRouter } from 'react-router-dom'
import {
  CalendarPage,
  ExcelPage,
  JiraPage,
  RouteSuspense,
} from './LazyPages'
import MainPage from '../pages/MainPage'
import LoginPage from '../pages/LoginPage'
import SignUpPage from '../pages/SignUpPage'
import ResetPasswordPage from '../pages/ResetPasswordPage'
import AuthCallbackPage from '../pages/AuthCallbackPage'
import ProtectedRoute from './ProtectedRoute'

export const router = createBrowserRouter([
  { path: '/', element: <MainPage /> },
  {
    path: '/excel',
    element: (
      <ProtectedRoute>
        <RouteSuspense>
          <ExcelPage />
        </RouteSuspense>
      </ProtectedRoute>
    ),
  },
  { path: '/login', element: <LoginPage /> },
  { path: '/signup', element: <SignUpPage /> },
  { path: '/auth/callback', element: <AuthCallbackPage /> },
  { path: '/reset-password', element: <ResetPasswordPage /> },
  {
    path: '/jira',
    element: (
      <ProtectedRoute>
        <RouteSuspense>
          <JiraPage />
        </RouteSuspense>
      </ProtectedRoute>
    ),
  },
  {
    path: '/calendar',
    element: (
      <ProtectedRoute>
        <RouteSuspense>
          <CalendarPage />
        </RouteSuspense>
      </ProtectedRoute>
    ),
  },
])

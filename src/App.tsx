import { SpeedInsights } from '@vercel/speed-insights/react'
import { RouterProvider } from 'react-router-dom'
import { router } from './router'

function App() {
  return (
    <>
      <RouterProvider router={router} />
      <SpeedInsights />
    </>
  )
}

export default App

import { Navigate, Outlet, createBrowserRouter } from 'react-router-dom'
import HomeScreen from '../routes/home'
import DumpScreen from '../routes/dump'
import TriageScreen from '../routes/triage'
import DecideScreen from '../routes/decide'
import ResultScreen from '../routes/result'
import PrevScreen from '../routes/prev'
import DebugScreen from '../routes/debug'
import { ProgressProvider } from './progress'
import { useStageGuard } from './guards'
import { useEffect } from 'react'
import { ensureActiveCycle } from '../storage/ensureActiveCycle'

const RootLayout: React.FC = () => {
  useStageGuard()
  useEffect(() => {
    ensureActiveCycle().catch((e) => {
      console.error('ensureActiveCycle failed', e)
    })
  }, [])
  return (
    <div className="app-shell">
      <Outlet />
    </div>
  )
}

const withProviders = (node: React.ReactNode) => (
  <ProgressProvider>{node}</ProgressProvider>
)

export const router = createBrowserRouter([
  {
    path: '/',
    element: withProviders(<RootLayout />),
    children: [
      { index: true, element: <HomeScreen /> },
      { path: 'dump', element: <DumpScreen /> },
      { path: 'triage', element: <TriageScreen /> },
      { path: 'decide', element: <DecideScreen /> },
      { path: 'result', element: <ResultScreen /> },
      { path: 'prev', element: <PrevScreen /> },
      { path: 'debug', element: <DebugScreen /> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])

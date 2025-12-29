import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import type { StageProgress } from './progress'
import { useProgress } from './progress'

type GuardResult = { allow: boolean; redirectTo?: string }

export const evaluateRoute = (
  pathname: string,
  progress: StageProgress,
  state: unknown,
): GuardResult => {
  const locationState = state as { fromExplicitLink?: boolean } | null

  if (pathname.startsWith('/triage') && !progress.dumpDone) {
    return { allow: false, redirectTo: '/dump' }
  }
  if (pathname.startsWith('/decide') && !progress.triageDone) {
    return { allow: false, redirectTo: '/dump' }
  }
  if (pathname.startsWith('/result') && !progress.decideDone) {
    return { allow: false, redirectTo: '/dump' }
  }
  if (pathname.startsWith('/prev')) {
    if (!locationState?.fromExplicitLink) {
      return { allow: false, redirectTo: '/dump' }
    }
  }
  return { allow: true }
}

export const useStageGuard = () => {
  const { progress } = useProgress()
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    const result = evaluateRoute(
      location.pathname,
      progress,
      location.state ?? null,
    )
    if (!result.allow && result.redirectTo && result.redirectTo !== location.pathname) {
      navigate(result.redirectTo, { replace: true })
    }
  }, [location.pathname, location.state, navigate, progress])
}

export const setProgressFlags = (
  progress: StageProgress,
  flags: Partial<StageProgress>,
): StageProgress => ({
  ...progress,
  ...flags,
})

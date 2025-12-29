import { createContext, useContext, useEffect, useMemo, useState } from 'react'

export type StageProgress = {
  dumpDone: boolean
  triageDone: boolean
  decideDone: boolean
}

const PROGRESS_KEY = 'imajanai-stage-progress'

const defaultProgress: StageProgress = {
  dumpDone: false,
  triageDone: false,
  decideDone: false,
}

const ProgressContext = createContext<{
  progress: StageProgress
  setProgress: (next: StageProgress) => void
}>({
  progress: defaultProgress,
  setProgress: () => undefined,
})

const loadProgress = (): StageProgress => {
  try {
    const raw = sessionStorage.getItem(PROGRESS_KEY)
    if (!raw) return defaultProgress
    const parsed = JSON.parse(raw) as StageProgress
    return {
      dumpDone: !!parsed.dumpDone,
      triageDone: !!parsed.triageDone,
      decideDone: !!parsed.decideDone,
    }
  } catch {
    return defaultProgress
  }
}

const saveProgress = (progress: StageProgress) => {
  try {
    sessionStorage.setItem(PROGRESS_KEY, JSON.stringify(progress))
  } catch {
    /* silent */
  }
}

export const ProgressProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [progress, setProgressState] = useState<StageProgress>(defaultProgress)
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    setProgressState(loadProgress())
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (hydrated) saveProgress(progress)
  }, [progress, hydrated])

  const setProgress = (next: StageProgress) => setProgressState(next)

  const value = useMemo(() => ({ progress, setProgress }), [progress])

  return (
    <ProgressContext.Provider value={value}>
      {hydrated ? children : null}
    </ProgressContext.Provider>
  )
}

export const useProgress = () => useContext(ProgressContext)

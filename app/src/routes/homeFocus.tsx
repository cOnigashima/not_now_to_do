import { useEffect, useState } from 'react'
import { ensureActiveCycle } from '../storage/ensureActiveCycle'
import { repository } from '../storage/repository'
import type { Task } from '../storage/types'

export const HomeFocus: React.FC = () => {
  const [focus, setFocus] = useState<Task | null>(null)

  useEffect(() => {
    let alive = true
    const load = async () => {
      try {
        const cycle = await ensureActiveCycle()
        const latest = await repository.getLatestDecisionRunByStatuses(cycle.id, [
          'decided',
          'decide',
        ])
        if (!latest?.focusTaskId) {
          if (alive) setFocus(null)
          return
        }
        const task = await repository.getTask(latest.focusTaskId)
        if (alive) setFocus(task ?? null)
      } catch {
        /* ignore */
      }
    }
    void load()
    return () => {
      alive = false
    }
  }, [])

  if (!focus) return null

  return (
    <div className="focus-tile">
      <div className="focus-label">FOCUS</div>
      <div className="focus-text">{focus.text}</div>
    </div>
  )
}


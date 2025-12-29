import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import CTAButton from '../ui/CTAButton'
import { ensureActiveCycle } from '../storage/ensureActiveCycle'
import { repository } from '../storage/repository'
import type { Task } from '../storage/types'

const ResultScreen: React.FC = () => {
  const navigate = useNavigate()
  const [focusTask, setFocusTask] = useState<Task | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    const load = async () => {
      try {
        setLoading(true)
        const cycle = await ensureActiveCycle()
        const latest = await repository.getLatestDecisionRunByStatuses(cycle.id, [
          'decided',
          'decide',
        ])
        if (!latest) {
          navigate('/dump', { replace: true })
          return
        }
        if (!latest.focusTaskId) {
          navigate('/decide', {
            replace: true,
            state: { errorMessage: '決め手が見つからない。' },
          })
          return
        }
        const task = await repository.getTask(latest.focusTaskId)
        if (!task) {
          navigate('/decide', {
            replace: true,
            state: { errorMessage: '決め手が見つからない。' },
          })
          return
        }
        if (alive) setFocusTask(task)
      } catch (e) {
        if (alive) setError('表示に失敗した。')
      } finally {
        if (alive) setLoading(false)
      }
    }
    load()
    return () => {
      alive = false
    }
  }, [navigate])

  return (
    <div className="panel stack">
      <div className="stack">
        <h1 className="title">結果</h1>
        <p className="subtitle">決めた。もう考えなくていい。</p>
      </div>
      {loading ? <p className="note">読み込み中…</p> : null}
      {error ? <p className="note error-text">{error}</p> : null}
      {!loading && focusTask ? (
        <div className="result-focus">
          <p className="result-label">FOCUS</p>
          <p className="result-text">{focusTask.text}</p>
        </div>
      ) : null}
      <CTAButton label="ホームへ戻る" onClick={() => navigate('/')} />
      <p className="note">運用はホームから。淡々といこう。</p>
    </div>
  )
}

export default ResultScreen

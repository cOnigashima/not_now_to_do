import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import CTAButton from '../ui/CTAButton'
import { repository } from '../storage/repository'
import type { CycleArchive } from '../storage/types'
import { ensureActiveCycle } from '../storage/ensureActiveCycle'

const PrevScreen: React.FC = () => {
  const navigate = useNavigate()
  const [archive, setArchive] = useState<CycleArchive | null>(null)
  const [loading, setLoading] = useState(false)
  const [reinjected, setReinjected] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    const a = await repository.getLatestArchive()
    setArchive(a)
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  const reinject = async () => {
    if (!archive?.skipped?.length) return
    try {
      setLoading(true)
      const cycle = await ensureActiveCycle()
      let run = await repository.getLatestDecisionRun(cycle.id, 'dump')
      if (!run) {
        run = await repository.createDecisionRun(cycle.id, 'dump')
      }
      const tasks = archive.skipped.map((t) => ({
        id: crypto.randomUUID(),
        runId: run.id,
        state: 'DUMPED' as const,
        text: t.text,
        createdAt: new Date().toISOString(),
      }))
      await repository.upsertTasks(tasks)
      setReinjected(true)
    } catch (e) {
      setError('再投入に失敗した。')
    } finally {
      setLoading(false)
    }
  }

  const focus = archive?.focusTask

  return (
    <div className="panel stack">
      <div className="stack">
        <h1 className="title">前回</h1>
        <p className="subtitle">最新のアーカイブを表示します。</p>
      </div>

      {loading && <p className="note">読み込み中…</p>}
      {error && <p className="note error-text">{error}</p>}

      {!loading && !archive && <p className="note">前回のアーカイブはまだありません。</p>}

      {!loading && archive && (
        <div className="stack">
          <div>
            <strong>FOCUS:</strong>{' '}
            {focus ? `${focus.text}${focus.unfinished ? '（終われなかった）' : ''}` : 'なし'}
          </div>
          <div>
            <strong>SKIPPED:</strong>{' '}
            {archive.skipped?.length
              ? archive.skipped.map((s) => s.text).join(', ')
              : 'なし'}
          </div>
          <div className="note">closedAt: {archive.closedAt}</div>
        </div>
      )}

      <CTAButton label="ホームへ" onClick={() => navigate('/')} />
      <CTAButton
        label={reinjected ? '再投入済み' : 'スキップを再投入（任意）'}
        disabled={loading || reinjected || !archive?.skipped?.length}
        onClick={reinject}
      />
    </div>
  )
}

export default PrevScreen

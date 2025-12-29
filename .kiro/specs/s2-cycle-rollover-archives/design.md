# Design Document

---
**Purpose**: ロールオーバー（close→archive→open）を安全に実行し、前回スナップショットを /prev で表示する。active cycle は常に1件を保証する。
**Users**: UIガード（ensureActiveCycle）、/prev 画面、内部デバッグ。
**Impact**: Cycleのライフサイクルを安定化し、後続S3以降のDecisionRun/UIを安全に積む基盤となる。
---

## Overview
- status='active' は常に1件。期限切れ/手動トリガで close→archive→open を実行。
- アーカイブは最小スナップショット（focus_task, skipped）。signalsは含めない。
- /prev は最新アーカイブ1件を表示し、空ならエンプティ表示。再投入は明示操作のみ。
- Rolloverはatomic：archiveと新Cycle生成が両方成功でのみ完了。

### Goals
- 自動/手動ロールオーバーでアクティブCycleを維持（Req1,2）。
- アーカイブの最小保存と /prev 表示（Req3,4）。
- ログ（任意）とエラーハンドリング（Req5,6）。

### Non-Goals
- 複数履歴のブラウズ（最新1件のみ）。
- signalsのアーカイブ保存。
- サーバ同期・バックアップ。

## Architecture
- Pattern: Repository + RolloverService + EnsureActiveCycle + ArchiveReader (/prev)。
- Single-flight: ensureActiveCycle は in-flight Promise 共有で二重作成防止。
- Atomic rollover: トランザクション（archive書込み＋status更新＋new cycle作成）で整合を保つ。

```mermaid
graph TD
  UI[/prev] --> ArchiveReader
  Guard --> EnsureActiveCycle
  EnsureActiveCycle --> RolloverService
  RolloverService --> Repository
  Repository --> DexieDB
  RolloverService --> EventLogger
```

### Technology Stack
| Layer | Choice | Role | Notes |
|-------|--------|------|-------|
| Storage | Dexie + IndexedDB | cycles/status, archives | Txでatomic rollover |
| Domain | RolloverService, EnsureActiveCycle | 期限判定・single-flight | |
| UI | /prev screen | アーカイブ表示・再投入 | 最新1件のみ |
| Logging | events table (optional) | rollover記録 | 失敗してもブロックしない |

## System Flows
### Rollover
```mermaid
sequenceDiagram
  participant Guard
  participant Ensure
  participant Repo
  participant DB
  Guard->>Ensure: ensureActiveCycle()
  Ensure->>Repo: getActiveCycle()
  alt expired or missing
    Ensure->>Repo: txn(close+archive+open)
    Repo->>DB: update status=closed, write archive, insert new active
    Repo-->>Ensure: new active
  else active ok
    Repo-->>Ensure: active
  end
  Ensure-->>Guard: active cycle
```

### /prev fetch
```mermaid
sequenceDiagram
  participant UI
  participant Repo
  participant DB
  UI->>Repo: getLatestArchive()
  Repo->>DB: query cycle_archives order by closedAt desc limit 1
  Repo-->>UI: archive or empty
```

## Requirements Traceability
| Requirement | Summary | Components | Interfaces | Flows |
|-------------|---------|------------|------------|-------|
| 1 | ロールオーバートリガ | EnsureActiveCycle, RolloverService | ensure(), rolloverAtomic() | rollover |
| 2 | アクティブ一意性 | Repository, EnsureActiveCycle | getActiveCycle, single-flight | rollover |
| 3 | 最小スナップショット | RolloverService, Repository | rolloverAtomic | rollover |
| 4 | /prev表示 | ArchiveReader | getLatestArchive | /prev |
| 5 | イベントログ | EventLogger | logEvent | rollover |
| 6 | エラー/復帰/atomic | RolloverService | rolloverAtomic | rollover |

## Components and Interfaces
| Component | Layer | Intent | Req | Dependencies | Contracts |
|-----------|-------|--------|-----|--------------|-----------|
| Repository | Storage | cycles/archives CRUD + Tx | 1,2,3,6 | DexieDB | Service |
| EnsureActiveCycle | Domain | active保証・single-flight | 1,2,6 | Repository, RolloverService | Service |
| RolloverService | Domain | close+archive+open atomic | 1,2,3,5,6 | Repository, EventLogger | Service |
| ArchiveReader | Domain/UI | 最新アーカイブ取得 | 4 | Repository | Service |
| EventLogger (optional) | Storage | rolloverイベント記録 | 5 | Repository | Service |

### Interface Sketch
```typescript
interface Repository {
  getActiveCycle(): Promise<Cycle | null>
  rolloverAtomic(params: { previous?: Cycle; trigger: 'auto' | 'manual' }): Promise<Cycle> // returns new active
  getLatestArchive(): Promise<CycleArchive | null>
  logEvent?(type: string, payload?: unknown): Promise<void>
}

interface EnsureActiveCycle {
  ensure(): Promise<Cycle> // returns new or existing active via rolloverAtomic
}

interface RolloverService {
  rollover(trigger: 'auto' | 'manual'): Promise<Cycle> // wraps Repository.rolloverAtomic
}

interface ArchiveReader {
  getLatest(): Promise<CycleArchive | null>
}
```

### Implementation Notes
- Single-flight: EnsureActiveCycle keeps inFlight Promise; concurrent calls share it.
- Atomic rollover: Repository.rolloverAtomic が1トランザクションで (a)旧activeをclosed更新、(b)archive書き込み、(c)新active作成 を行う。失敗時は旧activeを維持しcontrolled errorを返す。戻り値は new active Cycle。
- Archive payload: focus_task(id/text, unfinished flag)（DecisionRunが無ければnull）、skipped(id/text[])（DecisionRunが無ければ[]）、closedAt。
- /prev: cycle_archives は `cycleId` 主キー＋ `closedAt` インデックス。`orderBy('closedAt').reverse().first()` で最新1件を取得し、空ならエンプティ表示。
- Event log: optional; failure ignored。ロールオーバーTx完了後にベストエフォートでappend（Tx外）。

## Data Models (delta)
- cycles: add `status` (active/closed), `closedAt`（S1で導入済み想定）。
- cycle_archives: keyed by `cycleId`, fields: focusTask?, skipped?, closedAt.
- cycle_archives に closedAt インデックスを追加して最新取得を高速化。
- events (optional): id, type, payload?, createdAt.

## Error Handling
- Transaction failure → controlled error, keep single active.
- Archive write failure → do not close active; surface error.
- New cycle creation failure → attempt to leave a valid active; else surface error.

## Testing Strategy
- Unit: single-flight ensures no duplicate cycles; expiration triggers rollover.
- Integration: Tx rollback when archive write fails; atomicity check.
- UI: /prev empty state and display of focus/skipped.
- Optional: event log not blocking rollover completion.

## Migration Strategy
- Uses existing schema v1; no schema bump in S2。event tableは既存（S1）利用。将来拡張時に version(2) で追加。

## Supporting References
- 詳細は `research.md` を参照。

# 設計ドキュメント

---
**目的**: IndexedDB (Dexie) でローカル永続層を整備し、Cycle/DecisionRun/Task等のスキーマとRepository API、非同期ensureActiveCycleを提供する。
**対象ユーザー**: アプリのUI/ガード層。S0の殻がデータ層に依存せず動くようにする。
**影響**: ロールオーバーとアーカイブ保存の基盤を提供し、S2以降の機能実装を安全に積み上げる。
---

## 概要
- Dexieで schema_version=1 のDBを定義し、metaにkey/valueで保存する。
- Repository APIは型安全なPromiseベースで、UIはDB詳細に依存せず利用可能。
- ensureActiveCycleを非同期APIとして提供し、start/rolloverをDB内で完結させる。
- cycle_archivesは最小スナップショット（focus、skippedのみ）を保存し、signalsはS1では持たない。

### 目標
- テーブル作成とインデックス設定（要件1）。
- Repository APIで安全なCRUD/クエリを提供（要件2）。
- 非同期ensureActiveCycleでアクティブCycleを常に用意（要件3）。
- ロールオーバー時の最小アーカイブ保存（要件4）。
- デバッグ関数で疎通とschema_version確認（要件5）。

### 非目標
- 同期・バックアップ・マルチデバイス同期。
- signals内容のアーカイブ保存（S2以降）。
- オフライン同期の競合解決やマイグレーションUI。

## アーキテクチャ
- パターン: DexieベースのRepository + ドメインサービス（ensureActiveCycle）。
- 境界: `storage` 層が IndexedDB を抽象化し、上位はPromise APIのみ参照。

```mermaid
graph TD
  UI --> Repo
  Repo --> DexieDB
  Repo --> EnsureActiveCycle
  EnsureActiveCycle --> DexieDB
  EnsureActiveCycle --> RolloverService
  RolloverService --> CycleArchives
```

### アーキテクチャ決定
- Dexieのversion(1)で全テーブル定義し、metaにschema_version=1を保存。
- Repository APIは非同期Promise。UIガードはawait前提。
- cyclesに status: 'active'|'closed' を持たせ、activeは常に最大1件。
- ensureActiveCycleはin-memoryの単一フライト（Promise mutex）で二重作成を防ぐ。
- rollover は `rolloverAtomic` 内で close→archive→open をトランザクションで完結させる。
- Archivesは最小スナップショットのみ保持し、signals詳細はS1範囲外。

### 技術スタック
| レイヤー | 選定 / Version | 役割 | 備考 |
|---------|------------------|------|------|
| Data | Dexie 4.x + IndexedDB | スキーマとCRUD | schema_version=1, versioned stores |
| Language | TypeScript strict | 型安全 | Repository/サービスでPromise API |
| Testing | Vitest | Repo関数とrolloverロジック | IndexedDBはDexieのin-memory/モックを使用 |

## システムフロー
### ensureActiveCycle & Rollover（簡略）
```mermaid
sequenceDiagram
  participant UI
  participant Repo
  participant DB
  UI->>Repo: ensureActiveCycle()
  Repo->>DB: fetch active cycle
  alt none
    Repo->>DB: create default cycle (7d)
  else expired
    Repo->>DB: close + archive minimal snapshot
    Repo->>DB: open new cycle
  end
  Repo-->>UI: active cycle
```

## 要件トレーサビリティ
| 要件 | 概要 | コンポーネント | インターフェース | フロー |
|------|------|----------------|------------------|-------|
| 1 | スキーマ定義とschema_version保存 | DexieDB, SchemaRegistry | Dexie schema | n/a |
| 2 | Repository APIで型安全アクセス | Repository | Repo interfaces (Promise) | data access |
| 3 | 非同期ensureActiveCycle | EnsureActiveCycleService | ensureActiveCycle(): Promise<Cycle> | ensure/rollover flow |
| 4 | アーカイブ最小スナップショット | RolloverService | ArchiveWriter | rollover flow |
| 5 | デバッグ疎通 | DebugService | Debug API | n/a |

## コンポーネントとインターフェース

### サマリ表
| コンポーネント | レイヤー | 目的 | 要件 | 依存 | 契約 |
|-----------|-------|--------|-----|--------------|-----------|
| DexieDB | Storage | DB接続とテーブル定義 | 1 | IndexedDB | State |
| Repository | Storage | 型安全CRUD/クエリ | 1,2 | DexieDB | Service |
| EnsureActiveCycleService | Domain/Storage | アクティブCycle保証＋rollover | 3 | Repository, RolloverService | Service |
| RolloverService | Domain/Storage | close→archive→open | 4 | Repository | Service |
| DebugService | Storage | 疎通確認・メタ情報取得 | 5 | Repository | Service |

### インターフェース（TypeScriptイメージ）
```typescript
type Id = string

type CycleStatus = 'active' | 'closed'

type Cycle = { id: Id; startAt: string; endAt: string; closedAt?: string; status: CycleStatus; createdAt: string }

type DecisionRunStatus = 'dump'|'triage'|'decide'|'decided'

type DecisionRun = { id: Id; cycleId: Id; status: DecisionRunStatus; createdAt: string }

type TaskState = 'DUMPED'|'SKIPPED'|'CANDIDATE'|'DONE'

type Task = { id: Id; runId: Id; state: TaskState; text: string; createdAt: string }

type Signal = { id: Id; runId: Id; taskId: Id; q1?: number; q2?: number; q3?: number }

type SideQuestLog = { id: Id; cycleId: Id; text: string; createdAt: string }

type CycleArchive = { cycleId: Id; focusTask?: { id: Id; text: string; unfinished?: boolean }; skipped?: { id: Id; text: string }[]; closedAt: string }

interface Repository {
  getSchemaVersion(): Promise<number>
  getActiveCycle(): Promise<Cycle | null>
  rolloverAtomic(params: { trigger: 'auto' | 'manual'; now?: Date; durationDays?: number; tz?: string }): Promise<Cycle>
  getLatestArchive(): Promise<CycleArchive | null>
  getLatestDecisionRun(cycleId: Id, status?: DecisionRunStatus): Promise<DecisionRun | null>
  getLatestDecisionRunByStatuses(cycleId: Id, statuses: DecisionRunStatus[]): Promise<DecisionRun | null>
  createDecisionRun(cycleId: Id, status: DecisionRunStatus): Promise<DecisionRun>
  updateDecisionRunStatus(runId: Id, status: DecisionRunStatus): Promise<void>
  upsertTasks(tasks: Task[]): Promise<void>
  listTasksByRun(runId: Id, states?: TaskState[]): Promise<Task[]>
  listSignals(runId: Id): Promise<Signal[]>
  listSideQuestLogs(cycleId: Id): Promise<SideQuestLog[]>
  logEvent(type: string, payload?: unknown): Promise<void>
}

interface EnsureActiveCycleService {
  ensure(trigger?: 'auto' | 'manual'): Promise<Cycle>
}
```

### コンポーネント詳細
**DexieDB**
- 定義: version(1).storesで meta, cycles, decision_runs, tasks, signals, side_quest_logs, cycle_archives, events(optional)。
- meta: key (primary), value。schema_versionを key='schema_version' で保存。
- Index例: tasks([runId+state]), decision_runs(cycleId, createdAt), signals(runId), side_quest_logs(cycleId), cycle_archives(cycleId, closedAt)。

**Repository**
- 役割: DexieのCRUDをラップし、Promiseで返却。空DBでもnull/[]を返して例外にしない。
- rolloverAtomic: close→archive→open を1トランザクションで完結。
- DecisionRun関連APIはS3以降のrun操作に利用する。

**EnsureActiveCycleService**
- ロジック: getActiveCycle→存在しない→rolloverAtomic(trigger: 'manual') で新規作成。
- 期限外→rolloverAtomicでclose→archive→open。
- inFlight Promiseで二重作成を防ぐ。

**RolloverService**
- close→archive→openをまとめる。archive payloadは focus_task(id/text, unfinished flag) と skipped(id/text) のみ。
- S1時点で値が無い場合は空で保存。

**DebugService**
- `ping()` でサンプルtaskをadd/getして返す。
- `getStats()` で schema_version と主要件数（tasks/cycles/cycle_archives）を返す。
- IndexedDB失敗時は controlled error を返す。

## データモデル
### ドメインモデル
- Cycle, DecisionRun, Task, Signal, SideQuestLog, CycleArchive, Event(optional)。
- Aggregate: Cycle が DecisionRun/Tasks を束ねる。Archiveは過去Cycleのスナップショット。

### 物理モデル（IndexedDB Dexie schema v1）
- meta: `key`, `value`（schema_versionは key='schema_version'）
- cycles: `id`, `startAt`, `endAt`, `closedAt`, `status`, `createdAt`
- decision_runs: `id`, `cycleId`, `status`, `createdAt`
- tasks: `id`, `runId`, `state`, `text`, `createdAt`
- signals: `id`, `runId`, `taskId`, `q1`, `q2`, `q3`
- side_quest_logs: `id`, `cycleId`, `text`, `createdAt`
- cycle_archives: `cycleId`, `focusTask`, `skipped`, `closedAt`
- events (optional): `id`, `type`, `payload`, `createdAt`
- 主要Index例: tasks([runId+state]), decision_runs(cycleId, createdAt), signals(runId), side_quest_logs(cycleId), cycle_archives(cycleId, closedAt)

## エラーハンドリング
- DB open失敗 → controlled errorを返しUIクラッシュ回避。
- getActiveCycle null時は new cycle を作成しリカバリ。
- rollover中の例外は新Cycle作成を中断し、エラーを上位に伝播（再試行可）。

## テスト戦略
- Unit: RepositoryのgetActiveCycle/rolloverAtomic/upsertTasks/listTasksByRun。
- Integration: Dexie in-memoryで rolloverフロー（close→archive→open）が通るか。
- Optional: DebugServiceのping/getStatsが例外なく返ること。

## マイグレーション方針
- schema_versionをmetaに保持。将来version(2)追加時、古いDBを検知しmigrationまたは初期化を実施。

## 参考資料
- 詳細メモは `research.md` を参照。

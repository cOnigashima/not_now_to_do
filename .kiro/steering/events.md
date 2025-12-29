# イベント規約

## 命名ルール（前提）
- 過去形 / 完了形で記録する。
- UI操作ではなく「意味」を記述する。
- 状態は正、イベントはログ。
- 形式は `DOMAIN_ACTION_DONE` を基本とする。

## イベント一覧（確定版）

### S0: App Skeleton / Routing

**APP_BOOTED**
- 意味: アプリが起動した
- 状態変更: なし
- 用途: デバッグ、起動回数確認

**ROUTE_ENTERED**
- payload: `{ route: RouteId }`
- 状態変更: なし
- 用途: 使用ログ（どこで離脱したか）

**STAGE_GUARD_REDIRECTED**
- payload: `{ from: RouteId, to: RouteId, reason }`
- 状態変更: なし
- 用途: ガード設計の検証

### S1: Storage / Repository

**DB_INITIALIZED**
- payload: `{ schemaVersion: number }`
- 状態変更: なし
- 用途: DB初期化確認

**DB_ERROR_OCCURRED**
- payload: `{ op: string, message }`
- 状態変更: なし
- 用途: controlled error の検証

### S2: Cycle / Rollover

**CYCLE_CREATED**
- payload: `{ cycleId, startAt, endAt, trigger }`
- 状態変更: あり（cycle追加）
- 用途: 新周期の開始記録

**CYCLE_CLOSED**
- payload: `{ cycleId, closedAt }`
- 状態変更: あり（status=closed）
- 用途: 前回化の記録

**CYCLE_ROLLOVER_COMPLETED**
- payload: `{ fromCycleId, toCycleId, trigger }`
- 状態変更: なし（派生事実）
- 用途: steering / デバッグ

**CYCLE_ROLLOVER_FAILED**
- payload: `{ cycleId, step, error }`
- 状態変更: なし
- 用途: 失敗検知・再試行判断

### S3: DecisionRun – Dump

**DECISION_RUN_STARTED**
- payload: `{ decisionRunId, cycleId }`
- 状態変更: あり（run作成）
- 用途: セッション開始

**TASK_DUMPED**
- payload: `{ taskId, decisionRunId }`
- 状態変更: あり（task追加）
- 用途: 入力量の把握

**DUMP_COMPLETED**
- payload: `{ decisionRunId, taskCount }`
- 状態変更: あり（progress更新）
- 用途: dump完了率計測

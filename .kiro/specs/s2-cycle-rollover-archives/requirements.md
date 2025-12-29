# 要件ドキュメント

## プロジェクト説明（入力）
S2: Cycle Rollover & Archives — ensureActiveCycle を本実装し、周期のクローズ→アーカイブ→新規オープンを正しく動かす。前回スナップショットを cycle_archives に保存し、UI (/prev) で前回情報を表示できるようにする。ロールオーバーは time またはトリガで起動し、未完FOCUSを「終われなかった」で残す。

## 要件

### Requirement 1: ロールオーバートリガと実行
**Objective:** As a user, I want 周期が終わったら自動で次に進む, so that 手動管理せずに前回が保存される。

#### Acceptance Criteria
1. When now ∉ [startAt, endAt) of active cycle, the system shall trigger close→archive→open automatically or via manual trigger without error.
2. When a manual “rollover” trigger is invoked, the system shall perform the same close→archive→open sequence as auto.
3. If rollover fails mid-way, the system shall not leave multiple active cycles; it shall surface a controlled error and keep or reopen a single active cycle.

### Requirement 2: アクティブCycleの一意性
**Objective:** As a user, I want 常にアクティブCycleが1件だけ存在する, so that UIガードが破綻しない。

#### Acceptance Criteria
1. The Repository shall enforce at most one cycle with status='active'.
2. While rollover is executing, concurrent ensureActiveCycle calls shall return the same in-flight Promise (single-flight) to avoid duplicate cycles.
3. When a new cycle is opened, any previous active cycle shall be marked closed with closedAt.

### Requirement 3: アーカイブの最小スナップショット保存
**Objective:** As a user, I want 前回の結果を後で見返せる, so that `/prev` で決断の痕跡を確認できる。

#### Acceptance Criteria
1. When a cycle is closed, the system shall write a cycle_archives entry keyed by cycleId with: focus_task(id/text, unfinished flag if not DONE) and skipped(id/text[]).
2. Signals and other detailed logs shall not be stored in cycle_archives in S2 (out of scope).
3. The archive shall include closedAt timestamp and be retrievable by cycleId.

### Requirement 4: /prev 表示
**Objective:** As a user, I want 前回のアーカイブを表示できる, so that 決断の結果を確認できる。

#### Acceptance Criteria
1. When user navigates to `/prev`, the UI shall load the most recent archive (previous cycle) and display focus_task and skipped list.
2. If no archive exists, the UI shall show an empty state without error.
3. When user taps “再投入” (if provided), the system shall duplicate selected archived tasks into the current dump list (explicit action only).

### Requirement 5: イベントログ（任意）
**Objective:** As a developer, I want ロールオーバーの発生を記録する, so that デバッグや将来のES拡張に備える。

#### Acceptance Criteria
1. When rollover completes, the system shall append an optional event log with type `rollover` and timestamp.
2. Event log creation failure shall not block rollover completion.

### Requirement 6: エラーハンドリングと復帰
**Objective:** As a user, I want ロールオーバー失敗時も壊れない, so that 再試行できる。

#### Acceptance Criteria
1. If archive write fails, the system shall keep the previous cycle active (no partial close) and return a controlled error.
2. If new cycle creation fails after close, the system shall reopen a new active cycle before returning control, or surface an error with guidance to retry.
3. All repository/rollover errors shall be surfaced as controlled messages; UI shall not crash.
4. Rollover shall be treated as atomic: only when archive write and new cycle creation both succeed is it considered complete.

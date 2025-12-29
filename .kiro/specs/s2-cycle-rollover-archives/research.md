# Research & Design Decisions

## Summary
- **Feature**: s2-cycle-rollover-archives
- **Discovery Scope**: Extension（Storage実装済みの上にロールオーバーとアーカイブ運用を実装）
- **Key Findings**:
  - Rolloverはarchive書き込みと新cycle生成が両方成功したときのみ完了とみなし、atomicに扱う。
  - active cycleはstatus='active'を1件に限定し、ensureActiveCycleはsingle-flightで重複作成を防ぐ。
  - /prev 表示は最新アーカイブのみを対象とし、空状態でもエラーにしない。
  - cycle_archivesはcycleId主キー＋closedAtインデックスで最新取得を明示する。

## Research Log
### Rollover原子性
- **Context**: 部分成功を防ぎたい。
- **Findings**: archive書き込み＋new cycle生成の両方成功時のみcompleteと扱う。失敗時は旧activeを残すか新activeを再確保する。
- **Implications**: トランザクション／単一フライトで整合性確保。

### Active一意性と重複防止
- **Context**: ensureActiveCycleが多重呼び出しされるリスク。
- **Findings**: in-flight Promise共有でsingle-flight化。status='active' をクエリキーにして1件制約を運用で担保。
- **Implications**: UIガードからの連続呼び出しでも重複Cycleができない。

### /prev 表示範囲
- **Context**: どのアーカイブを表示するか。
- **Findings**: 直近（前回）1件を表示し、複数履歴はS3以降で拡張。
- **Implications**: クエリは closedAt の降順で1件取得。空ならエンプティ表示。

## Design Decisions
### Decision: Rolloverをatomicに扱う
- archive書き込みと新cycle生成が成功したときだけ完了。途中失敗はcontrolled errorでリトライ可能に。

### Decision: ensureActiveCycleはsingle-flight
- inFlight Promiseを共有し、status='active' は1件。期限切れ時のみclose→archive→open。

### Decision: /prev は最新1件
- cycle_archivesをclosedAt降順で1件取得し、focus/skippedのみ表示。signalsは含めない。

## Risks & Mitigations
- アーカイブ書き込み失敗: 旧activeを維持し、エラーを返す。
- 新Cycle作成失敗: エラーで再試行、またはfallbackで新activeを確保。
- イベントログ失敗: rollover完了をブロックしない。

## References
- Dexie transactions best practices
- Single-flightパターン（in-flight Promise共有）

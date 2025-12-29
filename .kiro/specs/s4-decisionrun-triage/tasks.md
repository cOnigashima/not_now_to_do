# Implementation Plan

- [x] 1. Repository を拡張する (P)
- [x] 1.1 `updateDecisionRunStatus(runId, status)` を追加し、単一 run の status を更新できるようにする (P)  
  - _Requirements: 1, 4_
- [x] 1.2 既存 `listTasksByRun` を流用し、`[runId+state]` インデックスで DUMPED/CANDIDATE/SKIPPED を取得するユーティリティを用意する（ローダ用の薄い関数でOK）  
  - _Requirements: 1, 2_

- [x] 2. Triage ローダ/ロジックを実装する
- [x] 2.1 active cycle の最新 run(status=`dump`|`triage`) を取得し、なければ空状態を返す (P)  
  - _Requirements: 1_
- [x] 2.2 run status が `dump` の場合 `triage` に更新する  
  - _Requirements: 4_
- [x] 2.3 DUMPED をキュー（createdAt 昇順）、CANDIDATE/SKIPPED を件数カウンタに組み立てる  
  - _Requirements: 1, 2_

- [x] 3. /triage UI を差し替える
- [x] 3.1 1枚カード UI に OUT/IN ボタンと Undo を配置し、モバイルで押しやすいスタイルにする  
  - _Requirements: 2, 3, 5_
- [x] 3.2 OUT/IN 操作で Task.state を更新し、Undo スタックに prevState を push する  
  - _Requirements: 2, 3_
- [x] 3.3 Undo で前状態に戻し、DUMPED の場合はキュー先頭に戻す  
  - _Requirements: 3_
- [x] 3.4 空状態（runなし/タスクなし）を表示し `/dump` への導線を置く  
  - _Requirements: 1, 5_
- [x] 3.5 画面冒頭に「深く考えなくていいよ。」を一度だけ表示する  
  - _Requirements: 5_

- [x] 4. 完了判定と進行更新を実装する
- [x] 4.1 操作後に (キュー空 or CANDIDATE=5) を判定し、残 DUMPED を SKIPPED に一括更新する  
  - _Requirements: 4_
- [x] 4.2 DecisionRun.status を `decide` に更新し、StageProgress を `{ dumpDone:true, triageDone:true, decideDone:false }` に保存して `/decide` に遷移する  
  - _Requirements: 4_

- [x] 5. エラーハンドリング/イベントログ（任意）
- [x] 5.1 Dexie 更新失敗時は短いエラーメッセージを表示し、操作ボタンを disable する  
  - _Requirements: 5_
- [x] 5.2 任意で `TASK_TRIAGED_OUT/IN`, `TRIAGE_UNDO`, `TRIAGE_COMPLETED` を best-effort で `logEvent` する  
  - _Requirements: 2, 3, 4_

- [x] 6. テストを追加する
- [x] 6.1 triage ロジックの最小ユニットテスト（OUT/IN/Undo と完了条件、残 DUMPED の自動 SKIP）  
  - _Requirements: 2, 3, 4_
- [x] 6.2 Stage guard + progress の動作が triageDone を尊重することをテストする（/decide は triageDone=false で入れない）  
  - _Requirements: 5_

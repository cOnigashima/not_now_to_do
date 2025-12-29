# Implementation Plan

- [x] 1. /decide UI を実装する
- [x] 1.1 CANDIDATE の一覧と単一選択を表示する
  - /decide 入場時に最新DecisionRunを確定する（status=`decide` 優先、無ければ `triage`）。
  - 1件のみ選択可能にする。
  - _Requirements: 1.1, 1.2_
- [x] 1.2 CTA「これでいく」で確定処理を実行する
  - 確定した runId に対して focusTaskId保存 + status=decided + decideDone=true を行う。
  - _Requirements: 1.3, 3.1, 3.2, 3.3_
- [x] 1.3 空状態の導線を用意する
  - 候補0件なら /dump に戻れる導線を表示。
  - _Requirements: 1.4_

- [x] 2. /result UI を実装する
- [x] 2.1 FOCUS タスクを表示する
  - focusTaskId から Task を取得して表示。
  - _Requirements: 2.1, 4.1_
- [x] 2.2 主要CTAのみ配置する
  - 「ホームへ戻る」のみ。
  - _Requirements: 2.2, 2.3, 5.3_
- [x] 2.3 focusTaskId 不在時の戻し処理
  - /decide に戻す。
  - _Requirements: 4.2_
- [x] 2.4 Task取得に失敗した場合の戻し処理
  - getTask が null の場合は /decide に戻す（短いエラー文言を出す）。
  - _Requirements: 4.1, 4.2_

- [x] 3. Repository API を拡張する
- [x] 3.1 DecisionRun の確定APIを追加する
  - `finalizeDecisionRun(runId, focusTaskId)` を追加（内部で status=decided も更新）。
  - _Requirements: 3.1_
- [x] 3.2 Task 単体取得APIを追加する
  - `getTask(taskId)` を追加。
  - _Requirements: 4.1_

- [x] 4. 進行状態と遷移を接続する
- [x] 4.1 /decide 確定時に StageProgress.decideDone を保存する
  - `imajanai-stage-progress` を更新。
  - _Requirements: 3.3_
- [x] 4.2 /result → / へ遷移する
  - _Requirements: 2.2_

- [x] 5. エラーハンドリングを追加する
- [x] 5.1 DB失敗時のエラー表示を行う
  - 操作を停止し、クラッシュさせない。
  - _Requirements: 4.1, 4.2_

- [x] 6. 動作確認
- [x] 6.1 /decide で選択 → /result 表示が通る
- [x] 6.2 リロードで /result が復元される
- [x] 6.3 候補0件で /dump に戻れる

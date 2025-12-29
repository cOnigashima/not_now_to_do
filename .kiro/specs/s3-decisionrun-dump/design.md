# 設計ドキュメント

---
**目的**: /dump での入力・保存・復元・次遷移を、DecisionRunに紐づけて確実に動かす。
**対象ユーザー**: タスク過多で短時間に吐き出したいモバイルユーザー。
**影響**: triage/decide へ引き継ぐデータの入口を確定する。
---

## 概要
- `/dump` に 1行入力 + リスト表示の最小UIを追加する。
- 最初のタスク追加（永続化）時に DecisionRun を作成し、status は `dump` とする。
- タスクは `DUMPED` 状態で保存し、リロード時に復元する。
- CTA「出しきった」で StageProgress を更新し `/triage` へ遷移する。

### 目標
- 1行1タスクで素早く追加できる（Req 1）。
- DecisionRun とタスクが正しく紐づく（Req 2）。
- リロードで消えない（Req 3）。
- ガードと整合した進行状態更新（Req 4）。

### 非目標
- 編集・並び替え・削除の管理UI。
- 期限/優先度/タグ。
- 同期・バックアップ。

## 画面仕様（/dump）

### UI構成
- 画面タイトル: 「吐き出す」
- 上部メッセージ（マイクロコピー）: 「あとで管理しない。今じゃないを決めるために書く。」
- 中央: 追加済みタスク一覧（スクロール可能な縦リスト）
- 下部固定: 入力エリア + CTA
- 下部固定: キャラクター＋吹き出し（短文。タスク有無で内容を変えてよい）
 - 補助文は不要（文字数を増やさない）

### 入力フロー
1. 入力欄にテキスト入力
2. Enter または CTAで submit
3. trim 後に非空の場合のみタスク追加
4. 入力欄をクリア

### 削除フロー
1. 各タスクに削除操作（ボタン）を表示
2. 削除で一覧から除去
3. 永続化にも反映（リロード後に復活しない）

## ドメイン/データ設計

### DecisionRun
- 作成タイミング: 最初のタスク追加（永続化）時
- status: `dump`
- 紐づけ: active cycle id
- 当cycleの最新 DecisionRun（status=`dump`）があれば再利用する

### Task
- state: `DUMPED`
- decisionRunId を必須で保持
- 表示順は作成順（createdAt の昇順）
- `/dump` の表示対象は state=`DUMPED` のみ
- 削除は Task 単位で永続化から除去する

## リポジトリ/ストレージ

### 依存
- S1 の Repository API（IndexedDB）を利用
- active cycle は ensureActiveCycle で取得

### 必要な操作
- `getActiveCycle()`
- `getLatestDecisionRun(cycleId, status='dump')`
- `createDecisionRun(cycleId, status='dump')`
- `addTask({ decisionRunId, state='DUMPED', text })`
- `listTasksByDecisionRun(decisionRunId, state='DUMPED')`
- `deleteTask(taskId)`

## 進行状態
- CTA「出しきった」で StageProgress.dumpDone=true を sessionStorage に保存
- キーは `imajanai-stage-progress` を使用（S0準拠）

## エラーハンドリング
- 永続化失敗時はエラー表示＋入力無効化
- 表示エラーでもアプリはクラッシュさせない

## イベントログ（任意）
- `DECISION_RUN_STARTED`
- `TASK_DUMPED`
- `DUMP_COMPLETED`

## 要件トレーサビリティ
| 要件 | 反映先 |
|------|--------|
| 1 | /dump UI 構成、入力フロー |
| 2 | DecisionRun 作成タイミングと status `dump` |
| 3 | IndexedDB 保存/復元 |
| 4 | StageProgress 更新と遷移 |

## 未確定事項
- Repository の API 形（S1の設計で確定）
- Task のバリデーション基準（空文字除外のみで良いか）

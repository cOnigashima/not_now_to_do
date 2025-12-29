# 設計ドキュメント

---
**目的**: `/triage` で DUMPED タスクを「外す/残す」に振り分け、Undo 無制限で誤操作を戻しつつ、CANDIDATE を最大5件に収束させて `/decide` へ橋渡しする。  
**対象ユーザー**: タスク過多で短時間にふるい分けたいモバイルユーザー。  
**影響**: DecisionRun の進行状態（dump→triage→decide）と Task.state 遷移を確定し、S5 の Decide フェーズに渡すデータ品質を担保する。
---

## 概要
- active cycle の最新 DecisionRun（createdAt 降順の先頭、status=`dump`|`triage`）を取得し、その DUMPED タスクをキュー化。
- 1枚カード UI で OUT(=SKIPPED) / IN(=CANDIDATE) を決定。操作結果は Dexie 経由で即永続化。
- Undo はメモリスタックで無制限。前状態に戻し、DB も巻き戻す。
- キューが空、または CANDIDATE が 5 件に到達したら triage 完了とみなし、残 DUMPED を SKIPPED に一括更新して `/decide` へ遷移。StageProgress を更新し DecisionRun.status を `decide` にする。
- マイクロコピー「深く考えなくていいよ。」を1回だけ表示し、説明を増やさない。

### 目標
- DUMPED を漏れなく SKIPPED/CANDIDATE に分類できる。
- 誤操作を Undo で即座に戻せる。
- 完了条件を満たしたら自動で Decide へ進み、進行状態・DecisionRun.status が整合する。
- リロードや直打ちで破綻しない（guard + 永続化）。

### 非目標
- CANDIDATE の並び替えやスコアリング。
- Undo の永続化（セッション外）。
- スワイプの高度なジェスチャー表現（ボタン代替可）。

## データ/ドメイン設計

### DecisionRun
- 入口: status=`dump` | `triage` の最新 run（createdAt desc 先頭）を取得。なければ空状態＋/dump 導線。
- triage 開始時に status を `triage` に更新（既に `triage` なら no-op）。完了時に `decide` に更新。
- S4 では新規 DecisionRun を作らない（S3 で生成済みを使用）。

### Task.state 遷移
- 初期: `DUMPED`
- OUT: `DUMPED` → `SKIPPED`
- IN: `DUMPED` → `CANDIDATE`
- 自動完了時: 残存 `DUMPED` を一括で `SKIPPED` に更新
- Undo: 直前の状態へ戻す（`SKIPPED`/`CANDIDATE` → 以前の state）
- 表示:
  - キュー: state=`DUMPED` を createdAt 昇順
  - サマリ: CANDIDATE / SKIPPED 件数を表示する程度で十分

### 完了条件
- 条件: (キューが空) OR (CANDIDATE 件数が 5 に到達) した時点で、表示中カードを含む残 `DUMPED` をまとめて処理する。
- 完了処理:
  1. 残 `DUMPED` を `SKIPPED` へ一括更新
  2. DecisionRun.status=`decide`
  3. StageProgress: `{ dumpDone: true, triageDone: true, decideDone: false }`
  4. `/decide` へ navigate（replace=false で履歴は残す）

## UI設計（/triage）
- ヘッダ: タイトル「外す」、サブコピー「深く考えなくていいよ。」（1回のみ）
- カード: 1件のタスク本文を大きく表示
- ボタン:
  - OUT: 「今じゃない（外す）」など短い文言、左/グレー
  - IN: 「残す」または「候補にする」、右/強調
  - Undo: テキストボタンで足元に配置
- サマリ: 残キュー件数、CANDIDATE 件数を小さく表示（管理っぽくしない）
- エンプティ:
  - run なし／タスクなし: 「何もないよ。/dump で吐こう」＋遷移ボタン
  - 完了直後: 自動で `/decide`

## フロー（処理手順）
1. mount: ensureActiveCycle は RootLayout で済む前提。cycleId をキーに最新 run 取得。
2. run 取得後、`[runId+state]` 複合 index で DUMPED キューと既存 CANDIDATE/ SKIPPED を読み込む。
3. status が `dump` の場合、`triage` に更新。
4. OUT/IN:
   - DB更新成功後にカードを進める（悲観的にしてUI/DBのズレを避ける）。upsert 失敗時はカードを止めエラー表示し再試行。
   - `repository.upsertTasks([{ id, runId, state: newState, ...existing }])`
   - Undo スタックに `{ taskId, prevState, nextState }` を push
5. Undo:
   - スタック pop → prevState に戻し upsert
   - prevState が `DUMPED` の場合、キュー先頭に unshift
6. 完了チェックは各操作後に行う。条件成立で完了処理→`/decide`

## リポジトリ/技術メモ
- 既存 API を再利用: `getLatestDecisionRun`, `upsertTasks`, `listTasksByRun`.
- 追加が必要なもの:
  - `updateDecisionRunStatus(runId, status)` （シンプルな update で良い）
- インデックス利用: `tasks` の `[runId+state]` で DUMPED 取得を高速化。
- Undo はメモリのみ。永続化しないので reload でリセットされても要件内。

## ガード/進行状態
- Stage guard: dumpDone=false で `/triage` 直打ちは `/dump` へ。
- 完了時に triageDone=true を保存。リロードしても `/decide` に入れる。
- triage 途中リロード: DBに残る state を読み込み、キュー再構築（Undoは失われる）。

## エラーハンドリング
- Dexie 更新失敗時は短いメッセージ＋操作ボタンを disable。アプリは落とさない。
- エラー状態では完了遷移を行わない。

## イベントログ（任意）
- `TASK_TRIAGED_OUT`, `TASK_TRIAGED_IN`, `TRIAGE_UNDO`, `TRIAGE_COMPLETED`
- best-effort で repository.logEvent を呼ぶ。失敗しても処理を継続。

## 要件トレーサビリティ
| 要件 | 反映先 |
|------|--------|
| 1 | run 取得手順・キュー化 |
| 2 | Task.state 遷移と UI 操作 |
| 3 | Undo スタック設計 |
| 4 | 完了条件・StageProgress/DecisionRun.status 更新 |
| 5 | UI トーン・ガード挙動 |
| 6 | エラーハンドリング方針 |

## 未確定事項
- OUT/IN ボタン文言の最終表現（人格トーンに合わせて実装段階で調整可）
- CANDIDATE 5件到達時の残 DUMPED の扱いを「自動SKIP」で確定（変更するならここを更新）

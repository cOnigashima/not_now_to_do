# 設計ドキュメント

---
**目的**: /decide で候補(CANDIDATE)から1件をFOCUSに指名し、/result で決断を確定表示する。編集はさせず、決めて手放す体験を優先する。
**対象ユーザー**: 短時間で決断を終えたいモバイルユーザー。
**影響**: DecisionRun の決定状態を `decided` に更新し、後続の運用/アーカイブがFOCUSを参照できる。
---

## 概要
- /decide では CANDIDATE の一覧から1件だけ選ぶ。
- 「これでいく」押下時に focusTaskId を保存し、DecisionRun.status を `decided` に更新、StageProgress.decideDone=true を記録する。
- /result は DecisionRun.focusTaskId を参照し、選択したタスクを表示するだけの画面とする。

### 目標
- FOCUSを1件だけ決める（要件1）。
- 決断結果を永続化し、/resultで復元できる（要件3,4）。
- 編集・再選択導線を置かず、手放す体験を維持（要件2,5）。

### 非目標
- FOCUSの再選択。
- Task.state を DONE に更新。
- 複数FOCUSや優先度付け。

## 画面仕様

### /decide
- タイトル: 「決める」
- 説明: 短い一文（判断を急かさない）
- CANDIDATE リストを表示
- 1件選択（ラジオ/カード選択）
- CTA: 「これでいく」
- 空状態: 候補0件 → /dump へ戻る導線

### /result
- タイトル: 「結果」
- 文章: 「決めた。もう考えなくていい。」など短文
- FOCUS タスクの本文表示
- CTA: 「ホームへ戻る」
- 編集・再選択は置かない

## データ設計

### DecisionRun
- status 遷移: `decide` → `decided`
- focusTaskId を保存

### Task
- state は S5 では変更しない

### StageProgress
- /decide の確定時に decideDone=true を保存

## リポジトリ/API
必要な操作:
- `getLatestDecisionRunByStatuses(cycleId, ['decide','triage'])`
- `listTasksByRun(runId, ['CANDIDATE'])`
- `finalizeDecisionRun(runId, focusTaskId)` （新規: focusTaskId保存 + status=decided）
- `getTask(taskId)` （新規）

## フロー

### /decide
1. active cycle を取得
2. `decide`（無ければ `triage`）の最新DecisionRun取得
3. CANDIDATEを表示
4. 1件選択
5. 「これでいく」押下:
   - DecisionRun.focusTaskId を保存（finalizeDecisionRun）
   - DecisionRun.status=`decided`
   - StageProgress.decideDone=true
   - /result へ遷移

### /result
1. 最新DecisionRunを取得
2. focusTaskId から Task を取得
3. focusTaskId が無い or Task取得できない場合は /decide に戻す

## エラーハンドリング
- DB失敗時は短いメッセージを表示し、操作を停止する。
- focusTaskId 不整合時は /decide に戻す。

## 要件トレーサビリティ
| 要件 | 反映先 |
|------|--------|
| 1 | /decide UI + 選択フロー |
| 2 | /result UI + 主要CTAのみ |
| 3 | DecisionRun.focusTaskId, status=decided, StageProgress更新 |
| 4 | /result 復元ロジック |
| 5 | コピーと導線制御 |

## 未確定事項
- /decide の説明文の最終文言
- 選択UIの表現（カード/ラジオ）

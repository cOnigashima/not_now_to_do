# 要件ドキュメント

## プロジェクト説明（入力）
S5: DecisionRun – Decide/Result — /decide で候補(CANDIDATE)から1件をFOCUSに指名し、/result で決断の完了を宣言する。編集はさせず、決めて手放す体験を優先する。DecisionRun の状態更新と FOCUS 指名の永続化は含める（Taskの完了は含めない）。

## 要件

### 要件 1: Decide 体験（/decide）
**目的:** 候補から「今やる1件」を決め、迷いを終わらせること。

#### 受け入れ条件
1. `/decide` では CANDIDATE タスク一覧を表示できること。
2. 候補から1件だけ選択できること（複数選択は不可）。
3. 選択後、CTA「これでいく」で /result に遷移すること。
4. 候補が0件の場合は空状態を表示し、/dump へ戻る導線を用意すること。

### 要件 2: Result 体験（/result）
**目的:** 決断を確定し、以降は迷わない状態にすること。

#### 受け入れ条件
1. `/result` では選んだFOCUSを表示すること。
2. CTA「ホームへ戻る」で `/` に遷移すること。
3. 編集・再選択の導線は提供しないこと。

### 要件 3: DecisionRun / Task 状態更新
**目的:** 決断結果が後続の参照やアーカイブに反映されること。

#### 受け入れ条件
1. FOCUSは DecisionRun.focusTaskId で指名を保存すること（Task.state を DONE にしない）。
2. DecisionRun.status は `decided` に更新されること（S4完了時の `decide` から遷移）。
3. FOCUS決定時点（/decide の「これでいく」押下時）で StageProgress.decideDone=true を保存すること。
4. Task.state の DONE は運用画面で完了したときに付与する前提とし、S5では変更しない。

### 要件 4: 永続化と復元
**目的:** リロードしても決断結果が消えず、/result で再表示できること。

#### 受け入れ条件
1. /result は DecisionRun.focusTaskId を参照し、対応するTaskを取得して表示すること。
2. focusTaskId が無い場合は /decide へ戻すこと。
3. DecisionRun が存在しない場合は /dump へ誘導すること。

### 要件 5: UIトーン
**目的:** 決断の重さを増やさず、静かに手放すトーンを維持すること。

#### 受け入れ条件
1. /decide の説明文は短く、判断を急かさない文言にすること。
2. /result の文言は「決めた」感がありつつ説教を避けること。
3. 主要CTAは1つに絞り、再編集の導線を置かないこと。

## 非対象（Non-Goals）
- FOCUSの再選択や編集機能。
- 複数FOCUSや優先順位付け。
- 外部同期や通知。

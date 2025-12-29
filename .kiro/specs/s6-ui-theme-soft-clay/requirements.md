# 要件ドキュメント

## プロジェクト説明（入力）
S6: UI Theme Soft Clay — 「粘土と和紙、手触りのある温もり」をUI全体に反映するテーマを導入する。
- 既存の情報設計・導線（6ルートのフロー）は変えず、視覚トーンのみを整える。
- Soft Clay パレットをUIトークンとして定義し、全ルートに一貫適用する。
- 体験トーン（ゆるい・短い・刺さる）は維持する。

### Soft Clay パレット（固定値）
- base: `#EDE7DD`（クレイベージュ）
- surface: `#F6F1E8`（和紙クリーム）
- text: `#625A52`（土の色）
- textSub: `#A39A8E`（霧がかったベージュ）
- accent: `#C8876D`（夕焼けテラコッタ）
- character: `#7D7265`（乾いた土）
- mood: 「陶芸教室の窓際、誰もいない午後」

## 要件

### Requirement 1: テーマトークンの定義
**Objective:** As a user, I want UIに一貫した配色と空気感があること, so that 迷わず「今じゃない」を決められる。

#### Acceptance Criteria
1. The UI shall define a theme token set（base/surface/text/textSub/accent/character）をCSS変数として提供する。
2. The UI shall set the token values to the Soft Clay パレットの固定値と一致させる。
3. The UI shall expose tokens at app-wide scope（:root など）で、ルート横断で利用できる。

### Requirement 2: 全ルートへの適用
**Objective:** As a user, I want どの画面でも同じ雰囲気が保たれること, so that フローを途切れずに進められる。

#### Acceptance Criteria
1. The UI shall apply base/surface を主要背景に使用し、全ルート（`/`, `/dump`, `/triage`, `/decide`, `/result`, `/prev`）で視認できる。
2. The UI shall use text を主要本文、textSub を補助文（説明/ヒント/注記）に使用する。
3. The UI shall use accent を主要CTAや強調表示に使用する。
4. The UI shall use character を人格表現（キャラクター/アイコン/アクセントライン等）に限定して使用する。
5. accent は同一画面内で1〜2箇所までの使用を推奨し、過剰な注意喚起を避ける。

### Requirement 3: 可読性と操作性
**Objective:** As a mobile user, I want 読みやすく押しやすい画面, so that 迷わず判断できる。

#### Acceptance Criteria
1. The UI shall keep primary text readable on base/surface backgrounds（淡色同士で埋もれないこと）。
2. The UI shall keep CTA and focus states visually distinct using accent and/or outlines.
3. The UI shall not reduce the tap target size or degrade existing navigation flow.

### Requirement 4: タイポグラフィの整合
**Objective:** As a user, I want 文字の雰囲気がテーマと合っていること, so that 世界観に乗れる。

#### Acceptance Criteria
1. The UI shall use a non-default typeface that supports Japanese and Latin characters.
2. The UI shall apply the chosen typeface globally（body基準）し、既存のレイアウトを崩さない。
3. Typeface は可読性重視の日本語サンセリフ（丸み・線幅均一）を想定する。

## デザインガードレール（提案）
- 画面は「静か・ゆるい」前提。強いコントラストや過度な強調を避ける。
- ベースは淡色、要所のみアクセント。主張はCTAが担う。
- 余白と行間を優先し、詰め込み感を避ける。
- 装飾は最小限（影や発光は控えめ）。質感は背景のトーンで表現する。
- 文言は短く、説明は増やさない（トーン維持）。

## 非対象（Non-Goals）
- 画面構成や情報設計の変更（ルート追加/削除、導線変更）は行わない。
- ダークモードやテーマ切替はこの段階では対象外とする。
- 新規機能追加やロジック変更は行わない。

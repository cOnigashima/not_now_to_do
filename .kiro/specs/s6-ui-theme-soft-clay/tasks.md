# Implementation Plan

- [x] 1. テーマトークンと背景を整える
- [x] 1.1 `:root` に Soft Clay の CSS 変数を定義する
  - `--color-base`, `--color-surface`, `--color-text`, `--color-text-sub`, `--color-accent`, `--color-character` を追加。
  - 既存のダーク配色を削除し、body/app-shell/panel にトークンを適用。
  - _Requirements: 1.1, 1.2, 1.3, 2.1_
- [x] 1.2 背景とパネルの質感を淡く調整する
  - body に淡いグラデーション（base→surface）を設定し、影は最小限に抑える。
  - panel の境界線・影を弱めて「静か」な見た目を保つ。
  - _Requirements: 2.1, 3.1_

- [x] 2. タイポグラフィを統一する
- [x] 2.1 M PLUS Rounded 1c を導入し、全体フォントを置き換える
  - `index.html` もしくは `index.css` でWebフォントを読み込み。
  - `body`/`:root` の `font-family` を丸みサンセリフ基準に設定。
  - _Requirements: 4.1, 4.2, 4.3_

- [x] 3. UI要素へトークンを適用する
- [x] 3.1 タイトル/本文/補助文の色をトークン化する
  - `.title` → `--color-text`、`.subtitle/.note` → `--color-text-sub`。
  - _Requirements: 2.2, 3.1_
- [x] 3.2 CTAボタンをaccent中心に更新する
  - `.cta-button` の背景を `--color-accent` に。
  - hover/active/focus は濃淡差分で控えめに。
  - _Requirements: 2.3, 3.2_
- [x] 3.3 accentの使用箇所を画面内1〜2に抑える
  - accentはCTA中心に限定し、他要素は text/textSub/character で表現。
  - _Requirements: 2.3_

- [ ] 4. 画面横断の見た目確認
- [ ] 4.1 6ルートで可読性とCTA視認性を確認する
  - 淡色背景で文字が埋もれないことを手動確認。
  - _Requirements: 3.1, 3.2_

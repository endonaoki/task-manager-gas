# PROGRESS

外国人向け生活インフラメディア（CLAUDE.md 参照）の進捗ログ。
各セッション終了時に追記する（CLAUDE.md §11）。

---

## 2026-08-03 — Phase 0（意思決定）

### 完了したこと

- `CLAUDE.md` をリポジトリルートに配置
- `docs/phase0-proposal.md` を作成。内容:
  - ドメイン名候補5件（推奨: `arrivalkit.com`）
  - デザイン方向性2案の比較（推奨: 案A「Immigration Desk」）
  - 配色6トークン（CSS カスタムプロパティ、ダークモード込み）
  - 書体2ファミリー＋数字用の等幅（推奨: Archivo / Noto Sans / Noto Sans Mono）
  - レイアウト方針（本文カラム・目次・PR 表記・比較表・タイムライン・フォーカス・モーション）

### 次にやること

Phase 1（基盤）。ただし **C の3点が承認されるまで着手しない**（CLAUDE.md §9）。

承認後の順序:
1. 専用リポジトリへの移設（分離する判断の場合）
2. Astro 初期化 + i18n ルーティング + Content Collections スキーマ
3. デザイントークンを Tailwind の設定へ落とす／フォントをセルフホストして多言語表示を実機検証
4. 共通コンポーネント 4種（`AffiliateButton` / `ComparisonTable` / `PrNotice` / `Toc`）
5. 法定ページ 4本
6. Cloudflare Pages デプロイ → 独自ドメイン接続 → GA4 / Search Console
7. **記事はまだ書かない**

### 決定事項（2026-08-03 運営者承認）

- [x] **ドメイン: `arrivalkit.com`** — ただし空き状況は未確認のまま。本セッションの実行環境は
      ネットワークポリシーで RDAP / WHOIS / レジストラ API がすべて遮断されており検証不能だった。
      手元での確認手順は `docs/phase0-proposal.md` §A に記載。取得不可なら次点 `settledays.com`
- [x] **デザイン: 案A「Immigration Desk」**
- [x] **リポジトリ: 専用リポジトリへ分離する**

### 判断待ち / ブロック中の事項

- [ ] **専用リポジトリ `endonaoki/arrivalkit` の作成。** Claude 側からは作成できなかった
      （GitHub App に repo 作成権限が無く 403）。**運営者による作成操作が必要。**
      作成後は Claude 側で初期コミットの push まで実行できる
- [ ] `arrivalkit.com` の空き確認と取得（Cloudflare Registrar 推奨）
- [ ] 移行完了後、`task-manager-gas` の
      `claude/foreign-resident-infra-media-kqwkvt` ブランチを削除する
      （勤務先ツールのリポジトリからメディア関連ファイルを取り除くため）

### 検証済み

- **フォントの多言語カバレッジ（2026-08-03）** — Archivo はベトナム語 subset を正式配信しており、
  見出しに使える（当初の懸念は解消）。デーヴァナーガリーは Archivo に無いことが確定したため、
  `ne` 追加時は `font-family: Archivo, "Noto Sans", sans-serif` のフォールバックで自動的に
  Noto へ落ちる設計とする。ページあたり転送量は en 約38KB / vi 約53KB で Lighthouse 95 に余裕あり。
  詳細は `docs/phase0-proposal.md` §B

### 未検証としてマークした事項（実装時に必ず確認）

- 配色のコントラスト比実測（特に `--signal` のダークモード値）
- ベトナム語の声調記号を考慮した `line-height`（見出し 1.25 / 本文 1.7 を初期値として実測調整）

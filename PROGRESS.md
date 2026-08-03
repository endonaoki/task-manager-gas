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

- [x] **専用リポジトリ `endonaoki/arrivalkit` は運営者が作成済み**（2026-08-03）
- [ ] **初期コミットの push。** 本セッションからは実行不能。
      セッションが `endonaoki/task-manager-gas` にハードスコープされており、
      GitHub MCP が `arrivalkit` へのアクセスを拒否する
      （`Access denied: repository not configured for this session`）。
      スコープを広げる `add_repo` は承認が通らなかった。
      **対応: 運営者が手元で push するか、`arrivalkit` をソースにした新しいセッションを開始する。**
      手順は下記「新リポジトリでの再開手順」
- [ ] `arrivalkit.com` の空き確認と取得（Cloudflare Registrar 推奨）
- [ ] 移行完了後、`task-manager-gas` の
      `claude/foreign-resident-infra-media-kqwkvt` ブランチを削除する
      （勤務先ツールのリポジトリからメディア関連ファイルを取り除くため）

### 新リポジトリでの再開手順

`endonaoki/arrivalkit` に中身を入れたあと、そのリポジトリをソースにした
新しい Claude Code セッションを開始すれば Phase 1 に進める。
新セッションはルートの `CLAUDE.md` を読むので、追加の説明は不要。

初期 push（手元のターミナルで一度だけ実行）:

```bash
git clone --branch claude/foreign-resident-infra-media-kqwkvt \
  --depth 1 https://github.com/endonaoki/task-manager-gas.git /tmp/mediaseed

mkdir -p ~/arrivalkit/docs && cd ~/arrivalkit
cp /tmp/mediaseed/CLAUDE.md /tmp/mediaseed/PROGRESS.md .
cp /tmp/mediaseed/docs/phase0-proposal.md docs/
printf 'node_modules/\ndist/\n.astro/\n.wrangler/\n.DS_Store\n.env\n.env.*\n!.env.example\n' > .gitignore

git init -b main && git add -A
git commit -m "Phase 0: プロジェクト指示書とドメイン・デザイン方針の確定"
git remote add origin https://github.com/endonaoki/arrivalkit.git
git push -u origin main
```

`--depth 1` で対象ブランチのみ取得するため、GAS 側の履歴は新リポジトリに入らない
（§0 の分離要件）。

### 検証済み

- **フォントの多言語カバレッジ（2026-08-03）** — Archivo はベトナム語 subset を正式配信しており、
  見出しに使える（当初の懸念は解消）。デーヴァナーガリーは Archivo に無いことが確定したため、
  `ne` 追加時は `font-family: Archivo, "Noto Sans", sans-serif` のフォールバックで自動的に
  Noto へ落ちる設計とする。ページあたり転送量は en 約38KB / vi 約53KB で Lighthouse 95 に余裕あり。
  詳細は `docs/phase0-proposal.md` §B

### 未検証としてマークした事項（実装時に必ず確認）

- 配色のコントラスト比実測（特に `--signal` のダークモード値）
- ベトナム語の声調記号を考慮した `line-height`（見出し 1.25 / 本文 1.7 を初期値として実測調整）

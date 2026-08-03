# CLAUDE.md — 外国人向け生活インフラメディア 構築指示書

このファイルはリポジトリのルートに置く。Claude Code はセッション開始時に必ず全体を読むこと。

---

## 0. このプロジェクトの目的（最初に読む）

日本に住む／これから来る外国人（留学生・就労者・その家族）が、来日直後に必ずぶつかる
「SIM・送金・銀行・ネット回線・住まい」の意思決定を助ける**多言語メディア**を作る。

収益は A8.net のアフィリエイト成果報酬。**目標は月10万円**（＝単価5,000〜10,000円の成果を月15〜25件）。

### 絶対に守る制約

| 項目 | 内容 |
|---|---|
| 固定費 | **ドメイン代（年1,500円前後）以外はゼロ**。有料ホスティング・有料CMS・有料SaaSは提案しない |
| 運営者 | 個人。大学等の所属組織とは**完全に無関係**。組織名・所属・実務で得た個別情報は一切サイトに出さない |
| 情報の質 | 実体験・一次検証していない内容は書かない。「調べれば分かること」の再編集記事は作らない |
| 法令 | ステマ規制（景表法）・特商法・個人情報保護法に準拠。詳細は §7 |

### 成功の定義（フェーズごと）

- Phase 1 完了：サイト公開、A8 提携審査を5案件以上通過
- 3ヶ月：月間1,000セッション、初成果発生
- 6ヶ月：月間5,000セッション、月1〜3万円
- 12〜18ヶ月：月10万円

**半年間ほぼ収益ゼロは想定内。**焦って記事を量産する方向に舵を切らないこと。

---

## 1. ターゲットと編集方針

### 読者ペルソナ

1. **来日1〜3ヶ月の留学生**（20代前半／英語・中国語・ベトナム語・ネパール語）
   - 課題：SIM契約、銀行口座、仕送り受取、Wi-Fi、在留カードまわりの手続き順序
2. **就労ビザで来日した若手社会人**（20〜30代）
   - 課題：本国への送金手数料、クレカ審査、賃貸の保証会社、引っ越し
3. **来日を検討中の海外在住者**
   - 課題：初期費用の総額、何を日本到着前に準備すべきか

### 編集方針

- **「順序」で書く。**単品レビューではなく「到着日→3日目→2週間目」という時系列で意思決定を並べる。これが競合との差になる。
- 断定する。「人によります」で終わる記事は書かない。条件を切って推奨を出す。
- **AI検索対策（重要）**：段落冒頭に結論を置き、比較表・箇条書き・定義文を多用する。AI に引用されやすいモジュール構造にする。検索クリック率は落ち続けている前提で設計する。
- 各記事に必ず1つ、**他所に無い情報**を入れる（実際の手数料実測、窓口で断られた条件、必要書類の実物リストなど）。

### 言語

初期は **英語（en）を主軸**、次に **ベトナム語（vi）**。日本語（ja）は運営者情報・法定ページのみで可。
中国語（zh-Hans）・ネパール語（ne）は Phase 3 以降。

理由：日本語圏は激戦。英語・ベトナム語は検索母数があるのに競合が薄い。

---

## 2. 技術構成

```
Astro (静的サイト生成)
  + MDX でコンテンツ管理
  + Astro i18n ルーティング
  + Tailwind CSS
  → Cloudflare Pages（無料・GitHub 連携で自動デプロイ）
  → 独自ドメイン（Cloudflare Registrar で取得。原価提供で最安）
```

### なぜ WordPress でないか

WordPress はサーバー代が月1,000円前後の固定費になり、保守・脆弱性対応が発生する。
Astro + Cloudflare Pages なら**完全無料**、表示速度も速く、コンテンツが Git 管理なので Claude Code から直接扱える。

### ディレクトリ構成

```
/
├─ CLAUDE.md                  # このファイル
├─ src/
│  ├─ content/
│  │  ├─ config.ts            # Content Collections スキーマ定義
│  │  └─ posts/
│  │     ├─ en/*.mdx
│  │     └─ vi/*.mdx
│  ├─ data/
│  │  └─ affiliates.ts        # ★アフィリリンク一元管理（§6）
│  ├─ components/
│  │  ├─ AffiliateButton.astro
│  │  ├─ ComparisonTable.astro
│  │  ├─ PrNotice.astro       # ステマ規制表記
│  │  └─ Toc.astro
│  ├─ layouts/
│  ├─ pages/
│  │  ├─ [lang]/index.astro
│  │  ├─ [lang]/[...slug].astro
│  │  └─ [lang]/tools/setup-cost.astro   # §5 のツール
│  └─ styles/
├─ public/
└─ astro.config.mjs
```

### URL 設計

```
https://<domain>/en/                        トップ
https://<domain>/en/sim/best-esim-japan/    記事
https://<domain>/en/tools/setup-cost/       ツール
https://<domain>/ja/legal/privacy/          法定ページ
```

`hreflang` を全ページに正しく出力すること。言語切替は同一記事の対応言語がある場合のみリンクする（無い言語はトップへ飛ばさない）。

---

## 3. デザイン方針

**テンプレ然としたアフィリエイトサイトに見せない。**背景クリーム＋セリフ見出し＋テラコッタのアクセントという構成は AI 生成の定番なので使わない。

- 方向性：**空港の案内サイン／入国審査書類の実務的な硬さ**を出発点にする。読者は観光客ではなく「手続きを終わらせたい人」。
- 配色：4〜6色に限定。彩度の低いベースに、判断を促す箇所だけ1色を強く使う。
- タイポ：見出しと本文でファミリーを分ける。**多言語（ベトナム語の声調記号・将来のデーヴァナーガリー）が破綻しないフォント**を必ず検証する。Noto 系が安全。
- シグネチャー要素：**「到着からの日数」を軸にしたタイムライン UI**。これがこのサイトの記憶される部分。番号装飾ではなく、実際に順序が意味を持つ情報にだけ使う。
- 品質基準：モバイルファースト、キーボードフォーカス可視、`prefers-reduced-motion` 対応、Lighthouse 95以上。

---

## 4. 初期コンテンツ設計（Phase 2 で作る20本）

英語で以下を作る。**上から順に優先度が高い。**

### SIM / 通信（成果単価が高く検索意図が明確）
1. Best eSIM for the first week in Japan (arrival-day guide)
2. Cheap SIM without a Japanese bank account — what actually works
3. Home internet for a 1-year stay: contract traps to avoid
4. Pocket WiFi vs eSIM vs SIM — decision table by stay length

### 送金 / 金融
5. Sending money home from Japan: real fee comparison (実測データ必須)
6. Receiving money from home: what your family needs to know
7. Opening a Japanese bank account as a new resident — required documents
8. Credit cards a foreign resident can actually get approved for

### 住まい
9. Renting without a Japanese guarantor: the guarantor company route
10. Initial move-in cost breakdown — what each line item means
11. Share house vs apartment vs dorm — real cost over 12 months

### 手続き / 生活
12. Your first 14 days in Japan: the exact order of tasks
13. Residence card, My Number, address registration — how they connect
14. Health insurance: what you must enroll in and what it costs
15. Part-time work rules — the 28-hour limit explained

### 比較・まとめ（内部リンクのハブ）
16〜20. カテゴリ別の比較ハブページ

### 記事の必須構造

```
1. 結論ボックス（3行以内。誰に何を推奨するか）
2. 比較表（3〜5選択肢 × 4〜6軸）
3. 条件別の推奨（「〜なら A、〜なら B」）
4. 手続きの実際のステップ（スクリーンショット or 書類リスト）
5. よくある失敗
6. FAQ（構造化データ FAQPage で出力）
```

冒頭に PR 表記（§7）を必ず入れる。

---

## 5. ツール（差別化の中核）

記事だけでは AI 検索に食われる。**ツールは引用され、共有され、被リンクを集める。**

Phase 3 で最低1つ実装する。第一候補：

### Japan Setup Cost Calculator
入力：滞在期間・地域・住居タイプ・家族帯同の有無
出力：来日初月に必要な現金総額の内訳（敷金礼金・保証料・SIM初期費用・保険料・家具家電）

- 完全クライアントサイド計算（バックエンド不要＝無料のまま）
- 結果画面から関連記事とアフィリリンクへ導線
- 結果を URL クエリで共有可能にする（拡散装置になる）

第二候補：Remittance fee comparator（送金額を入れると各社の実質受取額を比較）。
※レートを外部 API で自動取得する場合、無料枠内に収まるものだけを使うこと。

---

## 6. アフィリエイト実装ルール

### リンクは必ず一元管理する

`src/data/affiliates.ts` に以下の形で定義し、**MDX に生の A8 リンクを直書きしない。**
A8 はプログラム終了・リンク差し替えが頻繁に起きるため、1箇所で差し替えられる構造が必須。

```ts
export const affiliates = {
  'esim-provider-a': {
    url: 'https://px.a8.net/...',
    label: { en: 'Check plans', vi: 'Xem gói cước' },
    status: 'active',          // active | paused | terminated
    payout: 5000,              // 円（分析用）
    lastChecked: '2026-08-03',
  },
} as const;
```

- `status: 'terminated'` のリンクはビルド時に自動で無効化し、リンクではなくテキストとして描画する。
- 全アフィリリンクに `rel="sponsored noopener"` と `target="_blank"` を付与。
- クリックを GA4 のカスタムイベント（`affiliate_click`、パラメータに案件ID）で計測する。

### A8 運用上の注意（Claude Code は実装前にこれを踏まえること）

1. **提携審査はサイトが空だと落ちる。**記事5本＋法定ページを公開してから申請する。
2. **案件ごとに「多言語サイト可否」「海外からの流入可否」の条件が違う。**提携前に必ず個別条件を確認する。ここを外すと成果が全部否認される。
3. **成果地点を確認する**（申込時点か、開通・入金時点か）。承認率が低い案件は記事の優先度を下げる。
4. リスティング広告 NG の案件が多い。**有料広告は原則使わない。**
5. セルフバック（本人申込）は自分が実際に使う SIM・カードで利用し、**その実体験を記事に書く。**これが一次情報になる。

---

## 7. 法務要件（実装必須・省略不可）

### 必ず作る固定ページ

- `/ja/legal/privacy/` プライバシーポリシー（GA4 での cookie 利用を明記）
- `/ja/legal/disclaimer/` 免責事項
- `/ja/about/` 運営者情報（個人名・連絡用メールアドレス。**所属組織は書かない**）
- `/ja/legal/tokushoho/` 特定商取引法表記（自社販売がなければ簡易版で可）

### ステマ規制（景品表示法）対応

アフィリンクを含む**全ページの冒頭・本文が始まる前**に、視認できる形で広告表記を出す。
`PrNotice.astro` コンポーネントを作り、記事レイアウトで自動挿入する。

```
This page contains affiliate links. We may earn a commission at no extra cost to you.
```

各言語で翻訳版を用意すること。折りたたみ・小さすぎる文字・ページ末尾のみの表記は不可。

### やってはいけないこと

- 効果や結果の断定的な保証、他社の根拠なき誹謗
- 医療・健康に関する断定（この領域の案件は扱わない）
- 実在しない体験談、生成した架空のレビュー
- 個人の相談内容・実務で知り得た情報の転用（**匿名化しても書かない**）

---

## 8. 計測

- Google Analytics 4（`affiliate_click` イベント必須）
- Google Search Console（4言語ぶんのプロパティ、sitemap 送信）
- Cloudflare Web Analytics（無料・cookieless。GA4 のバックアップとして併用）

月次で見る指標は3つだけ：**セッション数 / アフィリクリック率 / 承認済み成果額**。
記事本数は指標にしない。

---

## 9. 開発フェーズと着手順

Claude Code は以下の順で進める。**各 Phase 完了時に必ず一度手を止め、確認を求めること。**

### Phase 0 — 意思決定（コード before）
- ドメイン名候補を5つ提案する（短い・綴りやすい・.com が取れる・国名の直接使用は避ける）
- 上記 §3 のデザイン方針に沿って、配色4〜6色・書体2種・レイアウト案をトークンとして提案
- 承認を得てから Phase 1 へ

### Phase 1 — 基盤
- Astro プロジェクト初期化、i18n ルーティング、Content Collections スキーマ
- レイアウト・共通コンポーネント（`AffiliateButton` / `ComparisonTable` / `PrNotice` / `Toc`）
- 法定ページ4本
- Cloudflare Pages へデプロイ、独自ドメイン接続、GA4 / Search Console 設定
- **記事はまだ書かない**

### Phase 2 — コンテンツ
- §4 の1〜5をまず英語で執筆
- ただし**実体験・実測が必要な部分は空欄にして「要検証」マーカーを残す**。ここを憶測で埋めない。
- 5本公開 → A8 提携申請 → 承認された案件だけリンクを実装
- 残り15本を順次

### Phase 3 — ツールと拡散
- Setup Cost Calculator 実装
- ベトナム語版の翻訳導線を整備（機械翻訳をそのまま出さない。ネイティブチェック前提の下訳として扱う）
- SNS 導線（§10）

### Phase 4 — 改善
- Search Console のクエリを見て既存記事をリライト
- 承認率の低い案件を差し替え
- 内部リンク構造の最適化

---

## 10. 集客（SNS だけに依存しない）

検索は伸びるまで時間がかかる。初期の流入は SNS とコミュニティで作るが、**どこも露骨な宣伝を嫌う。**

| チャネル | 使い方 | 禁忌 |
|---|---|---|
| Reddit `r/japanlife` `r/movingtojapan` | 質問に実際に答え、補足としてのみリンク | リンク投稿だけの参加。即 BAN |
| Facebook の国別在日コミュニティ | ベトナム語圏で特に強い。管理者に事前許可を取る | 無断投稿 |
| X（英語アカウント） | 手続きの図解・比較表を画像で単体投稿 | ブログ更新通知の連投 |
| YouTube Shorts / TikTok | 「到着初日にやること」を60秒で | 顔出しは不要 |

**原則：まず価値を出し、リンクは後。**この順序を逆にすると全チャネルで失敗する。

---

## 11. Claude Code への一般指示

- 提案時は**選択肢を2〜3に絞り、推奨を明示する**。判断を丸投げしない。
- 有料サービスを導入する提案は、無料の代替を検討し尽くしてからにする。
- 記事を書く際、**事実確認できない数値・手数料・法令要件は書かず「要確認」として残す**。この分野で誤情報を出すと読者が実害を受ける。
- コミットは機能単位で細かく。`main` に直接 push せず、PR ベースで進める。
- 各セッション終了時、`PROGRESS.md` に「完了したこと／次にやること／判断待ちの事項」を追記する。

---

## 12. 未決事項（着手前に運営者が決めること）

- [ ] ドメイン名の確定
- [ ] 運営者情報に載せる氏名の表記と連絡用メールアドレスの用意
- [ ] A8.net でのサイト登録（サイト公開後）
- [ ] 副業に関する勤務先規程の最終確認、および開業届・確定申告の要否（雑所得20万円超で申告義務）

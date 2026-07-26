# タスク管理アプリ

Google Apps Script + Google Sheets で動作する課内タスク管理Webアプリケーションです。

## 機能

- **ダッシュボード**: メンバー別にタスクを一覧表示。期限超過は赤、期限間近は黄色で表示
- **ガントチャート**: 月別のタスクスケジュールを視覚的に確認
- **Googleカレンダー連携**: タスクをカレンダーイベントとして同期
- **年度更新**: 定期タスクを翌年度にコピー（曜日を自動調整）
- **メンバー・カテゴリ管理**: チームメンバーとタスクカテゴリの管理

> このリポジトリには、独立した別プロジェクトとして [`affiliate/`](affiliate/) （アフィリエイト運用の自動化）も含まれています。タスク管理アプリとは別のGASプロジェクトとしてデプロイします。

## セットアップ手順

### 1. 前提条件

- Googleアカウント
- [Node.js](https://nodejs.org/) (v16以上)
- [clasp](https://github.com/google/clasp) (GASのCLIツール)

```bash
npm install -g @google/clasp
clasp login
```

### 2. Google Sheetsの準備

1. [Google Sheets](https://sheets.new) で新しいスプレッドシートを作成
2. 「拡張機能」→「Apps Script」を開き、スクリプトIDをコピー

### 3. プロジェクトの設定

```bash
# リポジトリをクローン
git clone https://github.com/endonaoki/task-manager-gas.git
cd task-manager-gas

# .clasp.json を作成（スクリプトIDを入れる）
echo '{"scriptId":"YOUR_SCRIPT_ID","rootDir":"src"}' > .clasp.json

# GASにコードをプッシュ
clasp push
```

### 4. 初回セットアップ

1. Apps Scriptエディタで `setupSpreadsheet` 関数を実行
2. 権限を承認（スプレッドシート・カレンダーへのアクセス）
3. 「デプロイ」→「新しいデプロイ」→「ウェブアプリ」として公開

### 5. 使い方

1. デプロイされたURLにアクセス
2. 「メンバー」タブでチームメンバーを登録
3. 「+ タスク追加」でタスクを作成
4. 必要に応じてカレンダー同期ボタンでGoogleカレンダーに反映

## ファイル構成

```
src/
├── appsscript.json       # GASマニフェスト
├── Code.gs               # エントリーポイント (doGet, セットアップ)
├── SheetHelper.gs        # スプレッドシート操作ヘルパー
├── DateUtils.gs          # 日付・年度ユーティリティ
├── TaskService.gs        # タスクCRUD
├── MemberService.gs      # メンバーCRUD
├── CategoryService.gs    # カテゴリCRUD
├── SettingsService.gs    # 設定管理
├── CalendarService.gs    # Googleカレンダー連携
├── FiscalYearService.gs  # 年度更新機能
├── index.html            # メインHTML
├── Stylesheet.html       # CSS
├── JavaScript.html       # クライアントサイドJS
├── DashboardView.html    # ダッシュボード画面
├── GanttView.html        # ガントチャート画面
├── MembersView.html      # メンバー・カテゴリ管理画面
├── TaskFormView.html     # タスク追加/編集モーダル
└── SettingsView.html     # 設定・年度更新画面
```

## 年度について

- 4月始まり（4月1日〜翌年3月31日）
- 年度更新で定期タスクをコピーする際、土日は自動的に最寄りの平日に調整されます

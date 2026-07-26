/**
 * スプレッドシートのメニューUIとセットアップ・トリガー管理。
 * 管理操作はすべてここから行う（Webアプリ側には管理機能を置かない）。
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('アフィリ運用')
    .addItem('① 初期セットアップ', 'setupSheets')
    .addSeparator()
    .addItem('② ニッチ調査を実行', 'menuResearchNiche')
    .addItem('③ 投稿案を生成', 'menuGenerateContent')
    .addItem('④ 要修正の投稿案を直す', 'menuReviseContent')
    .addSeparator()
    .addItem('コンプラ全件再チェック', 'menuRecheck')
    .addItem('追跡リンクを発行', 'menuCreateLink')
    .addItem('承認済をInstagramに投稿', 'menuPublish')
    .addSeparator()
    .addItem('週次レポートを今すぐ送る', 'sendWeeklyReport')
    .addItem('自動実行トリガーを設定', 'installTriggers')
    .addItem('設定状況を確認', 'menuDiagnose')
    .addToUi();
}

function setupSheets() {
  Object.keys(SCHEMA).forEach(function (name) { ensureSheet_(name); });

  // 使い方の初期値を1件だけ入れておく
  if (readRows_(SHEETS.PROGRAMS).length === 0) {
    appendRow_(SHEETS.PROGRAMS, {
      '案件ID': 'PRG-001',
      '案件名': '（例）A8で見つけた案件名',
      'ASP': 'A8.net',
      'カテゴリ': '（例）語学学習',
      '成果条件': '（例）無料体験申込',
      '単価': 1500,
      '承認率': '',
      '提携状況': '未提携',
      'アフィリリンク': '',
      '飽和度': '',
      'メモ': 'A8の管理画面から手でコピーしてください（A8には案件検索の公開APIがありません）',
      '登録日': today_()
    });
  }

  SpreadsheetApp.getUi().alert(
    'セットアップ完了',
    'シートを作成しました。\n\n' +
    '次にやること:\n' +
    '1. 「拡張機能 > Apps Script > プロジェクトの設定 > スクリプト プロパティ」で\n' +
    '   ANTHROPIC_API_KEY を設定\n' +
    '2. 「デプロイ > 新しいデプロイ > ウェブアプリ」でデプロイし、\n' +
    '   発行されたURLを WEBAPP_URL に設定\n' +
    '3. 「案件」シートにA8の案件を手で登録（アフィリリンクは必須）',
    SpreadsheetApp.getUi().ButtonSet.OK
  );
}

function menuResearchNiche() {
  var ui = SpreadsheetApp.getUi();
  var res = ui.prompt('ニッチ調査', '起点キーワードを入力してください（例: 社会人 英語 やり直し）', ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;

  var seed = res.getResponseText().trim();
  if (!seed) return;

  try {
    var n = researchNiche(seed, 2);
    ui.alert('完了', n + '件を「ニッチ」シートに追加しました。\n判定が「狙う」の行から見てください。', ui.ButtonSet.OK);
  } catch (e) {
    ui.alert('エラー', e.message, ui.ButtonSet.OK);
  }
}

function menuGenerateContent() {
  var ui = SpreadsheetApp.getUi();

  var p = ui.prompt('投稿案の生成', '案件IDを入力してください（「案件」シートのA列）', ui.ButtonSet.OK_CANCEL);
  if (p.getSelectedButton() !== ui.Button.OK) return;
  var programId = p.getResponseText().trim();
  if (!programId) return;

  var n = ui.prompt('投稿案の生成', 'ニッチIDを入力（不要なら空のままOK）', ui.ButtonSet.OK_CANCEL);
  if (n.getSelectedButton() !== ui.Button.OK) return;
  var nicheId = n.getResponseText().trim();

  try {
    var r = generateContent(programId, nicheId, 3, 'instagram');
    ui.alert('完了',
      r.created + '件を「投稿案」シートに追加しました。\n' +
      (r.ngCount ? '（うち' + r.ngCount + '件はコンプラ要修正）\n' : '') +
      '\n追跡リンク: ' + r.linkUrl +
      '\n\n内容を確認し、問題なければ「状態」を「承認済」にしてください。',
      ui.ButtonSet.OK);
  } catch (e) {
    ui.alert('エラー', e.message, ui.ButtonSet.OK);
  }
}

function menuReviseContent() {
  var ui = SpreadsheetApp.getUi();
  try {
    var r = reviseFlaggedContent();
    ui.alert('完了', (r.total || 0) + '件中 ' + r.revised + '件を修正しました。', ui.ButtonSet.OK);
  } catch (e) {
    ui.alert('エラー', e.message, ui.ButtonSet.OK);
  }
}

function menuRecheck() {
  var r = recheckAllContent();
  SpreadsheetApp.getUi().alert('完了',
    r.total + '件をチェックし、' + r.ng + '件に問題が見つかりました。', SpreadsheetApp.getUi().ButtonSet.OK);
}

function menuCreateLink() {
  var ui = SpreadsheetApp.getUi();
  var p = ui.prompt('追跡リンクの発行', '案件IDを入力してください', ui.ButtonSet.OK_CANCEL);
  if (p.getSelectedButton() !== ui.Button.OK) return;
  try {
    var slug = createLink(p.getResponseText().trim(), '', true);
    ui.alert('発行しました', trackingUrl_(slug, 'manual'), ui.ButtonSet.OK);
  } catch (e) {
    ui.alert('エラー', e.message, ui.ButtonSet.OK);
  }
}

function menuPublish() {
  var ui = SpreadsheetApp.getUi();
  try {
    var r = publishDuePosts();
    ui.alert('投稿処理が終わりました',
      '公開: ' + r.published + '件\n' +
      (r.errors.length ? '\nスキップ/エラー:\n' + r.errors.join('\n') : ''),
      ui.ButtonSet.OK);
  } catch (e) {
    ui.alert('エラー', e.message, ui.ButtonSet.OK);
  }
}

function menuDiagnose() {
  var checks = [
    ['ANTHROPIC_API_KEY', getProp_(PROP.ANTHROPIC_API_KEY) ? '設定済' : '未設定（ニッチ調査・投稿生成が動きません）'],
    ['WEBAPP_URL', getProp_(PROP.WEBAPP_URL) ? '設定済' : '未設定（クリック計測が動きません）'],
    ['IG_USER_ID', getProp_(PROP.IG_USER_ID) ? '設定済' : '未設定（自動投稿のみ不可・手動投稿なら問題なし）'],
    ['IG_ACCESS_TOKEN', getProp_(PROP.IG_ACCESS_TOKEN) ? '設定済' : '未設定（同上）'],
    ['REPORT_EMAIL', getProp_(PROP.REPORT_EMAIL) || '未設定（実行ユーザーのアドレスに送ります）']
  ];

  var counts = [
    '案件: ' + readRows_(SHEETS.PROGRAMS).length + '件',
    'ニッチ: ' + readRows_(SHEETS.NICHES).length + '件',
    '投稿案: ' + readRows_(SHEETS.CONTENT).length + '件',
    'クリック: ' + readRows_(SHEETS.CLICKS).length + '件'
  ];

  var triggers = ScriptApp.getProjectTriggers().map(function (t) {
    return '・' + t.getHandlerFunction();
  });

  SpreadsheetApp.getUi().alert('設定状況',
    checks.map(function (c) { return c[0] + ': ' + c[1]; }).join('\n') +
    '\n\n' + counts.join(' / ') +
    '\n\nトリガー:\n' + (triggers.length ? triggers.join('\n') : '未設定'),
    SpreadsheetApp.getUi().ButtonSet.OK);
}

/** 自動実行トリガーを設定（重複しないよう既存を削除してから貼り直す） */
function installTriggers() {
  var wanted = ['publishDuePosts', 'sendWeeklyReport'];
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (wanted.indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t);
  });

  // 毎日10時：承認済の投稿を公開
  ScriptApp.newTrigger('publishDuePosts').timeBased().atHour(10).everyDays(1).create();

  // 毎週月曜9時：週次レポート
  ScriptApp.newTrigger('sendWeeklyReport').timeBased()
    .onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(9).create();

  SpreadsheetApp.getUi().alert('トリガーを設定しました',
    '・毎日10時: 承認済の投稿をInstagramへ公開\n' +
    '・毎週月曜9時: 週次レポートをメール送信\n\n' +
    '※ 投稿の「承認」は手動のままです。誤爆した投稿は削除しても\n' +
    '  引用やスクリーンショットが残るため、意図的にそうしています。',
    SpreadsheetApp.getUi().ButtonSet.OK);
}

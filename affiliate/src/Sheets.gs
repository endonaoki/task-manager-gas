/**
 * シートのスキーマ定義と共通アクセスヘルパ。
 * 1行目をヘッダとし、列名でアクセスする（列順が変わっても壊れないように）。
 */

var SCHEMA = {};

SCHEMA[SHEETS.PROGRAMS] = [
  '案件ID', '案件名', 'ASP', 'カテゴリ', '成果条件', '単価', '承認率',
  '提携状況', 'アフィリリンク', '飽和度', 'メモ', '登録日'
];

SCHEMA[SHEETS.NICHES] = [
  'ニッチID', '起点キーワード', 'キーワード', '想定検索意図', '需要スコア',
  '競合スコア', '飽和判定', '相性案件ID', '総合スコア', '判定', '切り口', '更新日'
];

SCHEMA[SHEETS.CONTENT] = [
  '投稿ID', '予定日', 'チャネル', '案件ID', 'ニッチID', 'フック', '本文',
  'ハッシュタグ', '画像URL', 'リンクslug', 'コンプラ', '状態', '外部投稿ID', '生成日'
];

SCHEMA[SHEETS.LINKS] = [
  'slug', '案件ID', '遷移先URL', 'ラベル', '有効', 'LP表示', '作成日'
];

SCHEMA[SHEETS.CLICKS] = [
  '日時', 'slug', '流入元', '投稿ID'
];

SCHEMA[SHEETS.RESULTS] = [
  '日付', '案件ID', 'ASP', 'ASPクリック数', '発生件数', '確定件数', '報酬額', 'メモ'
];

SCHEMA[SHEETS.REPORT] = [
  '集計日', '案件ID', '案件名', '自前クリック', 'ASPクリック', '発生', '確定',
  '報酬額', 'CVR', 'EPC', '判定', 'コメント'
];

function ss_() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

/** 存在しなければヘッダ付きで作成して返す */
function ensureSheet_(name) {
  var sh = ss_().getSheetByName(name);
  if (!sh) {
    sh = ss_().insertSheet(name);
  }
  var header = SCHEMA[name];
  if (!header) return sh;

  var current = sh.getLastColumn() > 0
    ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0]
    : [];
  if (current.join('') !== header.join('')) {
    sh.getRange(1, 1, 1, header.length).setValues([header]);
    sh.getRange(1, 1, 1, header.length)
      .setFontWeight('bold')
      .setBackground('#f1f3f4');
    sh.setFrozenRows(1);
  }
  return sh;
}

/** シート全行をオブジェクト配列で返す（_row に実際の行番号を入れる） */
function readRows_(name) {
  var sh = ensureSheet_(name);
  var last = sh.getLastRow();
  if (last < 2) return [];
  var header = SCHEMA[name];
  var values = sh.getRange(2, 1, last - 1, header.length).getValues();
  return values.map(function (row, i) {
    var obj = { _row: i + 2 };
    header.forEach(function (h, c) { obj[h] = row[c]; });
    return obj;
  }).filter(function (o) {
    // 全列空の行は無視
    return SCHEMA[name].some(function (h) { return o[h] !== '' && o[h] !== null; });
  });
}

/** オブジェクトを1行追記 */
function appendRow_(name, obj) {
  var sh = ensureSheet_(name);
  var header = SCHEMA[name];
  var row = header.map(function (h) {
    return obj[h] === undefined || obj[h] === null ? '' : obj[h];
  });
  sh.appendRow(row);
  return sh.getLastRow();
}

/** 指定行の一部の列だけ更新 */
function updateRow_(name, rowNumber, patch) {
  var sh = ensureSheet_(name);
  var header = SCHEMA[name];
  Object.keys(patch).forEach(function (key) {
    var idx = header.indexOf(key);
    if (idx >= 0) sh.getRange(rowNumber, idx + 1).setValue(patch[key]);
  });
}

/** プレフィックス付きの短い一意ID */
function newId_(prefix) {
  var t = Date.now().toString(36);
  var r = Math.floor(Math.random() * 1296).toString(36);
  return prefix + '-' + t + r;
}

function today_() {
  return Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd');
}

function nowStr_() {
  return Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd HH:mm:ss');
}

/**
 * タスク管理アプリ - エントリーポイント
 */

/** Web App エントリーポイント */
function doGet(e) {
  var template = HtmlService.createTemplateFromFile('index');
  return template.evaluate()
    .setTitle('タスク管理')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** HTMLテンプレート内で他のHTMLファイルを読み込む */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * 初回セットアップ: スプレッドシートに必要なシートとヘッダーを作成
 * スクリプトエディタから手動で1回だけ実行してください
 */
function setupSpreadsheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  // タスクシート
  var taskSheet = getOrCreateSheet_(ss, 'タスク');
  if (taskSheet.getLastRow() === 0) {
    taskSheet.appendRow([
      'ID', 'タスク名', '担当者', 'カテゴリ', '期限',
      'ステータス', '説明', '定期フラグ', '作成日', 'カレンダーID', '親タスクID'
    ]);
    taskSheet.setFrozenRows(1);
  }

  // メンバーシート
  var memberSheet = getOrCreateSheet_(ss, 'メンバー');
  if (memberSheet.getLastRow() === 0) {
    memberSheet.appendRow(['名前', 'メール', '役割']);
    memberSheet.setFrozenRows(1);
  }

  // カテゴリシート
  var catSheet = getOrCreateSheet_(ss, 'カテゴリ');
  if (catSheet.getLastRow() === 0) {
    catSheet.appendRow(['カテゴリ名', '色']);
    catSheet.setFrozenRows(1);
    // デフォルトカテゴリ
    catSheet.appendRow(['一般', '#4285F4']);
    catSheet.appendRow(['会議', '#EA4335']);
    catSheet.appendRow(['報告書', '#34A853']);
    catSheet.appendRow(['研修', '#FBBC05']);
    catSheet.appendRow(['庶務', '#9C27B0']);
  }

  // 設定シート
  var settingsSheet = getOrCreateSheet_(ss, '設定');
  if (settingsSheet.getLastRow() === 0) {
    settingsSheet.appendRow(['設定名', '値']);
    settingsSheet.setFrozenRows(1);
    settingsSheet.appendRow(['年度開始月', '4']);
    settingsSheet.appendRow(['デフォルトステータス', '未着手']);
  }

  // デフォルトの「Sheet1」を削除
  var defaultSheet = ss.getSheetByName('Sheet1') || ss.getSheetByName('シート1');
  if (defaultSheet && ss.getSheets().length > 1) {
    ss.deleteSheet(defaultSheet);
  }

  SpreadsheetApp.flush();
  Logger.log('セットアップ完了');
}

/**
 * 既存シートに親タスクID列を追加するマイグレーション
 * setupSpreadsheet後に1回だけ実行してください
 */
function migrateAddParentTaskColumn() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('タスク');
  if (!sheet) { Logger.log('タスクシートが見つかりません'); return; }

  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  if (headers.indexOf('親タスクID') === -1) {
    var newCol = sheet.getLastColumn() + 1;
    sheet.getRange(1, newCol).setValue('親タスクID');
    Logger.log('親タスクID列を追加しました');
  } else {
    Logger.log('親タスクID列は既に存在します');
  }
}

function getOrCreateSheet_(ss, name) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  return sheet;
}

/**
 * スプレッドシート操作のヘルパー
 * 全サービスから共通で使用する
 */

/** アクティブなスプレッドシートを取得（キャッシュ） */
function getSpreadsheet_() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

/** 指定シートの全データをオブジェクト配列として返す */
function getSheetData(sheetName) {
  var sheet = getSpreadsheet_().getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() < 2) return [];

  var data = sheet.getDataRange().getValues();
  var headers = data[0];
  var rows = [];

  for (var i = 1; i < data.length; i++) {
    var row = {};
    for (var j = 0; j < headers.length; j++) {
      var value = data[i][j];
      // 日付型の場合はISO文字列に変換
      if (value instanceof Date) {
        value = Utilities.formatDate(value, 'Asia/Tokyo', 'yyyy-MM-dd');
      }
      row[headers[j]] = value;
    }
    row['_rowIndex'] = i + 1; // スプレッドシートの行番号（1始まり、ヘッダー除く）
    rows.push(row);
  }
  return rows;
}

/** ヘッダー行を取得 */
function getHeaders_(sheetName) {
  var sheet = getSpreadsheet_().getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() === 0) return [];
  return sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
}

/** 行を追加してIDを返す */
function appendRowData(sheetName, rowObject) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    var sheet = getSpreadsheet_().getSheetByName(sheetName);
    var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    var rowArray = headers.map(function(h) { return rowObject[h] || ''; });

    sheet.appendRow(rowArray);
    SpreadsheetApp.flush();
    return sheet.getLastRow();
  } finally {
    lock.releaseLock();
  }
}

/** 指定行のデータを更新 */
function updateRowData(sheetName, rowIndex, rowObject) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    var sheet = getSpreadsheet_().getSheetByName(sheetName);
    var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    var rowArray = headers.map(function(h) {
      return rowObject[h] !== undefined ? rowObject[h] : '';
    });

    sheet.getRange(rowIndex, 1, 1, headers.length).setValues([rowArray]);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

/** 指定行を削除 */
function deleteRowData(sheetName, rowIndex) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    var sheet = getSpreadsheet_().getSheetByName(sheetName);
    sheet.deleteRow(rowIndex);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

/** 次のIDを生成（シートの最大ID + 1） */
function generateNextId_(sheetName) {
  var data = getSheetData(sheetName);
  if (data.length === 0) return 1;
  var maxId = Math.max.apply(null, data.map(function(r) { return Number(r['ID']) || 0; }));
  return maxId + 1;
}

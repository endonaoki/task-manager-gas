/**
 * 設定の読み書き
 */

/** 全設定を取得 */
function getSettings() {
  var data = getSheetData('設定');
  var settings = {};
  data.forEach(function(row) {
    settings[row['設定名']] = row['値'];
  });
  return settings;
}

/** 設定を更新 */
function updateSetting(key, value) {
  var data = getSheetData('設定');
  for (var i = 0; i < data.length; i++) {
    if (data[i]['設定名'] === key) {
      updateRowData('設定', data[i]._rowIndex, { '設定名': key, '値': value });
      return { success: true };
    }
  }
  // 存在しない場合は追加
  appendRowData('設定', { '設定名': key, '値': value });
  return { success: true };
}

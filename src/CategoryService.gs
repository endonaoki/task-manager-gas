/**
 * カテゴリのCRUD操作
 */

/** 全カテゴリを取得 */
function getCategories() {
  return getSheetData('カテゴリ');
}

/** カテゴリを追加 */
function createCategory(catData) {
  var row = {
    'カテゴリ名': catData.name || '',
    '色': catData.color || '#4285F4'
  };
  appendRowData('カテゴリ', row);
  return { success: true };
}

/** カテゴリを更新 */
function updateCategory(rowIndex, catData) {
  var row = {
    'カテゴリ名': catData.name || '',
    '色': catData.color || '#4285F4'
  };
  updateRowData('カテゴリ', rowIndex, row);
  return { success: true };
}

/** カテゴリを削除 */
function deleteCategory(rowIndex) {
  deleteRowData('カテゴリ', rowIndex);
  return { success: true };
}

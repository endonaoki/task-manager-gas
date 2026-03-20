/**
 * メンバーのCRUD操作
 */

/** 全メンバーを取得 */
function getMembers() {
  return getSheetData('メンバー');
}

/** メンバーを追加 */
function createMember(memberData) {
  var row = {
    '名前': memberData.name || '',
    'メール': memberData.email || '',
    '役割': memberData.role || ''
  };
  appendRowData('メンバー', row);
  return { success: true };
}

/** メンバーを更新 */
function updateMember(rowIndex, memberData) {
  var row = {
    '名前': memberData.name || '',
    'メール': memberData.email || '',
    '役割': memberData.role || ''
  };
  updateRowData('メンバー', rowIndex, row);
  return { success: true };
}

/** メンバーを削除 */
function deleteMember(rowIndex) {
  deleteRowData('メンバー', rowIndex);
  return { success: true };
}

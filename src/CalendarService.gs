/**
 * Googleカレンダー連携
 */

/** タスクをカレンダーに同期（1件） */
function syncTaskToCalendar(taskId) {
  var task = getTaskById(taskId);
  if (!task) return { success: false, error: 'タスクが見つかりません' };
  if (!task['期限']) return { success: false, error: '期限が設定されていません' };

  var calendar = CalendarApp.getDefaultCalendar();
  var deadline = new Date(task['期限']);
  var title = '【' + task['カテゴリ'] + '】' + task['タスク名'];
  var description = '担当者: ' + task['担当者'] + '\n'
    + 'ステータス: ' + task['ステータス'] + '\n'
    + (task['説明'] ? '\n' + task['説明'] : '');

  var eventId = task['カレンダーID'];

  if (eventId) {
    // 既存イベントを更新
    try {
      var event = calendar.getEventById(eventId);
      if (event) {
        event.setTitle(title);
        event.setDescription(description);
        event.setAllDayDate(deadline);
        return { success: true, eventId: eventId };
      }
    } catch (e) {
      // イベントが見つからない場合は新規作成
    }
  }

  // 新規イベント作成
  var newEvent = calendar.createAllDayEvent(title, deadline, {
    description: description
  });

  // 担当者をゲストとして追加
  var members = getSheetData('メンバー');
  for (var i = 0; i < members.length; i++) {
    if (members[i]['名前'] === task['担当者'] && members[i]['メール']) {
      newEvent.addGuest(members[i]['メール']);
      break;
    }
  }

  var newEventId = newEvent.getId();

  // カレンダーIDをタスクに保存
  var tasks = getSheetData('タスク');
  for (var j = 0; j < tasks.length; j++) {
    if (String(tasks[j]['ID']) === String(taskId)) {
      var row = {
        'ID': tasks[j]['ID'],
        'タスク名': tasks[j]['タスク名'],
        '担当者': tasks[j]['担当者'],
        'カテゴリ': tasks[j]['カテゴリ'],
        '期限': tasks[j]['期限'],
        'ステータス': tasks[j]['ステータス'],
        '説明': tasks[j]['説明'],
        '定期フラグ': tasks[j]['定期フラグ'],
        '作成日': tasks[j]['作成日'],
        'カレンダーID': newEventId
      };
      updateRowData('タスク', tasks[j]._rowIndex, row);
      break;
    }
  }

  return { success: true, eventId: newEventId };
}

/** カレンダーからイベントを削除 */
function removeEventFromCalendar_(eventId) {
  if (!eventId) return;
  try {
    var calendar = CalendarApp.getDefaultCalendar();
    var event = calendar.getEventById(eventId);
    if (event) event.deleteEvent();
  } catch (e) {
    Logger.log('カレンダーイベント削除エラー: ' + e.message);
  }
}

/** 全タスクを一括同期 */
function syncAllTasksToCalendar() {
  var tasks = getSheetData('タスク');
  var results = { synced: 0, errors: 0 };

  tasks.forEach(function(task) {
    if (!task['期限']) return;
    if (task['ステータス'] === '完了') return;

    try {
      syncTaskToCalendar(task['ID']);
      results.synced++;
    } catch (e) {
      results.errors++;
      Logger.log('同期エラー (ID: ' + task['ID'] + '): ' + e.message);
    }
  });

  return results;
}

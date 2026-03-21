/**
 * Googleカレンダー連携
 */

/** タスクをカレンダーに同期（1件） */
function syncTaskToCalendar(taskId) {
  var task = getTaskById(taskId);
  if (!task) return { success: false, error: 'タスクが見つかりません' };

  var endDate = task['終了日'] || task['期限'];
  if (!endDate) return { success: false, error: '終了日が設定されていません' };

  var calendar = CalendarApp.getDefaultCalendar();
  var title = '【' + task['カテゴリ'] + '】' + task['タスク名'];
  var description = '担当者: ' + task['担当者'] + '\n'
    + 'ステータス: ' + task['ステータス'] + '\n'
    + (task['説明'] ? '\n' + task['説明'] : '');

  var eventId = task['カレンダーID'];
  var isAllDay = String(task['終日']) === 'TRUE' || (!task['開始時間'] && !task['終了時間']);
  var startDate = task['開始日'] || endDate;

  if (eventId) {
    try {
      var event = calendar.getEventById(eventId);
      if (event) {
        event.setTitle(title);
        event.setDescription(description);
        if (isAllDay) {
          if (startDate !== endDate) {
            var end = new Date(endDate);
            end.setDate(end.getDate() + 1); // 終日イベントは終了日の翌日を指定
            event.setAllDayDates(new Date(startDate), end);
          } else {
            event.setAllDayDate(new Date(endDate));
          }
        } else {
          var start = new Date(startDate + 'T' + (task['開始時間'] || '09:00'));
          var end = new Date(endDate + 'T' + (task['終了時間'] || '17:00'));
          event.setTime(start, end);
        }
        return { success: true, eventId: eventId };
      }
    } catch (e) {
      // イベントが見つからない場合は新規作成
    }
  }

  // 新規イベント作成
  var newEvent;
  if (isAllDay) {
    if (startDate !== endDate) {
      var endPlusOne = new Date(endDate);
      endPlusOne.setDate(endPlusOne.getDate() + 1);
      newEvent = calendar.createAllDayEvent(title, new Date(startDate), endPlusOne, {
        description: description
      });
    } else {
      newEvent = calendar.createAllDayEvent(title, new Date(endDate), {
        description: description
      });
    }
  } else {
    var startDt = new Date(startDate + 'T' + (task['開始時間'] || '09:00'));
    var endDt = new Date(endDate + 'T' + (task['終了時間'] || '17:00'));
    newEvent = calendar.createEvent(title, startDt, endDt, {
      description: description
    });
  }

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
      var row = {};
      var headers = ['ID', 'タスク名', '担当者', 'カテゴリ', '開始日', '開始時間', '終了日', '終了時間', '終日', 'ステータス', '説明', '定期フラグ', '作成日', 'カレンダーID', '親タスクID'];
      headers.forEach(function(h) { row[h] = tasks[j][h] || ''; });
      row['カレンダーID'] = newEventId;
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
    var endDate = task['終了日'] || task['期限'];
    if (!endDate) return;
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

/**
 * タスクのCRUD操作
 */

/** タスクの終了日を取得するヘルパー（終了日 or 期限 or 開始日） */
function getTaskEndDate_(t) {
  return t['終了日'] || t['期限'] || t['開始日'] || '';
}

/** タスクの開始日を取得するヘルパー */
function getTaskStartDate_(t) {
  return t['開始日'] || t['終了日'] || t['期限'] || '';
}

/** 全タスクを取得（フィルタ対応） */
function getTasks(filters) {
  var tasks = getSheetData('タスク');
  if (!filters) return tasks;

  return tasks.filter(function(t) {
    if (filters.assignee && t['担当者'] !== filters.assignee) return false;
    if (filters.category && t['カテゴリ'] !== filters.category) return false;
    if (filters.status && t['ステータス'] !== filters.status) return false;
    if (filters.fiscalYear) {
      var endDate = getTaskEndDate_(t);
      if (!endDate) return false;
      var fy = getFiscalYear(endDate);
      if (fy !== Number(filters.fiscalYear)) return false;
    }
    return true;
  });
}

/** IDでタスクを取得 */
function getTaskById(taskId) {
  var tasks = getSheetData('タスク');
  for (var i = 0; i < tasks.length; i++) {
    if (String(tasks[i]['ID']) === String(taskId)) {
      return tasks[i];
    }
  }
  return null;
}

/** タスクを作成 */
function createTask(taskData) {
  var id = generateNextId_('タスク');
  var row = {
    'ID': id,
    'タスク名': taskData.name || '',
    '担当者': taskData.assignee || '',
    'カテゴリ': taskData.category || '一般',
    '開始日': taskData.startDate || '',
    '開始時間': taskData.startTime || '',
    '終了日': taskData.endDate || '',
    '終了時間': taskData.endTime || '',
    '終日': taskData.allDay ? 'TRUE' : 'FALSE',
    'ステータス': taskData.status || '未着手',
    '説明': taskData.description || '',
    '定期フラグ': taskData.isRoutine ? 'TRUE' : 'FALSE',
    '作成日': toISODateString(new Date()),
    'カレンダーID': '',
    '親タスクID': taskData.parentId || ''
  };

  // 後方互換: 期限列がある場合は終了日と同じ値を入れる
  row['期限'] = taskData.endDate || '';

  appendRowData('タスク', row);
  return { success: true, id: id };
}

/** タスクを更新 */
function updateTask(taskId, taskData) {
  var tasks = getSheetData('タスク');
  var target = null;

  for (var i = 0; i < tasks.length; i++) {
    if (String(tasks[i]['ID']) === String(taskId)) {
      target = tasks[i];
      break;
    }
  }

  if (!target) return { success: false, error: 'タスクが見つかりません' };

  var row = {
    'ID': target['ID'],
    'タスク名': taskData.name !== undefined ? taskData.name : target['タスク名'],
    '担当者': taskData.assignee !== undefined ? taskData.assignee : target['担当者'],
    'カテゴリ': taskData.category !== undefined ? taskData.category : target['カテゴリ'],
    '開始日': taskData.startDate !== undefined ? taskData.startDate : (target['開始日'] || ''),
    '開始時間': taskData.startTime !== undefined ? taskData.startTime : (target['開始時間'] || ''),
    '終了日': taskData.endDate !== undefined ? taskData.endDate : (target['終了日'] || ''),
    '終了時間': taskData.endTime !== undefined ? taskData.endTime : (target['終了時間'] || ''),
    '終日': taskData.allDay !== undefined ? (taskData.allDay ? 'TRUE' : 'FALSE') : (target['終日'] || 'TRUE'),
    'ステータス': taskData.status !== undefined ? taskData.status : target['ステータス'],
    '説明': taskData.description !== undefined ? taskData.description : target['説明'],
    '定期フラグ': taskData.isRoutine !== undefined ? (taskData.isRoutine ? 'TRUE' : 'FALSE') : target['定期フラグ'],
    '作成日': target['作成日'],
    'カレンダーID': target['カレンダーID'],
    '親タスクID': taskData.parentId !== undefined ? taskData.parentId : (target['親タスクID'] || '')
  };

  // 後方互換
  row['期限'] = row['終了日'];

  updateRowData('タスク', target._rowIndex, row);
  return { success: true };
}

/** タスクを削除 */
function deleteTask(taskId) {
  var tasks = getSheetData('タスク');

  for (var i = 0; i < tasks.length; i++) {
    if (String(tasks[i]['ID']) === String(taskId)) {
      if (tasks[i]['カレンダーID']) {
        try { removeEventFromCalendar_(tasks[i]['カレンダーID']); } catch(e) {}
      }
      deleteRowData('タスク', tasks[i]._rowIndex);
      return { success: true };
    }
  }
  return { success: false, error: 'タスクが見つかりません' };
}

/** 親タスク候補を返す */
function getParentCandidates(excludeId) {
  var tasks = getSheetData('タスク');
  return tasks.filter(function(t) {
    if (String(t['ID']) === String(excludeId)) return false;
    if (t['親タスクID']) return false;
    return true;
  }).map(function(t) {
    return { id: t['ID'], name: t['タスク名'], assignee: t['担当者'] };
  });
}

/**
 * 年間業務予定表用データ（日別・階層対応）
 */
function getDailySchedule(fiscalYear, month) {
  var fy = fiscalYear ? Number(fiscalYear) : getCurrentFiscalYear();
  var m = month ? Number(month) : 4;
  var allTasks = getSheetData('タスク');
  var members = getSheetData('メンバー');
  var categories = getSheetData('カテゴリ');

  var year = m >= 4 ? fy : fy + 1;
  var daysInMonth = new Date(year, m, 0).getDate();

  // 当月にかかるタスクをフィルタ（開始日〜終了日の期間で判定）
  var monthStart = new Date(year, m - 1, 1);
  var monthEnd = new Date(year, m - 1, daysInMonth, 23, 59, 59);

  var monthTasks = allTasks.filter(function(t) {
    var endStr = getTaskEndDate_(t);
    var startStr = getTaskStartDate_(t);
    if (!endStr && !startStr) return false;

    var tEnd = new Date(endStr || startStr);
    var tStart = new Date(startStr || endStr);
    // タスク期間と月が重なるか
    return tStart <= monthEnd && tEnd >= monthStart;
  });

  // 前年度タスク名→期限マップ
  var prevFY = fy - 1;
  var prevRange = getFiscalYearRange(prevFY);
  var prevDateMap = {};
  allTasks.forEach(function(t) {
    var ed = getTaskEndDate_(t);
    if (!ed) return;
    var d = new Date(ed);
    if (d >= prevRange.start && d <= prevRange.end) {
      prevDateMap[t['タスク名']] = ed;
    }
  });

  // タスクIDマップ
  var taskIdMap = {};
  allTasks.forEach(function(t) { taskIdMap[String(t['ID'])] = t; });

  // 日別にグループ化（タスクが跨ぐ日すべてに表示）
  var dailyMap = {};
  for (var d = 1; d <= daysInMonth; d++) {
    dailyMap[d] = [];
  }

  monthTasks.forEach(function(t) {
    var endStr = getTaskEndDate_(t);
    var startStr = getTaskStartDate_(t);
    var tStart = new Date(startStr || endStr);
    var tEnd = new Date(endStr || startStr);
    var parentName = '';
    if (t['親タスクID'] && taskIdMap[String(t['親タスクID'])]) {
      parentName = taskIdMap[String(t['親タスクID'])]['タスク名'];
    }

    var taskObj = {
      id: t['ID'],
      name: t['タスク名'],
      assignee: t['担当者'],
      category: t['カテゴリ'],
      startDate: t['開始日'] || '',
      startTime: t['開始時間'] || '',
      endDate: t['終了日'] || t['期限'] || '',
      endTime: t['終了時間'] || '',
      allDay: String(t['終日']) === 'TRUE' || (!t['開始時間'] && !t['終了時間']),
      status: t['ステータス'],
      description: t['説明'] || '',
      parentId: t['親タスクID'] || '',
      parentName: parentName,
      isRoutine: String(t['定期フラグ']) === 'TRUE',
      prevYearDate: prevDateMap[t['タスク名']] || '',
      isMultiDay: tStart.getTime() !== tEnd.getTime()
    };

    // この月内でタスクが存在する日を算出
    var dayStart = Math.max(1, tStart.getMonth() + 1 === m && tStart.getFullYear() === year ? tStart.getDate() : 1);
    var dayEnd = Math.min(daysInMonth, tEnd.getMonth() + 1 === m && tEnd.getFullYear() === year ? tEnd.getDate() : daysInMonth);

    for (var dd = dayStart; dd <= dayEnd; dd++) {
      dailyMap[dd].push(taskObj);
    }
  });

  // 月別タスク件数サマリー
  var monthlySummary = {};
  var fyRange = getFiscalYearRange(fy);
  allTasks.forEach(function(t) {
    var ed = getTaskEndDate_(t);
    if (!ed) return;
    var d = new Date(ed);
    if (d >= fyRange.start && d <= fyRange.end) {
      var tm = d.getMonth() + 1;
      monthlySummary[tm] = (monthlySummary[tm] || 0) + 1;
    }
  });

  return {
    dailyMap: dailyMap,
    daysInMonth: daysInMonth,
    year: year,
    month: m,
    fiscalYear: fy,
    members: members,
    categories: categories,
    monthlySummary: monthlySummary
  };
}

/** 担当者別の日別タスク一覧 */
function getMemberDailySchedule(fiscalYear, month, memberName) {
  var data = getDailySchedule(fiscalYear, month);
  var filtered = {};

  for (var d = 1; d <= data.daysInMonth; d++) {
    filtered[d] = data.dailyMap[d].filter(function(t) {
      return t.assignee === memberName;
    });
  }

  data.dailyMap = filtered;
  return data;
}

/** ダッシュボード用: タスク集計（ソート対応） */
function getTaskSummary() {
  var tasks = getSheetData('タスク');
  var members = getSheetData('メンバー');
  var categories = getSheetData('カテゴリ');
  var currentFY = getCurrentFiscalYear();

  var fyTasks = tasks.filter(function(t) {
    var ed = getTaskEndDate_(t);
    if (!ed) return true;
    return getFiscalYear(ed) === currentFY;
  });

  // 各タスクにendDate情報を追加
  fyTasks = fyTasks.map(function(t) {
    t._endDate = getTaskEndDate_(t);
    t._startDate = getTaskStartDate_(t);
    return t;
  });

  return {
    tasks: fyTasks,
    members: members,
    categories: categories,
    currentFiscalYear: currentFY
  };
}

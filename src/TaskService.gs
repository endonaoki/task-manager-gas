/**
 * タスクのCRUD操作
 */

/** 全タスクを取得（フィルタ対応） */
function getTasks(filters) {
  var tasks = getSheetData('タスク');
  if (!filters) return tasks;

  return tasks.filter(function(t) {
    if (filters.assignee && t['担当者'] !== filters.assignee) return false;
    if (filters.category && t['カテゴリ'] !== filters.category) return false;
    if (filters.status && t['ステータス'] !== filters.status) return false;
    if (filters.fiscalYear) {
      var fy = getFiscalYear(t['期限']);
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
    '期限': taskData.deadline || '',
    'ステータス': taskData.status || '未着手',
    '説明': taskData.description || '',
    '定期フラグ': taskData.isRoutine ? 'TRUE' : 'FALSE',
    '作成日': toISODateString(new Date()),
    'カレンダーID': '',
    '親タスクID': taskData.parentId || ''
  };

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
    '期限': taskData.deadline !== undefined ? taskData.deadline : target['期限'],
    'ステータス': taskData.status !== undefined ? taskData.status : target['ステータス'],
    '説明': taskData.description !== undefined ? taskData.description : target['説明'],
    '定期フラグ': taskData.isRoutine !== undefined ? (taskData.isRoutine ? 'TRUE' : 'FALSE') : target['定期フラグ'],
    '作成日': target['作成日'],
    'カレンダーID': target['カレンダーID'],
    '親タスクID': taskData.parentId !== undefined ? taskData.parentId : target['親タスクID']
  };

  updateRowData('タスク', target._rowIndex, row);
  return { success: true };
}

/** タスクを削除 */
function deleteTask(taskId) {
  var tasks = getSheetData('タスク');

  for (var i = 0; i < tasks.length; i++) {
    if (String(tasks[i]['ID']) === String(taskId)) {
      // カレンダーイベントも削除
      if (tasks[i]['カレンダーID']) {
        try { removeEventFromCalendar_(tasks[i]['カレンダーID']); } catch(e) {}
      }
      deleteRowData('タスク', tasks[i]._rowIndex);
      return { success: true };
    }
  }
  return { success: false, error: 'タスクが見つかりません' };
}

/** タスクをツリー構造で取得 */
function getTaskTree(fiscalYear) {
  var tasks = getSheetData('タスク');
  var fy = fiscalYear ? Number(fiscalYear) : getCurrentFiscalYear();

  // 年度フィルタ
  var fyTasks = tasks.filter(function(t) {
    if (!t['期限']) return true;
    return getFiscalYear(t['期限']) === fy;
  });

  // 親タスク（親タスクIDが空）を取得
  var roots = fyTasks.filter(function(t) { return !t['親タスクID']; });
  // 子タスクをマップ
  var childMap = {};
  fyTasks.forEach(function(t) {
    if (t['親タスクID']) {
      var pid = String(t['親タスクID']);
      if (!childMap[pid]) childMap[pid] = [];
      childMap[pid].push(t);
    }
  });

  // ツリー構造を組み立て
  roots.forEach(function(root) {
    root.children = childMap[String(root['ID'])] || [];
  });

  return roots;
}

/** 親タスク候補を返す（自分自身と既に子を持つタスクの子は除外） */
function getParentCandidates(excludeId) {
  var tasks = getSheetData('タスク');
  return tasks.filter(function(t) {
    if (String(t['ID']) === String(excludeId)) return false;
    // 孫は作らない（親タスクIDがあるものは候補から除外）
    if (t['親タスクID']) return false;
    return true;
  }).map(function(t) {
    return { id: t['ID'], name: t['タスク名'], assignee: t['担当者'] };
  });
}

/** 年間業務予定表用データ */
function getAnnualSchedule(fiscalYear) {
  var fy = fiscalYear ? Number(fiscalYear) : getCurrentFiscalYear();
  var tasks = getSheetData('タスク');
  var members = getSheetData('メンバー');
  var categories = getSheetData('カテゴリ');

  var fyTasks = tasks.filter(function(t) {
    if (!t['期限']) return false;
    return getFiscalYear(t['期限']) === fy;
  });

  // メンバー×月の集計
  var schedule = {};
  members.forEach(function(m) {
    schedule[m['名前']] = {};
    for (var i = 0; i < 12; i++) {
      var mIdx = (3 + i) % 12; // 4月始まり
      var monthKey = (mIdx + 1);
      schedule[m['名前']][monthKey] = [];
    }
  });

  fyTasks.forEach(function(t) {
    var member = t['担当者'];
    if (!schedule[member]) {
      schedule[member] = {};
      for (var i = 1; i <= 12; i++) schedule[member][i] = [];
    }
    var d = new Date(t['期限']);
    var month = d.getMonth() + 1;
    schedule[member][month].push({
      id: t['ID'],
      name: t['タスク名'],
      category: t['カテゴリ'],
      deadline: t['期限'],
      status: t['ステータス'],
      parentId: t['親タスクID'],
      isRoutine: String(t['定期フラグ']) === 'TRUE'
    });
  });

  return {
    schedule: schedule,
    members: members,
    categories: categories,
    fiscalYear: fy
  };
}

/** ダッシュボード用: メンバー別タスク集計 */
function getTaskSummary() {
  var tasks = getSheetData('タスク');
  var members = getSheetData('メンバー');
  var categories = getSheetData('カテゴリ');
  var currentFY = getCurrentFiscalYear();

  // 現年度のタスクのみ
  var fyTasks = tasks.filter(function(t) {
    if (!t['期限']) return true;
    return getFiscalYear(t['期限']) === currentFY;
  });

  return {
    tasks: fyTasks,
    members: members,
    categories: categories,
    currentFiscalYear: currentFY
  };
}

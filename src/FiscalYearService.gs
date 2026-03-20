/**
 * 年度更新機能
 * 定期タスクを翌年度にコピーし、曜日を調整する
 */

/** 定期タスクを翌年度にコピー（プレビュー） */
function previewFiscalYearCopy(sourceFY, targetFY) {
  sourceFY = Number(sourceFY);
  targetFY = Number(targetFY);

  var tasks = getSheetData('タスク');
  var sourceRange = getFiscalYearRange(sourceFY);
  var preview = [];

  tasks.forEach(function(task) {
    if (String(task['定期フラグ']) !== 'TRUE') return;
    if (!task['期限']) return;

    var deadline = new Date(task['期限']);
    if (deadline < sourceRange.start || deadline > sourceRange.end) return;

    // 年度内での相対日数を計算
    var dayOffset = Math.round((deadline - sourceRange.start) / (1000 * 60 * 60 * 24));

    // ターゲット年度の同じ相対位置に配置
    var targetRange = getFiscalYearRange(targetFY);
    var newDeadline = new Date(targetRange.start);
    newDeadline.setDate(newDeadline.getDate() + dayOffset);

    // 曜日調整
    newDeadline = adjustToWeekday(newDeadline);

    preview.push({
      originalId: task['ID'],
      name: task['タスク名'],
      assignee: task['担当者'],
      category: task['カテゴリ'],
      originalDeadline: task['期限'],
      originalDayOfWeek: getDayOfWeekJP(deadline),
      newDeadline: toISODateString(newDeadline),
      newDayOfWeek: getDayOfWeekJP(newDeadline),
      description: task['説明']
    });
  });

  return preview;
}

/** 定期タスクを実際にコピー */
function executeFiscalYearCopy(sourceFY, targetFY) {
  var preview = previewFiscalYearCopy(sourceFY, targetFY);

  if (preview.length === 0) {
    return { success: false, error: '対象の定期タスクがありません' };
  }

  var created = 0;
  preview.forEach(function(item) {
    createTask({
      name: item.name,
      assignee: item.assignee,
      category: item.category,
      deadline: item.newDeadline,
      status: '未着手',
      description: item.description,
      isRoutine: true
    });
    created++;
  });

  return { success: true, created: created };
}

/** 利用可能な年度リストを返す */
function getAvailableFiscalYears() {
  var tasks = getSheetData('タスク');
  var years = {};

  tasks.forEach(function(task) {
    if (task['期限']) {
      var fy = getFiscalYear(task['期限']);
      years[fy] = true;
    }
  });

  var currentFY = getCurrentFiscalYear();
  years[currentFY] = true;
  years[currentFY + 1] = true;

  return Object.keys(years).map(Number).sort();
}

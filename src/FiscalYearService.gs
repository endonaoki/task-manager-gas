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
    var endDate = task['終了日'] || task['期限'];
    if (!endDate) return;

    var deadline = new Date(endDate);
    if (deadline < sourceRange.start || deadline > sourceRange.end) return;

    var dayOffset = Math.round((deadline - sourceRange.start) / (1000 * 60 * 60 * 24));
    var targetRange = getFiscalYearRange(targetFY);
    var newEndDate = new Date(targetRange.start);
    newEndDate.setDate(newEndDate.getDate() + dayOffset);
    newEndDate = adjustToWeekday(newEndDate);

    // 開始日も同じオフセットで計算
    var startDate = task['開始日'];
    var newStartDate = '';
    if (startDate) {
      var sOffset = Math.round((new Date(startDate) - sourceRange.start) / (1000 * 60 * 60 * 24));
      var ns = new Date(targetRange.start);
      ns.setDate(ns.getDate() + sOffset);
      ns = adjustToWeekday(ns);
      newStartDate = toISODateString(ns);
    }

    preview.push({
      originalId: task['ID'],
      name: task['タスク名'],
      assignee: task['担当者'],
      category: task['カテゴリ'],
      originalDeadline: endDate,
      originalDayOfWeek: getDayOfWeekJP(deadline),
      newDeadline: toISODateString(newEndDate),
      newDayOfWeek: getDayOfWeekJP(newEndDate),
      newStartDate: newStartDate,
      startTime: task['開始時間'] || '',
      endTime: task['終了時間'] || '',
      allDay: String(task['終日']) !== 'FALSE',
      description: task['説明'],
      parentId: task['親タスクID'] || ''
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
      startDate: item.newStartDate,
      startTime: item.startTime,
      endDate: item.newDeadline,
      endTime: item.endTime,
      allDay: item.allDay,
      status: '未着手',
      description: item.description,
      isRoutine: true,
      parentId: item.parentId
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
    var endDate = task['終了日'] || task['期限'];
    if (endDate) {
      var fy = getFiscalYear(endDate);
      years[fy] = true;
    }
  });

  var currentFY = getCurrentFiscalYear();
  years[currentFY] = true;
  years[currentFY + 1] = true;

  return Object.keys(years).map(Number).sort();
}

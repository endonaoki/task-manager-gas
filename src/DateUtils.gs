/**
 * 日付・年度関連のユーティリティ
 */

/** 指定日付の年度を返す（4月始まり） */
function getFiscalYear(date) {
  if (typeof date === 'string') date = new Date(date);
  var month = date.getMonth() + 1; // 1-12
  var year = date.getFullYear();
  return month >= 4 ? year : year - 1;
}

/** 年度の開始日と終了日を返す */
function getFiscalYearRange(fiscalYear) {
  return {
    start: new Date(fiscalYear, 3, 1),      // 4月1日
    end: new Date(fiscalYear + 1, 2, 31)     // 翌年3月31日
  };
}

/** 日付を yyyy-MM-dd 形式にフォーマット */
function toISODateString(date) {
  if (typeof date === 'string') return date;
  return Utilities.formatDate(date, 'Asia/Tokyo', 'yyyy-MM-dd');
}

/** 日付を yyyy年MM月dd日 形式にフォーマット */
function formatDateJP(date) {
  if (typeof date === 'string') date = new Date(date);
  return Utilities.formatDate(date, 'Asia/Tokyo', 'yyyy年MM月dd日');
}

/** 平日かどうか判定（月〜金） */
function isWeekday(date) {
  if (typeof date === 'string') date = new Date(date);
  var day = date.getDay();
  return day >= 1 && day <= 5;
}

/** 土日の場合、最寄りの平日に調整（土→金、日→月） */
function adjustToWeekday(date) {
  if (typeof date === 'string') date = new Date(date);
  var day = date.getDay();
  if (day === 6) { // 土曜 → 金曜
    date.setDate(date.getDate() - 1);
  } else if (day === 0) { // 日曜 → 月曜
    date.setDate(date.getDate() + 1);
  }
  return date;
}

/** 曜日名を返す */
function getDayOfWeekJP(date) {
  if (typeof date === 'string') date = new Date(date);
  var days = ['日', '月', '火', '水', '木', '金', '土'];
  return days[date.getDay()];
}

/** 現在の年度を返す */
function getCurrentFiscalYear() {
  return getFiscalYear(new Date());
}

/** 年度内の月リストを返す（4月〜3月） */
function getFiscalYearMonths(fiscalYear) {
  var months = [];
  for (var i = 0; i < 12; i++) {
    var monthIndex = (3 + i) % 12; // 4月=3, 5月=4, ..., 3月=2
    var year = monthIndex >= 3 ? fiscalYear : fiscalYear + 1;
    months.push({
      year: year,
      month: monthIndex + 1,
      label: (monthIndex + 1) + '月',
      daysInMonth: new Date(year, monthIndex + 1, 0).getDate()
    });
  }
  return months;
}

/**
 * 週次レポートと撤退判定。
 *
 * 副業アフィリで一番損をするのは「効いていない案件を惰性で続けること」なので、
 * 数字で機械的に切る仕組みを入れておく。
 *
 * 判定ルール（すべて直近28日）:
 *   クリック 0            → 【導線を直す】そもそも見られていない
 *   クリック>=100 かつ 発生0 → 【撤退】訴求か案件が合っていない
 *   EPC < 5円 かつ クリック>=50 → 【要改善】
 *   EPC >= 30円           → 【増やす】
 *   それ以外              → 【継続】
 */

var REPORT_WINDOW_DAYS = 28;

function windowStart_() {
  var d = new Date();
  d.setDate(d.getDate() - REPORT_WINDOW_DAYS);
  return d;
}

function buildWeeklyReport() {
  var since = windowStart_();
  var sinceStr = Utilities.formatDate(since, 'Asia/Tokyo', 'yyyy-MM-dd');

  var programs = readRows_(SHEETS.PROGRAMS);
  var ownClicks = clickCountsByProgram_(since);

  // 成果シート（A8等のレポートを手で貼る）を案件ごとに集計
  var results = {};
  readRows_(SHEETS.RESULTS).forEach(function (r) {
    var date = Utilities.formatDate(new Date(r['日付']), 'Asia/Tokyo', 'yyyy-MM-dd');
    if (date < sinceStr) return;
    var pid = String(r['案件ID']);
    if (!results[pid]) {
      results[pid] = { aspClicks: 0, occurred: 0, confirmed: 0, revenue: 0 };
    }
    results[pid].aspClicks += num_(r['ASPクリック数']);
    results[pid].occurred += num_(r['発生件数']);
    results[pid].confirmed += num_(r['確定件数']);
    results[pid].revenue += num_(r['報酬額']);
  });

  var reportSheet = ensureSheet_(SHEETS.REPORT);
  var rows = [];

  programs.forEach(function (p) {
    var pid = String(p['案件ID']);
    var own = ownClicks[pid] || 0;
    var res = results[pid] || { aspClicks: 0, occurred: 0, confirmed: 0, revenue: 0 };

    var clicksForRate = res.aspClicks || own;
    var cvr = clicksForRate > 0 ? res.occurred / clicksForRate : 0;
    var epc = clicksForRate > 0 ? res.revenue / clicksForRate : 0;

    var judged = judge_(own, clicksForRate, res, epc);

    rows.push([
      today_(), pid, p['案件名'], own, res.aspClicks, res.occurred, res.confirmed,
      res.revenue, round_(cvr * 100, 2) + '%', round_(epc, 1), judged.verdict, judged.comment
    ]);
  });

  if (rows.length > 0) {
    reportSheet.getRange(reportSheet.getLastRow() + 1, 1, rows.length, rows[0].length)
      .setValues(rows);
  }

  return rows;
}

function judge_(ownClicks, clicks, res, epc) {
  if (ownClicks === 0 && clicks === 0) {
    return {
      verdict: '導線を直す',
      comment: '直近' + REPORT_WINDOW_DAYS + '日でクリック0。投稿が届いていないか、リンクへの導線が機能していない。'
    };
  }
  if (clicks >= 100 && res.occurred === 0) {
    return {
      verdict: '撤退',
      comment: 'クリック' + clicks + '件に対して成果0件。訴求と案件が噛み合っていない。別案件に差し替える。'
    };
  }
  if (clicks >= 50 && epc < 5) {
    return {
      verdict: '要改善',
      comment: 'EPC ' + round_(epc, 1) + '円。訴求か遷移先LPのどちらかで落ちている。切り口を変えて再テスト。'
    };
  }
  if (epc >= 30) {
    return {
      verdict: '増やす',
      comment: 'EPC ' + round_(epc, 1) + '円。この案件に投稿本数を寄せる。'
    };
  }
  return { verdict: '継続', comment: '判断できるほどデータが溜まっていない。投稿を続けて再評価。' };
}

/** レポートをHTMLメールで送る */
function sendWeeklyReport() {
  var rows = buildWeeklyReport();
  var to = getProp_(PROP.REPORT_EMAIL) || Session.getActiveUser().getEmail();
  if (!to) {
    Logger.log('送信先メールアドレスが不明のため送信をスキップしました。');
    return;
  }

  var body = [
    '<div style="font-family:-apple-system,\'Hiragino Sans\',sans-serif;line-height:1.7">',
    '<h2 style="margin:0 0 .2rem">アフィリ週次レポート</h2>',
    '<p style="margin:0 0 1rem;color:#666;font-size:.9rem">集計期間: 直近' + REPORT_WINDOW_DAYS + '日 / ' + today_() + '</p>'
  ];

  if (rows.length === 0) {
    body.push('<p>案件が未登録です。まず「案件」シートに登録してください。</p>');
  } else {
    body.push('<div style="overflow-x:auto"><table style="border-collapse:collapse;font-size:.88rem">');
    body.push('<tr style="background:#f1f3f4">' +
      ['案件', '自前クリック', 'ASPクリック', '発生', '確定', '報酬', 'CVR', 'EPC', '判定']
        .map(function (h) { return '<th style="border:1px solid #ddd;padding:.4rem .6rem;text-align:left">' + h + '</th>'; })
        .join('') + '</tr>');

    rows.sort(function (a, b) { return b[9] - a[9]; }).forEach(function (r) {
      var color = { '撤退': '#c5221f', '要改善': '#e37400', '増やす': '#188038' }[r[10]] || '#444';
      body.push('<tr>' +
        td_(r[2]) + td_(r[3]) + td_(r[4]) + td_(r[5]) + td_(r[6]) +
        td_(r[7] + '円') + td_(r[8]) + td_(r[9] + '円') +
        '<td style="border:1px solid #ddd;padding:.4rem .6rem;color:' + color + ';font-weight:600">' + r[10] + '</td>' +
        '</tr>');
    });
    body.push('</table></div>');

    var actions = rows.filter(function (r) { return r[10] !== '継続'; });
    if (actions.length) {
      body.push('<h3 style="margin-top:1.5rem">今週やること</h3><ul>');
      actions.forEach(function (r) {
        body.push('<li><b>' + r[2] + '（' + r[10] + '）</b>：' + r[11] + '</li>');
      });
      body.push('</ul>');
    }
  }

  body.push('<p style="margin-top:1.5rem;font-size:.8rem;color:#888">' +
    '※ 自前クリックはボット除外ができないため上振れします。相対比較にのみ使ってください。</p>');
  body.push('</div>');

  MailApp.sendEmail({
    to: to,
    subject: '[アフィリ] 週次レポート ' + today_(),
    htmlBody: body.join('')
  });
}

function td_(v) {
  return '<td style="border:1px solid #ddd;padding:.4rem .6rem">' + v + '</td>';
}

function num_(v) {
  var n = Number(String(v).replace(/[,円%]/g, ''));
  return isNaN(n) ? 0 : n;
}

function round_(v, digits) {
  var f = Math.pow(10, digits);
  return Math.round(v * f) / f;
}

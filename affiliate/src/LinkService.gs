/**
 * 自前の短縮リンク＋クリック計測。
 *
 * なぜ必要か:
 *   A8のレポートは「どの案件が何件成果になったか」しか分からない。
 *   「どの投稿からのクリックか」が分からないと、改善のしようがない。
 *   自前でワンクッション挟めば、投稿単位のクリック数が取れる。
 *
 * 制約（正直に）:
 *   GASのdoGetではUser-AgentやIPは取得できない。取れるのはクエリパラメータのみ。
 *   よってボット判定はできず、クリック数は上振れしやすい。
 *   相対比較（投稿Aと投稿Bのどちらが効いたか）には使えるが、絶対値は信用しないこと。
 */

/**
 * 案件用の追跡リンクを1本作る。
 * @param {string} programId 案件ID
 * @param {string} label ラベル（LPでの表示名）
 * @param {boolean=} showOnLp プロフィールLPに載せるか
 * @return {string} slug
 */
function createLink(programId, label, showOnLp) {
  var programs = readRows_(SHEETS.PROGRAMS);
  var prog = programs.filter(function (p) { return p['案件ID'] === programId; })[0];
  if (!prog) throw new Error('案件IDが見つかりません: ' + programId);
  if (!prog['アフィリリンク']) throw new Error('案件「' + prog['案件名'] + '」にアフィリリンクが未設定です。');

  var slug = newId_('l').replace('l-', '');
  appendRow_(SHEETS.LINKS, {
    'slug': slug,
    '案件ID': programId,
    '遷移先URL': prog['アフィリリンク'],
    'ラベル': label || prog['案件名'],
    '有効': true,
    'LP表示': showOnLp === undefined ? true : !!showOnLp,
    '作成日': today_()
  });
  return slug;
}

/** slug から追跡URLを組み立てる */
function trackingUrl_(slug, source, postId) {
  var base = getProp_(PROP.WEBAPP_URL);
  if (!base) return '(WEBAPP_URLが未設定)';
  var url = base + '?r=' + encodeURIComponent(slug);
  if (source) url += '&s=' + encodeURIComponent(source);
  if (postId) url += '&p=' + encodeURIComponent(postId);
  return url;
}

function findLink_(slug) {
  var links = readRows_(SHEETS.LINKS);
  return links.filter(function (l) { return String(l['slug']) === String(slug); })[0] || null;
}

/** クリックを記録（失敗してもリダイレクト自体は止めない） */
function logClick_(slug, source, postId) {
  try {
    appendRow_(SHEETS.CLICKS, {
      '日時': nowStr_(),
      'slug': slug,
      '流入元': source || '',
      '投稿ID': postId || ''
    });
  } catch (e) {
    Logger.log('クリック記録失敗: ' + e.message);
  }
}

/** slug 単位のクリック数を集計 */
function clickCountsBySlug_(sinceDate) {
  var counts = {};
  readRows_(SHEETS.CLICKS).forEach(function (c) {
    if (sinceDate) {
      var d = new Date(c['日時']);
      if (!(d >= sinceDate)) return;
    }
    var k = String(c['slug']);
    counts[k] = (counts[k] || 0) + 1;
  });
  return counts;
}

/** 案件単位のクリック数を集計 */
function clickCountsByProgram_(sinceDate) {
  var bySlug = clickCountsBySlug_(sinceDate);
  var links = readRows_(SHEETS.LINKS);
  var out = {};
  links.forEach(function (l) {
    var pid = String(l['案件ID']);
    out[pid] = (out[pid] || 0) + (bySlug[String(l['slug'])] || 0);
  });
  return out;
}

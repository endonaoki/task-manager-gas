/**
 * 法令チェック。
 *
 * 1. ステマ規制（景表法・2023/10施行）: アフィリエイト投稿にはPR表記が必須。
 *    2026年時点では「表記があるか」ではなく「一般消費者が広告と明確に判別できるか」で
 *    運用されているため、末尾に小さく付けるのではなく冒頭に置く前提でチェックする。
 * 2. 景表法（優良誤認・有利誤認）: 断定・最上級・No.1表現。
 * 3. 薬機法: 化粧品・健康食品・サプリで効能効果を断定する表現。
 *
 * ここでのチェックは機械的なもので、法務判断の代替にはならない。
 * 最終的な責任は投稿者にある。
 */

/** PR表記として認める表現（いずれか1つが冒頭付近にあればOK） */
var PR_MARKERS = ['#PR', '＃PR', '#pr', 'PR：', 'PR:', '［PR］', '【PR】', '広告', 'プロモーションを含みます', 'アフィリエイト広告'];

/** PR表記が本文の先頭から何文字以内にあるべきか */
var PR_HEAD_CHARS = 60;

var NG_PATTERNS = [
  // 景表法：断定・最上級
  { re: /必ず(痩せ|稼げ|治|儲か|成功)/, law: '景表法', msg: '効果を断定する表現（「必ず〜」）' },
  { re: /絶対に?(痩せ|稼げ|治|儲か|安全)/, law: '景表法', msg: '効果を断定する表現（「絶対〜」）' },
  { re: /100[%％](成功|安全|稼げ|痩せ)/, law: '景表法', msg: '断定表現（「100%〜」）' },
  { re: /日本一|世界一|業界No\.?1|業界ナンバーワン|最安値/, law: '景表法', msg: '最上級表現は客観的根拠の併記が必要' },
  { re: /誰でも(簡単に)?(稼げ|儲か|痩せ)/, law: '景表法', msg: '再現性を保証する表現' },
  { re: /月[0-9０-９]+万(円)?(は|が)?(確実|保証|稼げます)/, law: '景表法', msg: '収入を保証する表現' },
  { re: /元本保証|損しない|リスクなし|ノーリスク/, law: '金商法/景表法', msg: '投資系の断定表現' },

  // 薬機法：効能効果の標榜
  { re: /(治る|完治|治療|治癒)/, law: '薬機法', msg: '医薬品的な効能効果の標榜' },
  { re: /(シミ|シワ|ニキビ)が?(消え|治)/, law: '薬機法', msg: '化粧品の範囲を超える効能表現' },
  { re: /(飲むだけで|塗るだけで).{0,10}(痩せ|治|改善)/, law: '薬機法', msg: '医薬品的な効能効果の標榜' },
  { re: /(デトックス|毒素を?排出|体内をリセット)/, law: '薬機法', msg: '身体の変化を標榜する表現' },
  { re: /(免疫力|基礎代謝)が?(上が|向上|アップ)/, law: '薬機法', msg: '身体機能への作用を標榜する表現' },
  { re: /(病気|癌|がん|糖尿病|高血圧|うつ).{0,6}(予防|改善|効く)/, law: '薬機法', msg: '疾病への効果の標榜' },

  // その他
  { re: /(ステマ|サクラ|自作自演)/, law: '景表法', msg: '不適切な語の使用' }
];

/**
 * 本文をチェックする。
 * @param {string} body
 * @param {string=} hashtags
 * @return {{ok: boolean, level: string, issues: string[], summary: string}}
 */
function checkCompliance(body, hashtags) {
  var text = String(body || '');
  var tags = String(hashtags || '');
  var full = text + '\n' + tags;
  var issues = [];

  // 1. PR表記
  var head = text.slice(0, PR_HEAD_CHARS) + ' ' + tags.slice(0, PR_HEAD_CHARS);
  var hasPrAnywhere = PR_MARKERS.some(function (m) { return full.indexOf(m) >= 0; });
  var hasPrInHead = PR_MARKERS.some(function (m) { return head.indexOf(m) >= 0; });

  if (!hasPrAnywhere) {
    issues.push('[致命] PR表記がありません。ステマ規制違反になります（景表法）。');
  } else if (!hasPrInHead) {
    issues.push('[要修正] PR表記が本文の後ろ過ぎます。冒頭' + PR_HEAD_CHARS + '文字以内に置いてください。');
  }

  // 2. NG表現
  NG_PATTERNS.forEach(function (p) {
    var m = full.match(p.re);
    if (m) {
      issues.push('[要修正] ' + p.law + ': ' + p.msg + '（該当: 「' + m[0] + '」）');
    }
  });

  // 3. 体験していないのに体験談を装っていないか（機械では判定できないので注意喚起のみ）
  if (/使ってみた|試してみた|愛用/.test(full)) {
    issues.push('[確認] 体験談の表現があります。実際に使っていない場合は削除してください（ステマ規制）。');
  }

  var fatal = issues.some(function (i) { return i.indexOf('[致命]') === 0; });
  var needFix = issues.some(function (i) { return i.indexOf('[要修正]') === 0; });

  var level = fatal ? 'NG' : (needFix ? '要修正' : (issues.length ? '確認' : 'OK'));

  return {
    ok: !fatal && !needFix,
    level: level,
    issues: issues,
    summary: level + (issues.length ? '：' + issues.join(' / ') : '')
  };
}

/** 投稿案シート全体を再チェックして「コンプラ」列を更新 */
function recheckAllContent() {
  var rows = readRows_(SHEETS.CONTENT);
  var ng = 0;
  rows.forEach(function (r) {
    var res = checkCompliance(r['本文'], r['ハッシュタグ']);
    updateRow_(SHEETS.CONTENT, r._row, { 'コンプラ': res.summary });
    if (!res.ok) ng++;
  });
  return { total: rows.length, ng: ng };
}

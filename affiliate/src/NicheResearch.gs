/**
 * ニッチ調査：レッドオーシャンを避けるためのキーワード選定。
 *
 * 手順:
 *   1. Googleサジェストで起点キーワードを機械的に展開（実需要のシグナル）
 *   2. 飽和キーワード辞書で機械的に減点
 *   3. Claudeに検索意図・競合の厚み・切り口を評価させて総合スコア化
 *
 * 注意: 需要スコア/競合スコアはあくまで推定値。検索ボリュームの実測値ではない。
 *       広告出稿やSearch Consoleの実データが手に入るなら、そちらで上書きすること。
 */

var SUGGEST_ENDPOINT = 'https://suggestqueries.google.com/complete/search';

/**
 * Googleサジェストを取得。
 * 公式に文書化されたAPIではないため、失敗しても処理を止めない。
 */
function fetchSuggestions_(keyword) {
  var url = SUGGEST_ENDPOINT + '?client=firefox&hl=ja&q=' + encodeURIComponent(keyword);
  try {
    var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) return [];
    var json = JSON.parse(res.getContentText());
    return (json[1] || []).filter(function (s) { return s && s !== keyword; });
  } catch (e) {
    Logger.log('サジェスト取得失敗 (' + keyword + '): ' + e.message);
    return [];
  }
}

/** 起点キーワードを2階層まで展開して重複を除く */
function expandKeywords_(seed, depth) {
  var seen = {};
  var out = [];
  var level1 = fetchSuggestions_(seed);

  level1.forEach(function (k) {
    if (!seen[k]) { seen[k] = true; out.push(k); }
  });

  if (depth >= 2) {
    // API負荷とGASの実行時間を考えて上位5件だけ深掘り
    level1.slice(0, 5).forEach(function (k) {
      Utilities.sleep(300);
      fetchSuggestions_(k).forEach(function (k2) {
        if (!seen[k2]) { seen[k2] = true; out.push(k2); }
      });
    });
  }
  return out;
}

/** 飽和キーワード辞書に当たるかどうか（0=無風, 100=完全レッドオーシャン） */
function saturationScore_(keyword) {
  var lower = String(keyword).toLowerCase();
  var hits = SATURATED_KEYWORDS.filter(function (w) {
    return lower.indexOf(w.toLowerCase()) >= 0;
  });
  return Math.min(100, hits.length * 50);
}

var NICHE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['results'],
  properties: {
    results: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['keyword', 'intent', 'demand', 'competition', 'angle', 'verdict', 'reason'],
        properties: {
          keyword: { type: 'string' },
          intent: { type: 'string', description: '想定される検索意図を一文で' },
          demand: { type: 'integer', description: '需要の大きさ推定 0-100' },
          competition: { type: 'integer', description: '競合の厚み推定 0-100。大手メディア・アフィリ記事が既に埋めているほど高い' },
          angle: { type: 'string', description: '個人がまだ取れる具体的な切り口。一般論ではなく固有の角度で' },
          verdict: { type: 'string', enum: ['狙う', '様子見', '避ける'] },
          reason: { type: 'string' }
        }
      }
    }
  }
};

var NICHE_SYSTEM = [
  'あなたは日本語圏のアフィリエイト市場に詳しいリサーチャーです。',
  '与えられたキーワード群について、個人が今から参入して成果が出せるかを冷静に評価します。',
  '',
  '評価の原則:',
  '- 「みんながやっている」キーワードは競合スコアを高くつけ、verdictは「避ける」にする。',
  '- 検索ボリュームが大きいだけのキーワードを高評価しない。個人が上位を取れる余地があるかで判断する。',
  '- 悩みが具体的で、対象読者が絞られ、かつ課金意欲があるキーワードを高く評価する。',
  '- angle は「〇〇の比較記事を書く」のような一般論を書かない。誰のどの状況を狙うかまで具体的に書く。',
  '- 楽観的な見積もりをしない。ほとんどのキーワードは「避ける」か「様子見」になるのが正常。',
  '',
  '出力は指定されたJSONスキーマに厳密に従うこと。'
].join('\n');

/**
 * ニッチ調査を実行してシートに書き込む。
 * @param {string} seed 起点キーワード
 * @param {number=} depth サジェスト展開の深さ(1 or 2)
 * @return {number} 書き込んだ件数
 */
function researchNiche(seed, depth) {
  if (!seed) throw new Error('起点キーワードを指定してください。');
  depth = depth || 2;

  var keywords = expandKeywords_(seed, depth);
  if (keywords.length === 0) {
    // サジェストが取れなくてもClaude単体で候補を出す
    keywords = [seed];
  }
  // 一度に評価する件数を抑える（レスポンス時間とトークン対策）
  var target = keywords.slice(0, 30);

  var programs = readRows_(SHEETS.PROGRAMS).filter(function (p) {
    return p['提携状況'] !== '却下';
  });
  var programSummary = programs.map(function (p) {
    return '- ' + p['案件ID'] + ' / ' + p['案件名'] + ' / ' + p['カテゴリ'] +
      ' / 単価' + p['単価'] + '円 / 成果条件: ' + p['成果条件'];
  }).join('\n') || '(未登録)';

  var userText = [
    '起点キーワード: ' + seed,
    '',
    '評価対象キーワード:',
    target.map(function (k, i) { return (i + 1) + '. ' + k; }).join('\n'),
    '',
    '手元にあるアフィリエイト案件:',
    programSummary,
    '',
    '各キーワードを評価してください。'
  ].join('\n');

  var result = claudeJson_(NICHE_SYSTEM, userText, NICHE_SCHEMA, 12000);
  var rows = result.results || [];

  rows.forEach(function (r) {
    var sat = saturationScore_(r.keyword);
    var demand = clamp_(r.demand, 0, 100);
    var competition = Math.max(clamp_(r.competition, 0, 100), sat);

    // 総合スコア: 需要が高く、競合が薄いほど高い。飽和辞書ヒットは直接減点。
    var score = Math.round(demand * (100 - competition) / 100);

    var verdict = r.verdict;
    if (sat >= 50) verdict = '避ける';   // 辞書ヒットは機械的に上書き

    appendRow_(SHEETS.NICHES, {
      'ニッチID': newId_('N'),
      '起点キーワード': seed,
      'キーワード': r.keyword,
      '想定検索意図': r.intent,
      '需要スコア': demand,
      '競合スコア': competition,
      '飽和判定': sat >= 50 ? 'レッドオーシャン' : (sat > 0 ? '注意' : ''),
      '相性案件ID': '',
      '総合スコア': score,
      '判定': verdict,
      '切り口': r.angle + (r.reason ? ' ／ 根拠: ' + r.reason : ''),
      '更新日': today_()
    });
  });

  return rows.length;
}

function clamp_(v, min, max) {
  var n = Number(v);
  if (isNaN(n)) return min;
  return Math.max(min, Math.min(max, n));
}

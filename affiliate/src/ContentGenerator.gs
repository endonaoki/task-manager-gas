/**
 * 投稿案の生成。
 *
 * ポイント:
 *   - PR表記を「後から付ける」のではなく、生成時点で冒頭に強制する
 *   - Instagramのフィード本文にリンクは置けないので、導線は必ずプロフィールLPに向ける
 *   - 生成直後に必ずコンプラチェックを通し、結果をシートに残す
 */

var CONTENT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['posts'],
  properties: {
    posts: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['hook', 'body', 'hashtags', 'image_idea'],
        properties: {
          hook: { type: 'string', description: '1行目に置く、続きを読ませるためのフック' },
          body: { type: 'string', description: '投稿本文。冒頭に必ずPR表記を含める' },
          hashtags: { type: 'string', description: '半角スペース区切りのハッシュタグ。#PR を必ず含める' },
          image_idea: { type: 'string', description: '添える画像/カルーセルの内容案' }
        }
      }
    }
  }
};

function contentSystem_(channel) {
  return [
    'あなたは日本語SNSの運用者です。アフィリエイト案件を紹介する投稿文を書きます。',
    '',
    '絶対に守るルール:',
    '1. 本文の冒頭（1〜2行目）に必ず「PR」表記を入れる。末尾に小さく付けるのは不可。',
    '   2026年時点のステマ規制の運用では、一般消費者が広告と明確に判別できることが求められる。',
    '2. 効果を断定しない。「必ず」「絶対」「誰でも」「治る」「痩せる」等は使わない。',
    '3. 使っていない商品の体験談を書かない。事実として確認できないことを書かない。',
    '4. 最上級表現（日本一・No.1・最安値）は使わない。',
    '5. 医薬品的な効能効果（治る・改善する・免疫力が上がる等）を書かない。',
    '',
    channel === 'instagram'
      ? '6. Instagramのフィード本文にはクリックできるリンクを置けない。' +
        '本文中でURLを書かず、「プロフィールのリンクから」と誘導する。'
      : '6. リンクは本文中に1本だけ置く。指定されたURLをそのまま使い、改変しない。',
    '',
    '文体:',
    '- 誇張しない。読み手が判断できる材料を書く。',
    '- 煽らない。「知らないと損」「今すぐ」のような表現は使わない。',
    '- 具体的に書く。誰のどんな状況に向けた話かを明示する。',
    '',
    '出力は指定されたJSONスキーマに厳密に従うこと。'
  ].join('\n');
}

/**
 * 投稿案を生成してシートに追加する。
 * @param {string} programId 案件ID
 * @param {string=} nicheId ニッチID（省略可）
 * @param {number=} count 生成数（既定3）
 * @param {string=} channel 'instagram' | 'x' | 'blog'
 * @return {{created: number, ngCount: number}}
 */
function generateContent(programId, nicheId, count, channel) {
  count = count || 3;
  channel = channel || 'instagram';

  var prog = readRows_(SHEETS.PROGRAMS).filter(function (p) {
    return p['案件ID'] === programId;
  })[0];
  if (!prog) throw new Error('案件IDが見つかりません: ' + programId);

  var niche = null;
  if (nicheId) {
    niche = readRows_(SHEETS.NICHES).filter(function (n) {
      return n['ニッチID'] === nicheId;
    })[0];
  }

  // 投稿用の追跡リンクを1本用意する（LPには出さず、投稿計測専用）
  var slug = createLink(programId, prog['案件名'] + ' (' + channel + ')', channel !== 'instagram');
  var linkUrl = trackingUrl_(slug, channel);

  var userText = [
    '案件: ' + prog['案件名'],
    'カテゴリ: ' + prog['カテゴリ'],
    '成果条件: ' + prog['成果条件'],
    '想定報酬: ' + prog['単価'] + '円',
    niche ? '狙うキーワード: ' + niche['キーワード'] : '',
    niche ? '検索意図: ' + niche['想定検索意図'] : '',
    niche ? '狙う切り口: ' + niche['切り口'] : '',
    '',
    'チャネル: ' + channel,
    channel === 'instagram'
      ? '導線: プロフィールのリンクへ誘導する（本文にURLは書かない）'
      : '導線URL（このURLをそのまま使う）: ' + linkUrl,
    '',
    '上記の条件で、切り口の異なる投稿案を' + count + '本作ってください。'
  ].filter(String).join('\n');

  var result = claudeJson_(contentSystem_(channel), userText, CONTENT_SCHEMA, 10000);
  var posts = result.posts || [];

  var ngCount = 0;
  posts.forEach(function (p, i) {
    var check = checkCompliance(p.body, p.hashtags);
    if (!check.ok) ngCount++;

    var scheduled = new Date();
    scheduled.setDate(scheduled.getDate() + i + 1);

    appendRow_(SHEETS.CONTENT, {
      '投稿ID': newId_('P'),
      '予定日': Utilities.formatDate(scheduled, 'Asia/Tokyo', 'yyyy-MM-dd'),
      'チャネル': channel,
      '案件ID': programId,
      'ニッチID': nicheId || '',
      'フック': p.hook,
      '本文': p.body,
      'ハッシュタグ': p.hashtags,
      '画像URL': '',
      'リンクslug': slug,
      'コンプラ': check.summary,
      '状態': check.ok ? '下書き' : '要修正',
      '外部投稿ID': '',
      '生成日': today_()
    });
  });

  return { created: posts.length, ngCount: ngCount, slug: slug, linkUrl: linkUrl };
}

/** 「要修正」の投稿案をClaudeに直させる */
function reviseFlaggedContent() {
  var rows = readRows_(SHEETS.CONTENT).filter(function (r) {
    return r['状態'] === '要修正';
  });
  if (rows.length === 0) return { revised: 0 };

  var schema = {
    type: 'object',
    additionalProperties: false,
    required: ['body', 'hashtags'],
    properties: {
      body: { type: 'string' },
      hashtags: { type: 'string' }
    }
  };

  var revised = 0;
  rows.forEach(function (r) {
    try {
      var userText = [
        '以下の投稿文に法令上の問題が指摘されました。指摘を解消した版を出してください。',
        '意味は極力変えず、問題のある表現だけを差し替えます。',
        '',
        '【指摘】',
        String(r['コンプラ']),
        '',
        '【本文】',
        String(r['本文']),
        '',
        '【ハッシュタグ】',
        String(r['ハッシュタグ'])
      ].join('\n');

      var fixed = claudeJson_(contentSystem_(String(r['チャネル'])), userText, schema, 4000);
      var check = checkCompliance(fixed.body, fixed.hashtags);

      updateRow_(SHEETS.CONTENT, r._row, {
        '本文': fixed.body,
        'ハッシュタグ': fixed.hashtags,
        'コンプラ': check.summary,
        '状態': check.ok ? '下書き' : '要修正'
      });
      if (check.ok) revised++;
    } catch (e) {
      Logger.log('修正失敗 ' + r['投稿ID'] + ': ' + e.message);
    }
  });

  return { revised: revised, total: rows.length };
}

/**
 * Anthropic Messages API クライアント（UrlFetchApp直叩き）。
 *
 * GASには公式SDKが無いのでraw HTTPを使う。
 * UrlFetchApp は応答が遅いと切断されるため、effort は既定で "low"、
 * max_tokens も控えめにしている（Script Properties の CLAUDE_EFFORT で変更可）。
 */

var ANTHROPIC_ENDPOINT = 'https://api.anthropic.com/v1/messages';
var ANTHROPIC_VERSION = '2023-06-01';

/**
 * JSONスキーマに沿った構造化出力を得る。
 * @param {string} system システムプロンプト
 * @param {string} userText ユーザー入力
 * @param {Object} schema JSON Schema（object型・additionalProperties:false 必須）
 * @param {number=} maxTokens
 * @return {Object} パース済みオブジェクト
 */
function claudeJson_(system, userText, schema, maxTokens) {
  var payload = {
    model: CLAUDE_MODEL,
    max_tokens: maxTokens || 8000,
    system: system,
    messages: [{ role: 'user', content: userText }],
    output_config: {
      effort: claudeEffort_(),
      format: { type: 'json_schema', schema: schema }
    }
  };
  var text = callAnthropic_(payload);
  return parseJsonLoose_(text);
}

/** プレーンテキスト応答が欲しいとき */
function claudeText_(system, userText, maxTokens) {
  var payload = {
    model: CLAUDE_MODEL,
    max_tokens: maxTokens || 4000,
    system: system,
    messages: [{ role: 'user', content: userText }],
    output_config: { effort: claudeEffort_() }
  };
  return callAnthropic_(payload);
}

function callAnthropic_(payload) {
  var res = UrlFetchApp.fetch(ANTHROPIC_ENDPOINT, {
    method: 'post',
    contentType: 'application/json',
    headers: {
      'x-api-key': requireProp_(PROP.ANTHROPIC_API_KEY),
      'anthropic-version': ANTHROPIC_VERSION
    },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });

  var code = res.getResponseCode();
  var body = res.getContentText();

  if (code !== 200) {
    throw new Error('Anthropic API エラー (' + code + '): ' + body.slice(0, 500));
  }

  var json = JSON.parse(body);

  // 安全性フィルタで拒否された場合は content が空になりうるので先に見る
  if (json.stop_reason === 'refusal') {
    var cat = json.stop_details && json.stop_details.category;
    throw new Error('リクエストが拒否されました (category=' + cat + ')。プロンプト内容を見直してください。');
  }
  if (json.stop_reason === 'max_tokens') {
    Logger.log('警告: max_tokens に達しました。出力が途中で切れている可能性があります。');
  }

  var out = (json.content || [])
    .filter(function (b) { return b.type === 'text'; })
    .map(function (b) { return b.text; })
    .join('');

  if (!out) throw new Error('Anthropic APIからテキストが返りませんでした: ' + body.slice(0, 300));
  return out;
}

/** ```json フェンス付きで返ってきた場合にも耐えるパーサ */
function parseJsonLoose_(text) {
  var t = String(text).trim();
  var fence = t.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/);
  if (fence) t = fence[1];
  try {
    return JSON.parse(t);
  } catch (e) {
    var s = t.indexOf('{');
    var arr = t.indexOf('[');
    if (arr >= 0 && (s < 0 || arr < s)) s = arr;
    var eIdx = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']'));
    if (s >= 0 && eIdx > s) return JSON.parse(t.slice(s, eIdx + 1));
    throw new Error('JSONとして解釈できませんでした: ' + t.slice(0, 300));
  }
}

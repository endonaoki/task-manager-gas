/**
 * 設定値の集約。
 * APIキー等の秘密情報は Script Properties に保存し、シートには書かない。
 */

var SHEETS = {
  PROGRAMS: '案件',
  NICHES: 'ニッチ',
  CONTENT: '投稿案',
  LINKS: 'リンク',
  CLICKS: 'クリック',
  RESULTS: '成果',
  REPORT: 'レポート'
};

var PROP = {
  ANTHROPIC_API_KEY: 'ANTHROPIC_API_KEY',
  IG_USER_ID: 'IG_USER_ID',
  IG_ACCESS_TOKEN: 'IG_ACCESS_TOKEN',
  WEBAPP_URL: 'WEBAPP_URL',
  REPORT_EMAIL: 'REPORT_EMAIL',
  CLAUDE_EFFORT: 'CLAUDE_EFFORT'
};

/** Claudeのモデル。GASのUrlFetchAppは応答が遅いと切れるので effort は低めが安全 */
var CLAUDE_MODEL = 'claude-opus-5';
var CLAUDE_DEFAULT_EFFORT = 'low';

/**
 * レッドオーシャン判定用の飽和キーワード。
 * SNSで「初心者向け鉄板案件」として大量に紹介されている案件・ジャンルは
 * ここに入れておくと、ニッチ調査時に自動で減点される。
 */
var SATURATED_KEYWORDS = [
  'luup', 'ルーブ', 'トリマ', '楽天リーベイツ', 'リーベイツ',
  'マッハバイト', 'coke on', 'コークオン', 'モッピー', 'ハピタス',
  'ポイ活', 'アプリインストール', '無料dl', '無料ダウンロード',
  '副業', '在宅ワーク', 'fx', '仮想通貨', 'ウォーターサーバー',
  '脱毛', '転職エージェント', 'クレジットカード', '光回線', '格安sim'
];

function getProp_(key, fallback) {
  var v = PropertiesService.getScriptProperties().getProperty(key);
  return (v === null || v === '') ? (fallback === undefined ? '' : fallback) : v;
}

function setProp_(key, value) {
  PropertiesService.getScriptProperties().setProperty(key, value);
}

function requireProp_(key) {
  var v = getProp_(key);
  if (!v) {
    throw new Error('Script Properties に ' + key + ' が未設定です。' +
      '「拡張機能 > Apps Script > プロジェクトの設定 > スクリプト プロパティ」で設定してください。');
  }
  return v;
}

function claudeEffort_() {
  return getProp_(PROP.CLAUDE_EFFORT, CLAUDE_DEFAULT_EFFORT);
}

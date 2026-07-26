/**
 * 公開Webアプリ。2つの役割しかない。
 *   1. ?r=slug  → クリックを記録してアフィリリンクへ転送
 *   2. パラメータなし → プロフィールに貼る「リンクまとめ」ページ
 *
 * Instagramはフィード本文にクリックできるリンクを置けないため、
 * プロフィールのリンク1本をこのページに向けるのが現実的な導線になる。
 *
 * 管理画面はここに置かない（誰でもアクセスできてしまうため）。
 * 管理はスプレッドシートのメニューから行う。
 */

function doGet(e) {
  var params = (e && e.parameter) || {};

  if (params.r) {
    return handleRedirect_(params.r, params.s, params.p);
  }
  return renderLinkPage_();
}

function handleRedirect_(slug, source, postId) {
  var link = findLink_(slug);

  if (!link || link['有効'] !== true) {
    return HtmlService.createHtmlOutput(
      '<!doctype html><meta charset="utf-8"><title>リンクが見つかりません</title>' +
      '<p style="font-family:sans-serif;padding:2rem">このリンクは無効です。</p>'
    );
  }

  logClick_(slug, source, postId);

  var dest = String(link['遷移先URL']);
  var safeDest = dest.replace(/"/g, '&quot;');

  // GASのWebアプリは302を返せないので、meta refresh + JSで転送する
  var html = [
    '<!doctype html><html lang="ja"><head><meta charset="utf-8">',
    '<meta name="robots" content="noindex,nofollow">',
    '<meta http-equiv="refresh" content="0;url=' + safeDest + '">',
    '<title>移動しています…</title></head><body>',
    '<p style="font-family:sans-serif;padding:2rem">移動しています…',
    ' 切り替わらない場合は <a href="' + safeDest + '">こちら</a>。</p>',
    '<script>location.replace(' + JSON.stringify(dest) + ');</script>',
    '</body></html>'
  ].join('');

  return HtmlService.createHtmlOutput(html)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function renderLinkPage_() {
  var links = readRows_(SHEETS.LINKS).filter(function (l) {
    return l['有効'] === true && l['LP表示'] === true;
  });

  var items = links.map(function (l) {
    var url = trackingUrl_(l['slug'], 'bio');
    return '<li><a class="item" href="' + url.replace(/"/g, '&quot;') + '">' +
      escapeHtml_(String(l['ラベル'])) + '</a></li>';
  }).join('');

  var html = [
    '<!doctype html><html lang="ja"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    '<title>リンクまとめ</title>',
    '<style>',
    ':root{color-scheme:light dark}',
    'body{font-family:-apple-system,"Hiragino Sans",sans-serif;margin:0;padding:2rem 1rem;',
    'max-width:520px;margin-inline:auto;line-height:1.7}',
    '.pr{font-size:.8rem;opacity:.75;border:1px solid currentColor;border-radius:4px;',
    'padding:.4rem .6rem;margin-bottom:1.5rem}',
    'ul{list-style:none;padding:0;margin:0}',
    'li{margin-bottom:.75rem}',
    '.item{display:block;padding:1rem;border:1px solid rgba(128,128,128,.4);',
    'border-radius:10px;text-decoration:none;color:inherit;font-weight:600}',
    '.item:hover{background:rgba(128,128,128,.12)}',
    'footer{margin-top:2rem;font-size:.78rem;opacity:.7}',
    '</style></head><body>',
    // ステマ規制対応：ページ冒頭に必ず表示する
    '<p class="pr">PR：このページには広告（アフィリエイトリンク）が含まれます。</p>',
    '<ul>', items || '<li>準備中です。</li>', '</ul>',
    '<footer>リンク先の内容・価格は変更される場合があります。最新情報は遷移先でご確認ください。</footer>',
    '</body></html>'
  ].join('');

  return HtmlService.createHtmlOutput(html)
    .setTitle('リンクまとめ')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function escapeHtml_(s) {
  return String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/**
 * Instagram Graph API 投稿（コンテンツ公開）。
 *
 * 前提条件（これが揃わないと1バイトも投稿できない）:
 *   - Instagramをプロアカウント（ビジネス/クリエイター）にする
 *   - Facebookページと連携する
 *   - Meta開発者アプリを作り、instagram_basic / instagram_content_publish 権限を付ける
 *   - 自分のアカウントに投稿するだけなら、アプリの開発モード＋自分を管理者/テスターに
 *     登録した状態で動く（アプリ審査が必要になるのは他人のアカウントに投稿する場合）
 *
 * 制約:
 *   - 画像は「公開URLでアクセスできる」必要がある。Metaのサーバーが取りに行くため、
 *     ローカルファイルやDriveの共有リンクは弾かれることが多い。
 *     実運用ではR2/S3/GitHub Pages等に置くのが確実。
 *   - 24時間あたりの投稿数に上限がある（既定25件）。
 *   - フィード本文にクリックできるリンクは置けない。
 */

var IG_API_BASE = 'https://graph.facebook.com/v21.0';

/**
 * 1件投稿する。
 * @param {string} imageUrl 公開アクセス可能な画像URL
 * @param {string} caption 本文＋ハッシュタグ
 * @return {string} 投稿されたメディアID
 */
function publishToInstagram_(imageUrl, caption) {
  var userId = requireProp_(PROP.IG_USER_ID);
  var token = requireProp_(PROP.IG_ACCESS_TOKEN);

  // 1) メディアコンテナを作る
  var createRes = igFetch_(IG_API_BASE + '/' + userId + '/media', {
    image_url: imageUrl,
    caption: caption,
    access_token: token
  });
  var creationId = createRes.id;
  if (!creationId) throw new Error('メディアコンテナの作成に失敗: ' + JSON.stringify(createRes));

  // 2) コンテナの処理完了を待つ（画像取得に数秒かかる）
  for (var i = 0; i < 10; i++) {
    Utilities.sleep(3000);
    var status = igGet_(IG_API_BASE + '/' + creationId, {
      fields: 'status_code,status',
      access_token: token
    });
    if (status.status_code === 'FINISHED') break;
    if (status.status_code === 'ERROR') {
      throw new Error('メディア処理エラー: ' + (status.status || '') +
        '（画像URLが公開アクセス可能か確認してください）');
    }
  }

  // 3) 公開する
  var pubRes = igFetch_(IG_API_BASE + '/' + userId + '/media_publish', {
    creation_id: creationId,
    access_token: token
  });
  if (!pubRes.id) throw new Error('公開に失敗: ' + JSON.stringify(pubRes));

  return pubRes.id;
}

function igFetch_(url, payload) {
  var res = UrlFetchApp.fetch(url, {
    method: 'post',
    payload: payload,
    muteHttpExceptions: true
  });
  return parseIgResponse_(res);
}

function igGet_(url, params) {
  var qs = Object.keys(params).map(function (k) {
    return k + '=' + encodeURIComponent(params[k]);
  }).join('&');
  var res = UrlFetchApp.fetch(url + '?' + qs, { muteHttpExceptions: true });
  return parseIgResponse_(res);
}

function parseIgResponse_(res) {
  var body = res.getContentText();
  var json;
  try { json = JSON.parse(body); } catch (e) {
    throw new Error('Instagram APIの応答を解釈できません: ' + body.slice(0, 300));
  }
  if (json.error) {
    throw new Error('Instagram API エラー: ' + json.error.message +
      ' (code=' + json.error.code + ')');
  }
  return json;
}

/**
 * 予定日が今日以前で、状態が「承認済」かつコンプラOKの投稿を公開する。
 * トリガーから毎日呼ぶ想定。
 *
 * 「承認済」は人間が手で入れる。全自動で投稿させないのは意図的で、
 * 誤爆した投稿は消しても引用やスクショが残るため。
 */
function publishDuePosts() {
  var rows = readRows_(SHEETS.CONTENT);
  var today = today_();
  var published = 0;
  var errors = [];

  rows.forEach(function (r) {
    if (r['状態'] !== '承認済') return;
    if (String(r['チャネル']) !== 'instagram') return;
    if (String(r['予定日']) > today) return;

    // 承認済でもコンプラNGなら絶対に出さない
    var check = checkCompliance(r['本文'], r['ハッシュタグ']);
    if (!check.ok) {
      updateRow_(SHEETS.CONTENT, r._row, {
        '状態': '要修正',
        'コンプラ': check.summary
      });
      errors.push(r['投稿ID'] + ': コンプラNGのため中止');
      return;
    }

    if (!r['画像URL']) {
      errors.push(r['投稿ID'] + ': 画像URLが未設定');
      return;
    }

    try {
      var caption = String(r['本文']) + '\n\n' + String(r['ハッシュタグ']);
      var mediaId = publishToInstagram_(String(r['画像URL']), caption);
      updateRow_(SHEETS.CONTENT, r._row, {
        '状態': '投稿済',
        '外部投稿ID': mediaId
      });
      published++;
    } catch (e) {
      errors.push(r['投稿ID'] + ': ' + e.message);
      updateRow_(SHEETS.CONTENT, r._row, { '状態': 'エラー' });
    }
  });

  return { published: published, errors: errors };
}

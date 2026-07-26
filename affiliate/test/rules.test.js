/**
 * 法令チェックと撤退判定のテスト。
 *
 * GASのコードはブラウザ外で実行できないため、GASグローバルを最小限スタブして
 * 純粋ロジックだけをNode上で読み込んで検証する。
 *
 *   node affiliate/test/rules.test.js
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SRC = path.join(__dirname, '..', 'src');

const ctx = {
  console, Math, Date, JSON, String, Number, Object, Array, isNaN,
  encodeURIComponent,
  Logger: { log: () => {} },
  Utilities: {
    formatDate: (d) => d.toISOString().slice(0, 10),
    sleep: () => {}
  },
  UrlFetchApp: { fetch: () => { throw new Error('network disabled in tests'); } }
};
vm.createContext(ctx);

// 純粋ロジックを含むファイルのみ読み込む
['Config.gs', 'Compliance.gs', 'NicheResearch.gs', 'Report.gs'].forEach((f) => {
  vm.runInContext(fs.readFileSync(path.join(SRC, f), 'utf8'), ctx, { filename: f });
});

let pass = 0;
let fail = 0;

function t(name, actual, expected) {
  if (actual === expected) {
    pass++;
    console.log('  ok   ' + name);
  } else {
    fail++;
    console.log('  FAIL ' + name + '\n         expected: ' + expected + '\n         actual:   ' + actual);
  }
}

function section(name) {
  console.log('\n' + name);
}

// --- ステマ規制 / 景表法 / 薬機法 ---
section('checkCompliance');

t('PR表記なしは致命的NG',
  ctx.checkCompliance('この英会話アプリが便利でした。', '#英語 #勉強').level, 'NG');

t('PR表記が本文の後ろ過ぎると要修正',
  ctx.checkCompliance('x'.repeat(200) + ' #PR', '').level, '要修正');

t('冒頭にPR表記があり問題表現がなければOK',
  ctx.checkCompliance('PR：広告を含みます。\n英語のやり直しを考えている社会人向けの教材です。', '#PR #英語学習').level, 'OK');

t('「必ず稼げる」は景表法で要修正',
  ctx.checkCompliance('#PR 必ず稼げる副業です。', '#PR').level, '要修正');

t('「誰でも稼げる」は再現性の保証で要修正',
  ctx.checkCompliance('#PR 誰でも稼げます。', '#PR').level, '要修正');

t('「飲むだけで痩せる」は薬機法で要修正',
  ctx.checkCompliance('#PR 飲むだけで痩せる効果があります。', '#PR').level, '要修正');

t('「シミが消える」は薬機法で要修正',
  ctx.checkCompliance('#PR シミが消えると評判です。', '#PR').level, '要修正');

t('「元本保証」は要修正',
  ctx.checkCompliance('#PR 元本保証の投資です。', '#PR').level, '要修正');

t('最上級表現（日本一）は要修正',
  ctx.checkCompliance('#PR 日本一の実績があります。', '#PR').level, '要修正');

t('体験談の言及は警告のみで公開はブロックしない',
  ctx.checkCompliance('#PR 半年ほど使ってみた感想です。', '#PR').level, '確認');

t('体験談の警告だけなら ok は true',
  ctx.checkCompliance('#PR 半年ほど使ってみた感想です。', '#PR').ok, true);

t('ハッシュタグ側のPR表記も認識する',
  ctx.checkCompliance('英語のやり直しに向いています。', '#PR #英語').ok, true);

// --- レッドオーシャン判定 ---
section('saturationScore_');

t('LUUPは飽和辞書に一致', ctx.saturationScore_('LUUP 招待コード') >= 50, true);
t('トリマは飽和辞書に一致', ctx.saturationScore_('トリマ 使い方') >= 50, true);
t('楽天リーベイツは飽和辞書に一致', ctx.saturationScore_('楽天リーベイツとは') >= 50, true);
t('大小文字を区別しない', ctx.saturationScore_('luup クーポン') >= 50, true);
t('辞書外のニッチ語は0点', ctx.saturationScore_('社会人 英語 やり直し 独学'), 0);
t('複数ヒットでも100を超えない', ctx.saturationScore_('副業 FX 仮想通貨 ポイ活'), 100);

section('clamp_');
t('範囲外の上限をクランプ', ctx.clamp_(150, 0, 100), 100);
t('範囲外の下限をクランプ', ctx.clamp_(-20, 0, 100), 0);
t('数値でない入力は最小値', ctx.clamp_('abc', 0, 100), 0);

// --- 撤退判定 ---
section('judge_');

t('クリック0なら導線の問題',
  ctx.judge_(0, 0, { occurred: 0, revenue: 0 }, 0).verdict, '導線を直す');

t('クリック150で成果0なら撤退',
  ctx.judge_(150, 150, { occurred: 0, revenue: 0 }, 0).verdict, '撤退');

t('クリック80でEPC2円なら要改善',
  ctx.judge_(80, 80, { occurred: 1, revenue: 160 }, 2).verdict, '要改善');

t('EPC50円なら増やす',
  ctx.judge_(60, 60, { occurred: 5, revenue: 3000 }, 50).verdict, '増やす');

t('データ不足なら継続',
  ctx.judge_(10, 10, { occurred: 0, revenue: 0 }, 0).verdict, '継続');

t('クリックは多いが成果が出ているなら撤退にしない',
  ctx.judge_(150, 150, { occurred: 3, revenue: 4500 }, 30).verdict, '増やす');

// --- 数値ユーティリティ ---
section('num_ / round_');
t('「1,500円」をパースできる', ctx.num_('1,500円'), 1500);
t('空文字は0', ctx.num_(''), 0);
t('小数丸め', ctx.round_(3.14159, 2), 3.14);

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

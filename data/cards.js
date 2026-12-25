/*
 * カードデータ（ここにカードを書き足すと、図鑑・デッキ作成・対戦に自動で出ます）
 * 書き方は「カード追加の手順.md」を見てください。
 *
 * 今入っているのは、動作確認用の「見本カード」です。本物のカードではありません。
 */
window.CARD_DATA_VERSION = '2026-12-26-sample';

window.CARDS = [
  // ===== クラス：ソル（見本） =====
  { id: 'SMP-S00', name: '見本チャンネル・ソル', type: 'channel', class: 'ソル',
    tags: ['#見本', '#太陽'], trigger: ['R', 'G'],
    text: '【トリガー：R/G】自分のデッキから1枚引く。（見本の効果です。手動で処理してください）' },
  { id: 'SMP-S01', name: '見本ライバー赤', type: 'liver', class: 'ソル', level: 0, power: 3000, colors: ['R'], tags: ['#見本'], text: '' },
  { id: 'SMP-S02', name: '見本ライバー橙', type: 'liver', class: 'ソル', level: 0, power: 3000, colors: ['O'], tags: ['#太陽'], text: '' },
  { id: 'SMP-S03', name: '見本ライバー黄', type: 'liver', class: 'ソル', level: 1, power: 5000, colors: ['Y'], tags: ['#見本'], text: '' },
  { id: 'SMP-S04', name: '見本ライバー緑', type: 'liver', class: 'ソル', level: 1, power: 5000, colors: ['G'], tags: ['#太陽'], text: '' },
  { id: 'SMP-S05', name: '見本ライバー赤緑', type: 'liver', class: 'ソル', level: 1, power: 4000, colors: ['R', 'G'], tags: ['#見本'], text: '' },
  { id: 'SMP-S06', name: '見本ブロッカー', type: 'liver', class: 'ソル', level: 1, power: 6000, colors: ['B'], tags: ['#見本'],
    blocker: true, text: '【ブロッカー】' },
  { id: 'SMP-S07', name: '見本ライバー青藍', type: 'liver', class: 'ソル', level: 2, power: 7000, colors: ['B', 'I'], tags: ['#太陽'], text: '' },
  { id: 'SMP-S08', name: '見本ライバー紫', type: 'liver', class: 'ソル', level: 2, power: 8000, colors: ['V'], tags: ['#見本'], text: '' },
  { id: 'SMP-S09', name: '見本ライバー三色', type: 'liver', class: 'ソル', level: 3, power: 9000, colors: ['R', 'Y', 'V'], tags: ['#太陽'], text: '' },
  { id: 'SMP-S10', name: '見本イベント・ドロー', type: 'event', class: 'ソル', level: 1, tags: ['#見本'],
    text: '自分のデッキから2枚引く。（自動で処理されます）' },
  { id: 'SMP-S11', name: '見本イベント・強化', type: 'event', class: 'ソル', level: 0, tags: ['#太陽'],
    text: 'このターン中、自分のライバー1枚のパワーを+2000する。（手動で処理してください）' },
  { id: 'SMP-S12', name: '見本ステージ', type: 'stage', class: 'ソル', level: 1, tags: ['#見本'],
    text: '【起動メイン】【ターン1回】（見本の効果です。手動で処理してください）' },
  { id: 'SMP-S13', name: '見本ライバー・限定', type: 'liver', class: 'ソル', level: 2, power: 7000, colors: ['O', 'G'], tags: ['#太陽'],
    limit: 'same-tag', text: '限定：同じ#' },
  { id: 'SMP-S14', name: '見本ライバー・IRIS ONE', type: 'liver', class: 'ソル', level: 3, power: 10000, colors: ['R', 'O', 'Y', 'G', 'B', 'I', 'V'],
    tags: ['#見本'], irisOne: true, text: '【登場時】自分のデッキから1枚引く。（自動で処理されます）' },

  // ===== クラス：ルナ（見本） =====
  { id: 'SMP-L00', name: '見本チャンネル・ルナ', type: 'channel', class: 'ルナ',
    tags: ['#見本', '#月'], trigger: ['B', 'V'],
    text: '【トリガー：B/V】相手のヨコのライバー1枚をログに置く。（見本の効果です。手動で処理してください）' },
  { id: 'SMP-L01', name: '見本ルナ・青', type: 'liver', class: 'ルナ', level: 0, power: 3000, colors: ['B'], tags: ['#月'], text: '' },
  { id: 'SMP-L02', name: '見本ルナ・藍', type: 'liver', class: 'ルナ', level: 0, power: 3000, colors: ['I'], tags: ['#見本'], text: '' },
  { id: 'SMP-L03', name: '見本ルナ・紫', type: 'liver', class: 'ルナ', level: 1, power: 5000, colors: ['V'], tags: ['#月'], text: '' },
  { id: 'SMP-L04', name: '見本ルナ・赤', type: 'liver', class: 'ルナ', level: 1, power: 5000, colors: ['R'], tags: ['#見本'], text: '' },
  { id: 'SMP-L05', name: '見本ルナ・青紫', type: 'liver', class: 'ルナ', level: 1, power: 4000, colors: ['B', 'V'], tags: ['#月'], text: '' },
  { id: 'SMP-L06', name: '見本ルナ・ブロッカー', type: 'liver', class: 'ルナ', level: 1, power: 6000, colors: ['Y'], tags: ['#月'],
    blocker: true, text: '【ブロッカー】' },
  { id: 'SMP-L07', name: '見本ルナ・緑黄', type: 'liver', class: 'ルナ', level: 2, power: 7000, colors: ['G', 'Y'], tags: ['#見本'], text: '' },
  { id: 'SMP-L08', name: '見本ルナ・橙', type: 'liver', class: 'ルナ', level: 2, power: 8000, colors: ['O'], tags: ['#月'], text: '' },
  { id: 'SMP-L09', name: '見本ルナ・三色', type: 'liver', class: 'ルナ', level: 3, power: 9000, colors: ['G', 'I', 'O'], tags: ['#見本'], text: '' },
  { id: 'SMP-L10', name: '見本ルナ・ドロー', type: 'event', class: 'ルナ', level: 1, tags: ['#月'],
    text: '自分のデッキから2枚引く。（自動で処理されます）' },
  { id: 'SMP-L11', name: '見本ルナ・強化', type: 'event', class: 'ルナ', level: 0, tags: ['#見本'],
    text: 'このターン中、自分のライバー1枚のパワーを+2000する。（手動で処理してください）' },
  { id: 'SMP-L12', name: '見本ルナ・ステージ', type: 'stage', class: 'ルナ', level: 1, tags: ['#月'],
    text: '【起動メイン】【ターン1回】（見本の効果です。手動で処理してください）' },
  { id: 'SMP-L13', name: '見本ルナ・限定', type: 'liver', class: 'ルナ', level: 2, power: 7000, colors: ['R', 'B'], tags: ['#月'],
    limit: '#月', text: '限定：#月' }
];

/*
 * 自動で処理する効果（なくてもよい。書かない効果は、対戦中に「手動操作」で処理します）
 * onPlay：イベントを出した時 / onEnter：登場時 / onBattleWin：バトル勝利時 / onCallSuccess：カラーコール成功時
 * api.draw(枚数), api.addPower(カードのuid, 数), api.message('文'), api.card（そのカード）
 */
window.CARD_SCRIPTS = {
  'SMP-S10': { onPlay(api) { api.draw(2); } },
  'SMP-L10': { onPlay(api) { api.draw(2); } },
  'SMP-S14': { onEnter(api) { api.draw(1); } }
};

/* 見本デッキ（デッキ作成画面と対戦の準備画面に出ます。編集はできません。コピーして使えます） */
window.SAMPLE_DECKS = [
  { name: '見本デッキ・ソル', channel: 'SMP-S00', main: {
    'SMP-S01': 4, 'SMP-S02': 4, 'SMP-S03': 4, 'SMP-S04': 4, 'SMP-S05': 4, 'SMP-S06': 4,
    'SMP-S07': 4, 'SMP-S08': 4, 'SMP-S09': 4, 'SMP-S10': 4, 'SMP-S11': 4, 'SMP-S12': 3, 'SMP-S13': 2, 'SMP-S14': 1 } },
  { name: '見本デッキ・ルナ', channel: 'SMP-L00', main: {
    'SMP-L01': 4, 'SMP-L02': 4, 'SMP-L03': 4, 'SMP-L04': 4, 'SMP-L05': 4, 'SMP-L06': 4,
    'SMP-L07': 4, 'SMP-L08': 4, 'SMP-L09': 4, 'SMP-L10': 4, 'SMP-L11': 3, 'SMP-L12': 3, 'SMP-L13': 4 } }
];

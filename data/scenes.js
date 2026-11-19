// シーン（生活場面）ごとの単語・表現データ
// - words  : Stage 1 Lv1〜3 で使う単語（1シーン15語）
// - phrases: Lv4（文を読む）で使う表現（1シーン5つ）。MVPでは未使用
// - audio  : assets/audio/ に音声ファイルを置いたら "breakfast/apple.mp3" のように指定。
//            未指定ならブラウザの音声合成で読み上げる
window.EA = window.EA || {};

EA.SCENES = [
  {
    id: 'breakfast',
    title: 'Breakfast',
    titleJa: 'あさごはん',
    icon: '🍳',
    words: [
      { id: 'apple',      text: 'apple',      emoji: '🍎' },
      { id: 'banana',     text: 'banana',     emoji: '🍌' },
      { id: 'bread',      text: 'bread',      emoji: '🍞' },
      { id: 'egg',        text: 'egg',        emoji: '🥚' },
      { id: 'milk',       text: 'milk',       emoji: '🥛' },
      { id: 'rice',       text: 'rice',       emoji: '🍚' },
      { id: 'cheese',     text: 'cheese',     emoji: '🧀' },
      { id: 'juice',      text: 'juice',      emoji: '🧃' },
      { id: 'tomato',     text: 'tomato',     emoji: '🍅' },
      { id: 'strawberry', text: 'strawberry', emoji: '🍓' },
      { id: 'pancake',    text: 'pancake',    emoji: '🥞' },
      { id: 'bowl',       text: 'bowl',       emoji: '🥣' },
      { id: 'cup',        text: 'cup',        emoji: '☕' },
      { id: 'spoon',      text: 'spoon',      emoji: '🥄' },
      { id: 'fork',       text: 'fork',       emoji: '🍴' }
    ],
    phrases: [
      { id: 'good-morning', text: 'Good morning.',          emoji: '☀️', ja: 'おはよう' },
      { id: 'hungry',       text: "I'm hungry.",            emoji: '😋', ja: 'おなかすいた' },
      { id: 'some-milk',    text: 'Can I have some milk?',  emoji: '🥛', ja: 'ミルクちょうだい' },
      { id: 'yummy',        text: "It's yummy!",            emoji: '😍', ja: 'おいしい！' },
      { id: 'thank-you',    text: 'Thank you.',             emoji: '💐', ja: 'ありがとう' }
    ]
  }
  // 次のシーン候補: おきがえ / おふろ / こうえん / おみせ / どうぶつ / いろとかたち
];

// レベル定義（MVPは Lv1〜3 が遊べる。ready:false は「もうすぐ」表示）
EA.LEVELS = [
  { lv: 1, stage: 1, name: 'えとおと',       nameEn: 'Picture & Sound', desc: 'きいて えを えらぼう', ready: true },
  { lv: 2, stage: 1, name: 'おとともじ',     nameEn: 'Letters',         desc: 'はじめの もじは どれ？', ready: true },
  { lv: 3, stage: 1, name: 'たんごをよむ',   nameEn: 'Read Words',      desc: 'よんで えを えらぼう', ready: true },
  { lv: 4, stage: 1, name: 'ぶんをよむ',     nameEn: 'Read Sentences',  desc: 'えほんを よもう',      ready: false },
  { lv: 5, stage: 2, name: 'なぞりがき',     nameEn: 'Trace',           desc: 'もじを なぞろう',      ready: false },
  { lv: 6, stage: 2, name: 'もじをならべる', nameEn: 'Spell',           desc: 'もじを ならべよう',    ready: false },
  { lv: 7, stage: 2, name: 'たんごをかく',   nameEn: 'Write Words',     desc: 'きいて かこう',        ready: false },
  { lv: 8, stage: 2, name: 'ぶんをかく',     nameEn: 'Write Sentences', desc: 'にっきを かこう',      ready: false }
];

// ごほうびステッカー（かわいい系）
EA.STICKERS = ['🌸', '🎀', '🦄', '🧁', '⭐', '🐱', '🍓', '🌈', '🐰', '🍩', '🦋', '👑', '🐥', '🌷', '💎', '🐼'];

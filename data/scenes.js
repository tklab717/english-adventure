// シーン（生活場面）ごとの単語・表現データ
// - words  : Stage 1 Lv1〜3 で使う単語（1シーン15語）
// - phrases: Lv4（文を読む）で使う表現（1シーン5つ）
// - art    : Lv8 の文づくりで使う冠詞（'a' / 'an' / ''＝数えない名詞）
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
      { id: 'apple',      text: 'apple',      emoji: '🍎', art: 'an' },
      { id: 'banana',     text: 'banana',     emoji: '🍌', art: 'a' },
      { id: 'bread',      text: 'bread',      emoji: '🍞', art: '' },
      { id: 'egg',        text: 'egg',        emoji: '🥚', art: 'an' },
      { id: 'milk',       text: 'milk',       emoji: '🥛', art: '' },
      { id: 'rice',       text: 'rice',       emoji: '🍚', art: '' },
      { id: 'cheese',     text: 'cheese',     emoji: '🧀', art: '' },
      { id: 'juice',      text: 'juice',      emoji: '🧃', art: '' },
      { id: 'tomato',     text: 'tomato',     emoji: '🍅', art: 'a' },
      { id: 'strawberry', text: 'strawberry', emoji: '🍓', art: 'a' },
      { id: 'pancake',    text: 'pancake',    emoji: '🥞', art: 'a' },
      { id: 'bowl',       text: 'bowl',       emoji: '🥣', art: 'a' },
      { id: 'cup',        text: 'cup',        emoji: '☕', art: 'a' },
      { id: 'spoon',      text: 'spoon',      emoji: '🥄', art: 'a' },
      { id: 'fork',       text: 'fork',       emoji: '🍴', art: 'a' }
    ],
    phrases: [
      { id: 'good-morning', text: 'Good morning.',          emoji: '☀️', ja: 'おはよう' },
      { id: 'hungry',       text: "I'm hungry.",            emoji: '🍽️', ja: 'おなかすいた' },
      { id: 'some-milk',    text: 'Can I have some milk?',  emoji: '🥛', ja: 'ミルクちょうだい' },
      { id: 'yummy',        text: "It's yummy!",            emoji: '😋', ja: 'おいしい！' },
      { id: 'thank-you',    text: 'Thank you.',             emoji: '💐', ja: 'ありがとう' }
    ]
  }
  // 次のシーン候補: おきがえ / おふろ / こうえん / おみせ / どうぶつ / いろとかたち
];

// レベル定義（ready:false にすると「もうすぐ」表示で遊べなくなる）
EA.LEVELS = [
  { lv: 1, stage: 1, name: 'えとおと',       nameEn: 'Picture & Sound', desc: 'きいて えを えらぼう', ready: true },
  { lv: 2, stage: 1, name: 'おとともじ',     nameEn: 'Letters',         desc: 'はじめの もじは どれ？', ready: true },
  { lv: 3, stage: 1, name: 'たんごをよむ',   nameEn: 'Read Words',      desc: 'よんで えを えらぼう', ready: true },
  { lv: 4, stage: 1, name: 'ぶんをよむ',     nameEn: 'Read Sentences',  desc: 'えほんを よもう',      ready: true },
  { lv: 5, stage: 2, name: 'なぞりがき',     nameEn: 'Trace',           desc: 'もじを なぞろう',      ready: true },
  { lv: 6, stage: 2, name: 'もじをならべる', nameEn: 'Spell',           desc: 'もじを ならべよう',    ready: true },
  { lv: 7, stage: 2, name: 'たんごをかく',   nameEn: 'Write Words',     desc: 'きいて かこう',        ready: true },
  { lv: 8, stage: 2, name: 'ぶんをかく',     nameEn: 'Write Sentences', desc: 'にっきを かこう',      ready: true }
];

// レベルごとに使う題材（Lv4 は表現、Lv5・Lv7 は短い単語、ほかは単語）
// かくレベル（Lv5 なぞり書き・Lv7 単語を書く）は、長い単語だと退屈になるので短い単語だけ使う
EA.WRITE_MAX_LETTERS = 5;
EA.itemsFor = (scene, lv) => {
  if (lv === 4) return scene.phrases;
  // Lv5 を「はじめの1文字だけなぞる」モードで遊ぶときは、長い単語でもよいので全部の単語を使う
  if (lv === 5 && EA.progress && EA.progress.state.settings.traceMode !== 'word') return scene.words;
  if (lv === 5 || lv === 7) return scene.words.filter(w => w.text.length <= EA.WRITE_MAX_LETTERS);
  return scene.words;
};

// Lv8 の文の型。単語 w から単語の並び（ピリオドなし）を作る
EA.SENTENCE_FRAMES = [
  w => ['Look', 'at', 'the', w.text],
  w => ['This', 'is', ...(w.art ? [w.art] : []), w.text],
  w => ['I', 'want', ...(w.art ? [w.art] : []), w.text]
];

// ごほうびステッカー（かわいい系）
EA.STICKERS = ['🌸', '🎀', '🦄', '🧁', '⭐', '🐱', '🍓', '🌈', '🐰', '🍩', '🦋', '👑', '🐥', '🌷', '💎', '🐼'];

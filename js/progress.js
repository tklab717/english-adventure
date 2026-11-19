// 進捗の保存（端末内 localStorage）と、出題の選び方（間隔反復）
window.EA = window.EA || {};

EA.progress = (() => {
  const KEY = 'ea-progress-v1';
  const INTERVALS = [0, 1, 3, 7, 14];   // box ごとの次回出題までの日数
  const MASTER_FIRST_TRY = 2;           // 一発正解2回で「おぼえた」
  const CLEAR_RATIO = 0.8;              // シーンの8割をおぼえたら次のレベルへ
  const MAX_PLAYABLE_LV = () => Math.max(...EA.LEVELS.filter(l => l.ready).map(l => l.lv));

  const blank = () => ({
    version: 1,
    cards: {},          // 'scene:lv:word' -> { box, due, firstTry, miss }
    unlocked: {},       // sceneId -> 遊べる最大レベル
    days: [],           // 遊んだ日（YYYY-MM-DD）
    sessionsByDay: {},  // 日付 -> 回数
    stickers: [],
    settings: { dailyLimit: 3, questionsPerSession: 5 }
  });

  let state = load();

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.version === 1) return Object.assign(blank(), s, { settings: Object.assign(blank().settings, s.settings) });
    } catch (e) { /* 壊れていたら初期化 */ }
    return blank();
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* 保存できなくても遊べる */ }
  }

  const today = () => new Date().toLocaleDateString('sv-SE'); // 端末の現地日付 YYYY-MM-DD
  function addDays(dateStr, n) {
    const d = new Date(dateStr + 'T00:00:00');
    d.setDate(d.getDate() + n);
    return d.toLocaleDateString('sv-SE');
  }
  const key = (sceneId, lv, wordId) => `${sceneId}:${lv}:${wordId}`;

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // 出題する単語を選ぶ：①期限が来た復習 → ②新しい単語 → ③残りからランダム
  function pickQuestions(scene, lv) {
    const n = state.settings.questionsPerSession;
    const t = today();
    const withCard = scene.words.map(w => ({ w, c: state.cards[key(scene.id, lv, w.id)] }));
    const due = shuffle(withCard.filter(x => x.c && x.c.due <= t)).sort((a, b) => a.c.box - b.c.box).map(x => x.w);
    const fresh = withCard.filter(x => !x.c).map(x => x.w);
    const rest = shuffle(withCard.filter(x => x.c && x.c.due > t).map(x => x.w));
    const picked = [];
    for (const w of [...due, ...fresh, ...rest]) {
      if (picked.length >= n) break;
      if (!picked.includes(w)) picked.push(w);
    }
    return shuffle(picked);
  }

  // 1問の結果を記録。firstTry = 一回目で正解したか
  function record(sceneId, lv, wordId, firstTry) {
    const k = key(sceneId, lv, wordId);
    const c = state.cards[k] || { box: 0, due: today(), firstTry: 0, miss: 0 };
    if (firstTry) { c.box = Math.min(c.box + 1, INTERVALS.length - 1); c.firstTry++; }
    else { c.box = 0; c.miss++; }
    c.due = addDays(today(), INTERVALS[c.box]);
    state.cards[k] = c;
    save();
  }

  function levelStatus(scene, lv) {
    const total = scene.words.length;
    const mastered = scene.words.filter(w => (state.cards[key(scene.id, lv, w.id)] || {}).firstTry >= MASTER_FIRST_TRY).length;
    return { mastered, total, ratio: total ? mastered / total : 0 };
  }

  const unlockedLevel = sceneId => state.unlocked[sceneId] || 1;

  // レベルクリア判定。新しく開いたら そのレベル番号を返す
  function checkUnlock(scene, lv) {
    if (lv !== unlockedLevel(scene.id)) return null;
    if (lv >= MAX_PLAYABLE_LV()) return null;
    if (levelStatus(scene, lv).ratio >= CLEAR_RATIO) {
      state.unlocked[scene.id] = lv + 1;
      save();
      return lv + 1;
    }
    return null;
  }

  const sessionsToday = () => state.sessionsByDay[today()] || 0;
  const canPlay = () => sessionsToday() < state.settings.dailyLimit;

  // 1セッション終了：回数と遊んだ日を記録し、ステッカーを1枚わたす
  function finishSession() {
    const t = today();
    state.sessionsByDay[t] = sessionsToday() + 1;
    if (!state.days.includes(t)) state.days.push(t);
    const sticker = EA.STICKERS[Math.floor(Math.random() * EA.STICKERS.length)];
    state.stickers.push(sticker);
    save();
    return sticker;
  }

  // 苦手な単語（まちがいが多い順）
  function weakWords(limit = 5) {
    const all = [];
    for (const [k, c] of Object.entries(state.cards)) {
      if (c.miss > 0) {
        const [sceneId, lv, wordId] = k.split(':');
        all.push({ sceneId, lv: Number(lv), wordId, miss: c.miss });
      }
    }
    return all.sort((a, b) => b.miss - a.miss).slice(0, limit);
  }

  function setSetting(name, value) { state.settings[name] = value; save(); }
  function reset() { state = blank(); save(); }

  return {
    get state() { return state; },
    today, pickQuestions, record, levelStatus, unlockedLevel, checkUnlock,
    sessionsToday, canPlay, finishSession, weakWords, setSetting, reset, shuffle
  };
})();

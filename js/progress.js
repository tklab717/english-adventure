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
    greetedOn: null,    // あいさつを見た日
    milestones: [],     // もらった節目ステッカー（日数）
    handwritingLog: [], // かく練習の判定記録（最新60件）。基準の調整用
    settings: { dailyLimit: 3, questionsPerSession: 5, writeQuestionsPerSession: 3, handwritingQuestionsPerSession: 2, traceMode: 'first', traceQuestionsPerSession: 3, greeting: true, childName: 'Ayano', childNameJa: 'あやのちゃん' }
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
    // Lv5以上は1問が長いので問題数を少なめに。手で書く Lv5・Lv7 はさらに少なく
    const st = state.settings;
    // Lv5 なぞり書きは、はじめの1文字だけなぞるモード（初期値）なら1問が短いので3問
    const n = lv === 5 && st.traceMode !== 'word' ? st.traceQuestionsPerSession
      : (lv === 5 || lv === 7) ? st.handwritingQuestionsPerSession
      : lv >= 5 ? st.writeQuestionsPerSession : st.questionsPerSession;
    const t = today();
    const withCard = EA.itemsFor(scene, lv).map(w => ({ w, c: state.cards[key(scene.id, lv, w.id)] }));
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
    c.lastSeen = today();
    state.cards[k] = c;
    save();
  }

  function levelStatus(scene, lv) {
    const items = EA.itemsFor(scene, lv);
    const total = items.length;
    const counts = items.map(w => (state.cards[key(scene.id, lv, w.id)] || {}).firstTry || 0);
    const mastered = counts.filter(n => n >= MASTER_FIRST_TRY).length;
    const once = counts.filter(n => n === 1).length;   // 1回できた（あと1回で「おぼえた」）
    // 進み具合：1回できるごとに少しずつ進む（2回で1語ぶん）。成功した単語は次の日以降まで出ないので、
    // 「おぼえた」の数だけだと最初の数回は 0 のままに見えてしまうため
    const points = counts.reduce((a, n) => a + Math.min(n, MASTER_FIRST_TRY), 0);
    const progress = total ? points / (total * MASTER_FIRST_TRY) : 0;
    return { mastered, once, total, ratio: total ? mastered / total : 0, progress };
  }

  const unlockedLevel = sceneId => state.unlocked[sceneId] || 1;

  // レベルクリア判定。クリア済みのレベルがあれば順に次を開き、新しく開いた最後のレベル番号を返す
  // （遊べるレベルを増やしたときも、すでにクリアしていればここで開く）
  function syncUnlocks(scene) {
    let opened = null;
    while (unlockedLevel(scene.id) < MAX_PLAYABLE_LV() && levelStatus(scene, unlockedLevel(scene.id)).ratio >= CLEAR_RATIO) {
      opened = unlockedLevel(scene.id) + 1;
      state.unlocked[scene.id] = opened;
    }
    if (opened) save();
    return opened;
  }
  const checkUnlock = scene => syncUnlocks(scene);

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
  // かく練習の判定を記録（おうちのひと画面で合格率を見て、基準の調整に使う）
  function logHandwriting(entry) {
    state.handwritingLog.push({ day: today(), ...entry });
    if (state.handwritingLog.length > 60) state.handwritingLog = state.handwritingLog.slice(-60);
    save();
  }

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

  // ---- あいさつ用 ----
  // 昨日までの連続日数（今日はまだ数えない）
  function streakUntilYesterday() {
    const set = new Set(state.days);
    let n = 0;
    let d = addDays(today(), -1);
    while (set.has(d)) { n++; d = addDays(d, -1); }
    return n;
  }
  // 指定日より前で、最後に遊んだ日
  function lastPlayDayBefore(day) {
    return state.days.filter(d => d < day).sort().pop() || null;
  }
  // その日に出題された単語
  function seenOn(day) {
    return Object.entries(state.cards)
      .filter(([, c]) => c.lastSeen === day)
      .map(([k]) => { const [sceneId, , wordId] = k.split(':'); return { sceneId, wordId }; })
      .filter((x, i, a) => a.findIndex(y => y.sceneId === x.sceneId && y.wordId === x.wordId) === i);
  }
  const needsGreeting = () => state.settings.greeting !== false && state.greetedOn !== today();
  function markGreeted() { state.greetedOn = today(); save(); }
  // 節目のスペシャルステッカーを渡す
  function claimMilestone(n) {
    if (state.milestones.includes(n)) return null;
    const sticker = EA.STICKERS[Math.floor(Math.random() * EA.STICKERS.length)];
    state.milestones.push(n);
    state.stickers.push(sticker);
    save();
    return sticker;
  }

  function setSetting(name, value) { state.settings[name] = value; save(); }
  function reset() { state = blank(); save(); }

  return {
    get state() { return state; },
    today, pickQuestions, record, levelStatus, unlockedLevel, checkUnlock, syncUnlocks,
    sessionsToday, canPlay, finishSession, weakWords, setSetting, reset, shuffle,
    logHandwriting, streakUntilYesterday, lastPlayDayBefore, seenOn, needsGreeting, markGreeted, claimMilestone
  };
})();

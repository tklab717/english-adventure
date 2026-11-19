// その日はじめて開いたときの「ミミのあいさつ」を組み立てる
// 返すもの: lines = [{ lang: 'en'|'ja', text, emoji?, sub?, pauseBefore?, sticker? }]
window.EA = window.EA || {};

EA.greeting = (() => {
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => (v[k] ?? ''));

  function findWord(sceneId, wordId) {
    const scene = EA.SCENES.find(s => s.id === sceneId);
    return scene ? scene.words.find(w => w.id === wordId) : null;
  }

  // replay = おうちのひと画面などから見直すとき（節目のごほうびは出さない）
  function build({ replay = false } = {}) {
    const P = EA.progress;
    const G = EA.GREETINGS;
    const st = P.state;
    const t = P.today();
    const v = { name: st.settings.childName, nameJa: st.settings.childNameJa };
    const lines = [];

    // 1. あいさつ（英語）
    const h = new Date().getHours();
    const hello = h < 11 ? G.hello.morning : h < 17 ? G.hello.day : G.hello.evening;
    lines.push({ lang: 'en', text: fill(hello, v) });

    // 2. 続けていることをほめる
    const playedBefore = st.days.filter(d => d < t);
    const streak = P.streakUntilYesterday();
    if (!playedBefore.length) lines.push({ lang: 'ja', text: fill(G.first, v) });
    else if (streak >= 1) lines.push({ lang: 'ja', text: fill(pick(G.streak), { ...v, n: streak + 1 }) });
    else lines.push({ lang: 'ja', text: fill(pick(G.comeback), v) });

    // 3. 節目ならスペシャルステッカー
    let milestone = null;
    if (!replay) {
      milestone = EA.MILESTONES.filter(n => playedBefore.length >= n && !st.milestones.includes(n)).pop() || null;
      if (milestone) lines.push({ lang: 'ja', text: fill(G.milestone, { ...v, n: milestone }), sticker: true });
    }

    // 4. 前回の言葉をふりかえる（絵を見せて → 少し待って → 英語で答え）
    const last = P.lastPlayDayBefore(t);
    const seen = last ? P.seenOn(last).map(x => findWord(x.sceneId, x.wordId)).filter(Boolean) : [];
    if (seen.length) {
      const w = pick(seen);
      lines.push({ lang: 'ja', text: G.recallAsk, emoji: w.emoji });
      lines.push({ lang: 'en', text: w.text, pauseBefore: 2000, audio: w.audio });
    }

    // 5. きょうのひとこと（日付で決まるので、その日は家族みんな同じフレーズ）
    const phrases = EA.SCENES.flatMap(s => s.phrases);
    if (phrases.length) {
      const dayIndex = Math.floor(Date.parse(t + 'T00:00:00Z') / 864e5);
      const p = phrases[dayIndex % phrases.length];
      lines.push({ lang: 'ja', text: G.phraseIntro });
      lines.push({ lang: 'en', text: p.text, emoji: p.emoji, sub: p.ja });
      lines.push({ lang: 'ja', text: G.phraseTry });
    }

    // 6. しめくくり
    lines.push({ lang: 'ja', text: pick(G.cheer) });

    return { lines, milestone };
  }

  return { build };
})();

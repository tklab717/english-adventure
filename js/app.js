// 画面の描画と遊びの進行
// 画面: home → levels（レベルえらび）→ game → result、および parentGate → parent
window.EA = window.EA || {};

(() => {
  const P = EA.progress;
  const S = EA.speech;
  const app = document.getElementById('app');

  let view = { name: 'home' };
  let game = null; // { scene, lv, questions, index, misses, firstTryCount, locked }

  const sceneById = id => EA.SCENES.find(s => s.id === id);
  const levelInfo = lv => EA.LEVELS.find(l => l.lv === lv);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function go(name, extra = {}) {
    view = Object.assign({ name }, extra);
    render();
  }

  // ---------- 画面 ----------
  function render() {
    const screens = { home, levels, game: gameScreen, result, parentGate, parent, greeting };
    app.innerHTML = screens[view.name]();
    app.scrollTop = 0;
    if (view.name === 'game') onQuestionShown();
  }

  function home() {
    const st = P.state;
    const flowers = st.days.slice(-14).map(() => '<span class="flower">🌷</span>').join('') || '<span class="hint">あそぶと おはなが さくよ</span>';
    const stickers = st.stickers.slice(-24).map(s => `<span class="sticker">${s}</span>`).join('') || '<span class="hint">まだ ないよ</span>';
    const scenes = EA.SCENES.map(s => `
      <button class="scene-card" data-action="open-scene" data-scene="${s.id}">
        <span class="scene-icon">${s.icon}</span>
        <span class="scene-en">${esc(s.title)}</span>
        <span class="scene-ja">${esc(s.titleJa)}</span>
      </button>`).join('');
    return `
      <header class="hero">
        <button class="mimi" data-action="replay-greeting" aria-label="ミミのあいさつ">🐰</button>
        <div class="bubble">Hello! いっしょに あそぼう！</div>
      </header>
      <section class="card">
        <h2>おはなばたけ <small>${st.days.length}にち</small></h2>
        <div class="row-wrap">${flowers}</div>
      </section>
      <section class="scenes">${scenes}</section>
      <section class="card">
        <h2>ステッカーちょう <small>${st.stickers.length}まい</small></h2>
        <div class="row-wrap">${stickers}</div>
      </section>
      <footer class="footer"><button class="link" data-action="parent-gate">おうちのひとへ</button></footer>`;
  }

  function levels() {
    const scene = sceneById(view.sceneId);
    const unlocked = P.unlockedLevel(scene.id);
    const items = EA.LEVELS.map(l => {
      const open = l.ready && l.lv <= unlocked;
      const status = P.levelStatus(scene, l.lv);
      const pct = Math.round(status.ratio * 100);
      const badge = !l.ready ? 'もうすぐ' : (open ? `${status.mastered}/${status.total}` : '🔒');
      return `
        <button class="level ${open ? '' : 'locked'} stage${l.stage}" data-action="${open ? 'start' : 'noop'}" data-lv="${l.lv}">
          <span class="lv">Lv${l.lv}</span>
          <span class="lv-name">${esc(l.name)}</span>
          <span class="lv-desc">${esc(l.desc)}</span>
          ${open ? `<span class="bar"><span style="width:${pct}%"></span></span>` : ''}
          <span class="badge">${badge}</span>
        </button>`;
    });
    const limitMsg = P.canPlay() ? '' : '<p class="notice">きょうは もう おしまい。また あした あそぼうね 🌙</p>';
    return `
      <div class="topbar"><button class="back" data-action="home">← もどる</button><h1>${scene.icon} ${esc(scene.titleJa)}</h1></div>
      ${limitMsg}
      <h2 class="stage-title">Stage 1 よめる</h2>
      <div class="levels">${items.slice(0, 4).join('')}</div>
      <h2 class="stage-title">Stage 2 かける</h2>
      <div class="levels">${items.slice(4, 8).join('')}</div>`;
  }

  function gameScreen() {
    const q = game.questions[game.index];
    const dots = game.questions.map((_, i) => `<span class="dot ${i < game.index ? 'done' : i === game.index ? 'now' : ''}"></span>`).join('');
    let prompt = '';
    if (game.lv === 1) {
      prompt = `<button class="speaker big" data-action="say">🔊</button><p class="ask">きいて えらぼう</p>`;
    } else if (game.lv === 2) {
      prompt = `<div class="picture">${q.word.emoji}</div><button class="speaker" data-action="say">🔊</button><p class="ask">はじめの もじは どれ？</p>`;
    } else {
      prompt = `<div class="word">${esc(q.word.text)}</div><p class="ask">よんで えらぼう</p>`;
    }
    const choices = q.choices.map((c, i) => `
      <button class="choice ${game.lv === 2 ? 'letter' : ''}" data-action="answer" data-i="${i}">${game.lv === 2 ? esc(c.label) : c.label}</button>`).join('');
    return `
      <div class="topbar"><button class="back" data-action="quit">✕</button><div class="dots">${dots}</div></div>
      <div class="prompt">${prompt}</div>
      <div class="choices">${choices}</div>
      <div class="mimi-small" id="mimi"><div class="mimi-bubble" id="mimi-bubble"></div>🐰</div>`;
  }

  function result() {
    const r = view.result;
    const stars = '⭐'.repeat(r.stars) + '<span class="dim">⭐</span>'.repeat(3 - r.stars);
    const unlock = r.unlocked ? `<p class="unlock">🎉 Lv${r.unlocked}「${esc(levelInfo(r.unlocked).name)}」が ひらいたよ！</p>` : '';
    const again = P.canPlay()
      ? `<button class="primary" data-action="start" data-lv="${r.lv}">もういっかい</button>`
      : '<p class="notice">きょうは ここまで。また あした！🌙</p>';
    return `
      <div class="result">
        <div class="stars">${stars}</div>
        <p class="praise">${r.stars === 3 ? 'Perfect!' : 'Great job!'}</p>
        <div class="got">ステッカー ゲット！<span class="sticker big">${r.sticker}</span></div>
        ${unlock}
        ${again}
        <button class="secondary" data-action="open-scene" data-scene="${r.sceneId}">レベルえらびへ</button>
      </div>`;
  }

  // ミミのあいさつ。iPad は最初のタップがないと音が出ないので、まず「おてがみ」をタップしてもらう
  function greeting() {
    if (!view.started) {
      return `
        <div class="greet">
          <div class="mimi-big">🐰</div>
          <button class="envelope" data-action="greet-start">
            <span class="env-icon">💌</span>
            <span class="env-title">ミミから メッセージ！</span>
            <span class="env-sub">タップしてね</span>
          </button>
        </div>`;
    }
    const lines = view.lines.map((l, i) => `
      <p class="gline ${l.lang}" data-i="${i}">
        ${l.emoji ? `<span class="g-emoji">${l.emoji}</span>` : ''}
        <span class="g-text">${esc(l.text)}</span>
        ${l.sub ? `<span class="g-sub">${esc(l.sub)}</span>` : ''}
        ${l.stickerEmoji ? `<span class="sticker big">${l.stickerEmoji}</span>` : ''}
      </p>`).join('');
    return `
      <div class="greet started">
        <div class="mimi-big" id="greet-mimi">🐰</div>
        <div class="greet-lines">${lines}</div>
        <button class="primary go" id="greet-go" data-action="greet-done">あそびにいく！</button>
        <button class="link skip" data-action="greet-done">とばす</button>
      </div>`;
  }

  let greetToken = 0;
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  function startGreeting() {
    const replay = !!view.replay;
    const g = EA.greeting.build({ replay });
    if (!replay) {
      P.markGreeted();
      if (g.milestone) {
        const line = g.lines.find(l => l.sticker);
        if (line) line.stickerEmoji = P.claimMilestone(g.milestone);
      }
    }
    view = { name: 'greeting', started: true, lines: g.lines, replay };
    render();
    runGreeting(g.lines); // クリック処理の中で最初の1行を話し始める（iOS の音声制限対策）
  }

  async function runGreeting(lines) {
    const my = ++greetToken;
    const mimi = () => document.getElementById('greet-mimi');
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (l.pauseBefore) { await sleep(l.pauseBefore); if (my !== greetToken) return; }
      const el = app.querySelector(`.gline[data-i="${i}"]`);
      el?.classList.add('show');
      el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      mimi()?.classList.add('talking');
      await S.speakLine(l);
      if (my !== greetToken) return;
      mimi()?.classList.remove('talking');
      await sleep(350);
    }
    document.getElementById('greet-go')?.classList.add('show');
  }

  function endGreeting() {
    greetToken++;
    S.stop();
    go('home');
  }

  function parentGate() {
    return `
      <div class="topbar"><button class="back" data-action="home">← もどる</button><h1>おうちのひとへ</h1></div>
      <div class="card gate">
        <p>${view.a} + ${view.b} = ?</p>
        <input id="gate-input" type="number" inputmode="numeric" autocomplete="off">
        <button class="primary" data-action="gate-check">ひらく</button>
      </div>`;
  }

  function parent() {
    const st = P.state;
    const rows = EA.SCENES.map(scene => EA.LEVELS.filter(l => l.ready).map(l => {
      const s = P.levelStatus(scene, l.lv);
      return `<tr><td>${esc(scene.titleJa)}</td><td>Lv${l.lv} ${esc(l.nameEn)}</td><td>${s.mastered} / ${s.total}</td></tr>`;
    }).join('')).join('');
    const weak = P.weakWords().map(w => {
      const word = (sceneById(w.sceneId)?.words || []).find(x => x.id === w.wordId);
      return `<li>${word ? word.emoji + ' ' + esc(word.text) : esc(w.wordId)}（Lv${w.lv}・${w.miss}回）</li>`;
    }).join('') || '<li>まだありません</li>';
    const phrases = P.shuffle(EA.SCENES.flatMap(s => s.phrases)).slice(0, 3)
      .map(p => `<li><b>${esc(p.text)}</b> — ${esc(p.ja)}</li>`).join('');
    const limitOptions = [1, 2, 3, 5].map(n => `<option value="${n}" ${st.settings.dailyLimit === n ? 'selected' : ''}>${n}回</option>`).join('');
    return `
      <div class="topbar"><button class="back" data-action="home">← もどる</button><h1>おうちのひとへ</h1></div>
      <section class="card">
        <h2>きょう</h2>
        <p>遊んだ回数：${P.sessionsToday()} / ${st.settings.dailyLimit}　続けた日数：${st.days.length}日</p>
      </section>
      <section class="card">
        <h2>おぼえた単語</h2>
        <p class="hint">一発正解2回で「おぼえた」。8割で次のレベルが開きます。</p>
        <table><tr><th>シーン</th><th>レベル</th><th>おぼえた</th></tr>${rows}</table>
      </section>
      <section class="card"><h2>苦手な単語 トップ5</h2><ul>${weak}</ul></section>
      <section class="card"><h2>今日おうちで使えるフレーズ</h2><ul>${phrases}</ul></section>
      <section class="card">
        <h2>設定</h2>
        <label>1日の上限 <select data-action="limit">${limitOptions}</select></label>
        <h3>ミミのあいさつ</h3>
        <label class="check"><input type="checkbox" data-action="set-greeting" ${st.settings.greeting !== false ? 'checked' : ''}> 1日のはじめにミミがあいさつする</label>
        <label>呼び名（英語） <input type="text" data-action="set-name" value="${esc(st.settings.childName)}"></label>
        <label>呼び名（日本語） <input type="text" data-action="set-name-ja" value="${esc(st.settings.childNameJa)}"></label>
        <p><button class="secondary small" data-action="replay-greeting">あいさつを見てみる</button></p>
        <p><button class="danger" data-action="reset">記録をリセット</button></p>
      </section>`;
  }

  // ---------- 遊びの進行 ----------
  function buildChoices(scene, lv, word) {
    if (lv === 2) {
      const correct = word.text[0];
      const pool = P.shuffle('abcdefghijklmnoprstuvw'.split('').filter(ch => ch !== correct));
      return P.shuffle([{ label: correct, ok: true }, { label: pool[0], ok: false }, { label: pool[1], ok: false }]);
    }
    const others = P.shuffle(scene.words.filter(w => w.id !== word.id)).slice(0, 2);
    return P.shuffle([{ label: word.emoji, ok: true }, ...others.map(w => ({ label: w.emoji, ok: false }))]);
  }

  function startGame(lv) {
    if (!P.canPlay()) { go('levels', { sceneId: view.sceneId || game?.scene.id }); return; }
    const scene = sceneById(view.sceneId || view.result?.sceneId);
    const words = P.pickQuestions(scene, lv);
    game = {
      scene, lv, index: 0, misses: 0, firstTryCount: 0, locked: false,
      questions: words.map(w => ({ word: w, choices: buildChoices(scene, lv, w) }))
    };
    go('game', { sceneId: scene.id });
  }

  function onQuestionShown() {
    // Lv1・Lv2 は自動で読み上げ。Lv3 は文字だけで読む（答えたあとに読み上げ）
    if (game.lv !== 3) setTimeout(() => S.say(game.questions[game.index].word), 350);
  }

  // ---------- ミミの声かけ ----------
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const wordLine = (w, rate) => ({ lang: 'en', text: w.text, audio: rate ? undefined : w.audio, rate });

  // 話している行をミミのふきだしに出す
  function showBubble(line) {
    const b = document.getElementById('mimi-bubble');
    if (!b) return;
    b.textContent = line.text;
    b.className = `mimi-bubble show ${line.lang}`;
    const m = document.getElementById('mimi');
    m?.classList.remove('talk'); void m?.offsetWidth; m?.classList.add('talk');
  }

  function cheerLines(q, misses) {
    const C = EA.CHEERS;
    const lines = [];
    if (misses === 1) {
      lines.push({ lang: 'ja', text: `${pick(C.wrong1)} ${C.hint[game.lv]}` });
      // Lv2 は単語をゆっくり言って、はじめの音を聞き取りやすくする
      if (game.lv === 1) lines.push(wordLine(q.word));
      if (game.lv === 2) lines.push(wordLine(q.word, 0.5));
    } else {
      lines.push({ lang: 'ja', text: pick(C.wrong2) });
      if (game.lv !== 3) lines.push(wordLine(q.word));
    }
    return lines;
  }

  function answer(btn) {
    if (game.locked) return;
    const q = game.questions[game.index];
    const choice = q.choices[Number(btn.dataset.i)];
    if (choice.ok) {
      game.locked = true;
      const firstTry = game.misses === 0;
      if (firstTry) game.firstTryCount++;
      P.record(game.scene.id, game.lv, q.word.id, firstTry);
      btn.classList.add('correct');
      document.getElementById('mimi')?.classList.add('jump');
      S.chime(true);
      // 1回で正解 → 英語でほめる／まちがえたあと正解 → あきらめなかったことをほめる
      const praise = firstTry
        ? { lang: 'en', text: pick(EA.CHEERS.correctFirst) }
        : { lang: 'ja', text: pick(EA.CHEERS.correctRetry) };
      const thisGame = game;
      const thisIndex = game.index;
      setTimeout(() => {
        S.speakSeq([praise, wordLine(q.word)], showBubble).then(() => {
          if (game === thisGame && game.index === thisIndex && view.name === 'game') setTimeout(next, 500);
        });
      }, 350);
    } else {
      game.misses++;
      btn.classList.add('wrong');
      btn.disabled = true;
      S.chime(false);
      // 2回まちがえたら正解を光らせる（必ず正解で終われるように）
      if (game.misses >= 2) {
        const i = q.choices.findIndex(c => c.ok);
        app.querySelector(`.choice[data-i="${i}"]`)?.classList.add('glow');
      }
      // 待っている間に正解をタップしていたら、はげましは言わない（ほめ言葉を優先）
      const misses = game.misses;
      const thisIndex = game.index;
      setTimeout(() => {
        if (!game.locked && game.index === thisIndex && game.misses === misses && view.name === 'game') {
          S.speakSeq(cheerLines(q, misses), showBubble);
        }
      }, 400);
    }
  }

  function next() {
    game.index++;
    game.misses = 0;
    game.locked = false;
    if (game.index < game.questions.length) { render(); return; }
    const total = game.questions.length;
    const stars = game.firstTryCount === total ? 3 : game.firstTryCount >= total * 0.6 ? 2 : 1;
    const sticker = P.finishSession();
    const unlocked = P.checkUnlock(game.scene, game.lv);
    S.tts(stars === 3 ? 'Perfect!' : 'Great job!', 0.9);
    go('result', { result: { sceneId: game.scene.id, lv: game.lv, stars, sticker, unlocked }, sceneId: game.scene.id });
  }

  // ---------- 操作 ----------
  app.addEventListener('click', e => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const a = btn.dataset.action;
    if (a === 'home') go('home');
    else if (a === 'open-scene') go('levels', { sceneId: btn.dataset.scene });
    else if (a === 'start') startGame(Number(btn.dataset.lv));
    else if (a === 'say') S.say(game.questions[game.index].word);
    else if (a === 'answer') answer(btn);
    else if (a === 'quit') { S.stop(); go('levels', { sceneId: game.scene.id }); }
    else if (a === 'parent-gate') go('parentGate', { a: 3 + Math.floor(Math.random() * 7), b: 4 + Math.floor(Math.random() * 6) });
    else if (a === 'gate-check') {
      const v = Number(document.getElementById('gate-input').value);
      if (v === view.a + view.b) go('parent'); else go('home');
    }
    else if (a === 'greet-start') startGreeting();
    else if (a === 'greet-done') endGreeting();
    else if (a === 'replay-greeting') go('greeting', { replay: true });
    else if (a === 'reset') {
      if (confirm('すべての記録を消します。よろしいですか？')) { P.reset(); go('parent'); }
    }
  });
  app.addEventListener('change', e => {
    const a = e.target.dataset.action;
    if (a === 'limit') P.setSetting('dailyLimit', Number(e.target.value));
    else if (a === 'set-greeting') P.setSetting('greeting', e.target.checked);
    else if (a === 'set-name') P.setSetting('childName', e.target.value.trim());
    else if (a === 'set-name-ja') P.setSetting('childNameJa', e.target.value.trim());
  });

  // その日はじめて開いたら、ミミのあいさつから
  if (P.needsGreeting()) view = { name: 'greeting' };
  render();
})();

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
    if (view.name !== 'game') app.scrollTop = 0;
    if (view.name === 'game') {
      if (modeOf(game.lv) === 'write') setupPad();
      if (game.shownIndex !== game.index) { game.shownIndex = game.index; onQuestionShown(); }
    }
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
    // すでにクリアしているレベルがあれば、ここで次のレベルを開く
    const justOpened = P.syncUnlocks(scene);
    const unlocked = P.unlockedLevel(scene.id);
    const items = EA.LEVELS.map(l => {
      const open = l.ready && l.lv <= unlocked;
      const status = P.levelStatus(scene, l.lv);
      const pct = Math.round(status.progress * 100);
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
      ${justOpened ? `<p class="unlock">🎉 Lv${justOpened}「${esc(levelInfo(justOpened).name)}」が ひらいたよ！</p>` : ''}
      ${limitMsg}
      <h2 class="stage-title">Stage 1 よめる</h2>
      <div class="levels">${items.slice(0, 4).join('')}</div>
      <h2 class="stage-title">Stage 2 かける</h2>
      <div class="levels">${items.slice(4, 8).join('')}</div>`;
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

  // かく練習の判定のようす（最近60回）。合格率が低い・よく落ちる文字があれば基準を見直す目安
  function handwritingSummary() {
    const log = P.state.handwritingLog || [];
    if (!log.length) return '';
    const rows = [5, 7].map(lv => {
      const xs = log.filter(x => x.lv === lv);
      if (!xs.length) return '';
      const ok = xs.filter(x => x.pass).length;
      return `<tr><td>Lv${lv} ${esc(levelInfo(lv).nameEn)}</td><td>${ok} / ${xs.length}（${Math.round(ok / xs.length * 100)}%）</td></tr>`;
    }).join('');
    const fails = {};
    log.filter(x => !x.pass).forEach(x => { fails[x.letter] = (fails[x.letter] || 0) + 1; });
    const top = Object.entries(fails).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([l, n]) => `${esc(l)}（${n}回）`).join('、') || 'なし';
    return `
      <section class="card">
        <h2>書く練習の判定（最近${log.length}回）</h2>
        <table><tr><th>レベル</th><th>合格</th></tr>${rows}</table>
        <p class="hint">判定に落ちやすい文字：${top}</p>
      </section>`;
  }

  function parent() {
    const st = P.state;
    const rows = EA.SCENES.map(scene => EA.LEVELS.filter(l => l.ready).map(l => {
      const s = P.levelStatus(scene, l.lv);
      return `<tr><td>${esc(scene.titleJa)}</td><td>Lv${l.lv} ${esc(l.nameEn)}</td><td>${s.mastered} / ${s.total}</td><td>${s.once}</td></tr>`;
    }).join('')).join('');
    const weak = P.weakWords().map(w => {
      const scene = sceneById(w.sceneId);
      const word = scene ? EA.itemsFor(scene, w.lv).find(x => x.id === w.wordId) : null;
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
        <h2>おぼえた単語・表現</h2>
        <p class="hint">一発正解2回で「おぼえた」（成功した単語は次の日以降に再出題）。8割で次のレベルが開きます。「あと1回」は1回できた数。Lv4は表現、ほかは単語の数です。</p>
        <table><tr><th>シーン</th><th>レベル</th><th>おぼえた</th><th>あと1回</th></tr>${rows}</table>
      </section>
      <section class="card"><h2>苦手な単語 トップ5</h2><ul>${weak}</ul></section>
      ${handwritingSummary()}
      <section class="card"><h2>今日おうちで使えるフレーズ</h2><ul>${phrases}</ul></section>
      <section class="card">
        <h2>設定</h2>
        <label>1日の上限 <select data-action="limit">${limitOptions}</select></label>
        <h3>なぞり書き（Lv5）</h3>
        <label>なぞる文字 <select data-action="set-trace-mode">
          <option value="first" ${st.settings.traceMode !== 'word' ? 'selected' : ''}>はじめの1文字（短い・1回3問）</option>
          <option value="word" ${st.settings.traceMode === 'word' ? 'selected' : ''}>単語ぜんぶ（長い・1回2問）</option>
        </select></label>
        <h3>ミミのあいさつ</h3>
        <label class="check"><input type="checkbox" data-action="set-greeting" ${st.settings.greeting !== false ? 'checked' : ''}> 1日のはじめにミミがあいさつする</label>
        <label>呼び名（英語） <input type="text" data-action="set-name" value="${esc(st.settings.childName)}"></label>
        <label>呼び名（日本語） <input type="text" data-action="set-name-ja" value="${esc(st.settings.childNameJa)}"></label>
        <p><button class="secondary small" data-action="replay-greeting">あいさつを見てみる</button></p>
        <p><button class="danger" data-action="reset">記録をリセット</button></p>
      </section>`;
  }

  // ---------- 遊びの進行 ----------
  // レベルごとの遊び方
  //   choice: 絵や文字を3つから選ぶ（Lv1〜4）
  //   write : 1文字ずつ書く（Lv5 なぞり書き・Lv7 見本なし）
  //   tiles : タイルを順に並べる（Lv6 文字・Lv8 ことば）
  const modeOf = lv => (lv <= 4 ? 'choice' : lv === 5 || lv === 7 ? 'write' : 'tiles');

  // その問題で読み上げるもの（Lv8 は文全体）
  const sayItem = q => (game.lv === 8 ? { text: q.text } : q.word);

  function gameScreen() {
    const q = game.questions[game.index];
    const mode = modeOf(game.lv);
    const dots = game.questions.map((_, i) => `<span class="dot ${i < game.index ? 'done' : i === game.index ? 'now' : ''}"></span>`).join('');
    let body = '';
    if (mode === 'choice') body = choiceBody(q);
    else if (mode === 'tiles') body = tilesBody(q);
    else body = writeBody(q);
    return `
      <div class="topbar"><button class="back" data-action="quit">✕</button><div class="dots">${dots}</div></div>
      ${body}
      <div class="mimi-small" id="mimi"><div class="mimi-bubble" id="mimi-bubble"></div>🐰</div>`;
  }

  function choiceBody(q) {
    let prompt = '';
    if (game.lv === 1) {
      prompt = `<button class="speaker big" data-action="say">🔊</button><p class="ask">きいて えらぼう</p>`;
    } else if (game.lv === 2) {
      prompt = `<div class="picture">${q.word.emoji}</div><button class="speaker" data-action="say">🔊</button><p class="ask">はじめの もじは どれ？</p>`;
    } else if (game.lv === 3) {
      prompt = `<div class="word">${esc(q.word.text)}</div><p class="ask">よんで えらぼう</p>`;
    } else {
      prompt = `<div class="sentence">${esc(q.word.text)}</div><p class="ask">よんで あう えを えらぼう</p>`;
    }
    const choices = q.choices.map((c, i) => `
      <button class="choice ${game.lv === 2 ? 'letter' : ''}" data-action="answer" data-i="${i}">${game.lv === 2 ? esc(c.label) : c.label}</button>`).join('');
    return `<div class="prompt">${prompt}</div><div class="choices">${choices}</div>`;
  }

  function tilesBody(q) {
    const words = game.lv === 8;
    const slots = q.tokens.map((t, i) => `<span class="slot ${words ? 'wordslot' : ''} ${i < q.filled ? 'filled' : ''} ${i === q.filled ? 'now' : ''}">${i < q.filled ? esc(t) : ''}</span>`).join('')
      + (words ? '<span class="period">.</span>' : '');
    const tiles = q.tiles.map((t, i) => `
      <button class="tile ${words ? 'wordtile' : ''} ${t.used ? 'used' : ''}" data-action="tile" data-i="${i}" ${t.used ? 'disabled' : ''}>${esc(t.text)}</button>`).join('');
    return `
      <div class="prompt compact">
        <div class="picture">${q.word.emoji}</div>
        <button class="speaker" data-action="say">🔊</button>
        <p class="ask">${words ? 'ことばを ならべて ぶんに しよう' : 'もじを ならべよう'}</p>
      </div>
      <div class="slots ${words ? 'words' : ''}">${slots}</div>
      <div class="tiles">${tiles}</div>`;
  }

  function writeBody(q) {
    const trace = game.lv === 5;
    // Lv5 は単語全体を見せる。Lv7 は書けた文字だけ見せる
    const letters = q.word.text.split('').map((ch, i) => {
      const cls = i < q.letterIndex ? 'done' : i === q.letterIndex ? 'now' : '';
      return `<span class="wslot ${cls}">${i < q.letterIndex || trace ? esc(ch) : ''}</span>`;
    }).join('');
    return `
      <div class="write-area">
        <div class="write-prompt">
          <div class="picture">${q.word.emoji}</div>
          <button class="speaker" data-action="say">🔊</button>
          <div class="wslots">${letters}</div>
          <p class="ask">${!trace ? 'きいて かこう' : q.endIndex === 1 ? 'はじめの もじを なぞろう' : 'うすい もじを なぞろう'}</p>
        </div>
        <div class="pad-wrap">
          <canvas id="pad" aria-label="もじを かく ところ"></canvas>
          <div class="pad-buttons">
            <button class="pad-btn clear" data-action="pad-clear">けす</button>
            <button class="pad-btn ok" data-action="pad-check">✓</button>
          </div>
        </div>
      </div>`;
  }

  // ---------- 問題づくり ----------
  function buildQuestion(scene, lv, item) {
    const mode = modeOf(lv);
    if (mode === 'choice') return { word: item, choices: buildChoices(scene, lv, item) };
    if (mode === 'write') {
      // Lv5 は初期設定で「はじめの1文字だけなぞる」（朝の短い時間でも終わるように）
      const firstOnly = lv === 5 && P.state.settings.traceMode !== 'word';
      return { word: item, letterIndex: 0, endIndex: firstOnly ? 1 : item.text.length, letterMisses: 0, strokes: [], rescued: false };
    }
    // tiles
    let tokens;
    if (lv === 6) tokens = item.text.split('');
    else tokens = pick(EA.SENTENCE_FRAMES)(item);
    const extra = [];
    if (lv === 6) {
      const pool = P.shuffle('abcdefghijklmnopqrstuvwxyz'.split('').filter(ch => !tokens.includes(ch)));
      extra.push(pool[0], pool[1]);
    } else {
      const other = P.shuffle(scene.words.filter(w => w.id !== item.id))[0];
      if (other) extra.push(other.text);
    }
    const tiles = P.shuffle([...tokens, ...extra]).map(text => ({ text, used: false }));
    const text = lv === 8 ? tokens.join(' ') + '.' : item.text;
    return { word: item, tokens, tiles, filled: 0, slotMisses: 0, text };
  }

  function buildChoices(scene, lv, item) {
    if (lv === 2) {
      const correct = item.text[0];
      const pool = P.shuffle('abcdefghijklmnoprstuvw'.split('').filter(ch => ch !== correct));
      return P.shuffle([{ label: correct, ok: true }, { label: pool[0], ok: false }, { label: pool[1], ok: false }]);
    }
    const others = P.shuffle(EA.itemsFor(scene, lv).filter(w => w.id !== item.id)).slice(0, 2);
    return P.shuffle([{ label: item.emoji, ok: true }, ...others.map(w => ({ label: w.emoji, ok: false }))]);
  }

  function startGame(lv) {
    if (!P.canPlay()) { go('levels', { sceneId: view.sceneId || game?.scene.id }); return; }
    const scene = sceneById(view.sceneId || view.result?.sceneId);
    const items = P.pickQuestions(scene, lv);
    game = {
      scene, lv, index: 0, misses: 0, firstTryCount: 0, locked: false, shownIndex: -1,
      questions: items.map(item => buildQuestion(scene, lv, item))
    };
    go('game', { sceneId: scene.id });
  }

  // 新しい問題を表示したとき（同じ問題の描き直しでは呼ばない）
  function onQuestionShown() {
    // Lv3・Lv4 は文字だけで読む（答えたあとに読み上げ）。ほかは自動で読み上げ
    if (game.lv === 3 || game.lv === 4) return;
    const q = game.questions[game.index];
    setTimeout(() => S.speakSeq([{ lang: 'en', text: sayItem(q).text, audio: sayItem(q).audio }], showBubbleEn), 350);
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
  // 問題の読み上げはふきだしに出さない（答えが見えてしまうため）
  const showBubbleEn = () => {};

  // まちがえたときの声かけ（choice・tiles 共通）
  function cheerLines(q, misses) {
    const C = EA.CHEERS;
    const lv = game.lv;
    const lines = [];
    if (misses === 1) {
      lines.push({ lang: 'ja', text: `${pick(C.wrong1)} ${C.hint[lv]}` });
      if (lv === 1) lines.push(wordLine(q.word));
      if (lv === 2 || lv === 6) lines.push(wordLine(q.word, 0.5));   // ゆっくり言って音を聞き取りやすく
      if (lv === 8) lines.push({ lang: 'en', text: q.text, rate: 0.6 });
    } else {
      lines.push({ lang: 'ja', text: pick(modeOf(lv) === 'tiles' ? C.tileGlow : C.wrong2) });
      if (lv === 1 || lv === 2 || lv === 6) lines.push(wordLine(q.word));
      if (lv === 4) lines.push(wordLine(q.word, 0.7));   // Lv4 は2回目で文を読んであげる
      if (lv === 8) lines.push({ lang: 'en', text: q.text });
    }
    return lines;
  }

  // 少し待ってから声かけ。その間に正解していたら言わない（ほめ言葉を優先）
  function cheerLater(q) {
    const misses = game.misses;
    const thisIndex = game.index;
    setTimeout(() => {
      if (!game.locked && game.index === thisIndex && game.misses === misses && view.name === 'game') {
        S.speakSeq(cheerLines(q, q.slotMisses || misses), showBubble);
      }
    }, 400);
  }

  // 問題をクリアしたとき（全モード共通）：ほめる → 読み上げ → 次へ
  function finishQuestion(q) {
    game.locked = true;
    // かくレベルは文字数が多いので「1文字につき1回までのやり直しはOK」。
    // 2回目も合格せず、がんばりを認めて先へ進めた文字があったときだけ「まちがえた」扱い
    const firstTry = modeOf(game.lv) === 'write' ? !q.rescued : game.misses === 0;
    if (firstTry) game.firstTryCount++;
    P.record(game.scene.id, game.lv, q.word.id, firstTry);
    document.getElementById('mimi')?.classList.add('jump');
    S.chime(true);
    // 1回で正解 → 英語でほめる／まちがえたあと正解 → あきらめなかったことをほめる
    const praise = firstTry
      ? { lang: 'en', text: pick(EA.CHEERS.correctFirst) }
      : { lang: 'ja', text: pick(EA.CHEERS.correctRetry) };
    const say = game.lv === 8 ? { lang: 'en', text: q.text } : wordLine(q.word);
    const thisGame = game;
    const thisIndex = game.index;
    setTimeout(() => {
      S.speakSeq([praise, say], showBubble).then(() => {
        if (game === thisGame && game.index === thisIndex && view.name === 'game') setTimeout(next, 500);
      });
    }, 350);
  }

  // ---------- choice（Lv1〜4） ----------
  function answer(btn) {
    if (game.locked) return;
    const q = game.questions[game.index];
    const choice = q.choices[Number(btn.dataset.i)];
    if (choice.ok) {
      btn.classList.add('correct');
      finishQuestion(q);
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
      cheerLater(q);
    }
  }

  // ---------- tiles（Lv6・Lv8） ----------
  function tapTile(btn) {
    if (game.locked) return;
    const q = game.questions[game.index];
    const tile = q.tiles[Number(btn.dataset.i)];
    if (!tile || tile.used) return;
    if (tile.text === q.tokens[q.filled]) {
      tile.used = true;
      q.filled++;
      q.slotMisses = 0;
      render();
      if (q.filled === q.tokens.length) { finishQuestion(q); return; }
      // 1つ置くごとに、その文字（Lv6 はアルファベットの名前）や単語を読む
      S.speakSeq([{ lang: 'en', text: game.lv === 6 ? tile.text.toUpperCase() : tile.text }], () => {});
    } else {
      game.misses++;
      q.slotMisses++;
      btn.classList.remove('wrong'); void btn.offsetWidth; btn.classList.add('wrong');
      S.chime(false);
      if (q.slotMisses >= 2) {
        const i = q.tiles.findIndex(t => !t.used && t.text === q.tokens[q.filled]);
        app.querySelector(`.tile[data-i="${i}"]`)?.classList.add('glow');
      }
      cheerLater(q);
    }
  }

  // ---------- write（Lv5・Lv7） ----------
  let pad = null; // { canvas, ctx, size, lineWidth }
  let autoTimer = null;
  const AUTO_CHECK_MS = 450;   // 指を離してから自動で判定するまでの時間（続けて書く画数のための待ち）
  const AUTO_HINT_STROKES = 4; // この画数を書いても合格しなければ、自動でヒントを出す

  function setupPad() {
    const canvas = document.getElementById('pad');
    if (!canvas) { pad = null; return; }
    const size = Math.max(240, Math.min(380, app.clientWidth - 48, window.innerHeight - 330));
    const dpr = window.devicePixelRatio || 1;
    canvas.style.width = canvas.style.height = size + 'px';
    canvas.width = canvas.height = Math.round(size * dpr);
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    pad = { canvas, ctx, size, lineWidth: Math.round(size * 0.065) };
    const q = game.questions[game.index];
    let drawing = null;
    const pos = e => {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) * size / r.width, y: (e.clientY - r.top) * size / r.height };
    };
    canvas.addEventListener('pointerdown', e => {
      if (game.locked) return;
      e.preventDefault();
      clearTimeout(autoTimer);
      canvas.setPointerCapture(e.pointerId);
      drawing = [pos(e)];
      q.strokes.push(drawing);
      drawPad();
    });
    canvas.addEventListener('pointermove', e => {
      if (!drawing) return;
      e.preventDefault();
      drawing.push(pos(e));
      drawPad();
    });
    // 指を離したら少し待って自動判定（✓ を押さなくても、書けたら次の文字へ進む）
    const end = () => {
      if (!drawing) return;
      drawing = null;
      clearTimeout(autoTimer);
      autoTimer = setTimeout(autoCheck, AUTO_CHECK_MS);
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    drawPad();
  }

  function drawPad() {
    if (!pad) return;
    const q = game.questions[game.index];
    const H = EA.handwriting;
    const { ctx, size } = pad;
    ctx.clearRect(0, 0, size, size);
    H.drawLines(ctx, size);
    // Lv5 はいつもお手本を表示。Lv7 は1回まちがえたら表示
    const letter = q.word.text[q.letterIndex];
    if (game.lv === 5 || q.letterMisses > 0) H.drawLetter(ctx, letter, size, '#f6d3df');
    H.drawStrokes(ctx, q.strokes, pad.lineWidth, '#4a3540');
  }

  function padClear() {
    const q = game.questions[game.index];
    q.strokes = [];
    drawPad();
  }

  // 自動判定：合格なら次の文字へ。合格しないうちは待つ（まちがいには数えない）
  // ただし何画も書いて合格しないときは、✓ を押したのと同じ扱いでヒントを出す
  function autoCheck() {
    if (game.locked || !pad || view.name !== 'game') return;
    const q = game.questions[game.index];
    if (!q.strokes || !q.strokes.length) return;
    const letter = q.word.text[q.letterIndex];
    const res = EA.handwriting.judge(letter, q.strokes, pad.size, pad.lineWidth, game.lv === 5 ? 'trace' : 'free');
    if (res.pass) { logJudge(letter, res); acceptLetter(q); }
    else if (q.strokes.length >= AUTO_HINT_STROKES) padCheck();
  }

  function logJudge(letter, res) {
    P.logHandwriting({ lv: game.lv, letter, pass: res.pass, r: Math.round(res.recall * 100) / 100, p: Math.round(res.precision * 100) / 100 });
  }

  function padCheck() {
    clearTimeout(autoTimer);
    if (game.locked || !pad) return;
    const q = game.questions[game.index];
    if (!q.strokes.length) { S.speakSeq([{ lang: 'ja', text: EA.CHEERS.write.empty }], showBubble); return; }
    const letter = q.word.text[q.letterIndex];
    const res = EA.handwriting.judge(letter, q.strokes, pad.size, pad.lineWidth, game.lv === 5 ? 'trace' : 'free');
    logJudge(letter, res);
    if (res.pass) { acceptLetter(q); return; }
    game.misses++;
    q.letterMisses++;
    S.chime(false);
    if (q.letterMisses >= 2) {
      // 2回めでも形が合わなければ、がんばりを認めて次の文字へ（必ず先へ進める）
      q.rescued = true;
      acceptLetter(q, [{ lang: 'ja', text: pick(EA.CHEERS.write.accept) }]);
      return;
    }
    q.strokes = [];
    drawPad();
    const hint = game.lv === 5 ? EA.CHEERS.write.retry5 : EA.CHEERS.write.retry7;
    S.speakSeq([{ lang: 'ja', text: `${pick(EA.CHEERS.wrong1)} ${hint}` }], showBubble);
  }

  // 1文字書けた → すぐ次の文字へ（読み上げの終わりは待たない）。最後の文字なら問題クリア
  // lines = 2回目の不合格で先へ進むときの、はげましのことば
  function acceptLetter(q, lines = []) {
    clearTimeout(autoTimer);
    const letter = q.word.text[q.letterIndex];
    q.letterIndex++;
    q.letterMisses = 0;
    q.strokes = [];
    if (q.letterIndex >= q.endIndex) {
      render();
      finishQuestion(q);
      return;
    }
    S.chime(true);
    game.locked = true;
    // 書けた文字の名前（エー、ビー…）だけ言う。はげましがあるときはその後に
    S.speakSeq([{ lang: 'en', text: letter.toUpperCase() }, ...lines], showBubble);
    const thisGame = game;
    setTimeout(() => {
      if (view.name !== 'game' || game !== thisGame) return;
      game.locked = false;
      render();
    }, 550);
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
    else if (a === 'say') S.say(sayItem(game.questions[game.index]));
    else if (a === 'answer') answer(btn);
    else if (a === 'tile') tapTile(btn);
    else if (a === 'pad-clear') padClear();
    else if (a === 'pad-check') padCheck();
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
    else if (a === 'set-trace-mode') P.setSetting('traceMode', e.target.value);
    else if (a === 'set-name') P.setSetting('childName', e.target.value.trim());
    else if (a === 'set-name-ja') P.setSetting('childNameJa', e.target.value.trim());
  });

  // その日はじめて開いたら、ミミのあいさつから
  if (P.needsGreeting()) view = { name: 'greeting' };
  render();
})();

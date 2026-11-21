// 音声：音声ファイルがあればそれを再生、なければブラウザの音声合成（英語）で読み上げる
window.EA = window.EA || {};

EA.speech = (() => {
  let voice = null;
  let jaVoice = null;
  let audioCtx = null;

  function pickVoice() {
    if (!('speechSynthesis' in window)) return;
    const all = speechSynthesis.getVoices();
    const voices = all.filter(v => /^en(-|_)/i.test(v.lang));
    // iPad では Samantha が自然。なければ en-US → 任意の英語
    voice = voices.find(v => /samantha/i.test(v.name))
         || voices.find(v => /en[-_]US/i.test(v.lang))
         || voices[0] || null;
    // 日本語（ミミの声）。iPad では Kyoko / O-ren など
    const ja = all.filter(v => /^ja(-|_)/i.test(v.lang));
    jaVoice = ja.find(v => /kyoko/i.test(v.name)) || ja[0] || null;
  }
  if ('speechSynthesis' in window) {
    pickVoice();
    speechSynthesis.onvoiceschanged = pickVoice;
  }

  function tts(text, rate = 0.8) {
    if (!('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    if (voice) u.voice = voice;
    u.rate = rate;
    u.pitch = 1.1;
    speechSynthesis.speak(u);
  }

  // item: { text, audio? }
  function say(item, rate) {
    if (item.audio) {
      const a = new Audio('assets/audio/' + item.audio);
      a.play().catch(() => tts(item.text, rate));
    } else {
      tts(item.text, rate);
    }
  }

  // 正解・不正解の効果音（WebAudio で生成。音声ファイル不要）
  function chime(ok) {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const notes = ok ? [784, 988, 1319] : [330, 262];
      notes.forEach((f, i) => {
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.type = 'sine';
        o.frequency.value = f;
        const t = audioCtx.currentTime + i * 0.11;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
        o.connect(g).connect(audioCtx.destination);
        o.start(t);
        o.stop(t + 0.3);
      });
    } catch (e) { /* 効果音は無くても進行できる */ }
  }

  // 1行を読み上げ、読み終わったら解決する Promise を返す（あいさつ用）
  // lang: 'en' | 'ja'。音声合成が無い・止まった場合も時間で先へ進む
  function speakLine(line) {
    return new Promise(resolve => {
      const fallbackMs = Math.max(2500, line.text.length * (line.lang === 'ja' ? 180 : 110));
      let done = false;
      const finish = () => { if (!done) { done = true; resolve(); } };
      setTimeout(finish, fallbackMs + 4000);

      if (line.lang === 'en' && line.audio) {
        const a = new Audio('assets/audio/' + line.audio);
        a.onended = finish;
        a.play().catch(() => speakTts());
        return;
      }
      speakTts();

      function speakTts() {
        if (!('speechSynthesis' in window)) { setTimeout(finish, fallbackMs); return; }
        const u = new SpeechSynthesisUtterance(line.text);
        if (line.lang === 'ja') {
          u.lang = 'ja-JP';
          if (jaVoice) u.voice = jaVoice;
          u.rate = 1.0;
          u.pitch = 1.3;   // ミミらしく少し高め
        } else {
          u.lang = 'en-US';
          if (voice) u.voice = voice;
          u.rate = line.rate || 0.85;
          u.pitch = 1.1;
        }
        u.onend = finish;
        u.onerror = finish;
        speechSynthesis.speak(u);
      }
    });
  }

  // 複数行を順番に話す。新しい speakSeq や stop() が呼ばれたら途中でやめる
  // 最後まで話せたら true を返す。onLine は各行を話し始めるときに呼ばれる（ふきだし表示用）
  let seqToken = 0;
  async function speakSeq(lines, onLine) {
    const my = ++seqToken;
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    for (const l of lines) {
      if (my !== seqToken) return false;
      if (onLine) onLine(l);
      await speakLine(l);
    }
    return my === seqToken;
  }

  function stop() {
    seqToken++;
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  }

  return { say, tts, chime, speakLine, speakSeq, stop };
})();

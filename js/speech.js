// 音声：音声ファイルがあればそれを再生、なければブラウザの音声合成（英語）で読み上げる
window.EA = window.EA || {};

EA.speech = (() => {
  let voice = null;
  let audioCtx = null;

  function pickVoice() {
    if (!('speechSynthesis' in window)) return;
    const voices = speechSynthesis.getVoices().filter(v => /^en(-|_)/i.test(v.lang));
    // iPad では Samantha が自然。なければ en-US → 任意の英語
    voice = voices.find(v => /samantha/i.test(v.name))
         || voices.find(v => /en[-_]US/i.test(v.lang))
         || voices[0] || null;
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

  return { say, tts, chime };
})();

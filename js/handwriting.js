// 手書きの判定（Lv5 なぞり書き・Lv7 単語を書く）
// 考え方：お手本の文字と、子どもが書いた線を、それぞれ「はみ出しを切り取って同じ大きさの方眼」にそろえ、
//   線の太さの違いを消すため1マス幅の骨組みにしてから、
//   recall    = お手本の骨組みのうち、書いた線が近くを通っている割合（書きもれが少ないか）
//   precision = 書いた線のうち、お手本の近くにある割合（関係ない線が少ないか）
// の両方が基準を超えたら合格。5歳向けなので基準はゆるめ（形がだいたい合っていれば○）。
window.EA = window.EA || {};

EA.handwriting = (() => {
  const N = 32;          // 比較に使う方眼のマス数
  let NEAR = 2;          // 「近く」とみなすマス数
  const FONT = '"Arial Rounded MT Bold", "Hiragino Maru Gothic ProN", Arial, sans-serif';
  // 基準は、ゆがませた文字・ずらしてなぞった線で調整した値。実際の手書きで様子を見て調整する
  // - なぞり：お手本から ±14px ずれて途切れもある雑ななぞりで約83%合格、でたらめな線は約2%
  //   （以前の 0.85 / 0.7 は雑ななぞりが約56%しか合格せず、子どもには厳しすぎた）
  // - 見本なし：同じ文字は約95%合格、ちがう文字の合格は約7%
  const PASS = {
    trace: { recall: 0.75, precision: 0.6 },
    free:  { recall: 0.8, precision: 0.65 }
  };

  // お手本の文字を描く（ガイド表示と判定の両方で同じ位置・大きさ）
  function drawLetter(ctx, letter, size, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.font = `${Math.round(size * 0.72)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(letter, size / 2, size * 0.7);
    ctx.restore();
  }

  // 4線ノートのような補助線（ベースライン・真ん中の線）
  function drawLines(ctx, size) {
    ctx.save();
    ctx.strokeStyle = '#f2c9d6';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    for (const y of [0.22, 0.46]) {
      ctx.beginPath(); ctx.moveTo(size * 0.06, size * y); ctx.lineTo(size * 0.94, size * y); ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.strokeStyle = '#e8a5bb';
    ctx.beginPath(); ctx.moveTo(size * 0.06, size * 0.7); ctx.lineTo(size * 0.94, size * 0.7); ctx.stroke();
    ctx.restore();
  }

  function drawStrokes(ctx, strokes, lineWidth, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const s of strokes) {
      if (s.length === 1) {
        ctx.beginPath(); ctx.arc(s[0].x, s[0].y, lineWidth / 2, 0, Math.PI * 2); ctx.fill();
        continue;
      }
      ctx.beginPath();
      ctx.moveTo(s[0].x, s[0].y);
      for (const p of s.slice(1)) ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function offscreen(size) {
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    return c;
  }

  // キャンバスの絵 → 切り取って M×M の方眼にそろえる（縦横比は保つ）
  function toGrid(canvas, M = N) {
    const { width: w, height: h } = canvas;
    const data = canvas.getContext('2d').getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 40) {
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    if (x1 < 0) return null;
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    const scale = (M - 2) / Math.max(bw, bh);
    const ox = (M - bw * scale) / 2, oy = (M - bh * scale) / 2;
    const grid = new Uint8Array(M * M);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (data[(y * w + x) * 4 + 3] > 40) {
        const gx = Math.min(M - 1, Math.floor((x - x0) * scale + ox));
        const gy = Math.min(M - 1, Math.floor((y - y0) * scale + oy));
        grid[gy * M + gx] = 1;
      }
    }
    return { grid, bw, bh, M };
  }

  // 太さの違いを消すため、線を細い「骨組み」にする（Zhang-Suen 細線化、斜め線が消えないよう改良版）
  function thin(grid, M) {
    const g = grid.slice();
    const at = (x, y) => (x >= 0 && y >= 0 && x < M && y < M ? g[y * M + x] : 0);
    let changed = true;
    while (changed) {
      changed = false;
      for (const step of [0, 1]) {
        const del = [];
        for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
          if (!g[y * M + x]) continue;
          const n = [at(x, y - 1), at(x + 1, y - 1), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1), at(x - 1, y + 1), at(x - 1, y), at(x - 1, y - 1)];
          const b = n.reduce((a, v) => a + v, 0);
          if (b < 3 || b > 6) continue;   // 3以上にすると斜めの線が消えない（Lü-Wang の改良）
          let a = 0;
          for (let i = 0; i < 8; i++) if (!n[i] && n[(i + 1) % 8]) a++;
          if (a !== 1) continue;
          if (step === 0 ? (n[0] && n[2] && n[4]) || (n[2] && n[4] && n[6]) : (n[0] && n[2] && n[6]) || (n[0] && n[4] && n[6])) continue;
          del.push(y * M + x);
        }
        if (del.length) { changed = true; for (const i of del) g[i] = 0; }
      }
    }
    return g;
  }

  // 細かい方眼で骨組みにしてから、比較用の N×N に縮める
  function shapeGrid(canvas) {
    const fine = toGrid(canvas, N * 2);
    if (!fine) return null;
    const sk = thin(fine.grid, fine.M);
    const grid = new Uint8Array(N * N);
    for (let y = 0; y < fine.M; y++) for (let x = 0; x < fine.M; x++) {
      if (sk[y * fine.M + x]) grid[(y >> 1) * N + (x >> 1)] = 1;
    }
    return { grid, bw: fine.bw, bh: fine.bh };
  }

  // a のマスのうち、b のマスが近くにある割合
  function nearRatio(a, b) {
    let total = 0, hit = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (!a[y * N + x]) continue;
      total++;
      search:
      for (let dy = -NEAR; dy <= NEAR; dy++) for (let dx = -NEAR; dx <= NEAR; dx++) {
        const yy = y + dy, xx = x + dx;
        if (yy >= 0 && yy < N && xx >= 0 && xx < N && b[yy * N + xx]) { hit++; break search; }
      }
    }
    return total ? hit / total : 0;
  }

  function templateGrid(letter, size) {
    const c = offscreen(size);
    drawLetter(c.getContext('2d'), letter, size, '#000');
    return shapeGrid(c);
  }

  function inkGrid(strokes, size, lineWidth) {
    const c = offscreen(size);
    drawStrokes(c.getContext('2d'), strokes, lineWidth, '#000');
    return shapeGrid(c);
  }

  // 判定。mode: 'trace'（なぞり）| 'free'（見本なし）
  function judge(letter, strokes, size, lineWidth, mode) {
    const t = templateGrid(letter, size);
    const u = inkGrid(strokes, size, lineWidth);
    if (!t || !u) return { pass: false, recall: 0, precision: 0 };
    // 小さすぎる書き込み（点をちょんと押しただけ等）は不合格。ただし i の点などのため、お手本も小さい場合は許す
    if (Math.max(u.bw, u.bh) < Math.max(t.bw, t.bh) * 0.35) return { pass: false, recall: 0, precision: 0 };
    const recall = nearRatio(t.grid, u.grid);
    const precision = nearRatio(u.grid, t.grid);
    const th = PASS[mode] || PASS.free;
    return { pass: recall >= th.recall && precision >= th.precision, recall, precision };
  }

  return { setNear: v => { NEAR = v; }, setPass: (m, r, p) => { PASS[m] = { recall: r, precision: p }; }, drawLetter, drawLines, drawStrokes, judge, templateGrid, shapeGrid, nearRatio, N };
})();

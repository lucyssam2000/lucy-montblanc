/* =========================================================
   🎁 알프스 크리스마스 마켓 — market.js  (v1.2)
   깊은 초록 선물 상자를 2×2 · 3×3 · 4×4 칸으로 골라
   수채화 크리스마스 선물 10종을 쏙쏙 담고(다시 누르면 쏙 빼기 · 바꿔 담기)
   타탄 리본(레드·그린·골드)으로 예쁘게 포장!
   v1.2 — 선물 상자 무대를 훨씬 크게(900×840) + 톡 눌러 담기 & 끌어다 놓기(Drag&Drop) 둘 다 +
          배경 전구·촛불 웜라이트 반짝반짝
   ========================================================= */
(function(){
  'use strict';
  const LP = window.LP;
  const W = 900, H = 840;

  const ITEMS = [
    { id: 'ginger',   name: '진저맨',     src: 'assets/shop-ginger.webp' },
    { id: 'ornament', name: '오너먼트',   src: 'assets/shop-ornament.webp' },
    { id: 'bell',     name: '골드 벨',    src: 'assets/shop-bell.webp' },
    { id: 'candy',    name: '캔디',       src: 'assets/shop-candy.webp' },
    { id: 'globe',    name: '스노우볼',   src: 'assets/shop-globe.webp' },
    { id: 'wreath',   name: '미니 리스',  src: 'assets/shop-wreath.webp' },
    { id: 'stocking', name: '산타 양말',  src: 'assets/shop-stocking.webp' },
    { id: 'cookie',   name: '눈꽃 쿠키',  src: 'assets/shop-cookie.webp' },
    { id: 'chocotree',name: '초코 트리',  src: 'assets/shop-chocotree.webp' },
    { id: 'mitten',   name: '니트 장갑',  src: 'assets/shop-mitten.webp' }
  ];
  const BY_ID = {};
  ITEMS.forEach(it => { BY_ID[it.id] = it; });

  const RIBBONS = {
    red:   { base: '#c0342b', dark: '#7a1a15', line: '#f2c14e', line2: '#2f6b4a', bow: '#d64238' },
    green: { base: '#2f6b4a', dark: '#163a27', line: '#f2c14e', line2: '#c0342b', bow: '#3a7d57' },
    gold:  { base: '#d9a23e', dark: '#96661b', line: '#fff1c2', line2: '#b62f27', bow: '#e8b552' }
  };
  const LEVELS = { 2: { n: 2, gap: 14 }, 3: { n: 3, gap: 10 }, 4: { n: 4, gap: 8 } };
  // v1.2 — 캔버스를 900×780으로 키우고 상자를 가득 채워 훨씬 크게!
  const BOX = { x: 122, w: 656, y: 150, h: 656, lidH: 66, pad: 26 };
  const LID_OPEN_Y = 20;
  const LID_CLOSED_Y = BOX.y - BOX.lidH + 14; // 98
  const RIBBON_W = 86;
  const HRIBBON_Y = BOX.y + BOX.h * 0.42;     // 425.5

  // 배경 room-market.webp(756×1344)의 전구·랜턴·촛불 좌표 (%)
  const BULBS = [
    [8.7,19.2,26],[20.4,30.6,22],[31.1,20.5,24],[34.9,22.7,20],[41.9,23.7,22],[46.3,24.1,26],
    [52.1,23.7,22],[58.6,21.1,22],[62.0,20.5,20],[68.9,18.8,20],[74.2,20.6,22],[78.6,21.5,24],
    [81.2,20.3,22],[85.6,18.9,20],[90.1,20.3,22],[95.8,17.6,24],
    [17.7,30.4,34],[45.5,36.4,30],[88.9,27.8,30],[65.1,48.4,26],[85.3,48.1,26],[80.0,50.4,20],
    [81.2,52.8,24],[81.9,54.2,22],
    [18.0,65.1,26],[22.2,64.3,22],[24.3,63.9,20],[49.7,65.0,22],[52.2,70.2,20],[47.0,72.9,22],
    [61.8,64.0,20],[64.7,65.8,22],[68.4,71.9,20],[78.2,72.5,22],[84.1,74.4,22],[86.4,71.9,24],
    [92.5,73.8,24],[96.4,76.3,24],[11.2,75.6,22],[9.7,76.3,22]
  ];

  const S = {
    active: false, level: 3, n: 3, gap: 10,
    grid: [], selected: null, ribbon: 'red', wrapped: false, wrapAnim: null,
    wiggleStart: 0, cellAnim: {}, placed: 0,
    dragId: null, dropIdx: -1
  };

  let canvas, ctx, bgImg = null, fxEl, rafId = 0;
  let paperImg = null;
  const bowImgs = {}, bandImgs = {};
  let el = {};
  const imgs = {};
  let dragState = null, ghostEl = null;

  function rr(c, x, y, w, h, r){
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function now(){ return performance.now(); }
  function seeded(seed){ let s = seed; return function(){ s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  function drawCover(c, img, dx, dy, dw, dh, info){
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    if(!iw || !ih) return;
    const s = Math.max(dw / iw, dh / ih);
    const sw = Math.min(iw, dw / s), sh = Math.min(ih, dh / s);
    if(info){ info.sx = (iw - sw) / 2; info.sy = (ih - sh) / 2; info.s = s; info.dx = dx; info.dy = dy; }
    c.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, dx, dy, dw, dh);
  }

  /* ---------- 칸 배치 계산 ---------- */
  function metrics(){
    const n = S.n, gap = S.gap;
    const innerW = BOX.w - BOX.pad * 2, innerH = BOX.h - BOX.pad * 2;
    const cw = (innerW - gap * (n - 1)) / n;
    const ch = (innerH - gap * (n - 1)) / n;
    return { n: n, gap: gap, cw: cw, ch: ch, gx: BOX.x + BOX.pad, gy: BOX.y + BOX.pad };
  }
  function slotRect(i){
    const m = metrics();
    const col = i % m.n, row = Math.floor(i / m.n);
    const x = m.gx + col * (m.cw + m.gap), y = m.gy + row * (m.ch + m.gap);
    return { x: x, y: y, w: m.cw, h: m.ch, cx: x + m.cw / 2, cy: y + m.ch / 2 };
  }
  function slotAt(px, py){
    const m = metrics();
    if(px < m.gx - 4 || py < m.gy - 4 || px > m.gx + BOX.w - BOX.pad * 2 + 4 || py > m.gy + BOX.h - BOX.pad * 2 + 4) return -1;
    for(let i = 0; i < m.n * m.n; i++){
      const r = slotRect(i);
      if(px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return i;
    }
    return -1;
  }
  function drawItem(id, cx, cy, maxW, maxH, scale, rot){
    const im = imgs[id]; if(!im) return;
    const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
    if(!iw || !ih) return;
    const s = Math.min(maxW / iw, maxH / ih) * (scale || 1);
    const dw = iw * s, dh = ih * s;
    ctx.save();
    ctx.translate(cx, cy);
    if(rot) ctx.rotate(rot);
    ctx.shadowColor = 'rgba(6,18,12,.45)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
    ctx.drawImage(im, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
  }

  /* ---------- v1.3 수채화 리본 띠 · 손그림 수채화 리본 활 ---------- */
  function drawBand(x, y, w, h, horizontal, col, R){
    const im = bandImgs[col];
    if(!im){ tartanBand(x, y, w, h, horizontal, R); return; }
    ctx.save();
    rr(ctx, x, y, w, h, 4); ctx.clip();
    if(horizontal){
      ctx.drawImage(im, x, y, w, h);
    } else {
      ctx.save();
      ctx.translate(x + w / 2, y + h / 2);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(im, -h / 2, -w / 2, h, w);
      ctx.restore();
    }
    // 띠 가장지 엣지 음영 — 상자 위에 살짝 띄워진 듯
    const eg = horizontal ? ctx.createLinearGradient(0, y, 0, y + h) : ctx.createLinearGradient(x, 0, x + w, 0);
    eg.addColorStop(0, 'rgba(0,0,0,.26)'); eg.addColorStop(0.12, 'rgba(0,0,0,0)'); eg.addColorStop(0.88, 'rgba(0,0,0,0)'); eg.addColorStop(1, 'rgba(0,0,0,.26)');
    ctx.fillStyle = eg; ctx.fillRect(x, y, w, h);
    ctx.restore();
  }
  function drawBowImage(cx, cy, col, k, R){
    const im = bowImgs[col];
    if(!im){ drawBow(cx, cy, R, k < 1 ? 0.55 + k * 0.7 : 1.22); return; }
    const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
    if(!iw || !ih) return;
    const sc = k < 1 ? 0.45 + k * 0.62 : 1.0;
    const w = 268 * sc, h = w * ih / iw;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.shadowColor = 'rgba(8,16,10,.45)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 6;
    ctx.drawImage(im, -w / 2, -h * 0.38, w, h);
    ctx.restore();
  }

  /* ---------- 타탄 리본 띠 그리기 (fallback) ---------- */
  function tartanBand(x, y, w, h, horizontal, R){
    ctx.save();
    rr(ctx, x, y, w, h, 4); ctx.clip();
    ctx.fillStyle = R.base; ctx.fillRect(x, y, w, h);
    const len = horizontal ? w : h;
    const stripes = [
      [0.06, 0.10, R.dark], [0.22, 0.045, R.line], [0.30, 0.12, 'rgba(0,0,0,.28)'],
      [0.50, 0.07, R.line2], [0.64, 0.045, R.line], [0.78, 0.11, R.dark]
    ];
    stripes.forEach(([pos, frac, col]) => {
      const a = pos * len, t = frac * len;
      ctx.fillStyle = col;
      if(horizontal) ctx.fillRect(x + a, y, t, h);
      else ctx.fillRect(x, y + a, w, t);
    });
    ctx.fillStyle = 'rgba(255,255,255,.12)';
    if(horizontal){ for(let i = 0; i < 4; i++) ctx.fillRect(x, y + h * (0.16 + i * 0.22), w, 1.8); }
    else { for(let i = 0; i < 4; i++) ctx.fillRect(x + w * (0.16 + i * 0.22), y, 1.8, h); }
    const g = horizontal ? ctx.createLinearGradient(0, y, 0, y + h) : ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, 'rgba(0,0,0,.3)'); g.addColorStop(0.12, 'rgba(0,0,0,0)'); g.addColorStop(0.88, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.3)');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    ctx.restore();
  }
  function drawBow(cx, cy, R, scale){
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(scale, scale);
    ctx.fillStyle = R.base; ctx.strokeStyle = R.dark; ctx.lineWidth = 3;
    [[-1, -0.35], [1, 0.35]].forEach(([sx, rot]) => {
      ctx.save(); ctx.rotate(rot);
      rr(ctx, sx * 40 - 12, 0, 24, 84, 8); ctx.fill(); ctx.stroke();
      ctx.restore();
    });
    [[-1, -0.45], [1, 0.45]].forEach(([sx, rot]) => {
      ctx.save(); ctx.rotate(rot);
      const g = ctx.createLinearGradient(0, -44, 0, 10);
      g.addColorStop(0, R.bow); g.addColorStop(1, R.base);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(sx * 26, -70, sx * 108, -62, sx * 92, -16);
      ctx.bezierCurveTo(sx * 82, 12, sx * 30, 10, 0, 0);
      ctx.closePath(); ctx.fill();
      ctx.lineWidth = 5; ctx.strokeStyle = R.dark; ctx.stroke();
      ctx.lineWidth = 2.5; ctx.strokeStyle = R.line; ctx.stroke();
      ctx.restore();
    });
    const kg = ctx.createRadialGradient(-6, -8, 2, 0, 0, 28);
    kg.addColorStop(0, R.bow); kg.addColorStop(1, R.dark);
    ctx.fillStyle = kg;
    ctx.beginPath(); ctx.ellipse(0, 0, 25, 21, 0, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = R.line; ctx.stroke();
    ctx.restore();
  }

  /* ---------- 렌더 ---------- */
  function render(){
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const info = {};
    if(bgImg) drawCover(ctx, bgImg, 0, 0, W, H, info);
    else { ctx.fillStyle = '#6b4423'; ctx.fillRect(0, 0, W, H); }

    const t = now();

    // 배경 촛불 웜라이트 반짝임 (table-wood.webp의 촛불 두 자리)
    if(bgImg && info.s){
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      [[140, 122], [940, 122]].forEach(([fx0, fy0], i) => {
        const x = info.dx + (fx0 - info.sx) * info.s;
        const y = info.dy + (fy0 - info.sy) * info.s;
        const fl = 0.62 + 0.28 * Math.sin(t / 190 + i * 2.1) + 0.1 * Math.sin(t / 53 + i * 1.3);
        const r = 40 + 7 * Math.sin(t / 310 + i);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(255,248,214,' + (0.78 * fl).toFixed(3) + ')');
        g.addColorStop(0.34, 'rgba(255,206,112,' + (0.46 * fl).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(255,170,60,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();
    }

    const vg = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.32, W / 2, H / 2, H * 0.92);
    vg.addColorStop(0, 'rgba(18,9,4,0)'); vg.addColorStop(1, 'rgba(18,9,4,.46)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);

    const R = RIBBONS[S.ribbon];

    // 포장 애니메이션 진행
    let lidY = S.wrapped ? LID_CLOSED_Y : LID_OPEN_Y;
    let lidTilt = S.wrapped ? 0 : -0.03;
    let ribbonK = S.wrapped ? 1 : 0;
    let bowK = S.wrapped ? 1 : 0;
    let wig = 0;
    if(S.wrapAnim){
      const k = Math.min(1, (t - S.wrapAnim.start) / S.wrapAnim.dur);
      const kLid = Math.min(1, k / 0.40);
      const eLid = 1 - Math.pow(1 - kLid, 3);
      lidY = LID_OPEN_Y + (LID_CLOSED_Y - LID_OPEN_Y) * eLid + (kLid >= 1 ? Math.sin((k - 0.40) * 28) * 4 * (1 - k) : 0);
      lidTilt = -0.03 * (1 - eLid);
      ribbonK = LP.clamp((k - 0.36) / 0.30, 0, 1);
      bowK = LP.clamp((k - 0.64) / 0.24, 0, 1);
      if(k >= 1){
        S.wrapAnim = null;
        S.wrapped = true;
        S.wiggleStart = t;
        finishWrap();
      }
    }
    if(S.wrapped && t - S.wiggleStart < 1400){
      const d = (t - S.wiggleStart) / 1400;
      wig = Math.sin(d * Math.PI * 7) * 0.05 * (1 - d);
    }

    ctx.save();
    ctx.translate(450, BOX.y + BOX.h);
    ctx.rotate(wig);
    ctx.translate(-450, -(BOX.y + BOX.h));

    // 상자 그림자
    ctx.save();
    ctx.fillStyle = 'rgba(20,8,2,.42)';
    ctx.beginPath(); ctx.ellipse(450, BOX.y + BOX.h + 9, 330, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // 상자 안쪽 (열려 있을 때 보이는 어두운 속)
    ctx.fillStyle = '#14271d';
    rr(ctx, BOX.x + 10, BOX.y - 6, BOX.w - 20, 48, 12); ctx.fill();

    // 상자 본체 — v1.3 수채화 포장지(market-wrap-paper.webp)로 감싸요!
    rr(ctx, BOX.x, BOX.y, BOX.w, BOX.h, 18);
    if(paperImg){
      ctx.save(); rr(ctx, BOX.x, BOX.y, BOX.w, BOX.h, 18); ctx.clip();
      drawCover(ctx, paperImg, BOX.x, BOX.y, BOX.w, BOX.h);
      const sh = ctx.createLinearGradient(BOX.x, BOX.y, BOX.x + BOX.w, BOX.y + BOX.h);
      sh.addColorStop(0, 'rgba(255,246,206,.12)'); sh.addColorStop(0.45, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(6,20,12,.36)');
      ctx.fillStyle = sh; ctx.fillRect(BOX.x, BOX.y, BOX.w, BOX.h);
      ctx.restore();
    } else {
      const bag = ctx.createLinearGradient(BOX.x, BOX.y, BOX.x + BOX.w, BOX.y + BOX.h);
      bag.addColorStop(0, '#3b7a58'); bag.addColorStop(0.45, '#2a5e43'); bag.addColorStop(1, '#173d2b');
      ctx.fillStyle = bag; ctx.fill();
      ctx.save(); rr(ctx, BOX.x, BOX.y, BOX.w, BOX.h, 18); ctx.clip();
      ctx.fillStyle = 'rgba(242,193,78,.16)';
      ctx.fillRect(BOX.x, BOX.y + 10, BOX.w, 4); ctx.fillRect(BOX.x, BOX.y + BOX.h - 14, BOX.w, 4);
      const rnd = seeded(1212);
      for(let i = 0; i < 54; i++){
        ctx.fillStyle = 'rgba(255,226,150,' + (0.10 + rnd() * 0.18).toFixed(2) + ')';
        const sx = BOX.x + 12 + rnd() * (BOX.w - 24), sy = BOX.y + 14 + rnd() * (BOX.h - 28);
        ctx.beginPath(); ctx.arc(sx, sy, 1.2 + rnd() * 1.9, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(255,228,170,.42)'; rr(ctx, BOX.x, BOX.y, BOX.w, BOX.h, 18); ctx.stroke();

    // 칸칸이 선물 담기
    if(!S.wrapped && !S.wrapAnim){
      const m = metrics();
      const pad = m.n === 4 ? 9 : (m.n === 3 ? 13 : 18);
      for(let i = 0; i < m.n * m.n; i++){
        const r = slotRect(i);
        const rad = Math.min(20, r.w * 0.16);
        const isDrop = (S.dropIdx === i && S.dragId);
        ctx.save();
        rr(ctx, r.x, r.y, r.w, r.h, rad);
        ctx.fillStyle = isDrop ? 'rgba(62,120,86,.82)' : 'rgba(11,33,23,.64)'; ctx.fill();
        ctx.lineWidth = isDrop ? 5 : 3; ctx.setLineDash(isDrop ? [] : [9, 7]);
        ctx.strokeStyle = isDrop ? '#fff0b8' : ((S.selected || S.dragId) && !S.grid[i] ? 'rgba(255,234,176,.95)' : 'rgba(255,226,160,.42)');
        ctx.stroke();
        ctx.restore();
        if(isDrop){
          ctx.save();
          const gl = ctx.createRadialGradient(r.cx, r.cy, 4, r.cx, r.cy, Math.max(r.w, r.h) * 0.7);
          gl.addColorStop(0, 'rgba(255,246,200,.55)'); gl.addColorStop(1, 'rgba(255,230,170,0)');
          ctx.fillStyle = gl; rr(ctx, r.x, r.y, r.w, r.h, rad); ctx.fill();
          ctx.restore();
        }
        const id = S.grid[i];
        if(id){
          // 선물 뒤 따뜻한 크림빛 둥근 빛망울 — 어두운 초록 상자 위에서도 선물이 또렷하게!
          ctx.save();
          rr(ctx, r.x, r.y, r.w, r.h, rad); ctx.clip();
          const gl = ctx.createRadialGradient(r.cx, r.cy, 4, r.cx, r.cy, Math.max(r.w, r.h) * 0.66);
          gl.addColorStop(0, 'rgba(255,243,214,.50)');
          gl.addColorStop(0.55, 'rgba(255,228,176,.20)');
          gl.addColorStop(1, 'rgba(255,226,170,0)');
          ctx.fillStyle = gl; ctx.fillRect(r.x, r.y, r.w, r.h);
          ctx.restore();
          const a0 = S.cellAnim[i] || 0;
          const k = LP.clamp((t - a0) / 360, 0, 1);
          const sc = k < 1 ? 0.55 + 0.45 * (1 + Math.sin(k * Math.PI) * 0.14) : 1;
          drawItem(id, r.cx, r.cy, r.w - pad, r.h - pad, sc, k < 1 ? Math.sin(k * Math.PI) * -0.1 : 0);
        }
      }
      // 하나도 안 담았을 때 살짝 안내
      let any = false;
      for(let i = 0; i < S.grid.length; i++) if(S.grid[i]){ any = true; break; }
      if(!any && !S.dragId){
        ctx.save();
        ctx.font = '700 28px Jua, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(10,28,19,.55)';
        ctx.fillStyle = 'rgba(255,238,205,.94)';
        const msg = '선물을 골라 칸에 쏙 담아 보세요!';
        const ty = BOX.y + BOX.h / 2 + 1;
        ctx.strokeText(msg, 450, ty); ctx.fillText(msg, 450, ty);
        ctx.restore();
      }
    }

    // 리본 띠 (세로 → 가로) — v1.3 손그림 수채화 리본 띠
    if(ribbonK > 0){
      const rv = LP.clamp(ribbonK / 0.55, 0, 1);
      const rh = LP.clamp((ribbonK - 0.45) / 0.55, 0, 1);
      ctx.save();
      ctx.shadowColor = 'rgba(6,16,10,.4)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4;
      ctx.beginPath(); ctx.rect(450 - RIBBON_W / 2, BOX.y, RIBBON_W, BOX.h * rv); ctx.clip();
      drawBand(450 - RIBBON_W / 2, BOX.y, RIBBON_W, BOX.h, false, S.ribbon, R);
      ctx.restore();
      if(rh > 0){
        ctx.save();
        ctx.shadowColor = 'rgba(6,16,10,.4)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4;
        ctx.beginPath(); ctx.rect(BOX.x, HRIBBON_Y, BOX.w * rh, RIBBON_W); ctx.clip();
        drawBand(BOX.x, HRIBBON_Y, BOX.w, RIBBON_W, true, S.ribbon, R);
        ctx.restore();
      }
    }

    // 뚜껑 — v1.3 수채화 포장지
    ctx.save();
    ctx.translate(450, lidY + BOX.lidH / 2); ctx.rotate(lidTilt); ctx.translate(-450, -(lidY + BOX.lidH / 2));
    ctx.save();
    ctx.shadowColor = 'rgba(10,5,2,.45)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 7;
    rr(ctx, BOX.x - 16, lidY, BOX.w + 32, BOX.lidH, 14);
    if(paperImg){
      ctx.fillStyle = '#2f6b4b'; ctx.fill();
      ctx.restore();
      ctx.save(); rr(ctx, BOX.x - 16, lidY, BOX.w + 32, BOX.lidH, 14); ctx.clip();
      drawCover(ctx, paperImg, BOX.x - 16, lidY, BOX.w + 32, BOX.lidH);
      const lsh = ctx.createLinearGradient(0, lidY, 0, lidY + BOX.lidH);
      lsh.addColorStop(0, 'rgba(255,250,220,.22)'); lsh.addColorStop(0.45, 'rgba(0,0,0,0)'); lsh.addColorStop(1, 'rgba(6,20,12,.34)');
      ctx.fillStyle = lsh; ctx.fillRect(BOX.x - 16, lidY, BOX.w + 32, BOX.lidH);
      ctx.restore();
    } else {
      const lg = ctx.createLinearGradient(0, lidY, 0, lidY + BOX.lidH);
      lg.addColorStop(0, '#4a8f69'); lg.addColorStop(0.5, '#2f6b4b'); lg.addColorStop(1, '#1c4933');
      ctx.fillStyle = lg; ctx.fill();
      ctx.restore();
    }
    ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(255,228,170,.42)'; rr(ctx, BOX.x - 16, lidY, BOX.w + 32, BOX.lidH, 14); ctx.stroke();
    if(ribbonK > 0){
      ctx.save();
      rr(ctx, BOX.x - 16, lidY, BOX.w + 32, BOX.lidH, 14); ctx.clip();
      drawBand(450 - RIBBON_W / 2, lidY, RIBBON_W, BOX.lidH, false, S.ribbon, R);
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(255,255,255,.2)'; rr(ctx, BOX.x - 8, lidY + 4, BOX.w + 16, 6, 3); ctx.fill();
    ctx.restore();

    // 리본 나비 매듭 — v1.3 손그림 수채화 리본 활
    if(bowK > 0){
      drawBowImage(450, LID_CLOSED_Y + 10 - (1 - bowK) * 40, S.ribbon, bowK, R);
    }

    ctx.restore();
  }

  /* ---------- 상태 · UI ---------- */
  function countItems(){ let c = 0; for(let i = 0; i < S.grid.length; i++) if(S.grid[i]) c++; return c; }
  function syncUI(){
    document.querySelectorAll('#market-items .chip').forEach(ch => {
      ch.classList.toggle('on', ch.dataset.item === S.selected);
    });
    document.querySelectorAll('#market-ribbon .chip').forEach(ch => {
      ch.classList.toggle('on', ch.dataset.ribbon === S.ribbon);
    });
    document.querySelectorAll('#market-level .tab').forEach(b => {
      b.classList.toggle('on', Number(b.dataset.level) === S.level);
      b.setAttribute('aria-selected', String(Number(b.dataset.level) === S.level));
    });
  }
  function setLevel(lv){
    lv = Number(lv);
    if(!LEVELS[lv] || lv === S.level) return;
    S.level = lv;
    S.n = LEVELS[lv].n; S.gap = LEVELS[lv].gap;
    S.grid = new Array(S.n * S.n).fill(null);
    S.cellAnim = {}; S.wrapped = false; S.wrapAnim = null; S.selected = null;
    syncUI();
    try{ LP.sfx.popSoft(); }catch(e){}
    LP.toast(lv === 2 ? '🎁 2×2 동그란 선물 상자!' : (lv === 3 ? '🎁 3×3 선물 상자!' : '🎁 4×4 꽉 찬 선물 상자!'), 1400);
  }
  function toggleItem(id){
    if(!BY_ID[id]) return;
    if(S.wrapped || S.wrapAnim){ LP.toast('🔄 새 선물을 누르고 다시 골라 봐!', 1700); return; }
    S.selected = (S.selected === id) ? null : id;
    syncUI();
    try{ S.selected ? LP.sfx.tick() : LP.sfx.popSoft(); }catch(e){}
    if(S.selected){
      const it = BY_ID[id];
      LP.host.say('market', LP.pick([it.name + ' 골랐어! 상자 칸에 톡! 🎁', '오, ' + it.name + ' 정말 귀여워! 이제 칸을 톡 눌러 봐']), { ms: 1600 });
    }
  }
  function placeAt(idx){
    if(idx < 0 || idx >= S.grid.length) return false;
    const cur = S.grid[idx];
    if(cur && S.selected === cur){ // 같은 선물을 다시 톡 → 쏙 빼기
      S.grid[idx] = null; delete S.cellAnim[idx];
      try{ LP.sfx.tick(); }catch(e){}
      LP.toast('쏙 뺐어! 다른 선물로 다시 담아 봐 🎁', 1400);
      syncUI(); return true;
    }
    if(S.selected){
      S.grid[idx] = S.selected;
      S.cellAnim[idx] = now();
      try{ cur ? LP.sfx.popSoft() : LP.sfx.popSoft(); }catch(e){}
      const it = BY_ID[S.selected];
      if(Math.random() < 0.4) LP.host.say('market', LP.pick([it.name + ' 쏙! 좋은데? 🎁', '와, ' + it.name + ' 자리가 딱이야!']), { ms: 1400 });
      syncUI(); return true;
    }
    if(cur){ // 고른 선물 없이 담긴 칸을 톡 → 쏙 빼기
      S.grid[idx] = null; delete S.cellAnim[idx];
      try{ LP.sfx.tick(); }catch(e){}
      LP.toast('쏙 뺐어! 다른 선물로 다시 담아 봐 🎁', 1400);
      syncUI(); return true;
    }
    LP.toast('아래에서 담을 선물을 먼저 톡 골라 봐! 🎁', 1600);
    return false;
  }
  // 끌어다 놓기 — 손가락을 떼는 순간 그 칸에 쏙!
  function placeDragged(id, idx){
    if(!BY_ID[id] || idx < 0 || idx >= S.grid.length) return;
    if(S.wrapped || S.wrapAnim) return;
    S.selected = id;
    if(S.grid[idx] === id){ S.cellAnim[idx] = now(); try{ LP.sfx.tick(); }catch(e){} syncUI(); return; }
    S.grid[idx] = id;
    S.cellAnim[idx] = now();
    try{ LP.sfx.popSoft(); }catch(e){}
    const it = BY_ID[id];
    if(Math.random() < 0.35) LP.host.say('market', LP.pick([it.name + ' 쏙! 좋은데? 🎁', '와, ' + it.name + ' 자리가 딱이야!']), { ms: 1400 });
    syncUI();
  }
  function clearAllGrid(){
    S.grid = new Array(S.n * S.n).fill(null);
    S.cellAnim = {};
  }
  function setRibbon(id){
    if(!RIBBONS[id]) return;
    S.ribbon = id;
    syncUI();
    try{ LP.sfx.tick(); }catch(e){}
    if(S.wrapped){
      S.wiggleStart = now();
      try{ LP.sfx.wiggle(); }catch(e){}
    }
  }
  function wrapGift(){
    if(S.wrapped){
      S.wiggleStart = now();
      try{ LP.sfx.wiggle(); }catch(e){}
      LP.host.cheer('market');
      return;
    }
    if(S.wrapAnim) return;
    if(!countItems()){
      LP.toast('선물을 하나 이상 상자에 쏙 담아 주세요 🎁', 1800);
      return;
    }
    S.selected = null;
    syncUI();
    S.wrapAnim = { start: now(), dur: 1600 };
    try{ LP.sfx.wrap(); }catch(e){}
    LP.host.say('market', '리본을 사알짝~ 예쁘게 묶어 볼게! 🎀', { ms: 1800 });
  }
  function finishWrap(){
    try{ LP.sfx.ding(); LP.sfx.sparkle(); LP.sfx.wiggle(); }catch(e){}
    if(fxEl) LP.sparks(fxEl, fxEl.clientWidth / 2, fxEl.clientHeight * 0.42, 16, ['✨','🎀','⭐','❄️','💛']);
    LP.host.cheer('market', LP.pick(['와, 정말 예쁜 선물이야! 🎀', '산타의 공방 같아! 🎅', '리본이 너무 귀여워 🎀']));
    LP.toast('🎁 선물 포장 완성! 상자를 톡 누르면 흔들흔들~', 2200);
  }
  function resetGift(){
    clearAllGrid();
    S.wrapped = false; S.wrapAnim = null; S.selected = null;
    syncUI();
    try{ LP.sfx.popSoft(); }catch(e){}
    LP.toast('🎁 새 선물 상자 준비 완료!', 1400);
  }
  function tapGift(){
    if(S.wrapped){
      S.wiggleStart = now();
      try{ LP.sfx.wiggle(); }catch(e){}
      if(Math.random() < 0.34) LP.host.cheer('market');
    } else if(!S.wrapAnim){
      LP.toast('선물을 담고 🎀 리본 포장! 을 눌러 봐 🎁', 1500);
    }
  }

  /* ---------- 끌어다 놓기 (Drag & Drop) ---------- */
  function dropTargetAt(clientX, clientY){
    const r = canvas.getBoundingClientRect();
    if(r.width < 2) return -1;
    if(clientX < r.left - 6 || clientX > r.right + 6 || clientY < r.top - 6 || clientY > r.bottom + 6) return -1;
    const p = { x: (clientX - r.left) / r.width * W, y: (clientY - r.top) / r.height * H };
    return slotAt(p.x, p.y);
  }
  function makeGhost(id){
    removeGhost();
    ghostEl = document.createElement('div');
    ghostEl.className = 'market-drag-ghost';
    ghostEl.innerHTML = '<img src="' + BY_ID[id].src + '" alt="">';
    document.body.appendChild(ghostEl);
  }
  function moveGhost(clientX, clientY){
    if(!ghostEl) return;
    ghostEl.style.left = clientX + 'px';
    ghostEl.style.top = clientY + 'px';
  }
  function removeGhost(){
    if(ghostEl){ ghostEl.remove(); ghostEl = null; }
  }
  function clearDragVisual(){
    if(dragState && dragState.chip) dragState.chip.classList.remove('dragging');
    removeGhost();
    S.dragId = null; S.dropIdx = -1;
  }
  function onItemDown(e){
    const ch = e.currentTarget;
    const id = ch.dataset.item;
    if(e.pointerType === 'mouse' && e.button !== 0) return;
    if(e.cancelable) e.preventDefault();
    if(S.wrapped || S.wrapAnim){ toggleItem(id); return; }
    dragState = { id: id, chip: ch, pid: e.pointerId, sx: e.clientX, sy: e.clientY, active: false };
    try{ ch.setPointerCapture(e.pointerId); }catch(err){}
  }
  function onItemMove(e){
    if(!dragState || e.pointerId !== dragState.pid) return;
    const dx = e.clientX - dragState.sx, dy = e.clientY - dragState.sy;
    if(!dragState.active && (dx * dx + dy * dy) > 42){ // 6.5px 이상 끌면 드래그 시작!
      dragState.active = true;
      S.dragId = dragState.id;
      dragState.chip.classList.add('dragging');
      makeGhost(dragState.id);
      try{ LP.sfx.tick(); }catch(err){}
    }
    if(!dragState.active) return;
    if(e.cancelable) e.preventDefault();
    moveGhost(e.clientX, e.clientY);
    const idx = dropTargetAt(e.clientX, e.clientY);
    if(idx !== S.dropIdx){
      S.dropIdx = idx;
      if(idx >= 0) try{ LP.sfx.wiggle(); }catch(err){}
    }
  }
  function onItemUp(e){
    if(!dragState || e.pointerId !== dragState.pid) return;
    const d = dragState;
    dragState = null;
    if(d.active){
      const idx = dropTargetAt(e.clientX, e.clientY);
      clearDragVisual();
      if(idx >= 0) placeDragged(d.id, idx);
      else LP.toast('상자 칸 위에 놓으면 쏙 담겨요! 🎁', 1300);
    } else {
      clearDragVisual();
      toggleItem(d.id);
    }
  }
  function onItemCancel(e){
    if(!dragState || e.pointerId !== dragState.pid) return;
    dragState = null;
    clearDragVisual();
  }

  /* ---------- 캔버스 포인터 ---------- */
  function canvasPt(e){
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
  }
  function onCanvasDown(e){
    if(e.cancelable) e.preventDefault();
    if(S.wrapAnim) return;
    const p = canvasPt(e);
    if(S.wrapped){ tapGift(); return; }
    const idx = slotAt(p.x, p.y);
    if(idx >= 0){ placeAt(idx); return; }
    // 상자 바깥 탭
    const insideBox = p.x >= BOX.x - 16 && p.x <= BOX.x + BOX.w + 16 && p.y >= BOX.y - 20 && p.y <= BOX.y + BOX.h + 10;
    if(insideBox) LP.toast('칸 안쪽을 톡 눌러 선물을 담아 봐! 🎁', 1400);
  }

  function loop(){
    if(!S.active) return;
    render();
    rafId = requestAnimationFrame(loop);
  }

  function fitStage(){
    if(!el.col || !el.card) return;
    // 900×840 무대 — 남은 높이를 꽉 채워 선물 상자를 더 크게!
    LP.fitStage(el.col, el.card, 480, 680, 900 / 840);
  }
  function scheduleFit(){
    requestAnimationFrame(fitStage);
    setTimeout(fitStage, 60);
  }

  /* ---------- 배경 웜라이트 반짝임 ---------- */
  function buildTwinkle(){
    const box = LP.$('market-twinkle-inner');
    if(!box || box.childElementCount) return;
    const rnd = seeded(9090);
    BULBS.forEach(([x, y, sz], i) => {
      const d = document.createElement('span');
      d.className = 'tw-dot';
      d.style.cssText = '--x:' + x + '%;--y:' + y + '%;--s:' + sz.toFixed(0) + ';--t:' + (1.5 + rnd() * 2.1).toFixed(2) + 's;--d:' + (rnd() * 3).toFixed(2) + 's;';
      box.appendChild(d);
    });
  }
  function layoutTwinkle(){
    const host = document.querySelector('#screen-market .market-body');
    const box = LP.$('market-twinkle-inner');
    if(!host || !box) return;
    const w = host.clientWidth, h = host.clientHeight;
    if(w < 2 || h < 2) return;
    const iw = 756, ih = 1344;
    const s = Math.max(w / iw, h / ih);
    const dw = iw * s, dh = ih * s;
    box.style.left = ((w - dw) / 2).toFixed(1) + 'px';
    box.style.top = ((h - dh) * 0.35).toFixed(1) + 'px';
    box.style.width = dw.toFixed(1) + 'px';
    box.style.height = dh.toFixed(1) + 'px';
  }

  function init(){
    canvas = LP.$('market-canvas');
    if(!canvas) return;
    canvas.width = W; canvas.height = H;
    ctx = canvas.getContext('2d');
    fxEl = LP.$('market-fx');
    el.wrap = LP.$('market-wrap');
    el.card = LP.$('market-stage-card');
    el.col = document.querySelector('#screen-market .stage-col');
    LP.loadImg(LP.ASSETS.table).then(im => { bgImg = im; }).catch(() => {});
    ITEMS.forEach(it => { LP.loadImg(it.src).then(im => { imgs[it.id] = im; }).catch(() => {}); });
    LP.loadImg(LP.ASSETS['market-wrap-paper']).then(im => { paperImg = im; }).catch(() => {});
    ['red', 'green', 'gold'].forEach(c => {
      LP.loadImg(LP.ASSETS['market-bow-' + c]).then(im => { bowImgs[c] = im; }).catch(() => {});
      LP.loadImg(LP.ASSETS['market-band-' + c]).then(im => { bandImgs[c] = im; }).catch(() => {});
    });

    document.querySelectorAll('#market-level .tab').forEach(b => LP.tap(b, () => setLevel(b.dataset.level)));
    document.querySelectorAll('#market-items .chip').forEach(ch => {
      ch.addEventListener('pointerdown', onItemDown);
      ch.addEventListener('pointermove', onItemMove);
      ch.addEventListener('pointerup', onItemUp);
      ch.addEventListener('pointercancel', onItemCancel);
      ch.addEventListener('keydown', e => {
        if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); toggleItem(ch.dataset.item); }
      });
    });
    document.querySelectorAll('#market-ribbon .chip').forEach(ch => LP.tap(ch, () => setRibbon(ch.dataset.ribbon)));
    LP.tap(el.wrap, wrapGift);
    LP.tap(LP.$('market-reset'), resetGift);
    canvas.addEventListener('pointerdown', onCanvasDown);

    S.n = LEVELS[S.level].n; S.gap = LEVELS[S.level].gap;
    S.grid = new Array(S.n * S.n).fill(null);
    syncUI();
    buildTwinkle();
    layoutTwinkle();
    window.addEventListener('resize', () => { layoutTwinkle(); if(S.active) scheduleFit(); });
    if(typeof ResizeObserver !== 'undefined' && el.col){
      try{ new ResizeObserver(() => { if(S.active) fitStage(); }).observe(el.col); }catch(e){}
    }
  }

  LP.rooms.market = {
    enter(){
      S.active = true;
      scheduleFit();
      layoutTwinkle();
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(loop);
    },
    leave(){
      S.active = false;
      cancelAnimationFrame(rafId);
      dragState = null;
      clearDragVisual();
    },
    state: S,
    debug: {
      toggleItem: toggleItem, setRibbon: setRibbon, wrapGift: wrapGift, resetGift: resetGift,
      setLevel: setLevel, placeAt: placeAt, placeDragged: placeDragged, slotRect: slotRect, metrics: metrics,
      fitStage: fitStage, render: render, dropTargetAt: dropTargetAt, layoutTwinkle: layoutTwinkle
    }
  };

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

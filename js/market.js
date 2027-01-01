/* =========================================================
   🎁 알프스 크리스마스 마켓 — market.js  (v1.1)
   깊은 초록 선물 상자를 2×2 · 3×3 · 4×4 칸으로 골라
   수채화 크리스마스 선물 10종을 쏙쏙 담고(다시 누르면 쏙 빼기 · 바꿔 담기)
   타탄 리본(레드·그린·골드)으로 예쁘게 포장!
   ========================================================= */
(function(){
  'use strict';
  const LP = window.LP;
  const W = 900, H = 700;

  const ITEMS = [
    { id: 'ginger',   name: '진저브레드 맨', src: 'assets/shop-ginger.webp' },
    { id: 'ornament', name: '빨간 오너먼트', src: 'assets/shop-ornament.webp' },
    { id: 'bell',     name: '골드 벨',       src: 'assets/shop-bell.webp' },
    { id: 'candy',    name: '캔디케인',      src: 'assets/shop-candy.webp' },
    { id: 'globe',    name: '스노우볼',      src: 'assets/shop-globe.webp' },
    { id: 'wreath',   name: '미니 리스',     src: 'assets/shop-wreath.webp' },
    { id: 'stocking', name: '산타 양말',     src: 'assets/shop-stocking.webp' },
    { id: 'cookie',   name: '눈꽃 쿠키',     src: 'assets/shop-cookie.webp' },
    { id: 'chocotree',name: '초코 트리',     src: 'assets/shop-chocotree.webp' },
    { id: 'mitten',   name: '니트 장갑',     src: 'assets/shop-mitten.webp' }
  ];
  const BY_ID = {};
  ITEMS.forEach(it => { BY_ID[it.id] = it; });

  const RIBBONS = {
    red:   { base: '#c0342b', dark: '#7a1a15', line: '#f2c14e', line2: '#2f6b4a', bow: '#d64238' },
    green: { base: '#2f6b4a', dark: '#163a27', line: '#f2c14e', line2: '#c0342b', bow: '#3a7d57' },
    gold:  { base: '#d9a23e', dark: '#96661b', line: '#fff1c2', line2: '#b62f27', bow: '#e8b552' }
  };
  const LEVELS = { 2: { n: 2, gap: 14 }, 3: { n: 3, gap: 10 }, 4: { n: 4, gap: 8 } };
  const BOX = { x: 170, w: 560, y: 200, h: 480, lidH: 58, pad: 22 };
  const LID_OPEN_Y = 24;
  const LID_CLOSED_Y = BOX.y - BOX.lidH + 14; // 156
  const RIBBON_W = 76;
  const HRIBBON_Y = BOX.y + BOX.h * 0.40;     // 392

  const S = {
    active: false, level: 3, n: 3, gap: 10,
    grid: [], selected: null, ribbon: 'red', wrapped: false, wrapAnim: null,
    wiggleStart: 0, cellAnim: {}, placed: 0
  };

  let canvas, ctx, bgImg = null, fxEl, rafId = 0;
  let el = {};
  const imgs = {};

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
  function drawCover(c, img, dx, dy, dw, dh){
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    if(!iw || !ih) return;
    const s = Math.max(dw / iw, dh / ih);
    const sw = Math.min(iw, dw / s), sh = Math.min(ih, dh / s);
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

  /* ---------- 타탄 리본 띠 그리기 ---------- */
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
    if(bgImg) drawCover(ctx, bgImg, 0, 0, W, H);
    else { ctx.fillStyle = '#6b4423'; ctx.fillRect(0, 0, W, H); }
    const vg = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.3, W / 2, H / 2, H * 0.9);
    vg.addColorStop(0, 'rgba(18,9,4,0)'); vg.addColorStop(1, 'rgba(18,9,4,.5)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);

    const t = now();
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
    ctx.beginPath(); ctx.ellipse(450, BOX.y + BOX.h + 10, 288, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // 상자 안쪽 (열려 있을 때 보이는 어두운 속)
    ctx.fillStyle = '#14271d';
    rr(ctx, BOX.x + 10, BOX.y - 6, BOX.w - 20, 48, 12); ctx.fill();

    // 상자 본체 (딥 파인 그린 + 금 별가루)
    const bag = ctx.createLinearGradient(BOX.x, BOX.y, BOX.x + BOX.w, BOX.y + BOX.h);
    bag.addColorStop(0, '#3b7a58'); bag.addColorStop(0.45, '#2a5e43'); bag.addColorStop(1, '#173d2b');
    rr(ctx, BOX.x, BOX.y, BOX.w, BOX.h, 18); ctx.fillStyle = bag; ctx.fill();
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
    ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(255,228,170,.38)'; rr(ctx, BOX.x, BOX.y, BOX.w, BOX.h, 18); ctx.stroke();

    // 칸칸이 선물 담기
    if(!S.wrapped && !S.wrapAnim){
      const m = metrics();
      const pad = m.n === 4 ? 9 : (m.n === 3 ? 13 : 18);
      for(let i = 0; i < m.n * m.n; i++){
        const r = slotRect(i);
        const rad = Math.min(18, r.w * 0.16);
        ctx.save();
        rr(ctx, r.x, r.y, r.w, r.h, rad);
        ctx.fillStyle = 'rgba(11,33,23,.64)'; ctx.fill();
        ctx.lineWidth = 3; ctx.setLineDash([9, 7]);
        ctx.strokeStyle = (S.selected && !S.grid[i]) ? 'rgba(255,234,176,.95)' : 'rgba(255,226,160,.42)';
        ctx.stroke();
        ctx.restore();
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
      if(!any){
        ctx.save();
        ctx.font = '700 25px Jua, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(10,28,19,.55)';
        ctx.fillStyle = 'rgba(255,238,205,.94)';
        const msg = '선물을 골라 칸에 쏙 담아 보세요!';
        const ty = BOX.y + BOX.h / 2 + 1;
        ctx.strokeText(msg, 450, ty); ctx.fillText(msg, 450, ty);
        ctx.restore();
      }
    }

    // 리본 띠 (세로 → 가로)
    if(ribbonK > 0){
      const rv = LP.clamp(ribbonK / 0.55, 0, 1);
      const rh = LP.clamp((ribbonK - 0.45) / 0.55, 0, 1);
      ctx.save();
      ctx.beginPath(); ctx.rect(450 - RIBBON_W / 2, BOX.y, RIBBON_W, BOX.h * rv); ctx.clip();
      tartanBand(450 - RIBBON_W / 2, BOX.y, RIBBON_W, BOX.h, false, R);
      ctx.restore();
      if(rh > 0){
        ctx.save();
        ctx.beginPath(); ctx.rect(BOX.x, HRIBBON_Y, BOX.w * rh, RIBBON_W); ctx.clip();
        tartanBand(BOX.x, HRIBBON_Y, BOX.w, RIBBON_W, true, R);
        ctx.restore();
      }
    }

    // 뚜껑
    ctx.save();
    ctx.translate(450, lidY + BOX.lidH / 2); ctx.rotate(lidTilt); ctx.translate(-450, -(lidY + BOX.lidH / 2));
    const lg = ctx.createLinearGradient(0, lidY, 0, lidY + BOX.lidH);
    lg.addColorStop(0, '#4a8f69'); lg.addColorStop(0.5, '#2f6b4b'); lg.addColorStop(1, '#1c4933');
    ctx.save();
    ctx.shadowColor = 'rgba(10,5,2,.45)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 7;
    rr(ctx, BOX.x - 16, lidY, BOX.w + 32, BOX.lidH, 14); ctx.fillStyle = lg; ctx.fill();
    ctx.restore();
    ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(255,228,170,.4)'; rr(ctx, BOX.x - 16, lidY, BOX.w + 32, BOX.lidH, 14); ctx.stroke();
    if(ribbonK > 0){
      ctx.save();
      rr(ctx, BOX.x - 16, lidY, BOX.w + 32, BOX.lidH, 14); ctx.clip();
      tartanBand(450 - RIBBON_W / 2, lidY, RIBBON_W, BOX.lidH, false, R);
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(255,255,255,.2)'; rr(ctx, BOX.x - 8, lidY + 4, BOX.w + 16, 6, 3); ctx.fill();
    ctx.restore();

    // 리본 나비 매듭
    if(bowK > 0){
      drawBow(450, LID_CLOSED_Y + 6 - (1 - bowK) * 40, R, bowK < 1 ? 0.55 + bowK * 0.7 : 1.25);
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
    LP.fitStage(el.col, el.card, 480, 640);
  }
  function scheduleFit(){
    requestAnimationFrame(fitStage);
    setTimeout(fitStage, 60);
  }

  function init(){
    canvas = LP.$('market-canvas');
    if(!canvas) return;
    ctx = canvas.getContext('2d');
    fxEl = LP.$('market-fx');
    el.wrap = LP.$('market-wrap');
    el.card = LP.$('market-stage-card');
    el.col = document.querySelector('#screen-market .stage-col');
    LP.loadImg(LP.ASSETS.table).then(im => { bgImg = im; }).catch(() => {});
    ITEMS.forEach(it => { LP.loadImg(it.src).then(im => { imgs[it.id] = im; }).catch(() => {}); });

    document.querySelectorAll('#market-level .tab').forEach(b => LP.tap(b, () => setLevel(b.dataset.level)));
    document.querySelectorAll('#market-items .chip').forEach(ch => LP.tap(ch, () => toggleItem(ch.dataset.item)));
    document.querySelectorAll('#market-ribbon .chip').forEach(ch => LP.tap(ch, () => setRibbon(ch.dataset.ribbon)));
    LP.tap(el.wrap, wrapGift);
    LP.tap(LP.$('market-reset'), resetGift);
    canvas.addEventListener('pointerdown', onCanvasDown);

    S.n = LEVELS[S.level].n; S.gap = LEVELS[S.level].gap;
    S.grid = new Array(S.n * S.n).fill(null);
    syncUI();
    window.addEventListener('resize', () => { if(S.active) scheduleFit(); });
    if(typeof ResizeObserver !== 'undefined' && el.col){
      try{ new ResizeObserver(() => { if(S.active) fitStage(); }).observe(el.col); }catch(e){}
    }
  }

  LP.rooms.market = {
    enter(){
      S.active = true;
      scheduleFit();
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(loop);
    },
    leave(){
      S.active = false;
      cancelAnimationFrame(rafId);
    },
    state: S,
    debug: {
      toggleItem: toggleItem, setRibbon: setRibbon, wrapGift: wrapGift, resetGift: resetGift,
      setLevel: setLevel, placeAt: placeAt, slotRect: slotRect, metrics: metrics, fitStage: fitStage,
      render: render
    }
  };

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

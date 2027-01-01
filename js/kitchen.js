/* =========================================================
   🍫 퐁듀 & 따뜻한 주방 — kitchen.js
   🧀 치즈 퐁듀 · 🍫 초코 퐁듀 (보글보글 냄비에 빵·딸기·마시멜로·브로콜리·프레첼 찍어 냠냠)
   ☕ 핫코코아 (휘핑 짜기 · 마시멜로 톡톡 · 시나몬 사르르 · 한 모금)
   ========================================================= */
(function(){
  'use strict';
  const LP = window.LP;
  const W = 900, H = 700;
  const EMOJI_FONT = '"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji","Twemoji Mozilla",sans-serif';

  const CONTENTS = {
    cheese: { base: '#f2b93c', light: '#ffe391', dark: '#c1841a', drip: 'rgba(246,196,70,.96)', rim: '#8a4a12',
      coatLight: '#fff0a2', coatBase: '#fbb316', coatDeep: '#db8406', coatLine: 'rgba(110,54,2,.72)', coatShine: 'rgba(255,254,238,.95)', puddle: 'rgba(242,164,20,.92)', puddleEdge: 'rgba(110,54,2,.55)' },
    choco:  { base: '#6b361c', light: '#b06a38', dark: '#3f1c0a', drip: 'rgba(104,56,29,.96)', rim: '#2c1206',
      coatLight: '#c08154', coatBase: '#78401f', coatDeep: '#4a230e', coatLine: 'rgba(34,13,4,.68)', coatShine: 'rgba(255,230,200,.6)', puddle: 'rgba(92,48,22,.92)', puddleEdge: 'rgba(28,10,3,.5)' }
  };
  const DIP_DEF = [
    { id: 'bread',      emoji: '🍞', name: '빵' },
    { id: 'strawberry', emoji: '🍓', name: '딸기' },
    { id: 'marsh',      emoji: '🍡', name: '마시멜로' },
    { id: 'broccoli',   emoji: '🥦', name: '브로콜리' },
    { id: 'pretzel',    emoji: '🥨', name: '프레첼' },
    { id: 'banana',     emoji: '🍌', name: '바나나' },
    { id: 'biscuit',    emoji: '🧇', name: '비스킷' },
    { id: 'sausage',    emoji: '🌭', name: '소시지' },
    { id: 'potato',     emoji: '🥔', name: '감자' },
    { id: 'grape',      emoji: '🍇', name: '포도' },
    { id: 'cookie',     emoji: '🍪', name: '쿠키' },
    { id: 'tangerine',  emoji: '🍊', name: '귤' }
  ];
  // v1.3 — 트레이를 식탁 안으로 쏙!(514→490) 두툼한 원목 테두리 안쪽에 여유있게, 음식은 더 큼직하게
  const POT_X = 305;
  const TRAY = { x: 584, y: 112, w: 232, h: 490 };
  const SLOT_ROWS = [166, 238, 310, 382, 454, 526];
  const SLOT_COLS = [
    [645, 722],
    [647, 739],
    [664, 754],
    [668, 756],
    [653, 745],
    [643, 726]
  ];
  const FOOD_SIZE = 66;
  const SLOTS = [];
  for(let r = 0; r < SLOT_ROWS.length; r++){
    for(let c = 0; c < SLOT_COLS[r].length; c++) SLOTS.push({ x: SLOT_COLS[r][c], y: SLOT_ROWS[r] });
  }
  const MARSH_MAX = 400;

  const S = {
    active: false, tab: 'cheese', tool: 'whip',
    dippers: DIP_DEF.map(d => Object.assign({}, d, { dipped: false, eaten: false })),
    selected: 'bread', board: [], anim: null, eatFx: [],
    bubbles: [],
    // cocoa
    marsh: [], cinnaSpecks: [], creamBlobs: [], sipT: 0, sipped: false, marshFull: false
  };

  let canvas, ctx, bgImg = null, creamCanvas, creamCtx, cinnaCanvas, cinnaCtx, fxEl;
  let boardImg = null, marshSprite = null;
  let rafId = 0, lastSquirt = 0, lastSprinkle = 0, lastBubble = 0, lastMarsh = null, lastMarshSfx = 0;
  let dragging = false, pointerId = null;
  let elCard = null, elStageCol = null;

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
  function emoji(c, ch, x, y, size){
    c.save();
    c.fillStyle = '#3a2414';
    c.font = size + 'px ' + EMOJI_FONT;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(ch, x, y);
    c.restore();
  }
  function now(){ return performance.now(); }
  function seeded(seed){ let s = seed; return function(){ s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

  /* =========================================================
     배경 · 무대
     ========================================================= */
  function drawCover(c, img, dx, dy, dw, dh){
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    if(!iw || !ih) return;
    const s = Math.max(dw / iw, dh / ih);
    const sw = Math.min(iw, dw / s), sh = Math.min(ih, dh / s);
    c.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, dx, dy, dw, dh);
  }

  /* =========================================================
     🫕 퐁듀
     ========================================================= */
  function getDipper(id){ return S.dippers.find(d => d.id === id); }
  function nextAvailable(){
    return S.dippers.find(d => !d.dipped && !d.eaten) || null;
  }
  function syncFondueUI(){
    document.querySelectorAll('#fondue-dippers .chip').forEach(ch => {
      const d = getDipper(ch.dataset.dip); if(!d) return;
      ch.classList.toggle('on', d.id === S.selected && !d.dipped);
      ch.classList.toggle('done', d.dipped && !d.eaten);
      ch.classList.toggle('eaten', d.eaten);
      ch.disabled = d.eaten;
    });
  }
  function selectDipper(id){
    const d = getDipper(id); if(!d) return;
    if(d.dipped && !d.eaten){ LP.toast('이미 퐁듀에 푹 찍었어! 접시에서 냠냠 해 봐 😋', 1700); return; }
    if(d.eaten){ LP.toast('이미 냠냠 먹었어 😋 다른 재료를 골라 봐!', 1600); return; }
    S.selected = id;
    syncFondueUI();
    try{ LP.sfx.tick(); }catch(e){}
  }
  function dipSelected(){
    if(S.anim) return;
    let d = getDipper(S.selected);
    if(!d || d.dipped || d.eaten){
      d = nextAvailable();
      if(!d){
        LP.toast('모든 재료를 다 찍었어! 😋 냠냠 해 봐!');
        return;
      }
      S.selected = d.id;
      syncFondueUI();
    }
    if(S.board.length >= SLOTS.length) return;
    const slot = SLOTS[S.board.length];
    S.anim = { dipper: d, slot: slot, start: now(), dur: 1450, sounds: { a: false, b: false, c: false } };
    try{ LP.sfx.plop(); }catch(e){}
    LP.host.say('kitchen', LP.pick(['퐁듀에 푹~ 보글보글!', '보글보글 맛있게 익는 중~ 🫕']), { ms: 1500 });
  }
  function finishDip(){
    const a = S.anim; if(!a) return;
    const d = a.dipper;
    d.dipped = true;
    S.board.push(d.id);
    S.anim = null;
    try{ LP.sfx.dipOut(); }catch(e){}
    syncFondueUI();
    const avail = nextAvailable();
    if(avail){ S.selected = avail.id; }
    syncFondueUI();
    if(S.dippers.every(x => x.dipped)){
      LP.host.cheer('kitchen', '우와, 다 찍었다! 이제 냠냠 😋');
      LP.toast('🧀 퐁듀 완성! 접시 위 재료를 톡 누르거나 냠냠 먹기!', 2200);
    }
  }
  function eatDipper(id){
    const d = getDipper(id); if(!d || !d.dipped || d.eaten) return;
    const idx = S.board.indexOf(id);
    const slot = SLOTS[idx >= 0 ? idx : 0];
    d.eaten = true;
    d.dipped = false;
    S.board = S.board.filter(x => x !== id);
    // 접시 자리 다시 정렬
    S.eatFx.push({ x: slot.x, y: slot.y, start: now() });
    try{ LP.sfx.nom(); }catch(e){}
    if(idx >= 0) LP.sparks(fxEl, slot.x / W * fxEl.clientWidth, slot.y / H * fxEl.clientHeight, 7, ['😋','✨','💛']);
    syncFondueUI();
    const avail = nextAvailable();
    if(avail && (!getDipper(S.selected) || getDipper(S.selected).dipped || getDipper(S.selected).eaten)){ S.selected = avail.id; }
    syncFondueUI();
    if(S.dippers.every(x => x.eaten)){
      LP.host.cheer('kitchen', '와! 다 먹었어! 맛있었어요? 😋');
      LP.toast('🎉 냠냠 다 먹었어! 맛있었어요!', 2200);
      LP.sparks(fxEl, fxEl.clientWidth / 2, fxEl.clientHeight / 2, 14, ['🎉','✨','🧀','🍫','💛']);
    } else {
      LP.host.cheer('kitchen', LP.pick(['냠냠! 치즈가 쭉쭉 늘어나~', '음~ 최고야 😋', '정말 잘한다 👏']));
    }
  }
  function yumButton(){
    const firstId = S.board[0];
    if(firstId){ eatDipper(firstId); return; }
    if(S.anim){ LP.toast('퐁듀에 푹 담그는 중~ 잠깐만! 🫕', 1400); return; }
    if(S.dippers.every(x => x.eaten)){ LP.toast('다 먹었어! 🔄 새 냄비를 눌러 봐 😋', 1700); return; }
    LP.toast('먼저 냄비를 콕 눌러 재료를 퐁듀에 찍어 봐! 🫕', 1800);
  }
  function resetFondue(silent){
    S.dippers.forEach(d => { d.dipped = false; d.eaten = false; });
    S.board = []; S.anim = null; S.eatFx = [];
    S.selected = DIP_DEF[0].id;
    syncFondueUI();
    if(!silent){ LP.toast('🫕 새 냄비 준비 완료!'); try{ LP.sfx.popSoft(); }catch(e){} }
  }

  /* v1.3 — 치즈(초코) 코팅을 한눈에 쏙! 보이게: 아랫도리를 감싸는 두툼한 수채화 코팅 + 뚝뚝 방울 + 윤기 */
  function drawFondueCoat(x, y, s, C, idx, alpha){
    const w = s * 0.82;
    const ty = y + s * 0.08;          // 코팅이 시작되는 높이 (재료 아랫도리를 넉넉히 감싸요)
    const a = (alpha == null) ? 1 : alpha;
    ctx.save();
    ctx.globalAlpha = a;
    const rnd = seeded(9000 + (idx || 0) * 37);
    // 1) 접시 위에 살짝 번진 치즈 웅덩이
    ctx.beginPath(); ctx.ellipse(x, y + s * 0.47, w * 0.57, s * 0.115, 0, 0, Math.PI * 2);
    ctx.fillStyle = C.puddle; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = C.puddleEdge; ctx.stroke();
    // 2) 재료 아랫도리를 감싸는 코팅 덩어리 (윗선은 살짝 물결~)
    const cg = ctx.createLinearGradient(0, ty - s * 0.04, 0, y + s * 0.48);
    cg.addColorStop(0, C.coatLight); cg.addColorStop(0.5, C.coatBase); cg.addColorStop(1, C.coatDeep);
    ctx.beginPath();
    ctx.moveTo(x - w * 0.46, ty + s * 0.03);
    ctx.quadraticCurveTo(x - w * 0.24, ty - s * 0.05, x - w * 0.02, ty + s * 0.01);
    ctx.quadraticCurveTo(x + w * 0.22, ty + s * 0.07, x + w * 0.46, ty - s * 0.01);
    ctx.bezierCurveTo(x + w * 0.52, y + s * 0.30, x + w * 0.42, y + s * 0.41, x + w * 0.22, y + s * 0.42);
    ctx.bezierCurveTo(x + w * 0.10, y + s * 0.43, x - w * 0.10, y + s * 0.43, x - w * 0.22, y + s * 0.42);
    ctx.bezierCurveTo(x - w * 0.42, y + s * 0.41, x - w * 0.52, y + s * 0.30, x - w * 0.46, ty + s * 0.03);
    ctx.closePath();
    ctx.fillStyle = cg; ctx.fill();
    ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.strokeStyle = C.coatLine; ctx.stroke();
    // 3) 아래로 뚝뚝 흘러내리는 치즈 방울 2개 (등굴고 통통하게)
    const drips = [
      [-0.19, 0.055 + rnd() * 0.035, 0.070],
      [0.20, 0.02 + rnd() * 0.03, 0.058]
    ];
    drips.forEach(([dx, len, r]) => {
      const cx = x + dx * w, cy = y + s * 0.42, rr0 = r * s, ll = len * s;
      const dg = ctx.createLinearGradient(0, cy, 0, cy + ll + rr0 * 2);
      dg.addColorStop(0, C.coatBase); dg.addColorStop(1, C.coatDeep);
      ctx.beginPath();
      ctx.moveTo(cx - rr0, cy);
      ctx.bezierCurveTo(cx - rr0, cy + ll * 0.7, cx - rr0 * 0.85, cy + ll + rr0, cx, cy + ll + rr0);
      ctx.bezierCurveTo(cx + rr0 * 0.85, cy + ll + rr0, cx + rr0, cy + ll * 0.7, cx + rr0, cy);
      ctx.closePath();
      ctx.fillStyle = dg; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = C.coatLine; ctx.stroke();
      ctx.fillStyle = C.coatShine;
      ctx.beginPath(); ctx.ellipse(cx - rr0 * 0.3, cy + ll + rr0 * 0.45, rr0 * 0.24, rr0 * 0.34, 0, 0, Math.PI * 2); ctx.fill();
    });
    // 4) 코팅 윗선 밝은 테두리 + 윤기 반짝
    ctx.save();
    ctx.strokeStyle = C.coatShine; ctx.globalAlpha = 0.5 * a; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - w * 0.32, ty + s * 0.03);
    ctx.quadraticCurveTo(x - w * 0.14, ty - s * 0.015, x + w * 0.04, ty + s * 0.035);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = C.coatShine;
    ctx.beginPath(); ctx.ellipse(x - w * 0.2, y + s * 0.22, w * 0.2, s * 0.04, -0.16, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + w * 0.24, y + s * 0.36, w * 0.06, s * 0.02, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawFondue(t){
    const C = CONTENTS[S.tab === 'choco' ? 'choco' : 'cheese'];
    const cx = POT_X;
    const rimY = 318;

    /* 탁자 위 냄비 받침 + 작은 불꽃 */
    const st = ctx.createLinearGradient(0, 470, 0, 560);
    st.addColorStop(0, '#4a4038'); st.addColorStop(1, '#221b16');
    rr(ctx, cx - 96, 486, 192, 58, 14); ctx.fillStyle = st; ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,170,.25)'; ctx.lineWidth = 3; rr(ctx, cx - 88, 492, 176, 12, 6); ctx.stroke();
    // 받침 불꽃
    for(let i = 0; i < 5; i++){
      const fx = cx - 44 + i * 22;
      const fh = 22 + Math.sin(t / 140 + i * 1.9) * 8;
      const g = ctx.createLinearGradient(0, 546, 0, 546 - fh);
      g.addColorStop(0, 'rgba(255,120,30,.9)'); g.addColorStop(0.6, 'rgba(255,190,70,.85)'); g.addColorStop(1, 'rgba(255,235,150,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(fx - 8, 546); ctx.quadraticCurveTo(fx - 5, 546 - fh * 0.5, fx, 546 - fh);
      ctx.quadraticCurveTo(fx + 5, 546 - fh * 0.5, fx + 8, 546); ctx.closePath(); ctx.fill();
    }

    /* 냄비 그림자 */
    ctx.save();
    ctx.fillStyle = 'rgba(40,18,6,.35)';
    ctx.beginPath(); ctx.ellipse(cx, 548, 140, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    /* 냄비 손잡이 */
    ctx.fillStyle = '#7c1d18';
    rr(ctx, cx - 196, rimY + 6, 54, 30, 15); ctx.fill();
    rr(ctx, cx + 142, rimY + 6, 54, 30, 15); ctx.fill();
    ctx.fillStyle = 'rgba(255,200,150,.35)';
    rr(ctx, cx - 190, rimY + 11, 40, 7, 4); ctx.fill();
    rr(ctx, cx + 148, rimY + 11, 40, 7, 4); ctx.fill();

    /* 냄비 몸통 (빨간 에나멜) */
    const pg = ctx.createLinearGradient(cx - 150, 0, cx + 150, 0);
    pg.addColorStop(0, '#8f221c'); pg.addColorStop(0.22, '#c9403a'); pg.addColorStop(0.5, '#e2605a'); pg.addColorStop(0.72, '#b93630'); pg.addColorStop(1, '#7d1c17');
    ctx.beginPath();
    ctx.moveTo(cx - 150, rimY);
    ctx.bezierCurveTo(cx - 146, rimY + 90, cx - 128, rimY + 150, cx - 104, rimY + 176);
    ctx.quadraticCurveTo(cx, rimY + 202, cx + 104, rimY + 176);
    ctx.bezierCurveTo(cx + 128, rimY + 150, cx + 146, rimY + 90, cx + 150, rimY);
    ctx.closePath();
    ctx.fillStyle = pg; ctx.fill();
    // 에나멜 하이라이트
    ctx.save();
    ctx.globalAlpha = .28; ctx.fillStyle = '#fff3e0';
    ctx.beginPath(); ctx.ellipse(cx - 78, rimY + 70, 16, 52, 0.18, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // 냄비 테두리
    ctx.beginPath(); ctx.ellipse(cx, rimY, 152, 42, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#6d1611'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx, rimY, 152, 42, 0, 0, Math.PI * 2);
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,190,150,.35)'; ctx.stroke();

    /* 보글보글 내용물 */
    ctx.save();
    ctx.beginPath(); ctx.ellipse(cx, rimY + 4, 134, 34, 0, 0, Math.PI * 2); ctx.clip();
    const cg = ctx.createRadialGradient(cx - 30, rimY - 6, 10, cx, rimY + 8, 150);
    cg.addColorStop(0, C.light); cg.addColorStop(0.55, C.base); cg.addColorStop(1, C.dark);
    ctx.fillStyle = cg; ctx.fillRect(cx - 150, rimY - 40, 300, 90);
    // 출렁임 물결
    ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 4;
    for(let k = 0; k < 2; k++){
      ctx.beginPath();
      for(let x = -130; x <= 130; x += 10){
        const y = rimY + 4 + (k === 0 ? -8 : 8) + Math.sin(x / 24 + t / 300 + k * 1.6) * 5;
        if(x === -130) ctx.moveTo(cx + x, y); else ctx.lineTo(cx + x, y);
      }
      ctx.stroke();
    }
    // 방울
    const rnd = seeded(4711);
    for(let i = 0; i < 9; i++){
      const bx = cx + (rnd() * 2 - 1) * 108;
      const off = rnd() * 26;
      const phase = ((t / (900 + rnd() * 700)) + rnd()) % 1;
      const rr0 = 3 + phase * (11 + rnd() * 9);
      const by = rimY + 4 + off - phase * 12;
      ctx.beginPath(); ctx.arc(bx, by, rr0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,' + (0.16 * (1 - phase)).toFixed(3) + ')';
      ctx.fill();
      ctx.lineWidth = 2.4; ctx.strokeStyle = 'rgba(255,255,255,' + (0.5 * (1 - phase)).toFixed(3) + ')'; ctx.stroke();
    }
    ctx.restore();
    // 보글 방울 소리 (가끔)
    if(now() - lastBubble > 760 && !S.anim){
      lastBubble = now();
      try{ LP.sfx.bubble(0, 0.8 + Math.random() * 0.5); }catch(e){}
    }

    /* 김 모락모락 */
    drawSteam(cx, rimY - 26, t, 5, 150);

    /* v1.2 감성 원목 곡선 트레이(fondue-board.webp) 위에 담긴 재료 */
    const bx = TRAY.x, by = TRAY.y, bw = TRAY.w, bh = TRAY.h;
    ctx.save();
    ctx.shadowColor = 'rgba(16,6,2,.55)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10;
    if(boardImg){
      ctx.drawImage(boardImg, bx, by, bw, bh);
    } else {
      const bg = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
      bg.addColorStop(0, '#c08a52'); bg.addColorStop(0.5, '#a06c3d'); bg.addColorStop(1, '#7b4e29');
      rr(ctx, bx + 14, by + 20, bw - 28, bh - 40, 118); ctx.fillStyle = bg; ctx.fill();
    }
    ctx.restore();
    // 트레이 위 작은 나무 팻말 (트레이 바로 위)
    ctx.save();
    ctx.font = '700 19px Jua, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const lbl = '🫕 퐁듀 접시';
    const tw = ctx.measureText(lbl).width + 26;
    const tagY = 70;
    rr(ctx, bx + bw / 2 - tw / 2, tagY, tw, 30, 15); ctx.fillStyle = 'rgba(44,27,15,.78)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,150,.45)'; ctx.lineWidth = 1.6; rr(ctx, bx + bw / 2 - tw / 2, tagY, tw, 30, 15); ctx.stroke();
    ctx.fillStyle = '#ffe9c2'; ctx.fillText(lbl, bx + bw / 2, tagY + 16);
    ctx.restore();

    // 담긴 재료 그리기 (2열 × 6줄 — v1.3: 더 큼직하게 + 치즈 코팅이 한눈에!)
    S.board.forEach((id, i) => {
      const d = getDipper(id), sl = SLOTS[i]; if(!d || !sl) return;
      const bob = Math.sin(t / 420 + i * 1.3) * 2;
      // 웅덩이 그림자 → 재료 → 두툼한 치즈 코팅(반을 덮고 뚝뚝 흘러내림)
      ctx.fillStyle = 'rgba(74,34,8,.22)';
      ctx.beginPath(); ctx.ellipse(sl.x, sl.y + FOOD_SIZE * 0.54 + bob, FOOD_SIZE * 0.40, FOOD_SIZE * 0.13, 0, 0, Math.PI * 2); ctx.fill();
      emoji(ctx, d.emoji, sl.x, sl.y - 2 + bob, FOOD_SIZE);
      drawFondueCoat(sl.x, sl.y - 2 + bob, FOOD_SIZE, C, i, 1);
      // 반짝
      ctx.fillStyle = 'rgba(255,250,220,.9)';
      ctx.beginPath(); ctx.arc(sl.x - FOOD_SIZE * 0.28, sl.y - FOOD_SIZE * 0.28 + bob, 2.6, 0, Math.PI * 2); ctx.fill();
    });

    /* 찍는 중 애니메이션 */
    if(S.anim){
      const a = S.anim;
      const u = Math.min(1, (now() - a.start) / a.dur);
      const d = a.dipper;
      const homeP = { x: POT_X + 250, y: 140 };
      const potP = { x: cx, y: rimY + 4 };
      const liftP = { x: cx + 40, y: rimY - 54 };
      const slotP = { x: a.slot.x, y: a.slot.y - 4 };
      let p;
      let coatA = 0;
      if(u < 0.36){
        const k = u / 0.36; const e = k * k;
        p = { x: homeP.x + (potP.x - homeP.x) * e, y: homeP.y + (potP.y - homeP.y) * e };
      } else if(u < 0.64){
        const k = (u - 0.36) / 0.28;
        p = { x: potP.x + Math.sin(k * Math.PI * 2) * 46, y: potP.y + Math.sin(k * Math.PI * 5) * 8 };
        coatA = Math.min(1, k * 1.4);
        if(!a.sounds.a && k > 0.15){ a.sounds.a = true; try{ LP.sfx.bubble(.02, 1.1); }catch(e){} ringRipple(cx, rimY + 4); }
        if(!a.sounds.b && k > 0.62){ a.sounds.b = true; try{ LP.sfx.bubble(.02, 1.4); }catch(e){} ringRipple(cx + 30, rimY + 4); }
      } else {
        const k = (u - 0.64) / 0.36; const e = 1 - Math.pow(1 - k, 3);
        p = { x: liftP.x + (slotP.x - liftP.x) * e, y: liftP.y + (slotP.y - liftP.y) * e };
        coatA = 1;
      }
      // 포크 막대
      ctx.save();
      ctx.strokeStyle = 'rgba(210,170,110,.9)'; ctx.lineWidth = 8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(884, 22); ctx.lineTo(p.x, p.y); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,235,200,.55)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(884, 22); ctx.lineTo(p.x, p.y); ctx.stroke();
      ctx.restore();
      // 재료 → 코팅 (냄비에서 나온 재료에 치즈가 쏙 배는 중)
      emoji(ctx, d.emoji, p.x, p.y, 60);
      if(coatA > 0){
        drawFondueCoat(p.x, p.y, 60, C, 0, coatA);
      }
      if(u >= 1) finishDip();
    }

    /* 냠냠 이펙트 */
    S.eatFx = S.eatFx.filter(f => {
      const k = (now() - f.start) / 720;
      if(k >= 1) return false;
      ctx.save(); ctx.globalAlpha = 1 - k;
      ctx.font = '58px ' + EMOJI_FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('😋', f.x, f.y - 10 - k * 46);
      ctx.restore();
      return true;
    });
  }

  let ripples = [];
  function ringRipple(x, y){ ripples.push({ x: x, y: y, start: now() }); }
  function drawRipples(){
    ripples = ripples.filter(rp => {
      const k = (now() - rp.start) / 620;
      if(k >= 1) return false;
      ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,' + (0.6 * (1 - k)).toFixed(3) + ')'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(rp.x, rp.y, 20 + k * 90, 8 + k * 26, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      return true;
    });
  }

  function drawSteam(cx, baseY, t, n, height){
    ctx.save();
    for(let i = 0; i < n; i++){
      const phase = (t / 2800 + i / n) % 1;
      const x0 = cx - 80 + i * (160 / Math.max(1, n - 1));
      const y0 = baseY - phase * height * 0.4;
      const sway = Math.sin(t / 700 + i * 1.4 + phase * 4) * 16;
      const alpha = Math.sin(Math.PI * Math.min(1, phase * 1.15)) * 0.34;
      if(alpha <= 0) continue;
      const grd = ctx.createLinearGradient(0, y0, 0, y0 - height);
      grd.addColorStop(0, 'rgba(255,250,240,' + (alpha * 0.4).toFixed(3) + ')');
      grd.addColorStop(0.5, 'rgba(255,250,240,' + alpha.toFixed(3) + ')');
      grd.addColorStop(1, 'rgba(255,250,240,0)');
      ctx.strokeStyle = grd; ctx.lineWidth = 13 - i * 0.8; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.bezierCurveTo(x0 + sway, y0 - height * 0.35, x0 - sway, y0 - height * 0.65, x0 + sway * 0.6, y0 - height);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* =========================================================
     ☕ 핫코코아
     ========================================================= */
  function resetCocoa(silent){
    if(creamCtx) creamCtx.clearRect(0, 0, W, H);
    if(cinnaCtx) cinnaCtx.clearRect(0, 0, W, H);
    S.marsh = []; S.cinnaSpecks = []; S.creamBlobs = []; S.sipT = 0; S.sipped = false; S.marshFull = false; lastMarsh = null;
    if(!silent){ LP.toast('☕ 새 핫코코아 한 잔!'); try{ LP.sfx.popSoft(); }catch(e){} }
  }
  function stampCream(x, y){
    if(!creamCtx) return;
    // 컵 위(rim y=338)보다 높이 쌓을수록 살짝 더 크고 풍성한 소용돌이 한 숟갈 — 위쪽 천장 없음!
    const above = LP.clamp((338 - y) / 210, 0, 1);
    const r = (23 + Math.random() * 7) * (1 + above * 0.26);
    // 부드러운 그림자
    creamCtx.fillStyle = 'rgba(112,80,50,.20)';
    creamCtx.beginPath(); creamCtx.ellipse(x, y + r * 0.56, r * 1.02, r * 0.52, 0, 0, Math.PI * 2); creamCtx.fill();
    const blots = [[0, 0, r], [r * 0.72, r * 0.24, r * 0.8], [-r * 0.72, r * 0.3, r * 0.72],
      [0, -r * 0.55, r * 0.74], [0, r * 0.5, r * 0.76], [r * 0.34, -r * 0.44, r * 0.48], [-r * 0.36, -r * 0.4, r * 0.46]];
    blots.forEach(([dx, dy, rr0]) => {
      const g = creamCtx.createRadialGradient(x + dx - rr0 * 0.3, y + dy - rr0 * 0.35, 2, x + dx, y + dy, rr0);
      g.addColorStop(0, '#fffdf6'); g.addColorStop(0.65, '#fdf3df'); g.addColorStop(1, '#ecd9b8');
      creamCtx.fillStyle = g;
      creamCtx.beginPath(); creamCtx.arc(x + dx, y + dy, rr0, 0, Math.PI * 2); creamCtx.fill();
    });
    // 부드러운 하이라이트 소용돌이 + 살짝 갈색 휘핑 결
    creamCtx.lineCap = 'round';
    creamCtx.strokeStyle = 'rgba(255,255,255,.75)'; creamCtx.lineWidth = Math.max(2.4, r * 0.14);
    creamCtx.beginPath(); creamCtx.arc(x - r * 0.08, y - r * 0.1, r * 0.48, 3.5, 5.25); creamCtx.stroke();
    creamCtx.strokeStyle = 'rgba(205,170,122,.55)'; creamCtx.lineWidth = 3;
    creamCtx.beginPath(); creamCtx.arc(x, y, r * 0.62, 0.3, 2.2); creamCtx.stroke();
    S.creamBlobs.push({ x: x, y: y });
  }
  function ensureMarshSprite(){
    if(marshSprite) return marshSprite;
    const c = document.createElement('canvas'); c.width = 48; c.height = 44;
    const x = c.getContext('2d');
    x.fillStyle = 'rgba(50,22,8,.35)'; rr(x, 2, 7, 34, 27, 9); x.fill();
    const gg = x.createLinearGradient(6, 4, 40, 34);
    gg.addColorStop(0, '#fffdf8'); gg.addColorStop(0.6, '#fdf0e2'); gg.addColorStop(1, '#eecfb8');
    rr(x, 4, 4, 34, 28, 9); x.fillStyle = gg; x.fill();
    x.strokeStyle = 'rgba(200,150,120,.5)'; x.lineWidth = 2; rr(x, 4, 4, 34, 28, 9); x.stroke();
    x.strokeStyle = 'rgba(255,255,255,.8)'; x.lineWidth = 2.4; x.lineCap = 'round';
    x.beginPath(); x.moveTo(10, 10); x.lineTo(24, 9); x.stroke();
    marshSprite = c;
    return c;
  }
  function placeMarsh(x, y){
    // v1.2 — 컵 입술 제한 없음! 휘핑크림 위든 컵 주변이든 캔버스 어디든, 최대 400개까지 톡톡!
    if(S.marsh.length >= MARSH_MAX){
      if(!S.marshFull){ S.marshFull = true; LP.toast('🍬 마시멜로가 무려 ' + MARSH_MAX + '개! 대박!', 1700); }
      return;
    }
    const px = LP.clamp(x + LP.rand(-7, 7), 14, 886);
    const py = LP.clamp(y + LP.rand(-5, 5), 12, 660);
    S.marsh.push({ x: px, y: py, rot: LP.rand(-0.4, 0.4), s: LP.rand(0.86, 1.12) });
    if(now() - lastMarshSfx > 34){ lastMarshSfx = now(); try{ LP.sfx.tok(); }catch(e){} }
  }
  function sprinkleCinna(x, y){
    if(!cinnaCtx) return;
    for(let i = 0; i < 7; i++){
      const a = Math.random() * Math.PI * 2, d = Math.random() * 34;
      const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
      cinnaCtx.fillStyle = LP.pick(['rgba(150,86,40,.55)', 'rgba(190,120,60,.5)', 'rgba(120,66,30,.45)', 'rgba(240,220,190,.6)']);
      cinnaCtx.beginPath(); cinnaCtx.arc(px, py, 1.2 + Math.random() * 1.8, 0, Math.PI * 2); cinnaCtx.fill();
    }
  }
  function sipCocoa(){
    S.sipped = true;
    S.sipT = now();
    try{ LP.sfx.sip(); }catch(e){}
    LP.host.cheer('kitchen', LP.pick(['음~ 달콤 따뜻해! ☕', '몸이 녹아~ 😋', '한 모금 더! 😋']));
    LP.toast(S.creamBlobs.length + S.marsh.length + S.cinnaSpecks.length > 0 ? '☕ 꿀꺽~ 완성한 핫코코아를 마셨어!' : '☕ 꿀꺽~ 따뜻한 코코아 한 모금!', 1700);
  }

  function drawCocoa(t){
    const cx = 450;
    // 접시(빨간 트레이) + 그림자
    ctx.save();
    ctx.fillStyle = 'rgba(30,14,6,.4)';
    ctx.beginPath(); ctx.ellipse(cx, 616, 215, 36, 0, 0, Math.PI * 2); ctx.fill();
    const tg = ctx.createLinearGradient(0, 560, 0, 650);
    tg.addColorStop(0, '#b7342c'); tg.addColorStop(1, '#7e1d18');
    ctx.beginPath(); ctx.ellipse(cx, 604, 206, 42, 0, 0, Math.PI * 2); ctx.fillStyle = tg; ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,214,170,.35)'; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx, 596, 190, 33, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,160,120,.25)'; ctx.fill();
    ctx.restore();

    // 머그잔 손잡이
    ctx.save();
    ctx.strokeStyle = '#efe3d0'; ctx.lineWidth = 30; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx + 148, 458, 58, -Math.PI * 0.42, Math.PI * 0.42); ctx.stroke();
    ctx.strokeStyle = '#c9b697'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(cx + 148, 458, 58, -Math.PI * 0.42, Math.PI * 0.42); ctx.stroke();
    ctx.restore();

    // 머그 본체 (크림빛 세라믹)
    const mg = ctx.createLinearGradient(cx - 152, 0, cx + 152, 0);
    mg.addColorStop(0, '#d8c8ae'); mg.addColorStop(0.24, '#fffaf0'); mg.addColorStop(0.55, '#fdf3e0'); mg.addColorStop(0.82, '#e8d6ba'); mg.addColorStop(1, '#c4ad8c');
    ctx.beginPath();
    ctx.moveTo(cx - 152, 338);
    ctx.bezierCurveTo(cx - 152, 500, cx - 132, 598, cx - 104, 604);
    ctx.quadraticCurveTo(cx, 638, cx + 104, 604);
    ctx.bezierCurveTo(cx + 132, 598, cx + 152, 500, cx + 152, 338);
    ctx.closePath();
    ctx.fillStyle = mg; ctx.fill();
    // 북유럽 자수 띠 (빨간 눈꽃 무늬)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - 152, 338);
    ctx.bezierCurveTo(cx - 152, 500, cx - 132, 598, cx - 104, 604);
    ctx.quadraticCurveTo(cx, 638, cx + 104, 604);
    ctx.bezierCurveTo(cx + 132, 598, cx + 152, 500, cx + 152, 338);
    ctx.closePath(); ctx.clip();
    ctx.fillStyle = 'rgba(192,52,43,.88)';
    ctx.fillRect(cx - 160, 470, 320, 12);
    ctx.fillRect(cx - 160, 512, 320, 6);
    ctx.fillRect(cx - 160, 530, 320, 6);
    for(let i = 0; i < 9; i++){
      const px = cx - 128 + i * 32;
      ctx.beginPath();
      ctx.moveTo(px, 486); ctx.lineTo(px + 12, 500); ctx.lineTo(px, 506); ctx.lineTo(px - 12, 500); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // 입술 테두리
    ctx.beginPath(); ctx.ellipse(cx, 338, 152, 48, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#f8ecdb'; ctx.fill();
    ctx.lineWidth = 6; ctx.strokeStyle = '#c8b18f'; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx, 340, 132, 39, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#5c2e16'; ctx.fill();

    // 핫코코아 표면
    const lg = ctx.createRadialGradient(cx - 36, 330, 6, cx, 344, 130);
    lg.addColorStop(0, '#8e5229'); lg.addColorStop(0.55, '#6b3a1c'); lg.addColorStop(1, '#48240f');
    ctx.beginPath(); ctx.ellipse(cx, 342, 126, 34, 0, 0, Math.PI * 2); ctx.fillStyle = lg; ctx.fill();
    // 표면 출렁임 링
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,220,170,.25)';
    ctx.beginPath(); ctx.ellipse(cx, 342, 88 + Math.sin(t / 600) * 5, 23 + Math.sin(t / 600) * 1.5, 0, 0, Math.PI * 2); ctx.stroke();

    // 휘핑크림 레이어 → 그 위에 마시멜로 톡톡톡(최대 400개, 어디든!) → 시나몬 가루
    if(creamCtx) ctx.drawImage(creamCanvas, 0, 0);
    if(S.marsh.length){
      const sp = ensureMarshSprite();
      for(let i = 0; i < S.marsh.length; i++){
        const m = S.marsh[i];
        const k = m.s * (0.82 + (m.y - 12) / 648 * 0.36);
        ctx.save();
        ctx.translate(m.x, m.y); ctx.rotate(m.rot); ctx.scale(k, k);
        ctx.drawImage(sp, -21, -18, 48, 44);
        ctx.restore();
      }
    }
    if(cinnaCtx) ctx.drawImage(cinnaCanvas, 0, 0);

    // 김 모락모락
    drawSteam(cx, 282, t, 4, 150);

    // 꿀꺽~ 표시
    if(S.sipT){
      const k = (now() - S.sipT) / 1000;
      if(k < 1){
        ctx.save(); ctx.globalAlpha = Math.sin(Math.PI * Math.min(1, k * 1.1)); ctx.font = '700 44px Jua, sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = '#fff3d8'; ctx.strokeStyle = 'rgba(60,30,10,.65)'; ctx.lineWidth = 8; ctx.lineJoin = 'round';
        ctx.strokeText('꿀꺽~', cx + 6, 392 - k * 34); ctx.fillText('꿀꺽~', cx + 6, 392 - k * 34);
        ctx.restore();
      } else { S.sipT = 0; }
    }

    // 코코아 잔 장식: 시나몬 스틱 & 코코아 빈
    ctx.save(); ctx.translate(748, 566); ctx.rotate(-0.5);
    ctx.fillStyle = '#7a4a22'; rr(ctx, -10, -66, 20, 132, 9); ctx.fill();
    ctx.fillStyle = 'rgba(255,210,150,.35)'; rr(ctx, -5, -62, 6, 124, 3); ctx.fill();
    ctx.restore();
    [[640, 590, 0.3], [664, 606, -0.4], [628, 612, 0.1]].forEach(([bx, by, rot]) => {
      ctx.save(); ctx.translate(bx, by); ctx.rotate(rot);
      const bg2 = ctx.createLinearGradient(0, -12, 0, 12);
      bg2.addColorStop(0, '#7c4624'); bg2.addColorStop(1, '#4a2612');
      ctx.fillStyle = bg2; ctx.beginPath(); ctx.ellipse(0, 0, 13, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,210,160,.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-8, 0); ctx.quadraticCurveTo(0, 3, 8, 0); ctx.stroke();
      ctx.restore();
    });
  }

  /* =========================================================
     렌더 루프
     ========================================================= */
  function render(){
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if(bgImg) drawCover(ctx, bgImg, 0, 0, W, H);
    else { ctx.fillStyle = '#6b4423'; ctx.fillRect(0, 0, W, H); }
    // 바닥 비네트
    const vg = ctx.createRadialGradient(W / 2, H * 0.46, H * 0.3, W / 2, H / 2, H * 0.86);
    vg.addColorStop(0, 'rgba(20,10,4,0)'); vg.addColorStop(1, 'rgba(20,10,4,.42)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    const t = now();
    if(S.tab === 'cocoa') drawCocoa(t);
    else { drawRipples(); drawFondue(t); }
  }
  function loop(){
    if(!S.active) return;
    render();
    rafId = requestAnimationFrame(loop);
  }

  /* =========================================================
     탭 · 도구 전환
     ========================================================= */
  function setTab(tab){
    if(['cheese', 'choco', 'cocoa'].indexOf(tab) < 0) return;
    const wasCocoa = S.tab === 'cocoa';
    S.tab = tab;
    document.querySelectorAll('#kitchen-tabs .tab').forEach(b => b.classList.toggle('on', b.dataset.kitchenTab === tab));
    const fonduePanel = LP.$('fondue-panel'), cocoaPanel = LP.$('cocoa-panel');
    if(tab === 'cocoa'){
      if(fonduePanel) fonduePanel.hidden = true;
      if(cocoaPanel) cocoaPanel.hidden = false;
    } else {
      if(fonduePanel) fonduePanel.hidden = false;
      if(cocoaPanel) cocoaPanel.hidden = true;
      if(wasCocoa || S.fondueKind !== tab){ resetFondue(true); }
      S.fondueKind = tab;
      syncFondueUI();
    }
    try{ LP.sfx.popSoft(); }catch(e){}
    LP.host.say('kitchen', tab === 'cocoa' ? '☕ 뜨끈한 핫코코아 만들어 볼까?' : (tab === 'choco' ? '🍫 초코 퐁듀 보글보글!' : '🧀 치즈 퐁듀 보글보글!'), { ms: 1900 });
  }
  function setTool(tool){
    S.tool = tool;
    document.querySelectorAll('#cocoa-tools .chip').forEach(b => b.classList.toggle('on', b.dataset.tool === tool));
    const hint = LP.$('cocoa-hint');
    if(hint) hint.textContent = tool === 'whip' ? '🧁 컵 위를 꾹 끌면 휘핑크림이 쭉쭉! 맨 위까지 높이높이 쌓아 보세요'
      : tool === 'marsh' ? '🍬 컵 위 아무 곳이나 톡톡! 휘핑크림 위에도 어디든 마구 뿌려져요 (최대 400개)'
      : '✨ 컵 위를 쓱쓱 문지르면 시나몬 가루가 사르르~';
    try{ LP.sfx.tick(); }catch(e){}
  }

  /* =========================================================
     캔버스 포인터
     ========================================================= */
  function pt(e){
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
  }
  function onDown(e){
    if(e.cancelable) e.preventDefault();
    const p = pt(e);
    if(S.tab === 'cocoa'){
      dragging = true;
      pointerId = e.pointerId;
      try{ canvas.setPointerCapture(e.pointerId); }catch(err){}
      lastMarsh = { x: p.x, y: p.y };
      handleCocoaAt(p.x, p.y, true);
      return;
    }
    // 퐁듀: 접시 위 재료 탭 → 냠냠 / 그 밖은 냄비에 찍기
    const hit = S.board.map((id, i) => ({ id: id, i: i, sl: SLOTS[i] })).reverse().find(o => {
      const dx = p.x - o.sl.x, dy = p.y - o.sl.y;
      return dx * dx + dy * dy < 38 * 38;
    });
    if(hit){ eatDipper(hit.id); return; }
    dipSelected();
  }
  function onMove(e){
    if(!dragging || S.tab !== 'cocoa') return;
    if(e.cancelable) e.preventDefault();
    const p = pt(e);
    handleCocoaAt(p.x, p.y, false);
  }
  function onUp(e){
    if(!dragging) return;
    dragging = false; pointerId = null;
    try{ canvas.releasePointerCapture(e.pointerId); }catch(err){}
  }
  function handleCocoaAt(x, y, isDown){
    if(S.tool === 'whip'){
      // 화면 맨 위 끝까지 — 보이지 않는 천장 없이 휘핑크림을 높이높이 쌓을 수 있어요!
      const tx = LP.clamp(x, 34, 866);
      const ty = LP.clamp(y, 20, 624);
      const last = S.creamBlobs[S.creamBlobs.length - 1];
      const dist = last ? Math.hypot(tx - last.x, ty - last.y) : 999;
      if(isDown || dist > 24){
        stampCream(tx, ty);
        S.cinnaSpecks.push(1);
        if(now() - lastSquirt > 90){ lastSquirt = now(); try{ LP.sfx.squirt(); }catch(e){} }
      }
    } else if(S.tool === 'marsh'){
      if(isDown){
        if(lastMarsh && Math.abs(lastMarsh.x - x) < 10 && Math.abs(lastMarsh.y - y) < 10 && now() - lastMarsh.t < 120) return;
        lastMarsh = { x: x, y: y, t: now() };
        placeMarsh(x, y);
      } else {
        if(!lastMarsh){ lastMarsh = { x: x, y: y, t: now() }; placeMarsh(x, y); return; }
        const d = Math.hypot(x - lastMarsh.x, y - lastMarsh.y);
        if(d < 13) return;
        const n = Math.min(14, Math.max(1, Math.floor(d / 14)));
        for(let i = 1; i <= n; i++) placeMarsh(lastMarsh.x + (x - lastMarsh.x) * i / n, lastMarsh.y + (y - lastMarsh.y) * i / n);
        lastMarsh = { x: x, y: y, t: now() };
      }
    } else if(S.tool === 'cinna'){
      const last = S._lastCinna || { x: -999, y: -999 };
      if(isDown || Math.hypot(x - last.x, y - last.y) > 12){
        S._lastCinna = { x: x, y: y };
        sprinkleCinna(x, y);
        S.cinnaSpecks.push(1);
        if(now() - lastSprinkle > 110){ lastSprinkle = now(); try{ LP.sfx.sprinkle(); }catch(e){} }
      }
    }
  }

  /* =========================================================
     초기화
     ========================================================= */
  function fitStage(){
    if(!elStageCol || !elCard) return;
    LP.fitStage(elStageCol, elCard, 480, 640);
  }
  function scheduleFit(){
    requestAnimationFrame(fitStage);
    setTimeout(fitStage, 60);
  }
  function init(){
    canvas = LP.$('kitchen-canvas');
    if(!canvas) return;
    ctx = canvas.getContext('2d');
    fxEl = LP.$('kitchen-fx');
    elCard = LP.$('kitchen-stage-card');
    elStageCol = document.querySelector('#screen-kitchen .stage-col');
    creamCanvas = document.createElement('canvas'); creamCanvas.width = W; creamCanvas.height = H;
    creamCtx = creamCanvas.getContext('2d');
    cinnaCanvas = document.createElement('canvas'); cinnaCanvas.width = W; cinnaCanvas.height = H;
    cinnaCtx = cinnaCanvas.getContext('2d');
    LP.loadImg(LP.ASSETS.table).then(im => { bgImg = im; }).catch(() => {});
    LP.loadImg(LP.ASSETS['fondue-board']).then(im => { boardImg = im; }).catch(() => {});

    document.querySelectorAll('#kitchen-tabs .tab').forEach(b => LP.tap(b, () => setTab(b.dataset.kitchenTab)));
    document.querySelectorAll('#fondue-dippers .chip').forEach(b => LP.tap(b, () => selectDipper(b.dataset.dip)));
    document.querySelectorAll('#cocoa-tools .chip').forEach(b => LP.tap(b, () => setTool(b.dataset.tool)));
    LP.tap(LP.$('fondue-yum'), yumButton);
    LP.tap(LP.$('fondue-reset'), () => resetFondue(false));
    LP.tap(LP.$('cocoa-sip'), sipCocoa);
    LP.tap(LP.$('cocoa-reset'), () => resetCocoa(false));

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('pointerleave', onUp);

    S.fondueKind = 'cheese';
    syncFondueUI();
    window.addEventListener('resize', () => { if(S.active) scheduleFit(); });
    if(typeof ResizeObserver !== 'undefined' && elStageCol){
      try{ new ResizeObserver(() => { if(S.active) fitStage(); }).observe(elStageCol); }catch(e){}
    }
  }

  LP.rooms.kitchen = {
    enter(){
      S.active = true;
      scheduleFit();
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(loop);
    },
    leave(){
      S.active = false;
      cancelAnimationFrame(rafId);
      dragging = false;
    },
    state: S,
    debug: { setTab: setTab, setTool: setTool, selectDipper: selectDipper, dipSelected: dipSelected, eatDipper: eatDipper, yumButton: yumButton, resetFondue: resetFondue, resetCocoa: resetCocoa, sipCocoa: sipCocoa, stampCream: stampCream, placeMarsh: placeMarsh, sprinkleCinna: sprinkleCinna, finishDip: finishDip, render: render, fitStage: fitStage,
      layout: () => ({ tray: TRAY, slots: SLOTS, food: FOOD_SIZE, potX: POT_X }) }
  };

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

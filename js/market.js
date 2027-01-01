/* =========================================================
   🎁 알프스 크리스마스 마켓 — market.js
   나무 상자에 겨울 선물(니트 장갑·스노우볼·미니 리스·초코 세트·오르골)을 쏙 담고
   타탄 리본으로 예쁘게 포장! 포장된 선물은 톡 누르면 귀엽게 흔들려요.
   ========================================================= */
(function(){
  'use strict';
  const LP = window.LP;
  const W = 900, H = 700;
  const EMOJI_FONT = '"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji","Twemoji Mozilla",sans-serif';

  const ITEMS = {
    mitten: { emoji: '🧤', name: '니트 장갑' },
    globe:  { emoji: '🔮', name: '스노우볼' },
    wreath: { emoji: '🎄', name: '미니 리스' },
    choco:  { emoji: '🍫', name: '초코 세트' },
    music:  { emoji: '🎵', name: '오르골' }
  };
  const RIBBONS = {
    red:   { base: '#c0342b', dark: '#7a1a15', line: '#f2c14e', line2: '#2f6b4a', bow: '#d64238' },
    green: { base: '#2f6b4a', dark: '#163a27', line: '#f2c14e', line2: '#c0342b', bow: '#3a7d57' },
    gold:  { base: '#d9a23e', dark: '#96661b', line: '#fff1c2', line2: '#b62f27', bow: '#e8b552' }
  };
  const SLOT_X = [346, 450, 554];

  const S = { active: false, items: [], ribbon: 'red', wrapped: false, wrapAnim: null, wiggleStart: 0, addedAt: {} };

  let canvas, ctx, bgImg = null, fxEl, rafId = 0;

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
    c.font = size + 'px ' + EMOJI_FONT;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(ch, x, y);
    c.restore();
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

  /* ---------- 타탄 리본 띠 그리기 ---------- */
  function tartanBand(x, y, w, h, horizontal, R){
    ctx.save();
    rr(ctx, x, y, w, h, 4); ctx.clip();
    ctx.fillStyle = R.base; ctx.fillRect(x, y, w, h);
    const len = horizontal ? w : h;
    const th = horizontal ? h : w;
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
    // 결 방향 가는 줄
    ctx.fillStyle = 'rgba(255,255,255,.12)';
    if(horizontal){ for(let i = 0; i < 4; i++) ctx.fillRect(x, y + h * (0.16 + i * 0.22), w, 1.6); }
    else { for(let i = 0; i < 4; i++) ctx.fillRect(x + w * (0.16 + i * 0.22), y, 1.6, h); }
    // 양쪽 가장자리 그림자
    const g = horizontal ? ctx.createLinearGradient(0, y, 0, y + h) : ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, 'rgba(0,0,0,.3)'); g.addColorStop(0.12, 'rgba(0,0,0,0)'); g.addColorStop(0.88, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.3)');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    ctx.restore();
  }
  function drawBow(cx, cy, R, scale){
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(scale, scale);
    // 리본 꼬리
    ctx.fillStyle = R.base; ctx.strokeStyle = R.dark; ctx.lineWidth = 3;
    [[-1, -0.35], [1, 0.35]].forEach(([sx, rot]) => {
      ctx.save(); ctx.rotate(rot);
      rr(ctx, sx * 40 - 12, 0, 24, 84, 8); ctx.fill(); ctx.stroke();
      ctx.restore();
    });
    // 고리 두 개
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
    // 매듭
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
    const vg = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.3, W / 2, H / 2, H * 0.88);
    vg.addColorStop(0, 'rgba(18,9,4,0)'); vg.addColorStop(1, 'rgba(18,9,4,.5)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);

    const t = now();
    const R = RIBBONS[S.ribbon];
    const boxX = 262, boxW = 376, boxY = 300, boxH = 232;
    const lidH = 64;
    const lidClosedY = boxY - lidH + 18; // 254
    const lidOpenY = 128;

    // 포장 애니메이션 진행
    let lidY = S.wrapped ? lidClosedY : lidOpenY;
    let lidTilt = S.wrapped ? 0 : -0.035;
    let ribbonK = S.wrapped ? 1 : 0;
    let bowK = S.wrapped ? 1 : 0;
    let wig = 0;
    if(S.wrapAnim){
      const k = Math.min(1, (t - S.wrapAnim.start) / S.wrapAnim.dur);
      const kLid = Math.min(1, k / 0.42);
      const eLid = 1 - Math.pow(1 - kLid, 3);
      lidY = lidOpenY + (lidClosedY - lidOpenY) * eLid + (kLid >= 1 ? Math.sin((k - 0.42) * 30) * 4 * (1 - k) : 0);
      lidTilt = -0.035 * (1 - eLid);
      ribbonK = LP.clamp((k - 0.4) / 0.3, 0, 1);
      bowK = LP.clamp((k - 0.68) / 0.22, 0, 1);
      if(k >= 1){
        S.wrapAnim = null;
        S.wrapped = true;
        S.wiggleStart = t;
        finishWrap();
      }
    }
    if(S.wrapped && t - S.wiggleStart < 1400){
      const d = (t - S.wiggleStart) / 1400;
      wig = Math.sin(d * Math.PI * 7) * 0.055 * (1 - d);
    }

    ctx.save();
    ctx.translate(450, boxY + boxH);
    ctx.rotate(wig);
    ctx.translate(-450, -(boxY + boxH));

    // 상자 그림자
    ctx.save();
    ctx.fillStyle = 'rgba(20,8,2,.42)';
    ctx.beginPath(); ctx.ellipse(450, boxY + boxH + 16, 220, 28, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // 상자 안쪽 (열려 있을 때 보이는 어두운 속)
    ctx.fillStyle = '#172a20';
    rr(ctx, boxX + 8, boxY - 6, boxW - 16, 40, 10); ctx.fill();

    // 상자 본체 (딥 파인 그린 + 금 별가루)
    const bag = ctx.createLinearGradient(boxX, boxY, boxX + boxW, boxY + boxH);
    bag.addColorStop(0, '#3b7a58'); bag.addColorStop(0.45, '#2a5e43'); bag.addColorStop(1, '#173d2b');
    rr(ctx, boxX, boxY, boxW, boxH, 16); ctx.fillStyle = bag; ctx.fill();
    // 금색 띠 테두리
    ctx.save(); rr(ctx, boxX, boxY, boxW, boxH, 16); ctx.clip();
    ctx.fillStyle = 'rgba(242,193,78,.16)'; ctx.fillRect(boxX, boxY + 22, boxW, 4); ctx.fillRect(boxX, boxY + boxH - 28, boxW, 4);
    const rnd = seeded(1212);
    for(let i = 0; i < 42; i++){
      ctx.fillStyle = 'rgba(255,226,150,' + (0.12 + rnd() * 0.2).toFixed(2) + ')';
      const sx = boxX + 12 + rnd() * (boxW - 24), sy = boxY + 14 + rnd() * (boxH - 28);
      ctx.beginPath(); ctx.arc(sx, sy, 1.2 + rnd() * 1.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,228,170,.35)'; rr(ctx, boxX, boxY, boxW, boxH, 16); ctx.stroke();

    // 상자 안 선물들 (봉투/아이템)
    if(!S.wrapped && !S.wrapAnim){
      S.items.forEach((id, i) => {
        const it = ITEMS[id]; if(!it) return;
        const sx = SLOT_X[i], baseY = boxY + 68;
        const added = S.addedAt[id] || 0;
        const k = LP.clamp((t - added) / 420, 0, 1);
        const bounce = k < 1 ? Math.sin(k * Math.PI) * -30 + Math.sin(k * Math.PI * 2) * 10 * (1 - k) : 0;
        const bob = Math.sin(t / 520 + i * 1.4) * 3;
        // 상자 속 그림자
        ctx.fillStyle = 'rgba(8,20,14,.45)';
        ctx.beginPath(); ctx.ellipse(sx, baseY + 36, 46, 13, 0, 0, Math.PI * 2); ctx.fill();
        emoji(ctx, it.emoji, sx, baseY + bounce + bob - 6, 92);
      });
      if(!S.items.length){
        ctx.save();
        ctx.font = '700 26px Jua, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,238,210,.72)';
        ctx.fillText('선물을 골라 상자에 쏙 담아 보세요!', 450, boxY + 128);
        ctx.restore();
      }
    }

    // 리본 띠 (세로 → 가로)
    if(ribbonK > 0){
      const rv = LP.clamp(ribbonK / 0.55, 0, 1);
      const rh = LP.clamp((ribbonK - 0.45) / 0.55, 0, 1);
      // 세로 띠
      ctx.save();
      ctx.beginPath(); ctx.rect(450 - 34, boxY, 68, (boxH + lidH) * rv); ctx.clip();
      tartanBand(450 - 34, boxY, 68, boxH, false, R);
      ctx.restore();
      // 가로 띠
      if(rh > 0){
        ctx.save();
        ctx.beginPath(); ctx.rect(boxX, boxY + 86, boxW * rh, 68); ctx.clip();
        tartanBand(boxX, boxY + 86, boxW, 68, true, R);
        ctx.restore();
      }
    }

    // 뚜껑
    ctx.save();
    ctx.translate(450, lidY + lidH / 2); ctx.rotate(lidTilt); ctx.translate(-450, -(lidY + lidH / 2));
    const lg = ctx.createLinearGradient(0, lidY, 0, lidY + lidH);
    lg.addColorStop(0, '#4a8f69'); lg.addColorStop(0.5, '#2f6b4b'); lg.addColorStop(1, '#1c4933');
    ctx.save();
    ctx.shadowColor = 'rgba(10,5,2,.45)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 7;
    rr(ctx, boxX - 16, lidY, boxW + 32, lidH, 14); ctx.fillStyle = lg; ctx.fill();
    ctx.restore();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,228,170,.4)'; rr(ctx, boxX - 16, lidY, boxW + 32, lidH, 14); ctx.stroke();
    // 뚜껑 리본 띠
    if(ribbonK > 0){
      ctx.save();
      rr(ctx, boxX - 16, lidY, boxW + 32, lidH, 14); ctx.clip();
      tartanBand(450 - 34, lidY, 68, lidH, false, R);
      ctx.restore();
    }
    // 눈 올려진 듯한 흰 테두리
    ctx.fillStyle = 'rgba(255,255,255,.2)'; rr(ctx, boxX - 8, lidY + 4, boxW + 16, 6, 3); ctx.fill();
    ctx.restore();

    // 리본 나비 매듭
    if(bowK > 0){
      const sc = 0.55 + 0.45 * (1 + Math.sin(Math.min(1, bowK) * Math.PI * 0.5)) / 2;
      drawBow(450, lidClosedY + 10 - (1 - bowK) * 40, R, bowK < 1 ? 0.5 + bowK * 0.55 : 1);
    }

    ctx.restore();
  }

  /* ---------- 동작 ---------- */
  function syncUI(){
    document.querySelectorAll('#market-items .chip').forEach(ch => {
      ch.classList.toggle('on', S.items.indexOf(ch.dataset.item) >= 0);
    });
    document.querySelectorAll('#market-ribbon .chip').forEach(ch => {
      ch.classList.toggle('on', ch.dataset.ribbon === S.ribbon);
    });
  }
  function toggleItem(id){
    if(!ITEMS[id]) return;
    if(S.wrapped || S.wrapAnim){ LP.toast('🔄 새 선물을 누르고 다시 골라 봐!', 1700); return; }
    const i = S.items.indexOf(id);
    if(i >= 0){
      S.items.splice(i, 1);
      try{ LP.sfx.tick(); }catch(e){}
    } else {
      if(S.items.length >= 3){ LP.toast('상자에 3개까지 쏙 담을 수 있어! 🎁', 1700); return; }
      S.items.push(id);
      S.addedAt[id] = now();
      try{ LP.sfx.popSoft(); }catch(e){}
      const it = ITEMS[id];
      LP.host.say('market', LP.pick([it.name + ' 쏙! 좋은데? 🎁', '오, ' + it.name + ' 정말 귀여워!']), { ms: 1500 });
    }
    syncUI();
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
    if(!S.items.length){
      LP.toast('선물을 하나 이상 골라 상자에 담아 주세요 🎁', 1800);
      return;
    }
    S.wrapAnim = { start: now(), dur: 1500 };
    try{ LP.sfx.wrap(); }catch(e){}
    LP.host.say('market', '리본을 사알짝~ 예쁘게 묶어 볼게! 🎀', { ms: 1800 });
  }
  function finishWrap(){
    try{ LP.sfx.wiggle(); }catch(e){}
    if(fxEl) LP.sparks(fxEl, fxEl.clientWidth / 2, fxEl.clientHeight * 0.38, 12, ['✨','🎀','⭐','❄️','💛']);
    LP.host.cheer('market', LP.pick(['와, 정말 예쁜 선물이야! 🎀', '산타의 공방 같아! 🎅', '리본이 너무 귀여워 🎀']));
    LP.toast('🎁 선물 포장 완성! 상자를 톡 누르면 흔들흔들~', 2200);
  }
  function resetGift(){
    S.items = []; S.wrapped = false; S.wrapAnim = null; S.addedAt = {};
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
      LP.toast('선물을 담고 🎀 리본 포장! 을 눌러 봐 🎁', 1600);
    }
  }

  function loop(){
    if(!S.active) return;
    render();
    rafId = requestAnimationFrame(loop);
  }

  function init(){
    canvas = LP.$('market-canvas');
    if(!canvas) return;
    ctx = canvas.getContext('2d');
    fxEl = LP.$('market-fx');
    LP.loadImg(LP.ASSETS.table).then(im => { bgImg = im; }).catch(() => {});
    document.querySelectorAll('#market-items .chip').forEach(ch => LP.tap(ch, () => toggleItem(ch.dataset.item)));
    document.querySelectorAll('#market-ribbon .chip').forEach(ch => LP.tap(ch, () => setRibbon(ch.dataset.ribbon)));
    LP.tap(LP.$('market-wrap'), wrapGift);
    LP.tap(LP.$('market-reset'), resetGift);
    canvas.addEventListener('pointerdown', function(e){ if(e.cancelable) e.preventDefault(); tapGift(); });
    syncUI();
  }

  LP.rooms.market = {
    enter(){
      S.active = true;
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(loop);
    },
    leave(){
      S.active = false;
      cancelAnimationFrame(rafId);
    },
    state: S,
    debug: { toggleItem: toggleItem, setRibbon: setRibbon, wrapGift: wrapGift, resetGift: resetGift, wrapNow: function(){ S.items.length && (S.items = S.items.length ? S.items : []); S.wrapped = true; S.wrapAnim = null; syncUI(); }, render: render }
  };

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

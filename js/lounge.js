/* =========================================================
   🔥 거실 크리스마스 라운지 — lounge.js
   활활 타오르는 벽난로 불꽃(canvas) · 창밖 눈보라 · 김 모락모락 머그잔
   · 크리스마스 트리 오너먼트 달기 + 반짝임 토글
   ========================================================= */
(function(){
  'use strict';
  const LP = window.LP;

  const S = {
    active: false, twinkle: true, ornaments: 0, stoked: 0
  };
  let scene, fireCanvas, fctx, treeLayer, treeGlow, steamEl, fxLayer;
  let rafId = 0, built = false;

  /* ---------- 벽난로 불꽃 ---------- */
  const FW = 360, FH = 300;
  const embers = [];
  let boost = 0;

  function seedEmber(init){
    return {
      x: LP.rand(FW * 0.18, FW * 0.82),
      y: init ? LP.rand(FH * 0.45, FH * 0.9) : FH * 0.86,
      vx: LP.rand(-14, 14), vy: LP.rand(-70, -30),
      r: LP.rand(1.2, 3.2), life: 0, max: LP.rand(0.7, 1.7), hue: LP.rand(18, 44)
    };
  }
  for(let i = 0; i < 18; i++) embers.push(seedEmber(true));

  function drawFire(t){
    if(!fctx) return;
    fctx.clearRect(0, 0, FW, FH);
    fctx.globalCompositeOperation = 'lighter';
    // 바닥 불씨 빛
    const tsec = t / 1000;
    const pulse = 0.86 + 0.14 * Math.sin(tsec * 5.1) + boost * 0.25;
    let g = fctx.createRadialGradient(FW / 2, FH * 0.86, 6, FW / 2, FH * 0.86, FW * 0.56);
    g.addColorStop(0, 'rgba(255,214,120,' + (0.55 * Math.min(1.3, pulse)) + ')');
    g.addColorStop(0.4, 'rgba(255,130,40,' + (0.34 * Math.min(1.3, pulse)) + ')');
    g.addColorStop(1, 'rgba(255,90,20,0)');
    fctx.fillStyle = g;
    fctx.beginPath(); fctx.ellipse(FW / 2, FH * 0.86, FW * 0.52, FH * 0.2, 0, 0, Math.PI * 2); fctx.fill();

    // 겹겹이 타오르는 불꽃 혀
    const layers = [
      { n: 7, hMin: 0.42, hMax: 0.86, w: 0.2, col: ['rgba(255,80,15,.62)', 'rgba(255,140,30,.05)'], sp: 2.6 },
      { n: 6, hMin: 0.34, hMax: 0.68, w: 0.16, col: ['rgba(255,150,35,.78)', 'rgba(255,200,80,.05)'], sp: 3.4 },
      { n: 5, hMin: 0.24, hMax: 0.5, w: 0.12, col: ['rgba(255,228,130,.9)', 'rgba(255,244,190,.05)'], sp: 4.4 }
    ];
    for(let li = 0; li < layers.length; li++){
      const L = layers[li];
      for(let i = 0; i < L.n; i++){
        const u = (i + 0.5) / L.n;
        const cx = FW * (0.5 + (u - 0.5) * 0.78) + Math.sin(tsec * 3.1 + i * 1.7) * 6;
        const sway = Math.sin(tsec * (L.sp + i * 0.3) + i * 2.1) * (FW * 0.035);
        const baseH = FH * (L.hMin + (L.hMax - L.hMin) * (0.5 + 0.5 * Math.sin(tsec * (L.sp + i * 0.5) + i * 1.3)));
        const h = baseH * (1 + boost * 0.35);
        const baseW = FW * L.w * (0.75 + 0.35 * Math.sin(tsec * 2 + i));
        const bx = cx, by = FH * 0.9;
        const tipX = cx + sway, tipY = by - h;
        const grd = fctx.createLinearGradient(0, by, 0, tipY);
        grd.addColorStop(0, L.col[0]);
        grd.addColorStop(1, L.col[1]);
        fctx.fillStyle = grd;
        fctx.beginPath();
        fctx.moveTo(bx - baseW / 2, by);
        fctx.bezierCurveTo(bx - baseW * 0.7, by - h * 0.4, tipX - baseW * 0.35, tipY + h * 0.25, tipX, tipY);
        fctx.bezierCurveTo(tipX + baseW * 0.35, tipY + h * 0.25, bx + baseW * 0.7, by - h * 0.4, bx + baseW / 2, by);
        fctx.closePath(); fctx.fill();
      }
    }
    // 불똥
    for(const e of embers){
      e.life += 1 / 60;
      e.x += e.vx / 60 + Math.sin(tsec * 3 + e.hue) * 0.5;
      e.y += e.vy / 60;
      e.vy -= 18 / 60;
      if(e.life > e.max || e.y < -10){ Object.assign(e, seedEmber(false)); }
      const a = Math.max(0, 1 - e.life / e.max) * 0.95;
      const gg = fctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, e.r * 3);
      gg.addColorStop(0, 'rgba(255,240,190,' + a + ')');
      gg.addColorStop(0.45, 'hsla(' + e.hue + ',100%,58%,' + (a * 0.8) + ')');
      gg.addColorStop(1, 'rgba(255,120,30,0)');
      fctx.fillStyle = gg;
      fctx.beginPath(); fctx.arc(e.x, e.y, e.r * 3, 0, Math.PI * 2); fctx.fill();
    }
    fctx.globalCompositeOperation = 'source-over';
  }

  function loop(now){
    if(!S.active) return;
    drawFire(now);
    if(boost > 0) boost = Math.max(0, boost - 0.012);
    rafId = requestAnimationFrame(loop);
  }

  /* ---------- 창밖 눈보라 ---------- */
  function buildBlizzard(){
    const box = LP.$('lounge-blizzard');
    if(!box || box.childElementCount) return;
    const rnd = LP.seededStars(3131);
    for(let i = 0; i < 26; i++){
      const s = document.createElement('span');
      s.className = 'streak';
      const w = 1.6 + rnd() * 2.2, h = 7 + rnd() * 12;
      s.style.cssText = '--x:' + (rnd() * 100).toFixed(1) + '%;--y:' + (rnd() * 95).toFixed(1) + '%;--w:' + w.toFixed(1) + 'px;--h:' + h.toFixed(1) + 'px;--rot:' + (20 + rnd() * 16).toFixed(0) + 'deg;--t:' + (1.15 + rnd() * 1.0).toFixed(2) + 's;--d:' + (rnd() * 2.2).toFixed(2) + 's;';
      box.appendChild(s);
    }
  }

  /* ---------- 크리스마스 트리 ---------- */
  const ORN_POOL = ['🔴','🟡','🔵','⭐','🎀','🔔','🟢','❄️','🍭','❤️'];
  function crownPoint(rnd){
    // 트리 왕관 안쪽(가운데가 넓고 위는 좁은 삼각형)에 오너먼트 위치
    const y = 16 + rnd() * 70;             // 16~86%
    const half = 8 + (y - 16) / 70 * 24;   // 위는 좁게 아래는 넓게
    const x = 41 + (rnd() * 2 - 1) * half;
    return { x: LP.clamp(x, 18, 64), y: y };
  }
  function addOrnament(x, y, fresh, emoji){
    if(!treeLayer) return;
    const el = document.createElement('span');
    el.className = 'orn' + (fresh ? ' fresh' : '');
    el.textContent = emoji || LP.pick(ORN_POOL);
    el.style.setProperty('--x', x.toFixed(1) + '%');
    el.style.setProperty('--y', y.toFixed(1) + '%');
    treeLayer.appendChild(el);
    S.ornaments++;
  }
  function buildTree(){
    if(built) return; built = true;
    treeLayer = LP.$('lounge-tree');
    treeGlow = LP.$('lounge-tree-glow');
    if(treeLayer){
      const rnd = LP.seededStars(9090);
      for(let i = 0; i < 7; i++){ const p = crownPoint(rnd); addOrnament(p.x, p.y, false); }
    }
    if(treeGlow){
      const rnd = LP.seededStars(5555);
      for(let i = 0; i < 30; i++){
        const p = crownPoint(rnd);
        const s = document.createElement('span');
        s.className = 'tree-twinkle c' + ((i % 4) + 1);
        const sz = 8 + rnd() * 7;
        s.style.cssText = '--x:' + p.x.toFixed(1) + '%;--y:' + p.y.toFixed(1) + '%;--s:' + sz.toFixed(1) + ';--t:' + (1.8 + rnd() * 1.8).toFixed(2) + 's;--d:' + (rnd() * 3).toFixed(2) + 's;';
        treeGlow.appendChild(s);
      }
    }
  }
  function tapTree(e){
    if(!treeLayer) return;
    const r = treeLayer.getBoundingClientRect();
    let px = (e.clientX - r.left) / r.width * 100;
    let py = (e.clientY - r.top) / r.height * 100;
    px = LP.clamp(px, 18, 64);
    py = LP.clamp(py, 14, 88);
    if(S.ornaments >= 30){
      LP.toast('트리가 오너먼트로 가득 찼어! ✨');
      return;
    }
    addOrnament(px, py, true);
    try{ LP.sfx.ornament(); }catch(err){}
    if(S.ornaments % 4 === 0) LP.host.cheer('lounge', '와, 트리가 점점 예뻐져! ✨');
  }
  function toggleTwinkle(){
    S.twinkle = !S.twinkle;
    const btn = LP.$('lounge-twinkle');
    if(treeGlow) treeGlow.classList.toggle('off', !S.twinkle);
    if(btn){ btn.classList.toggle('on', S.twinkle); btn.setAttribute('aria-pressed', String(S.twinkle)); }
    try{ LP.sfx.tick(); }catch(e){}
  }

  /* ---------- 벽난로 장작 톡 ---------- */
  function stoke(){
    boost = 1;
    S.stoked++;
    try{ LP.sfx.knock(); LP.sfx.popSoft(); LP.sound.crackle(); LP.sound.crackle(); }catch(e){}
    // 불씨 톡톡 튀기기 (시각)
    if(scene){
      for(let i = 0; i < 7; i++){
        const s = document.createElement('span');
        s.className = 'ember-pop';
        s.textContent = LP.pick(['🔥','✨','🟠','🟡']);
        s.style.left = (43 + Math.random() * 11).toFixed(1) + '%';
        s.style.top = (54 + Math.random() * 4).toFixed(1) + '%';
        s.style.setProperty('--dx', LP.rand(-26, 26).toFixed(0) + 'px');
        s.style.setProperty('--dy', LP.rand(-70, -30).toFixed(0) + 'px');
        s.style.animationDelay = (Math.random() * 0.18).toFixed(2) + 's';
        scene.appendChild(s);
        setTimeout(() => s.remove(), 1300);
      }
    }
    if(S.stoked % 3 === 1) LP.host.cheer('lounge', '활활! 벽난로가 더 뜨거워졌어 🔥');
  }

  /* ---------- 따뜻한 코코아 한 모금 ---------- */
  function sip(){
    try{ LP.sfx.sip(); }catch(e){}
    if(steamEl){
      steamEl.classList.add('sip-puff');
      setTimeout(() => steamEl.classList.remove('sip-puff'), 950);
    }
    LP.host.cheer('lounge', LP.pick(['음~ 따뜻해! ☕', '몸이 녹아~ 😋', '달콤 따뜻 코코아!']));
    LP.toast('☕ 꿀꺽~ 따뜻한 코코아 한 모금!', 1600);
  }

  /* ---------- 이벤트 ---------- */
  function onSceneDown(e){
    if(e.target.closest && e.target.closest('button')) return;
    const r = scene.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * 100;
    const y = (e.clientY - r.top) / r.height * 100;
    if(x > 37 && x < 59 && y > 46 && y < 62){ stoke(); }
  }

  function init(){
    scene = LP.$('lounge-scene');
    fireCanvas = LP.$('lounge-fire');
    if(fireCanvas) fctx = fireCanvas.getContext('2d');
    steamEl = LP.$('lounge-steam');
    buildBlizzard();
    buildTree();
    const tree = LP.$('lounge-tree');
    if(tree){
      let lastTouch = 0;
      tree.addEventListener('pointerdown', function(e){
        if(e.cancelable) e.preventDefault();
        tapTree(e);
      });
    }
    LP.tap(LP.$('lounge-twinkle'), toggleTwinkle);
    LP.tap(LP.$('lounge-stoke'), stoke);
    LP.tap(LP.$('lounge-sip'), sip);
    LP.tap(LP.$('mug-hotspot'), sip);
    if(scene) scene.addEventListener('pointerdown', onSceneDown);
  }

  LP.rooms.lounge = {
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
    debug: { stoke: stoke, sip: sip, toggleTwinkle: toggleTwinkle, tapTree: tapTree }
  };

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

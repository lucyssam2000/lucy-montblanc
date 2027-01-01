/* =========================================================
   🔥 거실 크리스마스 라운지 — lounge.js  (v1.1)
   활활 타오르는 벽난로 불꽃(canvas) · 창밖 눈보라 · 김 모락모락 머그잔
   · 크리스마스 트리: 트리 전체 삼각형 실루엣에 고르게 퍼진 반짝 전구
     + 톡 누르면 수채화 오너먼트가 달랑 (기본은 깔끔한 자연 트리)
   · 🔥 장작 톡: 수채화 장작이 벽난로 속으로 휙— 날아가 불이 활활!
   ========================================================= */
(function(){
  'use strict';
  const LP = window.LP;

  const S = {
    active: false, twinkle: true, ornaments: 0, stoked: 0, logBusy: false
  };
  let scene, fireCanvas, fctx, treeLayer, treeGlow, steamEl, fxLayer, fireGlowEl;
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
        const baseW = FW * L.w * (0.75 + 0.35 * Math.sin(tsec * 2 + i)) * (1 + boost * 0.18);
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
    if(boost > 0) boost = Math.max(0, boost - 0.011);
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

  /* ---------- 크리스마스 트리 ----------
     tree-layer 좌표(%): 그림 속 트리 실루엣을 재서 [y, 중심x, 반너비] 표로 */
  const TREE_ROWS = [
    [9, 64, 1], [12, 64, 10], [16, 64.5, 16], [20, 65, 22], [26, 64, 26.5], [30, 63, 29],
    [36, 62.5, 32], [40, 62, 34], [46, 61, 36.2], [50, 60, 38], [56, 59, 40], [60, 57.5, 41],
    [66, 57, 42.3], [70, 55.5, 43.5], [76, 54.5, 44.6], [80, 53.5, 45.5], [84, 53, 46]
  ];
  function treeAt(y){
    const T = TREE_ROWS;
    if(y <= T[0][0]) return { cx: T[0][1], half: T[0][2] };
    for(let i = 1; i < T.length; i++){
      if(y <= T[i][0]){
        const a = T[i - 1], b = T[i];
        const k = (y - a[0]) / (b[0] - a[0]);
        return { cx: a[1] + (b[1] - a[1]) * k, half: a[2] + (b[2] - a[2]) * k };
      }
    }
    const L = T[T.length - 1];
    return { cx: L[1], half: L[2] };
  }
  const ORN_SPRITES = [
    'assets/orn-red-ball.webp', 'assets/orn-gold-ball.webp', 'assets/orn-snow-ball.webp',
    'assets/orn-bow.webp', 'assets/orn-star.webp', 'assets/orn-bell.webp',
    'assets/orn-candy-drop.webp', 'assets/orn-pinecone.webp'
  ];

  function addOrnament(x, y, fresh){
    if(!treeLayer) return;
    const el = document.createElement('span');
    el.className = 'orn' + (fresh ? ' fresh' : '');
    const img = document.createElement('img');
    img.src = LP.pick(ORN_SPRITES);
    img.alt = ''; img.draggable = false;
    el.appendChild(img);
    el.style.setProperty('--x', x.toFixed(1) + '%');
    el.style.setProperty('--y', y.toFixed(1) + '%');
    el.style.setProperty('--rot', LP.rand(-16, 16).toFixed(0) + 'deg');
    treeLayer.appendChild(el);
    S.ornaments++;
  }
  function buildTree(){
    if(built) return; built = true;
    treeLayer = LP.$('lounge-tree');
    treeGlow = LP.$('lounge-tree-glow');
    // 기본: 깔끔한 자연 트리 (그림 속 트리 그대로 · 평면 이모지 오너먼트 없음)
    if(treeGlow){
      const rnd = LP.seededStars(5555);
      // 12줄에 걸쳐 트리 삼각형 실루엣 전체(왼쪽·가운데·오른쪽)에 반짝 전구를 고르게 분산
      const lightRows = [13, 19, 25, 31, 37, 43, 49, 55, 61, 67, 73, 79];
      let ci = 0;
      lightRows.forEach((ry, ri) => {
        const sil = treeAt(ry);
        const avail = Math.max(4, sil.half * 0.86);
        const n = LP.clamp(Math.round(avail / 8.6), 2, 4);
        for(let i = 0; i < n; i++){
          const u = (i + 0.5) / n; // 0..1 균등
          const jx = (rnd() - 0.5) * (2 * avail / n) * 0.28;
          const x = LP.clamp(sil.cx - avail + u * 2 * avail + jx, sil.cx - avail, sil.cx + avail);
          const y = ry + (rnd() - 0.5) * 3.4;
          const s = document.createElement('span');
          s.className = 'tree-twinkle c' + ((ci++ % 4) + 1);
          const sz = 7 + rnd() * 6;
          s.style.cssText = '--x:' + x.toFixed(1) + '%;--y:' + y.toFixed(1) + '%;--s:' + sz.toFixed(1) + ';--t:' + (1.8 + rnd() * 1.8).toFixed(2) + 's;--d:' + (rnd() * 3).toFixed(2) + 's;';
          s.dataset.row = String(ri);
          treeGlow.appendChild(s);
        }
      });
    }
  }
  function tapTree(e){
    if(!treeLayer) return;
    if(S.ornaments >= 30){
      LP.toast('트리가 오너먼트로 가득 찼어! ✨');
      return;
    }
    const r = treeLayer.getBoundingClientRect();
    let px = (e.clientX - r.left) / r.width * 100;
    let py = LP.clamp((e.clientY - r.top) / r.height * 100, 13, 82);
    // 트리 실루엣 안쪽으로 부드럽게 스냅
    const sil = treeAt(py);
    const inside = sil.half * 0.84;
    px = LP.clamp(px, sil.cx - inside, sil.cx + inside);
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
  let logSeq = 0;
  function logSVG(){
    const id = 'lg' + (++logSeq);
    return '<svg viewBox="0 0 120 64" role="img" aria-hidden="true">' +
      '<defs>' +
        '<linearGradient id="' + id + 'b" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0" stop-color="#b97c42"/><stop offset=".45" stop-color="#8d5729"/><stop offset="1" stop-color="#4c2a11"/>' +
        '</linearGradient>' +
        '<radialGradient id="' + id + 'e" cx=".42" cy=".38" r=".72">' +
          '<stop offset="0" stop-color="#f7dfb2"/><stop offset=".55" stop-color="#dcaa6c"/><stop offset="1" stop-color="#96622f"/>' +
        '</radialGradient>' +
      '</defs>' +
      '<rect x="14" y="16" width="80" height="36" rx="17" fill="url(#' + id + 'b)"/>' +
      '<path d="M25 26 q18 -7 38 -3" stroke="#e3b079" stroke-width="3" fill="none" stroke-linecap="round" opacity=".6"/>' +
      '<path d="M28 41 q22 6 52 0" stroke="#3d2110" stroke-width="3" fill="none" stroke-linecap="round" opacity=".45"/>' +
      '<path d="M41 19 q4 15 1 29" stroke="#5d3617" stroke-width="2.4" fill="none" opacity=".55"/>' +
      '<ellipse cx="94" cy="34" rx="15" ry="18" fill="url(#' + id + 'e)" stroke="#6a411e" stroke-width="2.6"/>' +
      '<ellipse cx="94" cy="34" rx="10" ry="12" fill="none" stroke="#a9743e" stroke-width="2" opacity=".85"/>' +
      '<ellipse cx="94" cy="34" rx="5" ry="6" fill="none" stroke="#a9743e" stroke-width="2" opacity=".7"/>' +
      '<path d="M20 17 q18 -6 40 -5 q16 1 32 2" stroke="#ffffff" stroke-width="4.5" fill="none" stroke-linecap="round" opacity=".9"/>' +
      '<circle cx="34" cy="13" r="3" fill="#fff" opacity=".85"/><circle cx="59" cy="11" r="2.4" fill="#fff" opacity=".75"/>' +
    '</svg>';
  }
  function spawnLog(){
    if(!scene) return;
    const el = document.createElement('div');
    el.className = 'toss-log';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = logSVG();
    el.style.setProperty('--x0', '51%'); el.style.setProperty('--y0', '83%');
    el.style.setProperty('--xm', '31%'); el.style.setProperty('--ym', '64%');
    el.style.setProperty('--x1', '48.4%'); el.style.setProperty('--y1', '55.2%');
    scene.appendChild(el);
    const kill = () => { if(el.parentNode) el.parentNode.removeChild(el); };
    el.addEventListener('animationend', kill);
    setTimeout(kill, 1400);
  }
  function sparkBurst(){
    if(!scene) return;
    const cols = ['rgba(255,214,120,.95)', 'rgba(255,150,50,.95)', 'rgba(255,240,190,.95)', 'rgba(255,110,40,.9)'];
    for(let i = 0; i < 14; i++){
      const s = document.createElement('span');
      s.className = 'ember-pop ember-dot';
      s.style.left = LP.rand(42, 55).toFixed(1) + '%';
      s.style.top = LP.rand(50, 56.5).toFixed(1) + '%';
      s.style.setProperty('--dx', LP.rand(-46, 46).toFixed(0) + 'px');
      s.style.setProperty('--dy', LP.rand(-98, -34).toFixed(0) + 'px');
      s.style.setProperty('--s', LP.rand(5, 11).toFixed(1));
      s.style.setProperty('--c', LP.pick(cols));
      s.style.animationDelay = (Math.random() * 0.16).toFixed(2) + 's';
      scene.appendChild(s);
      setTimeout(() => { if(s.parentNode) s.parentNode.removeChild(s); }, 1300);
    }
  }
  function stoke(){
    if(S.logBusy) return;
    S.logBusy = true;
    S.stoked++;
    // 1) 장작이 벽난로 속으로 휙— 날아가는 소리 + 수채화 장작
    try{ LP.sfx.woodWhoosh(); }catch(e){}
    spawnLog();
    // 2) 장작이 벽난로에 톡— 떨어지면 불이 활활! (불꽃 상승 + 불씨 톡톡 + 타닥타닥)
    setTimeout(() => {
      S.logBusy = false;
      boost = 1;
      try{ LP.sfx.woodLand(); LP.sound.crackle(); }catch(e){}
      if(fireGlowEl){
        fireGlowEl.classList.remove('stoke');
        void fireGlowEl.offsetWidth;
        fireGlowEl.classList.add('stoke');
        setTimeout(() => fireGlowEl.classList.remove('stoke'), 1050);
      }
      sparkBurst();
      if(S.stoked % 3 === 1) LP.host.cheer('lounge', '활활! 벽난로가 더 뜨거워졌어 🔥');
    }, 620);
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
    fireGlowEl = scene ? scene.querySelector('.fx-fire-glow') : null;
    buildBlizzard();
    buildTree();
    const tree = LP.$('lounge-tree');
    if(tree){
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
    debug: { stoke: stoke, sip: sip, toggleTwinkle: toggleTwinkle, tapTree: tapTree, treeAt: treeAt }
  };

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

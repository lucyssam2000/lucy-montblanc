/* =========================================================
   🚂 빨간 산악 기차 — train.js (v1.2)
   창밖으로 끝없이 흐르는 긴 수채화 파노라마 —
   돌 육교 → 불빛 환한 알프스 마을 → 눈 덮인 소나무 숲 → 몽블랑 설산
   (4장면을 이음새 없이 빙글빙글 무한 루프!)
   🚂 뿌우~ 부드러운 기적 · 🌙 밤 마을 토글 · ☕ 쟁반 위 핫코코아 홀로록~
   ========================================================= */
(function(){
  'use strict';
  const LP = window.LP;
  const W = 600, H = 432;
  const PANO_SPEED = 30; // px/s (파노라마 좌표계) — 잔잔하고 평화롭게

  const S = { active: false, night: false, pan: 0, puffs: [], snow: [], lights: [], whistleT: 0, sips: 0 };

  let canvas, ctx, panoImg = null, panoW = 0, panoH = 0, rafId = 0, lastNow = 0, time = 0;
  let steamEl, nightBtn, sipBubble, sipBubbleTimer = null;

  function seeded(seed){ let s = seed; return function(){ s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

  function initBits(){
    const rnd = seeded(2468);
    S.snow = [];
    for(let i = 0; i < 54; i++){
      S.snow.push({ x: rnd() * W, y: rnd() * H, r: 1 + rnd() * 2.4, vy: 18 + rnd() * 44, vx: -26 - rnd() * 34, ph: rnd() * 6.28 });
    }
    // 밤 마을 불빛 — 파노라마의 마을 구간(약 25~58% 지점)에 골고루
    S.lights = [];
    for(let i = 0; i < 30; i++){
      const nx = 0.265 + rnd() * 0.30;
      const ny = 0.52 + rnd() * 0.33;
      S.lights.push({ nx: nx, ny: ny, r: 2.4 + rnd() * 2.6, ph: rnd() * 6.28, sp: 1.4 + rnd() * 2.4 });
    }
    // 숲 구간의 작은 오두막 불빛 몇 개
    for(let i = 0; i < 6; i++){
      S.lights.push({ nx: 0.60 + rnd() * 0.12, ny: 0.62 + rnd() * 0.22, r: 1.8 + rnd() * 1.8, ph: rnd() * 6.28, sp: 1.4 + rnd() * 2.4 });
    }
  }

  function drawScene(dt){
    ctx.clearRect(0, 0, W, H);
    // 하늘 바탕 (그림 못 불러왔을 때 대비)
    ctx.fillStyle = S.night ? '#101a3e' : '#7fa6cf';
    ctx.fillRect(0, 0, W, H);
    if(panoImg){
      const sh = H + 8;
      const sw = sh * (panoW / panoH);
      S.pan += PANO_SPEED * dt;
      if(S.pan >= sw) S.pan -= sw;
      const swayY = Math.sin(time * 1.7) * 2.2 - 4;
      // 이음새 없는 무한 루프 — 파노라마를 두 장 이어 붙여 그려요
      const x1 = -S.pan, x2 = -S.pan + sw;
      ctx.drawImage(panoImg, x1, swayY, sw, sh);
      if(x2 < W) ctx.drawImage(panoImg, x2, swayY, sw, sh);
      if(S.night){
        ctx.save();
        ctx.fillStyle = 'rgba(9,15,46,.66)'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = 'rgba(40,60,140,.18)'; ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'lighter';
        S.lights.forEach(l => {
          let x = l.nx * sw - S.pan;
          if(x < 0) x += sw;
          if(x < -24 || x > W + 24) return;
          const y = l.ny * sh + swayY;
          const a = 0.55 + 0.4 * Math.max(0, Math.sin(time * l.sp + l.ph));
          const g = ctx.createRadialGradient(x, y, 0, x, y, l.r * 3.8);
          g.addColorStop(0, 'rgba(255,244,190,' + a.toFixed(3) + ')');
          g.addColorStop(0.4, 'rgba(255,190,80,' + (a * 0.72).toFixed(3) + ')');
          g.addColorStop(1, 'rgba(255,170,60,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(x, y, l.r * 3.8, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,250,220,' + a.toFixed(3) + ')';
          ctx.fillRect(x - 2, y - 2.4, 4, 4.8);
        });
        ctx.restore();
      } else {
        // 낮: 은은한 따뜻한 햇살
        ctx.save();
        ctx.globalCompositeOperation = 'soft-light';
        const g = ctx.createLinearGradient(0, 0, W, H);
        g.addColorStop(0, 'rgba(255,230,170,.35)'); g.addColorStop(1, 'rgba(255,180,110,.15)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
    }
    // 창문 유리 반사 + 가장자리 비네트
    ctx.save();
    const vg = ctx.createLinearGradient(0, 0, 0, H);
    vg.addColorStop(0, 'rgba(255,255,255,.14)'); vg.addColorStop(0.25, 'rgba(255,255,255,0)'); vg.addColorStop(1, 'rgba(20,12,26,.22)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,.20)'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(40, 20); ctx.lineTo(150, 20); ctx.stroke();
    ctx.restore();

    // 창밖 눈 (기차가 달려 눈이 옆으로 날림)
    ctx.save();
    for(const f of S.snow){
      f.y += f.vy * dt * (S.night ? 1.35 : 1);
      f.x += (f.vx + Math.sin(time * 1.1 + f.ph) * 10) * dt * (S.night ? 1.35 : 1);
      if(f.y > H + 8){ f.y = -8; f.x = Math.random() * (W + 120); }
      if(f.x < -10){ f.x = W + 8; f.y = Math.random() * H; }
      ctx.fillStyle = 'rgba(255,255,255,' + (0.5 + 0.4 * Math.sin(time * 2 + f.ph)).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // 기적 김 뻥뻥 (창문 왼쪽 아래)
    S.puffs = S.puffs.filter(p => time - p.t < p.max);
    S.puffs.forEach(p => {
      const k = (time - p.t) / p.max;
      if(k < 0) return;
      p.x += p.vx * dt; p.y += p.vy * dt;
      ctx.save(); ctx.globalAlpha = 0.75 * (1 - k);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.r * (0.6 + k * 1.6)), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
  }

  function loop(ts){
    if(!S.active) return;
    const n = ts || performance.now();
    const dt = Math.min(0.05, (n - (lastNow || n)) / 1000);
    lastNow = n;
    time += dt;
    drawScene(dt);
    rafId = requestAnimationFrame(loop);
  }

  /* ---------- 조작 ---------- */
  function whistle(){
    try{ LP.sfx.whistle(); }catch(e){}
    S.whistleT = time;
    for(let i = 0; i < 16; i++){
      S.puffs.push({
        x: 40 + Math.random() * 30, y: 390 + Math.random() * 18,
        vx: 30 + Math.random() * 60, vy: -34 - Math.random() * 46,
        r: 8 + Math.random() * 12, t: time + i * 0.045, max: 1.4 + Math.random() * 0.8
      });
    }
    LP.host.cheer('train', LP.pick(['뿌우~ 멋진 기적 소리! 🚂', '칙칙폭폭! 정말 잘한다 👏']));
    LP.toast('🚂 뿌우~ 기적 소리!', 1500);
  }
  function toggleNight(){
    S.night = !S.night;
    const sceneEl = LP.$('train-scene');
    if(sceneEl) sceneEl.classList.toggle('train-night', S.night);
    if(nightBtn){
      nightBtn.classList.toggle('on', S.night);
      nightBtn.setAttribute('aria-pressed', String(S.night));
      nightBtn.textContent = S.night ? '☀️ 낮 마을' : '🌙 밤 마을';
    }
    try{ LP.sfx.popSoft(); }catch(e){}
    if(S.night){
      LP.toast('🌙 밤 마을! 창가 불빛이 반짝반짝 ✨', 1800);
      LP.host.say('train', '밤 마을이 반짝반짝 예뻐! 🌙', { ms: 2000 });
    } else {
      LP.toast('☀️ 눈 덮인 낮 마을!', 1500);
    }
  }
  function sip(){
    S.sips++;
    try{ LP.sfx.slurp(); }catch(e){}
    if(steamEl){
      steamEl.classList.add('sip-puff');
      setTimeout(() => steamEl.classList.remove('sip-puff'), 950);
    }
    // v1.2 — 홀짝 말풍선은 오른쪽 소파 위에! (하단 버튼을 가리지 않아요)
    if(sipBubble){
      sipBubble.classList.remove('show');
      void sipBubble.offsetWidth;
      sipBubble.classList.add('show');
      clearTimeout(sipBubbleTimer);
      sipBubbleTimer = setTimeout(() => sipBubble.classList.remove('show'), 2100);
    }
    LP.host.cheer('train', LP.pick(['음~ 따뜻한 코코아! ☕', '기차 여행에 코코아는 최고지 😋', '한 모금 더! 👏']));
  }

  function init(){
    canvas = LP.$('train-window');
    if(!canvas) return;
    canvas.width = W; canvas.height = H;
    ctx = canvas.getContext('2d');
    steamEl = LP.$('train-steam');
    nightBtn = LP.$('train-night');
    sipBubble = LP.$('train-sip-bubble');
    initBits();
    LP.loadImg(LP.ASSETS['train-panorama']).then(im => {
      panoImg = im;
      panoW = im.naturalWidth || im.width;
      panoH = im.naturalHeight || im.height;
    }).catch(() => {});
    LP.tap(LP.$('train-whistle'), whistle);
    LP.tap(LP.$('train-night'), toggleNight);
    LP.tap(LP.$('train-sip'), sip);
    LP.tap(LP.$('train-mug'), sip);
  }

  LP.rooms.train = {
    enter(){
      S.active = true;
      lastNow = performance.now();
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(loop);
    },
    leave(){
      S.active = false;
      cancelAnimationFrame(rafId);
    },
    state: S,
    debug: { whistle: whistle, toggleNight: toggleNight, sip: sip }
  };

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

/* =========================================================
   🚂 빨간 산악 기차 — train.js
   기차 창밖으로 굽이굽이 지나가는 설산 육교 · 소나무 숲 · 반짝이는 산악 마을
   🚂 뿌우~ 부드러운 기적 · 🌙 밤 마을 토글 · ☕ 쟁반 위 핫코코아 홀짝
   ========================================================= */
(function(){
  'use strict';
  const LP = window.LP;
  const W = 600, H = 432;

  const S = { active: false, night: false, pan: 0, dir: -1, puffs: [], snow: [], lights: [], whistleT: 0, sips: 0 };

  let canvas, ctx, viewImg = null, rafId = 0, lastNow = 0, time = 0;
  let steamEl, nightBtn, glideScroll = 0;

  function seeded(seed){ let s = seed; return function(){ s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

  function initBits(){
    const rnd = seeded(2468);
    S.snow = [];
    for(let i = 0; i < 54; i++){
      S.snow.push({ x: rnd() * W, y: rnd() * H, r: 1 + rnd() * 2.4, vy: 18 + rnd() * 44, vx: -26 - rnd() * 34, ph: rnd() * 6.28 });
    }
    S.lights = [];
    const pts = [[0.72,0.62],[0.76,0.70],[0.80,0.66],[0.84,0.72],[0.88,0.78],[0.92,0.74],[0.78,0.82],[0.86,0.84],[0.70,0.76],[0.94,0.68],[0.82,0.58],[0.75,0.58],[0.90,0.62],[0.80,0.78],[0.74,0.86],[0.87,0.64]];
    pts.forEach(([nx, ny], i) => {
      S.lights.push({ nx: nx + (rnd() - .5) * 0.02, ny: ny + (rnd() - .5) * 0.03, r: 2.4 + rnd() * 2.6, ph: rnd() * 6.28, sp: 1.4 + rnd() * 2.4 });
    });
  }

  function drawScene(dt){
    ctx.clearRect(0, 0, W, H);
    // 하늘 바탕 (그림 못 불러왔을 때 대비)
    ctx.fillStyle = S.night ? '#101a3e' : '#7fa6cf';
    ctx.fillRect(0, 0, W, H);
    if(viewImg){
      const iw = viewImg.naturalWidth || viewImg.width, ih = viewImg.naturalHeight || viewImg.height;
      const sh = H + 8;
      const sw = sh * iw / ih;           // 767px
      const maxPan = Math.max(0, sw - W);
      S.pan += S.dir * 15 * dt;
      if(S.pan <= -maxPan){ S.pan = -maxPan; S.dir = 1; }
      if(S.pan >= 0){ S.pan = 0; S.dir = -1; }
      const swayY = Math.sin(time * 1.7) * 2.2;
      ctx.save();
      ctx.translate(0, swayY - 4);
      ctx.drawImage(viewImg, S.pan, 0, sw, sh);
      ctx.restore();
      // 밤 필터
      if(S.night){
        const y0 = swayY - 4;
        ctx.save();
        ctx.fillStyle = 'rgba(9,15,46,.66)'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = 'rgba(40,60,140,.18)'; ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'lighter';
        S.lights.forEach(l => {
          const x = S.pan + l.nx * sw, y = l.ny * sh + y0;
          if(x < -20 || x > W + 20) return;
          const a = 0.55 + 0.4 * Math.max(0, Math.sin(time * l.sp + l.ph));
          const g = ctx.createRadialGradient(x, y, 0, x, y, l.r * 3.6);
          g.addColorStop(0, 'rgba(255,244,190,' + a.toFixed(3) + ')');
          g.addColorStop(0.4, 'rgba(255,190,80,' + (a * 0.72).toFixed(3) + ')');
          g.addColorStop(1, 'rgba(255,170,60,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(x, y, l.r * 3.6, 0, Math.PI * 2); ctx.fill();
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
    try{ LP.sfx.sip(); }catch(e){}
    if(steamEl){
      steamEl.classList.add('sip-puff');
      setTimeout(() => steamEl.classList.remove('sip-puff'), 950);
    }
    LP.host.cheer('train', LP.pick(['음~ 따뜻한 코코아! ☕', '기차 여행에 코코아는 최고지 😋', '한 모금 더! 👏']));
    LP.toast('☕ 홀짝~ 따뜻한 핫코코아!', 1500);
  }

  function init(){
    canvas = LP.$('train-window');
    if(!canvas) return;
    canvas.width = W; canvas.height = H;
    ctx = canvas.getContext('2d');
    steamEl = LP.$('train-steam');
    nightBtn = LP.$('train-night');
    initBits();
    LP.loadImg(LP.ASSETS['train-view']).then(im => { viewImg = im; }).catch(() => {});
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

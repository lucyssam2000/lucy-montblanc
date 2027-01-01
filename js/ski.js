/* =========================================================
   ⛷️ 스키 & 설산 리프트 — ski.js
   빨간 알파인 케이블카를 타고 몽블랑 정상으로 올라가
   눈 내리는 설산과 반짝이는 마을을 내려다본 뒤, 스키로 쏘옥 활강!
   ========================================================= */
(function(){
  'use strict';
  const LP = window.LP;
  const W = 756, H = 1344;

  // 리프트 케이블 (2차 베지어) : 산 아래 출발역 → 몽블랑 정상
  const CB = { x: 118, y: 858 }, CC = { x: 250, y: 578 }, CS = { x: 392, y: 264 };
  // 활강 코스 (3차 베지어) : 위쪽 눈밭 → 마을 앞
  const GP = { p0: { x: 142, y: 648 }, c1: { x: 332, y: 742 }, c2: { x: 122, y: 1006 }, p3: { x: 356, y: 1094 } };

  const S = { active: false, t: 0, target: 0, moving: false, glide: null, trail: [], spray: [], arrivedOnce: false };

  let canvas, ctx, statusEl, rideBtn, glideBtn;
  let rafId = 0, lastNow = 0, snow = [], twinkles = [], time = 0;

  function cubic(p0, c1, c2, p3, u){
    const v = 1 - u;
    return {
      x: v * v * v * p0.x + 3 * v * v * u * c1.x + 3 * v * u * u * c2.x + u * u * u * p3.x,
      y: v * v * v * p0.y + 3 * v * v * u * c1.y + 3 * v * u * u * c2.y + u * u * u * p3.y
    };
  }
  function cablePt(t){
    const v = 1 - t;
    return {
      x: v * v * CB.x + 2 * v * t * CC.x + t * t * CS.x,
      y: v * v * CB.y + 2 * v * t * CC.y + t * t * CS.y
    };
  }
  function seeded(seed){ let s = seed; return function(){ s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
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

  function initSnow(){
    const rnd = seeded(8080);
    snow = [];
    for(let i = 0; i < 78; i++){
      snow.push({
        x: rnd() * W, y: rnd() * H, r: 1.4 + rnd() * 3.2,
        vy: 26 + rnd() * 62, vx: -14 + rnd() * 28, ph: rnd() * 6.28, amp: 8 + rnd() * 20
      });
    }
    twinkles = [];
    for(let i = 0; i < 26; i++){
      twinkles.push({ x: 300 + rnd() * 400, y: 900 + rnd() * 220, r: 2.2 + rnd() * 3.4, ph: rnd() * 6.28, sp: 1.4 + rnd() * 2.4 });
    }
  }

  /* ---------- 케이블 + 지지탑 ---------- */
  function drawCable(t){
    ctx.save();
    // 그림자선
    ctx.strokeStyle = 'rgba(24,32,52,.55)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(CB.x, CB.y);
    ctx.quadraticCurveTo(CC.x, CC.y, CS.x, CS.y); ctx.stroke();
    // 밝은 케이블
    ctx.strokeStyle = 'rgba(240,246,255,.75)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(CB.x, CB.y + 4);
    ctx.quadraticCurveTo(CC.x, CC.y + 4, CS.x, CS.y + 4); ctx.stroke();

    // 지지탑 (t=0.48)
    const tp = cablePt(0.48);
    const gy = 892;
    ctx.strokeStyle = '#333b4a'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(tp.x, tp.y + 6); ctx.lineTo(tp.x - 30, gy); ctx.moveTo(tp.x, tp.y + 6); ctx.lineTo(tp.x + 30, gy); ctx.stroke();
    ctx.lineWidth = 2.6;
    for(let i = 1; i <= 5; i++){
      const k = i / 6, yy = tp.y + 6 + (gy - tp.y - 6) * k, half = 30 * k;
      ctx.beginPath(); ctx.moveTo(tp.x - half, yy); ctx.lineTo(tp.x + half, yy); ctx.stroke();
    }
    ctx.lineWidth = 2;
    for(let i = 0; i < 4; i++){
      const y1 = tp.y + 70 + i * 60, y2 = y1 + 60, h1 = 30 * ((y1 - tp.y) / (gy - tp.y)), h2 = 30 * ((y2 - tp.y) / (gy - tp.y));
      ctx.beginPath(); ctx.moveTo(tp.x - h1, y1); ctx.lineTo(tp.x + h2, y2); ctx.moveTo(tp.x + h1, y1); ctx.lineTo(tp.x - h2, y2); ctx.stroke();
    }
    // 탑 위 바퀴
    ctx.fillStyle = '#333b4a'; ctx.beginPath(); ctx.arc(tp.x, tp.y + 2, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.beginPath(); ctx.ellipse(tp.x, tp.y - 6, 13, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  /* ---------- 빨간 케이블카 ---------- */
  function drawCabin(t){
    const p = cablePt(S.t);
    const sway = Math.sin(time * 1.4) * (S.moving ? 0.05 : 0.02);
    ctx.save();
    ctx.translate(p.x, p.y);
    // 행거 암
    ctx.strokeStyle = '#2d333f'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 30); ctx.stroke();
    ctx.fillStyle = '#2d333f'; ctx.beginPath(); ctx.arc(-7, 2, 6, 0, Math.PI * 2); ctx.arc(7, 2, 6, 0, Math.PI * 2); ctx.fill();
    ctx.translate(0, 30);
    ctx.rotate(sway);
    const cw = 104, ch = 84, x0 = -cw / 2, y0 = 0;
    // 몸통 그늘
    ctx.save();
    ctx.shadowColor = 'rgba(10,14,26,.5)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8;
    const bg = ctx.createLinearGradient(x0, y0, x0 + cw, y0 + ch);
    bg.addColorStop(0, '#e0453a'); bg.addColorStop(0.4, '#c8302a'); bg.addColorStop(1, '#8a1c16');
    rr(ctx, x0, y0, cw, ch, 18); ctx.fillStyle = bg; ctx.fill();
    ctx.restore();
    // 지붕 눈
    ctx.fillStyle = '#ffffff';
    rr(ctx, x0 - 4, y0 - 8, cw + 8, 14, 7); ctx.fill();
    ctx.fillStyle = 'rgba(190,215,245,.75)';
    rr(ctx, x0 - 2, y0 - 2, cw + 4, 6, 3); ctx.fill();
    // 창문 4칸 (따뜻한 불빛)
    for(let i = 0; i < 3; i++){
      const wx = x0 + 12 + i * 29, wy = y0 + 14, ww = 23, wh = 36;
      const wg = ctx.createLinearGradient(wx, wy, wx, wy + wh);
      wg.addColorStop(0, '#fff3c4'); wg.addColorStop(1, '#ffc45c');
      rr(ctx, wx, wy, ww, wh, 6); ctx.fillStyle = wg; ctx.fill();
      ctx.strokeStyle = 'rgba(90,20,12,.65)'; ctx.lineWidth = 3; rr(ctx, wx, wy, ww, wh, 6); ctx.stroke();
      // 작은 승객 실루엣
      ctx.fillStyle = 'rgba(120,50,20,.55)';
      ctx.beginPath(); ctx.arc(wx + ww / 2, wy + wh - 8, 6, 0, Math.PI * 2); ctx.fill();
    }
    // 아래 흰 띠 + 계단
    ctx.fillStyle = 'rgba(255,240,220,.9)'; rr(ctx, x0 + 4, y0 + ch - 20, cw - 8, 7, 3); ctx.fill();
    ctx.fillStyle = '#5c120e'; rr(ctx, x0 + 12, y0 + ch, cw - 24, 8, 4); ctx.fill();
    // 앞유리 불빛 반사
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(x0 + 8, y0 + 22); ctx.lineTo(x0 + 8, y0 + 46); ctx.stroke();
    ctx.restore();
  }

  /* ---------- 활강 ---------- */
  function drawSkier(){
    // 흔적 지우기(서서히 사라짐)
    S.trail = S.trail.filter(p => time - p.t < 6);
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for(let i = 1; i < S.trail.length; i++){
      const a = S.trail[i - 1], b = S.trail[i];
      const age = LP.clamp(1 - (time - b.t) / 6, 0, 1);
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.55 * age).toFixed(3) + ')'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(a.x, a.y + 16); ctx.lineTo(b.x, b.y + 16); ctx.stroke();
      ctx.strokeStyle = 'rgba(130,170,220,' + (0.4 * age).toFixed(3) + ')'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(a.x - 8, a.y + 20); ctx.lineTo(b.x - 8, b.y + 20); ctx.moveTo(a.x + 8, a.y + 20); ctx.lineTo(b.x + 8, b.y + 20); ctx.stroke();
    }
    ctx.restore();

    let pos = null, u = 0;
    if(S.glide){
      u = Math.min(1, (nowMs() - S.glide.start) / S.glide.dur);
      const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      pos = cubic(GP.p0, GP.c1, GP.c2, GP.p3, e);
      pos.y += Math.sin(time * 7) * 3;
      S.trail.push({ x: pos.x, y: pos.y, t: time });
      if(S.trail.length > 220) S.trail.shift();
      // 눈보라 파티클
      if(Math.random() < 0.8){
        S.spray.push({ x: pos.x, y: pos.y + 18, vx: -40 + Math.random() * 80, vy: -20 - Math.random() * 50, r: 2 + Math.random() * 4, t: time, max: 0.5 + Math.random() * 0.4 });
      }
      if(u >= 1) finishGlide();
    } else if(S.finishedAt){
      pos = cubic(GP.p0, GP.c1, GP.c2, GP.p3, 1);
    }
    // 스프레이 그리기
    S.spray = S.spray.filter(sp => time - sp.t < sp.max);
    S.spray.forEach(sp => {
      const k = (time - sp.t) / sp.max;
      sp.x += sp.vx * 0.016; sp.y += sp.vy * 0.016;
      ctx.fillStyle = 'rgba(255,255,255,' + (0.85 * (1 - k)).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.r * (1 + k), 0, Math.PI * 2); ctx.fill();
    });
    if(pos){
      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.rotate(-0.12 + Math.sin(time * 5) * 0.05 + (S.glide ? 0.06 : 0));
      // 스키 판자
      ctx.strokeStyle = '#c0342b'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-26, 24); ctx.lineTo(30, 20); ctx.stroke();
      ctx.fillStyle = 'rgba(20,30,50,.35)';
      ctx.beginPath(); ctx.ellipse(2, 28, 34, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.font = '66px "Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('⛷️', 0, -8);
      ctx.restore();
    }
  }

  function nowMs(){ return performance.now(); }
  function finishGlide(){
    S.glide = null;
    S.finishedAt = true;
    LP.host.cheer('ski', LP.pick(['와! 쏘옥 내려왔다! ⛷️', '정말 잘한다 👏', '눈꽃이 흩날려 예뻐 ❄️']));
    LP.toast('🎿 쏘옥~ 즐거운 활강! 다시 타려면 🚡 리프트 타기!', 2200);
    setStatus('🎿 산 아래 도착! 즐거웠어 ✨');
    if(glideBtn){ glideBtn.classList.remove('ready'); glideBtn.disabled = true; }
    if(rideBtn) rideBtn.classList.remove('on');
  }

  function startGlide(){
    if(S.glide) return;
    if(S.t < 0.55){ LP.toast('먼저 🚡 리프트를 타고 몽블랑 정상까지 올라가요!', 1800); return; }
    S.glide = { start: nowMs(), dur: 3300 };
    S.finishedAt = false;
    S.trail = []; S.spray = [];
    try{ LP.sfx.whoosh(); }catch(e){}
    setStatus('🎿 쏘옥~ 몽블랑 활강 중!');
    LP.host.say('ski', '쏘옥~ 바람을 가르며 내려가요! ⛷️', { ms: 2000 });
    if(glideBtn){ glideBtn.classList.remove('ready'); glideBtn.disabled = true; }
  }

  /* ---------- 리프트 ---------- */
  function setStatus(txt){
    if(statusEl) statusEl.textContent = txt;
  }
  function syncRideBtn(){
    if(!rideBtn) return;
    if(S.moving){
      rideBtn.textContent = S.target === 1 ? '🚡 올라가는 중…' : '🚡 내려가는 중…';
      rideBtn.classList.add('on');
    } else if(S.t >= 0.999){
      rideBtn.textContent = '🚡 산 아래로';
      rideBtn.classList.remove('on');
    } else {
      rideBtn.textContent = '🚡 리프트 타기';
      rideBtn.classList.remove('on');
    }
    rideBtn.setAttribute('aria-pressed', String(S.moving));
  }
  function rideClick(){
    if(S.moving){ return; }
    if(S.t >= 0.999){
      S.target = 0; S.moving = true;
      setStatus('🚡 산 아래 출발역으로 내려가는 중…');
      try{ LP.sfx.cable(); }catch(e){}
    } else {
      S.target = 1; S.moving = true;
      S.finishedAt = false; S.glide = null;
      setStatus('🚡 몽블랑 정상으로 올라가는 중…');
      try{ LP.sfx.cable(); }catch(e){}
      LP.host.say('ski', '리프트 출발~ 몽블랑 정상까지 슈웅! 🚡', { ms: 2000 });
      if(glideBtn){ glideBtn.classList.remove('ready'); glideBtn.disabled = true; }
    }
    syncRideBtn();
  }
  function onArrive(){
    S.moving = false;
    if(S.target === 1){
      setStatus('🏔️ 몽블랑 정상 도착! 이제 쏘옥 내려가요');
      LP.host.cheer('ski', '우와, 몽블랑 정상이다! 🏔️');
      if(glideBtn){ glideBtn.disabled = false; glideBtn.classList.add('ready'); }
    } else {
      setStatus('🚡 리프트: 산 아래 출발역');
    }
    syncRideBtn();
  }

  /* ---------- 눈 · 마을 불빛 ---------- */
  function drawSnow(dt){
    ctx.save();
    for(const f of snow){
      f.y += f.vy * dt;
      f.x += (f.vx + Math.sin(time * 0.8 + f.ph) * f.amp) * dt;
      if(f.y > H + 10){ f.y = -10; f.x = Math.random() * W; }
      if(f.x < -12) f.x = W + 10; else if(f.x > W + 12) f.x = -10;
      ctx.fillStyle = 'rgba(255,255,255,' + (0.55 + 0.35 * Math.sin(time * 1.6 + f.ph)).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  function drawTwinkles(){
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for(const w of twinkles){
      const a = 0.35 + 0.45 * Math.max(0, Math.sin(time * w.sp + w.ph));
      const g = ctx.createRadialGradient(w.x, w.y, 0, w.x, w.y, w.r * 3.4);
      g.addColorStop(0, 'rgba(255,244,190,' + a.toFixed(3) + ')');
      g.addColorStop(0.4, 'rgba(255,196,90,' + (a * 0.7).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(255,170,60,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(w.x, w.y, w.r * 3.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function render(dt){
    ctx.clearRect(0, 0, W, H);
    drawTwinkles();
    drawCable();
    // 리프트 이동
    if(S.moving){
      const sp = 0.26 * dt;
      if(S.t < S.target){ S.t = Math.min(S.target, S.t + sp); }
      else { S.t = Math.max(S.target, S.t - sp); }
      if(Math.abs(S.t - S.target) < 0.0005){ S.t = S.target; onArrive(); }
    }
    drawCabin();
    drawSkier();
    drawSnow(dt);
  }

  function loop(ts){
    if(!S.active) return;
    const n = ts || performance.now();
    const dt = Math.min(0.08, (n - (lastNow || n)) / 1000);
    lastNow = n;
    time += dt;
    render(dt);
    rafId = requestAnimationFrame(loop);
  }

  function init(){
    canvas = LP.$('ski-canvas');
    if(!canvas) return;
    ctx = canvas.getContext('2d');
    statusEl = LP.$('ski-status');
    rideBtn = LP.$('ski-ride');
    glideBtn = LP.$('ski-glide');
    initSnow();
    LP.tap(rideBtn, rideClick);
    LP.tap(glideBtn, startGlide);
    if(glideBtn) glideBtn.disabled = true;
    setStatus('🚡 리프트: 산 아래 출발역');
    syncRideBtn();
  }

  LP.rooms.ski = {
    enter(){
      S.active = true;
      lastNow = performance.now();
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(loop);
      setStatus(S.moving ? (S.target === 1 ? '🚡 몽블랑 정상으로 올라가는 중…' : '🚡 산 아래로 내려가는 중…')
        : (S.t >= 0.999 ? '🏔️ 몽블랑 정상 도착! 이제 쏘옥 내려가요' : '🚡 리프트: 산 아래 출발역'));
    },
    leave(){
      S.active = false;
      cancelAnimationFrame(rafId);
    },
    state: S,
    debug: { rideClick: rideClick, startGlide: startGlide, setT: v => { S.t = v; S.moving = false; syncRideBtn(); } }
  };

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

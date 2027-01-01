/* =========================================================
   ⛷️ 스키 & 설산 리프트 — ski.js  (v1.2)
   빨간 알파인 케이블카를 타고 몽블랑 정상에 오른 뒤,
   스키 팁이 보이는 「1인칭 3D 활강 시점」으로 약 11.5초간 쏘옥—
   실제 수채화로 그린 설산 숲속을 좌우로 끌어 카빙하며
   우리가 첫 현관에서 만났던 그 몽블랑 산장(chalet-exterior.webp)으로 도착!
   ========================================================= */
(function(){
  'use strict';
  const LP = window.LP;
  const W = 756, H = 1344;

  // 리프트 케이블 (2차 베지어) : 산 아래 출발역 → 몽블랑 정상
  const CB = { x: 118, y: 858 }, CC = { x: 250, y: 578 }, CS = { x: 392, y: 264 };

  // 1인칭 활강 세계 (v1.2 — 활강 시간을 넉넉히 11.5초로!)
  const RUN = { dur: 11500, zEnd: 200, turns: 5.0, amp: 2.45, steerAmp: 2.6, chaletZ: 204 };
  // v1.4 — 3D 바닥(소나무·깃대·표지)을 수채화 배경(ski-bg.webp) 속 '활강로'에 정확히 얹어요!
  //   trailFX/FY = 그림 속 활강로가 숲으로 사라지는 소실점(그림 가로·세로 비율 0~1)
  //   depthK     = 깊이 1일 때 바닥이 소실점 아래로 내려오는 세로 비율(원근 기울기)
  const POV = { horizon: 0.65 * H, focal: 560, camH: 1.55, trailFX: 0.475, trailFY: 0.598, depthK: 0.6458, dolly0: 1.20 };
  // 지금 프레임의 배경 변환값(돌리 확대·초점·좌우 시프트) — 배경과 오브젝트가 같은 변환을 써요
  const bgT = { bs: 1.20, focusY: 0.38, shift: 0, dx: 0, dy: 0, bw: W * 1.20, bh: H * 1.20 };

  const S = {
    active: false, mode: 'lift', // 'lift' | 'run' | 'arrived'
    t: 0, target: 0, moving: false,
    run: null, run2: false, steer: 0, steerTarget: 0, arrivedAt: 0,
    spray: [], finishedAt: 0
  };

  let canvas, ctx, statusEl, steerHintEl, rideBtn, glideBtn, skiScene;
  let rafId = 0, lastNow = 0, snow = [], twinkles = [], time = 0;
  let autoStartTimer = null, steerPid = null;
  let world = null, povSnow = [];
  let bgImg = null, extImg = null, pineSprites = [];
  let statusPhase = '';
  // v1.3 — 폰에서는 화면을 가득 채우는(full-bleed) 수채화 숲! 어떤 비율에서도 그림이 안 왜곡되게
  //            논리 좌표(756×1344)를 cover 방식으로 변환해 그려요.
  const view = { scale: 1, ox: 0, oy: 0 };
  function fitCanvas(){
    if(!canvas) return;
    const r = canvas.getBoundingClientRect();
    const cw = Math.max(1, r.width), ch = Math.max(1, r.height);
    const dpr = Math.min(2, Math.max(1, (window.devicePixelRatio || 1) * 1.25));
    const bw = Math.max(1, Math.round(cw * dpr)), bh = Math.max(1, Math.round(ch * dpr));
    if(canvas.width !== bw || canvas.height !== bh){ canvas.width = bw; canvas.height = bh; }
    const sc = Math.max(bw / W, bh / H);
    view.scale = sc; view.ox = (bw - W * sc) / 2; view.oy = (bh - H * sc) / 2;
  }
  function beginFrame(){
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
  }

  function seeded(seed){ let s = seed; return function(){ s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  function cablePt(t){
    const v = 1 - t;
    return {
      x: v * v * CB.x + 2 * v * t * CC.x + t * t * CS.x,
      y: v * v * CB.y + 2 * v * t * CC.y + t * t * CS.y
    };
  }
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
  function smooth(k){ k = LP.clamp(k, 0, 1); return k * k * (3 - 2 * k); }
  function nowMs(){ return performance.now(); }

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
    povSnow = [];
    for(let i = 0; i < 52; i++){
      povSnow.push({ ang: rnd() * Math.PI * 2, off: rnd(), sp: 0.55 + rnd() * 1.15, len: 0.05 + rnd() * 0.09, w: 1.4 + rnd() * 2.2 });
    }
  }

  /* =========================================================
     리프트 화면 (배경 그림 위 오버레이)
     ========================================================= */
  function drawCable(){
    ctx.save();
    ctx.strokeStyle = 'rgba(24,32,52,.55)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(CB.x, CB.y);
    ctx.quadraticCurveTo(CC.x, CC.y, CS.x, CS.y); ctx.stroke();
    ctx.strokeStyle = 'rgba(240,246,255,.75)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(CB.x, CB.y + 4);
    ctx.quadraticCurveTo(CC.x, CC.y + 4, CS.x, CS.y + 4); ctx.stroke();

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
    ctx.fillStyle = '#333b4a'; ctx.beginPath(); ctx.arc(tp.x, tp.y + 2, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.beginPath(); ctx.ellipse(tp.x, tp.y - 6, 13, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawCabin(){
    const p = cablePt(S.t);
    const sway = Math.sin(time * 1.4) * (S.moving ? 0.05 : 0.02);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.strokeStyle = '#2d333f'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 30); ctx.stroke();
    ctx.fillStyle = '#2d333f'; ctx.beginPath(); ctx.arc(-7, 2, 6, 0, Math.PI * 2); ctx.arc(7, 2, 6, 0, Math.PI * 2); ctx.fill();
    ctx.translate(0, 30);
    ctx.rotate(sway);
    const cw = 104, ch = 84, x0 = -cw / 2, y0 = 0;
    ctx.save();
    ctx.shadowColor = 'rgba(10,14,26,.5)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8;
    const bg = ctx.createLinearGradient(x0, y0, x0 + cw, y0 + ch);
    bg.addColorStop(0, '#e0453a'); bg.addColorStop(0.4, '#c8302a'); bg.addColorStop(1, '#8a1c16');
    rr(ctx, x0, y0, cw, ch, 18); ctx.fillStyle = bg; ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    rr(ctx, x0 - 4, y0 - 8, cw + 8, 14, 7); ctx.fill();
    ctx.fillStyle = 'rgba(190,215,245,.75)';
    rr(ctx, x0 - 2, y0 - 2, cw + 4, 6, 3); ctx.fill();
    for(let i = 0; i < 3; i++){
      const wx = x0 + 12 + i * 29, wy = y0 + 14, ww = 23, wh = 36;
      const wg = ctx.createLinearGradient(wx, wy, wx, wy + wh);
      wg.addColorStop(0, '#fff3c4'); wg.addColorStop(1, '#ffc45c');
      rr(ctx, wx, wy, ww, wh, 6); ctx.fillStyle = wg; ctx.fill();
      ctx.strokeStyle = 'rgba(90,20,12,.65)'; ctx.lineWidth = 3; rr(ctx, wx, wy, ww, wh, 6); ctx.stroke();
      ctx.fillStyle = 'rgba(120,50,20,.55)';
      ctx.beginPath(); ctx.arc(wx + ww / 2, wy + wh - 8, 6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,240,220,.9)'; rr(ctx, x0 + 4, y0 + ch - 20, cw - 8, 7, 3); ctx.fill();
    ctx.fillStyle = '#5c120e'; rr(ctx, x0 + 12, y0 + ch, cw - 24, 8, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(x0 + 8, y0 + 22); ctx.lineTo(x0 + 8, y0 + 46); ctx.stroke();
    ctx.restore();
  }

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

  /* =========================================================
     1인칭 3D 활강 세계
     ========================================================= */
  function buildWorld(){
    if(world) return;
    const rnd = seeded(424242);
    const trees = [], markers = [];
    for(let side = -1; side <= 1; side += 2){
      let z = 2.8;
      while(z < RUN.zEnd - 1.5){
        const clearing = z > RUN.zEnd - 10; // 산장 앞은 살짝 틔워 두기
        const v1 = 1 + Math.floor(rnd() * 5), v2 = 1 + Math.floor(rnd() * 5), v3 = 1 + Math.floor(rnd() * 5);
        // v1.2 — 바로 옆을 슈욱 지나가는 가까운 수채화 소나무 줄기 (숲속 활강 느낌!)
        trees.push({ x: side * (4.05 + rnd() * 1.35 + (clearing ? 1.6 : 0)), z: z, h: 0.94 + rnd() * 0.42, v: v1, flip: rnd() < 0.5 ? -1 : 1 });
        if(rnd() < 0.7) trees.push({ x: side * (6.3 + rnd() * 2.1), z: z + 0.9 + rnd() * 1.6, h: 1.0 + rnd() * 0.45, v: v2, flip: rnd() < 0.5 ? -1 : 1 });
        if(rnd() < 0.72) trees.push({ x: side * (9.4 + rnd() * 3.8), z: z + 0.5 + rnd() * 2.2, h: 1.08 + rnd() * 0.5, v: v3, flip: rnd() < 0.5 ? -1 : 1 });
        if(rnd() < 0.5) trees.push({ x: side * (14.0 + rnd() * 6.5), z: z + 1.0 + rnd() * 3, h: 1.12 + rnd() * 0.5, v: 1 + Math.floor(rnd() * 5), flip: rnd() < 0.5 ? -1 : 1 });
        z += 2.15 + rnd() * 1.75;
      }
      // 산장 앞좌우로 우뚝 선 소나무
      trees.push({ x: side * 3.85, z: RUN.zEnd - 2.2, h: 1.0, v: 3, flip: side });
      trees.push({ x: side * 6.4, z: RUN.zEnd - 4.6, h: 1.18, v: 2, flip: -side });
      // 활강로 가장자리 나무 표지기둥
      for(let mz = 8; mz < RUN.zEnd - 8; mz += 12.5) markers.push({ x: side * (5.3 + (rnd() - 0.5) * 0.3), z: mz, kind: 'marker' });
    }
    // 슬라럼 깃대 — 지그재그 활강 길을 따라 좌우로 슈웅슈웅! (가까이서 크게 지나가요)
    const gates = [];
    for(let gz = 9; gz < RUN.zEnd - 10; gz += 7.4){
      const u = gz / RUN.zEnd;
      const cx = RUN.amp * Math.sin(u * Math.PI * 2 * RUN.turns) * 0.72;
      gates.push({ cx: cx, z: gz, half: 1.0 });
    }
    world = { trees: trees, markers: markers, gates: gates };
  }

  function camXAt(u, steer){
    const env = smooth(u / 0.08) * (1 - smooth((u - 0.82) / 0.18));
    const fade = 1 - smooth((u - 0.9) / 0.1);
    return RUN.amp * Math.sin(u * Math.PI * 2 * RUN.turns) * env + steer * RUN.steerAmp * fade;
  }
  function camStateAt(u, steer){
    const du = 0.004;
    const u2 = Math.min(1, u + du);
    const x = camXAt(u, steer), x2 = camXAt(u2, steer);
    const dz = Math.max(0.0001, RUN.zEnd * (u2 - u));
    return { x: x, yaw: Math.atan2(x2 - x, dz) };
  }
  function project(wx, wz, wy, cam){
    const dx = wx - cam.x, dz = wz - cam.z;
    const cs = Math.cos(cam.yaw), sn = Math.sin(cam.yaw);
    const f = dz * cs + dx * sn;
    const r = dx * cs - dz * sn;
    if(f < 0.5) return null;
    // v1.4 — 화면이 아니라 '그림(ski-bg.webp) 좌표'에 바로 투영 → 배경 돌리·좌우 이동과 100% 같이 움직여요
    const fx = POV.trailFX + r * (POV.focal / W) / f;
    const fy = POV.trailFY + ((POV.camH - wy) * POV.depthK / POV.camH) / f;
    const s = POV.focal / f * (bgT.bs / POV.dolly0);
    return { x: bgT.dx + fx * bgT.bw, y: bgT.dy + fy * bgT.bh, s: s, f: f, fx: fx, fy: fy };
  }

  function drawRidge(seed, baseY, peakH, col, snowCol, shift){
    const rnd = seeded(seed);
    const n = 8;
    const x0 = -340 + shift, span = W + 680;
    const peaks = [];
    for(let i = 0; i <= n; i++){
      const x = x0 + span * i / n + (rnd() - 0.5) * span / n * 0.35;
      const h = peakH * (0.5 + rnd() * 0.5);
      peaks.push({ x: x, y: baseY - h, h: h });
    }
    ctx.save();
    ctx.beginPath(); ctx.moveTo(x0 - 20, baseY + 46);
    ctx.lineTo(x0 - 20, baseY);
    ctx.lineTo(peaks[0].x, peaks[0].y);
    for(let i = 1; i <= n; i++){
      const p = peaks[i], q = peaks[i - 1];
      ctx.lineTo((q.x + p.x) / 2, Math.min(q.y, p.y) + Math.max(q.h, p.h) * 0.36);
      ctx.lineTo(p.x, p.y);
    }
    ctx.lineTo(x0 + span + 20, baseY);
    ctx.lineTo(x0 + span + 20, baseY + 46);
    ctx.closePath();
    const grd = ctx.createLinearGradient(0, baseY - peakH, 0, baseY + 30);
    grd.addColorStop(0, col[0]); grd.addColorStop(1, col[1]);
    ctx.fillStyle = grd; ctx.fill();
    peaks.forEach(p => {
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + p.h * 0.34, p.y + p.h * 0.46);
      ctx.lineTo(p.x + p.h * 0.10, p.y + p.h * 0.34);
      ctx.lineTo(p.x - p.h * 0.02, p.y + p.h * 0.5);
      ctx.lineTo(p.x - p.h * 0.16, p.y + p.h * 0.34);
      ctx.lineTo(p.x - p.h * 0.32, p.y + p.h * 0.44);
      ctx.closePath(); ctx.fillStyle = snowCol; ctx.fill();
    });
    ctx.restore();
  }

  function drawPine(px, baseY, s, hMul, variant, flip, distF){
    const th = 3.55 * s * (hMul || 1);
    if(th < 7) return;
    const sp = pineSprites[(variant || 1) - 1];
    if(sp){
      const iw = sp.naturalWidth || sp.width, ih = sp.naturalHeight || sp.height;
      const tw = th * iw / ih;
      const farK = LP.clamp(1 - ((distF || 20) - 30) / 130, 0.62, 1);
      ctx.save();
      ctx.globalAlpha = farK;
      ctx.translate(px, baseY);
      if(flip < 0) ctx.scale(-1, 1);
      // 나무 밑동 그림자
      ctx.fillStyle = 'rgba(90,130,190,.20)';
      ctx.beginPath(); ctx.ellipse(0, 0, tw * 0.34, Math.max(2, th * 0.03), 0, 0, Math.PI * 2); ctx.fill();
      ctx.drawImage(sp, -tw / 2, -th, tw, th);
      ctx.restore();
      return;
    }
    drawPineFallback(px, baseY, s, hMul);
  }

  function drawPineFallback(px, baseY, s, hMul){
    const th = 3.3 * s * hMul, tw = th * 0.56;
    if(th < 5) return;
    ctx.save();
    // 나무 그림자
    ctx.fillStyle = 'rgba(70,110,170,.16)';
    ctx.beginPath(); ctx.ellipse(px, baseY, tw * 0.42, th * 0.05, 0, 0, Math.PI * 2); ctx.fill();
    // 기둥
    ctx.fillStyle = '#4a2d16';
    ctx.fillRect(px - tw * 0.07, baseY - th * 0.2, tw * 0.14, th * 0.21);
    // 겹겹 소나무 가지 + 눈
    for(let i = 0; i < 4; i++){
      const k = i / 3;
      const ty = baseY - th * (0.9 - k * 0.62);
      const ww = tw * (0.36 + k * 0.64);
      const hh = th * 0.32;
      ctx.fillStyle = i % 2 ? '#1f4a36' : '#275c43';
      ctx.beginPath();
      ctx.moveTo(px, ty - hh * 0.55);
      ctx.quadraticCurveTo(px + ww * 0.25, ty - hh * 0.05, px + ww * 0.5, ty + hh * 0.35);
      ctx.lineTo(px - ww * 0.5, ty + hh * 0.35);
      ctx.quadraticCurveTo(px - ww * 0.25, ty - hh * 0.05, px, ty - hh * 0.55);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.93)';
      ctx.beginPath();
      ctx.moveTo(px, ty - hh * 0.55);
      ctx.quadraticCurveTo(px + ww * 0.2, ty - hh * 0.18, px + ww * 0.38, ty + hh * 0.08);
      ctx.quadraticCurveTo(px + ww * 0.08, ty - hh * 0.02, px, ty + hh * 0.06);
      ctx.quadraticCurveTo(px - ww * 0.12, ty - hh * 0.04, px - ww * 0.38, ty + hh * 0.08);
      ctx.quadraticCurveTo(px - ww * 0.2, ty - hh * 0.18, px, ty - hh * 0.55);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function drawMarker(px, baseY, s){
    const ph = 1.5 * s, pw = Math.max(1.6, 0.14 * s);
    if(ph < 5) return;
    ctx.save();
    ctx.fillStyle = '#6b4423'; ctx.fillRect(px - pw / 2, baseY - ph, pw, ph);
    ctx.fillStyle = '#c0342b'; ctx.fillRect(px - pw / 2, baseY - ph * 0.86, pw, ph * 0.2);
    ctx.fillStyle = '#fff3dc'; ctx.fillRect(px - pw / 2, baseY - ph * 0.72, pw, ph * 0.08);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(px, baseY - ph, pw * 0.95, pw * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c0342b';
    ctx.beginPath(); ctx.moveTo(px + pw / 2, baseY - ph * 0.95); ctx.lineTo(px + pw / 2 + ph * 0.34, baseY - ph * 0.86); ctx.lineTo(px + pw / 2, baseY - ph * 0.76); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd66e'; ctx.beginPath(); ctx.arc(px, baseY - ph * 0.52, Math.max(1, pw * 0.5), 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // 슬라럼 깃대 (빨강·파랑 깃발이 좌우로 슈웅 지나가요)
  function drawGatePole(px, baseY, s, isLeft){
    const ph = 1.55 * s, pw = Math.max(1.4, 0.075 * s);
    if(ph < 5) return;
    ctx.save();
    ctx.fillStyle = 'rgba(60,100,160,.14)';
    ctx.beginPath(); ctx.ellipse(px, baseY, pw * 2.4, pw * 0.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7a4d24'; ctx.fillRect(px - pw / 2, baseY - ph, pw, ph);
    ctx.fillStyle = 'rgba(255,226,180,.55)'; ctx.fillRect(px - pw * 0.18, baseY - ph, pw * 0.36, ph);
    // 깃발
    const col = isLeft ? '#d64238' : '#3d79c9';
    const dir = isLeft ? 1 : -1;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(px, baseY - ph * 0.98);
    ctx.lineTo(px + dir * ph * 0.4, baseY - ph * 0.84);
    ctx.lineTo(px, baseY - ph * 0.7);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.beginPath(); ctx.arc(px + dir * ph * 0.14, baseY - ph * 0.84, ph * 0.055, 0, Math.PI * 2); ctx.fill();
    // 꼭대기 눈
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(px, baseY - ph, pw * 1.1, pw * 0.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawChalet(px, baseY, s, t, arriveGlow){
    const w = 5.4 * s, h = 3.9 * s;
    if(w < 8) return;
    ctx.save();
    ctx.translate(px, baseY);

    // 따뜻한 빛망울
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const glowK = LP.clamp((s - 18) / 95, 0, 1);
    const gg = ctx.createRadialGradient(0, -h * 0.42, w * 0.05, 0, -h * 0.42, w * 1.05);
    gg.addColorStop(0, 'rgba(255,228,150,' + (0.18 + 0.42 * glowK + 0.25 * arriveGlow).toFixed(3) + ')');
    gg.addColorStop(0.42, 'rgba(255,182,92,' + (0.05 + 0.24 * glowK + 0.14 * arriveGlow).toFixed(3) + ')');
    gg.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(0, -h * 0.42, w * 1.05, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // 눈 언덕
    ctx.fillStyle = 'rgba(255,255,255,.96)';
    ctx.beginPath(); ctx.ellipse(0, 0, w * 0.68, h * 0.09, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(140,180,224,.6)'; ctx.lineWidth = Math.max(1, w * 0.006);
    ctx.beginPath(); ctx.ellipse(0, 0, w * 0.68, h * 0.09, 0, Math.PI, Math.PI * 2); ctx.stroke();

    // 통나무 몸통
    const bw = w * 0.6, bh = h * 0.46, bx = -bw / 2, by = -bh;
    const bg = ctx.createLinearGradient(0, by, 0, 0);
    bg.addColorStop(0, '#a56d3c'); bg.addColorStop(0.55, '#7d4d27'); bg.addColorStop(1, '#583318');
    rr(ctx, bx, by, bw, bh, Math.max(2, w * 0.022)); ctx.fillStyle = bg; ctx.fill();
    ctx.strokeStyle = 'rgba(40,22,10,.42)'; ctx.lineWidth = Math.max(1, w * 0.008);
    for(let i = 1; i < 5; i++){
      const ly = by + bh * i / 5;
      ctx.beginPath(); ctx.moveTo(bx + 2, ly); ctx.lineTo(bx + bw - 2, ly); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,222,170,.28)'; ctx.lineWidth = Math.max(1, w * 0.009);
    rr(ctx, bx, by, bw, bh, Math.max(2, w * 0.022)); ctx.stroke();

    // 따뜻한 불빛 창문 2개
    const winG = ctx.createLinearGradient(0, by + bh * 0.16, 0, by + bh * 0.52);
    winG.addColorStop(0, '#fff6cc'); winG.addColorStop(0.6, '#ffcf6b'); winG.addColorStop(1, '#ff9f2e');
    const ww = bw * 0.2, wh = bh * 0.36, wy = by + bh * 0.18;
    [-1, 1].forEach(sx => {
      const wx = sx * bw * 0.27 - ww / 2;
      ctx.save();
      ctx.shadowColor = 'rgba(255,190,90,.9)'; ctx.shadowBlur = Math.max(3, w * 0.05);
      rr(ctx, wx, wy, ww, wh, Math.max(1.2, w * 0.014)); ctx.fillStyle = winG; ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#5a2f12'; ctx.lineWidth = Math.max(1, w * 0.013);
      rr(ctx, wx, wy, ww, wh, Math.max(1.2, w * 0.014)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh);
      ctx.moveTo(wx, wy + wh / 2); ctx.lineTo(wx + ww, wy + wh / 2); ctx.stroke();
    });

    // 문 + 리스
    const dw = bw * 0.18, dh = bh * 0.52, dx = -dw / 2, dy = -dh;
    rr(ctx, dx, dy, dw, dh, dw * 0.42); ctx.fillStyle = '#5a3014'; ctx.fill();
    ctx.strokeStyle = '#351b09'; ctx.lineWidth = Math.max(1, w * 0.011); rr(ctx, dx, dy, dw, dh, dw * 0.42); ctx.stroke();
    ctx.fillStyle = '#2f6b3f'; ctx.beginPath(); ctx.arc(0, dy + dh * 0.36, dw * 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c0342b'; ctx.beginPath(); ctx.arc(0, dy + dh * 0.36 + dw * 0.28, dw * 0.12, 0, Math.PI * 2); ctx.fill();

    // 산장 앞 작은 선물 상자들
    if(w > 110){
      const giftCols = [['#c0342b', '#f2c14e'], ['#2f6b4a', '#c0342b'], ['#d9a23e', '#b62f27']];
      [[-0.44, 0.62], [-0.30, 0.5], [0.42, 0.58]].forEach(([gx, gw], i) => {
        const gc = giftCols[i % giftCols.length];
        const bw2 = w * 0.11 * (gw + 0.5), bh2 = bw2 * 0.72, bx2 = w * gx - bw2 / 2, by2 = -bh2;
        rr(ctx, bx2, by2, bw2, bh2, bw2 * 0.1); ctx.fillStyle = gc[0]; ctx.fill();
        ctx.fillStyle = gc[1]; ctx.fillRect(bx2 + bw2 * 0.42, by2, bw2 * 0.16, bh2); ctx.fillRect(bx2, by2 + bh2 * 0.4, bw2, bh2 * 0.14);
        ctx.fillStyle = 'rgba(255,255,255,.9)'; rr(ctx, bx2 - 1, by2 - bh2 * 0.16, bw2 + 2, bh2 * 0.2, bh2 * 0.08); ctx.fill();
      });
    }

    // 지붕 (통나무) + 눈 지붕
    const eaveY = by + bh * 0.1, peakY = -h * 0.98, eaveX = w * 0.5;
    ctx.fillStyle = '#4a2a11';
    ctx.beginPath(); ctx.moveTo(-eaveX, eaveY); ctx.lineTo(0, peakY); ctx.lineTo(eaveX, eaveY);
    ctx.lineTo(eaveX * 0.86, eaveY + bh * 0.1); ctx.lineTo(-eaveX * 0.86, eaveY + bh * 0.1); ctx.closePath(); ctx.fill();
    const sg = ctx.createLinearGradient(0, peakY, 0, eaveY + 10);
    sg.addColorStop(0, '#ffffff'); sg.addColorStop(0.55, '#e9f3ff'); sg.addColorStop(1, '#b9d5f0');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(-eaveX * 1.04, eaveY + 4);
    ctx.quadraticCurveTo(-eaveX * 0.5, eaveY - h * 0.2, 0, peakY - h * 0.015);
    ctx.quadraticCurveTo(eaveX * 0.5, eaveY - h * 0.2, eaveX * 1.04, eaveY + 4);
    ctx.quadraticCurveTo(eaveX * 0.62, eaveY - h * 0.05, eaveX * 0.34, eaveY - h * 0.015);
    ctx.quadraticCurveTo(eaveX * 0.1, eaveY - h * 0.09, -eaveX * 0.14, eaveY - h * 0.025);
    ctx.quadraticCurveTo(-eaveX * 0.5, eaveY - h * 0.09, -eaveX * 1.04, eaveY + 4);
    ctx.closePath(); ctx.fill();
    // 눈 지붕 테두리 — 하늘과 또렷하게 구분
    ctx.strokeStyle = 'rgba(118,158,206,.85)'; ctx.lineWidth = Math.max(1.2, w * 0.008); ctx.stroke();

    // 다락 창문
    const aw = w * 0.075, ah = h * 0.075, ay = peakY + h * 0.28;
    ctx.save();
    ctx.shadowColor = 'rgba(255,190,90,.9)'; ctx.shadowBlur = Math.max(2, w * 0.035);
    rr(ctx, -aw / 2, ay, aw, ah, aw * 0.2); ctx.fillStyle = '#ffe7a6'; ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#5a2f12'; ctx.lineWidth = Math.max(1, w * 0.01);
    rr(ctx, -aw / 2, ay, aw, ah, aw * 0.2); ctx.stroke();

    // 굴뚝 + 모락모락 연기
    const chx = eaveX * 0.42, chW = w * 0.072, chTop = peakY + h * 0.2, chBot = eaveY - h * 0.03;
    ctx.fillStyle = '#6c4526'; ctx.fillRect(chx - chW / 2, chTop, chW, chBot - chTop);
    ctx.fillStyle = '#ffffff'; rr(ctx, chx - chW * 0.72, chTop - chW * 0.34, chW * 1.44, chW * 0.5, chW * 0.22); ctx.fill();
    for(let i = 0; i < 4; i++){
      const ph = ((t * 0.32 + i * 0.25) % 1);
      ctx.fillStyle = 'rgba(255,250,240,' + (0.48 * (1 - ph)).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(chx + Math.sin(ph * 5 + i) * w * 0.035 - ph * w * 0.1, chTop - ph * h * 0.34, w * 0.03 + ph * w * 0.09, 0, Math.PI * 2);
      ctx.fill();
    }

    // 처마 따라 알록달록 전구 줄
    const cols = ['#ffd166', '#ff6b6b', '#7fe3a0', '#8ecbff', '#ffb0e0'];
    for(let i = 0; i <= 10; i++){
      const k = i / 10;
      const lx = -eaveX * 0.92 + k * eaveX * 1.84;
      const ly = eaveY + h * 0.055 + Math.sin(k * Math.PI) * h * 0.085;
      const a = 0.65 + 0.35 * Math.sin(t * 3.4 + i * 1.7);
      ctx.save();
      ctx.globalAlpha = a; ctx.fillStyle = cols[i % cols.length];
      ctx.shadowColor = cols[i % cols.length]; ctx.shadowBlur = Math.max(2, w * 0.03);
      ctx.beginPath(); ctx.arc(lx, ly, Math.max(1.1, w * 0.016), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // 「몽블랑 산장」 나무 팻말
    const fs = Math.max(9, s * 0.43);
    if(fs >= 9){
      const txt = '몽블랑 산장';
      ctx.font = '400 ' + fs.toFixed(1) + 'px Jua, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const tw = ctx.measureText(txt).width;
      const pw = tw + fs * 0.7, ph = fs * 1.34;
      const py = eaveY - h * 0.085;
      ctx.save();
      ctx.shadowColor = 'rgba(20,10,4,.45)'; ctx.shadowBlur = Math.max(2, fs * 0.2); ctx.shadowOffsetY = Math.max(1, fs * 0.08);
      rr(ctx, -pw / 2, py - ph / 2, pw, ph, ph * 0.26); ctx.fillStyle = '#472710'; ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#e8b665'; ctx.lineWidth = Math.max(1.2, fs * 0.08);
      rr(ctx, -pw / 2, py - ph / 2, pw, ph, ph * 0.26); ctx.stroke();
      ctx.fillStyle = '#ffe9b8';
      ctx.fillText(txt, 0, py + fs * 0.05);
    }
    ctx.restore();
  }

  function drawGroundFx(cam, t, dt){
    // 활강로 정돈된 눈 결 — 카메라 쪽으로 스르르 흘러오는 사다리꼴 띠
    ctx.save();
    const step = 4.3;
    const first = Math.ceil((cam.z + 1.5) / step) * step;
    for(let i = 0; i < 22; i++){
      const wz = first + i * step;
      const fadeB = LP.clamp(1 - (wz - cam.z) / 74, 0, 1);
      if(fadeB <= 0.02) continue;
      const a = project(-5.6, wz, 0, cam), b = project(5.6, wz, 0, cam);
      const c2 = project(5.6, wz + 1.45, 0, cam), d2 = project(-5.6, wz + 1.45, 0, cam);
      if(!a || !b || !c2 || !d2) continue;
      if(Math.max(a.y, b.y, c2.y, d2.y) < POV.horizon) continue;
      ctx.fillStyle = 'rgba(140,182,236,' + (0.20 * fadeB).toFixed(3) + ')';
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c2.x, c2.y); ctx.lineTo(d2.x, d2.y); ctx.closePath(); ctx.fill();
    }
    ctx.restore();

    // 속도감을 주는 눈 위 반짝임 줄기 (카메라 쪽으로 쏜살같이 흘러옴)
    const rnd = seeded(777);
    ctx.save();
    for(let i = 0; i < 48; i++){
      const px = -4.6 + rnd() * 9.2;
      const z0 = rnd() * 22;
      const len = 0.55 + rnd() * 1.0;
      const a0 = 0.45 + rnd() * 0.45;
      const wBase = 0.06 + rnd() * 0.10;
      // cam.z보다 앞쪽의 가장 가까운 주기 지점
      let wz = z0 + Math.ceil((cam.z - z0) / 22) * 22;
      if(wz < cam.z + 1.1) wz += 22;
      const p1 = project(px, wz, 0, cam);
      const p2 = project(px, wz + len, 0, cam);
      if(!p1 || !p2 || p1.y > H + 40 || p1.y < POV.horizon + 60) continue;
      const fade = LP.clamp(1 - (wz - cam.z) / 30, 0, 1);
      const alpha = a0 * fade;
      ctx.strokeStyle = 'rgba(255,255,255,' + alpha.toFixed(3) + ')';
      ctx.lineWidth = Math.max(1.4, wBase * p1.s);
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
      // 반짝이는 눈 결정
      ctx.fillStyle = 'rgba(120,170,230,' + (alpha * 0.7).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(p1.x, p1.y, Math.max(1.2, 0.04 * p1.s), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // 살랑살랑 눈발 줄기 (소실점에서 바깥으로)
    ctx.save();
    const vx = W / 2, vy = POV.horizon + 40;
    for(const st of povSnow){
      const ph = ((time * st.sp * 0.5 + st.off) % 1);
      const rad = 40 + Math.pow(ph, 1.7) * 820;
      const x = vx + Math.cos(st.ang) * rad * 1.04;
      const y = vy + Math.sin(st.ang) * rad * 0.82;
      const l = st.len * rad;
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.16 + 0.5 * ph).toFixed(3) + ')';
      ctx.lineWidth = st.w * (0.5 + ph);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(st.ang) * l, y + Math.sin(st.ang) * l * 0.82);
      ctx.stroke();
    }
    ctx.restore();
  }

  function emitSpray(lean, steerAmt, dt){
    // 스키 날 바깥쪽에서 눈가루가 슈우욱!
    const intensity = Math.min(1, Math.abs(lean) * 0.9 + Math.abs(steerAmt) * 0.8);
    const n = intensity > 0.15 ? Math.ceil(intensity * 4) : 0;
    for(let i = 0; i < n; i++){
      const side = lean >= 0 ? -1 : 1; // 턴 바깥쪽
      const sxp = W / 2 + side * (W * 0.19 + 30) + (Math.random() - 0.5) * 40;
      const syp = H * 0.82 + (Math.random() - 0.5) * 24;
      S.spray.push({
        x: sxp, y: syp,
        vx: side * (40 + Math.random() * 190) + (Math.random() - 0.5) * 60,
        vy: -80 - Math.random() * 170,
        r: 4 + Math.random() * 8,
        life: 0, max: 0.35 + Math.random() * 0.35
      });
    }
    // 조금씩 뒤로 흩날리는 잔눈
    if(Math.random() < 0.6){
      S.spray.push({
        x: W / 2 + (Math.random() - 0.5) * W * 0.5, y: H * 0.86,
        vx: (Math.random() - 0.5) * 110, vy: -40 - Math.random() * 80,
        r: 2 + Math.random() * 4, life: 0, max: 0.3 + Math.random() * 0.3
      });
    }
  }
  function drawSpray(dt){
    ctx.save();
    S.spray = S.spray.filter(p => {
      p.life += dt;
      if(p.life >= p.max) return false;
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt; p.vx *= (1 - dt * 1.4);
      const k = p.life / p.max;
      const a = (1 - k) * 0.85;
      const rr0 = p.r * (0.7 + k * 1.1);
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr0);
      g.addColorStop(0, 'rgba(255,255,255,' + a.toFixed(3) + ')');
      g.addColorStop(0.6, 'rgba(232,244,255,' + (a * 0.55).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(220,238,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, rr0, 0, Math.PI * 2); ctx.fill();
      return true;
    });
    ctx.restore();
  }

  function drawSkiTips(t, lean, steerAmt){
    const len = H * 0.26;
    const drawOne = (dir) => {
      const inner = (dir * lean) > 0;
      const x = W / 2 + dir * (W * 0.228) - lean * 26 - (inner ? lean * dir * 22 : 0);
      const y = H * 0.755 + (inner ? Math.abs(lean) * 14 : 0) + Math.sin(t * 8 + dir * 1.3) * 3;
      const rot = lean * 0.17 * dir + steerAmt * 0.05 * dir;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(0.88, 1);
      // 스키 그림자
      ctx.fillStyle = 'rgba(26,54,100,.22)';
      ctx.beginPath(); ctx.ellipse(-10, len * 0.42, 46, 22, -0.16, 0, Math.PI * 2); ctx.fill();
      // 빨간 스키 몸판 (나무 인레이 + 크림 핀스트라이프)
      const g = ctx.createLinearGradient(0, 0, 0, len);
      g.addColorStop(0, '#ef6a52'); g.addColorStop(0.42, '#cc3a2e'); g.addColorStop(1, '#8c1c16');
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.bezierCurveTo(17, -4, 28, 18, 32, 62);
      ctx.lineTo(50, len);
      ctx.lineTo(-50, len);
      ctx.lineTo(-32, 62);
      ctx.bezierCurveTo(-25, 20, -15, -4, 0, -8);
      ctx.closePath();
      ctx.fillStyle = g; ctx.fill();
      // 테두리
      ctx.lineWidth = 3.4; ctx.strokeStyle = 'rgba(255,228,196,.55)';
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.bezierCurveTo(17, -4, 28, 18, 32, 62);
      ctx.lineTo(50, len);
      ctx.moveTo(0, -8);
      ctx.bezierCurveTo(-15, -4, -25, 20, -32, 62);
      ctx.lineTo(-50, len);
      ctx.stroke();
      // 따뜻한 나무 인레이
      const wg = ctx.createLinearGradient(-16, 0, 16, 0);
      wg.addColorStop(0, '#b57a3c'); wg.addColorStop(0.5, '#e2b276'); wg.addColorStop(1, '#a96c30');
      ctx.beginPath(); ctx.moveTo(0, 26); ctx.lineTo(17, len); ctx.lineTo(-17, len); ctx.closePath();
      ctx.fillStyle = wg; ctx.fill();
      ctx.strokeStyle = 'rgba(90,52,20,.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, 26); ctx.lineTo(17, len); ctx.moveTo(0, 26); ctx.lineTo(-17, len); ctx.stroke();
      // 크림색 핀스트라이프
      ctx.strokeStyle = 'rgba(255,242,214,.9)'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-18, 74); ctx.lineTo(-30, len * 0.78); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(18, 74); ctx.lineTo(30, len * 0.78); ctx.stroke();
      // 하이라이트
      ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-13, 36); ctx.lineTo(-20, 110); ctx.stroke();
      // 스키 팁 위 눈가루
      ctx.fillStyle = 'rgba(255,255,255,.95)';
      ctx.beginPath(); ctx.ellipse(0, 2, 13, 7, -0.08, 0, Math.PI * 2); ctx.fill();
      // 바인딩(나무 발판)
      ctx.fillStyle = '#5b3a1c'; rr(ctx, -24, len * 0.55, 48, 24, 8); ctx.fill();
      ctx.fillStyle = 'rgba(255,220,170,.4)'; rr(ctx, -17, len * 0.57, 34, 6, 3); ctx.fill();
      ctx.restore();
    };
    drawOne(-1);
    drawOne(1);
  }

  function updateBgT(cam, u){
    // v1.3 수채화 설산 숲 배경 — 한 장의 그림이 화면 구석까지 이음새 없이 이어져요!
    // 활강하는 동안 아주 살짝 앞으로 다가가는(dolly) 느낌 + 좌우 시점 이동
    const k = smooth(LP.clamp(u == null ? 0 : u, 0, 1));
    const bs = 1.2 + 0.13 * k;
    const focusY = 0.38 + 0.05 * k;
    const shift = LP.clamp(-cam.yaw * 190, -68, 68);
    bgT.bs = bs; bgT.focusY = focusY; bgT.shift = shift;
    bgT.bw = W * bs; bgT.bh = H * bs;
    bgT.dx = W / 2 - bgT.bw / 2 + shift;
    bgT.dy = H * focusY - bgT.bh * focusY;
    // 그림 속 활강로 소실점의 화면 y = 이 장면의 지평선
    POV.horizon = bgT.dy + POV.trailFY * bgT.bh;
  }
  function drawWatercolorBg(){
    ctx.drawImage(bgImg, bgT.dx, bgT.dy, bgT.bw, bgT.bh);
  }

  function drawExteriorCover(zoom, alpha){
    if(!extImg) return;
    const iw = extImg.naturalWidth || extImg.width, ih = extImg.naturalHeight || extImg.height;
    const s = Math.max(W / iw, H / ih) * zoom;
    const dw = iw * s, dh = ih * s;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(extImg, (W - dw) / 2, (H - dh) / 2, dw, dh);
    ctx.restore();
  }

  // chalet-exterior.webp의 불빛 창문 위치(%)
  const EXT_WINDOWS = [[35, 50], [62.5, 50.5], [7.5, 68], [62, 68], [52, 42]];

  function drawRunSnow(dt, alpha){
    ctx.save();
    for(const f of snow){
      f.y += f.vy * 0.62 * dt;
      f.x += (f.vx * 0.6 + Math.sin(time * 0.8 + f.ph) * f.amp) * dt;
      if(f.y > H + 10){ f.y = -10; f.x = Math.random() * W; }
      if(f.x < -12) f.x = W + 10; else if(f.x > W + 12) f.x = -10;
      ctx.fillStyle = 'rgba(255,255,255,' + ((0.5 + 0.35 * Math.sin(time * 1.6 + f.ph)) * alpha).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r * 1.1, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // 도착 — 실제 첫 현관의 몽블랑 산장(chalet-exterior.webp)이 줌인되며 따뜻하게 반겨요!
  function drawArrival(u, dt, arriveGlow){
    const arrK = smooth((u - 0.86) / 0.11);
    const zoom = 1 + 0.42 * (1 - arrK) + 0.018 * Math.sin(time * 0.8) * arrK;
    drawExteriorCover(zoom, arrK);
    // 창문 따뜻한 불빛 반짝
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    EXT_WINDOWS.forEach(([px, py], i) => {
      const sx = W / 2 + (px / 100 * W - W / 2) * zoom;
      const sy = H / 2 + (py / 100 * H - H / 2) * zoom;
      const a = (0.20 + 0.18 * Math.max(0, Math.sin(time * 1.7 + i * 1.3))) * arrK;
      const r = (46 + i * 6) * zoom * (0.9 + 0.1 * Math.sin(time * 2 + i));
      const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, r);
      g.addColorStop(0, 'rgba(255,238,170,' + (a * 1.25).toFixed(3) + ')');
      g.addColorStop(0.45, 'rgba(255,196,100,' + (a * 0.62).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(255,170,70,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
    // 도착 환영 따뜻한 빛무리
    const glowA = Math.max(arriveGlow, arrK * 0.5);
    if(glowA > 0.01){
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g2 = ctx.createRadialGradient(W / 2, H * 0.55, 40, W / 2, H * 0.55, W * 1.0);
      g2.addColorStop(0, 'rgba(255,236,170,' + (0.30 * glowA).toFixed(3) + ')');
      g2.addColorStop(0.5, 'rgba(255,200,110,' + (0.12 * glowA).toFixed(3) + ')');
      g2.addColorStop(1, 'rgba(255,180,80,0)');
      ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    // 도착 순간 반짝반짝 별가루
    if(arriveGlow > 0.04){
      const spots = [[0.26, 0.34], [0.72, 0.30], [0.52, 0.24], [0.2, 0.5], [0.82, 0.52], [0.42, 0.2], [0.62, 0.22], [0.5, 0.4], [0.34, 0.16], [0.68, 0.4]];
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      spots.forEach(([fx, fy], i) => {
        const a = Math.max(0, Math.sin(time * 3.6 + i * 1.9)) * arriveGlow;
        if(a < 0.05) return;
        const sx = fx * W, sy = fy * H;
        const r0 = (10 + 6 * Math.sin(time * 5 + i)) * zoom;
        const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r0 * 2.4);
        g.addColorStop(0, 'rgba(255,250,220,' + (0.95 * a).toFixed(3) + ')');
        g.addColorStop(0.4, 'rgba(255,226,150,' + (0.5 * a).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(255,210,120,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, r0 * 2.4, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,252,235,' + (0.85 * a).toFixed(3) + ')'; ctx.lineWidth = Math.max(1.2, r0 * 0.18);
        ctx.beginPath(); ctx.moveTo(sx - r0, sy); ctx.lineTo(sx + r0, sy); ctx.moveTo(sx, sy - r0); ctx.lineTo(sx, sy + r0); ctx.stroke();
      });
      ctx.restore();
    }
  }

  function drawPovFrame(u, dt, arriveGlow){
    const t = time;
    const camYawInput = S.steer;
    const cs = camStateAt(u, camYawInput);
    const camZ = RUN.zEnd * u;
    const cam = { x: cs.x, z: camZ, yaw: cs.yaw };
    const lean = LP.clamp(cs.yaw / 0.34, -1, 1);
    const arrK = smooth((u - 0.86) / 0.11);

    // ---- v1.2~1.4 배경: 실제 수채화 설산 숲 (오브젝트보다 먼저 배경 변환을 확정) ----
    updateBgT(cam, u);
    const hz = POV.horizon;
    if(bgImg){
      drawWatercolorBg();
    } else {
      const sky = ctx.createLinearGradient(0, 0, 0, hz + 90);
      sky.addColorStop(0, '#4f9de0'); sky.addColorStop(0.55, '#9ccdf1'); sky.addColorStop(1, '#cfe6fa');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      drawRidge(31415, hz + 4, 210, ['#a9c8e8', '#d3e5f8'], '#f6fcff', -cam.yaw * 130);
      drawRidge(27182, hz + 10, 130, ['#6f97c4', '#9abbe0'], '#e9f4ff', -cam.yaw * 235);
      const gg = ctx.createLinearGradient(0, hz, 0, H);
      gg.addColorStop(0, '#e9f4ff'); gg.addColorStop(0.22, '#dcecfe'); gg.addColorStop(0.6, '#c8dffa'); gg.addColorStop(1, '#aec9ee');
      ctx.fillStyle = gg; ctx.fillRect(0, hz, W, H - hz);
    }

    drawGroundFx({ x: cam.x, z: cam.z, yaw: cam.yaw }, t, dt);

    // ---- 원근감 있는 수채화 소나무 · 표지판 · 깃대 (먼 것부터) ----
    const objs = [];
    for(const tr of world.trees){
      const p = project(tr.x, tr.z, 0, cam);
      if(p && p.x > -340 && p.x < W + 340 && p.f > 0.7 && p.f < 140) objs.push({ f: p.f, kind: 'tree', p: p, o: tr });
    }
    for(const mk of world.markers){
      const p = project(mk.x, mk.z, 0, cam);
      if(p && p.x > -160 && p.x < W + 160 && p.f > 0.7 && p.f < 140) objs.push({ f: p.f, kind: 'marker', p: p, o: mk });
    }
    for(const g of world.gates){
      for(const side of [-1, 1]){
        const p = project(g.cx + side * g.half, g.z, 0, cam);
        if(p && p.x > -140 && p.x < W + 140 && p.f > 0.7 && p.f < 140) objs.push({ f: p.f, kind: 'gate', p: p, isLeft: side < 0 });
      }
    }
    objs.sort((a, b) => b.f - a.f);
    for(const ob of objs){
      if(ob.kind === 'tree') drawPine(ob.p.x, ob.p.y, ob.p.s, ob.o.h, ob.o.v, ob.o.flip, ob.f);
      else if(ob.kind === 'marker') drawMarker(ob.p.x, ob.p.y, ob.p.s);
      else drawGatePole(ob.p.x, ob.p.y, ob.p.s, ob.isLeft);
    }

    // ---- 스프레이 + 스키 팁 (도착하며 서서히 사라짐) ----
    const tipK = 1 - smooth((u - 0.86) / 0.055);
    if(S.mode === 'run' && tipK > 0.05) emitSpray(lean, S.steer, dt * tipK);
    drawSpray(dt);
    if(tipK > 0.02 && S.mode === 'run'){
      ctx.save(); ctx.globalAlpha = tipK;
      drawSkiTips(t, lean, S.steer);
      ctx.restore();
    }

    // ---- 도착: 우리가 첫 현관에서 만났던 그 몽블랑 산장으로! ----
    if(arrK > 0.001 && extImg) drawArrival(u, dt, arriveGlow);

    // 눈송이 (활강 중에도 소복소복)
    drawRunSnow(dt, 0.55 + 0.45 * arrK);

    // 가장자리 비네트 (속도감)
    const vg = ctx.createLinearGradient(0, 0, W, 0);
    vg.addColorStop(0, 'rgba(20,40,80,.26)'); vg.addColorStop(0.14, 'rgba(20,40,80,0)');
    vg.addColorStop(0.86, 'rgba(20,40,80,0)'); vg.addColorStop(1, 'rgba(20,40,80,.26)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  }

  /* =========================================================
     상태 · 버튼 · 소리
     ========================================================= */
  function setStatus(txt){
    if(statusEl) statusEl.textContent = txt;
  }
  function syncBtns(){
    if(!rideBtn || !glideBtn) return;
    if(S.mode === 'run'){
      rideBtn.disabled = true; rideBtn.classList.remove('on'); rideBtn.textContent = '🚡 리프트 타기';
      rideBtn.setAttribute('aria-pressed', 'false');
      glideBtn.disabled = true; glideBtn.classList.remove('ready'); glideBtn.textContent = '🎿 활강 중…';
      return;
    }
    if(S.mode === 'arrived'){
      rideBtn.disabled = false; rideBtn.classList.remove('on'); rideBtn.textContent = '🚡 리프트 타기';
      rideBtn.setAttribute('aria-pressed', 'false');
      glideBtn.disabled = false; glideBtn.classList.add('ready'); glideBtn.textContent = '⛷️ 활강 다시 하기';
      return;
    }
    rideBtn.disabled = false;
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
    const canStart = !S.moving && S.t >= 0.55;
    glideBtn.disabled = !canStart;
    glideBtn.textContent = '🎿 활강 시작!';
    glideBtn.classList.toggle('ready', canStart);
  }

  function rideClick(){
    if(S.mode === 'run' || S.moving) return;
    clearTimeout(autoStartTimer);
    if(S.mode === 'arrived'){
      // v1.3 — 산장에 도착한 뒤 「🚡 리프트 타기」를 누르면 산 아래 출발역에서 다시 리프트를 타고 정상으로!
      S.mode = 'lift'; S.t = 0; S.target = 1; S.moving = true; S.finishedAt = 0;
      S.steer = 0; S.steerTarget = 0;
      setStatus('🚡 리프트 타는 중… 몽블랑 정상으로 올라가요!');
      try{ LP.sfx.cable(); }catch(e){}
      LP.host.say('ski', '리프트 출발~ 몽블랑 정상까지 슈웅! 🚡', { ms: 2000 });
      syncBtns();
      return;
    }
    if(S.t >= 0.999){
      S.target = 0; S.moving = true;
      setStatus('🚡 산 아래 출발역으로 내려가는 중…');
      try{ LP.sfx.cable(); }catch(e){}
    } else {
      S.target = 1; S.moving = true; S.finishedAt = 0;
      setStatus('🚡 몽블랑 정상으로 올라가는 중…');
      try{ LP.sfx.cable(); }catch(e){}
      LP.host.say('ski', '리프트 출발~ 몽블랑 정상까지 슈웅! 🚡', { ms: 2000 });
    }
    syncBtns();
  }
  function onArrive(){
    S.moving = false;
    if(S.target === 1){
      setStatus('🏔️ 몽블랑 정상 도착! 이제 쏘옥 활강~');
      LP.host.cheer('ski', '우와, 몽블랑 정상이다! 🏔️');
      syncBtns();
      clearTimeout(autoStartTimer);
      autoStartTimer = setTimeout(() => {
        if(S.mode === 'lift' && !S.moving && S.t >= 0.999) startRun();
      }, 1100);
    } else {
      setStatus('🚡 리프트: 산 아래 출발역');
      syncBtns();
    }
  }

  function startRun(){
    if(S.mode === 'run') return;
    if(S.mode === 'lift' && (S.moving || S.t < 0.55)){
      LP.toast('먼저 🚡 리프트를 타고 몽블랑 정상까지 올라가요!', 1800);
      return;
    }
    clearTimeout(autoStartTimer);
    S.mode = 'run'; S.moving = false; S.t = 1; S.finishedAt = 0; S.run2 = false;
    S.run = { start: nowMs(), dur: RUN.dur, u: 0, lastSign: 0, lastCarve: 0, phase: 0, nextSfx: nowMs() + 3000 };
    S.steer = 0; S.steerTarget = 0; S.spray = [];
    statusPhase = 'start';
    if(steerHintEl) steerHintEl.hidden = false;
    setStatus('🎿 몽블랑 활강 시작! 좌우로 끌어 방향을 바꿔요');
    try{ LP.sfx.skiRun(); LP.sfx.whoosh(); }catch(e){}
    LP.host.say('ski', '쏘옥~ 바람을 가르며 내려가요! ⛷️', { ms: 2000 });
    syncBtns();
  }

  function finishRun(){
    S.run = null; S.mode = 'arrived'; S.arrivedAt = nowMs(); S.t = 1; S.moving = false;
    S.steer = 0; S.steerTarget = 0;
    if(steerHintEl) steerHintEl.hidden = true;
    setStatus('🏔️ 몽블랑 산장 도착! 따뜻한 산장이 반겨 줘요 ✨');
    try{ LP.sfx.ding(); LP.sfx.whoosh(); }catch(e){}
    LP.host.cheer('ski', LP.pick(['와! 몽블랑 산장에 도착했어! 🏔️', '정말 멋진 활강이었어! 👏', '산장 불빛이 우리를 반겨! ✨']));
    syncBtns();
  }

  function glideClick(){
    if(S.mode === 'run') return;
    if(S.mode === 'arrived'){ startRun(); return; }
    startRun();
  }

  /* ---------- 좌우 드래그 조종 ---------- */
  function steerFromClientX(clientX){
    if(!skiScene) return;
    const r = skiScene.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    S.steerTarget = LP.clamp((clientX - cx) / (r.width * 0.30), -1, 1);
  }
  function onSteerDown(e){
    if(S.mode !== 'run') return;
    if(e.target.closest && e.target.closest('button')) return;
    steerPid = e.pointerId;
    steerFromClientX(e.clientX);
    try{ skiScene.setPointerCapture(e.pointerId); }catch(err){}
    if(e.cancelable) e.preventDefault();
  }
  function onSteerMove(e){
    if(S.mode !== 'run' || e.pointerId !== steerPid) return;
    steerFromClientX(e.clientX);
    if(e.cancelable) e.preventDefault();
  }
  function onSteerUp(e){
    if(e.pointerId !== steerPid) return;
    steerPid = null; S.steerTarget = 0;
  }

  /* ---------- 프레임 루프 ---------- */
  function loop(ts){
    if(!S.active) return;
    const n = ts || performance.now();
    const dt = Math.min(0.08, (n - (lastNow || n)) / 1000);
    lastNow = n;
    time += dt;

    fitCanvas();
    beginFrame();
    if(S.mode === 'lift'){
      drawTwinkles();
      drawCable();
      if(S.moving){
        const sp = 0.26 * dt;
        if(S.t < S.target){ S.t = Math.min(S.target, S.t + sp); }
        else { S.t = Math.max(S.target, S.t - sp); }
        if(Math.abs(S.t - S.target) < 0.0005){ S.t = S.target; onArrive(); }
      }
      drawCabin();
      drawSnow(dt);
    } else if(S.mode === 'run' && S.run){
      const now = performance.now();
      const u = LP.clamp((now - S.run.start) / S.run.dur, 0, 1);
      S.run.u = u;
      // 조종 부드럽게 따라가기
      S.steer += (S.steerTarget - S.steer) * Math.min(1, dt * 8);
      const cs = camStateAt(u, S.steer);
      const sign = cs.yaw >= 0 ? 1 : -1;
      if(S.run.lastSign && sign !== S.run.lastSign && now - S.run.lastCarve > 380){
        S.run.lastCarve = now;
        try{ LP.sfx.skiCarve(); }catch(e){}
      }
      if(Math.abs(cs.yaw) > 0.06) S.run.lastSign = sign;
      // 구간별 상태 문구
      const ph = u < 0.32 ? 'start' : (u < 0.72 ? 'carve' : (u < 0.93 ? 'chalet' : 'arrive'));
      if(ph !== statusPhase){
        statusPhase = ph;
        setStatus(ph === 'carve' ? '🎿 좌르르~ 멋지게 카빙!'
          : ph === 'chalet' ? '🏔️ 몽블랑 산장이 점점 가까워져요!'
          : ph === 'arrive' ? '✨ 산장 도착! 사알짝 멈춰요~' : '🎿 몽블랑 활강 시작! 좌우로 끌어 방향을 바꿔요');
      }
      // 11.5초 동안 바람소리를 길게 이어 줘요
      if(now >= S.run.nextSfx && u < 0.95){
        S.run.nextSfx = now + 3300;
        try{ LP.sfx.skiRun(); }catch(e){}
      }
      drawPovFrame(u, dt, 0);
      if(u >= 1) finishRun();
    } else {
      // 도착: 산장 앞에서 따뜻하게 쉬는 풍경 (연기·전구·눈은 계속 살아 움직여요)
      const k = LP.clamp((performance.now() - S.arrivedAt) / 900, 0, 1);
      const arriveGlow = smooth(k);
      const u = 1 + Math.min(0.012, ((performance.now() - S.arrivedAt) % 4200) / 4200 * 0.012);
      drawPovFrame(Math.min(1, u), dt, arriveGlow);
    }
    rafId = requestAnimationFrame(loop);
  }

  function init(){
    canvas = LP.$('ski-canvas');
    if(!canvas) return;
    ctx = canvas.getContext('2d');
    statusEl = LP.$('ski-status');
    steerHintEl = LP.$('ski-steer');
    rideBtn = LP.$('ski-ride');
    glideBtn = LP.$('ski-glide');
    skiScene = LP.$('ski-scene');
    initSnow();
    buildWorld();
    LP.loadImg(LP.ASSETS['ski-bg']).then(im => { bgImg = im; }).catch(() => {});
    LP.loadImg(LP.ASSETS.exterior).then(im => { extImg = im; }).catch(() => {});
    for(let i = 1; i <= 5; i++){
      (function(idx){
        LP.loadImg('assets/ski-pine-' + idx + '.webp').then(im => { pineSprites[idx - 1] = im; }).catch(() => {});
      })(i);
    }
    LP.tap(rideBtn, rideClick);
    LP.tap(glideBtn, glideClick);
    if(skiScene){
      skiScene.addEventListener('pointerdown', onSteerDown);
      skiScene.addEventListener('pointermove', onSteerMove);
      skiScene.addEventListener('pointerup', onSteerUp);
      skiScene.addEventListener('pointercancel', onSteerUp);
    }
    setStatus('🚡 리프트: 산 아래 출발역');
    fitCanvas();
    window.addEventListener('resize', () => { fitCanvas(); });
    window.addEventListener('orientationchange', () => { setTimeout(fitCanvas, 120); });
    syncBtns();
  }

  LP.rooms.ski = {
    enter(){
      S.active = true;
      fitCanvas();
      if(S.mode === 'run'){ // 달리던 중에 나갔다 들어오면 정상에서 다시 출발할 수 있게 정리
        S.mode = 'lift'; S.run = null; S.moving = false; S.t = 1; S.steer = 0; S.steerTarget = 0;
      }
      if(S.mode === 'lift'){
        setStatus(S.moving ? (S.target === 1 ? '🚡 몽블랑 정상으로 올라가는 중…' : '🚡 산 아래로 내려가는 중…')
          : (S.t >= 0.999 ? '🏔️ 몽블랑 정상 도착! 이제 쏘옥 활강~' : '🚡 리프트: 산 아래 출발역'));
      } else if(S.mode === 'arrived'){
        setStatus('🏔️ 몽블랑 산장 도착! 따뜻한 산장이 반겨 줘요 ✨');
      }
      if(steerHintEl) steerHintEl.hidden = S.mode !== 'run';
      lastNow = performance.now();
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(loop);
      syncBtns();
    },
    leave(){
      S.active = false;
      cancelAnimationFrame(rafId);
      steerPid = null; S.steerTarget = 0;
    },
    state: S,
    debug: {
      rideClick: rideClick, glideClick: glideClick, startRun: startRun, finishRun: finishRun,
      setT: v => { S.mode = 'lift'; S.t = v; S.moving = false; syncBtns(); },
      setSteer: v => { S.steerTarget = v; },
      currentU: () => (S.run ? S.run.u : (S.mode === 'arrived' ? 1 : 0))
    }
  };

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

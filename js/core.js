/* =========================================================
   🏔️ 루시의 몽블랑 산장 — core.js
   상태 · 저장 · 소리(부드러운 효과음 + 장작 불 + 눈보라 바람) · 내비 · 테마 · 호스트 루시 · 저작권
   ========================================================= */
(function(){
  'use strict';
  const LP = window.LP = window.LP || {};
  LP.rooms = LP.rooms || {};
  LP.YEAR = new Date().getFullYear();

  /* ---------- 저장소 ---------- */
  LP.store = {
    get(key, def){
      try{
        const raw = localStorage.getItem('lucyMontblanc.' + key + '.v1');
        return raw == null ? def : JSON.parse(raw);
      }catch(e){ return def; }
    },
    set(key, val){
      try{ localStorage.setItem('lucyMontblanc.' + key + '.v1', JSON.stringify(val)); return true; }
      catch(e){ return false; }
    }
  };

  LP.$ = function(id){ return document.getElementById(id); };
  LP.rand = function(min, max){ return min + Math.random() * (max - min); };
  LP.pick = function(arr){ return arr[Math.floor(Math.random() * arr.length)]; };
  LP.clamp = function(v, a, b){ return Math.max(a, Math.min(b, v)); };
  // 무대 카드가 방 안에서 잘리지 않고 딱 맞게 들어가도록 남은 높이에 맞춰 최대 너비를 계산
  LP.fitStage = function(col, card, capMobile, capDesktop, aspect){
    if(!col || !card) return;
    aspect = aspect || (900 / 700);
    const cs = getComputedStyle(col);
    const gap = parseFloat(cs.rowGap || cs.gap) || 0;
    let used = 0;
    Array.prototype.forEach.call(col.children, ch => {
      if(ch === card || ch.hidden) return;
      const d = getComputedStyle(ch);
      if(d.display === 'none' || d.position === 'absolute') return;
      used += ch.offsetHeight + gap;
    });
    const avail = col.clientHeight - used;
    if(avail < 40) return;
    const cap = window.innerWidth >= 900 ? (capDesktop || 640) : (capMobile || 480);
    const w = Math.max(150, Math.min(cap, avail * aspect));
    card.style.maxWidth = w.toFixed(1) + 'px';
  };
  LP.fileStamp = function(d){
    d = d || new Date();
    const p = n => String(n).padStart(2, '0');
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '_' + p(d.getHours()) + p(d.getMinutes());
  };
  LP.seededStars = function(seed){
    let s = seed;
    return function(){ s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  };

  /* ---------- 토스트 ---------- */
  let toastTimer = null;
  LP.toast = function(msg, ms){
    const el = LP.$('toast');
    if(!el) return;
    el.textContent = msg;
    // v1.3 — 주방(퐁듀·핫코코아)에서는 빨간 CTA 버튼을 가리지 않게 조절 패널 바로 위에 띄워요
    let bottom = '';
    const act = document.querySelector('.screen.active');
    if(act && act.id === 'screen-kitchen'){
      const panel = act.querySelector('.ctrl-panel:not([hidden])');
      if(panel){
        const pr = panel.getBoundingClientRect();
        bottom = Math.max(14, Math.round(window.innerHeight - pr.top + 8)) + 'px';
      }
    }
    el.style.bottom = bottom;
    el.hidden = false;
    clearTimeout(toastTimer);
    requestAnimationFrame(() => el.classList.add('show'));
    toastTimer = setTimeout(() => {
      el.classList.remove('show');
      setTimeout(() => { el.hidden = true; }, 240);
    }, ms || 2000);
  };

  /* ---------- 즉시 반응 탭 (스크롤 오터치 방지) ---------- */
  LP.tap = function(el, fn){
    if(!el) return;
    let last = 0;
    el.addEventListener('pointerdown', function(e){
      if(e.pointerType === 'mouse' && e.button !== 0) return;
      if(e.cancelable) e.preventDefault();
      const now = performance.now();
      if(now - last < 60) return;
      last = now;
      el.classList.add('pressed');
      setTimeout(() => el.classList.remove('pressed'), 140);
      try{ fn(e); }catch(err){ console.error(err); }
    });
    el.addEventListener('keydown', function(e){
      if(e.key === 'Enter' || e.key === ' '){
        e.preventDefault();
        try{ fn(e); }catch(err){ console.error(err); }
      }
    });
  };

  /* ---------- 이미지 미리 불러오기 ---------- */
  const imgCache = {};
  LP.loadImg = function(src){
    if(imgCache[src]) return imgCache[src];
    imgCache[src] = new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error('image load failed: ' + src));
      im.src = src;
    });
    return imgCache[src];
  };
  LP.ASSETS = {
    exterior: 'assets/chalet-exterior.webp',
    lounge: 'assets/chalet-lounge.webp',
    kitchen: 'assets/room-kitchen.webp',
    table: 'assets/table-wood.webp',
    ski: 'assets/room-ski.webp',
    train: 'assets/room-train.webp',
    'train-view': 'assets/train-view.webp',
    market: 'assets/room-market.webp',
    'snap-montblanc': 'assets/snap-montblanc.webp',
    'snap-terrace': 'assets/snap-terrace.webp',
    'snap-train': 'assets/snap-train.webp',
    'avatar-lucy': 'assets/avatar-lucy-winter.webp',
    'lucy-face': 'assets/avatar-lucy-winter-face.webp',
    // 🎁 크리스마스 마켓 수채화 선물 10종
    'shop-ginger': 'assets/shop-ginger.webp',
    'shop-ornament': 'assets/shop-ornament.webp',
    'shop-bell': 'assets/shop-bell.webp',
    'shop-candy': 'assets/shop-candy.webp',
    'shop-globe': 'assets/shop-globe.webp',
    'shop-wreath': 'assets/shop-wreath.webp',
    'shop-stocking': 'assets/shop-stocking.webp',
    'shop-cookie': 'assets/shop-cookie.webp',
    'shop-chocotree': 'assets/shop-chocotree.webp',
    'shop-mitten': 'assets/shop-mitten.webp',
    // 🔴 트리 수채화 오너먼트 8종
    'orn-red-ball': 'assets/orn-red-ball.webp',
    'orn-gold-ball': 'assets/orn-gold-ball.webp',
    'orn-snow-ball': 'assets/orn-snow-ball.webp',
    'orn-bow': 'assets/orn-bow.webp',
    'orn-star': 'assets/orn-star.webp',
    'orn-bell': 'assets/orn-bell.webp',
    'orn-candy-drop': 'assets/orn-candy-drop.webp',
    'orn-pinecone': 'assets/orn-pinecone.webp',
    // ⛷️ v1.2 수채화 설산 숲 배경 · 소나무 5종 · 🚂 긴 파노라마 · 🫕 감성 원목 트레이
    'ski-bg': 'assets/ski-bg.webp',
    'ski-pine-1': 'assets/ski-pine-1.webp',
    'ski-pine-2': 'assets/ski-pine-2.webp',
    'ski-pine-3': 'assets/ski-pine-3.webp',
    'ski-pine-4': 'assets/ski-pine-4.webp',
    'ski-pine-5': 'assets/ski-pine-5.webp',
    'train-panorama': 'assets/train-panorama.webp',
    'fondue-board': 'assets/fondue-board.webp',
    // 🎁 v1.3 수채화 포장지 · 손그림 수채화 리본 활 · 리본 띠 (레드·그린·골드)
    'market-wrap-paper': 'assets/market-wrap-paper.webp',
    'market-bow-red': 'assets/market-bow-red.webp',
    'market-bow-green': 'assets/market-bow-green.webp',
    'market-bow-gold': 'assets/market-bow-gold.webp',
    'market-band-red': 'assets/market-band-red.webp',
    'market-band-green': 'assets/market-band-green.webp',
    'market-band-gold': 'assets/market-band-gold.webp'
  };
  LP.preload = function(){
    Object.values(LP.ASSETS).forEach(src => { LP.loadImg(src).catch(() => {}); });
  };

  /* ---------- 캔버스 저장 ---------- */
  LP.downloadCanvas = function(canvas, filename){
    try{
      canvas.toBlob(function(blob){
        if(!blob){ LP.toast('저장에 실패했어요 😢'); return; }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = filename;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);
        LP.toast('💾 ' + filename + ' 으로 저장했어요!');
      }, 'image/png');
    }catch(e){
      console.error(e);
      LP.toast('저장에 실패했어요 😢');
    }
  };

  /* ---------- 저작권 서명 워터마크 ---------- */
  LP.WATERMARK = '@lucy_ssam_2000';
  LP.COPYRIGHT_LINE = '© ' + LP.YEAR + ' 루시쌤 (@lucy_ssam_2000)';
  LP.DM_NOTICE = '유료 강의·기관 사용은 인스타 DM 문의';
  // 저장 이미지에 아주 은은한 대각선 워터마크 (라벤더-웜 톤)
  LP.drawWatermark = function(c, w, h, opts){
    opts = opts || {};
    c.save();
    const size = opts.size || Math.max(16, Math.round(Math.min(w, h) * 0.030));
    c.font = '800 ' + size + 'px Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    try{ c.letterSpacing = '0.08em'; }catch(e){}
    c.translate(w / 2, h / 2); c.rotate(-24 * Math.PI / 180);
    c.fillStyle = opts.color || 'rgba(164,132,222,.20)';
    const label = LP.WATERMARK;
    const stepY = size * 4.6;
    for(let r = -2; r <= 2; r++){
      c.fillText(label, 0, r * stepY);
      c.fillText(label, -w * 0.55, r * stepY + stepY / 2);
      c.fillText(label, w * 0.55, r * stepY - stepY / 2);
    }
    c.restore();
  };
  // 저장 이미지 맨 아래 © 문구
  LP.drawCopyrightFooter = function(c, w, h, opts){
    opts = opts || {};
    c.save();
    const size = opts.size || Math.max(13, Math.round(Math.min(w, h) * 0.0145));
    c.font = '700 ' + size + 'px Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.fillStyle = opts.color || 'rgba(110,78,52,.86)';
    c.fillText(LP.COPYRIGHT_LINE + ' · ' + LP.DM_NOTICE, w / 2, h - (opts.pad == null ? Math.round(size * 0.55) : opts.pad));
    c.restore();
  };

  /* ---------- 반짝이(무음 · 시각 효과만) ---------- */
  LP.sparks = function(container, x, y, count, emojis){
    if(!container) return;
    count = count || 10;
    emojis = emojis || ['✨','❄️','⭐','💛','🎄'];
    for(let i = 0; i < count; i++){
      const s = document.createElement('span');
      s.className = 'spark';
      s.textContent = LP.pick(emojis);
      const ang = Math.random() * Math.PI * 2;
      const dist = LP.rand(40, 110);
      s.style.left = x + 'px';
      s.style.top = y + 'px';
      s.style.setProperty('--dx', (Math.cos(ang) * dist).toFixed(1) + 'px');
      s.style.setProperty('--dy', (Math.sin(ang) * dist - 24).toFixed(1) + 'px');
      s.style.setProperty('--rot', Math.round(LP.rand(-90, 90)) + 'deg');
      s.style.animationDelay = (Math.random() * 0.12).toFixed(2) + 's';
      container.appendChild(s);
      setTimeout(() => s.remove(), 1300);
    }
  };
  LP.sparksAtPointer = function(container, emojis, count){
    if(!container) return;
    const r = container.getBoundingClientRect();
    LP.sparks(container, r.width * 0.5, r.height * 0.5, count || 8, emojis);
  };

  /* =========================================================
     사운드 — 귀에 거슬리는 챙챙/금속음은 절대 금지!
     부드러운 나무·물방울 톡톡 + 장작 불 + 눈보라 바람
     ========================================================= */
  const Sound = LP.sound = {
    // 🔇 v1.6 — 모든 앱은 소리 OFF에서 시작 (사용자가 직접 켤 때만)
    sfxOn: false, fireOn: false, windOn: false,
    ctx: null, master: null, _noise: null,
    masterBase: 0.9,
    fireNode: null, windNode: null, _crackleTimer: null,
    stoppers: [],
    init(){
      if(this.ctx) return this.ctx;
      const AC = window.AudioContext || window.webkitAudioContext;
      if(!AC) return null;
      try{ this.ctx = new AC(); }catch(e){ return null; }
      this.master = this.ctx.createGain();
      this.master.gain.value = this.masterBase;
      this.master.connect(this.ctx.destination);
      return this.ctx;
    },
    ensure(){
      const c = this.init();
      // 🔇 v1.6 — 소리·불·바람이 모두 OFF면 깨우지 않는다
      if(c && c.state === 'suspended' && (this.sfxOn || this.fireOn || this.windOn)) c.resume().catch(() => {});
      return c;
    },
    noiseBuffer(){
      const c = this.ctx;
      if(this._noise) return this._noise;
      const len = Math.floor(c.sampleRate * 2);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for(let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this._noise = buf;
      return buf;
    }
  };
  // 🔇 v1.6 — 이전에 저장된 '켬' 상태는 무시한다. 페이지를 열면 늘 소리 OFF로 시작.
  Sound.sfxOn = false;
  Sound.fireOn = false;
  Sound.windOn = false;

  /* ---------- 🔇 v1.6 — 모든 소리 즉시 정지 도우미 ---------- */
  Sound.addStopper = function(fn){
    if(typeof fn === 'function' && this.stoppers.indexOf(fn) < 0) this.stoppers.push(fn);
  };
  Sound.stopAllLoops = function(){
    this.stoppers.slice().forEach(fn => { try{ fn(); }catch(e){ console.error(e); } });
  };
  Sound.muteMaster = function(v){
    if(!this.ctx || !this.master) return;
    try{
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setValueAtTime(v, t);
      this.master.gain.value = v;
    }catch(e){}
  };
  Sound.suspendIfAllOff = function(){
    if(this.sfxOn || this.fireOn || this.windOn) return;
    this.muteMaster(0);
    try{ if(this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); }catch(e){}
  };
  // 🔇 앱을 나가거나 숨기거나 닫을 때: 장작 불·눈보라·효과음 전부 즉시 정지
  Sound.silenceAll = function(){
    Sound.sfxOn = false; Sound.fireOn = false; Sound.windOn = false;
    document.querySelectorAll('audio').forEach(a => {
      try{ a.pause(); }catch(e){}
      try{ a.currentTime = 0; }catch(e){}
    });
    try{ this.stopAllLoops(); }catch(e){}
    this.muteMaster(0);
    try{ if(this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); }catch(e){}
    document.documentElement.classList.add('no-fire');
    document.documentElement.classList.add('wind-off');
    try{ this.syncButtons(); }catch(e){}
  };
  document.addEventListener('visibilitychange', function(){ if(document.hidden) Sound.silenceAll(); });
  window.addEventListener('pagehide', function(){ Sound.silenceAll(); });
  window.addEventListener('beforeunload', function(){ Sound.silenceAll(); });

  function ctxIfOn(){
    if(!Sound.sfxOn) return null;
    const c = Sound.ensure();
    return (c && c.state !== 'closed') ? c : null;
  }
  function tone(o){
    const c = ctxIfOn(); if(!c) return;
    try{
      const t0 = c.currentTime + (o.delay || 0);
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(Math.max(20, o.f), t0);
      if(o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t0 + o.dur);
      const vol = Math.max(0.0003, o.vol == null ? 0.2 : o.vol);
      const atk = o.attack == null ? 0.006 : o.attack;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0 + atk);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
      if(o.lp){
        const flt = c.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(o.lp, t0);
        if(o.lp2) flt.frequency.exponentialRampToValueAtTime(Math.max(60, o.lp2), t0 + o.dur);
        flt.Q.value = o.q == null ? 0.7 : o.q;
        osc.connect(flt); flt.connect(g);
      } else {
        osc.connect(g);
      }
      g.connect(Sound.master);
      osc.start(t0); osc.stop(t0 + o.dur + 0.06);
    }catch(e){}
  }
  function noise(o){
    const c = ctxIfOn(); if(!c) return;
    try{
      const t0 = c.currentTime + (o.delay || 0);
      const src = c.createBufferSource();
      src.buffer = Sound.noiseBuffer();
      src.loop = true;
      const flt = c.createBiquadFilter();
      flt.type = o.type || 'bandpass';
      flt.Q.value = o.q == null ? 1 : o.q;
      flt.frequency.setValueAtTime(Math.max(30, o.f || 1000), t0);
      if(o.f2) flt.frequency.exponentialRampToValueAtTime(Math.max(30, o.f2), t0 + o.dur);
      const g = c.createGain();
      const vol = Math.max(0.0003, o.vol == null ? 0.12 : o.vol);
      const atk = o.attack == null ? 0.004 : o.attack;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0 + atk);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
      src.connect(flt); flt.connect(g); g.connect(Sound.master);
      src.start(t0, Math.random() * 1.2); src.stop(t0 + o.dur + 0.06);
    }catch(e){}
  }

  /* ---------- 장작 불 앰비언트 ---------- */
  Sound.startFire = function(){
    if(document.hidden || !this.fireOn) return;   // 🔇 v1.6 — 숨김·OFF 동안에는 시작 금지
    const c = this.ensure(); if(!c || this.fireNode) return;
    try{
      const src = c.createBufferSource(); src.buffer = this.noiseBuffer(); src.loop = true;
      const flt = c.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 440; flt.Q.value = 0.6;
      const g = c.createGain(); g.gain.value = 0.0001;
      g.gain.exponentialRampToValueAtTime(0.075, c.currentTime + 1.4);
      src.connect(flt); flt.connect(g); g.connect(this.master); src.start();
      const lfo = c.createOscillator(); lfo.frequency.value = 0.23;
      const lg = c.createGain(); lg.gain.value = 0.018; lfo.connect(lg); lg.connect(g.gain); lfo.start();
      this.fireNode = { src: src, flt: flt, g: g, lfo: lfo, lg: lg };
    }catch(e){}
    if(!this._crackleTimer){
      this._crackleTimer = setInterval(() => {
        if(Sound.fireOn && Sound.ctx && Sound.ctx.state === 'running') Sound.crackle();
      }, 130);
    }
  };
  Sound.stopFire = function(){
    const n = this.fireNode; if(!n) return; this.fireNode = null;
    // 🔇 v1.6 — 즉시 정지: 게인 0 + 소스·LFO stop + 연결 해제
    const c = this.ctx;
    try{ n.g.gain.cancelScheduledValues(c.currentTime); n.g.gain.setValueAtTime(0, c.currentTime); }catch(e){}
    try{ n.src.stop(); }catch(e){}
    try{ n.lfo.stop(); }catch(e){}
    try{ n.src.disconnect(); }catch(e){}
    try{ n.lfo.disconnect(); }catch(e){}
    try{ n.g.disconnect(); }catch(e){}
  };
  Sound.crackle = function(){
    const c = this.ctx; if(!c || c.state !== 'running') return;
    try{
      const n = 1 + Math.floor(Math.random() * 2);
      for(let k = 0; k < n; k++){
        const t0 = c.currentTime + Math.random() * 0.1;
        const src = c.createBufferSource(); src.buffer = this.noiseBuffer();
        const dur = 0.018 + Math.random() * 0.05;
        const bp = c.createBiquadFilter(); bp.type = 'bandpass';
        bp.frequency.value = 1100 + Math.random() * 3200; bp.Q.value = 1.3 + Math.random() * 1.5;
        const g = c.createGain(); const vol = 0.012 + Math.random() * 0.055;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(vol, t0 + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        src.connect(bp); bp.connect(g); g.connect(this.master);
        src.start(t0, Math.random() * 1.4, dur + 0.02);
      }
    }catch(e){}
  };
  /* ---------- 눈보라 바람 앰비언트 ---------- */
  Sound.startWind = function(){
    if(document.hidden || !this.windOn) return;   // 🔇 v1.6 — 숨김·OFF 동안에는 시작 금지
    const c = this.ensure(); if(!c || this.windNode) return;
    try{
      const src = c.createBufferSource(); src.buffer = this.noiseBuffer(); src.loop = true;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 380; bp.Q.value = 2.2;
      const g = c.createGain(); g.gain.value = 0.0001;
      g.gain.exponentialRampToValueAtTime(0.055, c.currentTime + 1.8);
      src.connect(bp); bp.connect(g); g.connect(this.master); src.start();
      const lfo = c.createOscillator(); lfo.frequency.value = 0.09;
      const lg1 = c.createGain(); lg1.gain.value = 170; lfo.connect(lg1); lg1.connect(bp.frequency);
      const lg2 = c.createGain(); lg2.gain.value = 0.022; lfo.connect(lg2); lg2.connect(g.gain);
      const lfo2 = c.createOscillator(); lfo2.frequency.value = 0.31;
      const lg3 = c.createGain(); lg3.gain.value = 0.012; lfo2.connect(lg3); lg3.connect(g.gain);
      lfo.start(); lfo2.start();
      const src2 = c.createBufferSource(); src2.buffer = this.noiseBuffer(); src2.loop = true;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 120;
      const g2 = c.createGain(); g2.gain.value = 0.0001;
      g2.gain.exponentialRampToValueAtTime(0.06, c.currentTime + 1.8);
      src2.connect(lp); lp.connect(g2); g2.connect(this.master); src2.start();
      this.windNode = { src: src, bp: bp, g: g, lfo: lfo, lg1: lg1, lg2: lg2, lfo2: lfo2, lg3: lg3, src2: src2, lp: lp, g2: g2 };
    }catch(e){}
  };
  Sound.stopWind = function(){
    const n = this.windNode; if(!n) return; this.windNode = null;
    // 🔇 v1.6 — 즉시 정지: 두 겹 바람 게인 0 + 소스·LFO stop + 연결 해제
    const c = this.ctx;
    [[n.g, n.src], [n.g2, n.src2]].forEach(p => {
      try{ p[0].gain.cancelScheduledValues(c.currentTime); p[0].gain.setValueAtTime(0, c.currentTime); }catch(e){}
      try{ p[1].stop(); }catch(e){}
      try{ p[1].disconnect(); }catch(e){}
      try{ p[0].disconnect(); }catch(e){}
    });
    try{ n.lfo.stop(); }catch(e){}
    try{ n.lfo2.stop(); }catch(e){}
  };
  Sound.addStopper(function(){ Sound.stopFire(); });
  Sound.addStopper(function(){ Sound.stopWind(); });
  Sound.startAmbient = function(){
    if(document.hidden) return;
    if(Sound.fireOn) Sound.startFire();
    if(Sound.windOn) Sound.startWind();
  };
  Sound.toggleFire = function(){
    Sound.fireOn = !Sound.fireOn;
    LP.store.set('fire', Sound.fireOn);
    if(Sound.fireOn){ this.ensure(); this.muteMaster(this.masterBase); Sound.startFire(); }
    else { Sound.stopFire(); this.suspendIfAllOff(); }
    document.documentElement.classList.toggle('no-fire', !Sound.fireOn);
    Sound.syncButtons();
  };
  Sound.toggleWind = function(){
    Sound.windOn = !Sound.windOn;
    LP.store.set('wind', Sound.windOn);
    if(Sound.windOn){ this.ensure(); this.muteMaster(this.masterBase); Sound.startWind(); }
    else { Sound.stopWind(); this.suspendIfAllOff(); }
    document.documentElement.classList.toggle('wind-off', !Sound.windOn);
    Sound.syncButtons();
  };
  Sound.toggleSfx = function(){
    Sound.sfxOn = !Sound.sfxOn;
    LP.store.set('sfx', Sound.sfxOn);
    if(Sound.sfxOn){
      this.ensure();
      this.muteMaster(this.masterBase);
    } else {
      // 🔇 v1.6 — 소리 OFF → 장작 불·눈보라까지 즉시 정지, 마스터 0, 모두 꺼졌으면 컨텍스트 재움
      Sound.fireOn = false; Sound.windOn = false;
      LP.store.set('fire', false); LP.store.set('wind', false);
      Sound.stopFire(); Sound.stopWind();
      document.documentElement.classList.add('no-fire');
      document.documentElement.classList.add('wind-off');
      this.muteMaster(0);
      this.suspendIfAllOff();
    }
    Sound.syncButtons();
    if(Sound.sfxOn) LP.sfx.tick();
  };
  Sound.syncButtons = function(){
    document.querySelectorAll('[data-fire]').forEach(b => {
      b.textContent = Sound.fireOn ? '🔥 불멍' : '🔥 불끔';
      b.classList.toggle('on', Sound.fireOn); b.classList.toggle('off', !Sound.fireOn);
      b.setAttribute('aria-pressed', String(Sound.fireOn));
      b.setAttribute('aria-label', Sound.fireOn ? '장작 타는 소리 끄기' : '장작 타는 소리 켜기');
    });
    document.querySelectorAll('[data-wind]').forEach(b => {
      b.textContent = Sound.windOn ? '🌬️ 눈보라' : '🌬️ 조용';
      b.classList.toggle('on', Sound.windOn); b.classList.toggle('off', !Sound.windOn);
      b.setAttribute('aria-pressed', String(Sound.windOn));
      b.setAttribute('aria-label', Sound.windOn ? '눈보라 바람 소리 끄기' : '눈보라 바람 소리 켜기');
    });
    document.querySelectorAll('[data-sfx]').forEach(b => {
      b.textContent = Sound.sfxOn ? '🔊 소리' : '🔇 소리';
      b.classList.toggle('on', Sound.sfxOn); b.classList.toggle('off', !Sound.sfxOn);
      b.setAttribute('aria-pressed', String(Sound.sfxOn));
      b.setAttribute('aria-label', Sound.sfxOn ? '효과음 끄기' : '효과음 켜기');
    });
  };

  /* ---------- 부드러운 효과음 (나무·물방울 톡톡) ---------- */
  LP.sfx = {
    tone: tone, noise: noise,
    tick(){ tone({ f: 620, f2: 480, type: 'sine', dur: .05, vol: .05 }); },
    popSoft(){
      tone({ f: 540, f2: 250, type: 'sine', dur: .085, vol: .2 });
      noise({ dur: .028, vol: .045, type: 'lowpass', f: 1100 });
    },
    knock(){ // 나무 톡
      tone({ f: 330, f2: 190, type: 'triangle', dur: .06, vol: .16, lp: 900 });
      noise({ dur: .025, vol: .05, type: 'bandpass', f: 820, q: 1.2 });
    },
    swoosh(){ noise({ dur: .22, vol: .06, type: 'bandpass', f: 460, f2: 1500, q: 1.2 }); },
    doorbell(){ // 띵동~ 아주 부드러운 두 음
      [[987.77, 0, .16], [783.99, .3, .14]].forEach(([f, d, v]) => {
        tone({ f: f, type: 'sine', dur: 1.05, vol: v, delay: d, attack: .012 });
        tone({ f: f * 2, type: 'sine', dur: .5, vol: v * .22, delay: d, attack: .01 });
        tone({ f: f * 3.01, type: 'sine', dur: .24, vol: v * .07, delay: d, attack: .01 });
      });
      noise({ dur: .16, vol: .02, type: 'lowpass', f: 1800, delay: .01, attack: .03 });
    },
    bubble(delay, pitch){ // 퐁듀 보글
      pitch = pitch || 1;
      const f = (190 + Math.random() * 90) * pitch;
      tone({ f: f, f2: f * 2.1, type: 'sine', dur: .085, vol: .1, delay: delay || 0 });
      noise({ dur: .02, vol: .02, type: 'lowpass', f: 700, delay: delay || 0 });
    },
    bubbleBurst(){ // 보글보글 여러 방울
      for(let i = 0; i < 4; i++) this.bubble(i * .085, .85 + Math.random() * .5);
    },
    plop(){ // 퐁듀에 퐁~ 담그기
      tone({ f: 390, f2: 140, type: 'sine', dur: .11, vol: .2 });
      noise({ dur: .045, vol: .06, type: 'lowpass', f: 900 });
      this.bubble(.1, 1.2);
    },
    dipOut(){ // 쏙 들어 올리기
      tone({ f: 270, f2: 520, type: 'sine', dur: .09, vol: .13 });
      this.bubble(.02, 1.35);
    },
    nom(){ // 냠냠
      [0, .15, .3].forEach((d, i) => {
        tone({ f: 230 - i * 22, f2: 130, type: 'triangle', dur: .11, vol: .15, delay: d, lp: 700 });
        noise({ dur: .06, vol: .05, type: 'bandpass', f: 760, q: 1.3, delay: d });
      });
    },
    squirt(){ // 휘핑 짜기
      noise({ dur: .1, vol: .06, type: 'bandpass', f: 1200 + Math.random() * 400, f2: 2100, q: 2.2, attack: .02 });
      tone({ f: 500 + Math.random() * 70, f2: 660, type: 'sine', dur: .075, vol: .035 });
    },
    tok(){ // 마시멜로 톡
      tone({ f: 600 + Math.random() * 140, f2: 300, type: 'sine', dur: .07, vol: .14 });
      noise({ dur: .02, vol: .03, type: 'lowpass', f: 1200 });
    },
    sprinkle(){ noise({ dur: .14, vol: .032, type: 'highpass', f: 4200, attack: .03 }); },
    sip(){ // 꿀꺽 하고 한 모금 (부드럽게)
      noise({ dur: .26, vol: .085, type: 'bandpass', f: 680, f2: 1500, q: 4.2, attack: .05 });
      tone({ f: 360, f2: 600, type: 'sine', dur: .18, vol: .045, delay: .04 });
      tone({ f: 240, f2: 96, type: 'triangle', dur: .16, vol: .11, delay: .32, lp: 600 });
      noise({ dur: .1, vol: .05, type: 'lowpass', f: 380, delay: .32 });
    },
    slurp(){ // ☕ 홀짝~ 따뜻한 코코아를 호로록 마시는 ASMR (부드러운 빨아들이기 + 꿀꺽 + 하아~)
      noise({ dur: .34, vol: .085, type: 'bandpass', f: 520, f2: 1550, q: 3.2, attack: .07 });
      noise({ dur: .22, vol: .055, type: 'bandpass', f: 1550, f2: 740, q: 3.8, attack: .03, delay: .25 });
      tone({ f: 300, f2: 220, type: 'sine', dur: .17, vol: .075, delay: .44, attack: .03 });
      tone({ f: 205, f2: 140, type: 'triangle', dur: .19, vol: .06, delay: .62, lp: 600 });
      noise({ dur: .42, vol: .045, type: 'lowpass', f: 950, f2: 480, attack: .1, delay: .82 });
      noise({ dur: .12, vol: .03, type: 'bandpass', f: 1800, q: 2.4, delay: .08 });
    },
    cable(){ // 리프트 출발 붕~
      tone({ f: 92, f2: 126, type: 'triangle', dur: .9, vol: .06, attack: .12, lp: 500 });
      noise({ dur: .8, vol: .03, type: 'bandpass', f: 260, f2: 420, q: 1.6, attack: .15 });
    },
    whoosh(){ // 스키 쏘옥 활강 (바람 소리)
      noise({ dur: .62, vol: .085, type: 'bandpass', f: 480, f2: 1700, q: 1.3, attack: .14 });
      noise({ dur: .5, vol: .045, type: 'highpass', f: 2200, attack: .16, delay: .1 });
      tone({ f: 440, f2: 250, type: 'sine', dur: .45, vol: .03, attack: .1 });
    },
    skiRun(){ // 1인칭 활강 — 길게 이어지는 산바람 소리 (부드럽게)
      noise({ dur: 3.2, vol: .075, type: 'bandpass', f: 340, f2: 1150, q: 1.1, attack: .45 });
      noise({ dur: 2.9, vol: .032, type: 'highpass', f: 2400, attack: .5, delay: .2 });
      tone({ f: 280, f2: 400, type: 'sine', dur: 1.6, vol: .022, attack: .3 });
    },
    skiCarve(){ // 스키 날이 눈을 가르는 사각— 소리
      noise({ dur: .38, vol: .06, type: 'bandpass', f: 1050, f2: 2500, q: 1.5, attack: .05 });
      noise({ dur: .24, vol: .035, type: 'highpass', f: 3100, attack: .04, delay: .02 });
    },
    woodWhoosh(){ // 장작이 휙— 날아가는 바람
      noise({ dur: .42, vol: .055, type: 'bandpass', f: 380, f2: 900, q: 1.1, attack: .07 });
    },
    woodLand(){ // 장작이 벽난로에 톡— 떨어지며 불이 활활
      tone({ f: 180, f2: 82, type: 'triangle', dur: .14, vol: .22, lp: 520 });
      noise({ dur: .09, vol: .085, type: 'bandpass', f: 640, q: 1.1 });
      noise({ dur: .5, vol: .05, type: 'highpass', f: 1400, attack: .1, delay: .04 });
      this.crackle(); this.crackle();
    },
    ding(){ // 포장 완성 — 아주 부드러운 종소리
      tone({ f: 880, type: 'sine', dur: .5, vol: .06, attack: .012 });
      tone({ f: 1318.5, type: 'sine', dur: .42, vol: .035, delay: .05, attack: .012 });
    },
    sparkle(){
      [0, .07, .14, .21].forEach((d, i) => tone({ f: 1400 + i * 260, type: 'sine', dur: .22, vol: .028, delay: d }));
    },
    spray(){ noise({ dur: .18, vol: .05, type: 'highpass', f: 3200, attack: .03 }); },
    whistle(){ // 🚂 뿌우~ 부드러운 기적 (두 음 + 살랑 진동)
      const c = ctxIfOn(); if(!c) return;
      try{
        const t0 = c.currentTime;
        [[370, .105], [466.16, .09], [739.99, .028]].forEach(p => {
          const osc = c.createOscillator(), g = c.createGain();
          const lfo = c.createOscillator(), lg = c.createGain();
          osc.type = 'triangle'; osc.frequency.value = p[0];
          lfo.frequency.value = 5.2; lg.gain.value = 5.5;
          lfo.connect(lg); lg.connect(osc.frequency);
          const flt = c.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 1500;
          const dur = 1.5;
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(p[1], t0 + .16);
          g.gain.setValueAtTime(p[1], t0 + .78);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
          osc.connect(flt); flt.connect(g); g.connect(Sound.master);
          osc.start(t0); lfo.start(t0);
          osc.stop(t0 + dur + .06); lfo.stop(t0 + dur + .06);
        });
        noise({ dur: 1.1, vol: .03, type: 'bandpass', f: 900, f2: 1300, q: 1.1, attack: .2 });
      }catch(e){}
    },
    wrap(){ // 포장지 사각사각
      [0, .1, .2].forEach((d, i) => noise({ dur: .09, vol: .07, type: 'bandpass', f: 1700 + i * 300, q: 1.4, delay: d, attack: .02 }));
      this.popSoft();
    },
    wiggle(){ tone({ f: 680, f2: 880, type: 'sine', dur: .07, vol: .08 }); },
    shutter(){
      noise({ dur: .035, vol: .3, type: 'bandpass', f: 3000, q: 1.5 });
      tone({ f: 1300, f2: 380, type: 'square', dur: .028, vol: .05 });
      noise({ dur: .05, vol: .22, type: 'bandpass', f: 2000, q: 1.3, delay: .06 });
      tone({ f: 210, f2: 120, type: 'triangle', dur: .07, vol: .16, delay: .05 });
    },
    stamp(){
      tone({ f: 320, f2: 150, type: 'sine', dur: .085, vol: .22 });
      noise({ dur: .05, vol: .1, type: 'lowpass', f: 1000 });
    },
    ornament(){ // 오너먼트 톡 달기
      tone({ f: 520 + Math.random() * 120, f2: 760, type: 'sine', dur: .09, vol: .11 });
      noise({ dur: .025, vol: .03, type: 'lowpass', f: 1400 });
    }
  };

  /* ---------- 상단바 소리 버튼 ---------- */
  LP.buildBars = function(){
    document.querySelectorAll('.bar-sounds').forEach(box => {
      box.innerHTML =
        '<button class="sound-btn fire-btn" data-fire type="button" aria-label="장작 타는 소리">🔥 불멍</button>' +
        '<button class="sound-btn wind-btn" data-wind type="button" aria-label="눈보라 바람 소리">🌬️ 눈보라</button>' +
        '<button class="sound-btn sfx-btn" data-sfx type="button" aria-label="효과음">🔊 소리</button>';
    });
    document.querySelectorAll('[data-fire]').forEach(b => LP.tap(b, () => Sound.toggleFire()));
    document.querySelectorAll('[data-wind]').forEach(b => LP.tap(b, () => Sound.toggleWind()));
    document.querySelectorAll('[data-sfx]').forEach(b => LP.tap(b, () => Sound.toggleSfx()));
    document.documentElement.classList.toggle('wind-off', !Sound.windOn);
    document.documentElement.classList.toggle('no-fire', !Sound.fireOn);
    Sound.syncButtons();
  };

  /* =========================================================
     호스트 루시 — 6개 방 코너에 상시 동행 (말풍선 + 박수 · 완전 무음!)
     ========================================================= */
  const HOST_LINES = {
    lounge: {
      hello: ['어서 와! 벽난로 피워 뒀어 🔥', '눈보라 치는 산장에 온 걸 환영해 ❄️'],
      cheer: ['와, 정말 따뜻해 보여!', '정말 잘한다 👏', '산타 할아버지도 반하겠어! 🎅', '트리가 반짝반짝 예뻐 ✨']
    },
    kitchen: {
      hello: ['냠냠! 퐁듀 만들어 볼까? 🫕', '따뜻한 주방에 어서 와 🍫'],
      cheer: ['와, 치즈가 쭉쭉 늘어나!', '정말 잘한다 👏', '냠냠! 최고야 😋', '알프스 산장 셰프 같아! 🧑‍🍳']
    },
    ski: {
      hello: ['몽블랑 정상까지 같이 가자! 🏔️', '리프트 타고 쏘옥 내려가 볼까? ⛷️'],
      cheer: ['와, 바람을 가르네!', '정말 잘한다 👏', '올림픽 금메달감이야! 🥇', '눈꽃이 흩날려 예뻐 ❄️']
    },
    train: {
      hello: ['칙칙폭폭! 빨간 기차 출발~ 🚂', '창밖에 설산이 지나가 🏔️'],
      cheer: ['뿌우~ 정말 멋지다!', '정말 잘한다 👏', '기차 여행이 너무 즐거워!', '코코아 한 모금 어때? ☕']
    },
    market: {
      hello: ['겨울 선물 골라 상자에 쏙 담아 볼까? 🎁', '타탄 리본으로 예쁘게 포장해 보자 🎀'],
      cheer: ['와, 정말 예쁜 선물이야!', '정말 잘한다 👏', '산타의 공방 같아! 🎅', '리본이 너무 귀여워 🎀']
    },
    snap: {
      hello: ['몽블랑 앞에서 예쁘게 찍어 줄게 📸', '어떤 알프스 배경으로 찍을까? 🏔️'],
      cheer: ['와, 너무 예뻐!', '정말 잘한다 👏', '겨울 화보 표지에 나와도 되겠어! ✨', '산장 엽서 같아! 💌']
    }
  };
  const HOST_ROOMS = ['lounge', 'kitchen', 'ski', 'train', 'market', 'snap'];
  const hostTimers = {};

  LP.host = {
    el: {},
    build(){
      HOST_ROOMS.forEach(room => {
        const screen = LP.$('screen-' + room);
        const parent = screen ? screen.querySelector('.room-body') : null;
        if(!parent || LP.$('host-' + room)) return;
        const d = document.createElement('div');
        d.className = 'host host-' + room;
        d.id = 'host-' + room;
        d.setAttribute('aria-hidden', 'true');
        d.innerHTML =
          '<div class="host-figure" id="host-figure-' + room + '">' +
            '<span class="host-clap">👏</span>' +
            '<img src="assets/avatar-lucy-winter-face.webp" alt="" draggable="false">' +
          '</div>' +
          '<div class="host-bubble" id="host-bubble-' + room + '"></div>';
        parent.appendChild(d);
        LP.host.el[room] = d;
      });
    },
    say(room, text, opts){
      opts = opts || {};
      const d = LP.host.el[room] || LP.$('host-' + room);
      if(!d || !text) return;
      LP.host.el[room] = d;
      const bubble = d.querySelector('.host-bubble');
      const fig = d.querySelector('.host-figure');
      bubble.textContent = text;
      bubble.classList.remove('show');
      void bubble.offsetWidth;
      bubble.classList.add('show');
      fig.classList.remove('cheer', 'hop');
      void fig.offsetWidth;
      fig.classList.add(opts.clap ? 'cheer' : 'hop');
      d.classList.add('talking');
      clearTimeout(hostTimers[room]);
      const ms = opts.ms || (opts.clap ? 2900 : 2400);
      hostTimers[room] = setTimeout(() => {
        bubble.classList.remove('show');
        fig.classList.remove('cheer', 'hop');
        d.classList.remove('talking');
      }, ms);
      // ※ 말풍선·박수는 완전 무음! (아이들 방해 금지)
    },
    greet(room){
      const L = HOST_LINES[room];
      if(!L) return;
      LP.host.say(room, LP.pick(L.hello), { ms: 2600 });
    },
    cheer(room, text){
      const L = HOST_LINES[room];
      if(!L) return;
      LP.host.say(room, text || LP.pick(L.cheer), { clap: true });
    },
    lines: HOST_LINES
  };

  /* =========================================================
     낮 / 노을 / 밤 자동 테마 — 폰 시계(07~16 낮 · 17~18 노을 · 19~06 밤)
     입장: 창문 6곳 + 문 옆 랜턴 + 알록달록 전구 + 별 + 눈
     허브: 벽난로 온기 · 창가 달빛 · 트리 불빛
     ========================================================= */
  const THEME_KEY = 'lucyMontblanc.theme.v1';
  const THEME_CYCLE = ['auto', 'day', 'sunset', 'night'];
  const THEME_INFO = { day: { ico: '☀️', label: '낮' }, sunset: { ico: '🌇', label: '노을' }, night: { ico: '🌙', label: '밤' } };

  // 입장 화면 창문 [x, y, w, h] (% · 756×1344 외관 그림 기준)
  const ENTRY_WINDOWS = [
    [4.6, 48.4, 4.2, 4.6],      // 왼쪽 위 작은 창
    [4.6, 65.2, 4.2, 4.8],      // 왼쪽 아래 창
    [31.8, 47.9, 8.6, 5.2],     // 2층 왼쪽 창
    [58.0, 48.7, 7.8, 4.7],     // 2층 오른쪽 창
    [49.2, 41.1, 5.3, 2.5],     // 다락 작은 창
    [58.2, 65.7, 7.8, 5.2]      // 1층 오른쪽 창
  ];
  const ENTRY_LAMPS = [ [47.2, 67.3, 5.2, 'lamp'] ];
  // 입장 화면 전구 줄 (외관 그림 위 좌표 %, 좌→우)
  const ENTRY_STRINGS = [
    [[11.8, 47.2], [20, 44.4], [29, 41.3], [38, 38.1], [47, 35.0], [56.6, 32.0]],
    [[56.6, 32.0], [63, 34.8], [70, 38.4], [77, 41.6], [84, 45.0], [90.5, 47.8]],
    [[18.4, 55.3], [33, 55.8], [48, 56.1], [63, 56.0], [81.6, 56.6]],
    [[84.4, 49.8], [88.2, 50.9], [91.6, 52.2]]
  ];
  const HUB_LAMPS = [ [48.4, 54.6, 13.5, 'ember'], [9.5, 44, 21, 'wash'], [85, 42, 19, 'treeglow'] ];

  LP.theme = {
    mode: 'auto',
    theme: 'day',
    frames(){ return [LP.$('entry-scene'), LP.$('hub-scene')].filter(Boolean); },
    auto(h){
      const hh = (h == null) ? new Date().getHours() : h;
      if(hh >= 7 && hh < 17) return 'day';
      if(hh >= 17 && hh < 19) return 'sunset';
      return 'night';
    },
    effective(){ return this.mode === 'auto' ? this.auto() : this.mode; },
    apply(){
      const eff = this.effective();
      this.theme = eff;
      this.frames().forEach(f => f.setAttribute('data-theme', eff));
      const info = THEME_INFO[eff];
      const nextMode = THEME_CYCLE[(THEME_CYCLE.indexOf(this.mode) + 1) % THEME_CYCLE.length];
      const nextEff = nextMode === 'auto' ? this.auto() : nextMode;
      document.querySelectorAll('[data-theme-btn]').forEach(b => {
        b.textContent = info.ico + ' ' + (this.mode === 'auto' ? '자동' : info.label);
        b.setAttribute('aria-label', '배경 테마: ' + (this.mode === 'auto' ? '자동 (' + info.label + ')' : info.label) + ' — 누르면 ' + (nextMode === 'auto' ? '자동' : THEME_INFO[nextMode].label) + '(' + THEME_INFO[nextEff].label + ')');
      });
    },
    set(mode){
      if(THEME_CYCLE.indexOf(mode) < 0) mode = 'auto';
      this.mode = mode;
      try{ localStorage.setItem(THEME_KEY, mode); }catch(e){}
      this.apply();
    },
    cycle(){
      const next = THEME_CYCLE[(THEME_CYCLE.indexOf(this.mode) + 1) % THEME_CYCLE.length];
      this.set(next);
      try{ LP.sfx.tick(); }catch(e){}
    },
    buildLights(){
      // --- 입장 화면: 창문 불빛 · 랜턴 · 알록달록 전구 · 별 · 눈 ---
      const box = LP.$('entry-lights');
      if(box && !box.childElementCount){
        ENTRY_WINDOWS.forEach(([x, y, w, h], i) => {
          const s = document.createElement('span');
          s.className = 'win-glow';
          s.style.cssText = '--x:' + x + '%;--y:' + y + '%;--w:' + w + '%;--h:' + h + '%;--d:' + ((i * 0.37) % 4).toFixed(2) + 's';
          box.appendChild(s);
        });
        ENTRY_LAMPS.forEach(([x, y, r, kind]) => {
          const s = document.createElement('span');
          s.className = 'lamp-glow ' + (kind || '');
          s.style.cssText = '--x:' + x + '%;--y:' + y + '%;--r:' + r + '%;';
          box.appendChild(s);
        });
        const rnd = LP.seededStars(777);
        let ci = 0;
        ENTRY_STRINGS.forEach(line => {
          for(let i = 0; i < line.length - 1; i++){
            const a = line[i], b = line[i + 1];
            const dx = b[0] - a[0], dy = b[1] - a[1];
            const len = Math.sqrt(dx * dx + dy * dy);
            const n = Math.max(2, Math.round(len / 2.1));
            for(let k = 0; k < n; k++){
              const t = k / n;
              const s = document.createElement('span');
              s.className = 'bulb-glow c' + ((ci++ % 4) + 1);
              const sz = 6.5 + rnd() * 5;
              s.style.cssText = '--x:' + (a[0] + dx * t).toFixed(2) + '%;--y:' + (a[1] + dy * t + (Math.sin(t * Math.PI) * 0.8)).toFixed(2) + '%;--s:' + sz.toFixed(1) + ';--t:' + (1.7 + rnd() * 1.9).toFixed(2) + 's;--d:' + (rnd() * 3).toFixed(2) + 's;';
              box.appendChild(s);
            }
          }
        });
      }
      // --- 허브: 벽난로 · 창가 · 트리 온기 ---
      const hbox = LP.$('hub-lights');
      if(hbox && !hbox.childElementCount){
        HUB_LAMPS.forEach(([x, y, r, kind]) => {
          const s = document.createElement('span');
          s.className = 'lamp-glow ' + (kind || '');
          s.style.cssText = '--x:' + x + '%;--y:' + y + '%;--r:' + r + '%;';
          hbox.appendChild(s);
        });
      }
      // --- 별 ---
      document.querySelectorAll('.sky-stars').forEach(host => {
        if(host.childElementCount) return;
        const isEntry = host.getAttribute('data-stars') === 'entry';
        const rnd = LP.seededStars(isEntry ? 4242 : 9090);
        const n = isEntry ? 38 : 0;
        for(let i = 0; i < n; i++){
          const s = document.createElement('span');
          s.className = 'sky-star';
          const x = rnd() * 100, y = 0.5 + rnd() * 24;
          const size = 1.8 + rnd() * 2.4;
          s.style.cssText = '--x:' + x.toFixed(2) + '%;--y:' + y.toFixed(2) + '%;--s:' + size.toFixed(2) + 'px;--t:' + (2.4 + rnd() * 3.2).toFixed(2) + 's;--d:' + (rnd() * 4).toFixed(2) + 's;';
          host.appendChild(s);
        }
      });
      // --- 입장 화면 눈 펑펑 (v1.3 — 사선 바람줄 없이! 4겹 수채화 눈송이가 살랑살랑 소복소복) ---
      const snow = LP.$('entry-snow');
      if(snow && !snow.childElementCount){
        const rnd = LP.seededStars(2027);
        const layers = [
          { n: 82, s0: 1.8, s1: 3.2, t0: 10, t1: 16, o0: .48, o1: .74, dm: 2.4, w0: 7, w1: 15, b0: .1, b1: .5, cls: 'far' },
          { n: 78, s0: 3.2, s1: 5.4, t0: 6.6, t1: 10.2, o0: .68, o1: .93, dm: 4.0, w0: 12, w1: 22, b0: 0, b1: .35, cls: 'mid' },
          { n: 56, s0: 5.4, s1: 9.4, t0: 4.4, t1: 7.0, o0: .82, o1: 1, dm: 5.4, w0: 16, w1: 28, b0: .4, b1: 1.0, cls: 'near' },
          { n: 20, s0: 9.5, s1: 16.5, t0: 3.5, t1: 5.4, o0: .3, o1: .54, dm: 6.8, w0: 20, w1: 36, b0: 1.4, b1: 2.8, cls: 'bokeh' }
        ];
        layers.forEach(L => {
          for(let i = 0; i < L.n; i++){
            const s = document.createElement('span');
            s.className = 'snowflake ' + L.cls;
            const sz = L.s0 + rnd() * (L.s1 - L.s0);
            const drift = (rnd() * 2 - 1) * L.dm;
            s.style.cssText = '--x:' + (rnd() * 104 - 2).toFixed(2) + '%;--s:' + sz.toFixed(1) + 'px;--t:' + (L.t0 + rnd() * (L.t1 - L.t0)).toFixed(2) + 's;--d:' + (-rnd() * 16).toFixed(2) + 's;--sway:' + (L.w0 + rnd() * (L.w1 - L.w0)).toFixed(0) + 'px;--drift:' + drift.toFixed(1) + 'vw;--o:' + (L.o0 + rnd() * (L.o1 - L.o0)).toFixed(2) + ';--blur:' + (L.b0 + rnd() * (L.b1 - L.b0)).toFixed(1) + 'px;';
            snow.appendChild(s);
          }
        });
      }
    },
    init(){
      try{
        const m = localStorage.getItem(THEME_KEY);
        if(m && THEME_CYCLE.indexOf(m) >= 0) this.mode = m;
      }catch(e){}
      this.buildLights();
      this.apply();
      document.querySelectorAll('[data-theme-btn]').forEach(b => LP.tap(b, () => this.cycle()));
      setInterval(() => { if(this.mode === 'auto') this.apply(); }, 30000);
    }
  };

  /* =========================================================
     저작권 3종 — 첫 방문 1회용 「사용 약속」 모달
     ========================================================= */
  LP.promise = {
    init(){
      const el = LP.$('promise-modal');
      if(!el) return;
      if(LP.store.get('promise', false)){ el.hidden = true; return; }
      el.hidden = false;
      requestAnimationFrame(() => el.classList.add('show'));
      const btn = LP.$('promise-ok');
      const close = () => {
        if(el.hidden || el.classList.contains('closing')) return;
        el.classList.add('closing');
        LP.store.set('promise', true);
        el.classList.remove('show');
        setTimeout(() => { el.hidden = true; el.classList.remove('closing'); }, 280);
        try{ LP.sfx.popSoft(); }catch(e){}
      };
      LP.tap(btn, close);
      el.addEventListener('keydown', e => { if(e.key === 'Enter' || e.key === ' ') close(); });
      let coarse = false;
      try{ coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches; }catch(e){}
      if(!coarse) setTimeout(() => { try{ btn.focus({ preventScroll: true }); }catch(e){} }, 80);
    }
  };

  /* ---------- 대각선 워터마크 · 연도 ---------- */
  LP.buildWatermark = function(){
    const row = Array(4).fill(LP.WATERMARK).join('      ');
    let html = '';
    for(let i = 0; i < 9; i++) html += '<span>' + row + '</span>';
    ['watermark', 'snap-watermark'].forEach(id => {
      const wm = LP.$(id);
      if(wm && !wm.childElementCount) wm.innerHTML = html;
    });
    document.querySelectorAll('.js-year').forEach(el => { el.textContent = String(LP.YEAR); });
  };

  /* =========================================================
     화면 이동
     ========================================================= */
  const SCREENS = ['entry', 'hub', 'lounge', 'kitchen', 'ski', 'train', 'market', 'snap'];
  LP.current = 'entry';
  LP.go = function(name, opts){
    if(SCREENS.indexOf(name) < 0) name = 'entry';
    const prev = LP.current;
    if(prev === name) return;
    const pr = LP.rooms[prev];
    if(pr && pr.leave){ try{ pr.leave(); }catch(e){ console.error(e); } }
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.dataset.screen === name));
    document.body.classList.toggle('on-snap', name === 'snap');
    LP.current = name;
    if(!opts || opts.hash !== false){
      try{ history.replaceState(null, '', '#' + name); }catch(e){}
    }
    const nr = LP.rooms[name];
    if(nr && nr.enter){ try{ nr.enter(); }catch(e){ console.error(e); } }
    if(HOST_LINES[name]){
      const d = LP.host.el[name] || LP.$('host-' + name);
      if(d){ try{ LP.host.greet(name); }catch(e){ console.error(e); } }
    }
  };
  LP.initNav = function(){
    // 첫 사용자 제스처 — 🔇 v1.6: 자동으로 불·눈보라·소리를 켜지 않는다
    let unlocked = false;
    const unlock = () => {
      if(unlocked) return; unlocked = true;
      if(Sound.sfxOn || Sound.fireOn || Sound.windOn) Sound.startAmbient();
    };
    window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
    window.addEventListener('keydown', unlock, { capture: true });

    document.querySelectorAll('[data-go]').forEach(b => LP.tap(b, () => {
      LP.sfx.swoosh(); LP.sfx.popSoft();
      LP.go(b.getAttribute('data-go'));
    }));
    document.querySelectorAll('[data-home]').forEach(b => LP.tap(b, () => {
      LP.sfx.swoosh();
      LP.go('hub');
    }));
    const enter = () => { Sound.ensure(); LP.sfx.doorbell(); LP.go('hub'); };
    LP.tap(LP.$('enter-btn'), enter);
    LP.tap(LP.$('door-hotspot'), enter);

    const fromHash = () => {
      const h = (location.hash || '').replace('#', '');
      if(SCREENS.indexOf(h) >= 0 && h !== LP.current) LP.go(h, { hash: false });
    };
    window.addEventListener('hashchange', fromHash);
    fromHash();
  };

  LP.init = function(){
    if(LP._inited) return;
    LP._inited = true;
    LP.buildWatermark();
    LP.buildBars();
    LP.host.build();
    LP.theme.init();
    LP.promise.init();
    LP.preload();
    LP.initNav();
  };
})();

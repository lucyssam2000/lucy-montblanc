/* =========================================================
   🏔️ 루시의 몽블랑 산장 — main.js
   시작!
   ========================================================= */
(function(){
  'use strict';
  const LP = window.LP;
  function boot(){
    LP.init();          // 상단바 소리 버튼 · 테마 · 호스트 루시 · 사용 약속 · 내비
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

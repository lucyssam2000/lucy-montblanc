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

/* 📵 롱프레스(길게 누르기) 이미지 저장·복사 메뉴 방지 — 모든 요소·모든 방 (입력칸만 예외) */
(function(){
  'use strict';
  window.addEventListener('contextmenu', function(e){
    var t = e.target;
    if(!t || (t.tagName !== 'INPUT' && t.tagName !== 'TEXTAREA' && !t.isContentEditable)) e.preventDefault();
  }, { capture: true });
  window.addEventListener('dragstart', function(e){
    var t = e.target;
    if(t && t.tagName === 'IMG' && !t.hasAttribute('draggable')) e.preventDefault();
  }, { capture: true });
})();

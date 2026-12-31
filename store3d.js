/* 🛍️ 3D 逛店（WanWan Selected）— 不用外部套件，點進來才載入
   操作：左右滑轉頭、上下滑前後走、點地板走過去、點衣服看細節 */
(function () {
  'use strict';
  if (window.Store3D) return;

  var W = 5.6, HW = W / 2, H = 2.75, EYE = 1.5, L = 11.9;
  var ZONES = [
    { key: '上衣', cats: ['上衣', '內搭上衣', '小可愛'] },
    { key: '外套', cats: ['襯衫｜外套', '襯衫|外套', '外搭背心'] },
    { key: '套裝洋裝', cats: ['套裝', '長洋', '短洋', '洋裝'] },
    { key: '褲子', cats: ['長褲', '短褲'] },
    { key: '裙子', cats: ['短裙', '長裙'] },
    { key: '配件', cats: ['配件'] },
    { key: '預購' }
  ];
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var root, canvas, gl, chipsEl, hintEl, wxEl, sayEl, talkEl, findEl, sheetEl, loadEl;
  var pMain, pCard, pRain, scene, cards = [], signs = [], shadows = [], zonesOut = [], sig = '';
  var cam = { x: 5.0, y: EYE, z: 4.5, yaw: -0.66, pitch: -0.02 }, glide = null, velYaw = 0, velWalk = 0, sway = 0;
  var active = false, raf = 0, last = 0, focus = -1, entered = false, dirty = true, roam = false, doorEl = null; // roam：進過店之後，就能自己走出去逛
  function inn() { return cam.x < HW && cam.z < 0; }
  var texShadow, texHold, texSheen, texGlow, texBulb, queue = [], loading = 0, vp = null, basis = null, fovY = 1, aspect = 1, waitTimer = 0;

  // ── 樣式與畫面 ─────────────────────────────────────────────
  var CSS = '' +
    '#store3d{position:fixed;inset:0;z-index:190;background:#EFE3D2;display:none;overflow:hidden;color:#4A3F35;-webkit-user-select:none;user-select:none}' +
    '#store3d.on{display:block}' +
    '#store3d canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:grab;outline:none}' +
    ':where(#store3d) button{font:inherit;color:inherit;border:0;background:none;cursor:pointer}' +
    '#store3d button:focus-visible{outline:2px solid #8B6F47;outline-offset:2px}' +
    '.s3-exit{position:absolute!important;left:14px;top:calc(14px + env(safe-area-inset-top,0px));height:44px;padding:0 16px!important;border-radius:22px;background:rgba(255,253,250,.94)!important;font-size:15px!important;box-shadow:0 2px 10px rgba(74,63,53,.16)}' +
    '.s3-wx{position:absolute;right:14px;top:calc(14px + env(safe-area-inset-top,0px));height:44px;padding:0 15px;border-radius:22px;background:rgba(255,253,250,.94);box-shadow:0 2px 10px rgba(74,63,53,.16);display:flex;flex-direction:column;justify-content:center;text-align:right;line-height:1.25}.s3-wx b{font-size:14px;font-weight:600}.s3-wx small{font-size:10px;color:#6B5D4F}' +
    '.s3-count{margin:4px 0 10px;font-size:13px;color:#6B5D4F}' +
    '.s3-chips{position:absolute;left:0;right:0;bottom:0;padding:12px 14px calc(16px + env(safe-area-inset-bottom,0px));display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;transition:transform .3s,opacity .3s}' +
    '.s3-music{position:absolute!important;right:14px;top:calc(68px + env(safe-area-inset-top,0px));height:44px;padding:0 15px 0 12px!important;border-radius:22px;background:rgba(255,253,250,.94)!important;box-shadow:0 2px 10px rgba(74,63,53,.16);display:flex;align-items:center;gap:6px;font-size:14px!important;white-space:nowrap}.s3-music svg{width:18px;height:18px;display:block}.s3-music[aria-pressed=true]{background:#6E5535!important;color:#FFFDFA!important}.s3-mm{position:absolute;right:14px;top:calc(118px + env(safe-area-inset-top,0px));width:168px;padding:6px;border-radius:18px;background:#FFFDFA;box-shadow:0 6px 22px rgba(74,63,53,.26);display:none;z-index:3}.s3-mm.on{display:block}.s3-mm button{display:flex;align-items:center;justify-content:space-between;width:100%;height:44px;padding:0 12px;border-radius:12px;background:none;font-size:15px;text-align:left;color:#4A3F35}.s3-mm button[aria-pressed=true]{background:#F3E8DA;font-weight:600}.s3-mm .m-off{margin-top:4px;border-top:1px solid #EADFD2;border-radius:0 0 12px 12px;color:#6B5D4F}#store3d.peek .s3-mm{display:none}#store3d.peek .s3-music{opacity:0;visibility:hidden;pointer-events:none}' +
    '.s3-chips::-webkit-scrollbar{display:none}' +
    '.s3-chips button{flex:0 0 auto;height:44px;padding:0 17px;border-radius:22px;background:rgba(255,253,250,.94);font-size:15px;box-shadow:0 2px 10px rgba(74,63,53,.16)}' +
    '.s3-chips button.on{background:#6E5535;color:#FFFDFA}' +
    '@media(min-width:760px){.s3-chips{justify-content:center}}' +
    '.s3-hint{position:absolute;left:50%;bottom:calc(84px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);width:max-content;max-width:calc(100% - 32px);padding:10px 16px;border-radius:14px;background:rgba(74,63,53,.86);color:#FFFDFA;font-size:14px;line-height:1.6;text-align:center;pointer-events:none;transition:opacity .5s}' +
    '.s3-load{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:#EFE3D2;font-size:16px;transition:opacity .4s}' +
    '.s3-load.off{opacity:0;pointer-events:none}' +
    '#store3d.peek .s3-chips{transform:translateY(110%);opacity:0;pointer-events:none}#store3d.peek .s3-hint{opacity:0!important}' +
    '.s3-sheet{position:absolute;left:0;right:0;bottom:0;margin:0 auto;max-width:480px;padding:18px 18px calc(18px + env(safe-area-inset-bottom,0px));background:#FFFDFA;border-radius:20px 20px 0 0;box-shadow:0 -6px 28px rgba(74,63,53,.2);transform:translateY(110%);visibility:hidden;transition:transform .32s cubic-bezier(.2,.8,.3,1),visibility .32s}' +
    '#store3d.peek .s3-sheet{transform:none;visibility:visible}' +
    '.s3-name{font-size:17px;font-weight:600;line-height:1.45;padding-right:44px}' +
    '.s3-meta{display:flex;align-items:baseline;gap:10px;margin:6px 0 14px;font-size:14px;color:#6B5D4F}.s3-meta{flex-wrap:wrap}.s3-price{font-size:21px;font-weight:700;color:#6E5535}.s3-price .currency{font-size:.65em;margin-right:2px}' +
    '.s3-x{position:absolute!important;right:8px;top:8px;width:44px;height:44px;font-size:20px!important;color:#6B5D4F!important}' +
    '.s3-row{display:flex;gap:8px}.s3-row button{height:48px;border-radius:14px;font-size:16px}' +
    '.s3-nav{flex:0 0 52px;background:#F5EBDD!important}.s3-go{flex:1;background:#6E5535!important;color:#FFFDFA!important;font-weight:600!important}' +
    '.s3-say{position:absolute!important;left:0;top:0;max-width:210px;min-height:44px;padding:9px 15px!important;border-radius:18px;background:#FFFDFA!important;font-size:14px!important;line-height:1.5;text-align:center;text-wrap:balance;box-shadow:0 3px 12px rgba(74,63,53,.2);visibility:hidden;will-change:transform}' +
    '.s3-say:after{content:"";position:absolute;left:50%;bottom:-6px;width:13px;height:13px;margin-left:-7px;background:#FFFDFA;transform:rotate(45deg);border-radius:0 0 3px 0}' +
    '.s3-talk{position:absolute;left:0;right:0;bottom:0;margin:0 auto;max-width:480px;padding:18px 18px calc(18px + env(safe-area-inset-bottom,0px));background:#FFFDFA;border-radius:20px 20px 0 0;box-shadow:0 -6px 28px rgba(74,63,53,.2);transform:translateY(110%);visibility:hidden;transition:transform .32s cubic-bezier(.2,.8,.3,1),visibility .32s}' +
    '#store3d.talk .s3-talk{transform:none;visibility:visible}#store3d.talk .s3-chips{transform:translateY(110%);opacity:0;pointer-events:none}#store3d.talk .s3-hint{opacity:0!important}' +
    '.s3-line{font-size:16px;line-height:1.6;padding-right:44px;margin-bottom:14px}.s3-line b{display:block;font-size:13px;font-weight:600;color:#6B5D4F}' +
    '.s3-asks{display:grid;grid-template-columns:1fr 1fr;gap:8px}.s3-asks button{min-height:48px;padding:0 10px;border-radius:14px;background:#F5EBDD;font-size:15px}.s3-asks button.main{background:#6E5535;color:#FFFDFA;font-weight:600}' +
    '.s3-find{position:absolute!important;right:14px;bottom:calc(84px + env(safe-area-inset-bottom,0px));height:48px;padding:0 16px 0 6px!important;border-radius:24px;background:#FFFDFA!important;box-shadow:0 3px 12px rgba(74,63,53,.24);display:flex;align-items:center;gap:7px;font-size:15px!important;transition:opacity .25s}.s3-find svg{width:38px;height:38px;display:block}' +
    '.s3-door{bottom:calc(140px + env(safe-area-inset-bottom,0px))}' +
    '#store3d.peek .s3-find,#store3d.talk .s3-find,.s3-find.off{opacity:0;pointer-events:none;visibility:hidden}@media(max-width:759px){.s3-hint{bottom:calc(200px + env(safe-area-inset-bottom,0px))!important}}' +
    '.s3-asks .wide{grid-column:1/-1}@media(min-width:900px){#store3d .s3-talk{margin:0 28px 0 auto}}.s3-chips .s3-game{order:-1;border:1.5px solid #C9A98A}.g-box{display:flex;align-items:center;gap:16px;min-height:132px;margin-bottom:14px}.g-box svg{width:112px;height:124px;flex:none;overflow:visible}.g-tx{flex:1;min-width:0;font-size:16px;line-height:1.6}.g-tx b{display:block;font-size:18px;margin-bottom:4px}.g-sw{display:inline-block;width:18px;height:18px;border-radius:50%;margin-right:8px;vertical-align:-3px;box-shadow:inset 0 0 0 1px rgba(74,63,53,.25)}' +
    '.g-cap{cursor:pointer}.g-cap svg{animation:gWig 1.1s ease-in-out infinite;transform-origin:50% 90%}.g-top{animation:gTop .5s cubic-bezier(.2,.8,.3,1) both}.g-slip{animation:gSlip .5s .12s cubic-bezier(.2,.8,.3,1) both}.g-open .g-tx{animation:gTx .35s .2s both}.s3-asks button:disabled{opacity:.55}@keyframes gWig{0%,55%,100%{transform:rotate(0)}65%{transform:rotate(-7deg)}78%{transform:rotate(6deg)}90%{transform:rotate(-3deg)}}@keyframes gTop{from{transform:none}to{transform:translate(-7px,-9px) rotate(-26deg)}}@keyframes gSlip{from{transform:translateY(26px);opacity:0}to{transform:none;opacity:1}}@keyframes gTx{from{opacity:0}to{opacity:1}}@media(prefers-reduced-motion:reduce){.g-cap svg,.g-slip,.g-open .g-tx{animation:none}.g-top{animation-duration:.01s}}' +
    '.g-note{font-size:13px;line-height:1.5;color:#6B5D4F;margin:12px 0 0;text-align:center}' +
    '.t-box svg{width:104px;height:104px}.t-list{grid-template-columns:1fr!important}.t-list button{display:flex;align-items:center;justify-content:space-between;min-height:52px;padding:0 16px;font-size:16px}.t-list small{font-size:13px;font-weight:400;opacity:.85}' +
    '.s3-party{position:absolute!important;left:14px;top:calc(68px + env(safe-area-inset-top,0px));height:44px;padding:0 16px!important;border-radius:22px;background:#2E2521!important;color:#FFE9B0!important;box-shadow:0 2px 10px rgba(74,63,53,.3);display:flex;align-items:center;gap:8px;white-space:nowrap}.s3-party small{font-size:13px}.s3-party b{font-size:15px;font-weight:600;font-variant-numeric:tabular-nums}.s3-party.off,#store3d.peek .s3-party,#store3d.talk .s3-party{visibility:hidden}' +
    '.s3-big{position:absolute;inset:0;display:none;align-items:center;justify-content:center;pointer-events:none;overflow:hidden;z-index:4}.s3-big.on{display:flex}.s3-big i{font:700 min(52vw,38vh)/1 "Helvetica Neue",Arial,sans-serif;color:#FFF3D6;text-shadow:0 0 34px rgba(40,28,18,.75),0 3px 10px rgba(40,28,18,.6);margin-top:34vh;animation:pPop .9s cubic-bezier(.2,.8,.3,1) both}.p-hny{display:flex;flex-direction:column;align-items:center;padding:26px 38px 30px;border-radius:28px;background:rgba(46,37,33,.88);color:#FFF3D6;animation:pPop .6s cubic-bezier(.2,.8,.3,1) both}.p-hny em{font:italic 24px/1.3 Georgia,serif;color:#F0C96A}.p-hny b{font:700 84px/1.1 Georgia,serif}.p-hny span{font-size:20px}.s3-big u{position:absolute;top:-14px;width:9px;height:14px;border-radius:2px;animation:pFall linear both}@keyframes pPop{from{transform:scale(1.35);opacity:0}to{transform:none;opacity:1}}@keyframes pFall{to{transform:translate(30px,106vh) rotate(620deg)}}' +
    '.p-envs{display:grid;grid-template-columns:repeat(3,1fr);gap:10px 14px;max-width:320px;margin:0 auto}.p-envs button{padding:4px;border-radius:12px;transition:transform .2s,opacity .35s}.p-envs button:active{transform:scale(.95)}.p-envs svg{display:block;width:100%;max-height:19vh;overflow:visible;filter:drop-shadow(0 3px 5px rgba(120,40,30,.28))}.p-envs .gone{opacity:.18}.p-envs .pick{animation:eShake .5s ease-in-out both}.e-card{animation:eCard .7s .5s cubic-bezier(.2,.8,.3,1) both}.p-card i{font-style:normal;font-size:16px;line-height:1.5;margin:2px 0 6px}.p-new{animation:pPop .5s cubic-bezier(.2,.8,.3,1) both}@keyframes eShake{0%,100%{transform:none}25%{transform:rotate(-5deg) scale(1.06)}60%{transform:rotate(5deg) scale(1.08)}}@keyframes eCard{from{transform:translateY(26px)}to{transform:translateY(-10px)}}@media(prefers-reduced-motion:reduce){.p-envs .pick,.e-card,.p-new{animation:none}}' +
    '.p-left{font:700 46px/1.15 "Helvetica Neue",Arial,sans-serif;font-variant-numeric:tabular-nums;color:#6E5535}.p-tx{font-size:16px;line-height:1.65;margin:4px 0 16px}.p-card{padding:20px 20px 16px;border-radius:18px;background:#2E2521;color:#FFF3D6;display:flex;flex-direction:column;gap:4px;text-align:center}.p-card em{font:italic 19px/1.3 Georgia,serif;color:#F0C96A}.p-card>b{font-size:25px;line-height:1.35}.p-card>span{font-size:15px}.p-card dl{display:flex;justify-content:space-between;margin:14px 0 0;padding-top:12px;border-top:1px dashed rgba(255,233,176,.45)}.p-card dt{font-size:12px;opacity:.85}.p-card dd{margin:0;font-size:16px;font-weight:600;font-variant-numeric:tabular-nums}@media(prefers-reduced-motion:reduce){.s3-big i,.p-hny{animation:none}}' +
    '.s3-by{font-size:13px;color:#6B5D4F;margin-bottom:4px}' +
    '@media(prefers-reduced-motion:reduce){#store3d *{transition:none!important}}';

  function buildDom() {
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    root = document.createElement('div'); root.id = 'store3d';
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', '3D 逛店');
    root.innerHTML = '<canvas tabindex="0" aria-label="3D 店面，可用方向鍵走動"></canvas>' +
      '<button class="s3-exit" type="button">‹ 離開店面</button>' +
      '<button class="s3-music" type="button" aria-pressed="false" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/></svg><span>放音樂</span></button><div class="s3-mm" role="group" aria-label="選曲風"></div><div class="s3-wx" style="display:none"></div><div class="s3-hint"></div><button class="s3-say" type="button"></button><button class="s3-find off" type="button" aria-label="找店員"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="#F1E3D0"/><path d="M8 36V19a12 12 0 0 1 24 0v17z" fill="#6A4636"/><ellipse cx="20" cy="22" rx="9.4" ry="9" fill="#F7DECB"/><path d="M10 20c1-8 19-8 20 0-4 0-8-1.5-10-4-2 2.5-6 4-10 4z" fill="#6A4636"/><circle cx="16.200" cy="23" r="1.400" fill="#35231C"/><circle cx="23.800" cy="23" r="1.400" fill="#35231C"/><path d="M17.800 26.600q2.200 1.800 4.400 0" stroke="#A8543F" stroke-width="1.200" fill="none" stroke-linecap="round"/><circle cx="13.800" cy="25.800" r="1.500" fill="#F4B3A6"/><circle cx="26.200" cy="25.800" r="1.500" fill="#F4B3A6"/></svg><span>找店員</span></button><button class="s3-find s3-door off" type="button"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="#F1E3D0"/><rect x="12.5" y="9" width="15" height="22" rx="1.5" fill="#6B5637"/><path d="M15 11.5h10v17H15z" fill="#CFE3EA"/><path d="M15 11.5l6.5 2.5v17L15 28.5z" fill="#8A7049"/><circle cx="19.8" cy="22" r="1" fill="#F1E3D0"/></svg><span>出去看看</span></button><div class="s3-chips"></div>' +
      '<button class="s3-party off" type="button" aria-haspopup="dialog"></button><div class="s3-sheet" aria-live="polite"></div><div class="s3-talk" aria-live="polite"></div><div class="s3-big" aria-hidden="true"></div><div class="s3-load">正在開店門…</div>';
    document.body.appendChild(root);
    canvas = root.querySelector('canvas'); wxEl = root.querySelector('.s3-wx'); chipsEl = root.querySelector('.s3-chips');
    hintEl = root.querySelector('.s3-hint'); sheetEl = root.querySelector('.s3-sheet'); loadEl = root.querySelector('.s3-load');
    root.querySelector('.s3-exit').onclick = exit; root.querySelector('.s3-music').onclick = function () { var op = !root.querySelector('.s3-mm').classList.contains('on'); if (!mus.on) { mSet(true); op = true; } mMenu(op); };
    root.querySelector('.s3-mm').onclick = function (e) { var b = e.target.closest('button'); if (!b) return; if (b.dataset.m === 'off') { mSet(false); mMenu(false); root.querySelector('.s3-music').focus({ preventScroll: true }); } else mPick(b.dataset.m); };
    root.addEventListener('pointerdown', function (e) { if (!e.target.closest('.s3-mm,.s3-music')) mMenu(false); }, true);
    root.addEventListener('keydown', function (e) { if (e.key === 'Escape' && root.querySelector('.s3-mm').classList.contains('on')) { e.stopPropagation(); mMenu(false); root.querySelector('.s3-music').focus({ preventScroll: true }); } }, true); sayEl = root.querySelector('.s3-say'); talkEl = root.querySelector('.s3-talk'); findEl = root.querySelector('.s3-find'); findEl.onclick = findClerk; doorEl = root.querySelector('.s3-door'); doorEl.onclick = function () { canvas.focus({ preventScroll: true }); if (inn()) goOut(); else goIn(); }; sayEl.onclick = function () { talk(); };
    talkEl.onclick = function (e) { var b = e.target.closest('button'); if (b) ask(b.dataset.a); };
    chipsEl.onclick = function (e) { var b = e.target.closest('button'); if (b) b.dataset.g ? openGames() : goZone(+b.dataset.i); };
    sheetEl.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.a === 'x') unfocus();
      else if (b.dataset.a === 'go') { if (cards[focus]) visit(cards[focus].p.id); }
      else step(+b.dataset.a);
    };
    pEl = root.querySelector('.s3-party'); bigEl = root.querySelector('.s3-big'); pEl.onclick = function () { if (glide && !roam) return; if (focus >= 0) unfocus(); hideHint(); partyPanel(); };
    bindInput();
  }

  // ── WebGL ─────────────────────────────────────────────────
  var VS = '#version 300 es\nin vec3 aP;in vec3 aN;in vec4 aC;uniform mat4 uVP;out vec3 vP;out vec3 vN;out vec4 vC;void main(){vP=aP;vN=aN;vC=aC;gl_Position=uVP*vec4(aP,1.);}';
  // aC.a = 材質：0 一般 1 木地板 2 牆 3 發光 4 室外
  var FS = '#version 300 es\nprecision highp float;in vec3 vP;in vec3 vN;in vec4 vC;uniform vec3 uE,uO,uS0,uS1;uniform float uL,uM,uNt,uCl,uWet,uT;out vec4 o;' +
    'float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}' +
    'float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}'+
    // 室外：跟著天色變亮變暗，晚上有櫥窗和門口透出來的暖光
    'vec3 ex(vec3 c){float a=length(vec2(max(abs(vP.x)-2.5,0.),max(vP.z,0.)*.8)),b=length(vP.xz-vec2(2.92,-2.5));float g=.46*exp(-a*.55)*step(0.,vP.z)+.5*exp(-b*.75)*step(2.85,vP.x)+.1;return c*(uO+vec3(1.,.80,.55)*g*uNt);}' +
    'float gr(vec2 p){return sin(p.x*60.+sin(p.y*2.1+p.x*3.)*3.5)*.5+sin(p.x*23.+sin(p.y*1.3)*2.)*.5;}void main(){if(vP.x<uM)discard;vec3 c=vC.rgb;float m=floor(vC.a+.5);vec3 n=normalize(vN);vec3 v=normalize(uE-vP);float sp=0.;' +
    'if(m>2.5&&m<3.5){o=vec4(c,1.);return;}' +
    'float dist=length(uE-vP),fd=smoothstep(9.,1.,dist);' +
    'if(m>.5&&m<1.5){float x=vP.x/.24,i=floor(x);float z=vP.z/1.5+h(vec2(i,3.))*7.,j=floor(z);float t=h(vec2(i,j));c*=.965+.06*t;c*=1.-.022*gr(vec2(vP.x*1.3+t*9.,vP.z))*fd;' +
    'float fx=fract(x),fz=fract(z);float w=fwidth(x)+.008,wz=fwidth(z)+.0015;float gap=min(smoothstep(0.,w,min(fx,1.-fx)),smoothstep(0.,wz,min(fz,1.-fz)));c*=mix(1.,.87+.13*gap,smoothstep(10.,2.,dist));sp=.3;}' +
    'if(m>4.5&&m<5.5){vec2 q=vP.xz/.62+vec2(.5,.0),i=floor(q),e=fract(q);float t=h(i);c*=.95+.1*t;c*=1.-.06*gr(vec2(vP.z*.9+t*7.,vP.x))*smoothstep(9.,1.5,dist);vec2 w=fwidth(q)*.7+.022;float b=min(smoothstep(w.x*.6,w.x,min(e.x,1.-e.x)),smoothstep(w.y*.6,w.y,min(e.y,1.-e.y)));c=mix(vec3(.90,.89,.86),c,b);}' +
    'if(m>5.5&&m<6.5){vec2 q=vec2(vP.z/1.15,vP.y/.58);q.x+=.5*mod(floor(q.y),2.);vec2 i=floor(q),e=fract(q);float t=h(i);c*=.965+.06*t;c*=1.+.01*sin(vP.z*7.+sin(vP.y*9.+t*20.)*2.);vec2 w=fwidth(q)+.004;c*=.8+.2*min(smoothstep(0.,w.x,min(e.x,1.-e.x)),smoothstep(0.,w.y,min(e.y,1.-e.y)));sp=.26;}' +
    'if(m>6.5&&m<7.5){c*=1.-.026*gr(vec2((vP.x+vP.z)*2.3,vP.y*.7))*fd;}if(m>9.5&&m<10.5){c*=1.-.026*gr(vec2(vP.y*2.3,vP.x*.7))*fd;}' +
    'if(m>7.5&&m<8.5){vec2 q=vP.xz*vec2(70.,45.);c*=1.-.1*(sin(q.x)*sin(q.y)*.5+.5)*smoothstep(6.,1.,dist);c*=.96+.06*h(floor(vP.xz*40.));}' +
    // 9 粉邊石磚 11 奶灰粉刷牆 12 黑白洗石子
    'if(m>8.5&&m<9.5){vec2 p=vec2(vP.x+vP.z,vP.y),q=p/vec2(.31,.156);q.x+=.5*mod(floor(q.y),2.);vec2 i=floor(q),e=fract(q);float t=h(i),t2=h(i+7.);float nz=ns(p*22.),nf=ns(p*70.);' +
    'float ed=min(min(e.x,1.-e.x)*2.,min(e.y,1.-e.y));float core=smoothstep(.05,.15,ed+(nz-.5)*.16);vec3 st=mix(vec3(.62,.63,.60),vec3(.74,.70,.62),t);st=mix(st,vec3(.72,.55,.40),step(.86,t2)*.55*nz);st*=.8+.3*nz+.16*(nf-.5);' +
    'vec3 pk=vec3(.77,.655,.635)*(.92+.14*nf);c=mix(pk,st,core);c*=mix(.62,1.,smoothstep(.0,.035,ed));c*=.86+.2*max(n.z,0.)+.08*max(n.y,0.);o=vec4(ex(c),1.);return;}' +
    'if(m>10.5&&m<11.5){c*=.965+.05*ns(vP.zy*vec2(2.2,1.1))+.02*(ns(vP.zy*60.)-.5);c*=mix(.86,1.,smoothstep(0.,.9,vP.y));o=vec4(ex(c),1.);return;}' +
    'if(m>11.5&&m<12.5){vec2 p=vP.xz/.0135,g=floor(p);float bd=9.;vec2 bi=g;for(int a=-1;a<2;a++)for(int b=-1;b<2;b++){vec2 k=g+vec2(float(a),float(b));vec2 r=k+.5+.7*(vec2(h(k),h(k+3.7))-.5)-p;float d=dot(r,r);if(d<bd){bd=d;bi=k;}}' +
    'float t=h(bi+1.3);vec3 pb=t<.55?vec3(.22,.23,.25):t<.8?vec3(.42,.43,.44):vec3(.84,.83,.79);pb=mix(vec3(.50,.50,.49),pb,smoothstep(.42,.25,bd));c=mix(vec3(.46,.462,.465),pb,smoothstep(1.1,.35,max(fwidth(p.x),fwidth(p.y)))*.9);c*=mix(.72,1.,smoothstep(0.,.5,max(vP.x-2.92,vP.z-.12)));o=vec4(ex(c),1.);return;}' +
    'if(m>3.5&&m<4.5){float d=max(dot(n,normalize(vec3(.35,.8,.6))),0.);o=vec4(ex(c*(.78+.3*d)),1.);return;}' +
    // 13 天空 14 對街窗戶（晚上會亮） 15 馬路（下雨會反光）
    'if(m>12.5&&m<13.5){vec3 d=normalize(vP-uE);float e=clamp(d.y*2.6,0.,1.);c=mix(uS0,uS1,pow(e,.7));vec2 q=vec2(d.x*7.+uT*.012,d.y*16.);float cl=ns(q)*.55+ns(q*2.1+4.)*.3+ns(q*4.3)*.15;' +
    'c=mix(c,mix(uS0,vec3(1.),.55)*(1.-uNt*.72),smoothstep(.72-uCl*.5,.95-uCl*.35,cl)*(.35+.5*uCl));vec2 st=floor(d.xy*260.);c+=vec3(.9)*step(.9975,h(st))*uNt*(1.-uCl)*(.6+.4*sin(uT*2.+h(st+1.)*40.));' +
    'float mo=length(d.xy-vec2(-.16,.155));c+=uNt*(1.-uCl*.85)*(vec3(1.,.95,.80)*(smoothstep(.034,.030,mo)*.8+.22*exp(-mo*16.)));o=vec4(c,1.);return;}' +
    'if(m>13.5&&m<14.5){float t=h(floor(vP.xy*vec2(.62,.7))+3.);o=vec4(mix(c*uO,vec3(1.,.80,.50)*(.65+.35*t),uNt*step(.45,t)),1.);return;}' +
    'if(m>15.5){vec3 v=normalize(uE-vP);float r=1.-max(dot(n,v),0.);o=vec4(c*(.90+.13*n.y+.07*dot(n,v))*vec3(1.02,1.,.975)+vec3(.05,.042,.034)*r*r,1.);return;}' +
    'if(m>14.5){float w=uWet*(.35+.65*smoothstep(.35,.7,ns(vP.xz*vec2(.8,1.6))));c=ex(c)*(1.-.38*uWet);c=mix(c,uS0*.85+vec3(1.,.75,.45)*uNt*.16,w*.55);o=vec4(c,1.);return;}' +
    // 燈的位置跟天花板上看得到的燈具一致：兩條軌道，每 1.2m 一盞，三盞裡一盞是長條燈
    'vec3 l=vec3(0.);float hi=0.,pool=0.;for(int j=0;j<2;j++){float sx=j==0?-1.:1.,z0=j==0?-1.2:-1.8;float k=floor((z0-vP.z)/1.2+.5);for(int i=-2;i<=2;i++){float id=k+float(i);float lz=z0-id*1.2;if(id<0.||lz<-uL+.8)continue;' +
    'float bar=abs(mod(id,3.)-1.)<.5?1.:0.;float du=vP.z-lz;float wt=1.-smoothstep(1.7,2.5,abs(du));vec3 q=vec3(sx*1.45,2.5,lz)-vP;float d2=dot(q,q);q=normalize(q);' +
    'l+=wt*mix(vec3(1.,.93,.82),vec3(1.,.98,.95),bar)*(max(dot(n,q),0.)*mix(.14,.27,bar)+.02)/(1.+.3*d2);hi+=wt*pow(max(dot(reflect(-v,n),q),0.),mix(70.,26.,bar))*mix(1.,.8,bar)/(1.+.04*d2);' +
    'if(bar<.5){float r=2.52-vP.y;if(n.x*sx<-.5&&abs(vP.x)>2.3)pool+=exp(-du*du/(.018+.085*r*r))*smoothstep(.02,.3,r)*exp(-r*.95)*1.5;if(n.y>.5&&vP.y<.05){vec2 g=vec2(vP.x-sx*1.75,du);pool+=.34*exp(-dot(g,g)/.34);}}' +
    'else if(n.y>.5&&vP.y<.05){vec2 g=vec2(vP.x-sx*1.45,du*.6);pool+=.2*exp(-dot(g,g)/.45);}}}' +
    'if(n.z>.5&&vP.z<-uL+.1){float r=2.6-vP.y,g=abs(vP.x)-1.45;pool+=exp(-g*g/(.03+.12*r*r))*smoothstep(.02,.3,r)*exp(-r*.8)*1.2;}l+=vec3(1.,.9,.74)*pool*.46;l+=uO*.10*exp(min(vP.z,0.)*.5);' +
    'vec3 a=mix(vec3(.57,.553,.53),vec3(.79,.772,.745),n.y*.5+.5);' +
    'if(n.y<-.9&&vP.y>2.7){float e=min(abs(vP.x-1.45),abs(vP.x+1.45));l=vec3(.24,.235,.225)+vec3(1.,.95,.86)*.2*exp(-e*e*5.);}' +
    'float ao=1.;if(m>.5&&m<2.5){float e=2.8-abs(vP.x);if(n.y>.5)ao=mix(.72,1.,smoothstep(0.,.9,e));else ao=mix(.8,1.,smoothstep(0.,.5,vP.y))*mix(.9,1.,smoothstep(0.,.3,2.75-vP.y));}' +
    'c*=(a+l)*ao;c+=vec3(1.,.97,.9)*hi*sp;c=mix(c,vec3(.93,.92,.89),smoothstep(9.,30.,length(uE-vP))*.55);c=mix(c,.82+.18*(1.-exp(-(c-.82)/.18)),step(.82,c));o=vec4(c,1.);}';
  var VQ = '#version 300 es\nin vec2 aQ;uniform mat4 uVP;uniform vec3 uC,uR,uU,uN;uniform float uS;out vec2 vT;out float vX;void main(){vT=vec2(aQ.x*.5+.5,.5-aQ.y*.5);float d=(1.-aQ.y)*.5;vec3 p=uC+uR*aQ.x+uU*aQ.y+(uR*.6+uN*.12)*uS*d*d;vX=p.x;gl_Position=uVP*vec4(p,1.);}';
  var FQ = '#version 300 es\nprecision mediump float;in vec2 vT;in float vX;uniform sampler2D uX;uniform highp float uM;uniform float uB;out vec4 o;void main(){if(vX<uM)discard;vec4 t=texture(uX,vT);if(t.a<.02)discard;o=vec4(t.rgb*uB,t.a);}';

  // 雨絲
  var FR = '#version 300 es\nprecision highp float;in vec2 vT;in float vX;uniform float uB,uT;uniform vec3 uK;out vec4 o;float h(float n){return fract(sin(n*91.7)*4375.85);}' +
    'void main(){float a=0.;for(int k=0;k<2;k++){float n=uK.x*(1.+float(k)*.7);float x=(vT.x+vT.y*uK.y)*n+float(k)*13.;float i=floor(x),f=fract(x);float s=1.5+h(i)*1.1;float y=fract(vT.y*uK.z-uT*s-h(i+5.)*9.);float on=step(h(i+floor(vT.y*uK.z-uT*s-h(i+5.)*9.)*3.1),.5);a+=on*smoothstep(.0,.35,abs(.5-f)<.045?1.:0.)*smoothstep(0.,.2,y)*smoothstep(.26,.2,y)*(k==0?1.:.6);}a*=uB*smoothstep(0.,.06,vT.y);o=vec4(vec3(.86,.91,.97)*a,a);}';
  function prog(v, f, attrs) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (a) {
      var s = gl.createShader(a[0]); gl.shaderSource(s, a[1]); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    });
    attrs.forEach(function (n, i) { gl.bindAttribLocation(p, i, n); });
    gl.linkProgram(p);
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (var i = 0; i < n; i++) { var q = gl.getActiveUniform(p, i).name; u[q] = gl.getUniformLocation(p, q); }
    return { p: p, u: u };
  }
  function makeTex(src) {
    var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    var ex = gl.getExtension('EXT_texture_filter_anisotropic');
    if (ex) gl.texParameterf(gl.TEXTURE_2D, ex.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    return t;
  }
  function initGL() {
    gl = canvas.getContext('webgl2', { antialias: true, alpha: false, stencil: true, powerPreference: 'low-power' });
    if (!gl) return false;
    setupGL();
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; });
    canvas.addEventListener('webglcontextrestored', function () { setupGL(); sig = ''; build(); if (active) start(); });
    return true;
  }
  function setupGL() { texHalo = null;
    pMain = prog(VS, FS, ['aP', 'aN', 'aC']); pCard = prog(VQ, FQ, ['aQ']); pRain = prog(VQ, FR, ['aQ']);
    scene = { vao: gl.createVertexArray(), buf: gl.createBuffer(), n: 0, qv: gl.createVertexArray(), qb: gl.createBuffer() };
    gl.bindVertexArray(scene.qv); gl.bindBuffer(gl.ARRAY_BUFFER, scene.qb);
    // 直向切細一點，衣服晃動才會有弧度
    var q = [], N = 6; for (var i = 0; i <= N; i++) { var y = 1 - 2 * i / N; q.push(-1, y, 1, y); }
    scene.qn = q.length / 2;
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(q), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    texShadow = makeTex(cv(64, 64, function (c) {
      var im = c.createImageData(64, 64);
      for (var y = 0; y < 64; y++) for (var x = 0; x < 64; x++) {
        var a = Math.min(1, Math.min(x, 63 - x) / 18), b = Math.min(1, Math.min(y, 63 - y) / 18);
        a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
        var k = (y * 64 + x) * 4; im.data[k] = 60; im.data[k + 1] = 42; im.data[k + 2] = 26; im.data[k + 3] = 100 * a * b;
      }
      c.putImageData(im, 0, 0);
    }));
    texBulb = ['255,120,96', '255,214,130', '150,226,160'].map(function (k) { return makeTex(cv(64, 64, function (c) { var g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,250,238,.95)'); g.addColorStop(0.16, 'rgba(' + k + ',.6)'); g.addColorStop(0.5, 'rgba(' + k + ',.13)'); g.addColorStop(1, 'rgba(' + k + ',0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); })); });
    texGlow = makeTex(cv(128, 128, function (c) { var g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,246,226,.95)'); g.addColorStop(0.12, 'rgba(255,240,212,.5)'); g.addColorStop(0.4, 'rgba(255,232,196,.14)'); g.addColorStop(1, 'rgba(255,232,196,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }));
    texSheen = makeTex(cv(64, 64, function (c) { var g = c.createLinearGradient(0, 0, 64, 64); g.addColorStop(0, 'rgba(240,246,244,.16)'); g.addColorStop(0.5, 'rgba(240,246,244,.05)'); g.addColorStop(0.55, 'rgba(240,246,244,.12)'); g.addColorStop(1, 'rgba(240,246,244,.05)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }));
    texHold = makeTex(cardCanvas(null, null, false));
  }
  function cv(w, h, fn) { var c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  var FONT = '-apple-system,"PingFang TC","Microsoft JhengHei",sans-serif';

  // 一張商品卡：掛在衣架上（牆面）或相框（桌上配件）
  function cardCanvas(img, p, table, k) {
    var w = 320, h = table ? 400 : 512, top = table ? 0 : 76;
    k = k || 1; return cv(w * k, h * k, function (c) {
      c.scale(k, k); if (!table) {
        c.strokeStyle = '#A9ABAB'; c.lineWidth = 5; c.lineCap = 'round'; c.lineJoin = 'round';
        c.beginPath(); c.arc(160, 17, 13, Math.PI * 0.95, Math.PI * 2.4); c.quadraticCurveTo(160, 34, 160, 42); c.stroke();
        c.strokeStyle = '#D9AE7C'; c.lineWidth = 13;
        c.beginPath(); c.moveTo(26, 76); c.quadraticCurveTo(110, 52, 160, 42); c.quadraticCurveTo(210, 52, 294, 76); c.stroke();
      }
      var m = table ? 4 : 6, b = table ? 14 : 7;
      c.fillStyle = table ? '#A07C52' : '#FFFDFA'; rr(c, m, top + 2, w - m * 2, h - top - 6, table ? 6 : 10); c.fill();
      var x = m + b, y = top + 2 + b, iw = w - 2 * x, ih = h - 4 - b - y;
      c.save(); rr(c, x, y, iw, ih, 5); c.clip(); c.fillStyle = '#EADBC6'; c.fillRect(x, y, iw, ih);
      if (img) { var s = Math.max(iw / img.width, ih / img.height), dw = img.width * s, dh = img.height * s; c.drawImage(img, x + (iw - dw) / 2, y + (ih - dh) * 0.4, dw, dh); }
      c.restore();
      if (p) {
        c.font = '600 25px ' + FONT; var t = '$' + priceOf(p), tw = c.measureText(t).width + 26;
        c.fillStyle = '#FFFDFA'; rr(c, w - x - tw - 7, h - b - 53, tw, 40, 9); c.fill();
        c.fillStyle = '#6E5535'; c.textBaseline = 'middle'; c.fillText(t, w - x - tw + 6, h - b - 32);
        if (p.preorder) { c.font = '600 21px ' + FONT; c.fillStyle = '#6E5535'; rr(c, x + 8, y + 8, 58, 36, 8); c.fill(); c.fillStyle = '#FFFDFA'; c.fillText('預購', x + 16, y + 27); }
      }
    });
  }
  // ── 模型 ──────────────────────────────────────────────────
  var V;
  function hex(s) { var n = parseInt(s.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
  function vert(p, n, c, m) { V.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], m); }
  function quad(a, b, c, d, n, col, m) { col = hex(col); m = m || 0;[a, b, c, a, c, d].forEach(function (p) { vert(p, n, col, m); }); }
  function box(x, y, z, sx, sy, sz, col, m) { // x,z 中心，y 底部
    var a = x - sx / 2, b = x + sx / 2, c = y, d = y + sy, e = z - sz / 2, f = z + sz / 2;
    quad([a, d, f], [b, d, f], [b, d, e], [a, d, e], [0, 1, 0], col, m); quad([a, c, e], [b, c, e], [b, c, f], [a, c, f], [0, -1, 0], col, m);
    quad([a, c, f], [b, c, f], [b, d, f], [a, d, f], [0, 0, 1], col, m); quad([b, c, e], [a, c, e], [a, d, e], [b, d, e], [0, 0, -1], col, m);
    quad([b, c, f], [b, c, e], [b, d, e], [b, d, f], [1, 0, 0], col, m); quad([a, c, e], [a, c, f], [a, d, f], [a, d, e], [-1, 0, 0], col, m);
  }
  function lathe(x, z, prof, col, m, seg) { // prof: [[半徑,高]...]
    seg = seg || 18; col = hex(col);
    for (var i = 0; i < prof.length - 1; i++) {
      var A = prof[i], B = prof[i + 1], dr = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dr, dy) || 1, nr = dy / l, ny = -dr / l;
      for (var k = 0; k < seg; k++) {
        var t0 = k / seg * 6.28319, t1 = (k + 1) / seg * 6.28319, c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
        var p = [[x + A[0] * c0, A[1], z + A[0] * s0], [x + A[0] * c1, A[1], z + A[0] * s1], [x + B[0] * c1, B[1], z + B[0] * s1], [x + B[0] * c0, B[1], z + B[0] * s0]];
        var n0 = [nr * c0, ny, nr * s0], n1 = [nr * c1, ny, nr * s1];
        [[0, n0], [1, n1], [2, n1], [0, n0], [2, n1], [3, n0]].forEach(function (q) { vert(p[q[0]], q[1], col, m || 0); });
      }
    }
  }
  function ball(x, y, z, r, col, m, sy) {
    var pr = []; for (var i = 0; i <= 8; i++) { var a = -Math.PI / 2 + Math.PI * i / 8; pr.push([Math.cos(a) * r, y + Math.sin(a) * r * (sy || 1)]); }
    lathe(x, z, pr, col, m, 14);
  }
  function leaf(x, y, z, ang, len, up, wd, col) {
    var dx = Math.cos(ang), dz = Math.sin(ang), px = -dz * wd, pz = dx * wd, m = [x + dx * len * 0.5, y + up, z + dz * len * 0.5], t = [x + dx * len, y + up * 0.75, z + dz * len], o = [x, y, z], c = hex(col);
    var n = [-dx * 0.3, 0.9, -dz * 0.3], a = [m[0] + px, m[1], m[2] + pz], b = [m[0] - px, m[1], m[2] - pz];
    [o, a, t, o, t, b].forEach(function (p) { vert(p, n, c, 0); });
  }
  // 價格跟官網一致：整件預購顯示折後的預購價
  function priceOf(p) { return p.preorder === true && typeof preorderPriceOf === 'function' ? preorderPriceOf(p) : p.price; }
  function onShelf() {
    var list = []; try { list = allProducts || []; } catch (e) { }
    return list.filter(function (p) {
      return p.onlineShop && p.images && p.images.length && ((p.stock || 0) > 0 || (typeof hasAnyPreorder === 'function' ? hasAnyPreorder(p) : p.preorder));
    });
  }

  // ── 照實體店擺設 ───────────────────────────────────────────
  // 座標：站在大窗往店裡看，-z 往裡面；左邊 x=-HW（褲架、洞洞板、大鏡、灰磚），右邊 x=+HW（鐵花門、更衣室、美甲桌）
  function tube(a, b, r, col) {
    var d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]); d = d.map(function (v) { return v / l; });
    var s = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], p = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]], pl = Math.hypot(p[0], p[1], p[2]); p = p.map(function (v) { return v / pl; });
    var q = [d[1] * p[2] - d[2] * p[1], d[2] * p[0] - d[0] * p[2], d[0] * p[1] - d[1] * p[0]]; col = hex(col);
    for (var k = 0; k < 8; k++) {
      var N = [k, k + 1].map(function (j) { var t = j / 8 * 6.28319; return [0, 1, 2].map(function (i) { return p[i] * Math.cos(t) + q[i] * Math.sin(t); }); });
      [[0, a], [1, a], [1, b], [0, a], [1, b], [0, b]].forEach(function (e) { var n = N[e[0]]; vert([e[1][0] + n[0] * r, e[1][1] + n[1] * r, e[1][2] + n[2] * r], n, col, 0); });
    }
  }
  function pic(tex, c, n, hw, hh) { signs.push({ tex: tex, c: c, n: n, r: [n[2] * hw, 0, -n[0] * hw], u: [0, hh, 0] }); }
  function shade(x, z, rx, rz, y) { shadows.push({ c: [x, y || 0.012, z], r: [rx, 0, 0], u: [0, 0, rz] }); }
  function cloth(ax, az, bx, bz, y0, y1, waves, amp, col, nx, nz) { // 有皺褶的布簾
    var N = waves * 8, c = hex(col), L2 = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / L2, tz = (bz - az) / L2;
    var f = function (j) { var u = j / N, s = Math.sin(u * waves * 6.28319), g = Math.cos(u * waves * 6.28319); return { p: [ax + (bx - ax) * u + nx * amp * s, az + (bz - az) * u + nz * amp * s], n: [nx - tx * g * 0.85, 0, nz - tz * g * 0.85], c: c.map(function (v) { return v * (0.9 + 0.1 * s); }) }; };
    for (var i = 0; i < N; i++) { var A = f(i), B = f(i + 1);[[A, y0], [B, y0], [B, y1], [A, y0], [B, y1], [A, y1]].forEach(function (q) { vert([q[0].p[0], q[1], q[0].p[1]], q[0].n, q[0].c, 0); }); }
  }
  function oval(x, z, prof, sz, col) { // 扁的圓柱（人台、衣身）
    var i0 = V.length; lathe(0, 0, prof, col, 0, 20); for (var i = i0; i < V.length; i += 10) { V[i] += x; V[i + 2] = V[i + 2] * sz + z; }
  }
  function mannequin(x, z, look) {
    box(x, 0, z, 0.34, 0.04, 0.34, '#C08F55'); tube([x, 0.04, z], [x, 0.9, z], 0.018, '#C08F55');
    var skin = '#EFE6D8';
    oval(x, z, [[0.05, 1.5], [0.052, 1.58]], 1, skin); ball(x, 1.61, z, 0.045, '#C99A5C'); tube([x, 1.63, z], [x, 1.69, z], 0.013, '#C99A5C');
    var top = [[0.17, 0.98], [0.15, 1.05], [0.125, 1.15], [0.155, 1.3], [0.175, 1.4], [0.1, 1.49], [0.05, 1.51]];
    oval(x, z, top, 0.62, look === 'dress' ? '#F3EFE8' : '#F6F4F0');
    [-1, 1].forEach(function (d) { tube([x + d * 0.17, 1.41, z], [x + d * 0.225, 0.95, z + 0.01], 0.034, look === 'dress' ? '#F3EFE8' : '#F6F4F0'); });
    if (look === 'dress') oval(x, z, [[0.24, 0.5], [0.19, 0.95], [0.14, 1.15], [0.165, 1.34]], 0.68, '#6E6C6B');
    else { oval(x, z, [[0.18, 0.86], [0.165, 1.03]], 0.66, '#33292A');[-1, 1].forEach(function (d) { oval(x + d * 0.085, z, [[0.1, 0.24], [0.07, 0.5], [0.088, 0.9]], 0.9, '#33292A'); }); }
    shade(x, z, 0.32, 0.32);
  }
  // 衣架：f 從 a 到 b 的橫桿；out 為面向客人的方向
  function rackWood(a, b, y, bays) {
    var along = a[0] === b[0] ? 2 : 0, len = Math.abs(b[along ? 1 : 0] - a[along ? 1 : 0]), cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2;
    box(cx, 0.01, cz, along ? 0.36 : len + 0.2, 0.05, along ? len + 0.2 : 0.36, '#C39459', 7);
    for (var i = 0; i <= bays; i++) { var t = i / bays; box(a[0] + (b[0] - a[0]) * t, 0.05, a[1] + (b[1] - a[1]) * t, 0.065, y + 0.05, 0.065, '#CFA066', 7); }
    tube([a[0], y, a[1]], [b[0], y, b[1]], 0.013, '#C9C9C6'); shade(cx, cz, along ? 0.42 : len / 2 + 0.3, along ? len / 2 + 0.3 : 0.42);
  }
  function rackPipe(x, z0, z1, y, col) { // 白色／灰藍圓管衣架（沿 z）
    tube([x, y, z0 - 0.06], [x, y, z1 + 0.06], 0.015, col);
    [[z0, -1], [z1, 1]].forEach(function (e) {
      var z = e[0], i = e[1]; tube([x, y, z + i * 0.06], [x, y - 0.06, z], 0.017, col); tube([x, y - 0.06, z], [x, 0.2, z], 0.017, col);
      [-1, 1].forEach(function (d) { tube([x, 0.2, z], [x + d * 0.17, 0.17, z], 0.015, col); tube([x + d * 0.17, 0.17, z], [x + d * 0.24, 0.0, z], 0.015, col); });
    });
    [-1, 1].forEach(function (d) { tube([x + d * 0.15, 0.18, z0], [x + d * 0.15, 0.18, z1], 0.01, col); }); shade(x, (z0 + z1) / 2, 0.4, (z0 - z1) / 2 + 0.2);
  }
  // 衣服斜斜掛，像真的衣架一件疊一件
  function hang(items, a, b, y, out, tilt, zone, max, pair) {
    var n = items.length; if (!n) return; var A = 0.56, nn = [out[0] * Math.cos(A) + tilt[0] * Math.sin(A), 0, out[2] * Math.cos(A) + tilt[2] * Math.sin(A)];
    var len = Math.hypot(b[0] - a[0], b[1] - a[1]), sp = Math.min(0.42, (len - 0.3) / Math.max(1, (max || n) - 1)), st = (len - sp * ((max || n) - 1)) / 2;
var ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, rv = ux * out[2] - uz * out[0] < 0; // rv：從客人看過去是由右往左排
    var R = { a: rv ? b : a, d: rv ? [-ux, 0, -uz] : [ux, 0, uz], o: out, len: len, x: [], cards: [], open: 0, P: 0, T: 0, hold: false }; R.base = R.d[0] * tilt[0] + R.d[2] * tilt[2] > 0 ? A : -A; runs.push(R);
    for (var j = 0; j < n; j++) { // 依客人看到的左到右排，往左滑就是翻到右邊那件
      var i = rv ? n - 1 - j : j, t = (st + sp * i) / len; addCard(items[i], [a[0] + (b[0] - a[0]) * t, y - 0.362, a[1] + (b[1] - a[1]) * t], nn, out, 0.24, 0.384, false, zone);
      var c = cards[cards.length - 1]; c.pair = i < (pair || 0); c.run = R; c.k = j; c.sw = 0; c.lv = 0; R.cards.push(c); R.x.push(rv ? len - (st + sp * i) : st + sp * i);
    }
  }

  // ── 明德街實景：照店門口拍的照片蓋的（車子不放）─────────────────
  // 牆面用手繪圖，單位是公尺；另外一張只畫會亮的地方，天黑才疊上去
  var nightPics = [];
  function plane(w, h, Q, c, n, fn, lit, front) { // c 中心 n 朝向；fn(筆, 是否夜晚)
    var L1 = Math.hypot(n[0], n[2]), nx = n[0] / L1, nz = n[2] / L1, R = [nz * w / 2, 0, -nx * w / 2], U = [0, h / 2, 0];
    [0, 1].forEach(function (z) {
      if (z && !lit) return; var q = z ? Q / 2 : Q, tex = makeTex(cv(Math.round(w * q), Math.round(h * q), function (g) {
        g.scale(q, q); fn({ g: g, r: function (x, y, a, b, col) { g.fillStyle = col; g.fillRect(x, h - y - b, a, b); }, t: function (str, x, y, size, col, font) { g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 ' + size + 'px ' + (font || '"PingFang TC","Noto Sans TC",sans-serif'); g.fillText(str, x, h - y); }, h: h, w: w }, z);
      }));
      if (z) nightPics.push({ tex: tex, c: [c[0] + nx * 0.012, c[1], c[2] + nz * 0.012], r: R, u: U, f: front }); else signs.push({ tex: tex, c: c, n: [nx, 0, nz], r: R, u: U, out: 1 });
    });
  }
  function rn(i) { var v = Math.sin(i * 127.1 + 3.7) * 43758.5; return v - Math.floor(v); }
  function tiles(p, x, y, w, h, tw, th, base, dark) { // 二丁掛、石磚
    p.r(x, y, w, h, base); for (var j = 0; j * th < h; j++) for (var k = 0; k * tw < w + tw; k++) { var v = rn(j * 91 + k * 7 + x), X = Math.max(x, x + k * tw - (j % 2) * tw / 2), X2 = Math.min(x + w, x + (k + 1) * tw - (j % 2) * tw / 2 - th * 0.1), hh = Math.min(th * 0.88, h - j * th); if (X2 > X) p.r(X, y + j * th, X2 - X, hh, v > 0.5 ? 'rgba(255,255,255,' + (v - 0.5) * dark + ')' : 'rgba(80,60,40,' + (0.5 - v) * dark + ')'); }
  }
  function band(p, x, y, w, h) { p.r(x, y, w, h, '#8F8D88'); p.r(x, y + h * 0.82, w, h * 0.18, '#ABA9A3'); p.r(x, y, w, h * 0.2, '#6F6D69'); for (var k = 0; k < w * 26; k++) p.r(x + rn(k) * w, y + rn(k + 99) * h, 0.025, 0.02, k % 2 ? 'rgba(255,255,255,.18)' : 'rgba(40,38,36,.2)'); }
  function shutter(p, x, y, w, h, col) { p.r(x, y, w, h, col); for (var j = 0; j * 0.095 < h; j++) { p.r(x, y + j * 0.095, w, 0.022, 'rgba(60,50,38,.30)'); p.r(x, y + j * 0.095 + 0.055, w, 0.02, 'rgba(255,255,255,.22)'); } p.r(x, y, w, 0.42, 'rgba(70,58,44,.22)'); p.r(x, y + h - 0.12, w, 0.12, 'rgba(40,34,28,.28)'); }
  function pane(p, z, x, y, w, h, on, col) { // 鋁窗：上面透亮、下面深色
    var g = p.g, T = p.h - y - h; if (z) { if (!on) return; var a = g.createLinearGradient(0, T, 0, T + h); a.addColorStop(0, '#FFE3AE'); a.addColorStop(1, '#B77E45'); g.fillStyle = a; g.fillRect(x, T, w, h); p.r(x + w / 2 - 0.025, y, 0.05, h, '#1a120a'); return; }
    p.r(x - 0.06, y - 0.06, w + 0.12, h + 0.12, '#3E3B38'); var b = g.createLinearGradient(x, T, x + w * 0.5, T + h); b.addColorStop(0, '#4C5A5A'); b.addColorStop(0.45, '#6E8A88'); b.addColorStop(1, col || '#8FC4BC'); g.fillStyle = b; g.fillRect(x, T, w, h); p.r(x, y, w, h * 0.34, 'rgba(160,222,212,.45)'); p.r(x + w / 2 - 0.03, y, 0.06, h, '#3E3B38'); p.r(x, y + h * 0.34, w, 0.04, '#3E3B38');
  }
  function grille(p, x, y, w, h) { var g = p.g, k; g.strokeStyle = '#2F2B28'; g.lineWidth = 0.026; for (k = 0; k * 0.13 <= w; k++) { g.beginPath(); g.moveTo(x + k * 0.13, p.h - y); g.lineTo(x + k * 0.13, p.h - y - h); g.stroke(); } [0, 0.45, 0.8, 1].forEach(function (u) { g.beginPath(); g.moveTo(x, p.h - y - h * u); g.lineTo(x + w, p.h - y - h * u); g.stroke(); }); g.lineWidth = 0.02; for (k = 0; k * 0.4 < w - 0.3; k++) { g.beginPath(); g.arc(x + 0.2 + k * 0.4, p.h - y - h * 0.62, 0.13, 0, 5); g.stroke(); g.beginPath(); g.arc(x + 0.34 + k * 0.4, p.h - y - h * 0.9, 0.09, 1, 6); g.stroke(); } }
  function aircon(p, x, y, w) { var h = w * 0.72, g = p.g; p.r(x, y - 0.05, w, 0.05, '#4A4744'); p.r(x, y, w, h, '#E6E4DE'); p.r(x, y, w, 0.03, '#B9B6AF'); g.fillStyle = '#8D8F8E'; g.beginPath(); g.arc(x + w * 0.4, p.h - y - h / 2, h * 0.38, 0, 6.3); g.fill(); g.strokeStyle = '#E6E4DE'; g.lineWidth = 0.014; [0.12, 0.22, 0.32].forEach(function (u) { g.beginPath(); g.arc(x + w * 0.4, p.h - y - h / 2, h * u, 0, 6.3); g.stroke(); }); }
  function pipe(a, b, r, col) { var i = V.length; tube(a, b, r, col); for (; i < V.length; i += 10) V[i + 9] = 4; }
  function wire(a, b, sag) { for (var k = 0; k < 6; k++) { var f = function (u) { return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u]; }; pipe(f(k / 6), f((k + 1) / 6), 0.014, '#4A4C4E'); } }
  function pot(x, z, r, h, col, leafs, k) { lathe(x, z, [[r * 0.72, 0], [r, h], [r * 0.86, h], [0, h - 0.02]], col, 4, 12); for (var i = 0; i < k; i++) { var a = i * 2.4, q = Math.sqrt(i / k) * r * 1.15; ball(x + Math.cos(a) * q, h + 0.1 + (i % 3) * 0.07, z + Math.sin(a) * q, r * 0.48, leafs[i % leafs.length], 4, 0.85); } }
  function street(ev) {
    var i, k, TILE = '#D9C3A0', GR = ['#6F9A3E', '#86AE4A', '#5E8636'];
    // ── 對面：米色二丁掛三層樓，灰石飾帶、鐵捲門、轉角 ──
    var X0 = -0.5, BW = 15, BH = 9.5, zf = 9.2, x1 = X0 + BW;
    box(X0 + BW / 2, 0, zf + 3.52, BW, BH, 7, '#CDB896', 4); box(X0 - 0.6, 0, zf + 4.2, 1.2, BH, 5.8, '#CDB896', 4);
    var upper = function (p, z, x, w) { // 兩層樓的牆、飾帶、簷口
      if (z) return; tiles(p, x, 3.1, w, 5.2, 0.24, 0.07, TILE, 0.16); [3.12, 4.12, 5.86, 6.72, 8.36].forEach(function (y, a) { band(p, x, y, w, a === 4 ? 0.12 : 0.24); }); p.r(x, 8.48, w, 1.02, '#D8D0C1'); p.r(x, 9.12, w, 0.1, 'rgba(90,80,66,.35)'); p.r(x, 9.22, w, 0.28, '#C5BCAB'); for (var q = 0; q * 0.62 < w - 0.3; q++) p.r(x + 0.2 + q * 0.62, 8.62, 0.26, 0.24, '#8F8D88');
      for (q = 0; q < w * 3; q++) p.r(x + rn(q + 5) * w, 8.5 + rn(q) * 0.5, 0.05, 0.3 + rn(q + 9) * 0.3, 'rgba(90,80,66,.10)');
    };
    plane(BW, BH, 88, [X0 + BW / 2, BH / 2, zf], [0, 0, -1], function (p, z) {
      upper(p, z, 0, BW); if (!z) { tiles(p, 0, 0, BW, 3.12, 0.3, 0.1, '#D6C3A2', 0.22); p.r(0, 0, BW, 0.12, '#A79F92'); }
      // 由右到左：美髮店、大門、兩個車庫鐵門…
      var s1 = [[11.35, 3.05], [5.35, 4.3], [0.45, 4.4]]; if (!z) s1.forEach(function (q) { p.r(q[0] - 0.06, 0.1, q[1] + 0.12, 2.86, '#8A7F6E'); shutter(p, q[0], 0.1, q[1], 2.78, '#D8CCAE'); });
      if (!z) { p.r(9.85, 0.1, 1.2, 2.86, '#3A2A2C'); p.r(9.97, 2.25, 0.96, 0.6, '#7D8A88'); p.r(9.97, 0.18, 0.96, 1.98, '#4A3437'); p.g.strokeStyle = '#8D7A70'; p.g.lineWidth = 0.025; for (k = 0; k < 5; k++) { p.g.beginPath(); p.g.arc(10.0, p.h - 0.35, 0.35 + k * 0.17, -1.5, -0.1); p.g.stroke(); } [[9.68, 2.2], [4.98, 2.2], [11.12, 2.2]].forEach(function (q) { p.r(q[0], q[1], 0.17, 0.13, '#3D4A58'); p.r(q[0] + 0.02, 1.55, 0.13, 0.2, '#5B6A72'); p.r(q[0] + 0.02, 1.25, 0.13, 0.2, '#5B6A72'); }); }
      // 招牌
      if (!z) p.r(11.1, 2.62, 3.9, 0.56, '#1D1B1C'); p.t('髮型 · 彩妝', 13.2, 2.9, 0.34, z ? '#FFF4DF' : '#F6F2EA'); if (!z) { p.g.fillStyle = '#C8323C'; p.g.beginPath(); p.g.arc(11.6, p.h - 2.9, 0.15, 0, 6.3); p.g.fill(); }
      [4.44, 7.02].forEach(function (y, fl) {
        [[0.6, 1.8], [11.75, 0.95], [13.0, 1.35]].forEach(function (q, a) { pane(p, z, q[0], y, q[1], 1.3, (a + fl) % 2 === 0); });
        if (!z) { p.r(3.9, y - 0.06, 6.9, 1.42, '#B49C78'); } pane(p, z, 4.5, y + 0.02, 1.6, 1.24, fl === 0, '#7FA39C'); pane(p, z, 8.0, y + 0.02, 1.7, 1.24, fl === 1, '#7FA39C');
        if (!z) { aircon(p, 2.75, y + 0.3, 0.7); aircon(p, 9.9, y + 0.1, 0.62); for (k = 0; k < 16; k++) { p.g.fillStyle = GR[k % 3]; p.g.beginPath(); p.g.arc(5.0 + rn(k + fl) * 1.6, p.h - y - 0.1 - rn(k + 30) * 0.25, 0.1, 0, 6.3); p.g.fill(); } p.r(7.05, y - 0.06, 0.2, 1.42, TILE); grille(p, 3.95, y - 0.02, 3.05, 1.34); grille(p, 7.3, y - 0.02, 3.4, 1.34); }
      });
    }, 1);
    plane(1.7, BH, 88, [X0 - 0.6, BH / 2, zf + 0.6], [-1, 0, -1], function (p, z) { upper(p, z, 0, 1.7); if (!z) { tiles(p, 0, 0, 1.7, 3.12, 0.3, 0.1, '#D6C3A2', 0.22); p.r(0.3, 0.1, 1.15, 2.5, '#2F2D2C'); p.r(0, 2.62, 1.7, 0.56, '#1D1B1C'); } pane(p, z, 0.42, 0.25, 0.9, 2.15, 1); p.t('髮型 · 彩妝', 0.85, 2.9, 0.25, z ? '#FFF4DF' : '#F6F2EA'); pane(p, z, 0.4, 4.44, 0.9, 1.3, 1); pane(p, z, 0.4, 7.02, 0.9, 1.3, 0); }, 1);
    // 突出的飾帶、簷口、直立招牌
    [[4.12, 0.24, 0.2], [6.72, 0.24, 0.2], [9.2, 0.32, 0.34]].forEach(function (q) { var o = q[2], c = q[0] > 9 ? '#CFC7B7' : '#9A9893'; box(X0 + BW / 2, q[0], zf - o / 2, BW, q[1], o, c, 4); var A = [X0, zf - o], B = [X0 - 1.2 - o * 0.7, zf + 1.2 - o * 0.3]; quad([A[0], q[0], A[1]], [B[0], q[0], B[1]], [B[0], q[0] + q[1], B[1]], [A[0], q[0] + q[1], A[1]], [-0.7, 0, -0.7], c, 4); quad([X0, q[0], zf], [B[0], q[0], B[1]], [B[0], q[0], B[1]], [A[0], q[0], A[1]], [0, -1, 0], '#85827C', 4); });
    box(X0 + 3.85, 3.3, zf - 0.55, 0.14, 2.9, 0.62, '#232021', 4); [-1, 1].forEach(function (d) { plane(0.6, 2.8, 100, [X0 + 3.85 + d * 0.078, 4.75, zf - 0.55], [d, 0, 0], function (p, z) { if (!z) p.r(0, 0, 0.6, 2.8, '#232021'); '髮型彩妝'.split('').forEach(function (t, a) { p.t(t, 0.3, 2.3 - a * 0.6, 0.42, a === 0 ? '#E06A6E' : '#F6F2EA'); }); }); });
    // 人行道、盆栽、三角錐
    box(X0 + BW / 2 + 2, -0.06, 8.7, BW + 5, 0.07, 1.05, '#B9B1A5', 4); quad([X0 - 0.5, 0.01, 8.18], [X0 - 2.4, 0.01, 8.9], [X0 - 1.3, 0.01, 10.6], [X0, 0.01, 9.2], [0, 1, 0], '#B9B1A5', 4);
    [[1.5, 8.75], [5.4, 8.7], [9.8, 8.75]].forEach(function (q) { lathe(q[0], q[1], [[0.2, 0.01], [0.21, 0.06], [0.13, 0.07], [0.085, 0.26]], '#33302E', 4, 12); lathe(q[0], q[1], [[0.125, 0.07], [0.085, 0.25]], '#E2653A', 4, 12); lathe(q[0], q[1], [[0.086, 0.25], [0.066, 0.36]], '#F2EEE6', 4, 12); lathe(q[0], q[1], [[0.066, 0.36], [0.022, 0.56], [0, 0.57]], '#E2653A', 4, 12); });
    [[-0.1, 8.95, '#B5654A', '#D9747C'], [-0.75, 9.25, '#4B6E72', '#E7A3A6'], [-1.25, 9.7, '#B5654A', '#E9C46A']].forEach(function (q) { pot(q[0], q[1], 0.16, 0.26, q[2], [GR[0], q[3], GR[1]], 8); });
    // ── 路口：電線桿、路牌、造型樹 ──
    var px = -3.05, pz = 8.75; lathe(px, pz, [[0.15, 0], [0.095, 9.4], [0, 9.42]], '#A7A298', 4, 14); lathe(px, pz, [[0.155, 0.3], [0.15, 1.6]], '#5C4A3A', 4, 14); for (k = 0; k < 5; k++) lathe(px, pz, [[0.158, 0.45 + k * 0.24], [0.157, 0.55 + k * 0.24]], '#D9A93A', 4, 14);
    [[8.8, 1.0], [8.3, 0.75], [6.6, 0.5]].forEach(function (q) { box(px, q[0], pz - 0.1, q[1] * 2, 0.08, 0.08, '#7C7972', 4); for (k = -1; k < 2; k++) lathe(px + k * q[1] * 0.85, pz - 0.1, [[0.03, q[0] + 0.08], [0.045, q[0] + 0.16], [0.03, q[0] + 0.24]], '#D8D4CB', 4, 8); }); lathe(px + 0.2, pz - 0.12, [[0.11, 4.5], [0.13, 4.55], [0.13, 4.8], [0.11, 4.86]], '#2F2E2D', 4, 12);
    [[8.96, 0.85], [8.96, 0], [8.96, -0.85], [8.46, 0.64], [8.46, -0.64]].forEach(function (q) { wire([px + 27, q[0] + 0.1, pz + 0.1], [px + q[1], q[0], pz - 0.1], 0.5); wire([px + q[1], q[0], pz - 0.1], [px - 27, q[0] + 0.1, pz + 0.1], 0.5); }); wire([px, 6.6, pz], [6.35, 6.9, 2.75], 0.35); wire([px, 6.4, pz], [6.35, 6.6, 2.75], 0.45); wire([px, 5.2, pz], [px + 27, 5.3, pz], 0.35); wire([px, 5.0, pz], [px + 27, 5.1, pz], 0.4);
    pipe([px - 0.42, 0, pz - 0.05], [px - 0.42, 3.1, pz - 0.05], 0.03, '#8E918F'); plane(1.0, 0.34, 300, [px - 0.62, 2.88, pz - 0.1], [0, 0, -1], function (p) { p.r(0, 0, 1, 0.34, '#F3F1EA'); p.r(0.015, 0.015, 0.97, 0.31, '#1F7A55'); p.t('明 德 街', 0.5, 0.215, 0.17, '#FFFFFF'); p.t('Mingde St.', 0.5, 0.075, 0.08, '#FFFFFF', 'Arial,sans-serif'); }); box(px - 0.62, 2.71, pz - 0.08, 1.0, 0.34, 0.03, '#8E918F', 4);
    box(px - 0.1, -0.06, pz - 0.2, 2.1, 0.065, 1.1, '#B9B1A5', 4); box(px - 0.1, -0.06, pz - 0.77, 2.2, 0.075, 0.06, '#B8483C', 4);
    var tree = function (x, z, y, r, n, seed) { for (var j = 0; j < n; j++) { var a = j * 2.4 + seed, q = Math.sqrt((j + 0.3) / n) * r; ball(x + Math.cos(a) * q, y + 0.13 * (1 - q / r) + rn(j + seed) * 0.05, z + Math.sin(a) * q * 0.75, 0.13 + rn(j + seed + 5) * 0.06, ['#93B83F', '#A6C850', '#7FA436'][j % 3], 4, 0.7); } };
    pipe([px + 0.25, 0, pz - 0.35], [px + 0.1, 1.5, pz - 0.3], 0.05, '#6B5644'); tree(px + 0.3, pz - 0.35, 1.5, 0.72, 22, 1); tree(px + 0.45, pz - 0.4, 0.62, 0.45, 12, 4); tree(px - 0.55, pz - 0.35, 0.5, 0.42, 14, 7); [[px + 0.5, pz - 0.4], [px, pz - 0.5], [px - 0.45, pz - 0.35], [px - 0.85, pz - 0.2]].forEach(function (q, a) { pot(q[0], q[1], 0.17, 0.28, a === 2 ? '#8A4038' : '#8E908C', GR, 7); });
    if (ev === 'xmas' || ev === 'ny') for (i = 0; i < 12; i++) { var an = i * 2.4; bulbs.push([px + 0.3 + Math.cos(an) * 0.6, 1.5 + (i % 4) * 0.07, pz - 0.75 - (i % 3) * 0.05, 0.08, ev === 'xmas' ? [1, 1, 0, 2][i % 4] : 1]); }
    // ── 路口後面：深灰車庫、灰藍牆、深灰三層樓、米色格子樓 ──
    box(-8.6, 0, 18.5, 12.6, 2.95, 4, '#3C4043', 4); plane(12.6, 2.95, 60, [-8.6, 1.475, 16.48], [0, 0, -1], function (p) { p.r(0, 0, 12.6, 2.95, '#3F4346'); for (k = 0; k < 42; k++) p.r(k * 0.3, 2.25, 0.02, 0.7, 'rgba(0,0,0,.25)'); [[0.4, 3.0], [3.8, 2.7], [8.6, 3.6]].forEach(function (q) { shutter(p, q[0], 0.05, q[1], 2.1, '#4C5154'); }); p.r(6.9, 0.05, 1.2, 2.1, '#54595C'); for (k = 0; k < 9; k++) p.r(7.0 + k * 0.12, 0.1, 0.03, 2.0, '#3A3E41'); });
    box(-4.4, 0, 24, 5.4, 8.2, 5, '#A9B0B6', 4); box(-10.6, 0, 24, 7.2, 8, 5, '#6C6B6A', 4); plane(7.2, 8, 50, [-10.6, 4, 21.48], [0, 0, -1], function (p, z) { if (!z) { p.r(0, 0, 7.2, 8, '#6C6B6A'); [2.9, 5.2].forEach(function (y) { p.r(0.3, y, 6.7, 1.9, '#504F4F'); p.r(0.3, y, 6.7, 0.7, '#7D7B79'); for (k = 0; k < 4; k++) p.r(0.3 + k * 2.15, y, 0.3, 1.9, '#8B8986'); }); p.r(0, 7.4, 7.2, 0.6, '#7D7B79'); } [2.9, 5.2].forEach(function (y, a) { for (k = 0; k < 3; k++) pane(p, z, 0.95 + k * 2.15, y + 0.75, 0.9, 0.95, (k + a) % 2, '#6E7C7C'); }); }, 1);
    box(-18.4, 0, 16.5, 8.4, 11.5, 8, '#D3BC97', 4); plane(8.4, 11.5, 50, [-18.4, 5.75, 12.48], [0, 0, -1], function (p, z) { if (!z) { tiles(p, 0, 0, 8.4, 11.5, 0.24, 0.08, '#DAC39D', 0.1); for (k = 0; k < 5; k++) p.r(0, 2.6 + k * 2.1, 8.4, 0.34, '#96938D'); [0, 3.6, 5.4, 8.0].forEach(function (x) { p.r(x, 0, 0.45, 10.9, '#96938D'); }); shutter(p, 0.6, 0.05, 2.9, 2.4, '#C9BFA9'); } for (k = 0; k < 4; k++) { pane(p, z, 4.25, 3.3 + k * 2.1, 0.95, 1.1, k % 2); pane(p, z, 6.2, 3.3 + k * 2.1, 1.4, 1.1, k === 2); if (!z) aircon(p, 4.4, 2.98 + k * 2.1, 0.55); } }, 1);
    plane(8, 11.5, 40, [-14.18, 5.75, 16.5], [1, 0, 0], function (p) { tiles(p, 0, 0, 8, 11.5, 0.24, 0.08, '#D2BB95', 0.1); for (k = 0; k < 5; k++) p.r(0, 2.6 + k * 2.1, 8, 0.34, '#8C8983'); [0, 3.8, 7.55].forEach(function (x) { p.r(x, 0, 0.45, 10.9, '#8C8983'); }); });
    [[18.6, 12.8, 8.2, 8, '#C9C2B6'], [26.5, 13, 7.6, 10.6, '#BDB3A6'], [34, 13, 7.4, 7.8, '#CFC6B8'], [-26.8, 14, 8, 8.4, '#C6BFB4'], [-35, 14, 8, 10, '#BCB6AC']].forEach(function (q, a) { box(q[0], 0, q[1], q[2], q[3], 7, q[4], 4); for (i = 0; i * 2.4 + 5.4 < q[3] + 0.6; i++) for (k = -1; k < 2; k++) box(q[0] + k * q[2] * 0.3, 3.9 + i * 2.4, q[1] - 3.52, 1.5, 1.2, 0.06, '#7F908F', 14); box(q[0], 0.1, q[1] - 3.52, q[2] * 0.8, 2.6, 0.06, '#B5AC9C', 4); });
    shopfront();
  }
  function shopfront() { // 自己這一側：採光罩、樓上石磚、隔壁粉紅磁磚樓
    var k, i, SX = 2.0, SW = 11.8;
    box(SX, 3.0, -4.42, SW, 6.9, 9, '#B9AFA3', 4);
    plane(SW, 6.9, 88, [SX, 6.45, 0.13], [0, 0, 1], function (p, z) {
      if (!z) { tiles(p, 0, 0, SW, 6.9, 0.62, 0.21, '#BDB0A0', 0.42); [0.0, 2.35, 4.5].forEach(function (y) { band(p, 0, y, SW, 0.3); }); p.r(0, 6.5, SW, 0.4, '#8F8D88'); [0, 5.6, 11.35].forEach(function (x) { tiles(p, x, 0.3, 0.45, 6.2, 0.45, 0.21, '#CBBEAD', 0.3); }); }
      [[1.2, 2.0], [6.6, 1.9], [9.0, 1.7]].forEach(function (q, a) { pane(p, z, q[0], 0.75, q[1], 1.3, a === 1, '#C5CECB'); if (!z) grille(p, q[0] - 0.2, 0.62, q[1] + 0.4, 0.75); });
      var g = p.g; if (!z) { g.fillStyle = '#A08B78'; g.beginPath(); g.ellipse(8.6, p.h - 2.95, 2.35, 1.42, 0, Math.PI, 0); g.fill(); g.fillStyle = '#5A4E45'; g.beginPath(); g.ellipse(8.6, p.h - 2.95, 2.1, 1.2, 0, Math.PI, 0); g.fill(); } pane(p, z, 7.2, 2.95, 1.2, 0.85, 1, '#C5CECB'); pane(p, z, 8.8, 2.95, 1.2, 0.85, 1, '#C5CECB'); if (!z) grille(p, 6.7, 2.72, 3.8, 0.66);
      pane(p, z, 1.2, 2.95, 2.0, 1.2, 0, '#C5CECB'); pane(p, z, 1.2, 5.05, 2.0, 1.15, 1, '#C5CECB'); pane(p, z, 7.2, 5.05, 2.8, 1.15, 0, '#C5CECB'); if (!z) { grille(p, 1.0, 2.75, 2.4, 0.7); grille(p, 7.0, 4.85, 3.2, 0.7); aircon(p, 10.65, 2.9, 0.68); aircon(p, 4.0, 5.1, 0.7); }
    }, 1, 1);
    box(SX, 9.8, 0.1, SW + 0.3, 0.2, 0.7, '#96938D', 4); [5.35, 7.5].forEach(function (y) { box(SX, y, 0.22, SW, 0.24, 0.3, '#96938D', 4); });
    // 採光罩：黑框、泛黃的霧面板
    var y0 = 3.42, y1 = 3.12, z0 = 0.14, z1 = 1.75, N = 9, F = '#2C2A29'; for (k = 0; k < N; k++) { var a = SX - SW / 2 + SW * k / N, b = SX - SW / 2 + SW * (k + 1) / N; quad([a, y0, z0], [b, y0, z0], [b, y1, z1], [a, y1, z1], [0, 0.6, 0.6], k < 2 ? ['#DDA94E', '#E6CF8C'][k] : ['#E9E3C6', '#E4DDBC', '#EDE8D2'][k % 3], 4); }
    for (k = 0; k <= N; k++) { a = SX - SW / 2 + SW * k / N; pipe([a, y0 - 0.03, z0], [a, y1 - 0.03, z1], 0.035, F); } box(SX, y1 - 0.09, z1, SW + 0.06, 0.1, 0.07, F, 4); box(SX, 3.2, 0.95, SW, 0.05, 0.05, F, 4); [-3.7, 2.86, 7.75].forEach(function (x) { pipe([x, 2.75, 0.16], [x, 3.2, 1.2], 0.035, F); });
    // 招牌左邊的石牆和冷氣
    box(-3.41, 0, 0.066, 0.98, 3, 0.121, '#B8AFA5', 9); box(-3.42, 1.72, 0.32, 0.86, 0.64, 0.34, '#E3E1DB', 4); box(-3.42, 1.64, 0.32, 0.8, 0.05, 0.36, '#8E918F', 4); plane(0.86, 0.64, 160, [-3.42, 2.04, 0.493], [0, 0, 1], function (p) { p.r(0, 0, 0.86, 0.64, '#E8E6E0'); var g = p.g; g.fillStyle = '#5F6362'; g.beginPath(); g.arc(0.34, 0.32, 0.27, 0, 6.3); g.fill(); g.strokeStyle = '#D8D6D0'; g.lineWidth = 0.009; for (var j = 1; j < 9; j++) { g.beginPath(); g.arc(0.34, 0.32, j * 0.031, 0, 6.3); g.stroke(); } }); pipe([-3.12, 1.7, 0.2], [-3.12, 0, 0.2], 0.03, '#DEDCD6');
    // 隔壁：粉紅磁磚樓、再過去的灰白樓和便利商店招牌
    var bare = function (x, w, h, d) { box(x, 0, -3.4, w, h, 7, d, 4); };
    bare(-6.0, 4.2, 7.9, '#CDB48C'); plane(4.2, 7.9, 80, [-6.0, 3.95, 0.11], [0, 0, 1], function (p, z) { if (!z) { tiles(p, 0, 0, 4.2, 5.7, 0.2, 0.09, '#CF9A90', 0.2); p.r(0, 5.7, 4.2, 2.2, '#D8CDB8'); for (k = 0; k < 28; k++) p.r(k * 0.15, 5.7, 0.05, 2.2, 'rgba(120,95,70,.22)'); p.r(0, 5.62, 4.2, 0.14, '#7A3F36'); shutter(p, 0.3, 0.05, 3.6, 2.85, '#A39B90'); } pane(p, z, 0.5, 3.7, 3.2, 1.35, 1, '#B9C6C0'); if (!z) p.r(1.3, 3.7, 0.06, 1.35, '#ECE8E0'); pane(p, z, 0.4, 6.1, 3.4, 1.25, 0, '#B9C6C0'); }, 1, 1);
    quad([-8.05, 3.42, 0.13], [-3.95, 3.42, 0.13], [-3.95, 3.05, 1.3], [-8.05, 3.05, 1.3], [0, 0.5, 0.6], '#7E4A40', 4); quad([-3.95, 3.4, 0.13], [-8.05, 3.4, 0.13], [-8.05, 3.03, 1.3], [-3.95, 3.03, 1.3], [0, -1, 0], '#5E3A33', 4); box(-6, 7.85, 0.25, 4.4, 0.12, 1.0, '#7A4A3E', 4);
    bare(-11.1, 5.9, 8.2, '#BFB9B2'); plane(5.9, 8.2, 60, [-11.1, 4.1, 0.11], [0, 0, 1], function (p, z) { if (!z) { tiles(p, 0, 0, 5.9, 8.2, 0.2, 0.09, '#C9C2BC', 0.16); shutter(p, 0.4, 0.05, 2.3, 2.7, '#B7AFA3'); shutter(p, 3.1, 0.05, 2.4, 2.7, '#A39B90'); } [3.6, 6.0].forEach(function (y, q) { pane(p, z, 0.5, y, 2.2, 1.3, q, '#B9C6C0'); pane(p, z, 3.3, y, 2.1, 1.3, !q, '#B9C6C0'); }); }, 1, 1); box(-11.1, 2.95, 0.7, 5.8, 0.08, 1.2, '#8F8A83', 4);
    box(-13.2, 3.2, 0.95, 0.24, 4.2, 1.3, '#E9EAEC', 4); plane(1.3, 4.2, 90, [-13.07, 5.3, 0.95], [1, 0, 0], function (p, z) { if (!z) p.r(0, 0, 1.3, 4.2, '#EDEEF0'); p.r(0, 0, 1.3, 3.3, '#2B45A8'); '便利商店'.split('').forEach(function (t, a) { p.t(t, 0.65, 2.85 - a * 0.76, 0.62, '#FFFFFF'); }); }, 1, 1);
    [[-17.6, 6.6, 7, '#C4B9AA'], [-24.2, 6.4, 9.4, '#B5AFA7'], [-31, 7, 7.4, '#C9C0B2'], [15.9, 5.9, 8, '#BEB6AA'], [22.2, 6.4, 10, '#CBC2B4']].forEach(function (q) { bare(q[0], q[1], q[2], q[3]); for (i = 0; i * 2.4 + 5 < q[2]; i++) [-1, 1].forEach(function (d) { box(q[0] + d * q[1] * 0.24, 3.7 + i * 2.4, 0.12, 1.7, 1.2, 0.06, '#7F908F', 14); }); });
    bare(10.45, 5.1, 7.6, '#B4AEA4'); plane(5.1, 7.6, 60, [10.45, 3.8, 0.11], [0, 0, 1], function (p, z) { if (!z) { tiles(p, 0, 0, 5.1, 7.6, 0.6, 0.24, '#B9B3A9', 0.24); shutter(p, 0.5, 0.05, 4.0, 2.7, '#C9C1B1'); band(p, 0, 3.1, 5.1, 0.24); band(p, 0, 5.5, 5.1, 0.24); } [3.7, 6.0].forEach(function (y, q) { pane(p, z, 0.6, y, 1.6, 1.2, q, '#E9EEEB'); pane(p, z, 2.9, y, 1.6, 1.2, !q, '#E9EEEB'); }); }, 1, 1);
    // 門口的水泥電線桿和路燈
    var x = 6.35, zz = 2.75; lathe(x, zz, [[0.17, -0.01], [0.115, 8.2], [0, 8.22]], '#9C968B', 4, 16); lathe(x, zz, [[0.176, 0], [0.17, 0.85], [0.17, 0.86]], '#D6A23C', 4, 16); box(x, 5.9, zz, 0.42, 0.34, 0.36, '#B9B7B0', 4); pipe([x, 6.3, zz], [x - 0.35, 7.0, zz + 0.9], 0.035, '#6E706E'); box(x - 0.38, 6.95, zz + 1.05, 0.26, 0.12, 0.5, '#E9E6DC', 4); lamps.push([x - 0.38, 6.88, zz + 1.2, 1.4]); wire([x, 7.9, zz], [x - 32, 8.0, zz - 0.4], 0.6); wire([x, 7.5, zz], [x - 32, 7.6, zz - 0.4], 0.7); shade(x, zz, 0.42, 0.42);
  }
  function build() {
    var ps = onShelf(), s = ps.map(function (p) { return p.id + p.price + p.images[0]; }).join() + document.documentElement.className + env.ev + party();
    if (s === sig) return ps.length; sig = s;
    cards.concat(signs).forEach(function (c) { if (c.tex && c.tex !== texHold) gl.deleteTexture(c.tex); });
    V = []; cards = []; signs = []; shadows = []; zonesOut = []; queue = []; rects = []; glows = []; lamps = []; bulbs = []; runs = []; nightPics.forEach(function (q) { gl.deleteTexture(q.tex); }); nightPics = [];
    var G = {}; ZONES.forEach(function (z) { G[z.key] = []; });
    ps.forEach(function (p) {
      var k = '套裝洋裝'; if (p.cat === '配件') k = '配件'; else if (p.preorder === true) k = '預購';
      else ZONES.forEach(function (z) { if (z.cats && z.cats.indexOf(p.cat) >= 0) k = z.key; }); G[k].push(p);
    });
    var i, d, WHITE = '#F0EDE7', ASH = '#D9D0C5', D0 = -2.0, D1 = -2.95, DH = 2.12;

    // 地板、木紋方格天花板
    quad([-HW, 0, 0], [HW, 0, 0], [HW, 0, -L], [-HW, 0, -L], [0, 1, 0], '#D6CCBF', 1);
    quad([-HW, H, -L], [HW, H, -L], [HW, H, 0], [-HW, H, 0], [0, -1, 0], '#CDB88F', 5);
    // 左牆：白牆 → 灰磚
    quad([-HW, 0, 0], [-HW, 0, -6.85], [-HW, H, -6.85], [-HW, H, 0], [1, 0, 0], WHITE, 2);
    quad([-HW, 0, -6.85], [-HW, 0, -L], [-HW, H, -L], [-HW, H, -6.85], [1, 0, 0], '#B4B6B5', 6);
    // 右牆：門口留洞
    [[0, D0, 0], [D1, -L, 0], [D0, D1, DH]].forEach(function (q) { quad([HW, q[2], q[0]], [HW, q[2], q[1]], [HW, H, q[1]], [HW, H, q[0]], [-1, 0, 0], WHITE, 2); });
    quad([-HW, 0, -L], [HW, 0, -L], [HW, H, -L], [-HW, H, -L], [0, 0, 1], WHITE, 2);
    // 大窗：下方矮牆、深色窗框、外面街景
    quad([HW, 0, 0], [-HW, 0, 0], [-HW, 0.78, 0], [HW, 0.78, 0], [0, 0, -1], WHITE, 2);
    quad([HW, 2.5, 0], [-HW, 2.5, 0], [-HW, H, 0], [HW, H, 0], [0, 0, -1], '#5B5F60', 0);
    box(0, 0.76, 0.02, W, 0.05, 0.14, '#8E9391'); box(0, 2.46, 0.02, W, 0.06, 0.12, '#6F7574');
    [-2.72, -0.95, 2.72].forEach(function (x) { box(x, 0.8, 0.02, 0.05, 1.68, 0.09, '#6F7574'); });
    quad([26, -0.004, 0.1], [-26, -0.004, 0.1], [-26, -0.004, 3.6], [26, -0.004, 3.6], [0, 1, 0], '#707274', 12); quad([42, -0.06, 3.6], [-42, -0.06, 3.6], [-42, -0.06, 30], [42, -0.06, 30], [0, 1, 0], '#6F7173', 15);
    [[4.35, 0.12, '#DAD9D2'], [6.2, 0.09, '#D9A93A'], [6.42, 0.09, '#D9A93A']].forEach(function (q) { box(0, -0.056, q[0], 84, 0.004, q[1], q[2], 15); }); box(20, -0.056, 8.05, 42, 0.004, 0.1, '#DAD9D2', 15); box(-26, -0.056, 8.05, 32, 0.004, 0.1, '#DAD9D2', 15);
    quad([-42, -3, -40], [42, -3, -40], [42, 90, -40], [-42, 90, -40], [0, 0, 1], '#CDD6D6', 13); quad([42, -3, -40], [42, -3, 36], [42, 90, 36], [42, 90, -40], [-1, 0, 0], '#CDD6D6', 13); quad([-42, -3, 36], [-42, -3, -40], [-42, 90, -40], [-42, 90, 36], [1, 0, 0], '#CDD6D6', 13);
    // 大窗外牆：粉邊石磚、白色窗框、轉角柱上的門牌和信箱
    var OX = HW + 0.12; box(-OX - 4.6, 0, 0, 9.2, 3, 0.1, '#C9C1B5', 4); box(0, 0, 0.066, OX * 2, 0.76, 0.12, '#B8AFA5', 9); box((2.5 + OX) / 2, 0.76, 0.066, OX - 2.5, 2.24, 0.12, '#B8AFA5', 9); box(-(2.5 + OX) / 2, 0.76, 0.066, OX - 2.5, 2.24, 0.12, '#B8AFA5', 9); box(0, 2.5, 0.066, 5, 0.5, 0.12, '#B8AFA5', 9);
    box(0, 0.76, 0.1, 5.0, 0.06, 0.1, '#EDEFEE', 4); box(0, 2.44, 0.1, 5.0, 0.06, 0.08, '#EDEFEE', 4); [-2.47, 2.47].forEach(function (x) { box(x, 0.8, 0.1, 0.06, 1.68, 0.08, '#D5DADA', 4); });
    pic(makeTex(cv(320, 200, function (c) { c.fillStyle = '#C79C92'; c.fillRect(0, 0, 320, 200); for (var k = 0; k < 900; k++) { c.fillStyle = k % 2 ? 'rgba(120,70,62,.13)' : 'rgba(240,215,208,.2)'; c.fillRect((k * 97.3) % 320, (k * 53.7) % 200, 3, 3); } c.strokeStyle = '#A87468'; c.lineWidth = 8; c.strokeRect(4, 4, 312, 192); c.fillStyle = '#5A342E'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 92px Georgia,serif'; c.fillText('210', 160, 72); c.font = '600 40px "Kaiti TC","BiauKai","PingFang TC",serif'; c.fillText('湖口鄉明德街', 160, 150); })), [2.71, 1.92, 0.142], [0, 0, 1], 0.17, 0.106);
    var ev = env.ev;
    if (ev === 'xmas' || ev === 'ny') for (i = 0; i < 27; i++) { var lx = -2.5 + i * 0.192, ly = 2.6 - Math.abs(Math.sin(i * Math.PI / 6.5)) * 0.1; ball(lx, ly, 0.17, 0.026, ev === 'xmas' ? ['#E05A4C', '#FFE3A0', '#6FBF84'][i % 3] : ['#FFD98A', '#FFF3D6'][i % 2], 3); bulbs.push([lx, ly, 0.19, 0.12, ev === 'xmas' ? i % 3 : 1]); }
    if (ev === 'cny' || ev === 'moon') for (i = 0; i < 5; i++) { lx = -2.2 + i * 1.12; tube([lx, 3, 1.1], [lx, 2.74, 1.1], 0.006, '#8A2E22'); ball(lx, 2.56, 1.1, 0.19, ev === 'cny' ? '#D8412F' : '#F0A04A', 3, 0.85); lathe(lx, 1.1, [[0.07, 2.39], [0.07, 2.42]], '#D9B45A', 3, 12); lathe(lx, 1.1, [[0.07, 2.7], [0.07, 2.73]], '#D9B45A', 3, 12); tube([lx, 2.4, 1.1], [lx, 2.2, 1.1], 0.012, '#D9B45A'); bulbs.push([lx, 2.56, 1.1, 0.5, ev === 'cny' ? 0 : 1]); }
    if (ev === 'halloween') [[2.35, 0.42, 0.17], [1.98, 0.38, 0.12], [2.62, 0.62, 0.1]].forEach(function (q) { ball(q[0], q[2] * 0.8, q[1], q[2], '#E08A35', 4, 0.8); tube([q[0], q[2] * 1.5, q[1]], [q[0] + 0.02, q[2] * 1.9, q[1]], 0.014, '#5E7044'); [-1, 1].forEach(function (d) { ball(q[0] + d * q[2] * 0.36, q[2] * 0.95, q[1] + q[2] * 0.86, q[2] * 0.15, '#FFD870', 3); }); box(q[0], q[2] * 0.5, q[1] + q[2] * 0.88, q[2] * 0.8, q[2] * 0.13, 0.02, '#FFD870', 3); });
    var bxx = 2.71, by = 1.3, bzz = 0.225, BR = '#3B2C28'; box(bxx, by, bzz, 0.23, 0.31, 0.19, BR, 4);
    [-1, 1].forEach(function (d) { quad([bxx + d * 0.155, by + 0.28, bzz - 0.12], [bxx + d * 0.155, by + 0.28, bzz + 0.13], [bxx, by + 0.44, bzz + 0.13], [bxx, by + 0.44, bzz - 0.12], [d * 0.7, 0.7, 0], '#4A3A34', 4); });
    quad([bxx - 0.13, by + 0.3, bzz + 0.1], [bxx + 0.13, by + 0.3, bzz + 0.1], [bxx, by + 0.43, bzz + 0.1], [bxx, by + 0.43, bzz + 0.1], [0, 0, 1], '#33262A', 4);
    pic(makeTex(cv(200, 260, function (c) { c.fillStyle = '#3A2B27'; c.fillRect(0, 0, 200, 260); c.strokeStyle = '#5E4A42'; c.lineWidth = 4; c.strokeRect(10, 40, 180, 210); c.strokeStyle = '#7A675D'; c.lineWidth = 7; c.lineCap = 'round'; rr(c, 34, 70, 132, 118, 30); c.stroke(); [[68, 105, 1], [132, 105, -1], [68, 153, -1], [132, 153, 1]].forEach(function (a) { c.beginPath(); for (var t = 0; t <= 1; t += 0.05) { var q = a[2] * t * 7, r = 26 * (1 - t * 0.8); c.lineTo(a[0] + Math.cos(q) * r, a[1] + Math.sin(q) * r); } c.stroke(); }); c.fillStyle = '#8C786C'; c.beginPath(); c.arc(100, 129, 9, 0, 6.3); c.fill(); c.fillStyle = '#9AA39B'; c.beginPath(); c.arc(100, 214, 8, 0, 6.3); c.fill(); })), [bxx, by + 0.155, bzz + 0.098], [0, 0, 1], 0.108, 0.15);
quad([42, -3, 36], [-42, -3, 36], [-42, 90, 36], [42, 90, 36], [0, 0, -1], '#CDD6D6', 13);
    if (party()) { box(BOARD.c[0], 3.2, 1.79, 3.92, 1.04, 0.1, '#6E5535', 4); [-1.5, 1.5].forEach(function (x) { pipe([BOARD.c[0] + x, 3.05, 1.76], [BOARD.c[0] + x, 3.25, 1.76], 0.03, '#2C2A29'); pipe([BOARD.c[0] + x, 4.0, 1.74], [BOARD.c[0] + x, 4.5, 0.2], 0.02, '#2C2A29'); }); }
    street(ev);
    // 窗邊白紗簾
    cloth(-HW + 0.04, -0.14, -HW + 0.52, -0.14, 0.02, H - 0.04, 5, 0.03, '#F4F1EA', 0, -1);
    cloth(HW - 0.62, -0.14, HW - 0.04, -0.14, 0.02, H - 0.04, 6, 0.03, '#F4F1EA', 0, -1);
    // 招牌（吊在窗前）
    var sg = function () { return makeTex(cv(1024, 256, function (c) { c.fillStyle = '#A3A9AE'; rr(c, 6, 6, 1012, 244, 120); c.fill(); var g = c.createRadialGradient(512, 128, 40, 512, 128, 520); g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.7, '#FDFEFF'); g.addColorStop(1, '#F7F8F9'); c.fillStyle = g; rr(c, 18, 18, 988, 220, 108); c.fill(); c.fillStyle = '#2E2F30'; c.font = '600 104px "Bookman Old Style",Georgia,serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('WanWan Selected', 512, 134, 900); })); };
    pic(sg(), [0.75, 2.22, -0.1], [0, 0, -1], 0.62, 0.155); pic(sg(), [0.75, 2.22, -0.07], [0, 0, 1], 0.62, 0.155);
    // 燈箱亮著的光暈
    halo = { c: [0.75, 2.22, -0.085], r: [1.045, 0, 0], u: [0, 0.58, 0], tex: texHalo || (texHalo = makeTex(cv(836, 464, function (c) { c.shadowOffsetX = 1000; c.fillStyle = '#000'; [[165, 'rgba(246,248,250,.85)'], [80, 'rgba(250,251,252,.9)'], [30, 'rgba(255,255,255,.95)']].forEach(function (q) { c.shadowBlur = q[0]; c.shadowColor = q[1]; rr(c, 170 - 1000, 170, 496, 124, 60); c.fill(); }); }))) };
    [0.35, 1.15].forEach(function (x) { tube([x, 2.36, -0.085], [x, H, -0.085], 0.004, '#8E9391'); });

    // 軌道燈：長條燈＋投射燈
    [-1.45, 1.45].forEach(function (x, k) {
      box(x, H - 0.05, -L / 2, 0.04, 0.05, L - 0.5, '#F5F4F1');
      for (var z = -1.2 - k * 0.6, j = 0; z > -L + 0.8; z -= 1.2, j++) {
        if (j % 3 === 1) { [-0.24, 0, 0.24].forEach(function (o) { glows.push([x, H - 0.21, z + o, 0.27]); }); box(x, H - 0.2, z, 0.075, 0.11, 0.72, '#F5F4F1'); box(x, H - 0.206, z, 0.055, 0.008, 0.7, '#FFFFFF', 3); }
        else { glows.push([x, H - 0.24, z, 0.3]); tube([x, H - 0.05, z], [x, H - 0.11, z], 0.012, '#EDEBE6'); lathe(x, z, [[0.045, H - 0.23], [0.036, H - 0.11], [0, H - 0.11]], '#E4E3DF', 0, 12); ball(x, H - 0.225, z, 0.034, '#FFFFFF', 3, 0.6); }
      }
    });

    // ── 右牆：鐵花玻璃門 ──
    var BK = '#33383A', dz = (D0 + D1) / 2;
    [D0 + 0.03, D1 - 0.03].forEach(function (z) { box(HW + 0.06, 0, z, 0.3, DH + 0.06, 0.075, BK); }); box(HW + 0.06, DH, dz, 0.31, 0.09, D0 - D1 + 0.12, BK);
    var pz = D1 - 0.5; // 往裡側推開的門片
    box(HW - 0.1, 0.02, pz, 0.07, DH + 0.02, 1.0, BK);
    var door = makeTex(cv(400, 860, function (c) {
      var g = c.createLinearGradient(0, 0, 400, 860); g.addColorStop(0, '#B4CDC1'); g.addColorStop(1, '#93B5A8'); c.fillStyle = g; c.fillRect(0, 0, 400, 860);
      c.lineCap = 'round';
      var spiral = function (x, y, r, dir, rot) { c.beginPath(); for (var t = 0; t <= 1; t += 0.03) { var a = rot + dir * t * 8.5, q = r * (1 - t * 0.86); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.stroke(); };
      [['#5F7A72', 11], ['#3C4B48', 6]].forEach(function (st) {
        c.strokeStyle = st[0]; c.lineWidth = st[1]; for (var r = 0; r < 5; r++) { var y = 90 + r * 172; spiral(118, y, 74, 1, 0.4); spiral(282, y, 74, -1, 2.74); spiral(200, y + 86, 44, r % 2 ? 1 : -1, 1.57); }
        c.beginPath(); c.moveTo(200, 0); for (r = 0; r <= 860; r += 10) c.lineTo(200 + Math.sin(r / 55) * 22, r); c.stroke();
      });
      c.fillStyle = '#4B5C57'; for (var r = 0; r < 5; r++) [118, 282].forEach(function (x) { for (var k = 0; k < 5; k++) { c.beginPath(); c.ellipse(x + Math.cos(k * 1.257) * 15, 90 + r * 172 + Math.sin(k * 1.257) * 15, 12, 7, k * 1.257, 0, 6.3); c.fill(); } });
    }));
    pic(door, [HW - 0.142, 1.12, pz], [-1, 0, 0], 0.37, 0.8); box(HW - 0.15, 0.95, D1 - 0.08, 0.05, 0.16, 0.03, '#1F2223');
    box(HW - 0.55, 0.002, dz, 0.55, 0.012, 0.85, '#BDB5A8', 8); shade(HW - 0.2, pz, 0.35, 0.65);
    // 門外騎樓
    var PL = '#ABA297';
    [[0.126, D0, 0], [D1, -9, 0], [D0, D1, DH]].forEach(function (q) { quad([HW + 0.121, q[2], q[0]], [HW + 0.121, q[2], q[1]], [HW + 0.121, 3, q[1]], [HW + 0.121, 3, q[0]], [1, 0, 0], PL, 11); });
    quad([HW, -0.004, 0.1], [HW + 5, -0.004, 0.1], [HW + 5, -0.004, -9], [HW, -0.004, -9], [0, 1, 0], '#707274', 12);
    quad([HW + 5, 0, 0.1], [HW + 5, 0, -9], [HW + 5, 3, -9], [HW + 5, 3, 0.1], [-1, 0, 0], '#C3BBB0', 11); quad([HW, 0, -9], [HW + 5, 0, -9], [HW + 5, 3, -9], [HW, 3, -9], [0, 0, 1], '#B5ADA2', 11);

    // 斜靠的木框立鏡、人台
    var mz = -1.5, GW = '#D2A152';
    [-0.2, 0.2].forEach(function (o) { tube([HW - 0.52, 0, mz + o], [HW - 0.28, 1.5, mz + o], 0.018, GW); tube([HW - 0.1, 0, mz + o * 0.9], [HW - 0.3, 1.2, mz + o * 0.9], 0.013, GW); });
    tube([HW - 0.28, 1.5, mz - 0.2], [HW - 0.28, 1.5, mz + 0.2], 0.018, GW); tube([HW - 0.5, 0.12, mz - 0.2], [HW - 0.5, 0.12, mz + 0.2], 0.018, GW);
    signs.push({ tex: glass(), c: [HW - 0.395, 0.81, mz], n: [-1, 0, 0], r: [0, 0, 0.19], u: [0.11, 0.68, 0] }); shade(HW - 0.32, mz, 0.3, 0.35);
    mannequin(1.42, -0.55, 'pants'); mannequin(1.95, -0.62, 'dress');

    // ── 外套：窗前木衣架 ──
    var yA = 1.6; rackWood([-2.05, -0.5], [1.0, -0.5], yA, 1); hang(G['外套'], [1.0, -0.5], [-2.05, -0.5], yA, [0, 0, -1], [1, 0, 0], '外套');
    zone('外套', [0.35, -1.75], [-0.55, 0.85]);
    // ── 褲子：左牆木衣架 ──
    var xB = -HW + 0.34, yB = 1.52; rackWood([xB, -1.0], [xB, -3.85], yB, 2); hang(G['褲子'], [xB, -1.0], [xB, -3.85], yB, [1, 0, 0], [0, 0, 1], '褲子');
    zone('褲子', [-1.0, -1.45], [-0.84, -0.54]);
    lathe(xB - 0.06, -1.32, [[0.05, 0.06], [0.055, 0.1], [0.03, 0.12], [0, 0.12]], '#2B2526', 0, 10); lathe(xB + 0.06, -1.32, [[0.05, 0.06], [0.055, 0.1], [0.03, 0.12], [0, 0.12]], '#2B2526', 0, 10);
    // ── 中間：地毯＋兩座白衣架，兩面都能逛 ──
    var xC = -0.35, yC = 1.5; box(xC + 0.2, 0.001, -3.45, 1.75, 0.014, 3.1, '#CFC7AE', 8);
    var half = function (l) { var m = Math.ceil(l.length / 2); return [l.slice(0, m), l.slice(m)]; };
    [['上衣', -1.62, -3.3], ['套裝洋裝', -3.42, -4.95]].forEach(function (q) {
      rackPipe(xC, q[1], q[2], yC, '#F1F0EB'); var hv = half(G[q[0]]);
// 同一支衣架正反兩面各一件，走到另一邊看到的是別的款式
      hang(hv[0], [xC, q[1]], [xC, q[2]], yC, [1, 0, 0], [0, 0, 1], q[0], hv[0].length, hv[1].length); hang(hv[1], [xC, q[1]], [xC, q[2]], yC, [-1, 0, 0], [0, 0, -1], q[0], hv[0].length, 99);
      zone(q[0], [xC + 1.25, q[1] + 0.25], [-0.7, -0.7]);
    });
    rects.push([xC - 0.62, xC + 0.62, -5.25, -1.35]);

    // ── 配件：洞洞板＋白色格櫃 ──
    var pz0 = -4.1, pz1 = -5.72, pc = (pz0 + pz1) / 2, pw = pz0 - pz1;
    box(-HW + 0.04, 0.12, pc, 0.03, 2.14, pw, '#DDB77F');
    pic(makeTex(cv(512, 680, function (c) {
      c.fillStyle = '#E2BE88'; c.fillRect(0, 0, 512, 680); c.strokeStyle = 'rgba(176,128,72,.22)'; c.lineWidth = 3;
      for (var k = 0; k < 26; k++) { c.beginPath(); for (var y = 0; y <= 680; y += 20) c.lineTo(k * 21 + Math.sin(y / 95 + k * 0.5) * 13, y); c.stroke(); }
      c.fillStyle = '#4A3826'; for (var a = 0; a < 26; a++) for (var b = 0; b < 17; b++) if ((a + b) % 2 === 0) { c.beginPath(); c.arc(16 + b * 30, 16 + a * 26, 4.6, 0, 6.3); c.fill(); }
    })), [-HW + 0.06, 1.19, pc], [1, 0, 0], pw / 2, 1.07);
    var ac = G['配件'], cols = Math.max(4, Math.ceil(ac.length / 3)), cw = Math.min(0.36, (pw - 0.06) / cols), k2 = Math.min(1, cw / 0.33);
    ac.forEach(function (p, i) {
      var r = Math.floor(i / cols), c = i % cols, z = pc + ((Math.min(cols, ac.length) - 1) / 2 - c) * cw, y = 2.0 - r * 0.385;
      addCard(p, [-HW + 0.13, y, z], [1, 0, 0], [1, 0, 0], 0.142 * k2, 0.178 * k2, true, '配件'); tube([-HW + 0.05, y + 0.17 * k2, z], [-HW + 0.16, y + 0.185 * k2, z], 0.011, '#C99A5C');
      shadows.push({ c: [-HW + 0.066, y - 0.03, z - 0.02], r: [0, 0, 0.18 * k2], u: [0, 0.21 * k2, 0] });
    });
    zone('配件', [-1.12, pc + 0.12], [-1, -0.08]);
    var sx = -HW + 0.3, sw = 0.84, sz = pc - 0.3, SW = '#FAF9F6'; // 格櫃
    [0.2, 0.53, 0.86].forEach(function (y) { box(sx, y, sz, 0.38, 0.035, sw, SW); }); [-1, 0, 1].forEach(function (o) { box(sx, 0.2, sz + o * (sw / 2 - 0.017), 0.38, 0.68, 0.035, SW); });
    box(sx - 0.17, 0.2, sz, 0.02, 0.68, sw, '#EFEDE8'); [-1, 1].forEach(function (a) { [-1, 1].forEach(function (b) { box(sx + a * 0.16, 0, sz + b * (sw / 2 - 0.03), 0.04, 0.2, 0.04, SW); }); });
    [['#2E2A2A', 0.1, 0.24, 0.17, 0.2], ['#3A3130', 0.33, 0.09, 0.24, 0.09]].forEach(function (b) { box(sx, 0.565, sz + 0.42 - b[1] - 0.06, 0.16, b[3], b[2] * 0.8, b[0]); });
    box(sx, 0.565, sz - 0.14, 0.14, 0.2, 0.16, '#8CC2C6'); box(sx + 0.02, 0.565, sz - 0.29, 0.14, 0.09, 0.13, '#D98C94');
    lathe(sx, sz + 0.27, [[0.05, 0.235], [0.05, 0.42], [0.018, 0.45], [0.018, 0.5], [0, 0.5]], '#2C2F33', 0, 12); for (i = 0; i < 3; i++) box(sx + 0.02, 0.235, sz + 0.17 - i * 0.06, 0.06, 0.2, 0.05, '#F0EEEA');
    plantS(sx + 0.02, 0.235, sz - 0.2, 0.42);
    ball(sx, 0.905, sz + 0.2, 0.17, '#F3EEE4', 0, 0.12); [0.3, 0.22, 0.14, 0.06].forEach(function (o, i) { box(sx + 0.07, 0.925, sz + o, 0.025, 0.02, 0.06, ['#A8485A', '#D9B5A6', '#5A4636', '#E9D9C2'][i]); });
    shade(sx + 0.04, sz, 0.36, 0.55);
    // 小松樹（聖誕節會掛燈）
    var xm = document.documentElement.classList.contains('xmas');
    lathe(sx, sz - 0.26, [[0.04, 0.895], [0.04, 0.95]], '#7C5F3B', 0, 10);[[0.12, 0.94, 1.08], [0.09, 1.03, 1.16], [0.055, 1.12, 1.24]].forEach(function (a) { lathe(sx, sz - 0.26, [[0, a[1] + 0.01], [a[0], a[1]], [0, a[2]]], '#66805A', 0, 12); });
    for (i = 0; i < 12; i++) { var hh = i / 12; ball(sx + Math.cos(i * 2.4) * (0.11 * (1 - hh) + 0.015), 0.97 + hh * 0.24, sz - 0.26 + Math.sin(i * 2.4) * (0.11 * (1 - hh) + 0.015), 0.012, xm ? ['#D9B45A', '#B8423A', '#FFF3D6'][i % 3] : '#F6F2EA', xm ? 3 : 0); }

    // ── 柱子＋大鏡子（真的會照出店裡） ──
    box(-HW + 0.2, 0, -6.35, 0.4, H, 1.0, WHITE);
    mirror = { x: -HW + 0.47, z0: -5.9, z1: -6.8, y0: 0.07, y1: 1.88 }; var MF = '#E3CFB4', mc = (mirror.z0 + mirror.z1) / 2;
    [mirror.z0 + 0.03, mirror.z1 - 0.03].forEach(function (z) { box(mirror.x - 0.02, 0.01, z, 0.06, 1.93, 0.06, MF, 7); }); box(mirror.x - 0.02, 0.01, mc, 0.06, 0.06, 0.94, MF, 7); box(mirror.x - 0.02, 1.88, mc, 0.06, 0.06, 0.96, MF, 7);

    // ── 裙子：灰磚牆前的不鏽鋼衣架 ──
    var xE = -HW + 0.42, e0 = -7.2, e1 = -9.75, yE = 1.5, ST = '#A9ABAB'; tube([xE, yE, e0 + 0.08], [xE, yE, e1 - 0.08], 0.017, ST);
    [e0, e1].forEach(function (z) { tube([xE, 0.1, z], [xE, 1.82, z], 0.019, ST); tube([xE - 0.26, 0.09, z], [xE + 0.26, 0.09, z], 0.032, ST); [-1, 1].forEach(function (o) { ball(xE + o * 0.22, 0.03, z, 0.03, '#D8D8D6'); }); }); tube([xE, 0.1, e0], [xE, 0.1, e1], 0.02, ST); shade(xE, (e0 + e1) / 2, 0.42, 1.5);
    hang(G['裙子'], [xE, e0], [xE, e1], yE, [1, 0, 0], [0, 0, 1], '裙子'); zone('裙子', [-1.0, -7.2], [-0.76, -0.68]);

    // ── 預購：灰藍衣架 ──
    var xD = HW - 0.4; rackPipe(xD, -4.2, -5.8, 1.5, '#71878F'); hang(G['預購'], [xD, -4.2], [xD, -5.8], 1.5, [-1, 0, 0], [0, 0, 1], '預購'); zone('預購', [1.2, -4.15], [0.76, -0.68]);

    // ── 更衣室（輪子木板＋奶茶色布簾）與冷氣 ──
    var fx = HW - 1.2, f0 = -6.1, f1 = -7.5, FH = 2.08, FC = (f0 + f1) / 2;
    box(fx, 0.1, f0 - 0.17, 0.05, FH, 0.34, ASH, 7); box(fx, 0.1, f1 + 0.13, 0.05, FH, 0.26, ASH, 7); box(fx, FH - 0.1, FC, 0.05, 0.28, f0 - f1, ASH, 7);
    box((fx + HW) / 2, 0.1, f0, HW - fx, FH, 0.04, ASH, 7); box((fx + HW) / 2, 0.1, f1, HW - fx, FH, 0.04, ASH, 7); box(HW - 0.03, 0.1, FC, 0.03, FH, f0 - f1, '#E0D8CE', 7);
    cloth(fx + 0.07, f0 - 0.3, fx + 0.07, f0 - 0.78, 0.12, FH - 0.06, 7, 0.05, '#B3A28E', -1, 0);
    [f0 - 0.06, f1 + 0.06].forEach(function (z) { ball(fx, 0.05, z, 0.048, '#3A3C3E'); });
    for (i = 0; i < 3; i++) box(HW - 0.4, 0.16 + i * 0.24, f1 + 0.4, 0.3, 0.08, 0.4, '#EFE7D6'); box(HW - 0.4, 0.74, f1 + 0.4, 0.3, 0.03, 0.42, '#D9AE72'); [-1, 1].forEach(function (a) { tube([HW - 0.4, 0.05, f1 + 0.4 + a * 0.19], [HW - 0.4, 0.74, f1 + 0.4 + a * 0.19], 0.012, '#EFE7D6'); });
    shade(fx + 0.55, FC, 0.85, 0.95); box(HW - 0.13, 2.34, FC + 0.15, 0.24, 0.29, 0.98, '#FBFBFA'); box(HW - 0.255, 2.37, FC + 0.15, 0.012, 0.035, 0.8, '#C9CCCC');
    rects.push([fx - 0.35, HW, -7.75, -5.95]);

    // ── 美甲區 ──
    nailSet(HW - 0.62, -8.95, f1 - 0.02); rects.push([HW - 1.62, HW, -9.98, -7.6]);

    // ── 店底：櫃台、布簾 ──
    gachaSet(); testSet();
    var bz = -L, kz = bz + 1.35; box(-1.275, 0, kz, 3.05, 1.02, 0.05, '#E0D4CB', 10); box(-1.275, 1.02, kz - 0.24, 3.06, 0.035, 0.56, '#EADFD6', 10); box(0.23, 0, kz - 0.24, 0.05, 1.02, 0.5, '#E0D4CB', 7);
    box(-0.7, 1.055, kz - 0.3, 0.32, 0.012, 0.22, '#C9CBCC'); quad([-0.86, 1.06, kz - 0.18], [-0.54, 1.06, kz - 0.18], [-0.54, 1.27, kz - 0.13], [-0.86, 1.27, kz - 0.13], [0, 0, 1], '#B9BCBE');
    box(-0.25, 1.055, kz - 0.2, 0.2, 0.15, 0.015, '#2B2D30'); shade(-1.2, kz + 0.05, 1.65, 0.4); deskSet(kz, 1.055);
    cloth(0.5, bz + 0.14, HW - 0.01, bz + 0.14, 0.01, H, 20, 0.045, '#B1A293', 0, 1); // 布簾拉滿到牆角
    if (document.documentElement.classList.contains('ny')) for (i = 0; i < 13; i++) { var gx = GX - 0.68 + Math.cos(i * 2.4) * 0.24, gy = 1.5 + (i * 0.37 % 1) * 0.65, gz = GZ - 0.05 + Math.sin(i * 2.4) * 0.2; ball(gx, gy, gz, 0.13, ['#D9B45A', '#F3E3C3', '#E3B7A6', '#C9A84C'][i % 4], 0, 1.15); tube([gx, gy - 0.14, gz], [GX - 0.68, 0.14, GZ - 0.05], 0.003, '#C9B08A'); if (!i) { box(GX - 0.68, 0, GZ - 0.05, 0.15, 0.13, 0.15, '#C9A98A'); box(GX - 0.68, 0, GZ - 0.05, 0.03, 0.134, 0.154, '#F6EDE0'); shade(GX - 0.68, GZ - 0.05, 0.16, 0.16); } }
    if (xm) [['#B8423A', 0.55, 0.28], ['#E9D9C2', 0.86, 0.22], ['#4A7258', 0.7, 0.2]].forEach(function (g, j) { box(g[1], 0, kz + 0.1 + (j === 2 ? 0.28 : 0), g[2], g[2] * 0.85, g[2], g[0]); box(g[1], 0, kz + 0.1 + (j === 2 ? 0.28 : 0), 0.035, g[2] * 0.86, g[2] + 0.006, '#D9B45A'); });

    zonesOut = ZONES.map(function (z) { return zoneMap[z.key]; }).filter(function (z) { return z && G[z.key].length; });
    zonesOut.forEach(function (z) { z.first = cards.findIndex(function (c) { return c.zone === z.key; }); });
    var arr = new Float32Array(V); V = null; scene.n = arr.length / 10;
    gl.bindVertexArray(scene.vao); gl.bindBuffer(gl.ARRAY_BUFFER, scene.buf); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 4, 24]].forEach(function (a) { gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], gl.FLOAT, false, 40, a[2]); });
    gl.bindVertexArray(null);
    chipsEl.innerHTML = zonesOut.map(function (z, i) { return '<button type="button" data-i="' + i + '">' + z.key + '</button>'; }).join('') + '<button type="button" class="s3-game" data-g="1" aria-haspopup="dialog">遊戲區</button>';
    makeClerk(); queue = cards.slice(); curZone = -1; dirty = true;
    return ps.length;
  }
  var zoneMap = {}, glows = [], lamps = [], bulbs = [], runs = [], rects = [], mirror = null;
  function zone(key, at, dir) { zoneMap[key] = { key: key, at: at, yaw: Math.atan2(dir[0], -dir[1]) }; }
  function glass() { return makeTex(cv(64, 128, function (c) { var g = c.createLinearGradient(0, 0, 64, 128); g.addColorStop(0, '#F2F2EF'); g.addColorStop(0.45, '#CFD0CC'); g.addColorStop(0.55, '#ECECE8'); g.addColorStop(1, '#C3C0B9'); c.fillStyle = g; c.fillRect(0, 0, 64, 128); })); }
  function plantS(x, y, z, s) { lathe(x, z, [[0.09 * s, y], [0.13 * s, y + 0.2 * s], [0, y + 0.18 * s]], '#3F4340', 0, 10); for (var i = 0; i < 26; i++) leaf(x, y + 0.18 * s, z, i * 2.4, (0.1 + (i * 7 % 10) * 0.018) * s, (0.12 + (i * 3 % 10) * 0.04) * s, 0.03 * s, ['#6E8A5C', '#86A070', '#587349'][i % 3]); }
  // 櫃檯靠灰磚牆那一角：紗花鹽燈、擴香、洞洞板招牌、社群與 LINE Pay 立牌（照店裡照片）
  function logo(c, x, y, k, ink) { // 兩支衣架疊著手寫 WanWan
    c.save(); c.translate(x, y); c.scale(k, k); c.strokeStyle = '#E5A98C'; c.lineJoin = c.lineCap = 'round'; c.lineWidth = 9;
    [[-28, -4], [32, 6]].forEach(function (o) { c.beginPath(); c.moveTo(o[0] - 14, o[1] - 78); c.bezierCurveTo(o[0] - 14, o[1] - 100, o[0] + 16, o[1] - 98, o[0] + 12, o[1] - 78); c.quadraticCurveTo(o[0] + 6, o[1] - 66, o[0], o[1] - 52); c.lineTo(o[0] - 82, o[1] + 34); c.quadraticCurveTo(o[0] - 88, o[1] + 46, o[0] - 70, o[1] + 46); c.lineTo(o[0] + 74, o[1] + 46); c.quadraticCurveTo(o[0] + 90, o[1] + 44, o[0] + 80, o[1] + 32); c.closePath(); c.stroke(); });
    c.fillStyle = ink; c.font = '72px "Snell Roundhand","Savoye LET","Segoe Script","Dancing Script",cursive'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('WanWan', 0, 14); c.restore();
  }
  function igIcon(c, x, y, w) {
    var g = c.createLinearGradient(x, y, x + w * 0.35, y + w); g.addColorStop(0, '#5B3FC4'); g.addColorStop(0.45, '#C9307F'); g.addColorStop(0.75, '#F0553A'); g.addColorStop(1, '#FBC04A'); c.fillStyle = g; rr(c, x, y, w, w, w * 0.24); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = w * 0.075; rr(c, x + w * 0.2, y + w * 0.2, w * 0.6, w * 0.6, w * 0.17); c.stroke(); c.beginPath(); c.arc(x + w / 2, y + w / 2, w * 0.15, 0, 6.3); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x + w * 0.67, y + w * 0.33, w * 0.045, 0, 6.3); c.fill();
  }
  function qrLook(c, x, y, w, seed) { // 只是長得像，不能掃
    var n = 25, u = w / n; c.fillStyle = '#1E1E1E'; for (var a = 0; a < n; a++) for (var b = 0; b < n; b++) { var v = Math.sin(a * 12.9 + b * 78.2 + seed) * 43758.5; if (v - Math.floor(v) > 0.52) c.fillRect(x + a * u, y + b * u, u + 0.4, u + 0.4); }
    [[0, 0], [n - 7, 0], [0, n - 7]].forEach(function (p) { c.fillStyle = '#fff'; c.fillRect(x + (p[0] - 1) * u, y + (p[1] - 1) * u, u * 9, u * 9); c.fillStyle = '#1E1E1E'; c.fillRect(x + p[0] * u, y + p[1] * u, u * 7, u * 7); c.fillStyle = '#fff'; c.fillRect(x + (p[0] + 1) * u, y + (p[1] + 1) * u, u * 5, u * 5); c.fillStyle = '#1E1E1E'; c.fillRect(x + (p[0] + 2) * u, y + (p[1] + 2) * u, u * 3, u * 3); });
  }
  function petals(n, r1, half, rot, al, tint) { // 一層半透明紗花瓣：大片、圓、邊緣不規則捲起
    return makeTex(cv(512, 512, function (c) {
      c.translate(256, 256); var sd = rot * 17 + n, rnd = function () { sd = (sd * 16807 + 11) % 2147483647; var v = Math.sin(sd) * 43758.5; return v - Math.floor(v); };
      for (var i = 0; i < n; i++) {
        var a0 = rot + i * 6.28319 / n + (rnd() - 0.5) * 0.22, R = r1 * (0.86 + rnd() * 0.14), H2 = half * (0.88 + rnd() * 0.24), p1 = rnd() * 6, p2 = rnd() * 6, edge = [];
        for (var k = 0; k <= 44; k++) { var q = k / 22 - 1, fr = 1 + 0.03 * Math.sin(q * 9 + p1) + 0.018 * Math.sin(q * 23 + p2) + 0.01 * Math.sin(q * 47); var rr2 = R * (1 - 0.3 * Math.pow(Math.abs(q), 3.2)) * fr; edge.push([Math.sin(a0 + q * H2) * rr2, -Math.cos(a0 + q * H2) * rr2]); }
        c.save(); c.shadowColor = 'rgba(112,110,104,.42)'; c.shadowBlur = 13; c.beginPath(); c.moveTo(0, 0); edge.forEach(function (p) { c.lineTo(p[0], p[1]); }); c.closePath();
        var g = c.createRadialGradient(0, 0, 10, 0, 0, R); g.addColorStop(0, 'rgba(' + tint[0] + ',' + al + ')'); g.addColorStop(0.6, 'rgba(' + tint[1] + ',' + al + ')'); g.addColorStop(1, 'rgba(253,252,249,' + (al - 0.06) + ')'); c.fillStyle = g; c.fill(); c.shadowColor = 'transparent'; c.clip();
        for (k = 0; k < 15; k++) { var u = rnd() * 2 - 1, L3 = R * (0.55 + rnd() * 0.45), b = (rnd() - 0.5) * 0.24, dark = k % 2; c.strokeStyle = dark ? 'rgba(138,136,128,' + (0.07 + rnd() * 0.12) + ')' : 'rgba(255,255,255,' + (0.3 + rnd() * 0.4) + ')'; c.lineWidth = 2 + rnd() * (dark ? 8 : 4); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(Math.sin(a0 + u * H2 * 0.7 + b) * L3 * 0.55, -Math.cos(a0 + u * H2 * 0.7 + b) * L3 * 0.55, Math.sin(a0 + u * H2) * L3, -Math.cos(a0 + u * H2) * L3); c.stroke(); }
        c.restore(); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2.4; c.beginPath(); edge.forEach(function (p, m) { if (m) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.stroke();
      }
    }));
  }
  function deskSet(kz, y) {
    var F = [0, 0, 1], fx = -2.52, fz = kz - 0.2, fy = y + 0.53, i;
    pic(makeTex(cv(128, 128, function (c) { var g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,150,60,.55)'); g.addColorStop(0.5, 'rgba(255,140,50,.18)'); g.addColorStop(1, 'rgba(255,140,50,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); })), [-HW + 0.012, y + 0.14, fz], [1, 0, 0], 0.34, 0.3);
    // 白色洞洞板
    var px = -2.1, pz = kz - 0.36, pw = 0.29, ph = 0.4; box(px, y, pz, pw * 2 - 0.02, 0.02, 0.05, '#F4F3EF');
    pic(makeTex(cv(512, 706, function (c) {
      c.fillStyle = '#F3F2EE'; rr(c, 2, 2, 508, 702, 26); c.fill(); c.strokeStyle = '#D9D7D1'; c.lineWidth = 4; c.stroke();
      for (var a = 0; a < 21; a++) for (var b = 0; b < 12; b++) { var hx = 34 + b * 40 + (a % 2 ? 20 : 0), hy = 28 + a * 32; if (hx > 485) continue; c.fillStyle = '#A9ABA9'; rr(c, hx - 5, hy - 11, 10, 22, 5); c.fill(); c.fillStyle = '#7F8382'; rr(c, hx - 4, hy - 10, 6, 17, 3); c.fill(); }
    })), [px, y + 0.02 + ph, pz], F, pw, ph);
    // 上方的 WanWan 燈箱招牌
    var bx = px + 0.09, by = y + 0.64; box(bx, by - 0.075, pz + 0.035, 0.38, 0.15, 0.06, '#FBFAF7');
    pic(makeTex(cv(640, 220, function (c) { var g = c.createLinearGradient(0, 0, 640, 220); g.addColorStop(0, '#CDB3A5'); g.addColorStop(1, '#D9C3B6'); c.fillStyle = g; c.fillRect(0, 0, 640, 220); logo(c, 320, 122, 1.05, '#2E2724'); c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.moveTo(560, 0); c.lineTo(610, 0); c.lineTo(560, 220); c.lineTo(510, 220); c.fill(); })), [bx, by, pz + 0.067], F, 0.165, 0.057);
    // IG 鑰匙圈
    var kx = px + 0.2, kz2 = pz + 0.075; tube([kx, by - 0.055, pz + 0.066], [kx, by - 0.055, pz + 0.09], 0.004, '#FBFAF7'); tube([kx, by - 0.115, kz2], [kx, by - 0.165, kz2], 0.0025, '#A9ABAB');
    pic(makeTex(cv(64, 64, function (c) { c.strokeStyle = '#A4A6A6'; c.lineWidth = 6; c.beginPath(); c.arc(32, 32, 26, 0, 6.3); c.stroke(); })), [kx, by - 0.088, kz2], F, 0.03, 0.03);
    pic(makeTex(cv(128, 128, function (c) { c.fillStyle = 'rgba(255,255,255,.8)'; rr(c, 1, 1, 126, 126, 32); c.fill(); igIcon(c, 8, 8, 112); })), [kx, by - 0.21, kz2], F, 0.045, 0.045);
    // 鹽燈：木座＋發亮的橘色鹽石
    lathe(fx, fz, [[0.1, y], [0.104, y + 0.01], [0.104, y + 0.035], [0.098, y + 0.042], [0, y + 0.042]], '#DDB98A', 7, 26);
    // 紗花
    tube([fx, y + 0.2, fz], [fx, fy, fz], 0.008, '#EDEBE4');
    var N = [0.36, 0, 0.933], at = function (o, dy, d) { return [fx + N[2] * o + N[0] * d, fy + dy, fz - N[0] * o + N[2] * d]; }, a, r; // 花稍微轉向客人
    pic(makeTex(cv(256, 512, function (c) { // 鹽石、玻璃罩、垂下來的紗與緞帶
      var g = c.createRadialGradient(128, 440, 8, 128, 420, 120); g.addColorStop(0, 'rgba(255,190,90,.75)'); g.addColorStop(1, 'rgba(255,150,60,0)'); c.fillStyle = g; c.fillRect(0, 280, 256, 232);
      [[86, 462, 46, '#F08A24'], [168, 464, 48, '#FF9C2B'], [128, 474, 44, '#FFB53F'], [92, 408, 38, '#FFA235'], [160, 404, 42, '#F57F22'], [126, 430, 36, '#FFC45C'], [116, 356, 32, '#F2976A'], [152, 342, 30, '#E8845A'], [128, 316, 24, '#F0A98A']].forEach(function (q, m) {
        var P = []; for (var e = 0; e < 7; e++) { var an = e * 0.8976 + m, rr3 = q[2] * (0.78 + 0.26 * Math.abs(Math.sin(e * 3.7 + m * 2.1))); P.push([q[0] + Math.cos(an) * rr3, Math.min(500, q[1] + Math.sin(an) * rr3 * 0.86)]); }
        c.fillStyle = q[3]; c.beginPath(); P.forEach(function (p) { c.lineTo(p[0], p[1]); }); c.fill(); for (e = 0; e < 7; e++) { c.fillStyle = ['rgba(255,222,120,.34)', 'rgba(190,70,10,.24)', 'rgba(255,205,110,.25)', 'rgba(210,90,20,.14)'][(e + m) % 4]; c.beginPath(); c.moveTo(q[0] - 4, q[1] - 5); c.lineTo(P[e][0], P[e][1]); c.lineTo(P[(e + 1) % 7][0], P[(e + 1) % 7][1]); c.fill(); }
      });
      g = c.createRadialGradient(128, 462, 4, 128, 440, 96); g.addColorStop(0, 'rgba(255,214,96,.7)'); g.addColorStop(0.5, 'rgba(255,150,30,.42)'); g.addColorStop(1, 'rgba(255,130,20,0)'); c.fillStyle = g; c.fillRect(0, 330, 256, 174);
      c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 3; c.fillStyle = 'rgba(255,255,255,.04)'; c.beginPath(); c.moveTo(26, 504); c.lineTo(58, 296); c.quadraticCurveTo(128, 284, 198, 296); c.lineTo(230, 504); c.fill(); c.stroke();
      g = c.createLinearGradient(0, 0, 0, 380); g.addColorStop(0, 'rgba(248,246,240,.9)'); g.addColorStop(0.7, 'rgba(250,248,243,.5)'); g.addColorStop(1, 'rgba(250,248,243,.12)'); c.fillStyle = g; c.beginPath(); c.moveTo(96, 0); c.bezierCurveTo(88, 110, 50, 190, 20, 300); c.quadraticCurveTo(44, 330, 66, 300); c.quadraticCurveTo(96, 380, 124, 320); c.quadraticCurveTo(156, 390, 190, 312); c.quadraticCurveTo(214, 350, 240, 306); c.bezierCurveTo(206, 190, 170, 110, 160, 0); c.fill();
      for (var v = 0; v < 9; v++) { c.strokeStyle = v % 2 ? 'rgba(160,158,150,.28)' : 'rgba(255,255,255,.7)'; c.lineWidth = 3; c.beginPath(); c.moveTo(102 + v * 6, 0); c.quadraticCurveTo(96 + v * 8, 150, 36 + v * 23, 300); c.stroke(); }
      c.lineWidth = 4; c.strokeStyle = 'rgba(255,253,248,.95)'; c.beginPath(); c.moveTo(104, 90); c.bezierCurveTo(60, 230, 58, 330, 14, 508); c.moveTo(150, 90); c.bezierCurveTo(130, 270, 196, 340, 204, 508); c.stroke();
    })), at(0, -0.325, 0.03), N, 0.115, 0.215);
    pic(makeTex(cv(512, 512, function (c) { c.translate(256, 256); [-2.05, -1.6, -1.2, 1.75, 2.2, 2.75, -2.75].forEach(function (a, i) { c.save(); c.rotate(a); c.strokeStyle = '#F1EFE9'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -90); c.lineTo(0, -190); c.stroke(); var g = c.createLinearGradient(-26, 0, 26, 0); g.addColorStop(0, '#FBFAF6'); g.addColorStop(0.5, '#D9D7D0'); g.addColorStop(0.52, '#F7F6F1'); g.addColorStop(1, '#E9E7E1'); c.fillStyle = g; c.beginPath(); c.moveTo(0, -160); c.quadraticCurveTo(-44, -200, 0, -254); c.quadraticCurveTo(44, -200, 0, -160); c.fill(); c.restore(); }); })), at(0, 0, 0.035), N, 0.3, 0.3);
    pic(petals(9, 246, 0.56, 0.2, 0.84, ['196,194,182', '236,234,225']), at(0, 0, 0.045), N, 0.26, 0.26);
    pic(petals(7, 240, 0.66, 0.6, 0.88, ['188,186,176', '238,236,229']), at(-0.005, 0.01, 0.062), N, 0.205, 0.205);
    pic(petals(6, 236, 0.76, 0.35, 0.93, ['190,182,183', '240,234,236']), at(-0.01, 0, 0.08), N, 0.145, 0.145);
    for (i = 0; i < 22; i++) { a = i * 2.4; r = 0.0052 * Math.sqrt(i); var cc = at(-0.01 + Math.cos(a) * r, Math.sin(a) * r, 0.086 - r * 0.2); ball(cc[0], cc[1], cc[2], 0.0062, i % 3 ? '#F6E7B2' : '#EBCB78', 0); }
    // 擴香
    var dx = -2.315, dz = kz - 0.1; lathe(dx, dz, [[0.055, y], [0.06, y + 0.006], [0.06, y + 0.072], [0.05, y + 0.082], [0.025, y + 0.086]], '#3A2C28', 0, 26); lathe(dx, dz, [[0.026, y + 0.084], [0.026, y + 0.125], [0, y + 0.125]], '#1E1C1C', 0, 18); tube([dx, y + 0.12, dz], [dx, y + 0.14, dz], 0.007, '#6B3E22'); ball(dx, y + 0.158, dz, 0.024, '#9A5A30');
    pic(makeTex(cv(128, 96, function (c) { c.fillStyle = '#EFE9E2'; c.textAlign = 'center'; c.font = '26px Georgia,serif'; c.fillText('HET', 60, 34); c.fillText('RAS.', 68, 58); c.font = '14px ' + FONT; c.fillText('hetras.', 64, 88); })), [dx, y + 0.04, dz + 0.0615], F, 0.032, 0.024);
    // 社群立牌
    var sx = -2.1, sz = kz - 0.09; box(sx, y, sz, 0.15, 0.022, 0.05, '#D3A15E', 7);
    pic(makeTex(cv(512, 300, function (c) {
      c.fillStyle = 'rgba(248,248,249,.97)'; rr(c, 2, 2, 508, 296, 40); c.fill(); c.strokeStyle = '#D3D6D8'; c.lineWidth = 5; c.stroke(); logo(c, 256, 72, 0.52, '#2E2724'); qrLook(c, 78, 128, 142, 1.7); qrLook(c, 292, 128, 142, 4.1);
      c.fillStyle = '#fff'; c.fillRect(128, 178, 42, 42); c.fillRect(342, 178, 42, 42); c.fillStyle = '#3B66C4'; rr(c, 132, 182, 34, 34, 8); c.fill(); c.fillStyle = '#fff'; c.font = 'bold 32px Georgia,serif'; c.textAlign = 'center'; c.fillText('f', 151, 211); igIcon(c, 346, 182, 34);
    })), [sx, y + 0.079, sz + 0.004], F, 0.108, 0.063);
    // LINE Pay 立牌
    var lx = -1.86, lz = kz - 0.08; box(lx, y, lz, 0.16, 0.024, 0.07, '#DDB889', 7);
    pic(makeTex(cv(384, 480, function (c) {
      c.fillStyle = 'rgba(255,255,255,.5)'; rr(c, 1, 1, 382, 478, 26); c.fill(); c.save(); rr(c, 14, 14, 356, 452, 18); c.clip(); c.fillStyle = '#fff'; c.fillRect(0, 0, 384, 480); c.fillStyle = '#0BBF4E'; c.fillRect(0, 126, 384, 360); c.restore();
      c.fillStyle = '#111'; c.font = 'bold 50px ' + FONT; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('LINE', 62, 72); c.fillStyle = '#0BBF4E'; rr(c, 192, 40, 128, 64, 8); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.fillText('Pay', 256, 73);
      c.fillStyle = '#fff'; rr(c, 90, 162, 204, 214, 14); c.fill(); qrLook(c, 120, 184, 144, 7.3); c.fillStyle = '#444'; c.font = '17px ' + FONT; c.fillText('WanWan女裝', 192, 354);
      c.fillStyle = '#fff'; c.font = '18px ' + FONT; c.fillText('本店也接受 LINE Pay Money', 238, 430);
      c.fillStyle = '#8A5A34'; [[34, 366], [84, 366]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], 13, 0, 6.3); c.fill(); }); c.beginPath(); c.ellipse(59, 394, 40, 36, 0, 0, 6.3); c.fill(); c.fillStyle = '#EAD9C3'; c.beginPath(); c.ellipse(59, 406, 15, 12, 0, 0, 6.3); c.fill(); c.fillStyle = '#1E1512';[[44, 390], [74, 390], [59, 400]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], 3.6, 0, 6.3); c.fill(); });
    })), [lx, y + 0.115, lz + 0.01], F, 0.08, 0.1);
  }
  // 美甲區：桌子靠右牆，客人坐店底那側（-z），美甲師坐更衣室那側（+z），木櫃和推車靠在更衣室木板後面（照店裡照片）
  function path(pts, r, col) { for (var i = 0; i < pts.length - 1; i++) { tube(pts[i], pts[i + 1], r, col); if (i) ball(pts[i][0], pts[i][1], pts[i][2], r, col); } }
  function plush(x, y, z, k, body) { // 小兔吊飾，臉朝走道
    var fc = function (o, h, r, col) { ball(x - 0.7 * 0.029 * k + 0.7 * o * k, y + h * k, z - 0.7 * 0.029 * k - 0.7 * o * k, r * k, col); };
    ball(x, y, z, 0.031 * k, '#F6E27A', 0, 0.9); ball(x, y - 0.043 * k, z, 0.024 * k, body, 0, 1.1); [[-1, '#4FA9D8'], [1, '#EE7FAE']].forEach(function (e) { var d = e[0]; tube([x + d * 0.012 * k, y + 0.022 * k, z - d * 0.01 * k], [x + d * 0.026 * k, y + 0.055 * k, z - d * 0.018 * k], 0.0085 * k, e[1]); ball(x + d * 0.028 * k, y + 0.06 * k, z - d * 0.019 * k, 0.0125 * k, e[1], 0, 1.3); ball(x + d * 0.02 * k, y - 0.065 * k, z - d * 0.014 * k, 0.011 * k, '#F6E27A'); });
    fc(-0.013, 0.002, 0.0042, '#2F5F9E'); fc(0.013, 0.002, 0.0042, '#2F5F9E'); fc(0, -0.006, 0.0045, '#F0913A'); fc(-0.019, -0.01, 0.0045, '#F5A9B8'); fc(0.019, -0.01, 0.0045, '#F5A9B8');
  }
  function nailSet(nx, nz, pz) {
    var W = '#D2A66A', WD = '#B98B50', WH = '#FAFAF8', CR = '#C3C6C8', BK = '#26282A', B = [0, 0, -1], F = [0, 0, 1], x0 = nx - 0.6, x1 = nx + 0.6, zb = nz - 0.25, zf = nz + 0.25, i, a;
    // 桌面、開放格（面向客人）、白色方管腳
    box(nx, 0.73, nz, 1.22, 0.028, 0.54, WH);
    var pan = function (xa, xb, ya, yb) { box((xa + xb) / 2, ya, zf - 0.01, xb - xa, yb - ya, 0.018, W, 7); box((xa + xb) / 2, ya, nz, xb - xa, 0.018, 0.5, W, 7);[xa, xb].forEach(function (q) { box(q, ya, nz, 0.02, yb - ya, 0.5, W, 7); }); };
    pan(x0 + 0.02, x0 + 0.13, 0.57, 0.73); pan(x0 + 0.13, x1 - 0.42, 0.57, 0.73); pan(x1 - 0.42, x1 - 0.01, 0.5, 0.73); box(x1 - 0.215, 0.02, nz, 0.42, 0.48, 0.5, W, 7); box(x1 - 0.215, 0.495, zb - 0.002, 0.42, 0.006, 0.006, WD);
    box(x1 - 0.3, 0.52, zb + 0.1, 0.1, 0.012, 0.1, '#F4F0E8');
    [zb + 0.02, zf - 0.02].forEach(function (z) { box(x0 + 0.04, 0, z, 0.04, 0.57, 0.04, WH); }); box(x0 + 0.04, 0, nz, 0.04, 0.04, 0.46, WH); box(x0 + 0.04, 0.535, nz, 0.04, 0.035, 0.46, WH);
    // 色鉛筆、磨甲機、粉色小碟
    var y = 0.758, cx = x1 - 0.1, cz = nz - 0.1; lathe(cx, cz, [[0.045, y], [0.048, y + 0.1], [0.044, y + 0.1], [0.041, y + 0.02]], '#E3E1E4', 0, 16);
    for (i = 0; i < 18; i++) { a = i * 2.4; var r = 0.008 * Math.sqrt(i), pc = ['#C8453B', '#E8B83A', '#3D7A4E', '#2F5FA8', '#8A5638', '#D9772E', '#5B3E8C', '#2B2B2B'][i % 8]; tube([cx + Math.cos(a) * r * 0.6, y + 0.01, cz + Math.sin(a) * r * 0.6], [cx + Math.cos(a) * r * 1.7, y + 0.165 + (i % 4) * 0.008, cz + Math.sin(a) * r * 1.7], 0.0038, pc); }
    lathe(x1 - 0.24, nz + 0.04, [[0.055, y], [0.05, y + 0.03], [0.022, y + 0.06], [0.02, y + 0.15], [0, y + 0.155]], '#F1F2F3', 0, 16);
    path([[x1 - 0.24, y + 0.15, nz + 0.04], [x1 - 0.23, y + 0.2, nz + 0.04], [x1 - 0.19, y + 0.215, nz + 0.05], [x1 - 0.16, y + 0.17, nz + 0.06], [x1 - 0.165, y + 0.06, nz + 0.05]], 0.006, '#8D9092'); box(x1 - 0.34, y, nz + 0.08, 0.07, 0.03, 0.09, '#F1F2F3'); tube([x1 - 0.36, y + 0.035, nz + 0.05], [x1 - 0.33, y + 0.055, nz + 0.13], 0.008, BK);
    lathe(x1 - 0.22, nz - 0.14, [[0.022, y], [0.045, y + 0.022], [0.04, y + 0.022], [0, y + 0.008]], '#E9BFC0', 0, 12);
    // U 形手枕＋光療機＋手機架
    var ux = nx - 0.14, arm = []; for (i = 0; i <= 12; i++) { a = Math.PI * i / 12; arm.push([ux - Math.cos(a) * 0.17, y + 0.125, nz - 0.07 + Math.sin(a) * 0.14]); } arm.unshift([ux - 0.185, y + 0.115, nz - 0.17]); arm.push([ux + 0.185, y + 0.115, nz - 0.17]);
    for (i = 0; i < arm.length - 1; i++) for (var h = 0; h < 4; h++) { var t = h / 4, q = [0, 1, 2].map(function (d) { return arm[i][d] + (arm[i + 1][d] - arm[i][d]) * t; }); ball(q[0], q[1], q[2], 0.043, '#FDFDFC', 0, 0.62); } ball(arm[13][0], arm[13][1], arm[13][2], 0.046, '#FDFDFC', 0, 0.62); ball(arm[0][0], arm[0][1], arm[0][2], 0.046, '#FDFDFC', 0, 0.62);
    [-1, 1].forEach(function (d) { box(ux + d * 0.17, y, nz - 0.1, 0.03, 0.1, 0.012, CR); box(ux + d * 0.17, y, nz - 0.13, 0.03, 0.008, 0.07, CR); });
    box(ux, y, nz - 0.09, 0.2, 0.06, 0.19, '#F7F7F9'); box(ux, y + 0.06, nz - 0.08, 0.15, 0.025, 0.15, '#FFFFFF');
    pic(makeTex(cv(256, 80, function (c) { c.fillStyle = '#F4F4F7'; c.fillRect(0, 0, 256, 80); c.fillStyle = '#2A2A2E'; c.beginPath(); c.moveTo(38, 80); c.quadraticCurveTo(52, 16, 128, 14); c.quadraticCurveTo(204, 16, 218, 80); c.fill(); c.fillStyle = '#6A5E8C'; for (var k = 0; k < 5; k++) c.fillRect(76 + k * 24, 40, 6, 6); })), [ux, y + 0.03, nz - 0.187], B, 0.1, 0.03);
    box(ux, y + 0.15, nz + 0.07, 0.09, 0.01, 0.06, BK); box(ux, y + 0.16, nz + 0.09, 0.065, 0.1, 0.008, BK);
    // 粉色筆筒、玻璃壓瓶
    var px = x0 + 0.12; lathe(px, nz + 0.03, [[0.033, y], [0.04, y + 0.095], [0.036, y + 0.095], [0.032, y + 0.02]], '#EFC3CC', 0, 16); for (i = 0; i < 9; i++) { a = i * 2.4; tube([px + Math.cos(a) * 0.01, y + 0.01, nz + 0.03 + Math.sin(a) * 0.01], [px + Math.cos(a) * 0.036, y + 0.15 + (i % 3) * 0.014, nz + 0.03 + Math.sin(a) * 0.036], 0.0036, ['#5A3426', '#F3D9C4', '#E889A8', '#3A3C3E', '#C9A06A'][i % 5]); }
    box(x0 + 0.13, y, nz + 0.14, 0.06, 0.075, 0.06, '#DDE7E6'); lathe(x0 + 0.13, nz + 0.14, [[0.02, y + 0.075], [0.026, y + 0.09], [0.026, y + 0.098], [0, y + 0.1]], '#8E9294', 0, 12);
    // 黑色夾桌燈
    var lx = x0 + 0.035, lz = nz + 0.03, el = [lx - 0.02, 1.27, lz], hd = [x0 + 0.42, 1.55, lz - 0.05]; box(lx, y, lz, 0.055, 0.05, 0.05, BK); box(lx - 0.045, 0.62, lz, 0.02, 0.14, 0.04, BK);
    [-0.012, 0.012].forEach(function (d) { tube([lx, y + 0.04, lz + d], [el[0], el[1], lz + d], 0.007, BK); tube([el[0], el[1], lz + d], [hd[0], hd[1], hd[2] + d], 0.007, BK); }); tube([el[0] + 0.02, el[1] + 0.03, lz + 0.02], [el[0] + 0.16, el[1] + 0.13, lz + 0.015], 0.006, '#9EA2A4'); ball(el[0], el[1], el[2], 0.022, BK);
    lathe(hd[0] + 0.05, hd[2], [[0.098, 1.33], [0.094, 1.38], [0.07, 1.43], [0.04, 1.455], [0.038, 1.56], [0.028, 1.58], [0, 1.58]], BK, 0, 22); lathe(hd[0] + 0.05, hd[2], [[0, 1.4], [0.045, 1.385], [0.094, 1.333]], '#EDEBE4', 0, 18); ball(hd[0] + 0.05, 1.375, hd[2], 0.028, '#FFF6DE', 3);
    path([[hd[0] + 0.05, 1.58, hd[2]], [hd[0] + 0.03, 1.63, hd[2]], [hd[0] - 0.02, 1.63, hd[2]], [hd[0] - 0.04, 1.55, hd[2]]], 0.004, BK);
    plush(el[0] + 0.05, el[1] - 0.075, lz - 0.02, 0.95, '#F2D558'); tube([el[0] + 0.03, el[1], lz - 0.01], [el[0] + 0.05, el[1] - 0.04, lz - 0.02], 0.002, '#D9C36A'); plush(hd[0] - 0.05, hd[1] + 0.04, hd[2], 0.65, '#8CC6E2');
    // 美甲師的椅子＋黃色花朵抱枕
    var hx = nx - 0.1, hz = nz + 0.62, TP = '#7F7364', FR = '#CFC8BC'; box(hx, 0.43, hz, 0.5, 0.09, 0.46, TP); oval(hx, hz + 0.24, [[0.2, 0.56], [0.25, 0.62], [0.25, 0.88], [0.2, 0.95], [0, 0.95]], 0.22, TP); tube([hx, 0.1, hz], [hx, 0.43, hz], 0.03, FR);
    for (i = 0; i < 5; i++) { a = i * 1.257; tube([hx, 0.12, hz], [hx + Math.cos(a) * 0.29, 0.08, hz + Math.sin(a) * 0.29], 0.018, FR); ball(hx + Math.cos(a) * 0.29, 0.035, hz + Math.sin(a) * 0.29, 0.035, '#D8D3CA'); }
    [-1, 1].forEach(function (o) { tube([hx + o * 0.28, 0.46, hz + 0.16], [hx + o * 0.3, 0.65, hz + 0.18], 0.014, FR); path([[hx + o * 0.3, 0.67, hz + 0.2], [hx + o * 0.3, 0.67, hz - 0.12]], 0.024, TP); ball(hx + o * 0.3, 0.67, hz - 0.12, 0.024, TP); });
    path([[hx - 0.17, 0.63, hz + 0.06], [hx + 0.17, 0.63, hz + 0.06]], 0.105, '#F4E68E'); [-1, 1].forEach(function (d) { ball(hx + d * 0.17, 0.63, hz + 0.06, 0.105, '#F4E68E'); });
    [[-0.2, 0.05, 0], [-0.13, -0.05, 1], [-0.06, 0.06, 2], [0.2, -0.02, 0], [0.13, 0.06, 1]].forEach(function (p) { // 抱枕上的小花
      [-1, 1].forEach(function (sd) { var yy = 0.63 + p[1], zz = hz + 0.06 + sd * Math.sqrt(0.0112 - p[1] * p[1]); for (var k = 0; k < 5; k++) ball(hx + p[0] * 0.8 + Math.cos(k * 1.257) * 0.015, yy + Math.sin(k * 1.257) * 0.015, zz, 0.0105, ['#E77FB0', '#5FA9DA', '#D9559A'][p[2]]); ball(hx + p[0] * 0.8, yy, zz, 0.009, '#F7C843'); }); });
    // 客人的藤編椅：鍍鉻懸臂腳、米白坐墊、點點靠枕
    var gx = nx - 0.16, gz = nz - 0.6; box(gx, 0.43, gz, 0.46, 0.055, 0.44, '#F3EDE0'); for (i = 0; i < 4; i++) ball(gx + (i % 2 ? 0.1 : -0.1), 0.486, gz + (i > 1 ? 0.1 : -0.1), 0.01, '#DDD5C5');
    [-1, 1].forEach(function (d) { var X = gx + d * 0.23; path([[X, 0.84, gz - 0.29], [X, 0.46, gz - 0.21], [X, 0.42, gz - 0.16], [X, 0.42, gz + 0.18], [X, 0.38, gz + 0.22], [X, 0.05, gz + 0.22], [X, 0.02, gz + 0.18], [X, 0.02, gz - 0.24]], 0.013, CR); }); tube([gx - 0.23, 0.02, gz - 0.24], [gx + 0.23, 0.02, gz - 0.24], 0.013, CR);
    var by = 0.8, bz = gz - 0.27; [-1, 1].forEach(function (d) { box(gx, by + d * 0.105 - 0.02, bz, 0.48, 0.04, 0.026, '#C98F52', 7); box(gx + d * 0.22, by - 0.1, bz, 0.04, 0.2, 0.026, '#C98F52', 7); });
    var cane = makeTex(cv(512, 256, function (c) { c.fillStyle = 'rgba(224,186,110,.96)'; c.fillRect(0, 0, 512, 256); c.globalCompositeOperation = 'destination-out'; for (var u = 0; u < 34; u++) for (var v = 0; v < 18; v++) { c.beginPath(); c.arc(8 + u * 15.4 + (v % 2 ? 7.7 : 0), 8 + v * 14.6, 4.7, 0, 6.3); c.fill(); } c.globalCompositeOperation = 'source-over'; c.strokeStyle = 'rgba(160,116,52,.4)'; c.lineWidth = 1.2; for (u = -18; u < 40; u++) { c.beginPath(); c.moveTo(u * 15.4, 0); c.lineTo(u * 15.4 + 148, 256); c.moveTo(u * 15.4 + 148, 0); c.lineTo(u * 15.4, 256); c.stroke(); } }));
    pic(cane, [gx, by, bz - 0.004], B, 0.2, 0.088); pic(cane, [gx, by, bz + 0.004], F, 0.2, 0.088);
    var dots = makeTex(cv(512, 384, function (c) { c.fillStyle = '#F7F4EC'; c.beginPath(); c.moveTo(8, 8); c.quadraticCurveTo(256, 44, 504, 8); c.quadraticCurveTo(474, 192, 504, 376); c.quadraticCurveTo(256, 344, 8, 376); c.quadraticCurveTo(38, 192, 8, 8); c.fill(); c.save(); c.clip(); c.fillStyle = '#23262E'; for (var v = 0; v < 13; v++) for (var u = 0; u < 17; u++) { c.beginPath(); c.arc(14 + u * 31 + (v % 2 ? 15 : 0), 16 + v * 30, 4.4, 0, 6.3); c.fill(); } var g = c.createRadialGradient(256, 180, 80, 256, 192, 300); g.addColorStop(0, 'rgba(120,110,95,0)'); g.addColorStop(1, 'rgba(120,110,95,.3)'); c.fillStyle = g; c.fillRect(0, 0, 512, 384); c.restore(); }));
    oval(gx, gz - 0.17, [[0, 0.5], [0.14, 0.53], [0.165, 0.64], [0.14, 0.75], [0, 0.78]], 0.3, '#F1EDE3'); pic(dots, [gx, 0.64, gz - 0.115], F, 0.21, 0.155); pic(dots, [gx, 0.64, gz - 0.225], B, 0.21, 0.155);
    for (var v = 0; v < 7; v++) for (i = 0; i < 16; i++) { var yk = 0.535 + v * 0.036, rk = 0.165 * Math.sqrt(Math.max(0.05, 1 - Math.pow((yk - 0.64) / 0.142, 2))); a = (i + (v % 2) / 2) * 0.3927; ball(gx + Math.cos(a) * rk, yk, gz - 0.17 + Math.sin(a) * rk * 0.3, 0.0052, '#23262E'); }
    // 牆邊的鐵網籃
    var wx = x1 - 0.18, wz = nz - 0.56, w2 = 0.16, d2 = 0.2; [[0.42, 1], [0.2, 0.86]].forEach(function (l) { var A = w2 * l[1], D = d2 * l[1]; path([[wx - A, l[0], wz - D], [wx + A, l[0], wz - D], [wx + A, l[0], wz + D], [wx - A, l[0], wz + D], [wx - A, l[0], wz - D]], 0.006, CR); });
    for (i = 0; i <= 8; i++) { a = -1 + i / 4;[-1, 1].forEach(function (d) { tube([wx + a * w2, 0.42, wz + d * d2], [wx + a * w2 * 0.86, 0.2, wz + d * d2 * 0.86], 0.0022, CR); tube([wx + d * w2, 0.42, wz + a * d2], [wx + d * w2 * 0.86, 0.2, wz + a * d2 * 0.86], 0.0022, CR); }); tube([wx + a * w2 * 0.86, 0.2, wz - d2 * 0.86], [wx + a * w2 * 0.86, 0.2, wz + d2 * 0.86], 0.0022, CR); }
    [0.28, 0.35].forEach(function (yy) { var k = 0.86 + (yy - 0.2) * 0.636, A = w2 * k, D = d2 * k; path([[wx - A, yy, wz - D], [wx + A, yy, wz - D], [wx + A, yy, wz + D], [wx - A, yy, wz + D], [wx - A, yy, wz - D]], 0.0022, CR); });
    [-1, 1].forEach(function (d) { path([[wx + d * w2, 0.44, wz + d2], [wx + d * (w2 + 0.015), 0.02, wz + d2 + 0.03], [wx + d * (w2 + 0.015), 0.02, wz - d2 - 0.03], [wx + d * w2, 0.44, wz - d2]], 0.009, CR); });
    // 木質展示櫃：雜誌、抽屜，上面擺滿小物
    var kx = HW - 0.33, kw = 0.54, kd = 0.36, kz = pz - kd / 2, kf = pz - kd; [-1, 1].forEach(function (d) { [kf + 0.01, pz - 0.01].forEach(function (z) { tube([kx + d * kw / 2, 0, z], [kx + d * kw / 2, 1.14, z], 0.008, CR); }); box(kx + d * (kw / 2 - 0.02), 0.07, kz, 0.014, 1.02, kd - 0.02, W, 7); });
    [0.07, 0.29, 0.51, 0.75, 1.08].forEach(function (yy) { box(kx, yy, kz, kw - 0.02, 0.016, kd - 0.01, W, 7); }); box(kx, 0.07, pz - 0.015, kw - 0.04, 1.02, 0.012, W, 7);
    [0.09, 0.31].forEach(function (yy) { box(kx, yy, kf + 0.02, kw - 0.05, 0.195, 0.016, W, 7); }); box(kx, 0.77, kf + 0.1, kw - 0.05, 0.31, 0.012, '#DDB47C', 7); box(kx, 0.765, kf + 0.03, kw - 0.03, 0.03, 0.05, W, 7);
    box(kx + 0.13, 0.53, kf + 0.12, 0.2, 0.17, 0.16, '#4A3228', 7); for (i = 0; i < 4; i++) { box(kx + 0.13, 0.567 + i * 0.04, kf + 0.039, 0.2, 0.003, 0.003, '#241712'); ball(kx + 0.13, 0.55 + i * 0.04, kf + 0.037, 0.005, '#D9B45A'); }
    var mag = function (w, h, bg, tt, tc, ppl, foot) { return makeTex(cv(w, h, function (c) { var g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, bg[0]); g.addColorStop(1, bg[1]); c.fillStyle = g; c.fillRect(0, 0, w, h); ppl.forEach(function (p) { c.fillStyle = p[3]; c.beginPath(); c.ellipse(p[0] * w, p[1] * h + p[2] * 2.6, p[2] * 1.35, p[2] * 2.2, 0, 0, 6.3); c.fill(); c.fillStyle = '#3A2A26'; c.beginPath(); c.arc(p[0] * w, p[1] * h, p[2] * 0.95, 0, 6.3); c.fill(); c.fillStyle = '#EBCDB9'; c.beginPath(); c.ellipse(p[0] * w, p[1] * h + p[2] * 0.18, p[2] * 0.58, p[2] * 0.72, 0, 0, 6.3); c.fill(); }); if (foot) { c.fillStyle = '#F6F4EF'; c.fillRect(0, h * 0.74, w, h * 0.26); } c.fillStyle = tc; c.textAlign = 'center'; c.font = 'bold ' + (foot ? h * 0.15 : w * 0.2) + 'px Georgia,serif'; c.fillText(tt, w / 2, foot ? h * 0.92 : h * 0.15); })); };
    pic(mag(256, 340, ['#5E7C86', '#93A6AB'], 'STYLE', '#F2D7DC', [[0.3, 0.36, 20, '#F0EDEA'], [0.62, 0.33, 20, '#E6E0DE'], [0.45, 0.5, 22, '#F7F4F1'], [0.74, 0.58, 21, '#C9D3D8'], [0.26, 0.64, 21, '#EBD5D4']]), [kx + 0.115, 0.905, kf + 0.052], B, 0.098, 0.128);
    pic(mag(300, 220, ['#C9B7AE', '#8E7F86'], 'COLOR', '#1E1E1E', [[0.16, 0.34, 17, '#5C6E8A'], [0.33, 0.3, 17, '#EDE7DD'], [0.5, 0.33, 17, '#6B4A3C'], [0.67, 0.3, 17, '#3A3F48'], [0.84, 0.34, 17, '#B98A8E']], 1), [kx - 0.115, 0.875, kf + 0.05], B, 0.112, 0.082);
    pic(mag(300, 220, ['#E9B9C4', '#D98FA6'], 'PINK', '#B03A64', [[0.2, 0.36, 17, '#F4E3E6'], [0.4, 0.32, 17, '#3A3036'], [0.6, 0.35, 17, '#F0D5DC'], [0.8, 0.33, 17, '#5A4650']], 1), [kx - 0.11, 0.605, kf + 0.05], B, 0.11, 0.075);
    var ky = 1.096; box(kx - 0.1, ky, pz - 0.09, 0.26, 0.27, 0.05, '#FCFCFA'); // 裝滿玩偶的白框
    pic(makeTex(cv(256, 256, function (c) { c.fillStyle = '#EFD9A8'; c.fillRect(0, 0, 256, 256); for (var k = 0; k < 26; k++) { var X = 26 + (k * 83 % 205), Y = 30 + (k * 57 % 198), R = 19 + k % 3 * 7; c.fillStyle = ['#F6E27A', '#FBF1D8', '#EE7FAE', '#6DBBE0', '#F6E27A', '#E2574C'][k % 6]; c.beginPath(); c.arc(X, Y, R, 0, 6.3); c.fill(); c.strokeStyle = 'rgba(120,80,40,.22)'; c.lineWidth = 2; c.stroke(); if (k % 6 < 2 || k % 6 === 4) { c.fillStyle = '#3B78B8'; c.beginPath(); c.arc(X - R * 0.32, Y, 2.8, 0, 6.3); c.arc(X + R * 0.32, Y, 2.8, 0, 6.3); c.fill(); c.fillStyle = '#E2574C'; c.beginPath(); c.arc(X, Y + 5, 2.2, 0, 6.3); c.fill(); } } })), [kx - 0.1, ky + 0.135, pz - 0.117], B, 0.112, 0.117);
    box(kx - 0.05, ky + 0.27, pz - 0.08, 0.085, 0.055, 0.03, '#7CC0E4'); box(kx - 0.05, ky + 0.28, pz - 0.096, 0.07, 0.03, 0.003, '#F6E27A'); box(kx + 0.13, ky, pz - 0.08, 0.17, 0.21, 0.016, '#1C1C1F'); box(kx + 0.13, ky + 0.11, pz - 0.09, 0.028, 0.04, 0.003, '#D9546E');
    box(kx + 0.03, ky, kf + 0.08, 0.16, 0.075, 0.07, '#F1E8D6'); box(kx + 0.03, ky + 0.008, kf + 0.043, 0.145, 0.056, 0.004, '#A8875C'); box(kx + 0.03, ky + 0.033, kf + 0.04, 0.05, 0.008, 0.002, '#E2C57E');
    lathe(kx + 0.19, kf + 0.13, [[0.035, ky], [0.04, ky + 0.07], [0.034, ky + 0.085], [0, ky + 0.085]], '#F6E27A', 0, 16); tube([kx + 0.17, ky + 0.08, kf + 0.13], [kx + 0.14, ky + 0.13, kf + 0.13], 0.011, '#EE7FAE'); tube([kx + 0.2, ky + 0.08, kf + 0.13], [kx + 0.23, ky + 0.13, kf + 0.13], 0.011, '#4FA9D8'); ball(kx + 0.16, ky + 0.075, kf + 0.095, 0.014, '#F0913A');
    lathe(kx - 0.12, kf + 0.08, [[0.06, ky], [0.064, ky + 0.03], [0.055, ky + 0.03], [0, ky + 0.01]], '#C3A9C4', 0, 18); box(kx - 0.2, ky, kf + 0.1, 0.07, 0.075, 0.04, '#1E1F22');
    plush(kx - kw / 2 - 0.03, 1.0, kf + 0.02, 1.0, '#5FB4DA'); box(HW - 0.008, 1.22, pz - 0.62, 0.012, 0.07, 0.12, '#FFFFFF'); for (i = 0; i < 3; i++) box(HW - 0.016, 1.235, pz - 0.585 - i * 0.032, 0.006, 0.04, 0.026, '#F1F1EE');
    // 白色三層推車＋小垃圾桶
    var tx = HW - 1.0, tz = pz - 0.2; [0.14, 0.42, 0.7].forEach(function (yy) { box(tx, yy, tz, 0.36, 0.012, 0.26, WH); [-1, 1].forEach(function (d) { box(tx + d * 0.18, yy, tz, 0.008, 0.085, 0.26, WH); box(tx, yy, tz + d * 0.13, 0.36, 0.085, 0.008, WH); }); });
    [-1, 1].forEach(function (d) { [-1, 1].forEach(function (g) { tube([tx + d * 0.19, 0.06, tz + g * 0.09], [tx + d * 0.19, 0.8, tz + g * 0.09], 0.011, '#F1F0EC'); ball(tx + d * 0.19, 0.028, tz + g * 0.1, 0.028, '#D9D9D6'); }); });
    for (i = 0; i < 12; i++) lathe(tx - 0.13 + (i % 6) * 0.05, tz - 0.05 + Math.floor(i / 6) * 0.08, [[0.013, 0.712], [0.013, 0.765], [0.007, 0.775], [0.007, 0.812], [0, 0.812]], ['#C9D36A', '#8A7F62', '#E3B8B0', '#6F7A5A', '#F2EFE8', '#A8485A', '#D9C2A0'][i % 7], 0, 8);
    lathe(tx + 0.02, tz - 0.05, [[0.035, 0.152], [0.035, 0.24], [0.012, 0.265], [0.014, 0.29], [0, 0.29]], '#E8C9C2', 0, 12); box(tx - 0.03, 0.432, tz, 0.2, 0.05, 0.16, '#D9DBDB');
    box(tx - 0.13, 0.42, tz - 0.2, 0.2, 0.26, 0.13, '#F6F6F4'); box(tx - 0.13, 0.68, tz - 0.2, 0.21, 0.025, 0.14, '#E2E4E4');
    shade(nx, nz, 0.8, 0.5); shade(hx, hz, 0.42, 0.4); shade(gx, gz, 0.4, 0.4); shade(kx, kz, 0.42, 0.32); shade(tx, tz, 0.32, 0.26); shade(wx, wz, 0.25, 0.28);
  }
  function mannequinPlain(x, z) { box(x, 0, z, 0.3, 0.03, 0.3, '#C08F55'); tube([x, 0.03, z], [x, 0.75, z], 0.016, '#C08F55'); oval(x, z, [[0.24, 0.42], [0.17, 0.95], [0.13, 1.14], [0.165, 1.35], [0.1, 1.47], [0.05, 1.5], [0.05, 1.56], [0, 1.58]], 0.68, '#D9D2BE'); shade(x, z, 0.32, 0.3); }
  function addCard(p, c, n, out, hw, hh, table, zone) { cards.push({ p: p, c: c, n: n, out: out, hw: hw, hh: hh, table: table, zone: zone, tex: texHold, ph: Math.random() * 6.28, pull: 0 }); }
  // 選到的衣服會從架上拿出來、轉正面
  function pulled(c) { var o = c.table ? 0.3 : 0.42; return [c.c[0] + c.out[0] * o, c.c[1] + (c.table ? 0 : 0.02), c.c[2] + c.out[2] * o]; }
  function ss(k) { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }
  function railAt(R) { var p = Math.max(0, Math.min(R.x.length - 1, R.P)), i = Math.floor(p); return R.x[i] + ((R.x[i + 1] === undefined ? R.x[i] : R.x[i + 1]) - R.x[i]) * (p - i); }
  // 翻衣架：選到的那件拉出來轉正面，左右兩邊的衣架往旁邊撥開；翻過去的會轉身掛回去
  function poseRun(c) {
    var R = c.run, o = ss(R.open), d = c.k - R.P, g = d < 0 ? -1 : 1, w = ss(Math.abs(d)), xj = R.x[c.k], xp = railAt(R), end = d > 0 ? R.len : 0, span = Math.max(0.05, Math.abs(end - xp));
    var x = xj + g * w * Math.min(0.3, span * 0.75) * Math.min(1, Math.abs(end - xj) / span) * o, e = ss(1 - Math.abs(d) * 1.5) * o, th = R.base + (-g * w - R.base) * o, C = Math.cos(th), S = Math.sin(th), n = [R.o[0] * C + R.d[0] * S, 0, R.o[2] * C + R.d[2] * S];
    c.pull = e; c.tx = x + th * 0.12; c.fn = n; c.at = [R.a[0] + R.d[0] * x + R.o[0] * 0.42 * e, c.c[1] + 0.02 * e, R.a[1] + R.d[2] * x + R.o[2] * 0.42 * e]; c.r = [n[2] * c.hw, 0, -n[0] * c.hw]; c.u = [0, c.hh, 0]; return c;
  }
  function pose(c) {
    if (c.run) return poseRun(c);
    if (c.pull <= 0) { c.r = [c.n[2] * c.hw, 0, -c.n[0] * c.hw]; c.u = [0, c.hh, 0]; c.at = c.c; c.fn = c.n; return c; }
    var k = c.pull, e = k * k * (3 - 2 * k), q = pulled(c), n = [c.n[0] + (c.out[0] - c.n[0]) * e, 0, c.n[2] + (c.out[2] - c.n[2]) * e], l = Math.hypot(n[0], n[2]);
    c.fn = n = [n[0] / l, 0, n[2] / l]; c.at = [0, 1, 2].map(function (i) { return c.c[i] + (q[i] - c.c[i]) * e; }); c.r = [n[2] * c.hw, 0, -n[0] * c.hw]; c.u = [0, c.hh, 0]; return c;
  }

  // ── 圖片：離客人近的先載 ────────────────────────────────────
  function pump() {
    if (!active) return;
    while (loading < 5 && queue.length) {
      var bi = 0, bd = 1e9;
      queue.forEach(function (c, i) { var d = Math.hypot(c.c[0] - cam.x, c.c[2] - Math.min(cam.z, -1)); if (d < bd) { bd = d; bi = i; } });
      load(queue.splice(bi, 1)[0]);
    }
  }
  function imgUrl(p) { return typeof thumb === 'function' ? thumb(p.images[0]) : p.images[0]; }
  function load(card) {
    loading++;
    var im = new Image(), mine = sig, done = function (ok) {
      loading--;
      if (ok && !card.hi && mine === sig && !gl.isContextLost()) { try { card.tex = makeTex(cardCanvas(im, card.p, card.table)); dirty = true; } catch (e) { } }
      pump();
    };
    im.crossOrigin = 'anonymous'; im.onload = function () { done(true); }; im.onerror = function () { done(false); };
    im.src = imgUrl(card.p);
  }

  // ── 外面的時間、天氣、節日 ───────────────────────────────────
  // 時間用台灣時間；天氣是店面所在的湖口（MET Norway，30 分鐘更新一次），查不到就只看時間
  var env = { O: [1, 1, 1], S0: [0.86, 0.9, 0.92], S1: [0.6, 0.74, 0.86], night: 0, cloud: 0.4, rain: 0, wet: 0, ev: '', works: false }, wx = null, envTimer = 0;
  var qs = new URLSearchParams(location.search); // 測試用：?hr=20&wx=rain&ev=cny
  function festival(md, y) {
    if (qs.get('ev') !== null) return qs.get('ev'); var c = document.documentElement.classList; if (c.contains('xmas')) return 'xmas'; if (c.contains('ny')) return 'ny';
    var day = function (s) { return Date.UTC(y, +s.slice(0, 2) - 1, +s.slice(3)) / 864e5; }, now = day(md);
    var cny = { 2027: '02-06', 2028: '01-26', 2029: '02-13', 2030: '02-03' }[y], mid = { 2027: '09-15', 2028: '10-03', 2029: '09-22', 2030: '09-12' }[y];
    if (cny && now >= day(cny) - 10 && now <= day(cny) + 15) return 'cny'; // 過年前十天到元宵
    if (mid && now >= day(mid) - 7 && now <= day(mid) + 1) return 'moon'; if (md >= '10-20' && md <= '10-31') return 'halloween'; return '';
  }
  function setEnv() {
    var d = new Date(pNow() + 288e5), hr = qs.get('hr') !== null ? +qs.get('hr') : d.getUTCHours() + d.getUTCMinutes() / 60, md = d.toISOString().slice(5, 10), y = d.getUTCFullYear();
    var ss = Math.cos(6.28319 * ((Date.UTC(y, d.getUTCMonth(), d.getUTCDate()) - Date.UTC(y, 0, 0)) / 864e5 - 172) / 365), rise = 5.85 - 0.75 * ss, set = 18 + 0.8 * ss;
    var sm = function (a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, mix = function (a, b, k) { return a.map(function (v, i) { return v + (b[i] - v) * k; }); };
    var day = sm(rise - 0.4, rise + 0.5, hr) * (1 - sm(set - 0.3, set + 0.6, hr)), gold = Math.max(0, 1 - Math.abs(hr - set + 0.15) / 0.9, 1 - Math.abs(hr - rise - 0.15) / 0.8);
    var code = qs.get('wx') || (wx && wx.code) || 'partlycloudy', cl = /clearsky/.test(code) ? 0.05 : /fair/.test(code) ? 0.25 : /partly/.test(code) ? 0.5 : 0.95, wet = /rain|sleet|snow/.test(code), rn = !wet ? 0 : /heavy/.test(code) ? 1 : /light/.test(code) ? 0.3 : 0.6;
    if (wet && /showers/.test(code)) cl = 0.8; gold *= 1 - cl * 0.75;
    env.night = 1 - day; env.cloud = cl; env.rain = rn; env.wet = wet ? 1 : 0; env.ev = festival(md, y); env.works = (env.ev === 'ny' && env.night > 0.6 && (!wet || party())) || finale();
    env.O = mix(mix([0.2, 0.235, 0.33], mix([1.05, 1.02, 0.96], [0.84, 0.87, 0.9], cl), day), [1.0, 0.76, 0.6], gold * 0.6); if (wet) env.O = env.O.map(function (v) { return v * (0.92 - rn * 0.08); });
    env.S0 = mix(mix([0.12, 0.15, 0.24], mix([0.80, 0.89, 0.95], [0.78, 0.81, 0.83], cl), day), [0.99, 0.72, 0.5], gold * 0.85); env.S1 = mix(mix([0.03, 0.05, 0.12], mix([0.36, 0.62, 0.88], [0.62, 0.67, 0.71], cl), day), [0.5, 0.5, 0.68], gold * 0.6);
    var nm = /thunder/.test(code) ? '雷雨' : wet ? (/showers/.test(code) ? '陣雨' : /heavy/.test(code) ? '大雨' : /light/.test(code) ? '小雨' : '有雨') : /clearsky/.test(code) ? (day > 0.5 ? '晴天' : '晴朗') : /fair/.test(code) ? '晴時多雲' : /partly/.test(code) ? '多雲' : /fog/.test(code) ? '有霧' : '陰天';
    if (wxEl) { wxEl.style.display = wx ? '' : 'none'; if (wx) wxEl.innerHTML = '<b>湖口 ' + Math.round(wx.temp) + '°・' + nm + '</b><small>天氣資料 MET Norway</small>'; }
    dirty = true;
  }
  function loadWx() {
    setEnv(); var KEY = 's3_wx'; try { var c = JSON.parse(localStorage.getItem(KEY)); if (c && Date.now() - c.at < 18e5) { wx = c; setEnv(); return; } } catch (e) { }
    fetch('https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=24.90&lon=121.04').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) {
      var ts = j.properties.timeseries, now = Date.now(), b = ts[0]; ts.forEach(function (q) { if (Date.parse(q.time) <= now) b = q; });
      var nx = b.data.next_1_hours || b.data.next_6_hours; wx = { at: now, temp: +b.data.instant.details.air_temperature, code: String(nx.summary.symbol_code) }; try { localStorage.setItem(KEY, JSON.stringify(wx)); } catch (e) { } if (active) { setEnv(); }
    }).catch(function () { });
  }

  // ── 小店員 ─────────────────────────────────────────────────
  // 跟著客人換位置、會揮手；點他可以請他挑衣服、看天氣推薦、帶去美甲區
  var halo = null, texHalo = null, K = null, talking = false, lastPick = -1;
  var SPOTS = [[1.62, -3.35], [0.95, -4.75], [0.95, -6.95], [0.2, -8.6], [-0.35, -9.75]]; // 站的位置：0 門口、2 店中、4 櫃檯前，其他是路過
  function makeClerk() {
    var out = [], parts = [], piv = {}, cur = null, xm = document.documentElement.classList.contains('xmas'), ny = document.documentElement.classList.contains('ny');
    var part = function (id, p) { if (cur) cur.b = out.length / 10; cur = { id: id, p: p, a: out.length / 10 }; parts.push(cur); };
    var ell = function (x, y, z, rx, ry, rz, col, seg, tilt) { // 平滑的橢圓球；大片頭髮會帶髮絲明暗
      var hr = col === '#6A4636' && rx > 0.08, big = rx > 0.2;
      var c = hex(col), N = seg || 16, M = Math.round(N * 0.6), C = Math.cos(tilt || 0), S = Math.sin(tilt || 0), g = function (i, j) { var a = -1.5708 + 3.14159 * j / M, b = 6.28319 * i / N, nx = Math.cos(a) * Math.cos(b), ny2 = Math.sin(a), nz = Math.cos(a) * Math.sin(b), px = nx * rx, py = ny2 * ry, qx = nx / rx, qy = ny2 / ry, qz = nz / rz, l = Math.hypot(qx, qy, qz); qx /= l; qy /= l; return [x + px * C - py * S, y + px * S + py * C, z + nz * rz, qx * C - qy * S, qx * S + qy * C, qz / l, !hr ? 1 : big ? 1 + 0.075 * Math.sin((i % N) * 1.885) * Math.cos(a) + 0.22 * Math.exp(-Math.pow((a - 0.62) / 0.2, 2)) : 1 + 0.045 * Math.sin(px * 160) + 0.1 * Math.max(0, Math.sin(a))]; };
      for (var j = 0; j < M; j++) for (var i = 0; i < N; i++) [g(i, j), g(i + 1, j), g(i + 1, j + 1), g(i, j), g(i + 1, j + 1), g(i, j + 1)].forEach(function (v) { out.push(v[0], v[1], v[2], v[3], v[4], v[5], c[0] * v[6], c[1] * v[6], c[2] * v[6], 16); });
    };
    var lat = function (pr, col, a0, a1, sz) { var c = hex(col), N = 28; a0 = a0 || 0; a1 = a1 || 6.28319; for (var j = 0; j < pr.length - 1; j++) for (var i = 0; i < N; i++) { var P = pr[j], Q = pr[j + 1], l = Math.hypot(Q[0] - P[0], Q[1] - P[1]) || 1, nr = (Q[1] - P[1]) / l, nv = (P[0] - Q[0]) / l, v = function (R, k) { var a = a0 + (a1 - a0) * k / N; return [Math.cos(a) * R[0], R[1], Math.sin(a) * R[0] * (sz || 1), Math.cos(a) * nr, nv, Math.sin(a) * nr]; }; [v(P, i), v(P, i + 1), v(Q, i + 1), v(P, i), v(Q, i + 1), v(Q, i)].forEach(function (q) { out.push(q[0], q[1], q[2], q[3], q[4], q[5], c[0], c[1], c[2], 16); }); } };
    var sweep = function (P, col, hair) { // 沿著曲線的管子（帽子、嘴巴），P: [x,y,z,rx,rz]
      var c = hex(col), N = hair ? 60 : 24, sh = function (j, i) { if (!hair) return 1; var u = j / (P.length - 1); return 1 + 0.075 * Math.sin(i * 1.885) + 0.05 * Math.sin(i * 3.142 + 1) + 0.16 * Math.exp(-Math.pow((u - 0.2) / 0.08, 2)) - 0.1 * u; }, g = function (j, i) { var p = P[j], q = P[Math.min(P.length - 1, j + 1)], o = P[Math.max(0, j - 1)], tx = q[0] - o[0], ty = q[1] - o[1], tl = Math.hypot(tx, ty) || 1, a = 6.28319 * i / N, ux = ty / tl, uy = -tx / tl, C = Math.cos(a), S = Math.sin(a), sl = (o[3] - q[3]) / tl, nx = ux * C + tx / tl * sl, ny = uy * C + ty / tl * sl, l = Math.hypot(nx, ny, S); var w = hair && j > P.length - 5 ? Math.sin(i * 1.885) * 0.007 : 0, k = sh(j, i % N); return [p[0] + ux * C * p[3], p[1] + uy * C * p[3] + w, p[2] + S * p[4], nx / l, ny / l, S / l, k]; };
      for (var j = 0; j < P.length - 1; j++) for (var i = 0; i < N; i++) [g(j, i), g(j, i + 1), g(j + 1, i + 1), g(j, i), g(j + 1, i + 1), g(j + 1, i)].forEach(function (v) { out.push(v[0], v[1], v[2], v[3], v[4], v[5], c[0] * v[6], c[1] * v[6], c[2] * v[6], 16); });
    };
    var SK = '#F7DECB', HR = '#6A4636', KN = '#F6EFE2', AP = '#B58D69', SH = '#5A3D2E';
    part('body', [0, 0, 0]); lat([[0.168, 0.27], [0.172, 0.29], [0.15, 0.42], [0.122, 0.56], [0.1, 0.63], [0.045, 0.67]], KN, 0, 0, 0.88); lat([[0, 0.272], [0.168, 0.27]], '#E6DAC8', 0, 0, 0.88);
    lat([[0.181, 0.31], [0.182, 0.33], [0.16, 0.44], [0.133, 0.56], [0.118, 0.6]], AP, 0.35, 2.79, 0.9); lat([[0.166, 0.425], [0.164, 0.45]], '#9C7552', 0, 0, 0.9); [-1, 1].forEach(function (d) { ell(d * 0.062, 0.625, 0.05, 0.012, 0.045, 0.034, AP, 10, d * 0.25); });
    ell(0, 0.395, 0.143, 0.05, 0.034, 0.013, '#A37C5A', 12); ell(0, 0.665, 0.03, 0.062, 0.022, 0.05, '#FFFDF8', 14); ell(0.03, 0.44, -0.15, 0.045, 0.022, 0.014, '#9C7552', 10, 0.4); ell(-0.03, 0.44, -0.15, 0.045, 0.022, 0.014, '#9C7552', 10, -0.4);
    [['legR', -0.06], ['legL', 0.06]].forEach(function (q) { part(q[0], [q[1], 0.3, 0]); ell(q[1], 0.2, 0, 0.041, 0.13, 0.041, SK, 12); ell(q[1], 0.095, 0, 0.044, 0.055, 0.044, '#FFFDF8', 12); ell(q[1], 0.04, 0.018, 0.053, 0.04, 0.076, SH, 14); });
    [['armR', -1], ['armL', 1]].forEach(function (q) { var d = q[1]; part(q[0], [d * 0.1, 0.6, 0]); ell(d * 0.128, 0.53, 0, 0.041, 0.095, 0.043, KN, 14, d * 0.22); ell(d * 0.15, 0.445, 0.008, 0.036, 0.055, 0.038, KN, 12, d * 0.15); ell(d * 0.156, 0.385, 0.012, 0.031, 0.036, 0.031, SK, 12); });
    part('head', [0, 0.68, 0]); ell(0, 0.865, 0, 0.2, 0.18, 0.182, SK, 28); [-1, 1].forEach(function (d) { ell(d * 0.112, 0.807, 0.142, 0.032, 0.018, 0.012, '#F4B3A6', 12, d * -0.12); ell(d * 0.078, 0.899, 0.168, 0.024, 0.005, 0.006, HR, 8, d * -0.1); });
    ell(0, 0.9, -0.032, 0.212, 0.19, 0.188, HR, 60); // 後腦與瀏海
    [[-0.125, 0.95, 0.105, 0.088, 0.055, 0.058, 0.8], [-0.045, 0.972, 0.142, 0.085, 0.05, 0.05, 0.32], [0.055, 0.968, 0.14, 0.09, 0.054, 0.052, -0.35], [0.13, 0.948, 0.102, 0.086, 0.056, 0.06, -0.8]].forEach(function (b) { ell(b[0], b[1], b[2], b[3], b[4], b[5], HR, 14, b[6]); });
    // 長直髮：背後一整片，臉旁兩束垂到胸前
    var bk = [], i; for (i = 0; i <= 20; i++) { var h = i / 20, tp = h > 0.9 ? Math.sqrt(Math.max(0, 1 - Math.pow((h - 0.9) / 0.1, 2))) : 1, top = Math.sqrt(Math.min(1, h / 0.22 + 0.02)); bk.push([0, 1.04 - h * 0.6, -0.055 - Math.sin(Math.min(1, h * 1.4) * 1.57) * 0.05, (0.218 - Math.pow(h, 1.5) * 0.05) * top * (0.85 + 0.15 * tp) * (tp || 0.02), (0.158 - h * 0.095) * top * (tp || 0.02)]); } sweep(bk, HR, 1);
    [-1, 1].forEach(function (d) { var lk = []; for (var i = 0; i <= 18; i++) { var h = i / 18, tp = h > 0.72 ? Math.sqrt(Math.max(0.0004, 1 - Math.pow((h - 0.72) / 0.28, 2))) : 1, top = Math.sqrt(Math.min(1, h / 0.25 + 0.01)); lk.push([d * (0.125 + Math.sin(Math.min(1, h * 2.6) * 1.57) * 0.072 - h * h * 0.055), 1.01 - h * 0.49, 0.015 + h * 0.095, 0.037 * tp * top, (0.096 - h * 0.052) * tp * top]); } sweep(lk, HR, 1); });
    if (xm) { ell(0, 1.022, -0.005, 0.208, 0.036, 0.2, '#FFFDF8', 24); var hat = []; for (var i = 0; i <= 14; i++) { var k = i / 14; hat.push([0.005 + k * k * 0.175, 1.035 + Math.sin(k * 2.15) * 0.145, -0.012 - k * 0.05, 0.19 * Math.pow(1 - k, 0.72) + 0.012, 0.176 * Math.pow(1 - k, 0.72) + 0.012]); } sweep(hat, '#CF4B40'); ell(0.187, 1.13, -0.064, 0.04, 0.04, 0.04, '#FFFDF8', 14); }
    if (ny) { lat([[0.098, 1.05], [0.05, 1.18], [0.006, 1.3]], '#D9B45A'); lat([[0.082, 1.092], [0.074, 1.112]], '#FFF6DE'); lat([[0.056, 1.165], [0.049, 1.183]], '#FFF6DE'); ell(0, 1.305, 0, 0.026, 0.026, 0.026, '#FFF6DE', 12); }
    ell(0, 0.822, 0.18, 0.01, 0.007, 0.007, '#EDBFA9', 8); var mo = []; for (i = 0; i <= 12; i++) { var u = i / 6 - 1; mo.push([u * 0.027, 0.789 + u * u * 0.012, 0.1735 - u * u * 0.003, 0.0045, 0.004]); } sweep(mo, '#A8543F'); [-1, 1].forEach(function (d) { ell(d * 0.027, 0.801, 0.1705, 0.0046, 0.0046, 0.004, '#A8543F', 6); });
    part('eyes', [0, 0.85, 0]); [-1, 1].forEach(function (d) { ell(d * 0.075, 0.85, 0.162, 0.021, 0.029, 0.013, '#35231C', 16); ell(d * 0.075 - 0.007, 0.861, 0.173, 0.0072, 0.0085, 0.004, '#FFFFFF', 8); ell(d * 0.075 + 0.008, 0.839, 0.1735, 0.0038, 0.0045, 0.003, '#E9D5C6', 6); });
    cur.b = out.length / 10;
    var old = K; if (old) gl.deleteTexture(old.tag);
    K = old || { x: SPOTS[0][0], z: SPOTS[0][1], at: 0, yaw: 0, face: Math.PI, wave: 0, blink: 2000, said: {}, text: '', until: 0, walk: 0, hop: 0, vao: gl.createVertexArray(), buf: gl.createBuffer() };
    K.src = new Float32Array(out); K.dst = new Float32Array(out); K.parts = parts; K.n = out.length / 10; K.sh = { c: [K.x, 0.016, K.z], r: [0.25, 0, 0], u: [0, 0, 0.22] }; shadows.push(K.sh);
    K.tag = makeTex(cv(256, 112, function (c) { c.fillStyle = '#FFFDF8'; c.font = '66px "Snell Roundhand","Savoye LET","Segoe Script","Dancing Script",cursive'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('WanWan', 128, 60); }));
    gl.bindVertexArray(K.vao); gl.bindBuffer(gl.ARRAY_BUFFER, K.buf); gl.bufferData(gl.ARRAY_BUFFER, K.dst, gl.DYNAMIC_DRAW); [[0, 3, 0], [1, 3, 12], [2, 4, 24]].forEach(function (a) { gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], gl.FLOAT, false, 40, a[2]); }); gl.bindVertexArray(null);
  }
  function tickClerk(t, dt) {
    var inside = inn(), dx = cam.x - K.x, dz = cam.z - K.z, d = Math.hypot(dx, dz), want = K.goal || 0;
    if (inside && focus < 0) want = cam.z > -4.7 ? 0 : cam.z > -5.1 ? want : cam.z > -8.3 ? 2 : cam.z > -8.7 ? want : 4; K.goal = want; K.moving = false;
    if (K.hold && (glide || talking)) { /* 客人在找她：站著等 */ } else if ((K.hold = 0) || reduce) { if (K.at !== want) { K.at = want; K.x = SPOTS[want][0]; K.z = SPOTS[want][1]; dirty = true; } }
    else if (K.at !== want || K.x !== SPOTS[K.at][0] || K.z !== SPOTS[K.at][1]) {
      var P = SPOTS[K.at], ex = P[0] - K.x, ez = P[1] - K.z, el = Math.hypot(ex, ez), st = 0.00155 * dt; K.moving = true; if (el > 0.001) K.face = Math.atan2(ex, ez);
      if (el <= st) { K.x = P[0]; K.z = P[1]; if (K.at !== want) K.at += want > K.at ? 1 : -1; else K.moving = false; } else { K.x += ex / el * st; K.z += ez / el * st; }
    }
    K.walk += ((K.moving ? 1 : 0) - K.walk) * Math.min(1, dt / 110); if (K.walk < 0.01) K.walk = 0;
    var ty = K.moving ? K.face : Math.atan2(dx, dz), dy = Math.atan2(Math.sin(ty - K.yaw), Math.cos(ty - K.yaw)); K.yaw += dy * (reduce ? 1 : 1 - Math.exp(-dt / 140));
    if (K.wave > 0) K.wave = Math.max(0, K.wave - dt);
    // 打招呼：進店一次、走到櫃檯一次
    if (inside && !glide && focus < 0 && !talking && !K.moving) {
      if (!K.said.hi) { K.said.hi = 1; K.wave = 2600; clerkSay('歡迎光臨！慢慢逛，要幫忙可以點我', 6500, t); }
      else if (K.at === 4 && !K.said.desk && d < 4) { K.said.desk = 1; K.wave = 1500; clerkSay('這邊是櫃檯和美甲區喔', 5500, t); }
    }
    if (K.until && t > K.until) { K.until = 0; K.text = ''; dirty = true; }
    var sh = d > 0.55; if (sh !== K.show) { K.show = sh; dirty = true; } var ahead = basis && (-dx * basis.f[0] - dz * basis.f[2]) / (d || 1) > 0.45;
    if (inside && ahead && d < 7.5 && focus < 0 && K.show && !reduce && t - (K.last || 0) > (K.moving || K.wave ? 15 : 38)) { K.last = t; dirty = true; }
  }
  function clerkSay(s, ms, t) { K.text = s; K.until = (t || performance.now()) + ms; dirty = true; }
  function poseClerk(t) {
    if (!K) return; if (reduce) t = 0; K.sh.c[0] = K.x; K.sh.c[2] = K.show ? K.z : 99; if (!K.show) return;
    var w = K.walk, ph = t / 105, wv = Math.min(1, K.wave / 260, 1) * (K.wave > 0 ? 1 : 0); K.hop = Math.abs(Math.sin(ph)) * 0.022 * w + Math.sin(t / 620) * 0.0035;
    var bl = (t % 3700) < 130 || (t % 9100) < 120 ? 0.12 : 1, R = {
      body: [0, 0], legR: [Math.sin(ph) * 0.6 * w, 0], legL: [-Math.sin(ph) * 0.6 * w, 0], head: [talking ? Math.sin(t / 260) * 0.03 : 0, Math.sin(t / 1500) * 0.045 + (talking ? 0.07 : 0) + wv * 0.08],
      armR: [-Math.sin(ph) * 0.65 * w - wv * 0.12, -(wv * (1.95 + Math.sin(t / 95) * 0.3)) - 0.04 - Math.sin(t / 620) * 0.02], armL: [Math.sin(ph) * 0.65 * w, 0.04 + Math.sin(t / 620) * 0.02] }; R.eyes = R.head;
    var S = K.src, D = K.dst, Y = Math.sin(K.yaw), Z = Math.cos(K.yaw), hp = [0, 0.68, 0];
    K.parts.forEach(function (p) {
      var r = R[p.id], ca = Math.cos(r[0]), sa = Math.sin(r[0]), cb = Math.cos(r[1]), sb = Math.sin(r[1]), q = p.id === 'eyes' ? hp : p.p, legs = p.id[0] === 'l', ey = p.id === 'eyes';
      for (var i = p.a * 10, e = p.b * 10; i < e; i += 10) {
        var x = S[i] - q[0], y0 = ey ? p.p[1] + (S[i + 1] - p.p[1]) * bl : S[i + 1], y = y0 - q[1], z = S[i + 2] - q[2], nx = S[i + 3], ny = S[i + 4], nz = S[i + 5], a, b;
        a = x * cb - y * sb; b = x * sb + y * cb; x = a; y = b; a = nx * cb - ny * sb; b = nx * sb + ny * cb; nx = a; ny = b;
        a = y * ca - z * sa; b = y * sa + z * ca; y = a; z = b; a = ny * ca - nz * sa; b = ny * sa + nz * ca; ny = a; nz = b;
        x += q[0]; y += q[1] + (legs ? K.hop * w : K.hop); z += q[2];
        D[i] = K.x + x * Z + z * Y; D[i + 1] = y; D[i + 2] = K.z - x * Y + z * Z; D[i + 3] = nx * Z + nz * Y; D[i + 4] = ny; D[i + 5] = -nx * Y + nz * Z;
      }
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, K.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D);
  }
  function placeSay() { // 對話泡泡跟著小店員的頭
    if (!sayEl || !K) return; var x = K.x, y = 1.2, z = K.z, m = vp, W = canvas.clientWidth, Hh = canvas.clientHeight, w = m[3] * x + m[7] * y + m[11] * z + m[15], d = Math.hypot(cam.x - x, cam.z - z);
    var on = K.show && !talking && focus < 0 && inn() && w > 0.3 && d < 5.5, sx = 0, sy = 0; if (on) { sx = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * 0.5 + 0.5) * W; sy = (0.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * 0.5) * Hh; on = sx > 10 && sx < W - 10 && sy < Hh - 90; }
    if (on) { var s = K.text || '找我幫忙'; if (sayEl.textContent !== s) { sayEl.textContent = s; K.sw = sayEl.offsetWidth; K.shh = sayEl.offsetHeight; } if (!K.sw) { K.sw = sayEl.offsetWidth; K.shh = sayEl.offsetHeight; }
      sayEl.style.transform = 'translate(' + Math.round(Math.max(8, Math.min(W - K.sw - 8, sx - K.sw / 2))) + 'px,' + Math.round(Math.max(72, sy - K.shh - 10)) + 'px)'; }
    var v = on ? 'visible' : 'hidden'; if (sayEl.style.visibility !== v) sayEl.style.visibility = v;
  }
  function hitClerk(d, i) {
    if (!K || !K.show) return false; var l = Math.hypot(d[0], d[1], d[2]), best = 0;
    [0.15, 0.35, 0.55, 0.75, 0.95, 1.1].forEach(function (y) { var x = K.x - cam.x, Yy = y - cam.y, z = K.z - cam.z, t = (x * d[0] + Yy * d[1] + z * d[2]) / l; if (t > 0 && Math.hypot(x - d[0] / l * t, Yy - d[1] / l * t, z - d[2] / l * t) < 0.21) best = best ? Math.min(best, t) : t; });
    if (!best) return false; if (i >= 0) { var c = cards[i]; if (Math.hypot(c.at[0] - cam.x, c.at[1] - cam.y, c.at[2] - cam.z) < best) return false; } return true;
  }
  // ── 遊戲區：扭蛋機（純好玩，不送優惠）──────────────────────────
  var GX = 1.35, GZ = -L + 0.92, gach = null, gHandle = null, gCap = null, gMem = null;
  // 名稱、色塊、對應商品顏色、穿搭小籤
  var LUCK = [
    ['奶茶色', '#C9A98A', '奶茶 杏 米杏 燕麥 卡其', ['整身同色系深淺疊起來，溫柔又有層次。', '配白色內搭，看起來會很乾淨。']],
    ['黑色', '#3A3634', '黑', ['上身合身、下身寬鬆，黑色也能很有精神。', '全身黑的時候，換一雙淺色鞋會更輕盈。']],
    ['白色', '#F7F3EA', '白 奶油白', ['白上衣配牛仔褲，怎麼穿都不會出錯。', '白色加一條細項鍊，簡單又有重點。']],
    ['咖啡色', '#7A5640', '咖 深咖', ['咖啡色配米白，像一杯拿鐵。', '外套選咖啡色，裡面穿什麼都好搭。']],
    ['灰色', '#A5A4A2', '灰 淺灰 深灰 碳灰 米灰 花灰 茶灰', ['灰色配一點粉，氣色會變好。', '灰色針織配寬褲，舒服又有型。']],
    ['粉色', '#EDB9BD', '粉 淺粉', ['粉色配灰色或白色，甜得剛剛好。', '全身留一件粉色就夠亮眼。']],
    ['藍色', '#7FA3C4', '藍 淺藍 深藍 湖水藍 藍灰 牛仔藍 牛仔淺藍 牛仔深藍', ['藍色配白色，清爽得像好天氣。', '牛仔藍配咖啡色，很有秋冬感。']],
    ['酒紅色', '#8E3B46', '酒紅 紅', ['酒紅配黑色，出門約會剛剛好。', '酒紅色小配件，也能點亮整套。']],
    ['綠色', '#8FA37E', '卡其綠 軍綠 綠', ['綠色配米白，像週末去野餐。', '軍綠外套配白上衣，帥氣又不費力。']],
    ['金色', '#E3BC5C', '', ['大吉！今天穿什麼都好看。']]
  ];
  function gachaSet() {
    var x = GX, z = GZ, i, M = '#C9A98A', C = '#F6EDE0', D = '#6E5535', f = z + 0.24;
    box(x, 0, z, 0.52, 0.05, 0.46, D); box(x, 0.05, z, 0.54, 0.61, 0.48, M); box(x, 0.64, z, 0.57, 0.035, 0.51, D); box(x, 0.675, z, 0.5, 0.02, 0.44, C);
    [-1, 1].forEach(function (a) { [-1, 1].forEach(function (b) { box(x + a * 0.255, 0.675, z + b * 0.225, 0.03, 0.56, 0.03, C); }); }); box(x, 1.225, z, 0.57, 0.045, 0.51, D); box(x, 1.27, z + 0.165, 0.57, 0.243, 0.18, '#F5EFE4'); box(x, 0.675, z - 0.225, 0.5, 0.55, 0.012, '#EFE3D2');
    var cols = LUCK.map(function (q) { return q[1]; }); for (i = 0; i < 44; i++) { var lay = i < 16 ? 0 : i < 30 ? 1 : i < 40 ? 2 : 3, k = i - [0, 16, 30, 40][lay], nx = 4, px = (k % nx - 1.5) * 0.112 + (lay % 2) * 0.03 + Math.sin(i * 5.1) * 0.012, pz = (Math.floor(k / nx) - 1.5) * 0.102 + Math.sin(i * 3.3) * 0.012, py = 0.75 + lay * 0.092 + Math.sin(i * 2.3) * 0.012, c = cols[(i * 7) % cols.length];
      px = Math.max(-0.185, Math.min(0.185, px)); var half = function (d, col) { var P = []; for (var h = 0; h <= 5; h++) { var g = h / 5 * Math.PI / 2; P.push(d < 0 ? [Math.sin(g) * 0.055, py - Math.cos(g) * 0.055] : [Math.cos(g) * 0.055, py + Math.sin(g) * 0.055]); } lathe(x + px, z + pz, P, col, 0, 16); }; half(-1, C); half(1, c); lathe(x + px, z + pz, [[0.057, py - 0.005], [0.057, py + 0.005]], c, 0, 16); }
    // 正面：轉盤座、說明、取物口
    pic(makeTex(cv(540, 610, function (g) { g.fillStyle = M; g.fillRect(0, 0, 540, 610); g.fillStyle = C; rr(g, 34, 22, 472, 366, 30); g.fill(); g.fillStyle = '#E9DAC5'; g.beginPath(); g.arc(270, 196, 122, 0, 6.3); g.fill(); g.strokeStyle = D; g.lineWidth = 5; g.stroke(); g.fillStyle = D; g.textAlign = 'center'; g.font = '600 30px "PingFang TC","Noto Sans TC",sans-serif'; g.fillText('一天', 86, 72); g.fillText('一次', 86, 108); g.fillText('轉一轉', 448, 78); g.font = '600 32px "PingFang TC","Noto Sans TC",sans-serif'; g.fillText('線上限定・現場沒有', 270, 366);
      g.strokeStyle = D; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.arc(270, 196, 140, -0.95, -0.2); g.stroke(); g.beginPath(); g.moveTo(392, 168); g.lineTo(408, 170); g.lineTo(410, 152); g.stroke();
      g.fillStyle = D; rr(g, 150, 408, 240, 170, 40); g.fill(); g.fillStyle = '#2F2419'; rr(g, 166, 424, 208, 138, 30); g.fill(); g.fillStyle = 'rgba(255,255,255,.10)'; rr(g, 166, 508, 208, 54, 26); g.fill(); })), [x, 0.355, f + 0.003], [0, 0, 1], 0.27, 0.305);
    pic(makeTex(cv(1020, 435, function (g) { g.fillStyle = '#F5EFE4'; g.fillRect(0, 0, 1020, 435); g.textAlign = 'center'; g.textBaseline = 'middle'; var T = '"PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif', E = '"Helvetica Neue",Arial,sans-serif';
      g.fillStyle = '#86664A'; g.font = '700 104px ' + T; g.fillText('今日幸運色', 510, 92); g.fillStyle = '#A88B6D'; g.font = '600 42px ' + E; g.fillText('WANWAN SELECTED', 510, 184); g.fillStyle = '#DCC4AE'; g.fillRect(40, 232, 940, 3); g.fillStyle = '#A88B6D'; g.font = '700 66px ' + E; g.fillText('TURN YOUR COLOR', 510, 296); g.font = '500 40px ' + T; g.fillText('轉出今天的小幸運 ♡', 510, 376); })), [x, 1.3915, z + 0.258], [0, 0, 1], 0.285, 0.1215);
    pic(makeTex(cv(250, 275, function (g) { g.clearRect(0, 0, 250, 275); g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(0, 0, 250, 275); g.fillStyle = 'rgba(255,255,255,.20)'; g.beginPath(); g.moveTo(30, 0); g.lineTo(82, 0); g.lineTo(22, 275); g.lineTo(-30, 275); g.fill(); g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.moveTo(104, 0); g.lineTo(122, 0); g.lineTo(62, 275); g.lineTo(44, 275); g.fill(); })), [x, 0.95, f - 0.002], [0, 0, 1], 0.24, 0.275);
    pic(makeTex(cv(256, 256, function (g) { g.fillStyle = D; g.beginPath(); g.arc(128, 128, 116, 0, 6.3); g.fill(); g.fillStyle = '#8A6C47'; g.beginPath(); g.arc(128, 128, 100, 0, 6.3); g.fill(); g.fillStyle = C; rr(g, 28, 98, 200, 60, 30); g.fill(); g.fillStyle = M; g.beginPath(); g.arc(128, 128, 14, 0, 6.3); g.fill(); })), [x, 0.464, f + 0.02], [0, 0, 1], 0.095, 0.095); gHandle = signs[signs.length - 1];
    pic(makeTex(cv(8, 8, function () { })), [x, -9, f + 0.05], [0, 0, 1], 0.06, 0.06); gCap = signs[signs.length - 1]; shade(x, z + 0.04, 0.42, 0.36);
  }
  // ── 身型診斷（大鏡子旁）、色彩測驗（扭蛋機旁）：走過去，再打開官網原本的測驗 ──
  var CX = 2.06, CZ = -L + 0.72, tst = '';
  var TESTS = {
    body: { t: '身型診斷', b: '你的身型是什麼？', p: '填 13 個數字，找出適合你的穿搭方向。只想看褲子尺碼的話，填腰圍就可以。', go: '開始量', hash: '#/body-check' },
    color: { t: '色彩心理測驗', b: '憑直覺挑你的顏色', p: '選一個最喜歡、一個最不喜歡的顏色，看看它們怎麼說你。僅供趣味參考。', go: '開始測驗', hash: '#/colortest' }
  };
  var WHEEL = [['#D13448', '#F5B5C7'], ['#ED8731', '#F7C9A3'], ['#E4B824', '#F0E187'], ['#5FAD6D', '#B5E3B8'], ['#5B8ECD', '#B3D4EB'], ['#9369B8', '#D4B8E5'], ['#3A3A3A', '#C4C2BE']];
  function wheelArt(g, x, y, r) {
    WHEEL.forEach(function (q, i) { var a = i / 7 * Math.PI * 2 - Math.PI / 2, b = a + Math.PI * 2 / 7; [[r, q[0]], [r * 0.7, q[1]]].forEach(function (k) { g.fillStyle = k[1]; g.beginPath(); g.moveTo(x, y); g.arc(x, y, k[0], a, b); g.closePath(); g.fill(); }); });
    g.strokeStyle = '#FFFDFA'; g.lineWidth = r * 0.035; for (var i = 0; i < 7; i++) { var a = i / 7 * Math.PI * 2 - Math.PI / 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.stroke(); }
    g.fillStyle = '#FFFDFA'; g.beginPath(); g.arc(x, y, r * 0.3, 0, 6.3); g.fill();
  }
  function testSet() {
    var T = '"PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif', D = '#6E5535', i;
    // 鏡子上方的木牌，柱子側面的身高尺
    var mz = (mirror.z0 + mirror.z1) / 2, wx0 = -HW + 0.4; box(wx0 + 0.015, 2.09, mz, 0.03, 0.31, 0.92, '#C9A98A', 0);
    pic(makeTex(cv(920, 310, function (g) { g.fillStyle = '#F6EDE0'; g.fillRect(0, 0, 920, 310); g.strokeStyle = '#C9A98A'; g.lineWidth = 12; g.strokeRect(6, 6, 908, 298); g.fillStyle = D; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 112px ' + T; g.fillText('身型診斷', 460, 112); g.fillStyle = '#E9C46A'; g.fillRect(90, 196, 740, 62); g.fillStyle = D; for (var k = 0; k <= 37; k++) g.fillRect(90 + k * 20 - 1.5, 196, 3, k % 5 ? 18 : 34); })), [wx0 + 0.033, 2.245, mz], [1, 0, 0], 0.46, 0.155);
    pic(makeTex(cv(128, 1024, function (g) { g.fillStyle = '#F3DCA0'; g.fillRect(0, 0, 128, 1024); g.fillStyle = D; g.textBaseline = 'middle'; g.font = '600 34px ' + T; for (var h = 80; h <= 180; h += 2) { var y = 1010 - (h - 80) * 9.94; g.fillRect(0, y - 1.5, h % 10 ? 22 : 44, 3); if (h % 10 === 0 && h < 180) g.fillText(h, 54, y); } })), [-HW + 0.29, 1.3, -5.846], [0, 0, 1], 0.0625, 0.5);
    // 小畫架＋色環
    var W1 = '#B98D5C', cy = 1.13; [-1, 1].forEach(function (d) { tube([CX + d * 0.24, 0, CZ + 0.16], [CX + d * 0.03, 1.5, CZ - 0.03], 0.014, W1); }); tube([CX, 0, CZ - 0.24], [CX, 1.48, CZ - 0.05], 0.013, W1); box(CX, 0.72, CZ + 0.095, 0.56, 0.025, 0.06, W1, 0); shade(CX, CZ, 0.36, 0.3);
    box(CX, 0.745, CZ + 0.075, 0.54, 0.7, 0.02, '#FBF6EC', 0);
    pic(makeTex(cv(540, 700, function (g) { g.fillStyle = '#FBF6EC'; g.fillRect(0, 0, 540, 700); g.strokeStyle = '#D9C3A6'; g.lineWidth = 6; g.strokeRect(14, 14, 512, 672); wheelArt(g, 270, 270, 200); g.fillStyle = D; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 74px ' + T; g.fillText('色彩測驗', 270, 550); g.fillStyle = '#6B5D4F'; g.font = '500 36px ' + T; g.fillText('憑直覺挑你的顏色', 270, 626); })), [CX, 0.745 + 0.35, CZ + 0.087], [0, 0, 1], 0.27, 0.35);
  }
  function hitTest(d, i) { // 點到鏡子、木牌或畫架；前面有衣服擋著就讓衣服優先
    if (!inn() || i >= 0 || !mirror) return ''; var t, n = Math.hypot(d[0], d[1], d[2]);
    if (d[2] < 0 && cam.z > CZ + 0.3) { t = (CZ + 0.09 - cam.z) / d[2]; if (t * n < 6 && Math.abs(cam.x + d[0] * t - CX) < 0.3 && Math.abs(cam.y + d[1] * t - 0.95) < 0.55) return 'color'; }
    if (d[0] < 0 && cam.x > mirror.x + 0.1) { t = (mirror.x - cam.x) / d[0]; var z = cam.z + d[2] * t, y = cam.y + d[1] * t; if (t * n < 6 && z < mirror.z0 && z > mirror.z1 && y > 0.07 && y < 2.42) return 'body'; }
    return '';
  }
  function panelOpen() { talking = true; if (K) { K.hold = 1; K.text = ''; K.until = 0; } root.classList.add('talk'); dirty = true; var b = talkEl.querySelector('.main'); if (b) b.focus({ preventScroll: true }); }
  function openGames() { // 遊戲區選單
    if (!inn()) { goIn(openGames); return; } if (focus >= 0) unfocus(); if (talking) talk(false); hideHint();
    talkEl.innerHTML = '<button class="s3-x" type="button" data-a="x" aria-label="關閉">✕</button><div class="s3-line"><b>遊戲區</b>想玩哪一個？</div><div class="s3-asks t-list">' + (party() ? '<button type="button" class="main" data-a="gift">新年抽紅包<small>' + (gfGet() ? '看我抽到的獎' : '折價券，每個都有獎') + '</small></button>' : '') + '<button type="button"' + (party() ? '' : ' class="main"') + ' data-a="gacha">今日幸運色<small>一天轉一次</small></button><button type="button" data-a="body">身型診斷<small>找適合你的穿搭</small></button><button type="button" data-a="color">色彩心理測驗<small>憑直覺挑顏色</small></button></div>';
    panelOpen();
  }
  function openTest(k) {
    if (!inn()) { goIn(function () { openTest(k); }); return; } if (focus >= 0) unfocus(); if (talking) talk(false); hideHint(); var q = TESTS[k], me = tst = k;
    var art = k === 'color' ? '<svg viewBox="0 0 100 100" aria-hidden="true">' + WHEEL.map(function (c, i) { var P = function (r, j) { var a = j / 7 * Math.PI * 2 - Math.PI / 2; return (50 + Math.cos(a) * r).toFixed(1) + ' ' + (50 + Math.sin(a) * r).toFixed(1); }; return [[46, c[0]], [32, c[1]]].map(function (z) { return '<path d="M50 50L' + P(z[0], i) + 'A' + z[0] + ' ' + z[0] + ' 0 0 1 ' + P(z[0], i + 1) + 'z" fill="' + z[1] + '" stroke="#FFFDFA" stroke-width="1.5"/>'; }).join(''); }).join('') + '<circle cx="50" cy="50" r="13" fill="#FFFDFA"/></svg>'
      : '<svg viewBox="0 0 100 100" fill="none" aria-hidden="true"><rect x="27" y="4" width="46" height="92" rx="8" fill="#F3EDE4" stroke="#C9A98A" stroke-width="4"/><path d="M50 16v8M39 26c4 8 4 14 2 21-2 8-5 14-4 23 6 4 20 4 26 0 1-9-2-15-4-23-2-7-2-13 2-21-6 4-16 4-22 0z" fill="#E3CDB5" stroke="#6E5535" stroke-width="2.5" stroke-linejoin="round"/><path d="M34 47q16 7 32 0" stroke="#D9A93A" stroke-width="5" stroke-linecap="round"/></svg>';
    talkEl.innerHTML = '<button class="s3-x" type="button" data-a="x" aria-label="關閉">✕</button><div class="s3-line" style="margin-bottom:6px"><b>遊戲區・' + q.t + '</b></div><div class="g-box t-box">' + art + '<div class="g-tx"><b>' + q.b + '</b>' + q.p + '</div></div><div class="s3-asks"><button type="button" class="main" data-a="start">' + q.go + '</button><button type="button" data-a="x">繼續逛</button></div>';
    var W2 = canvas.clientWidth, H2 = canvas.clientHeight, side = W2 >= 900, top = side ? 1 : Math.max(0.2, 1 - talkEl.offsetHeight / H2), tn = Math.tan(fovY / 2), off = side ? Math.atan(tn * W2 / H2 * 0.3) : 0;
    var at = k === 'body' ? [0.35, (mirror.z0 + mirror.z1) / 2] : [Math.min(CX - 0.35, 1.5), side ? -8.9 : -8.7], to = k === 'body' ? [mirror.x, at[1]] : [CX, CZ + 0.09], d = Math.hypot(to[0] - at[0], to[1] - at[1]), ty = k === 'body' ? 1.5 : 0.98;
    glideTo({ x: at[0], y: EYE, z: at[1], yaw: Math.atan2(to[0] - at[0], at[1] - to[1]) + off, pitch: Math.max(-1.1, Math.atan2(ty - EYE, d) - Math.atan((side ? 0 : 0.94 - top) * tn)) });
    glide.next = function () { if (tst === me && !talking) panelOpen(); };
  }
  function capSvg(c, open) {
    var top = '<path d="M14 62a42 42 0 0 1 84 0z" fill="' + c + '"/><path d="M26 50a32 32 0 0 1 22-22" stroke="#fff" stroke-opacity=".6" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M12 58h88v8H12z" fill="' + c + '" stroke="rgba(74,63,53,.18)"/>', bot = '<path d="M14 66a42 42 0 0 0 84 0z" fill="#F6EDE0" stroke="rgba(74,63,53,.16)"/>';
    return '<svg viewBox="0 0 112 124" aria-hidden="true"><ellipse cx="56" cy="112" rx="34" ry="5" fill="rgba(74,63,53,.12)"/>' + (open ? '<g class="g-slip"><rect x="34" y="30" width="44" height="52" rx="4" fill="#FFFDF8" stroke="#D9C7AE" stroke-width="1.5"/><circle cx="56" cy="47" r="8" fill="' + c + '" stroke="rgba(74,63,53,.25)"/><path d="M43 63h26" stroke="#CDB99C" stroke-width="3" stroke-linecap="round"/></g>' : '') + bot + '<g' + (open ? ' class="g-top" style="transform-origin:14px 62px"' : '') + '>' + top + '</g></svg>';
  }
  // ── 店內音樂：自己編的八小節，瀏覽器現場合成，不用下載音檔 ──
  var mus = { on: false, ctx: null, out: null, bus: null, st: 'cafe', bar: 0, next: 0, timer: 0, off: 0 }, BT = 60 / 76;
  var MCH = [[41, 57, 60, 64, 67], [38, 57, 60, 64, 65], [43, 58, 62, 65, 69], [36, 58, 62, 65, 67], [45, 55, 60, 64, 67], [38, 57, 60, 64, 65], [46, 57, 60, 62, 65], [36, 58, 62, 65, 67]];
  var MEL = [[[0, 72, 1.5], [1.5, 76, 0.5], [2, 79, 2]], [[0.5, 77, 0.5], [1, 76, 1], [2, 72, 2]], [[0, 74, 1], [1, 77, 1], [2, 79, 2]], [[1, 74, 1], [2, 72, 2]], [[0, 76, 1.5], [1.5, 79, 0.5], [2, 84, 2]], [[0.5, 81, 0.5], [1, 79, 1], [2, 77, 2]], [[0, 74, 1], [1, 77, 1], [2, 81, 2]], [[0, 79, 3]]];
  function mNote(c, out, t, m, len, v, soft) { // 柔和的電鋼琴音色
    var fq = 440 * Math.pow(2, (m - 69) / 12), g = c.createGain(), end = t + len + 0.9; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + (soft ? 0.03 : 0.012)); g.gain.exponentialRampToValueAtTime(v * 0.35, t + len); g.gain.exponentialRampToValueAtTime(0.0001, end); g.connect(out);
    [[1, 1, 'sine'], [2, soft ? 0.12 : 0.22, 'sine'], [1.003, 0.25, 'triangle']].forEach(function (p) { var o = c.createOscillator(), h = c.createGain(); o.type = p[2]; o.frequency.value = fq * p[0]; h.gain.value = p[1]; o.connect(h); h.connect(g); o.start(t); o.stop(end); });
  }
  function mBar(c, out, n, t) { // 排一小節
    var b = n % 8, ps = Math.floor(n / 8) % 3, ch = MCH[b]; mNote(c, out, t, ch[0], BT * 1.6, 0.17, 1); mNote(c, out, t + BT * 2.5, ch[0] + 12, BT * 0.9, 0.08, 1);
    for (var i = 1; i < 5; i++) { mNote(c, out, t + i * 0.018, ch[i], BT * 1.8, 0.06, 1); mNote(c, out, t + BT * (ps === 1 ? 2.5 : 2) + i * 0.014, ch[i], BT * 1.2, 0.042, 1); }
    if (ps) MEL[b].forEach(function (q, k) { if (ps === 2 && k === 1) return; mNote(c, out, t + q[0] * BT, q[1], q[2] * BT * 0.9, 0.085); });
    else if (b % 2) mNote(c, out, t + BT * 3, ch[4] + 12, BT, 0.045);
  }
  function mHit(c, out, t, m, v, dec, parts) { // 撥弦、音樂盒：敲一下就慢慢消失
    var fq = 440 * Math.pow(2, (m - 69) / 12); parts.forEach(function (p) { var o = c.createOscillator(), g = c.createGain(), d = dec * p[2]; o.type = p[3] || 'sine'; o.frequency.value = fq * p[0]; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * p[1], t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.02); });
  }
  function mNz(c, out, t, v, dec, fq) { // 沙鈴、刷子鼓
    if (!c.s3nz) { var b = c.createBuffer(1, c.sampleRate / 2, c.sampleRate), a = b.getChannelData(0); for (var i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; c.s3nz = b; }
    var n = c.createBufferSource(), h = c.createBiquadFilter(), g = c.createGain(); n.buffer = c.s3nz; h.type = 'bandpass'; h.frequency.value = fq; h.Q.value = 0.8; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dec); n.connect(h); h.connect(g); g.connect(out); n.start(t, Math.random() * 0.2); n.stop(t + dec);
  }
  function mKick(c, out, t, v) { var o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.09); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.25); }
  var PLK = [[1, 1, 1, 'triangle'], [2, 0.3, 0.5], [3, 0.1, 0.3]], MRB = [[1, 1, 1], [4, 0.18, 0.25]], BOX = [[1, 1, 1], [2, 0.28, 0.7], [5.4, 0.1, 0.18]];
  var POP = [[48, 60, 64, 67, 72], [43, 59, 62, 67, 71], [45, 60, 64, 69, 72], [41, 60, 65, 69, 72], [48, 60, 64, 67, 72], [40, 59, 64, 67, 71], [41, 60, 65, 69, 72], [43, 59, 62, 67, 71]];
  var POM = [[[0, 76, 1], [1, 79, 1], [2.5, 76, 0.5], [3, 74, 1]], [[0, 74, 1], [1.5, 71, 1], [3, 74, 1]], [[0, 72, 1], [1, 76, 1], [2.5, 81, 1]], [[0, 79, 1], [1.5, 77, 1], [3, 72, 1]], [[0, 76, 1], [1, 79, 1], [2.5, 84, 1]], [[0, 83, 1], [1.5, 79, 1], [3, 76, 1]], [[0, 77, 1], [1, 81, 1], [2.5, 79, 0.5], [3, 77, 1]], [[0, 74, 1], [1.5, 79, 1]]];
  var BXC = [[67, 74, 79, 83], [64, 71, 76, 79], [60, 67, 72, 76], [62, 69, 74, 78], [67, 74, 79, 83], [59, 66, 74, 78], [60, 67, 76, 79], [62, 69, 74, 78]];
  var BXM = [[[0, 86], [2, 83]], [[0, 88], [1, 86], [2, 83]], [[0, 84], [2, 88]], [[0, 86]], [[0, 91], [2, 90]], [[0, 86], [1, 83], [2, 86]], [[0, 88], [1, 86], [2, 84]], [[0, 81]]];
  var NTC = [[38, 53, 57, 60, 64], [43, 53, 57, 59, 64], [36, 52, 55, 59, 62], [45, 55, 60, 61, 64], [38, 53, 57, 60, 64], [43, 53, 57, 59, 64], [40, 55, 59, 62, 66], [45, 55, 59, 61, 64]];
  var NTM = [[[1.5, 69, 0.5], [2, 72, 1.5]], [[1, 71, 1], [2.66, 69, 1]], [[1.5, 67, 0.5], [2, 71, 1.5]], [[2, 69, 1.5]], [[0.66, 74, 1], [2, 72, 1.5]], [[1, 71, 0.6], [1.66, 69, 0.3], [2, 67, 1.5]], [[1.5, 66, 0.5], [2, 71, 1.5]], [[2, 69, 1.5]]];
  var STY = {
    cafe: { n: '咖啡廳', bt: BT, k: 4, lp: 2600, wet: 0.22, v: 1, bar: mBar },
    pop: { n: '輕快', bt: 60 / 108, k: 4, lp: 5200, wet: 0.1, v: 1.8, bar: function (c, o, n, t) {
      var B = 60 / 108, b = n % 8, ps = Math.floor(n / 8) % 3, ch = POP[b], i; mHit(c, o, t, ch[0], 0.2, 0.7, PLK); mHit(c, o, t + 2 * B, ch[0] + 7, 0.13, 0.6, PLK);
      [0, 1, 1.5, 2.5, 3].forEach(function (q, k) { for (i = 1; i < 5; i++) mHit(c, o, t + q * B + (k % 2 ? 4 - i : i) * 0.011, ch[i], k ? 0.045 : 0.06, 0.42, PLK); });
      for (i = 0; i < 8; i++) mNz(c, o, t + i * B / 2, i % 4 === 2 ? 0.05 : 0.02, 0.06, 6500); if (ps) POM[b].forEach(function (q, k) { if (ps === 2 && k === 1) return; mHit(c, o, t + q[0] * B, q[1], 0.15, 0.6, MRB); }); } },
    box: { n: '音樂盒', bt: 60 / 92, k: 3, lp: 7000, wet: 0.3, v: 1.45, bar: function (c, o, n, t) {
      var B = 60 / 92, b = n % 8, ps = Math.floor(n / 8) % 3, ch = BXC[b]; [0, 1, 2, 3, 2, 1].forEach(function (k, i) { mHit(c, o, t + i * B / 2, ch[k], i ? 0.055 : 0.1, 1.5, BOX); }); if (ps) BXM[b].forEach(function (q, k) { mHit(c, o, t + q[0] * B, q[1], 0.12, 1.9, BOX); if (ps === 2 && !k) mHit(c, o, t + q[0] * B + 0.012, q[1] - 12, 0.06, 1.6, BOX); }); } },
    night: { n: '夜晚', bt: 60 / 70, k: 4, lp: 1700, wet: 0.26, v: 1, bar: function (c, o, n, t) {
      var B = 60 / 70, b = n % 8, ps = Math.floor(n / 8) % 3, ch = NTC[b], i; mNote(c, o, t, ch[0], B * 1.4, 0.17, 1); mNote(c, o, t + 2.66 * B, ch[0] + 12, B * 0.8, 0.08, 1); for (i = 1; i < 5; i++) mNote(c, o, t + i * 0.024, ch[i], B * 2.6, 0.06, 1);
      mKick(c, o, t, 0.26); mKick(c, o, t + 2.66 * B, 0.17); mNz(c, o, t + B, 0.1, 0.16, 1900); mNz(c, o, t + 3 * B, 0.1, 0.16, 1900); for (i = 0; i < 4; i++) { mNz(c, o, t + i * B, 0.05, 0.05, 5000); mNz(c, o, t + (i + 0.66) * B, 0.03, 0.04, 5000); }
      if (ps) NTM[b].forEach(function (q) { mNote(c, o, t + q[0] * B, q[1] + (ps === 2 ? 12 : 0), q[2] * B * 0.9, ps === 2 ? 0.06 : 0.085); }); } }
  };
  function mChain(c, id, dest) { // 每種曲風自己的音色和空間感
    var S = STY[id], g = c.createGain(), lp = c.createBiquadFilter(), d = c.createDelay(1), fb = c.createGain(), w = c.createGain(); lp.type = 'lowpass'; lp.frequency.value = S.lp; d.delayTime.value = S.bt * 0.75; fb.gain.value = 0.28; w.gain.value = S.wet; g.gain.value = S.v;
    lp.connect(g); lp.connect(d); d.connect(fb); fb.connect(d); d.connect(w); w.connect(g); g.connect(dest); return { i: lp, g: g.gain, end: function () { g.disconnect(); fb.disconnect(); } };
  }
  function mTick() { var c = mus.ctx, S = STY[mus.st]; if (c.state !== 'running') return; if (!mus.bus) mus.bus = mChain(c, mus.st, mus.out); if (mus.next < c.currentTime) mus.next = c.currentTime + 0.12; while (mus.next < c.currentTime + 1.6) { S.bar(c, mus.bus.i, mus.bar++, mus.next); mus.next += S.bt * S.k; } }
  function mPick(id) { // 換曲風：舊的淡出，新的從頭開始
    if (!STY[id]) return; var c = mus.ctx, o = mus.bus; if (id !== mus.st) { mus.st = id; try { localStorage.setItem('ww_music', id); } catch (e) { } if (o) { var t = c.currentTime; o.g.setValueAtTime(o.g.value, t); o.g.linearRampToValueAtTime(0, t + 0.35); setTimeout(o.end, 900); mus.bus = null; } mus.bar = 0; mus.next = c ? c.currentTime + 0.3 : 0; }
    if (mus.on) { mTick(); mShow(); } else mSet(true);
  }
  function mShow() { // 按鈕和選單的樣子
    var b = root.querySelector('.s3-music'); b.setAttribute('aria-pressed', mus.on); b.querySelector('span').textContent = mus.on ? STY[mus.st].n : '放音樂'; b.setAttribute('aria-label', mus.on ? '店內音樂：' + STY[mus.st].n + '，換曲風' : '放店內音樂');
    var m = root.querySelector('.s3-mm'); if (!m.firstChild) m.innerHTML = Object.keys(STY).map(function (k) { return '<button type="button" data-m="' + k + '"><span>' + STY[k].n + '</span><i aria-hidden="true" style="font-style:normal"></i></button>'; }).join('') + '<button type="button" class="m-off" data-m="off">關掉音樂</button>';
    m.querySelectorAll('[data-m]').forEach(function (x) { if (x.dataset.m === 'off') return; var on = mus.on && x.dataset.m === mus.st; x.setAttribute('aria-pressed', on); x.querySelector('i').textContent = on ? '♪' : ''; });
  }
  function mMenu(op) { root.querySelector('.s3-mm').classList.toggle('on', op); root.querySelector('.s3-music').setAttribute('aria-expanded', op); }
  function mPlay() { // 該不該出聲：開著、在店裡、畫面在前面
    var go = mus.on && active && !document.hidden, c = mus.ctx; if (!c) return; clearTimeout(mus.off); clearInterval(mus.timer); mus.timer = 0; var g = mus.out.gain, t = c.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
    if (go) { g.linearRampToValueAtTime(0.8, t + 1.2); var r = c.resume(); if (r && r.then) r.then(mTick, function () { }); mus.timer = setInterval(mTick, 300); mTick(); }
    else { g.linearRampToValueAtTime(0, t + 0.35); mus.off = setTimeout(function () { c.suspend(); }, 420); }
  }
  function mSet(on) {
    if (on && !mus.ctx) { var A = window.AudioContext || window.webkitAudioContext; if (!A) { root.querySelector('.s3-music').style.display = 'none'; return; } try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) { } mus.ctx = new A(); mus.out = mus.ctx.createGain(); mus.out.gain.value = 0; mus.out.connect(mus.ctx.destination); try { var sv = localStorage.getItem('ww_music'); if (STY[sv]) mus.st = sv; } catch (e) { } }
    mus.on = on; mShow(); mPlay();
  }
  function gDay() { return new Date(Date.now() + 288e5).toISOString().slice(0, 10); } // 台灣時間的今天
  function gLoad() { try { var o = JSON.parse(localStorage.getItem('ww_luck_color')); if (o && LUCK[o.i]) return o; } catch (e) { } return gMem; }
  function gSave(o) { gMem = o; try { localStorage.setItem('ww_luck_color', JSON.stringify(o)); } catch (e) { } }
  function gSee(q) { // 店裡有沒有這個顏色的現貨
    var names = q[2].split(' '), ok = []; cards.forEach(function (c, n) { var p = c.p; if (!c.run || p.preorder === true || !(p.stock > 0)) return; if ((p.colors || []).some(function (k) { return names.indexOf(k) >= 0 && (p.sizes && p.sizes.length ? p.sizes : ['F']).some(function (z) { return getVariantStock(p, k, z) > 0 && !isPreorderVariant(p, k, z); }); })) ok.push(n); });
    return ok.length ? ok[Math.floor(Math.random() * ok.length)] : -1;
  }
  function gachaPanel() {
    var q = gach.q, st = gach.st, h = '<button class="s3-x" type="button" data-a="x" aria-label="關閉">✕</button><div class="s3-line" style="margin-bottom:6px"><b>遊戲區・今日幸運色</b></div>';
    if (st === 'idle' || st === 'turn') h += '<div class="g-box">' + capSvg('#C9A98A') + '<div class="g-tx"><b>' + (st === 'turn' ? '喀啦喀啦…' : '轉出今天的小幸運 ♡') + '</b>' + (st === 'turn' ? '今天的顏色快掉出來了' : '每一次轉動，都是今天專屬的顏色。') + '</div></div><div class="s3-asks"><button type="button" class="main wide" data-a="gturn"' + (st === 'turn' ? ' disabled' : '') + '>轉一下</button></div>';
    if (st === 'got') h += '<div class="g-box"><button type="button" class="g-cap" data-a="gpop" aria-label="打開扭蛋" style="background:none;padding:0">' + capSvg(q[1]) + '</button><div class="g-tx"><b>掉出來了！</b>點扭蛋把它打開</div></div><div class="s3-asks"><button type="button" class="main wide" data-a="gpop">打開扭蛋</button></div>';
    if (st === 'open') h += '<div class="g-box g-open">' + capSvg(q[1], 1) + '<div class="g-tx"><b><i class="g-sw" style="background:' + q[1] + '"></i>' + q[0] + '</b>' + gach.tip + '</div></div><div class="s3-asks">' + (gach.see < 0 ? '<button type="button" class="main wide" data-a="x">繼續逛</button>' : '<button type="button" class="main" data-a="gsee">看這個顏色</button><button type="button" data-a="x">繼續逛</button>') + '</div>';
    h += '<p class="g-note">' + (st === 'open' ? '今天轉過了，明天再來轉新的顏色' : '一天可以轉一次') + '<br>線上限定的小遊戲，現場沒有這台機器</p>';
    var had = talkEl.contains(document.activeElement); talkEl.innerHTML = h; if (had) { var b = talkEl.querySelector('.main:not(:disabled)') || talkEl.querySelector('.s3-x'); b.focus({ preventScroll: true }); }
  }
  function openGacha() { // 走到扭蛋機前面，再打開面板
    if (!inn()) { goIn(openGacha); return; } if (focus >= 0) unfocus(); if (talking) talk(false); hideHint(); gach = { st: 'idle', t0: null, aim: 1, q: null }; var gs = gLoad(); if (gs && gs.d === gDay()) { gach.st = 'open'; gach.q = LUCK[gs.i]; gach.tip = gach.q[3][gs.t] || gach.q[3][0]; gach.see = gSee(gach.q); } gHandle.r = [0.095, 0, 0]; gHandle.u = [0, 0.095, 0]; gachaPanel();
    var W2 = canvas.clientWidth, H2 = canvas.clientHeight, side = W2 >= 900, top = side ? 1 : Math.max(0.2, 1 - talkEl.offsetHeight / H2), z = side ? -8.7 : -8.35, y = 1.3, d = z - GZ - 0.24, ty = side ? 0.8 : 0.8;
    var cx = Math.min(GX, 1.32); glideTo({ x: cx, y: y, z: z, yaw: Math.atan2(GX - cx, z - GZ - 0.1) + (side ? Math.atan(Math.tan(fovY / 2) * W2 / H2 * 0.3) : 0), pitch: Math.max(-1.1, Math.atan2(ty - y, d) - Math.atan((side ? 0 : 0.92 - top) * Math.tan(fovY / 2))) });
    var me = gach; glide.next = function () { if (gach !== me) return; talking = true; if (K) { K.hold = 1; K.text = ''; K.until = 0; } root.classList.add('talk'); dirty = true; var b = talkEl.querySelector('.main'); if (b) b.focus({ preventScroll: true }); };
  }
  function gachaTurn() {
    if (!gach || !talking || gach.st !== 'idle') return; var was = gLoad(); if (was && was.d === gDay()) { openGacha(); return; }
    var i; do i = Math.floor(Math.random() * LUCK.length); while (was && was.i === i); // 不會跟上一次同色
    var q = LUCK[i], tp = Math.floor(Math.random() * q[3].length); gSave({ d: gDay(), i: i, t: tp }); tally('gacha'); gach.q = q; gach.tip = q[3][tp]; gach.see = gSee(q); gach.st = 'turn'; gach.t0 = 0; gCap.c[1] = -9;
    if (gCap.tex) gl.deleteTexture(gCap.tex); gCap.tex = makeTex(cv(128, 128, function (g) { g.fillStyle = '#F6EDE0'; g.beginPath(); g.arc(64, 64, 58, 0, Math.PI); g.fill(); g.fillStyle = q[1]; g.beginPath(); g.arc(64, 64, 58, Math.PI, 0); g.fill(); g.fillRect(4, 58, 120, 10); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.arc(64, 64, 42, 3.5, 4.3); g.stroke(); })); gachaPanel();
  }
  function gachaPop() { if (!gach || gach.st !== 'got') return; gach.st = 'open'; gCap.c[1] = -9; dirty = true; gachaPanel(); }
  function tickGacha(t) { // 轉盤一格一格轉，扭蛋從取物口滾出來
    if (!gach.t0) gach.t0 = t; var e = (t - gach.t0) / (reduce ? 20 : 1), u = Math.min(1, e / 1300), st = u * 6, a = (Math.floor(st) + Math.min(1, (st % 1) * 1.8)) * Math.PI / 3; if (u >= 1) a = Math.PI * 2; var c = Math.cos(a) * 0.095, s = Math.sin(a) * 0.095;
    gHandle.r = [c, -s, 0]; gHandle.u = [s, c, 0]; dirty = true;
    if (e > 1250) { var v = Math.min(1, (e - 1250) / 620), b = v < 0.45 ? 0.228 - 0.068 * Math.pow(v / 0.45, 2) : 0.16 + Math.abs(Math.sin((v - 0.45) / 0.55 * Math.PI * 2)) * 0.035 * (1 - v), w = (1 - v) * 5; gCap.c[1] = b; gCap.c[2] = GZ + 0.255 + v * 0.02; gCap.r = [Math.cos(w) * 0.058, Math.sin(w) * 0.058, 0]; gCap.u = [-Math.sin(w) * 0.058, Math.cos(w) * 0.058, 0];
      if (v >= 1) { gach.t0 = null; gach.st = 'got'; gachaPanel(); } }
  }
  function hitGacha(d) { if (!inn() || cam.z < GZ + 0.3 || d[2] >= 0) return false; var t = (GZ + 0.24 - cam.z) / d[2], x = cam.x + d[0] * t, y = cam.y + d[1] * t; return Math.abs(x - GX) < 0.33 && y > 0 && y < 1.55 && t * Math.hypot(d[0], d[1], d[2]) < 6; }
  function findClerk() { // 走到小店員面前，再打開對話
    if (!K || !inn() || focus >= 0) return; hideHint(); var P = [K.x, K.z], at = [K.x, K.z + 1.7];
    var near = Math.hypot(cam.x - K.x, cam.z - K.z) < 2 && K.show; if (near) at = [cam.x, cam.z];
    glideTo({ x: at[0], y: EYE, z: at[1], yaw: Math.atan2(P[0] - at[0], -(P[1] - at[1])), pitch: -0.3 }, near ? 500 : 0); K.hold = 1; K.moving = false; glide.next = function () { talk(); };
  }
  function lineLink() { return document.querySelector('footer a[href*="lin.ee"],a[href*="lin.ee"],a[href*="line.me"]'); }
  function talk(on, line, extra) {
    if (on === false) { if (tst) { tst = ''; if (!glide) glideTo({ x: cam.x, y: EYE, z: cam.z, pitch: -0.06 }, 400); } if (gach) { var gz = gach; gach = null; if (gCap) gCap.c[1] = -9; if (!glide && gz.aim) glideTo({ x: cam.x, y: EYE, z: cam.z, yaw: 0, pitch: -0.1 }, 400); } talking = false; root.classList.remove('talk'); dirty = true; canvas.focus({ preventScroll: true }); return; }
    if (!inn() || focus >= 0) return; if (!talking) K.wave = 1100; talking = true; K.hold = 1; K.text = ''; K.until = 0; hideHint(); root.classList.add('talk'); dirty = true;
    talkEl.innerHTML = '<button class="s3-x" type="button" data-a="x" aria-label="關閉">✕</button><div class="s3-line"><b>小店員</b>' + escapeHtml(line || '嗨！想找什麼呢？') + '</div><div class="s3-asks">' + (extra || '') +
      '<button type="button" data-a="pick"' + (extra ? '' : ' class="main"') + '>幫我挑一件</button><button type="button" data-a="wx">今天穿什麼好</button><button type="button" data-a="nail">帶我看美甲區</button>' + (lineLink() ? '<button type="button" data-a="line">用 LINE 問店家</button>' : '') + '<button type="button" data-a="body">身型診斷</button><button type="button" data-a="color">色彩測驗</button><button type="button" class="wide" data-a="gacha">轉今日幸運色</button></div>';
  }
  function ask(a) {
    if (a === 'x') { talk(false); return; } if (a === 'gift') { envPanel(); return; } if (a.indexOf('env:') === 0) { envPick(+a.slice(4)); return; } if (a === 'works') { toParty(); return; }
    if (a === 'gacha') { openGacha(); return; } if (a === 'body' || a === 'color') { openTest(a); return; } if (a === 'start') { var th = TESTS[tst].hash; tally(tst); window.Store3D.visiting = true; location.hash = th; return; } if (a === 'gturn') { gachaTurn(); return; } if (a === 'gpop') { gachaPop(); return; } if (a === 'gsee') { var gs = gach && gach.see; if (gs >= 0) { gach.aim = 0; talk(false); setFocus(gs); sheetEl.insertAdjacentHTML('afterbegin', '<div class="s3-by">扭蛋幫你配的幸運色，點進去可以選顏色</div>'); } return; }
    if (a === 'line') { var l = lineLink(); if (l) window.open(l.href, '_blank', 'noopener'); return; }
    if (a === 'nail') { talk(false); glideTo({ x: 0.6, y: EYE, z: -9.9, yaw: 2.1, pitch: -0.18 }); return; }
    if (a.indexOf('zone:') === 0) { goZone(zonesOut.findIndex(function (z) { return z.key === a.slice(5); })); return; }
    if (a === 'pick') { // 從有現貨的衣服裡隨機挑，不會連續挑到同一件
      var ok = []; cards.forEach(function (c, i) { if (c.run && !c.p.preorder && c.p.stock > 0 && i !== lastPick) ok.push(i); }); if (!ok.length) cards.forEach(function (c, i) { ok.push(i); }); if (!ok.length) return;
      lastPick = ok[Math.floor(Math.random() * ok.length)]; talk(false); setFocus(lastPick); sheetEl.insertAdjacentHTML('afterbegin', '<div class="s3-by">小店員幫你挑的，看看喜不喜歡</div>'); return;
    }
    if (a === 'wx') {
      var T = wx ? Math.round(wx.temp) : null, z = T === null || T < 20 ? '外套' : T < 27 ? '上衣' : '套裝洋裝', s = T === null ? '我現在查不到天氣，先看看外套，隨時都用得到。' : '湖口現在 ' + T + '°，' + (T < 20 ? '有點涼，帶件外套比較安心。' : T < 27 ? '很舒服，一件上衣就剛好。' : '滿熱的，洋裝穿起來比較涼快。');
      if (env.rain > 0 && T !== null) s += '外面在下雨，記得帶傘喔！'; var has = zonesOut.some(function (q) { return q.key === z; });
      talk(true, s, has ? '<button type="button" class="main" data-a="zone:' + z + '">帶我看' + z + '</button>' : '');
    }
  }

  // ── 鏡頭與繪圖 ─────────────────────────────────────────────
  function calc() {
    var hf = 50 * Math.PI / 180;
    fovY = Math.min(1.36, Math.max(0.96, 2 * Math.atan(Math.tan(hf / 2) / aspect)));
    var cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    var f = [sy * cp, sp, -cy * cp], r = [cy, 0, sy], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    basis = { f: f, r: r, u: u };
    var e = [cam.x, cam.y, cam.z], dot = function (a) { return a[0] * e[0] + a[1] * e[1] + a[2] * e[2]; };
    var g = 1 / Math.tan(fovY / 2), a = g / aspect, n = 0.08, fr = 120, A = (fr + n) / (n - fr), B = 2 * fr * n / (n - fr), m = new Float32Array(16);
    for (var i = 0; i < 3; i++) { m[i * 4] = a * r[i]; m[i * 4 + 1] = g * u[i]; m[i * 4 + 2] = -A * f[i]; m[i * 4 + 3] = f[i]; }
    m[12] = -a * dot(r); m[13] = -g * dot(u); m[14] = A * dot(f) + B; m[15] = -dot(f); vp = m;
  }
  function drawQuad(o, s, b) {
    var U = pCard.u; gl.uniform3fv(U.uC, o.at || o.c); gl.uniform3fv(U.uR, o.r); gl.uniform3fv(U.uU, o.u); gl.uniform3fv(U.uN, o.n || [0, 0, 0]);
    gl.uniform1f(U.uS, s); gl.uniform1f(U.uB, b); gl.drawArrays(gl.TRIANGLE_STRIP, 0, scene.qn);
  }
  function paint(t, m, eye, clip) {
    gl.useProgram(pMain.p); gl.uniformMatrix4fv(pMain.u.uVP, false, m); gl.uniform3fv(pMain.u.uE, eye); gl.uniform1f(pMain.u.uL, L); gl.uniform1f(pMain.u.uM, clip);
    gl.uniform3fv(pMain.u.uO, env.O); gl.uniform3fv(pMain.u.uS0, env.S0); gl.uniform3fv(pMain.u.uS1, env.S1); gl.uniform1f(pMain.u.uNt, env.night); gl.uniform1f(pMain.u.uCl, env.cloud); gl.uniform1f(pMain.u.uWet, env.wet); gl.uniform1f(pMain.u.uT, reduce ? 0 : t / 1000 % 1000);
    gl.disable(gl.BLEND); gl.bindVertexArray(scene.vao); gl.drawArrays(gl.TRIANGLES, 0, scene.n);
    if (K && K.show) { gl.bindVertexArray(K.vao); gl.drawArrays(gl.TRIANGLES, 0, K.n); }
    gl.useProgram(pCard.p); gl.uniformMatrix4fv(pCard.u.uVP, false, m); gl.uniform1f(pCard.u.uM, clip); gl.bindVertexArray(scene.qv); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(pCard.u.uX, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2);
    gl.bindTexture(gl.TEXTURE_2D, texShadow); shadows.forEach(function (s) { drawQuad(s, 0, 1); });
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthMask(true);
    signs.forEach(function (s) { if ((eye[0] - s.c[0]) * s.n[0] + (eye[2] - s.c[2]) * s.n[2] <= 0) return; gl.bindTexture(gl.TEXTURE_2D, s.tex); drawQuad(s, 0, s.out ? Math.min(1.02, env.O[1] * 0.98 + env.night * 0.1) : s.c[2] > 0.05 ? Math.min(1.05, env.O[1] + env.night * 0.55) : 1); });
    if (K && K.show && K.tag) { var kf = [Math.sin(K.yaw), 0, Math.cos(K.yaw)]; if ((eye[0] - K.x) * kf[0] + (eye[2] - K.z) * kf[2] > 0.1) { gl.bindTexture(gl.TEXTURE_2D, K.tag); drawQuad({ c: [K.x + kf[0] * 0.163, 0.535 + K.hop, K.z + kf[2] * 0.163], r: [kf[2] * 0.075, 0, -kf[0] * 0.075], u: [0, 0.033, 0] }, 0, 1); } }
    var dimOf = function (c) { return focus < 0 ? 1 : c.run ? 0.72 + 0.28 * c.pull : cards[focus] === c ? 1 : 0.72; };
    var far = function (c) { return Math.hypot(c.at[0] - eye[0], c.at[2] - eye[2]); };
    cards.slice().sort(function (a, b) { return far(b) - far(a); }).forEach(function (c) {
      var behind = (eye[0] - c.at[0]) * c.fn[0] + (eye[2] - c.at[2]) * c.fn[2] <= 0;
      if (behind) { // 繞到衣架後面：同一張照片轉過來，不會看到空白背板
        if (c.table || (c.pair && !c.pull)) return; gl.bindTexture(gl.TEXTURE_2D, c.tex);
        drawQuad({ c: c.at, r: [-c.r[0], 0, -c.r[2]], u: c.u }, 0, dimOf(c)); return;
      }
      var near = Math.max(0, 1 - far(c) / 3.5); gl.bindTexture(gl.TEXTURE_2D, c.tex);
      drawQuad(c, c.table || reduce ? 0 : (c.pull ? 0 : Math.sin(t / 420 + c.ph) * sway * near) + (c.sw || 0), dimOf(c));
    });
    // 燈的光暈
    gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.bindTexture(gl.TEXTURE_2D, texGlow);
    glows.forEach(function (g) { var x = eye[0] - g[0], y = eye[1] - g[1], z = eye[2] - g[2], d = Math.hypot(x, y, z), k = Math.min(0.16, d * 0.3) / d, s = g[3];
      drawQuad({ c: [g[0] + x * k, g[1] + y * k, g[2] + z * k], r: basis.r.map(function (v) { return v * s; }), u: basis.u.map(function (v) { return v * s; }) }, 0, focus >= 0 ? 0.3 : 0.72); });
    var spark = function (x0, y0, z0, s, tex, b) { gl.bindTexture(gl.TEXTURE_2D, tex); drawQuad({ c: [x0, y0, z0], r: basis.r.map(function (v) { return v * s; }), u: basis.u.map(function (v) { return v * s; }) }, 0, b); };
    if (pTex && party() && eye[2] > BOARD.c[2]) { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindTexture(gl.TEXTURE_2D, pTex); drawQuad(BOARD, 0, 1); gl.blendFunc(gl.ONE, gl.ONE); }
    if (halo) { gl.bindTexture(gl.TEXTURE_2D, halo.tex); drawQuad(halo, 0, 0.95 + env.night * 0.15); }
    if (env.night > 0.05 || env.cloud > 0.6) nightPics.forEach(function (q) { if (q.f ? eye[2] < q.c[2] : eye[2] > q.c[2]) return; gl.bindTexture(gl.TEXTURE_2D, q.tex); drawQuad(q, 0, Math.max(env.night * 0.92, env.cloud > 0.6 ? 0.16 : 0)); });
    var twk = env.night * 0.7 + 0.3; bulbs.forEach(function (g, i) { spark(g[0], g[1], g[2], g[3], texBulb[g[4]], twk * (reduce ? 0.8 : 0.65 + 0.35 * Math.sin(t / 500 + i * 2.1))); });
    if (env.night > 0.3) lamps.forEach(function (g) { spark(g[0], g[1], g[2] - 0.1, g[3], texGlow, env.night * 0.8); });
    if (env.works && !reduce) for (var w = 0, fin = finale(), nw = fin ? 9 : party() ? 5 : 3; w < nw; w++) { // 跨年煙火
      var T = t / 2300 + w * 0.37, id = Math.floor(T), k = T - id, hs = function (n) { var v = Math.sin((id * 7 + w * 31 + n) * 127.1) * 43758.5; return v - Math.floor(v); }, out = eye[2] > 0.3, fz = out ? -24 : 24, fx = out ? -30 + hs(1) * 26 : -8 + hs(1) * 16, fy = out ? 13 + hs(2) * 7 : 5.6 + hs(2) * 3, R = (out ? 2 : 1) * (1 - Math.pow(1 - k, 3)) * (1.5 + hs(3) * 1.1); var near = out && w > 2 && w < 7; if (near) { fz = 1.4 + hs(6); fx = -0.9 + hs(4) * 3.8; fy = 5.7 + hs(5) * 1.9; R *= 0.42; } else if (w > 6) { R *= 1.5; if (out) { fz = 26; fx = -14 + hs(4) * 28; fy = 15 + hs(5) * 7; } }
      for (var q = 0; q < 26; q++) { var an = q * 2.39996, rr3 = R * Math.sqrt((q + 0.5) / 26); spark(fx + Math.cos(an) * rr3, fy + Math.sin(an) * rr3 - k * k * 0.7, fz, near ? 0.2 : out ? 0.55 : 0.3, texBulb[(id + w) % 3], Math.pow(1 - k, 1.4) * 1.1); }
    }
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (env.rain > 0) { // 雨：從店裡看是窗外的雨，站在路邊時雨就在眼前
      gl.useProgram(pRain.p); gl.uniformMatrix4fv(pRain.u.uVP, false, m); gl.uniform1f(pRain.u.uT, reduce ? 0.3 : t / 1000 % 1000); gl.uniform1f(pRain.u.uS, 0); gl.uniform3f(pRain.u.uN, 0, 0, 0);
      [[8.3, 150], [6.2, 130], [4.3, 110]].forEach(function (p) { if (p[0] > eye[2] - 1.5 && eye[2] > 1.5) return; gl.uniform3f(pRain.u.uC, 0, 3, p[0]); gl.uniform3f(pRain.u.uR, 14, 0, 0); gl.uniform3f(pRain.u.uU, 0, 3.4, 0); gl.uniform3f(pRain.u.uK, p[1], 0.03, 3.2); gl.uniform1f(pRain.u.uB, 0.22 + env.rain * 0.3); gl.drawArrays(gl.TRIANGLE_STRIP, 0, scene.qn); });
      if (eye[2] > 3.9) [0.75, 0.45].forEach(function (d) { var h2 = d * Math.tan(fovY / 2) * 1.05, w2 = h2 * aspect; gl.uniform3f(pRain.u.uC, eye[0] + basis.f[0] * d, eye[1] + basis.f[1] * d, eye[2] + basis.f[2] * d); gl.uniform3f(pRain.u.uR, basis.r[0] * w2, 0, basis.r[2] * w2); gl.uniform3f(pRain.u.uU, basis.u[0] * h2, basis.u[1] * h2, basis.u[2] * h2); gl.uniform3f(pRain.u.uK, 52 * Math.max(0.5, aspect) * (d > 0.5 ? 1.6 : 1), 0.05, 1.5); gl.uniform1f(pRain.u.uB, (0.16 + env.rain * 0.26) * Math.min(1, (eye[2] - 3.9) * 2)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, scene.qn); });
    }
    gl.depthMask(true); gl.bindVertexArray(null);
  }
  function draw(t) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    aspect = w / h; calc(); cards.forEach(pose); poseClerk(t); placeSay();
    gl.viewport(0, 0, w, h); gl.clearColor(env.S0[0], env.S0[1], env.S0[2], 1); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.STENCIL_TEST); gl.stencilMask(255);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    var eye = [cam.x, cam.y, cam.z]; paint(t, vp, eye, -99);
    // 大鏡子：在鏡面範圍再畫一次左右相反的店面
    var M = mirror; if (!M || cam.x <= M.x + 0.02) return;
    var mx = M.x - cam.x, mzc = (M.z0 + M.z1) / 2 - cam.z; if (mx * basis.f[0] + mzc * basis.f[2] < 0 && Math.hypot(mx, mzc) > 1.2) return;
    var q = { c: [M.x, (M.y0 + M.y1) / 2, (M.z0 + M.z1) / 2], n: [1, 0, 0], r: [0, 0, (M.z1 - M.z0) / 2], u: [0, (M.y1 - M.y0) / 2, 0] };
    var plate = function () { gl.useProgram(pCard.p); gl.uniformMatrix4fv(pCard.u.uVP, false, vp); gl.uniform1f(pCard.u.uM, -99); gl.bindVertexArray(scene.qv); gl.bindTexture(gl.TEXTURE_2D, texSheen); drawQuad(q, 0, 1); gl.bindVertexArray(null); };
    gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.ALWAYS, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE); gl.colorMask(false, false, false, false); gl.depthMask(false); plate();
    gl.stencilFunc(gl.EQUAL, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); gl.depthMask(true); gl.depthFunc(gl.ALWAYS); gl.depthRange(1, 1); plate();
    gl.depthRange(0, 1); gl.depthFunc(gl.LESS); gl.colorMask(true, true, true, true);
    var R = new Float32Array(vp); for (var i = 0; i < 4; i++) { R[i] = -vp[i]; R[12 + i] = vp[12 + i] + 2 * M.x * vp[i]; }
    paint(t, R, [2 * M.x - cam.x, cam.y, cam.z], M.x + 0.005);
    gl.depthMask(false); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); plate(); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.STENCIL_TEST);
  }
  function clampCam(o) {
    if (roam && (o.x >= HW || o.z > -0.5)) { // 店外：騎樓、門口和馬路都能走
      if (o.z < 0.9) { if (o.x > HW) { o.x = Math.max(HW + 0.6, Math.min(HW + 4.4, o.x)); o.z = Math.max(-7.5, o.z); } else o.z = 0.9; }
      o.x = Math.max(-11, Math.min(12, o.x)); o.z = Math.min(7.4, o.z); var px = o.x - 6.35, pz = o.z - 2.75, pd = Math.hypot(px, pz); if (pd < 0.5) { o.x = 6.35 + px / (pd || 1) * 0.5; o.z = 2.75 + pz / (pd || 1) * 0.5; }
      return o;
    }
    var X0 = -HW + 1.15, X1 = HW - 0.75, Z0 = -L + 1.95, Z1 = -1.2; if (o.z < -5.75 && o.z > -6.95) X0 = -HW + 0.85;
    o.x = Math.max(X0, Math.min(X1, o.x)); o.z = Math.max(Z0, Math.min(Z1, o.z));
    rects.forEach(function (r) {
      if (o.x <= r[0] || o.x >= r[1] || o.z <= r[2] || o.z >= r[3]) return;
      var c = [[o.x - r[0], r[0], 0], [r[1] - o.x, r[1], 0], [o.z - r[2], r[2], 1], [r[3] - o.z, r[3], 1]].filter(function (e) { return e[2] ? e[1] >= Z0 && e[1] <= Z1 : e[1] >= X0 && e[1] <= X1; });
      c.sort(function (a, b) { return a[0] - b[0]; }); if (c[0]) { if (c[0][2]) o.z = c[0][1]; else o.x = c[0][1]; }
    });
    return o;
  }
  function detour(a, b) { // 繞過中間衣架，不要穿過去
    var r = rects[0]; if (!r || a.x > HW) return null; var hit = false;
    for (var i = 1; i < 24; i++) { var k = i / 24, x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k; if (x > r[0] + 0.2 && x < r[1] - 0.2 && z > r[2] + 0.2 && z < r[3] - 0.2) hit = true; }
    if (!hit) return null; var m = (r[0] + r[1]) / 2, len = function (z) { return Math.hypot(a.x - m, a.z - z) + Math.hypot(b.x - m, b.z - z); };
    return { x: m, z: len(r[2] - 0.35) < len(r[3] + 0.15) ? r[2] - 0.35 : r[3] + 0.15 };
  }
  function glideTo(o, ms, via) {
    var a = { x: cam.x, y: cam.y, z: cam.z, yaw: cam.yaw, pitch: cam.pitch }, b = Object.assign({}, a, o);
    b.yaw = a.yaw + Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)); velYaw = velWalk = 0;
    var d = Math.hypot(a.x - b.x, a.z - b.z) + Math.abs(b.yaw - a.yaw);
    via = via || detour(a, b); if (via) d += 2.5;
    glide = { a: a, b: b, v: via, t: 0, d: reduce ? 1 : ms || Math.min(2600, 450 + d * 260) }; dirty = true;
  }
  function frame(t) {
    raf = requestAnimationFrame(frame);
    var dt = Math.min(50, t - (last || t)); last = t;
    var ox = cam.x, oz = cam.z, oy = cam.yaw;
    if (glide) {
      glide.t = Math.min(1, glide.t + dt / glide.d); var k = glide.t, e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      ['x', 'y', 'z', 'yaw', 'pitch'].forEach(function (q) { cam[q] = glide.a[q] + (glide.b[q] - glide.a[q]) * e; });
      if (glide.v) ['x', 'z'].forEach(function (q) { // 經過轉折點的平滑路線
        var A = glide.a[q], B = glide.b[q], M = glide.v[q]; cam[q] = e < 0.5 ? (function (u) { return A + (M - A) * (u * (1.5 - 0.5 * u * u) * 0.5 + u * 0.5 * u); })(e * 2) : (function (u) { return B + (M - B) * (u * (1.5 - 0.5 * u * u) * 0.5 + u * 0.5 * u); })((1 - e) * 2);
      });
      if (k >= 1) { ['x', 'z'].forEach(function (q) { cam[q] = glide.b[q]; }); var nx = glide.next; glide = null; dirty = true; if (nx) nx(); }
    } else {
      var kx = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0), kz = (keys.ArrowUp || keys.w ? 1 : 0) - (keys.ArrowDown || keys.s ? 1 : 0);
      if (kx) velYaw = kx * 0.0016; if (kz) velWalk = kz * 0.0024;
      if (!drag) { cam.yaw += velYaw * dt; walk(velWalk * dt); var f = Math.pow(0.994, dt); velYaw *= f; velWalk *= f; if (Math.abs(velYaw) < 1e-5) velYaw = 0; if (Math.abs(velWalk) < 1e-5) velWalk = 0; }
    }
cards.forEach(function (c, i) { if (c.run) return; var g = i === focus ? 1 : 0; if (c.pull !== g) { c.pull = reduce ? g : g ? Math.min(1, c.pull + dt / 520) : Math.max(0, c.pull - dt / 380); dirty = true; } });
    var fr = focus >= 0 && cards[focus].run;
    runs.forEach(function (R) {
      var g = R === fr ? 1 : 0; if (R.open !== g) { R.open = reduce ? g : g ? Math.min(1, R.open + dt / 520) : Math.max(0, R.open - dt / 420); dirty = true; }
      if (R.P !== R.T) { R.P += (R.T - R.P) * (reduce ? 1 : 1 - Math.exp(-dt / (R.hold ? 32 : 105))); if (Math.abs(R.T - R.P) < 0.002) R.P = R.T; dirty = true; }
      if (reduce) return;
      R.cards.forEach(function (c) { // 衣襬慢半拍跟上，停下來再晃兩下
        if (c.tx === undefined) return; if (c.lx === undefined) c.lx = c.tx; var q = c.tx - c.lx, h = dt / 1000;
        if (!c.lv && Math.abs(q) < 0.0008) { c.sw = 0; return; }
        c.lv += (q * 90 - c.lv * 4.2) * h; c.lx += c.lv * h; q = c.tx - c.lx; if (Math.abs(c.lv) < 0.004 && Math.abs(q) < 0.0008) { c.lv = 0; c.lx = c.tx; q = 0; }
        c.sw = Math.max(-0.5, Math.min(0.5, -q * 2.4)); dirty = true;
      });
    });
    if (fr && !glide) { // 鏡頭跟著翻到的位置走
      var V = viewOf(cards[focus], railAt(fr)), kf = reduce ? 1 : 1 - Math.exp(-dt / 120), dy = Math.atan2(Math.sin(V.yaw - cam.yaw), Math.cos(V.yaw - cam.yaw));
      if (Math.abs(V.x - cam.x) + Math.abs(V.y - cam.y) + Math.abs(V.z - cam.z) + Math.abs(dy) + Math.abs(cam.pitch) > 0.0015) { cam.x += (V.x - cam.x) * kf; cam.y += (V.y - cam.y) * kf; cam.z += (V.z - cam.z) * kf; cam.yaw += dy * kf; cam.pitch -= cam.pitch * kf; dirty = true; }
    }
    var mv = fr ? 0 : Math.hypot(cam.x - ox, cam.z - oz);
    sway = Math.min(0.16, sway * Math.pow(0.9985, dt) + mv * 0.09); if (sway < 0.002) sway = 0;
    if (mv || oy !== cam.yaw || glide || sway) dirty = true;
    if (K) tickClerk(t, dt); if (gach && gach.t0 !== null) tickGacha(t);
    var fo = !inn() || !entered; if (!fo && !glide) roam = true; if (findEl.fo !== fo) { findEl.fo = fo; findEl.classList.toggle('off', fo); doorEl.querySelector('span').textContent = fo ? '進店裡' : '出去看看'; }
    if (doorEl.ro !== roam) { doorEl.ro = roam; doorEl.classList.toggle('off', !roam); }
    // 看得到外面、而且外面有東西在動（雨、煙火、閃燈）才持續重畫，省電
    if (!reduce && !dirty && basis && (env.rain > 0 || env.works || bulbs.length) && (!inn() || basis.f[2] > -0.25) && t - lastAnim > 32) { lastAnim = t; dirty = true; }
    if (dirty || canvas.clientWidth !== lw || canvas.clientHeight !== lh) { lw = canvas.clientWidth; lh = canvas.clientHeight; dirty = false; draw(t); markZone(); }
  }
  var lastAnim = 0, lw = 0, lh = 0, keys = {}, drag = null, curZone = -1;
  function walk(d) { if (!d) return; cam.x += Math.sin(cam.yaw) * d; cam.z -= Math.cos(cam.yaw) * d; var door = cam.z < -1.95 && cam.z > -3.05, sy = Math.sin(cam.yaw) * (d > 0 ? 1 : -1);
    if (roam && door && cam.x < HW && cam.x > HW - 0.8 && sy > 0.7) { cam.x = HW - 0.76; goOut(); return; } if (roam && door && cam.x > HW - 0.6 && cam.x < HW + 0.62 && sy < -0.7) { cam.x = HW + 0.62; goIn(); return; }
    clampCam(cam); dirty = true; }
  function start() { if (!raf) { last = 0; dirty = true; raf = requestAnimationFrame(frame); } }
  function markZone() {
    // 正在看哪一區：用視線中央最近的衣服判斷
    var best = -1, bs = 0.35; if (inn()) cards.forEach(function (c) {
      var x = c.c[0] - cam.x, z = c.c[2] - cam.z, d = Math.hypot(x, z), a = (x * Math.sin(cam.yaw) - z * Math.cos(cam.yaw)) / d; var s = a - d * 0.16;
      if (s > bs && -(x * c.out[0] + z * c.out[2]) > 0) { bs = s; best = zonesOut.findIndex(function (q) { return q.key === c.zone; }); }
    });
    if (best === curZone) return; curZone = best;
    [].forEach.call(chipsEl.children, function (b, i) { b.classList.toggle('on', i === best); if (i === best) chipsEl.scrollTo({ left: b.offsetLeft - (chipsEl.clientWidth - b.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' }); });
  }

  function goZone(i) {
    var z = zonesOut[i]; if (!z) return; if (talking) talk(false); hideHint(); if (!inn()) { goIn(function () { goZone(i); }); return; }
    glideTo({ x: z.at[0], y: EYE, z: z.at[1], yaw: z.yaw, pitch: -0.12 });
  }
  function setFocus(i) {
    var c = cards[i]; if (!c) return; var was = focus >= 0 ? cards[focus].run : null, R = c.run, same = R && was === R; focus = i; hideHint(); root.classList.add('peek');
    if (R) { if (!R.hold) R.T = c.k; if (!R.open) R.P = c.k; }
    var zi = [], ae = document.activeElement, keep = ae && sheetEl.contains(ae) ? ae.dataset.a : ''; cards.forEach(function (q, j) { if (q.zone === c.zone) zi.push(j); });
    var p = c.p, pre = p.preorder || !(p.stock > 0);
    sheetEl.innerHTML = '<button class="s3-x" type="button" data-a="x" aria-label="關閉">✕</button><div class="s3-name">' + escapeHtml(p.name) + '</div>' +
      '<div class="s3-meta">' + (typeof priceHtml === 'function' ? priceHtml(p, 's3-price') : '<div class="s3-price">$' + p.price + '</div>') + '<span>' + (pre ? '預購' : '現貨') + '・' + escapeHtml(p.cat || '') + '</span></div><div class="s3-count">' + (zi.indexOf(i) + 1) + ' / ' + zi.length + (R ? '　左右滑，翻衣架' : '') + '</div>' +
      '<div class="s3-row"><button class="s3-nav" type="button" data-a="-1" aria-label="上一件">‹</button><button class="s3-go" type="button" data-a="go">看尺寸與顏色</button><button class="s3-nav" type="button" data-a="1" aria-label="下一件">›</button></div>';
    if (keep) { var kb = sheetEl.querySelector('[data-a="' + keep + '"]'); if (kb) kb.focus({ preventScroll: true }); }
    clearTimeout(hiTimer); hiTimer = setTimeout(function () { sharpen(c); }, same ? 260 : 0);
    if (!same) glideTo(viewOf(c, R ? R.x[c.k] : 0));
  }
  var hiTimer = 0;
  function sharpen(c) {
    var p = c.p; if (!c.hi) { // 靠近看時換成清楚的圖
      c.hi = 1; var im = new Image(), mine = sig; im.crossOrigin = 'anonymous';
      im.onload = function () { if (mine !== sig || gl.isContextLost()) return; var o = c.tex; c.tex = makeTex(cardCanvas(im, p, c.table, 2)); if (o !== texHold) gl.deleteTexture(o); dirty = true; };
      im.src = imgUrl(p);
    }
  }
  function viewOf(c, x) { // 讓衣服落在面板上方的正中間
    var hpx = canvas.clientHeight || 700, free = Math.max(0.45, 1 - sheetEl.offsetHeight / hpx), th = Math.tan(fovY / 2), R = c.run;
    var dist = Math.max(c.hh / th / (free * 0.8), c.hw / (th * aspect) / 0.8, 0.55), full = 2 * dist * th;
    var q = R ? [R.a[0] + R.d[0] * x + R.o[0] * 0.42, c.c[1] + 0.02, R.a[1] + R.d[2] * x + R.o[2] * 0.42] : pulled(c);
    return { x: q[0] + c.out[0] * dist, y: Math.max(0.25, q[1] - full * (1 - free) / 2 + 0.02), z: q[2] + c.out[2] * dist, yaw: Math.atan2(-c.out[0], c.out[2]), pitch: 0 };
  }
  // 手指左右滑：一次可以連翻好幾件；T 是手指要翻到第幾件（可以是小數）
  function flipTo(R, T) {
    var n = R.cards.length - 1; R.T = T < 0 ? T * 0.35 : T > n ? n + (T - n) * 0.35 : T; dirty = true;
    var c = R.cards[Math.max(0, Math.min(n, Math.round(R.T)))], i = cards.indexOf(c); if (i !== focus) { setFocus(i); if (navigator.vibrate && !reduce) try { navigator.vibrate(7); } catch (e) { } }
  }
  function flipEnd(g) {
    var R = g.run, n = R.cards.length - 1, raw = g.p0 - (g.x - g.sx) / g.px, T = Math.round(Math.max(0, Math.min(n, raw + g.v * 130)));
    R.hold = false; if (T === g.p0 && Math.abs(g.x - g.sx) > 28) T += g.x < g.sx ? 1 : -1;
    if (T < 0 || T > n || (raw < -0.4 && g.p0 === 0) || (raw > n + 0.4 && g.p0 === n)) { R.T = Math.max(0, Math.min(n, T)); step(raw < 0 || T < 0 ? -1 : 1); return; } // 翻到底，換到另一排
    R.T = T; setFocus(cards.indexOf(R.cards[T]));
  }
  function unfocus() {
    if (focus < 0) return; clearTimeout(hiTimer); if (cards[focus].run) { var R = cards[focus].run; R.hold = false; R.T = cards[focus].k; } focus = -1; root.classList.remove('peek');
    var o = clampCam({ x: cam.x, z: cam.z }); glideTo({ x: o.x, y: EYE, z: o.z, pitch: -0.04 }, 500);
  }
  function step(d) {
    var c = cards[focus]; if (!c) return;
    // 同一區循環，一件件往旁邊看
    var idx = []; cards.forEach(function (q, i) { if (q.zone === c.zone) idx.push(i); });
    setFocus(idx[(idx.indexOf(focus) + d + idx.length) % idx.length]);
  }

  // ── 操作 ──────────────────────────────────────────────────
  function rayAt(px, py) {
    var r = canvas.getBoundingClientRect(), x = ((px - r.left) / r.width * 2 - 1) * Math.tan(fovY / 2) * aspect, y = (1 - (py - r.top) / r.height * 2) * Math.tan(fovY / 2);
    return [0, 1, 2].map(function (i) { return basis.f[i] + basis.r[i] * x + basis.u[i] * y; });
  }
  function pick(d) {
    var best = -1, bt = 1e9; cards.forEach(function (c, i) {
      if (!c.at) return; var n = c.fn, dn = d[0] * n[0] + d[2] * n[2]; if (Math.abs(dn) < 0.02) return;
      var t = ((c.at[0] - cam.x) * n[0] + (c.at[2] - cam.z) * n[2]) / dn; if (t <= 0.05 || t >= bt) return;
      var u = (cam.x + d[0] * t - c.at[0]) * n[2] - (cam.z + d[2] * t - c.at[2]) * n[0];
      if (Math.abs(cam.y + d[1] * t - c.at[1]) < c.hh && Math.abs(u) < c.hw) { bt = t; best = i; }
    });
    return best;
  }
  function tap(px, py) {
    if (!inn() && talking) { talk(false); return; } if (!inn()) { if (roam) tapOut(rayAt(px, py)); else goIn(); return; }
    var d = rayAt(px, py), i = pick(d), onG = i < 0 && focus < 0 && hitGacha(d); if (gach && onG) { if (gach.st === 'got') gachaPop(); else gachaTurn(); return; }
    if (talking) { talk(false); return; } if (onG) { openGacha(); return; }
    if (focus < 0 && hitClerk(d, i)) { talk(); return; }
    var ht = focus < 0 && hitTest(d, i); if (ht) { openTest(ht); return; }
    if (i >= 0) { if (i === focus) visit(cards[i].p.id); else setFocus(i); return; }
    if (focus >= 0) { unfocus(); return; }
    if (d[1] < -0.05) { var t = Math.min(-cam.y / d[1], 9), gx = cam.x + d[0] * t, gz = cam.z + d[2] * t, w = (HW - cam.x) / d[0], wz = cam.z + d[2] * w;
      if (!(gx > HW && wz < -2 && wz > -2.95)) { gx = Math.min(gx, HW - 0.75); gz = Math.min(gz, -1.2); } // 只有點門口才走得出去，不會穿牆
      var o = clampCam({ x: gx, z: gz }); hideHint(); glideTo({ x: o.x, z: o.z, y: EYE, pitch: -0.03 }); }
  }
  function goIn(then) {
    then = typeof then === 'function' ? then : null; hideHint();
    if (cam.z > -1.5) { // 從轉角的石磚牆沿著側牆走到門口，再進門
      var far = Math.hypot(cam.x - HW - 1.75, cam.z + 2.5); glideTo({ x: HW + 1.75, y: EYE, z: -2.5, yaw: -Math.PI / 2 + 0.05, pitch: 0 }, Math.max(2300, Math.min(4600, far * 330)), cam.x < HW + 1 ? { x: HW + 1.9, z: 1.5 } : null); if (glide) glide.next = function () { goIn(then); }; return;
    }
    if (!roam) showHint(); glideTo({ x: 1.75, y: EYE, z: -1.4, yaw: -0.3, pitch: -0.1 }, 3400, { x: 1.75, z: -2.5 }); if (then) glide.next = then; }
  function goOut(view) { // 走到門口、出門，再轉到馬路這一側
    if (!inn()) return; hideHint(); roam = true;
    glideTo({ x: 1.85, y: EYE, z: -2.5, yaw: Math.PI / 2, pitch: 0 }); glide.next = function () {
      glideTo({ x: HW + 1.75, y: EYE, z: -2.45, yaw: Math.PI / 2 + 0.5, pitch: 0 }, 1500); glide.next = function () {
        if (view) { glideTo(view, 3600, { x: HW + 2, z: 2.2 }); return; } glideTo({ x: 3.7, y: EYE, z: 2.0, yaw: Math.PI + 0.66, pitch: 0.1 }, 2300); glide.next = function () { showHint(); };
      };
    };
  }
  function tapOut(d) { // 在外面：點店面回店裡，點地上走過去
    var t = (0.15 - cam.z) / d[2], x = cam.x + d[0] * t, y = cam.y + d[1] * t; if (d[2] < 0 && cam.z > 0.5 && y > 0 && y < 3 && x > -HW - 0.1 && x < HW + 0.1) { goIn(); return; }
    t = (HW + 0.12 - cam.x) / d[0]; var z = cam.z + d[2] * t; y = cam.y + d[1] * t; if (d[0] < 0 && cam.x > HW && y > 0 && y < 2.3 && z < -1.8 && z > -3.2) { goIn(); return; }
    if (d[1] > -0.05) return; t = Math.min(-cam.y / d[1], 9); var o = clampCam({ x: cam.x + d[0] * t, z: cam.z + d[2] * t }), a = cam.z < 0.9, b = o.z < 0.9; hideHint();
    glideTo({ x: o.x, z: o.z, y: EYE }, 0, a !== b && (a ? o.x : cam.x) < HW + 1 ? { x: HW + 1.2, z: 1.3 } : null);
  }
  var hov = -1, wAcc = 0, wAt = 0, wStep = 0;
  function bindInput() {
    canvas.addEventListener('pointerdown', function (e) {
      if (drag) return; try { canvas.setPointerCapture(e.pointerId); } catch (_) { }
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: e.timeStamp, moved: false, axis: '' }; velYaw = velWalk = 0;
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!drag && e.pointerType === 'mouse' && basis && inn() && !reduce) { // 滑鼠掃過衣架，衣服會被撥動
        var hi = pick(rayAt(e.clientX, e.clientY)); if (hi !== hov) { hov = hi; canvas.style.cursor = hi >= 0 ? 'pointer' : ''; var hc = cards[hi]; if (hc && hc.run && hi !== focus) [-1, 0, 1].forEach(function (o) { var q = hc.run.cards[hc.k + o]; if (q) q.lv = (q.lv || 0) + (e.movementX < 0 ? -1 : 1) * (o ? 0.25 : 0.6); }); }
      }
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y, dt = Math.max(1, e.timeStamp - drag.t);
      if (!drag.moved) {
        var ax = Math.abs(e.clientX - drag.sx), ay = Math.abs(e.clientY - drag.sy); if (ax + ay < 9) return;
        drag.moved = true; drag.axis = ax > ay ? 'x' : 'y'; drag.x = e.clientX; drag.y = e.clientY; drag.t = e.timeStamp; canvas.style.cursor = 'grabbing';
        if (focus >= 0) { var fc = cards[focus];
          if (drag.axis === 'x' && fc.run) { glide = null; drag.run = fc.run; drag.run.hold = true; drag.p0 = fc.k; drag.v = 0; drag.sx = e.clientX; drag.px = Math.max(80, Math.min(170, canvas.clientWidth * 0.27)); return; }
          if (drag.axis === 'x') step(e.clientX < drag.sx ? 1 : -1); else unfocus(); drag.dead = true; }
        if (!inn() && !roam) { if (!glide) goIn(); drag.dead = true; }
        return;
      }
      drag.x = e.clientX; drag.y = e.clientY; drag.t = e.timeStamp; if (drag.dead) return;
      if (drag.run) { drag.v = drag.v * 0.6 - dx / drag.px / dt * 0.4; flipTo(drag.run, drag.p0 - (e.clientX - drag.sx) / drag.px); return; }
      glide = null; hideHint(); if (cam.y !== EYE) cam.y = EYE;
      if (drag.axis === 'x') { var k = 2.4 / Math.max(360, Math.min(900, canvas.clientWidth)); cam.yaw -= dx * k; velYaw = velYaw * 0.6 - dx * k / dt * 0.4; }
      else { walk(-dy * 0.009); velWalk = velWalk * 0.6 - dy * 0.009 / dt * 0.4; }
      dirty = true;
    });
    var up = function (e) {
      if (!drag || e.pointerId !== drag.id) return; var g = drag; drag = null; canvas.style.cursor = ''; if (g.run) { if (e.timeStamp - g.t > 90) g.v = 0; if (focus >= 0 && cards[focus].run === g.run) flipEnd(g); else g.run.hold = false; return; }
      if (!g.moved && e.type === 'pointerup') tap(e.clientX, e.clientY);
      if (e.timeStamp - g.t > 90 || g.dead) velYaw = velWalk = 0;
      velYaw = Math.max(-0.003, Math.min(0.003, velYaw)); velWalk = Math.max(-0.004, Math.min(0.004, velWalk));
    };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', function (e) {
      e.preventDefault(); if (!inn() && !roam) { if (!glide) goIn(); return; }
      if (focus >= 0) { // 滾輪也能翻，一格一件
        var wd = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (e.timeStamp - wAt > 250) wAcc = 0; wAcc += wd; if (Math.abs(wAcc) > 50 && e.timeStamp - wStep > 170) { step(wAcc > 0 ? 1 : -1); wAcc = 0; wStep = e.timeStamp; } wAt = e.timeStamp; return;
      }
      glide = null; hideHint();
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { cam.yaw += e.deltaX * 0.002; dirty = true; } else walk(-e.deltaY * 0.004);
    }, { passive: false });
    window.addEventListener('keydown', function (e) {
      if (!active) return;
      if (e.key === 'Escape') { talking ? talk(false) : focus >= 0 ? unfocus() : exit(); return; }
      if (e.target.closest && e.target.closest('button,input') && !/^Arrow/.test(e.key)) return;
      if (focus >= 0) { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); if (e.key === 'Enter' && e.target === canvas) visit(cards[focus].p.id); return; }
      if (/^Arrow|^[wasd]$/.test(e.key)) { e.preventDefault(); if (!inn() && !roam) { if (!glide) goIn(); return; } glide = null; keys[e.key] = 1; hideHint(); }
    });
    window.addEventListener('keyup', function (e) { delete keys[e.key]; });
    window.addEventListener('blur', function () { keys = {}; });
    document.addEventListener('visibilitychange', function () { cancelAnimationFrame(raf); raf = 0; if (!document.hidden && active) start(); mPlay(); });
  }
  function showHint() { var co = matchMedia('(pointer:coarse)').matches; hintEl.innerHTML = !inn() && roam ? (co ? '左右滑：轉頭　上下滑：走動' : '左右拖曳：轉頭　滾輪：走動') + '<br>點地上：走過去　點店面：回店裡' : co ? '左右滑：轉頭　上下滑：走動<br>點衣服：翻衣架、看細節' : '左右拖曳：轉頭　滾輪：走動<br>點衣服：翻衣架、看細節'; hintEl.style.opacity = 1; }
  function hideHint() { hintEl.style.opacity = 0; }

  // ── 人數統計：同一台裝置一天只算一次，不記任何個人資料；開過 POS 的瀏覽器（店家自己）和本機測試不算 ──
  function tally(ev) {
    if (typeof gaEvent === 'function' && ev !== 'enter') { try { gaEvent('store3d_' + ev, {}); } catch (e) { } }
    try {
      if (localStorage.getItem('pos_device_id') || typeof APPS_SCRIPT_URL === 'undefined' || !APPS_SCRIPT_URL || (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && !qs.has('trk'))) return;
      var d = gDay(), o = null; try { o = JSON.parse(localStorage.getItem('ww_s3_day')); } catch (e) { } if (!o || o.d !== d || !Array.isArray(o.e)) o = { d: d, e: [] };
      var evs = [], k = ev === 'enter' ? 'visitors' : ev; if (ev === 'enter') evs.push('enter');
      if (o.e.indexOf(k) < 0) { o.e.push(k); evs.push(k); localStorage.setItem('ww_s3_day', JSON.stringify(o)); }
      if (evs.length) fetch(APPS_SCRIPT_URL, { method: 'POST', body: JSON.stringify({ action: 'trackStore3d', evs: evs }), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, keepalive: true }).catch(function () { });
    } catch (e) { } // 記不到就算了，不影響逛店
  }

  // ── 跨年倒數派對：12/31～1/1（台灣時間）──
  // 要改小禮或期限改這裡；期限前，領過的人都打得開小禮卡
  var GIFT = { name: '新年小禮一份', rule: '到店消費時出示這張卡就送', until: '2027-01-04', untilTx: '1/4' };
  var P0 = Date.UTC(2026, 11, 31, 16), pOff = 0, pEl = null, bigEl = null, pTimer = 0, pSec = -1, pTex = null, pCv = null, pShow = 0, pOpen = '';
  if (qs.get('pt') && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) pOff = Date.parse(qs.get('pt') + '+08:00') - Date.now(); // 本機預覽：?pt=2026-12-31T23:59:30
  function pNow() { return Date.now() + pOff; }
  function party() { var n = pNow(); return n >= P0 - 864e5 && n < P0 + 864e5; }
  function finale() { var n = pNow(); return n >= P0 && n < P0 + 6e5; } // 過 12 點的十分鐘，煙火全開
  var gfMem = null;
  function gfGet() { try { var o = JSON.parse(localStorage.getItem('ww_ny_gift')); if (o && o.no) return o; } catch (e) { } return gfMem; }
  function gfOk() { return !!gfGet() && pNow() < Date.parse(GIFT.until + 'T23:59:59+08:00'); }
  function left() { var s = Math.max(0, Math.ceil((P0 - pNow()) / 1000)), p = function (n) { return (n < 10 ? '0' : '') + n; }; return { s: s, tx: p(Math.floor(s / 3600)) + ':' + p(Math.floor(s / 60) % 60) + ':' + p(s % 60) }; }
  function boardArt() { // 店門口的倒數燈箱
    if (!pCv) pCv = cv(1024, 256, function () { }); var g = pCv.getContext('2d'), L2 = left(), i; g.fillStyle = '#2E2521'; g.fillRect(0, 0, 1024, 256);
    for (i = 0; i < 74; i++) { var x = i < 30 ? 22 + i * 33.8 : i < 60 ? 22 + (i - 30) * 33.8 : i < 67 ? 22 : 1002, y = i < 30 ? 20 : i < 60 ? 236 : 20 + ((i - 60) % 7) * 36; g.fillStyle = (i + L2.s) % 2 ? '#FFE9B0' : '#D9A441'; g.beginPath(); g.arc(x, y, 6.5, 0, 7); g.fill(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#FFF3D6';
    if (L2.s) { g.font = '600 50px "PingFang TC","Noto Sans TC",sans-serif'; g.fillText('跨年倒數', 190, 104); g.fillStyle = '#F0C96A'; g.font = 'italic 46px Georgia,serif'; g.fillText('to 2027', 190, 162); g.fillStyle = '#FFF3D6'; g.font = '700 138px "Helvetica Neue",Arial,sans-serif'; L2.tx.split('').forEach(function (c, k) { g.fillText(c, 382 + k * 78 , c === ':' ? 122 : 134); }); }
    else { g.fillStyle = '#F0C96A'; g.font = 'italic 104px Georgia,serif'; g.fillText('Happy 2027', 512, 108); g.fillStyle = '#FFF3D6'; g.font = '600 44px "PingFang TC","Noto Sans TC",sans-serif'; g.fillText('新年快樂', 512, 194); }
    if (pTex) gl.deleteTexture(pTex); pTex = makeTex(pCv);
  }
  var BOARD = { c: [0.9, 3.72, 1.86], r: [1.9, 0, 0], u: [0, 0.475, 0] };
  function pTick() {
    if (!active) return; var on = party(), L2 = left(), sec = on ? L2.s : -2, txt = on ? (L2.s ? '<small>跨年倒數</small><b>' + L2.tx + '</b>' : '<b>新年快樂</b>') : gfOk() ? '<b>我的紅包</b>' : '';
    if (pEl.innerHTML !== txt) pEl.innerHTML = txt; pEl.classList.toggle('off', !txt || !entered);
    if (sec === pSec) return; var was = pSec; pSec = sec; if (on) { boardArt(); dirty = true; }
    var c = talkEl.querySelector('.p-left'); if (c && talking) c.textContent = L2.s ? L2.tx : '2027';
    if (was === -1) return; // 剛進店
    if (was === -2 || sec === -2) { setEnv(); build(); if (talking && talkEl.querySelector('.p-left,.p-envs')) talk(false); return; }
    if (sec === 60 && inn() && K && !talking && focus < 0) { K.wave = 1500; clerkSay('剩一分鐘！要不要到外面看煙火', 9000); }
    if (sec > 0 && sec <= 10) { bigEl.innerHTML = '<i>' + sec + '</i>'; bigEl.classList.add('on'); }
    if (sec === 0 && was > 0) { setEnv(); if (K) { K.wave = 5000; clerkSay('新年快樂！', 9000); } if (was < 5) cheer(); if (talking && talkEl.querySelector('.p-left')) partyPanel(); }
  }
  function cheer() {
    var h = '<div class="p-hny"><em>Happy New Year</em><b>2027</b><span>新年快樂</span></div>', i; if (!reduce) for (i = 0; i < 46; i++) h += '<u style="left:' + (i * 37 % 100) + '%;background:' + ['#D9A441', '#F3D58A', '#C98B7A', '#FFF6E2'][i % 4] + ';animation-delay:' + (i * 53 % 190) / 100 + 's;animation-duration:' + (3.2 + i % 5 * 0.45) + 's"></u>';
    bigEl.innerHTML = h; bigEl.classList.add('on'); clearTimeout(pShow); pShow = setTimeout(function () { bigEl.classList.remove('on'); bigEl.innerHTML = ''; }, 7500);
  }
  function partyPanel() {
    if (!party()) { if (gfOk()) giftPanel(); return; } pOpen = 'party'; var L2 = left(), dark = env.night > 0.6, got = gfOk();
    talkEl.innerHTML = '<button class="s3-x" type="button" data-a="x" aria-label="關閉">✕</button><div class="s3-line" style="margin-bottom:6px"><b>跨年倒數派對</b></div><div class="p-left">' + (L2.s ? L2.tx : '2027') + '</div><p class="p-tx">' + (L2.s ? '今晚 12 點，店門口放煙火。' : '新年快樂！晚上店門口都有煙火。') + '<br>抽紅包拿折價券，每個都有獎。</p><div class="s3-asks"><button type="button" class="main wide" data-a="gift">' + (got ? '看我抽到的獎' : '抽新年紅包') + '</button><button type="button" class="wide" data-a="works">' + (dark || !L2.s ? '到店門口看煙火' : '到店門口看倒數') + '</button></div>'; panelOpen();
  }
  var PRIZE = {
    c50: { p: 25, name: '折價券 50 元', rule: '到店單筆滿 500 元，折 50 元', note: '限到店使用，不能折官網訂單<br>每人限用一次' },
    c30: { p: 75, name: '折價券 30 元', rule: '到店單筆滿 300 元，折 30 元', note: '限到店使用，不能折官網訂單<br>每人限用一次' },
    gift: { p: 0, name: GIFT.name, rule: GIFT.rule, note: '每人限領一份，送完為止' } // 12/31 改抽折價券之前領過的人，卡片照樣有效
  };
  function draw1() { var r = Math.random() * 100, k; for (k in PRIZE) { r -= PRIZE[k].p; if (r < 0) return k; } return 'c30'; }
  // 抽紅包：挑一個拆開，每個都有獎，抽到的祝福不一樣；一人抽一次
  var WISH = ['今年穿什麼都好看', '荷包滿滿，衣櫃也滿滿', '想去的地方都會到', '每天出門都有好心情', '好事一件接一件', '喜歡的人也喜歡你', '平安健康，睡得香甜', '努力的事都有回報'];
  function envArt(open) { return '<svg viewBox="0 0 90 120" aria-hidden="true">' + (open ? '<g class="e-card"><rect x="13" y="12" width="64" height="84" rx="4" fill="#FFF6E2" stroke="#E3C27A" stroke-width="1.5"/><text x="45" y="42" text-anchor="middle" font-size="19" font-weight="700" fill="#B5332A" font-family="PingFang TC,Noto Sans TC,sans-serif">2027</text></g>' : '') + '<path d="M4 ' + (open ? 38 : 8) + 'a4 4 0 0 1 4-4h74a4 4 0 0 1 4 4V112a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" fill="#C23B2E"/><path class="e-flap" d="M4 ' + (open ? '37Q45 62 86 37V34H4z' : '8a4 4 0 0 1 4-4h74a4 4 0 0 1 4 4V34Q45 66 4 34z') + '" fill="#A62E24"/><circle cx="45" cy="' + (open ? 80 : 50) + '" r="15" fill="#E9BE5C"/><text x="45" y="' + (open ? 86.5 : 56.5) + '" text-anchor="middle" font-size="18" font-weight="700" fill="#A62E24" font-family="PingFang TC,Noto Sans TC,sans-serif">福</text></svg>'; }
  function envPanel() {
    if (gfGet()) { giftPanel(); return; } if (!party()) return; pOpen = 'env'; if (!inn() && !roam) return; if (focus >= 0) unfocus(); hideHint(); var h = '', i; for (i = 0; i < 6; i++) h += '<button type="button" data-a="env:' + i + '" aria-label="第 ' + (i + 1) + ' 個紅包">' + envArt() + '</button>';
    talkEl.innerHTML = '<button class="s3-x" type="button" data-a="x" aria-label="關閉">✕</button><div class="s3-line" style="margin-bottom:12px"><b>新年抽紅包</b>憑直覺，挑一個拆開</div><div class="p-envs">' + h + '</div><p class="g-note">折價券 50 元或 30 元，每個都有獎<br>限到店使用，一人抽一次</p>'; panelOpen();
  }
  function envPick(i) {
    var bs = talkEl.querySelectorAll('.p-envs button'); if (!party() || !bs[i] || talkEl.querySelector('.pick')) return;
    gfNew(); for (var k = 0; k < bs.length; k++) { bs[k].disabled = true; bs[k].className = k === i ? 'pick' : 'gone'; }
    var me = bs[i], done = function () { if (talking && talkEl.contains(me)) giftPanel(1); }; me.innerHTML = envArt(1); if (reduce) done(); else setTimeout(done, 1500);
  }
  function gfNew() {
    var o = gfMem = { no: String(1000 + Math.floor(Math.random() * 9000)), d: new Date(pNow() + 288e5).toISOString().slice(0, 10), w: Math.floor(Math.random() * WISH.length), k: draw1() }; try { localStorage.setItem('ww_ny_gift', JSON.stringify(o)); } catch (e) { } if (typeof gaEvent === 'function') { try { gaEvent('store3d_gift', { prize: o.k }); } catch (e) { } } return o;
  }
  function giftPanel(fresh) {
    var o = gfGet(); if (!o) return; var wish = WISH[o.w], pz = PRIZE[o.k] || PRIZE.gift;
    pOpen = 'gift'; talkEl.innerHTML = '<button class="s3-x" type="button" data-a="x" aria-label="關閉">✕</button><div class="s3-line" style="margin-bottom:10px"><b>' + (fresh ? '抽到了！' : '我的新年紅包') + '</b></div><div class="p-card' + (fresh ? ' p-new' : '') + '"><em>Happy 2027</em>' + (wish ? '<i>' + wish + '</i>' : '') + '<b>' + pz.name + '</b><span>' + pz.rule + '</span><dl><div><dt>領取日</dt><dd>' + o.d.slice(5).replace('-', '/') + '</dd></div><div><dt>編號</dt><dd>' + o.no + '</dd></div><div><dt>使用期限</dt><dd>到 ' + GIFT.untilTx + '</dd></div></dl></div><p class="g-note">先截圖存起來，到店給店員看就可以<br>' + pz.note + '<br>新竹湖口明德街210號</p><div class="s3-asks" style="margin-top:12px"><button type="button" class="main wide" data-a="x">繼續逛</button></div>'; panelOpen();
  }
  function toParty() { // 走到馬路上，回頭看店門口的燈箱和煙火
    var side = canvas.clientWidth > canvas.clientHeight, v = { x: 1.9, y: EYE, z: 7.3, yaw: -0.16, pitch: side ? 0.27 : 0.33 };
    if (focus >= 0) unfocus(); if (talking) talk(false); hideHint(); if (inn()) goOut(v); else glideTo(v, 0, cam.z < 0.9 && cam.x > HW ? { x: HW + 1.6, z: 2 } : null);
  }

  // ── 進出店 ─────────────────────────────────────────────────
  function visit(id) { tally('product'); window.Store3D.visiting = true; openProduct(id); } // 從店裡點進商品，返回時回到店裡
  function exit() { location.hash = ''; }
  function openStore() {
    if (active) return;
    if (!root) buildDom();
    if (!gl && !initGL()) { location.hash = ''; if (typeof toast === 'function') toast('這台裝置不支援 3D 逛店，請直接看商品列表'); return; }
    active = true; mPlay(); loadWx(); clearInterval(envTimer); envTimer = setInterval(loadWx, 6e5); clearInterval(pTimer); pSec = -1; pTimer = setInterval(pTick, 200); root.classList.add('on'); document.body.style.overflow = 'hidden'; hintEl.style.opacity = hintEl.innerHTML ? hintEl.style.opacity : 0;
    var tries = 0; clearTimeout(waitTimer);
    (function wait() {
      if (!active) return;
      var before = sig;
      if (!build()) { sig = ''; if (++tries > 60) { loadEl.textContent = '商品還沒載入，請稍後再試一次'; return; } waitTimer = setTimeout(wait, 300); return; }
      if (before !== sig && focus >= 0) { focus = -1; root.classList.remove('peek'); cam.y = EYE; }
      loadEl.classList.add('off'); start(); pump(); canvas.focus({ preventScroll: true });
      if (!entered) { entered = true; setTimeout(function () { if (active && !inn() && !roam && !glide) goIn(); }, reduce ? 0 : 1700); if (typeof gaEvent === 'function') { try { gaEvent('store3d_enter', {}); } catch (e) { } } tally('enter'); }
    })();
  }
  function closeStore() { if (talking) talk(false); if (!active) return; active = false; mPlay(); mMenu(false); clearInterval(envTimer); clearInterval(pTimer); clearTimeout(pShow); bigEl.classList.remove('on'); bigEl.innerHTML = ''; cancelAnimationFrame(raf); raf = 0; drag = null; keys = {}; velYaw = velWalk = 0; root.classList.remove('on'); document.body.style.overflow = ''; }
  function route() { if (!/^#\/(product\/|body-check|colortest)/.test(location.hash)) window.Store3D.visiting = false; if (location.hash === '#/store') openStore(); else closeStore(); }
  window.addEventListener('hashchange', route);
  window.Store3D = { route: route, visiting: false, _dbg: function () { return { cam: cam, L: L, n: cards.length, zones: zonesOut, focus: focus, runs: runs, cards: cards, queue: queue.length, loading: loading, setFocus: setFocus, goZone: goZone, clerk: K, spots: SPOTS, rects: rects, mus: mus, STY: STY, mChain: mChain, talk: talk, ask: ask, env: env, toParty: toParty, draw1: draw1, pTick: pTick }; } };
  route();
})();

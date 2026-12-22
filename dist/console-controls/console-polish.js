/* Console presentation only. No game state writes, input recognition or Bluetooth calls. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BallZConsolePolish=api.mount(root);
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const IDLE_MS=90000;
 function resumeInfo(saved,ready,ownerAllowed=true){
  if(!saved||!Number.isInteger(saved.index)||!Number.isInteger(saved.length)||saved.index<0||saved.index>saved.length)return null;
  const done=saved.index===saved.length;
  return {label:done?'View scorecard':'Continue round',available:ownerAllowed&&(done||!saved.physical||!!ready),done};
 }
 function mount(win){
  const doc=win.document,body=doc.body;
  let timer=0;
  const menu=()=>body.classList.contains('bz-console-home')||!!body.dataset.bzGameMenu;
  const blocked=()=>doc.hidden||!menu()||!!doc.querySelector('dialog[open]')||['connecting','aligning'].includes(body.dataset.bzBallPower)||body.dataset.bzPowerWave==='true';
  function activity(){
   if(body.dataset.bzIdle)delete body.dataset.bzIdle;
   win.clearTimeout(timer);timer=0;
   if(!blocked())timer=win.setTimeout(()=>{timer=0;if(!blocked())body.dataset.bzIdle='true';},IDLE_MS);
  }
  // No overlay or click interception: the very first input works normally.
  for(const name of ['pointerdown','keydown','focusin','touchstart'])doc.addEventListener(name,activity,{passive:true,capture:true});
  let lastPointer=-Infinity;
  doc.addEventListener('pointermove',()=>{const t=win.performance.now();if(t-lastPointer>1000||body.dataset.bzIdle){lastPointer=t;activity();}},{passive:true});
  doc.addEventListener('visibilitychange',activity);
  doc.addEventListener('ballz:connection-ui',activity);
  win.addEventListener('hashchange',activity);
  const observer=new win.MutationObserver(activity);
  observer.observe(body,{attributes:true,attributeFilter:['class','data-bz-game-menu','data-bz-ball-power','data-bz-menu-owner','data-bz-power-wave']});
  // Dialog close/open changes also reset standby; no polling or game loop.
  doc.addEventListener('close',activity,true);
  function resume(ready){try{const saved=win.PuttRoundSave?.load();if(!saved)return null;const allowed=win.BallZPuttProfile?.canRestore(saved)??(!saved.owner||saved.owner==='guest'||saved.index===saved.length);return resumeInfo(saved,ready,allowed);}catch{return null;}}
  activity();
  return {activity,resume};
 }
 return {mount,resumeInfo,IDLE_MS};
});

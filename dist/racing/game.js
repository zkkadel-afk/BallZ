/* Racing – one-controller, safe seated steering and short local sprints.
   All BLE ownership stays with the existing BallZ engine. */
(()=>{
'use strict';
const doc=document, root=doc.getElementById('racing');
if(!root)return;
const Physics=globalThis.BallZRacingPhysics;
const $=id=>doc.getElementById(id);
const PAUSE_LOG='ballz-racing-motion-events-v1';
const STORE='ballz-racing-sprint-v1', PREF='ballz-racing-pref-v1', RECORDS='ballz-racing-driver-records-v2', CUP='ballz-coral-cup-v1', GARAGE='ballz-racing-livery-v1';
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
// Races are short, so leaving one ends it. Pause still works within a race.
// STORE is only the retired save slot, cleared so old saves do not linger.
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))||f}catch{return f}};
const write=(k,v)=>{try{if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,JSON.stringify(v))}catch{}};
const reduce=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const readyConfig=c=>c&&Physics?.TRACKS[c.course]&&Physics.MODES[c.mode]&&[1,2,3,4].includes(c.players)&&typeof c.physical==='boolean';
const defaults={course:'coast',mode:'easy',players:1,physical:false};
const initial=read(PREF,defaults);
let introActive=false,boostStyle='',introDrawAt=0;
let config=readyConfig(initial)?{...initial,players:1}:{...defaults};
const recordKey=(c,physical=c.physical)=>c.course+(c.course==='coast'?'-r'+Physics.FLAGSHIP_REV:'')+'-'+c.mode+'-'+(physical?'ball':'demo')+(c.kart?'-kart':'');
const recordRank={bronze:1,silver:2,gold:3};
const recordMap=()=>{const r=read(RECORDS,{});return r&&typeof r==='object'&&!Array.isArray(r)?r:{}};
const recordFor=(c,physical=c.physical)=>{
 const r=recordMap()[recordKey(c,physical)];
 return r&&Number.isFinite(r.time)&&r.time>0&&Number.isFinite(r.stars)&&Object.hasOwn(recordRank,r.medal)?r:null;
};
const inputKey=physical=>physical?'ball':'demo';
const CUP_HEATS=[
 {name:'Lagoon qualifier',mode:'easy',goal:'Top 3 · ★ 4',position:3,stars:4,corners:0},
 {name:'Tunnel challenge',mode:'turbo',goal:'Top 3 · ★ 5 · ↪ 2',position:3,stars:5,corners:2},
 {name:'Coral final',mode:'turbo',goal:'1st · ★ 6 · ↪ 4',position:1,stars:6,corners:4},
 {name:'Coral Coast',course:'coast',mode:'easy',goal:'Top 3 · ★ 4',position:3,stars:4,corners:0},
 {name:'Alpine Run',course:'alpine',mode:'easy',goal:'Top 3 · ★ 3',position:3,stars:3,corners:0},
 {name:'Neon Metro',course:'metro',mode:'turbo',goal:'Top 2 · ★ 4',position:2,stars:4,corners:0}
];
const objectStore=k=>{const value=read(k,{});return value&&typeof value==='object'&&!Array.isArray(value)?value:{}};
const cupKey=(physical,tour=false)=>inputKey(physical)+(tour?'-tour':'');
const cupLevel=(physical,tour=false)=>clamp(Math.floor(Number(objectStore(CUP)[cupKey(physical,tour)])||0),0,3);
const PAINTS=[
 {id:'pearl',name:'Pearl',color:'#e6eced',need:'Starter livery'},
 {id:'reef',name:'Reef',color:'#24c6a1',need:'Earn Silver on Coral Coast'},
 {id:'sunburst',name:'Sunburst',color:'#ffb43e',need:'Earn Gold on Coral Coast'},
 {id:'midnight',name:'Midnight',color:'#5449b7',need:'Win the Coral Cup'},
 {id:'aurora',name:'Aurora',color:'#fd739b',need:'Win the World Tour'}
];
function unlocked(p,physical){
 const best=Math.max(0,...Object.keys(Physics.MODES).map(mode=>Math.max(recordRank[recordFor({course:'coast',mode,kart:true},physical)?.medal]||0,recordRank[recordFor({course:'coast',mode},physical)?.medal]||0)));
 return p.id==='pearl'||p.id==='reef'&&best>=2||p.id==='sunburst'&&best>=3||p.id==='midnight'&&cupLevel(physical)===3||p.id==='aurora'&&cupLevel(physical,true)===3;
}
function currentPaint(physical){const id=objectStore(GARAGE)[inputKey(physical)];return PAINTS.find(p=>p.id===id&&unlocked(p,physical))||PAINTS[0]}
function cupPassed(heat,result){return result.position<=heat.position&&result.stars>=heat.stars&&(result.corners||0)>=heat.corners}
function startCup(index,physical=ready){
 if(physical&&!ready){showSetup(index>=3?'tour':'cup');return}
 config={...config,course:CUP_HEATS[index].course||'coast',mode:CUP_HEATS[index].mode,players:1,cup:index,physical};
 newSeries(physical);
}
let sceneKey='',previewTime=0,hudState='',audioAt=0,coachGate='',coachNear=false;
let ghost=null,recordEligible=true,lastGear=1,finalCue=false,racePaint=PAINTS[0].color;

let motionHold=null,skipRecoveryFrame=false;
let lessonPending=false,lessonSpeech=null,alignStart=false;
const gripWords="Hold your ball like a steering wheel.";
const bumpWarnings=new WeakMap();
let active=false,ready=false,state='setup',step='track',choiceIndex=0,previewCourse=config.course,scene=null,controls=null,sim=null,driver=0,results=[],steer=0,throttle=0,keyboard=new Set(),touch=0,loop=0,last=0,previewAt=0,countdown=0,displayCount=0,resumeRace=false,pauseReason='',confirmExit='',freshRecord=false,toastUntil=0,lastDraw=0,screenStatus='',liveAxis=null,ballPaintAt=0,renderError=false,alignReadyAt=0,practice=null;
root.innerHTML=`
<div class="race-stage" id="raceStage" data-state="setup" data-course="coast">
 <canvas class="race-view" id="raceCanvas" aria-label="Racing track"></canvas>
 <div class="race-scrim" aria-hidden="true"></div>
 <section class="race-lobby" id="racingLobby">
  <header class="race-topbar">
   <button type="button" class="race-quiet" id="raceBack">Home</button>
   <div class="race-wordmark">BallZ<span>Racing</span></div>
   <div class="race-top-actions"><button type="button" class="race-quiet" id="raceConnect" hidden>Connect Ball2</button><button type="button" class="race-quiet" id="raceHelp" aria-label="Controls">Controls</button></div>
  </header>
  <div class="race-lobby-main">
   <div class="race-lobby-title"><div class="race-input-label" id="raceInputLabel"></div><h1 id="raceQuestion">Pick your track</h1><p id="raceDescription">Choose where to race.</p></div>
   <div id="raceGarageShowcase" class="race-garage-showcase" hidden><canvas width="780" height="310" aria-hidden="true"></canvas><div><strong id="raceShowcaseName"></strong><span id="raceShowcaseStatus"></span></div></div>
   <div class="race-choices" id="raceChoices"></div>
   <div class="race-options" id="raceOptions"><button type="button" class="race-quiet" id="raceSpeedChoice">Joyride</button><button type="button" class="race-quiet" id="raceCup">Coral Cup</button><button type="button" class="race-quiet" id="raceTour">World Tour</button><button type="button" class="race-quiet" id="raceGarage">Garage</button><button type="button" class="race-quiet" id="raceMoreOptions">Race options · Joyride</button></div>
  </div>
  <div class="race-key race-lobby-key" data-key="nav" aria-label="Racing menu controls">
   <span class="race-physical"><i class="blue"></i>Tap blue <b>Left</b></span><span class="race-physical"><i class="red"></i>Tap red <b>Right</b></span><span class="race-physical"><i class="green"></i>Tap green <b>Choose</b></span><span class="race-physical"><b>Toss</b> Back</span>
   <span class="race-demo"><b>← →</b> Choose</span><span class="race-demo"><b>Enter</b> Select</span><span class="race-demo"><b>Esc</b> Back</span>
  </div>
 </section>
 <section id="raceHUD" class="race-hud" hidden>
  <div class="race-hud-top">
   <div class="race-stats">
    <div class="race-place"><span>PLACE</span><strong id="raceRank">4<sup>th</sup></strong><small>OF 4</small></div>
    <div class="race-run-info"><span id="raceTrackName">Coral Coast</span><strong id="raceClock">0:00.00</strong><small id="raceDriver"></small><small id="raceSection" hidden></small><small id="raceGhostDelta" hidden></small></div>
   </div>
   <div class="race-instructions">
    <strong id="raceInstruction">Turn Ball2 to steer</strong><span id="raceHint">Drive through green gates.</span>
    <div id="raceCoach" class="race-coach" hidden><i class="race-bump-symbol" aria-hidden="true"></i><span id="raceCoachDistance">NEXT STAR</span><strong id="raceCoachPrompt">Hold this line</strong><div class="race-lane-guide" aria-hidden="true"><i id="raceGateZone"></i><i id="raceCarMarker"></i></div></div>

   </div>
   <div class="race-hud-actions">
    <div class="race-live-guide race-physical" aria-label="Your live Ball2"><canvas id="raceHudBall" width="100" height="100"></canvas><div class="race-steer-track"><i id="raceSteerIndicator"></i></div><small>YOUR BALL</small></div>
    <button type="button" class="race-quiet race-pause-button" id="racePause"><span>Ⅱ</span> Pause<span class="race-physical" id="racePauseHint"> · Tap blue twice</span><span class="race-demo"> · Esc</span></button>
    <div class="race-minimap" id="raceMap" role="img" aria-label="Track map"><svg viewBox="0 0 120 150" aria-hidden="true"><polyline id="raceMapEdge" fill="none" stroke="#7899ae" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"></polyline><polyline id="raceMapRoad" fill="none" stroke="#24384b" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"></polyline><g id="raceFieldMarkers"><rect id="raceMapFinish" width="12" height="6" rx="2" fill="#fff"></rect><circle id="raceMarker0" r="4" fill="#fa8b51"></circle><circle id="raceMarker1" r="4" fill="#67c9fa"></circle><circle id="raceMarker2" r="4" fill="#b8a1ff"></circle><circle id="raceMarkerYou" r="6" fill="#ccfa53" stroke="#f7ffd9" stroke-width="2"></circle></g></svg></div>
   </div>
  </div>
  <div class="race-hud-bottom">
   <div class="race-speed"><div class="race-speed-dial" aria-hidden="true"><i id="raceSpeedNeedle"></i></div><strong id="raceSpeed">0</strong><span>km/h</span><span id="raceGear" hidden></span><i id="raceBoostTrack"><i id="raceBoost"></i></i><small id="raceBoostLabel">AUTO THROTTLE</small><div id="racePower" class="race-power" hidden><span id="racePowerLabel"></span><i><i id="racePowerFill"></i></i></div></div>
   <div class="race-corner-score" id="raceCornerScore" hidden><span>↪</span><strong id="raceCornerHits">0 / 6</strong></div><div class="race-star-score"><span aria-hidden="true">✦</span><strong id="raceStars">0</strong><small id="raceStarMax">/ 5</small></div>
  </div>
  <div class="race-wheel" id="raceWheelWrap" aria-hidden="true"><svg id="raceWheel" viewBox="-100 -100 200 200"><circle r="84" fill="none" stroke="#141c25" stroke-width="26"></circle><circle r="84" fill="none" stroke="#3d4b5b" stroke-width="12"></circle><circle r="84" fill="none" stroke="#5d6f82" stroke-width="3" stroke-dasharray="6 10"></circle><rect x="-80" y="-10" width="160" height="20" rx="10" fill="#26313d"></rect><rect x="-10" y="0" width="20" height="80" rx="10" fill="#26313d"></rect><circle r="30" fill="#0f171f" stroke="#55677a" stroke-width="5"></circle><path d="M0-17A17 17 0 0 0 0 17Z" fill="#ff5a4f"></path><path d="M0-17A17 17 0 0 1 0 17Z" fill="#4f8dff"></path><circle r="17" fill="none" stroke="#3ddc84" stroke-width="3"></circle><rect x="-8" y="-104" width="16" height="26" rx="4" fill="#ffd650"></rect></svg></div>
  <div class="race-touch race-demo" id="raceTouch"><button aria-label="Steer left" type="button" data-steer="-1">‹</button><button aria-label="Steer right" type="button" data-steer="1">›</button></div>
  <div class="race-toast" role="status" id="raceToast" hidden></div>
 </section>
 <div class="race-motion-hold" id="raceMotionHold" role="status" aria-live="polite" hidden>Waiting for ball…</div>
 <div class="race-overlay" id="raceOverlay" hidden>
  <div class="race-dialog" id="raceDialog" role="dialog" aria-modal="true" aria-labelledby="raceDialogTitle">
   <div class="race-dialog-inner" id="raceDialogInner"></div>
  </div>
 </div>
 <div class="race-countdown" role="status" id="raceCountdown" hidden><div class="race-start-lights" id="raceStartLights" data-count="3" aria-hidden="true" hidden><i></i><i></i><i></i></div><span id="raceCountText">3</span><small id="raceCountHint">Ready?</small><div id="raceIntroRivals" class="race-intro-rivals" hidden><div class="marker-comet"></div><div class="marker-echo"></div><div class="marker-bolt"></div></div></div>
</div>`;
// This bundle loads on demand, after the shared legends were first painted.
window.BallZMenuKey?.decorate($('racingLobby')?.querySelector('.race-lobby-key'));
const stage=$('raceStage'), lobby=$('racingLobby'), hud=$('raceHUD'), overlay=$('raceOverlay'), choices=$('raceChoices'), dialog=$('raceDialogInner'), canvas=$('raceCanvas');
let raceLesson=null;
function raceCard(){if(!raceLesson&&window.BallZMoveCard?.lesson)raceLesson=window.BallZMoveCard.lesson({host:stage,grey:canvas});return raceLesson}
function setText(id,txt){const n=$(id);if(n&&n.textContent!==String(txt))n.textContent=String(txt)}
function menuBall(s=state){return ready&&(s==='practice'?!!practice?.physical:['setup','paused','results'].includes(s)||config.physical)}
function setState(s){
  if(state!==s){lessonSpeech=null;sceneKey='';hudState='';if(s==='setup')previewAt=0;}
  state=s;stage.dataset.state=s;if(s!=='race'){window.BallZLiveCoach?.hide($('raceCoach'));raceLesson?.hide()}
  const driving=config.physical&&['countdown','race'].includes(s);
  controls?.setDriving?.(driving);controls?.setHoldTaps?.(s==='practice'&&!!practice?.physical||s==='align'&&config.physical);
  if(!driving){clearMotionHold();skipRecoveryFrame=false;}
  stage.dataset.ballActive=String(menuBall(s));
  lobby.hidden=s!=='setup';hud.hidden=s==='setup'||s==='practice';$('raceCoach').hidden=s!=='race';
  $('raceCountdown').hidden=s!=='countdown';
  if(s!=='race')$('raceTouch').hidden=true;
  stage.dataset.coastHud=String(!!sim?.flagship);
  updateAudio();
}
function inputBadge(){
  stage.dataset.ready=String(ready);
  $('raceConnect').hidden=ready||!navigator.bluetooth||window.BallZDevDemo===false;$('raceHelp').hidden=!ready&&window.BallZDevDemo===false;
  stage.dataset.ballActive=String(menuBall());
  setText('raceInputLabel',!ready&&window.BallZDevDemo===false?'Connect your ball':ready?'Keep tapping red for Controls ↗':'Keep pressing → for Controls ↗');
}
function navMode(){
  if(controls){controls.setReady(ready);controls.activate(ready?'nav':'off')}
}
function steerMode(){
  if(controls){controls.setReady(ready);controls.activate(config.physical?'steer':'off')}
}
function stopControls(){controls?.activate('off');keyboard.clear();touch=0}
function menuItems(){
  const group=overlay.hidden?lobby:dialog;
  const items=overlay.hidden?[...choices.querySelectorAll('button[data-choice]'),$('raceSpeedChoice'),$('raceCup'),$('raceTour'),$('raceGarage'),$('raceMoreOptions'),$('raceHelp'),$('raceBack'),$('raceConnect')]:[...group.querySelectorAll('button[data-choice]')];
  return items.filter(n=>n&&!n.disabled&&!n.hidden&&!n.closest('[hidden]')&&n.getClientRects().length);
}
function showGaragePaint(p){
 const host=$('raceGarageShowcase');if(!host||host.hidden||!p)return;
 const selected=currentPaint(ready);host.style.setProperty?.('--kart-paint',p.color);
 setText('raceShowcaseName',p.name);setText('raceShowcaseStatus',p.id===selected.id?'Equipped':unlocked(p,ready)?'Ready to equip':p.need);
 const preview=host.querySelector('canvas');if(preview)window.BallZRacingScene?.kartPreview?.(preview,p.color);
}
function sideCue(side){
  const cue=doc.createElement('span');cue.className='race-side-cue';cue.dataset.side=side;cue.setAttribute('aria-hidden','true');
  cue.textContent=ready?(side==='left'?'Tap blue':'Tap red'):(side==='left'?'←':'→');choices.append(cue);
}
// The previewed track is the big one; its neighbours lean in behind it.
function layoutTracks(){
  const cards=[...choices.querySelectorAll('button[data-course]')],big=cards.findIndex(b=>b.dataset.course===previewCourse);
  cards.forEach((b,i)=>{b.dataset.deck=i===big?'big':i<big?'left':'right'});
  const cue=choices.querySelector('.race-side-cue');if(cue)cue.dataset.off=String(choiceIndex===0);
}
function focusChoice(i,{scroll=false,dom=false}={}){
  const buttons=menuItems();choiceIndex=clamp(i|0,0,Math.max(0,buttons.length-1));
  for(let k=0;k<buttons.length;k++){const b=buttons[k];b.classList.toggle('race-focused',k===choiceIndex);b.setAttribute('aria-current',k===choiceIndex?'true':'false')}
  const b=buttons[choiceIndex];if(b){
   if(dom)b.focus({preventScroll:true});if(scroll)b.scrollIntoView({block:'nearest',inline:'nearest'});
   if(state==='setup'&&step==='garage'&&b.dataset.paint)showGaragePaint(PAINTS.find(p=>p.id===b.dataset.paint));
   if(state==='setup'&&step==='track'&&overlay.hidden&&b.dataset.course){if(previewCourse!==b.dataset.course){previewCourse=b.dataset.course;stage.dataset.course=previewCourse;previewAt=0;previewTime=0;}}
  }
  if(state==='setup'&&step==='track')layoutTracks();
}
function attachChoice(button,click){
  button.dataset.choice='';
  button.onclick=()=>{cue('select');click()};
  button.addEventListener('mouseenter',()=>{if(!ready||!config.physical)focusChoice(menuItems().indexOf(button))});
  button.addEventListener('focus',()=>{const i=menuItems().indexOf(button);if(i>=0&&choiceIndex!==i)focusChoice(i)});
  return button;
}
function button(parent,title,sub,click,{primary=false,extra='',course='',graphic=''}={}){
  const b=doc.createElement('button');b.type='button';b.className='race-choice'+(primary?' race-primary':'')+(extra?' '+extra:'');if(course)b.dataset.course=course;
  if(graphic){const pic=doc.createElement('span');pic.className='race-choice-graphic';pic.setAttribute('aria-hidden','true');pic.textContent=graphic;b.append(pic)}
  const label=doc.createElement('strong');label.textContent=title;b.append(label);if(parent.classList.contains('race-dialog-actions'))b.dataset.bzActionIcon=window.BallZDirectMenu?.actionIcon(title)||'';
  if(sub){const desc=doc.createElement('small');desc.textContent=sub;b.append(desc)}
  attachChoice(b,click);parent.append(b);return b;
}
function menuKey(container){
  const key=doc.createElement('div');key.className='race-key race-dialog-key';key.setAttribute('aria-label','Menu controls');
  key.innerHTML='<span class="race-physical"><i class="blue"></i>Blue <b>Left</b></span><span class="race-physical"><i class="red"></i>Red <b>Right</b></span><span class="race-physical"><i class="green"></i>Green <b>Choose</b></span><span class="race-physical"><b>Toss</b> Back</span><span class="race-demo"><b>← →</b> Move</span><span class="race-demo"><b>Enter</b> Choose</span><span class="race-demo"><b>Esc</b> Back</span>';
  window.BallZMenuKey?.decorate(key);container.append(key);
}
function openDialog(title,detail,{kind='menu',menu=true}={}){
  overlay.hidden=false;overlay.dataset.kind=kind;overlay.dataset.flagship='false';dialog.replaceChildren();
  const h=doc.createElement('h2');h.id='raceDialogTitle';h.textContent=title;dialog.append(h);
  if(detail){const p=doc.createElement('p');p.className='race-dialog-detail';p.textContent=detail;dialog.append(p)}
  const buttons=doc.createElement('div');buttons.className='race-dialog-actions';dialog.append(buttons);if(menu)menuKey(dialog);return buttons;
}
function hideDialog(){overlay.hidden=true;overlay.dataset.kind='';dialog.replaceChildren();confirmExit=''}
function discard(){sim=null}
write(STORE,null);
function showSetup(next='track'){
  window.BallZVoice?.stop('racing');
  hideDialog();practice=null;lessonPending=false;sim=null;config.kart=true;steer=0;keyboard.clear();touch=0;setState('setup');step=next;scene?.setPreview?.(true);$('raceOptions').hidden=!['track','options'].includes(next);$('raceOptions').dataset.step=next;const advanced=next==='options';$('raceSpeedChoice').hidden=!advanced;$('raceCup').hidden=!advanced;$('raceTour').hidden=!advanced;setText('raceTour','World Tour · '+cupLevel(ready,true)+'/3');$('raceGarage').hidden=!advanced;$('raceMoreOptions').hidden=next!=='track';setText('raceMoreOptions','Race options');setText('raceCup','Coral Cup · '+cupLevel(ready)+'/3');setText('raceSpeedChoice','Speed: '+Physics.MODES[config.mode].name);setText('raceBack',next==='track'?'Home':'Back');$('raceBack').hidden=false;
  inputBadge();navMode();choices.replaceChildren();choices.dataset.step=step;$('raceGarageShowcase').hidden=step!=='garage'||!ready&&window.BallZDevDemo===false;
  if(!ready&&window.BallZDevDemo===false){$('raceOptions').hidden=true;$('raceMoreOptions').hidden=true;setText('raceQuestion','Connect your ball');setText('raceDescription',navigator.bluetooth?'Connect to start racing.':'Open BallZ in desktop Chrome to connect your ball.');if(navigator.bluetooth)button(choices,'Connect your ball','',()=>$('connect')?.click(),{primary:true});focusChoice(0);return;}
  let preferred=0;const track=Physics.TRACKS[config.course];
  if(next==='track'){
   previewCourse=config.course;$('raceBack').hidden=true;
   setText('raceQuestion','Pick your track');setText('raceDescription','');
   // The last track played opens big in the middle, with one neighbour each side.
   const all=Object.values(Physics.TRACKS),at=all.findIndex(t=>t.id===config.course),mid=Math.floor(all.length/2);
   sideCue('left');
   all.map((_,i)=>all[(at-mid+i+all.length)%all.length]).forEach((t,i)=>{
    if(t.id===config.course)preferred=i;
    const b=button(choices,t.name,'',()=>{config.course=t.id;config.cup=null;previewCourse=t.id;config.players=1;newSeries(ready)},{course:t.id,extra:'race-course'});b.dataset.bzConfirm='twice';
    const art=doc.createElement('span');art.className='race-card-art';art.setAttribute('aria-hidden','true');
    const thumbnail=doc.createElement('canvas');thumbnail.width=410;thumbnail.height=210;thumbnail.dataset.previewCourse=t.id;
    art.append(thumbnail);b.prepend(art);
    const current=recordFor({...config,course:t.id},ready),rec=current||(config.kart?recordFor({...config,course:t.id,kart:false},ready):null);
    if(rec){
      const badge=doc.createElement('span');badge.className='race-card-best';badge.dataset.medal=rec.medal;badge.textContent=rec.medal.toUpperCase()+' · '+rec.stars+'/'+t.gates.length+' ★';b.append(badge);
      const best=doc.createElement('span');best.className='race-card-time-best';best.textContent=(current?'PB ':'Previous PB ')+Physics.formatTime(rec.time);b.append(best);
    }
    const go=doc.createElement('span');go.className='race-card-go';go.textContent=ready?'Tap green to race':'Press Enter to race';b.append(go);
    thumbnail.hidden=true;
    if(typeof Image==='function'){const img=new Image();img.onerror=()=>{if(thumbnail.isConnected){thumbnail.hidden=false;thumbnail.classList.add('race-fallback-preview');drawThumbnail(thumbnail,t.id)}};img.src='racing/assets/course-'+t.id+'.webp'}
   });
   sideCue('right');
  } else if(next==='options'){
   previewCourse=config.course;setText('raceQuestion','Race options');setText('raceDescription','');
  } else if(next==='mode'){
   setText('raceQuestion','Choose your speed');setText('raceDescription',track.name);
   Object.values(Physics.MODES).forEach((m,i)=>{
    if(config.mode===m.id)preferred=i;
    const time=recordFor({...config,mode:m.id},ready)?.time;button(choices,m.name,m.desc+(Number.isFinite(time)?' · Best '+Physics.formatTime(time):''),()=>{config.mode=m.id;write(PREF,{...config,players:1});showSetup('track')},{extra:'race-mode-'+m.id,graphic:m.id==='easy'?'✦':'⚡'});
   });
  }else if(next==='cup'||next==='tour'){
   const tour=next==='tour',offset=tour?3:0,level=cupLevel(ready,tour);
   previewCourse='coast';
   setText('raceQuestion',tour?'World Tour':'Coral Cup');setText('raceDescription',level===3?'Champion! Replay any heat.':tour?'Three tracks. Clear each goal to unlock the next race.':'Three solo heats. Clear each goal to advance.');
   for(const [i,heat] of CUP_HEATS.slice(offset,offset+3).entries()){
    const isNext=i===level||level===3&&i===0;
    const b=button(choices,(i<level?'✓ ': '')+'Heat '+(i+1)+' · '+heat.name,heat.goal,()=>startCup(i+offset,ready),{primary:isNext,extra:'race-cup-card',graphic:String(i+1)});
    // Completed heats can be replayed; future heats are not playable yet.
    b.disabled=i>level&&level!==3;b.dataset.destination=heat.course||'coast';b.dataset.completed=String(i<level);
    if(isNext)preferred=i;
   }
  }else if(next==='garage'){
   previewCourse='coast';const chosen=currentPaint(ready);
   setText('raceQuestion','Your garage');setText('raceDescription','Earn medals and win cups to unlock liveries.');showGaragePaint(chosen);
   for(const [i,p] of PAINTS.entries()){
    const open=unlocked(p,ready);
    const b=button(choices,p.name,open?(p.id===chosen.id?'Equipped':'Equip livery'):p.need,()=>{const g=objectStore(GARAGE);g[inputKey(ready)]=p.id;write(GARAGE,g);showSetup('garage')},{extra:'race-paint-card'});b.dataset.paint=p.id;
    const swatch=doc.createElement('span');swatch.className='race-paint-swatch';swatch.style.background=p.color;swatch.setAttribute('aria-hidden','true');
    if(window.BallZRacingScene?.kartPreview){const preview=doc.createElement('canvas');preview.width=260;preview.height=132;preview.className='race-kart-preview';preview.setAttribute('aria-hidden','true');if(window.BallZRacingScene.kartPreview(preview,p.color))b.prepend(preview);else b.prepend(swatch)}else b.prepend(swatch);b.disabled=!open;b.dataset.equipped=String(p.id===chosen.id);if(p.id===chosen.id)preferred=menuItems().indexOf(b);
   }

  }
  stage.dataset.course=previewCourse=(next==='cup'||next==='tour'||next==='garage')?'coast':config.course;racePaint=currentPaint(ready).color;focusChoice(preferred);previewAt=0;sceneKey='';
}
function backSetup(){
 if(!overlay.hidden){hideDialog();focusChoice(choiceIndex);return}
 if(step==='options')showSetup('track');else if(step==='cup'||step==='tour'||step==='garage')showSetup('options');else if(step==='mode')showSetup('options');else goHome();
}
const thumbCache=new Map();
function drawThumbnail(target,id){
 if(thumbCache.has(id)){try{target.getContext('2d').drawImage(thumbCache.get(id),0,0,target.width,target.height)}catch{}return}
 try{
  const make=window.BallZRacingScene?.preview;
  if(typeof make==='function'){
   make(target,{course:id,track:Physics.TRACKS[id]});thumbCache.set(id,target);return;
  }
  // No extra WebGL context: only use renderer-provided preview helpers.
  target.hidden=true;
 }catch{target.hidden=true}
}
function sceneInit(){
 if(scene)return true;
 try{
  if(!Physics||!window.BallZRacingScene?.create)throw Error('Racing renderer is not available');
  scene=window.BallZRacingScene.create(canvas);scene?.preload?.();
  scene?.preload?.();
  if(!scene||typeof scene.render!=='function')throw Error('Racing renderer did not initialize');
  return true;
 }catch(e){
  stage.dataset.error='true';openDialog('Couldn’t open Racing','Return home and try again.',{menu:false});
  button(dialog.querySelector('.race-dialog-actions'),'Home','',goHome,{primary:true});console.error('Racing scene',e);return false;
 }
}
function raceEvent(event,details={}){
 const saved=read(PAUSE_LOG,[]),log=Array.isArray(saved)?saved.slice(-39):[];
 log.push({event,at:new Date().toISOString(),course:config.course,state,
  raceSeconds:sim?Number(sim.time.toFixed(2)):null,progress:sim?Math.round(sim.progress):null,...details});
 write(PAUSE_LOG,log);
}
function raceDiagnostics(){
 const entries=read(PAUSE_LOG,[]);
 return {version:'racing-motion-v1',course:config.course,controllerReady:ready,
  motion:controls?.snapshot?.()||null,events:Array.isArray(entries)?entries:[]};
}
function clearMotionHold(){
 motionHold=null;delete stage.dataset.motionHold;
 const badge=$('raceMotionHold');if(badge)badge.hidden=true;
}
function motionRecovery(info){
 if(!active||!config.physical||!['race','countdown'].includes(state))return;
 if(info.active){
  motionHold={at:performance.now(),cause:info.cause};stage.dataset.motionHold='true';
  raceEvent('brief-hold',{cause:info.cause,gapMs:info.gapMs,rejectedSamples:info.rejectedSamples});
  updateAudio();
 }else if(motionHold){
  raceEvent('auto-recovered',{cause:info.cause,gapMs:info.gapMs,heldMs:info.heldMs,rejectedSamples:info.rejectedSamples});
  clearMotionHold();skipRecoveryFrame=true;last=performance.now();updateAudio();
 }
}
function buildControls(){
 if(controls||!window.BallZRacingControls?.create)return;
 controls=window.BallZRacingControls.create({
   onAction:a=>action(a,'ball'),
   onSteer:value=>{steer=clamp(value||0,-1,1)},
   onThrottle:value=>{throttle=config.steerOnly?0:clamp(value||0,-1,1)},
   onPauseHint:waiting=>{setText('racePauseHint',waiting?' · Tap blue again':' · Tap blue twice');stage.dataset.pausePending=String(waiting)},
   onStatus:s=>controlStatus(s),
   onReady:()=>controlReady(),
   onFault:reason=>controlFault(reason),
   onRecovery:motionRecovery,
   onDiagnostic:({event,...entry})=>raceEvent(event,entry)
 });
 controls.setReady(ready);
}
const faultText={connection:'Ball2 disconnected.',stale:'Ball2 signal paused.',invalid:'Your ball is settling.',flight:'Hold your ball in both hands.', 'unsafe-motion':'Keep Ball2 steady in your hands.'};
function controlFault(reason){
 if(!active)return;
 if(state==='practice'){if(practice){practice.held=0;practice.settled=false;practice.centerAcquiring=false;practice.centerReady=false;practicePrompt()}return}
 if(!config.physical)return;
 if(state==='align'){alignReadyAt=0;alignStart=false;alignGo(false);setText('raceDialogTitle',HOLD_TITLE);holdProgress('raceAlignRing',0);return}
 if(state==='race'||state==='countdown'){pause(faultText[reason]||'Keep your ball steady.',true,reason)}
}
function alignGo(on){const go=$('raceAlignGo');if(go)dataValue(go,'ready',!!on);}
function controlReady(){
 if(active&&state==='align'&&config.physical&&!gripReading){
  // Ryan never names a colour in Racing: the glowing green Start shows it.
  alignReadyAt=performance.now();setText('raceDialogTitle',HOLD_READY);holdProgress('raceAlignRing',1,true);alignGo(true);
 }
 if(active&&state==='practice'&&practice){practice.settled=true;if(practice.centerAcquiring&&practiceMove(practice)==='center'){practice.centerReady=true;setText('racePracticePrompt','Hold still');return}practicePrompt()}
}
function controlStatus(s){
 if(!active||!s)return;
 if(state==='practice'&&practice?.physical){
  if(practice.centerAcquiring||!practice.settled){
   const progress=clamp(Number(s.progress)||0,0,1),meter=$('racePracticeProgress');
   if(meter)meter.style.width=(progress*(practice.centerAcquiring?70:100))+'%';
   if(!$('racePracticeMatch')?.hidden){setText('racePracticePrompt',progress>0||s.state==='ready'?'Hold still':HOLD_TITLE);holdProgress('racePracticeRing',progress)}
   if(s.state!=='ready'&&practice.centerAcquiring){practice.centerReady=false;practice.settled=false;practice.held=0;}
   return;
  }
  if(s.state!=='ready'&&practice.settled){practice.settled=false;practice.held=0;practicePrompt()}return
 }
 if(state!=='align'||!config.physical||gripReading)return;
 const progress=clamp(Number(s.progress)||0,0,1);
 setText('raceDialogTitle',s.state==='ready'?HOLD_READY:progress>0?'Hold still':HOLD_TITLE);
 holdProgress('raceAlignRing',s.state==='ready'?1:progress,s.state==='ready');alignGo(s.state==='ready');

}
// Racing's moves use the same hands-free move art as every other game.
const helpGestures={grip:'drive-hold',steer:'drive-left',pause:'tap-blue'};
// The hold screen: a drawn driver's-seat view of two hands on Ball2 like a
// steering wheel, blue in the left hand, red in the right, green seam up the
// middle. Blue and red arrows show the turn. A ring round the ball fills green
// as the grip settles, then the drawn wheel turns with the real ball. The
// picture is the instruction: no steps or labels to read.
const HOLD_TITLE='Hold it like a wheel',HOLD_READY='Tap green to go';
function holdFigure(ringId){
 return `<div class="race-hold-ring" id="${ringId}" data-matched="false" data-live="false"><svg class="race-hold-art" viewBox="0 0 400 300" role="img" aria-label="Hands on both sides of the ball like a steering wheel: blue on the left, red on the right, green stripe up the middle"><defs><radialGradient id="${ringId}Shade" cx="38%" cy="30%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity=".42"></stop><stop offset=".55" stop-color="#fff" stop-opacity="0"></stop><stop offset="1" stop-color="#020616" stop-opacity=".55"></stop></radialGradient><linearGradient id="${ringId}Sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16354f"></stop><stop offset=".42" stop-color="#0d2236"></stop><stop offset="1" stop-color="#08131d"></stop></linearGradient><clipPath id="${ringId}Clip"><circle cx="200" cy="150" r="78"></circle></clipPath></defs><rect class="race-hold-sky" width="400" height="300" rx="26" fill="url(#${ringId}Sky)"></rect><ellipse class="race-hold-glow" cx="200" cy="114" rx="120" ry="12"></ellipse><path class="race-hold-road" d="M182 112H218L400 300H0Z"></path><path class="race-hold-curb" d="M182 112L0 300M218 112L400 300"></path><path class="race-hold-lane" d="M198 118H202L206 150H194ZM193 176H207L212 232H188Z"></path><path class="race-hold-kart race-hold-kart-blue" d="M0 300V256C34 240 70 240 92 250L104 300Z"></path><path class="race-hold-kart race-hold-kart-red" d="M400 300V256C366 240 330 240 308 250L296 300Z"></path><g class="race-hold-arc race-hold-arc-blue"><path class="race-hold-arc-line" d="M70.1 225.0A150 150 0 0 1 72.8 70.5"></path><path d="M81.8 56.1L83.0 76.9L62.6 64.2ZM78.6 239.7L59.7 231.0L80.5 219.0Z"></path></g><g class="race-hold-arc race-hold-arc-red" transform="matrix(-1 0 0 1 400 0)"><path class="race-hold-arc-line" d="M70.1 225.0A150 150 0 0 1 72.8 70.5"></path><path d="M81.8 56.1L83.0 76.9L62.6 64.2ZM78.6 239.7L59.7 231.0L80.5 219.0Z"></path></g><circle class="race-hold-track" cx="200" cy="150" r="98"></circle><circle class="race-hold-fill" cx="200" cy="150" r="98" pathLength="100" transform="rotate(-90 200 150)"></circle><g class="race-hold-wheel"><g clip-path="url(#${ringId}Clip)"><rect class="race-hold-blue-half" x="120" y="70" width="80" height="160"></rect><rect class="race-hold-red-half" x="200" y="70" width="80" height="160"></rect><rect class="race-hold-seam" x="193" y="70" width="14" height="160"></rect><rect x="120" y="70" width="160" height="160" fill="url(#${ringId}Shade)"></rect></g><circle class="race-hold-edge" cx="200" cy="150" r="78"></circle><g class="race-hold-hand"><path class="race-hold-sleeve" d="M58 300C68 270 82 250 100 244L152 252C152 270 148 288 142 300Z"></path><path class="race-hold-skin" d="M104 252C88 228 90 180 106 150C114 134 128 123 141 125C152 127 155 139 149 150C139 166 137 194 143 216C147 234 137 251 121 255C113 257 107 256 104 252Z"></path><path class="race-hold-crease" d="M111 166C116 154 125 144 136 139M108 196C110 186 113 178 118 171"></path><path class="race-hold-skin race-hold-thumb" d="M137 198C134 177 140 152 152 138C158 131 168 132 169 141C170 151 163 161 159 175C155 189 149 199 141 202Z"></path><ellipse class="race-hold-nail" cx="161" cy="142" rx="5" ry="7.5" transform="rotate(28 161 142)"></ellipse></g><g class="race-hold-hand" transform="matrix(-1 0 0 1 400 0)"><path class="race-hold-sleeve" d="M58 300C68 270 82 250 100 244L152 252C152 270 148 288 142 300Z"></path><path class="race-hold-skin" d="M104 252C88 228 90 180 106 150C114 134 128 123 141 125C152 127 155 139 149 150C139 166 137 194 143 216C147 234 137 251 121 255C113 257 107 256 104 252Z"></path><path class="race-hold-crease" d="M111 166C116 154 125 144 136 139M108 196C110 186 113 178 118 171"></path><path class="race-hold-skin race-hold-thumb" d="M137 198C134 177 140 152 152 138C158 131 168 132 169 141C170 151 163 161 159 175C155 189 149 199 141 202Z"></path><ellipse class="race-hold-nail" cx="161" cy="142" rx="5" ry="7.5" transform="rotate(28 161 142)"></ellipse></g></g></svg><b class="race-hold-check" aria-hidden="true">✓</b></div>`;
}
// The drawn wheel follows the real wheel angle once the grip has settled;
// before that it rocks gently to show the move.
function paintHold(){
 const s=controls?.snapshot?.(),physical=state==='practice'?!!practice?.physical:config.physical;
 for(const id of ['raceAlignRing','racePracticeRing']){
  const ring=$(id);if(!ring)continue;
  const live=!!(ready&&physical&&s&&s.state==='ready'&&Number.isFinite(s.roll));
  dataValue(ring,'live',live);
  const wheel=ring.querySelector('.race-hold-wheel');if(!wheel)continue;
  styleValue(wheel,'transform',live?'rotate('+clamp(s.roll*180/Math.PI,-80,80).toFixed(1)+'deg)':'');
 }
}
function holdProgress(id,progress,matched=false){
 const ring=$(id);if(!ring)return;
 const p=clamp(Number(progress)||0,0,1);ring.style?.setProperty?.('--hold',String(p));dataValue(ring,'matched',String(!!matched||p>=1));
}
function help(){
 const panel=openDialog('How to drive',null,{kind:'help'});
 const info=doc.createElement('div');info.className='race-help-steps'+(ready?' race-move-help':'');const demos=[];
 const copy=ready?[
  ['grip','Both hands','Like a wheel'],
  ['steer','Turn','Left or right'],
  ['pause','Pause','Tap blue twice']
 ]:[
  ['steer','Steer','Left or right','<b class="race-keycap">←</b><b class="race-keycap">→</b>'],
  ['speed','Speed','Auto throttle','<b class="race-keycap">AUTO</b>'],
  ['pause','Pause','Escape','<b class="race-keycap">Esc</b>']
 ];
 for(const [kind,title,detail,art] of copy){
  const cell=doc.createElement('div');cell.dataset.guide=kind;
  const visual=doc.createElement('div');visual.className=ready?'race-move-demo':'race-help-icon';visual.setAttribute('aria-hidden','true');
  if(!ready)visual.innerHTML=art;else demos.push([visual,kind]);
  const a=doc.createElement('strong'),b=doc.createElement('span');a.textContent=title;b.textContent=detail;cell.append(visual,a,b);info.append(cell);
 }
 panel.before(info);
 // Paint each move once the cards are on screen.
 for(const [visual,kind] of demos)window.BallZLiveCoach?.show(visual,helpGestures[kind],{session:info,valid:()=>visual.isConnected!==false});button(panel,'Practice driving','',startPractice,{primary:true});button(panel,'Back to setup','',()=>{hideDialog();focusChoice(choiceIndex)});focusChoice(0);
}
// Use the recorded Ryan host, and keep the matching visual on screen until
// its spoken instruction finishes. Muted/unavailable audio must never trap play.
function lessonVoice(words,valid){
 const voice=window.BallZVoice;
 if(!voice||window.BallZMasterSound?.muted||doc.hidden)return;
 voice.discard?.('racing');
 lessonSpeech={words,valid,until:performance.now()+12000,accepted:false};
 lessonVoiceReady();
}
function lessonVoiceReady(){
 const cue=lessonSpeech,voice=window.BallZVoice;
 if(!cue)return true;
 if(!voice||window.BallZMasterSound?.muted||doc.hidden||!cue.valid()||performance.now()>=cue.until){voice?.discard?.('racing');lessonSpeech=null;return true;}
 if(!cue.accepted){
  // Do not let the previous line be interrupted or replace it with another voice.
  if(voice.speaking)return false;
  cue.accepted=!!voice.speak(cue.words,{channel:'racing',priority:3,replace:true,volume:.66,maxAge:5000,valid:cue.valid});
  if(!cue.accepted){lessonSpeech=null;return true;}
 }
 if(voice.speaking)return false;
 lessonSpeech=null;return true;
}
function stopLessonVoice(){lessonSpeech=null;window.BallZVoice?.stop('racing');}
const practiceMoves={
 left:['Turn left','drive-left','Turn left.'],right:['Turn right','drive-right','Turn right.'],
 faster:['Lean forward','drive-forward',"Lean forward to go faster."],brake:['Lean backward','drive-back',"Lean backward to slow down."],center:['Hold still','drive-hold',"Hold your ball level."]
};
function practiceMove(p){return ['left','right','center'][p.step]}
function practicePrompt(){
 if(!practice)return;
 const shown=practice,move=practiceMove(shown),step=shown.step,physical=shown.physical;
 if(physical)practiceRead?.reset();
 const meter=$('racePracticeProgress');if(meter)meter.style.width='0%';
 const matching=physical&&(!shown.settled||move==='center');
 const [title,gesture,words]=practiceMoves[matching?'center':move];
 setText('racePracticePrompt',!physical&&move==='center'?'Center the ball':matching?(shown.centerReady?'Hold still':HOLD_TITLE):title);
 setText('racePracticeDetail',physical?(matching?'':move==='left'?'Turn the ball left':move==='right'?'Turn the ball right':'Keep it level'):step===0?'Hold the left arrow.':step===1?'Hold the right arrow.':'Release the arrows.');
 const art=$('racePracticeArt'),match=$('racePracticeMatch'),grip=$('racePracticeGrip');
 if(art){art.hidden=matching;art.dataset.motion=move;}if(match)match.hidden=!matching;if(grip)grip.hidden=!physical||matching;if(matching)holdProgress('racePracticeRing',0);
 if(matching){window.BallZLiveCoach?.hide(art);}
 else window.BallZLiveCoach?.show(art,gesture,{session:shown,valid:()=>active&&state==='practice'&&practice===shown&&!art.hidden});
 const dots=$('racePracticeSteps');if(dots){for(const [i,dot] of [...dots.children].entries())dot.dataset.status=i<step?'done':i===step?'now':'next'}
 if(physical&&(shown.settled||move==='center')){
  if(words&&!shown.spoken.has(step)){shown.spoken.add(step);lessonVoice(words,()=>active&&state==='practice'&&practice===shown&&shown.step===step);}
 }
}
function skipPractice(){
 if(!practice)return;
 stopLessonVoice();
 if(!practice.race){showSetup('track');return;}
 lessonPending=false;practice=null;align(false);
}
function previousPractice(){
 if(!practice||practice.step===0){if(practice?.race){practice=null;setState('align');pause('Ready when you are.',false,'alignment-cancel')}else showSetup('track');return;}
 stopLessonVoice();practice.step--;practice.spoken.delete(practice.step);practice.held=0;practice.centerAcquiring=false;practice.centerReady=false;practicePrompt();
}
function startPractice({race=false}={}){
 if(!sceneInit())return;
 hideDialog();keyboard.clear();touch=0;steer=0;throttle=0;if(!race)sim=null;
 practice={race,physical:ready,settled:race||!ready,step:0,held:0,lane:0,spoken:new Set(),centerAcquiring:false,centerReady:false};
 setState('practice');scene?.setPreview?.(false);
 const panel=openDialog('Learn to drive',null,{kind:'practice',menu:false});
 const guide=doc.createElement('div');guide.className='race-practice-guide';
 guide.innerHTML='<div id="racePracticeSteps" class="race-practice-steps" aria-hidden="true">'+ '<span></span>'.repeat(3)+'</div><strong id="racePracticePrompt" aria-live="polite">Hold still</strong><p id="racePracticeDetail"></p><div id="racePracticeArt" class="race-practice-art"></div><div id="racePracticeMatch" class="race-practice-match race-hold" hidden>'+holdFigure('racePracticeRing')+'</div><small id="racePracticeGrip">Hold it like a wheel</small><div class="race-align-progress"><i id="racePracticeProgress"></i></div>';
 panel.before(guide);
 if(!practice.physical){
  for(const [title,direction] of [['Hold left',-1],['Hold right',1]]){
   const b=doc.createElement('button');b.type='button';b.className='race-quiet';b.textContent=title;
   b.addEventListener('pointerdown',e=>{e.preventDefault();touch=direction;b.setPointerCapture?.(e.pointerId)});
   for(const type of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(type,()=>{touch=0});
   panel.append(b);
  }
 }
 const back=doc.createElement('button');back.type='button';back.className='race-quiet';back.textContent=practice.physical?'Back · Tap blue twice':'Back · Esc';back.onclick=previousPractice;panel.append(back);
 {const skip=doc.createElement('button');skip.id='racePracticeSkip';skip.type='button';skip.className='race-quiet';if(practice.physical){skip.innerHTML='<i class="race-hold-icon race-hold-red" aria-hidden="true"></i>Skip';skip.setAttribute('aria-label','Skip, tap red')}else skip.textContent='Skip · Enter';skip.onclick=skipPractice;panel.append(skip)}
 practicePrompt();
 if(practice.physical&&!race){controls?.setReady(ready);controls?.activate('steer');controls?.recenter?.();lessonVoice(gripWords,()=>active&&state==='practice'&&!!practice&&!practice.settled)}
 else if(!practice.physical)stopControls();
}
function practiceFrame(dt){
 const p=practice;if(!p)return;
 if(!p.physical)steer=keyboardSteer();
 p.lane=clamp(p.lane+(steer*1.5-p.lane*.9)*dt,-.88,.88);
 const move=practiceMove(p),read=(!p.physical||!practiceRead||practiceRead.ready()),voiceReady=lessonVoiceReady();
 let match=false;
 if(p.physical&&move==='center'){
  // Acquire a fresh quiet horizontal grip using the existing controller;
  // never trap someone in a narrow window around their first grip.
  if(!p.centerAcquiring&&read){p.centerAcquiring=true;setText('racePracticePrompt',HOLD_TITLE);p.centerReady=false;p.settled=false;p.held=0;controls?.recenter?.();}
  if(!p.centerReady||controls?.snapshot?.().state!=='ready')return;
  match=true;
 }else{
  const readyNow=p.settled&&(!p.physical||controls?.snapshot?.().state==='ready');
  match=readyNow&&read&&(move==='left'?steer<-.25:move==='right'?steer>.25:move==='faster'?throttle>.30:move==='brake'?throttle<-.15:Math.abs(steer)<.10);
 }
 // A successful motion can finish before the sentence; retain credit so
 // a child need not hold a turn or tilt for the whole spoken explanation.
 p.held=p.physical&&move!=='center'&&p.held>=.45?.45:match?p.held+dt:0;
 $('racePracticeProgress').style.width=Math.min(100,p.physical&&move==='center'?70+p.held/.45*30:p.held/.45*100)+'%';
 if(p.held>=.45&&voiceReady){
  cue('star');p.held=0;p.step++;p.centerAcquiring=false;p.centerReady=false;
  if(p.step>=3){
   if(p.race){lessonPending=false;practice=null;beginCountdown(3);return}
   showSetup('track');const panel=openDialog('You’re ready to race!',null,{kind:'help'});
   button(panel,'Pick a track','',()=>{hideDialog();focusChoice(0)},{primary:true});focusChoice(0);return;
  }
  practicePrompt();
 }
}
function newSeries(physical){
 if(!sceneInit())return;
 discard();driver=0;results=[];config.legacyCoast=false;config.players=1;config.kart=true;config.physical=!!physical;write(PREF,config);startDriver();
}
function startDriver(){
 window.BallZVoice?.stop('racing');hideDialog();coachGate='';coachNear=false;config.steerOnly=!!config.physical;sim=new Physics.Race(config);recordEligible=!config.legacyCoast;racePaint=currentPaint(config.physical).color;finalCue=false;boostStyle='';lastGear=sim.gear;loadGhost();resumeRace=false;steer=0;touch=0;keyboard.clear();freshRecord=false;renderError=false;stage.dataset.course=config.course;
 setText('raceTrackName',Physics.TRACKS[config.course].name);setText('raceDriver',Number.isInteger(config.cup)?(config.cup>=3?'TOUR HEAT ':'CUP HEAT ')+(config.cup%3+1):config.players>1?`DRIVER ${driver+1} OF ${config.players}`:Physics.MODES[config.mode].name.toUpperCase());setText('raceStarMax','/ '+sim.track.gates.length);
 lessonPending=config.physical;warmTrack();
 if(config.physical)align(false);else beginCountdown(3);
}
const gripRead=window.BallZInstructionGate?.create({readMs:2500}),practiceRead=window.BallZInstructionGate?.create();
let gripReading=false;
function skipAlignmentLesson(){
 if(state!=='align'||!lessonPending)return;
 stopLessonVoice();lessonPending=false;
 const skip=$('raceAlignSkip');if(skip)skip.hidden=true;
 if(gripReading)stopControls();
}
// Green (tap, click or Enter) starts once the wheel grip has settled. An
// early tap is remembered, so the race starts as soon as the grip is ready.
function requestStart(){
 if(state!=='align')return;
 alignStart=true;const go=$('raceAlignGo');if(go)dataValue(go,'pressed','true');
}
function align(resume){
 hideDialog();setState('align');resumeRace=!!resume;screenStatus='';alignReadyAt=0;alignStart=false;
 openDialog(HOLD_TITLE,null,{kind:'align',menu:false});
 const figure=doc.createElement('div');figure.className='race-hold';figure.innerHTML=holdFigure('raceAlignRing');
 const status=doc.createElement('p');status.id='raceAlignStatus';status.className='race-sr';status.setAttribute('role','status');status.textContent='Hold your ball like a steering wheel: blue in your left hand, red in your right, green stripe up.';
 const panel=dialog.querySelector('.race-dialog-actions');panel.before(figure,status);
 // Same order as the ball in your hands: blue left, green middle, red right.
 const back=doc.createElement('button');back.type='button';back.className='race-quiet';back.innerHTML='<i class="race-hold-icon race-hold-blue" aria-hidden="true"></i>Back';back.setAttribute('aria-label','Back, tap blue twice');back.onclick=()=>pause('Ready when you are.',false,'alignment-cancel');panel.append(back);
 const go=doc.createElement('button');go.id='raceAlignGo';go.type='button';go.className='race-quiet race-hold-go';go.dataset.ready='false';go.innerHTML='<i class="race-hold-icon race-hold-green" aria-hidden="true"></i>Start';go.setAttribute('aria-label','Start, tap green');go.onclick=requestStart;panel.append(go);
 if(lessonPending){const skip=doc.createElement('button');skip.id='raceAlignSkip';skip.type='button';skip.className='race-quiet';skip.innerHTML='<i class="race-hold-icon race-hold-red" aria-hidden="true"></i>Skip';skip.setAttribute('aria-label','Skip the lesson, tap red');skip.onclick=()=>skipAlignmentLesson();panel.append(skip);}

 setText('raceInstruction','Turn to steer');setText('raceHint','Turn to steer');
 if(lessonPending&&ready)lessonVoice(gripWords,()=>active&&state==='align'&&lessonPending);
 if(!ready){pause('Ball2 disconnected.',true,'connection');return}
 // An explicit Continue is a new grip, not a test of the exact pose
 // from before the pause. Keep the saved race, but acquire a fresh wheel
 // neutral with the same quiet/horizontal guards as the first start.
 gripReading=!!gripRead;gripRead?.reset();
 if(gripReading){if(lessonPending)navMode();else stopControls();}
 else{steerMode();controls?.recenter?.();}
}
// Load the whole track before the lights: images, textures, the city
// skyline and the race music, plus a few drawn frames along the course, so
// the first seconds of the race don't stutter while things load.
let warmKey='',warmPromise=null,warmDone=false,loadToken=0;
function warmFrames(){
 const frames=[];
 try{
  const r=new Physics.Race({...config}),len=r.track.length||1000;
  for(const at of [.14,.3,.46,.62,.78,.92,0]){
   r.progress=at*len;r.rivals?.forEach((o,i)=>{o.progress=r.progress+10+i*8;o.lane=[-.45,.45,0][i%3]});
   const f=r.frame('countdown');f.paint=racePaint;f.renderTime=at*60;frames.push(f);
  }
  if(sim&&sim.progress>0){const f=renderFrame('countdown');frames.push(f)}
 }catch(e){console.warn('Racing warm frames',e)}
 return frames;
}
function prepareRaceAudio(){
 try{
  if(sim?.flagship&&!raceMusic&&typeof window.Audio==='function'&&!window.BallZArcadeMusic?.ownsGameMusic){raceMusic=new window.Audio('console-shell/music/turbo-tags.mp3?v=lobby-ten');raceMusic.loop=true;raceMusic.preload='auto';raceMusic.volume=.065;raceMusic.load?.();}
  const a=audio();
  if(a&&sim?.flagship&&!tireBuffer){tireBuffer=a.createBuffer(1,Math.floor(a.sampleRate*.8),a.sampleRate);const samples=tireBuffer.getChannelData(0);let seed=6173;for(let i=0;i<samples.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;samples[i]=(seed/4294967296*2-1)*.6}}
 }catch{}
}
function warmTrack(){
 const key=config.course+':'+(sim?.flagship?'f':'')+(sim?.kart?'k':'');
 if(!scene||typeof scene.warm!=='function'){warmKey=key;warmDone=true;return Promise.resolve(true)}
 if(warmKey===key&&warmPromise)return warmPromise;
 warmKey=key;warmDone=false;prepareRaceAudio();
 const frames=warmFrames(),limit=new Promise(done=>setTimeout(()=>done(false),5000));
 const job=Promise.race([Promise.resolve().then(()=>scene.warm(config.course,frames)),limit]).catch(()=>false).then(ok=>{if(warmKey===key)warmDone=true;sceneKey='';return ok});
 warmPromise=job;return job;
}
function trackReady(){return warmDone&&warmKey===config.course+':'+(sim?.flagship?'f':'')+(sim?.kart?'k':'')}
function beginCountdown(n=3){
 if(!trackReady()){
  const token=++loadToken;
  hideDialog();setState('loading');
  // Most loads finish in a blink; only say so when it takes a moment.
  const slow=setTimeout(()=>{if(token===loadToken&&active&&state==='loading'){openDialog('Loading track',Physics.TRACKS[config.course].name,{kind:'loading',menu:false});dialog.querySelector('.race-dialog-actions')?.remove()}},180);
  warmTrack().then(()=>{clearTimeout(slow);if(token===loadToken&&active&&state==='loading')beginCountdown(n)});
  return;
 }
 hideDialog();setState('countdown');countdown=n;displayCount=0;last=0;introActive=!!sim?.flagship&&n===3&&sim.time===0&&!resumeRace;introDrawAt=0;
 const showRivals=introActive&&!read('ballz-coast-rivals-seen-v1',false);if(showRivals)write('ballz-coast-rivals-seen-v1',true);
 $('raceStartLights').hidden=!sim?.flagship;$('raceIntroRivals').hidden=!showRivals;stage.dataset.coralStart=String(!!sim?.flagship);
 if(config.physical){steerMode()}else stopControls();
 setText('raceInstruction',config.physical?'Turn to steer':'Steer with arrows');
 setText('raceHint',config.physical?'Turn to steer':'Drive through green gates.');$('raceCountdown').hidden=false;
 setText('raceCountHint',Physics.TRACKS[config.course].name);
 countBeep(n);
}
function countBeep(n){
 displayCount=Math.ceil(n);setText('raceCountText',displayCount);$('raceStartLights').dataset.count=String(displayCount);cue('count');if(introActive)startRev(displayCount);
}
function raceStart(){
 hideDialog();setState('race');last=0;countdown=0;steer=config.physical?steer:0;
 if(!config.physical){$('raceTouch').hidden=false;stopControls()}
 setText('raceInstruction',config.physical?'Turn to steer':'Use arrows to steer');
 setText('raceHint',config.physical?'Turn to steer · Grab stars and pads':'Collect stars and drive over pads for automatic boosts.');cue('go');startEngine();
 toast('GO!','go',850);if(sim?.flagship&&!resumeRace&&sim.progress===0)speak('Game on');
}
function pause(reason='',auto=false,cause='manual'){
 if(!active||state==='setup'||state==='results'||state==='handoff'||state==='practice')return;
 if(state==='paused'&&overlay.dataset.kind==='pause')return;
 if(cause!=='menu-refresh')raceEvent('pause',{cause,automatic:auto,detail:reason||null,rejectedSamples:controls?.snapshot?.()?.health?.rejectedSamples??null});
 window.BallZVoice?.stop('racing');pauseReason=reason;confirmExit='';keyboard.clear();touch=0;stopEngine();setState('paused');navMode();
 const message=reason||'Continue whenever you’re ready.';
 const pauseCopy=reason==='Ball2 signal paused.'?'Motion paused · hold still':reason==='Ball2 disconnected.'?'Ball disconnected':reason;
 const panel=openDialog('Paused',pauseCopy,{kind:'pause'});
 if(config.physical&&!ready){
  if(navigator.bluetooth){const b=button(panel,'Connect Ball2','',connect,{primary:true});window.BallZPlatform?.bindRecovery(b);}
  button(panel,'Switch to keyboard','Keep race',()=>{config.physical=false;config.cup=null;recordEligible=false;ghost=null;resume()},{primary:!navigator.bluetooth});
 }else button(panel,'Resume','',resume,{primary:true});
 button(panel,'Restart race','',()=>askExit('restart'));
 button(panel,'Home','',goHome);
 if(config.physical){
  const details=doc.createElement('button');details.type='button';details.className='race-quiet race-pause-diagnostics';details.textContent='Copy pause details';
  details.onclick=async()=>{try{await navigator.clipboard.writeText(JSON.stringify(raceDiagnostics(),null,2));details.textContent='Copied';}catch{details.textContent='Copy unavailable';}};
  const grownups=doc.createElement('details');grownups.className='bz-grownup-tools';const summary=doc.createElement('summary');summary.textContent='Grown-ups';grownups.append(summary,details);dialog.append(grownups);
 }
 focusChoice(0);if(auto)speak(message,true);
}
function askExit(kind){
 confirmExit=kind;const panel=openDialog(kind==='restart'?'Start over?':'End this race?','Current progress will be lost.'+(config.physical&&ready?' Tap red to confirm · Tap blue to keep racing.':''),{kind:'confirm'});
 button(panel,'Keep racing','',()=>{confirmExit='';pauseDialogAgain()},{primary:true});
 button(panel,kind==='restart'?'Restart':'End race','',()=>{confirmExit='';if(kind==='restart')startDriver();else{discard();showSetup()}});
 focusChoice(0);
}
function pauseDialogAgain(){state='align';pause(pauseReason,false,'menu-refresh')}
function resume(){
 if(!sim){showSetup();return}
 window.BallZVoice?.stop('racing');
 if(config.physical){if(!ready){pauseDialogAgain();return}align(true)}
 else beginCountdown(2);
}
function connect(){
 // Only the existing connection control may request Bluetooth access.
 if(state==='paused'){if(window.BallZPlatform)window.BallZPlatform.connect();else if(!ready)$('connect')?.click();return;}goHome();const b=$('connect');if(b&&!ready)b.click();
}
function goHome(){if(typeof showPage==='function')showPage('home');else location.hash='#home'}
function loadGhost(){
  const best=config.players===1&&recordEligible?recordFor(config):null;
  ghost=best&&Physics.validTrace(best.trace,sim.track.length,true)?best.trace:null;
  $('raceGhostDelta').hidden=!ghost||!!sim?.flagship;
}
function renderFrame(phase){
  const f=sim.frame(phase);if(sim.flagship||sim.kart)f.paint=racePaint;
  if(sim.flagship){f.boostStyle=sim.boost>0?boostStyle:'';f.reveal=phase==='countdown'&&introActive&&!reduce()?clamp((countdown-1.75)/1.25,0,1):0;}
  // Visual wheel response follows the latest already-filtered input; the
  // authoritative lane, speed and timing remain entirely in Race.
  if(phase==='race')f.inputSteer=steer;
  if(ghost&&phase==='race'){const g=Physics.ghostAt(ghost,sim.time);if(g)f.opponents.push(g)}
  return f;
}
const ordinal=n=>[,'st','nd','rd'][n]||'th';
const styleValue=(n,k,v)=>{if(n.style[k]!==v)n.style[k]=v};
const dataValue=(n,k,v)=>{v=String(v);if(n.dataset[k]!==v)n.dataset[k]=v};
const percent=v=>Math.round(v*10)/10+'%';
function finishMargin(r){
 if(!r?.flagship||!r.done)return '';
 if(r.position===1){
  const other=[...r.rivals].sort((a,b)=>b.progress-a.progress)[0];
  if(!other)return '';
  const gap=Math.max(0,r.track.length-other.progress);
  return gap<1?'Photo finish!':'Finished '+Math.round(gap)+' m ahead';
 }
 const other=r.rivals.filter(o=>o.finished!==null&&o.finished<r.time).sort((a,b)=>b.finished-a.finished)[0];
 if(!other)return '';
 const gap=r.time-other.finished;
 return (gap<.5?'Photo finish · ':'')+gap.toFixed(2)+'s behind';
}
let mapTrack=null,mapPoints=[];
function paintField(){
 const track=sim.track, length=track.length;
 if(mapTrack!==track){
  mapTrack=track;let x=0;
  const raw=Array.from({length:65},(_,i)=>{const t=i/64;x+=track.curve(t*length);return [x,t]});
  const min=Math.min(...raw.map(p=>p[0])),max=Math.max(...raw.map(p=>p[0])),span=Math.max(1,max-min);
  mapPoints=raw.map(([x,t])=>[18+84*(x-min)/span,134-118*t]);
  const points=mapPoints.map(p=>p.join(',')).join(' ');
  for(const id of ['raceMapEdge','raceMapRoad'])$(id).setAttribute('points',points);
  const end=mapPoints.at(-1);$('raceMapFinish').setAttribute('x',end[0]-6);$('raceMapFinish').setAttribute('y',end[1]-3);
 }
 const marker=(id,p)=>{const t=clamp(p/length,0,1)*64,i=Math.min(63,Math.floor(t)),a=mapPoints[i],b=mapPoints[i+1],f=t-i,n=$(id);n.setAttribute('cx',a[0]+(b[0]-a[0])*f);n.setAttribute('cy',a[1]+(b[1]-a[1])*f)};
 marker('raceMarkerYou',sim.progress);
 for(const rival of sim.rivals)marker('raceMarker'+rival.id,rival.progress);
}
// The on-screen wheel turns with the real Ball2 angle (keyboard: the steer input).
function paintWheel(){
 const roll=config.physical?controls?.snapshot?.().roll:null;
 const deg=Number.isFinite(roll)?clamp(roll*180/Math.PI,-150,150):steer*90;
 const wheel=$('raceWheel');if(wheel?.style)styleValue(wheel,'transform','rotate('+deg.toFixed(1)+'deg)');
}
const hazardCues=new WeakMap();
function hazardCue(round){let c=hazardCues.get(round);if(!c){c={at:-1e9,praise:0};hazardCues.set(round,c)}return c}
function paintHud(){
 if(!sim)return;
 paintWheel();
 const place=sim.position,rank=$('raceRank');if(rank.dataset.place!==String(place)){rank.dataset.place=String(place);rank.innerHTML=place+'<sup>'+ordinal(place)+'</sup>'}
 setText('raceClock',Physics.formatTime(sim.time));
 const coast=!!sim.flagship,cornerGoal=coast&&Number.isInteger(config.cup)?CUP_HEATS[config.cup]?.corners||0:0;
 // One layout: stats only when they help accomplish a live objective.
 $('raceDriver').hidden=coast&&config.players===1&&!Number.isInteger(config.cup);
 $('raceSection').hidden=true; $('raceCornerScore').hidden=!cornerGoal; $('raceGear').hidden=true;
 if(coast&&cornerGoal)setText('raceCornerHits',Math.min(sim.cornerHits,cornerGoal)+' / '+cornerGoal);
 stage.dataset.flagship=String(coast);
 if(ghost){const g=Physics.ghostAt(ghost,sim.time);$('raceGhostDelta').hidden=!g||(coast&&!(state==='race'&&sim.remaining<=230));if(g){const d=Math.round(sim.progress-g.progress);setText('raceGhostDelta',Math.abs(d)<2?'PB · EVEN':d>0?'PB · AHEAD':'PB · BEHIND');$('raceGhostDelta').dataset.ahead=String(d>=0)}}else $('raceGhostDelta').hidden=true;setText('raceSpeed',sim.flagship&&state==='countdown'&&sim.time===0?0:Math.round(Math.abs(sim.speed)*3.6));setText('raceStars',sim.stars);const finale=sim.flagship&&state==='race'&&sim.remaining<=230;
 dataValue(stage,'finale',finale);
 paintField();
 const speed=sim.flagship&&state==='countdown'&&sim.time===0?0:Math.abs(sim.speed)*3.6;
 styleValue($('raceSpeedNeedle'),'transform','rotate('+(-130+260*clamp(speed/200,0,1))+'deg)');
 dataValue($('raceSpeedNeedle').parentElement,'braking',config.physical&&throttle<-.05);
 const charge=Math.max(sim.draft||0,sim.flow||0);
 const hasCharge=sim.kart&&state==='race'&&charge>=.08&&sim.boost<=.05;
 const charging=coast&&hasCharge&&sim.boost<=.01&&!(config.physical&&(sim.reverseIntent||throttle<-.05));
 const normalLabel=config.physical?(sim.reverseIntent?(sim.speed>.2?'BRAKE':'REVERSE'):throttle<-.05?'BRAKE':sim.boost>.01?'BOOST':throttle>.05?'SPEEDING UP':'CRUISE'):(sim.boost>.01?'BOOST':'AUTO THROTTLE');
 styleValue($('raceBoost'),'width',percent((charging?charge:sim.boost)*100));
 setText('raceBoostLabel',charging?(sim.draft>=sim.flow?'BOOST CHARGING':'TURN BOOST CHARGING'):normalLabel);dataValue(stage,'boost',sim.boost>.03);dataValue(stage,'charging',charging);
 $('racePower').hidden=coast||!hasCharge;
 if(!$('racePower').hidden){setText('racePowerLabel',sim.draft>=sim.flow?'Boost charging':'Boost charging');styleValue($('racePowerFill'),'width',percent(charge*100))}
 styleValue($('raceSteerIndicator'),'left',percent(50+steer*44));
 const hazard=state==='race'?sim.nextHazard||sim.nextBrake:null;
 const bumpAhead=hazard&&hazard.distance-sim.progress<=(Physics.hazardWarningDistance||Physics.bumpWarningDistance)(sim.speed,hazard);
 const bumpStatus=bumpAhead?Physics.bumpSpeedStatus(sim.speed,hazard):'none';
 const dial=$('raceSpeedNeedle').parentElement;
 dataValue(dial,'bump',bumpStatus);dataValue(dial.parentElement,'bump',bumpStatus);
 if(bumpAhead){dial.style.setProperty?.('--race-safe-arc',Math.round(260*hazard.limit*3.6/200)+'deg');dial.style.setProperty?.('--race-crash-arc',Math.round(260*hazard.crashLimit*3.6/200)+'deg');}
 if(state==='race'){
  if(bumpAhead){
   const coach=$('raceCoach'),safe=bumpStatus==='safe',turn=hazard.kind==='turn';dataValue(coach,'direction','brake');dataValue(coach,'urgency','active');dataValue(coach,'bump',bumpStatus);dataValue(coach,'hazard',hazard.kind);
   setText('raceCoachDistance',turn?'BIG TURN':'BUMP');setText('raceCoachPrompt',safe?'GOOD!':'LEAN BACK!');
   window.BallZLiveCoach?.hide(coach);raceLesson?.hide();
   // One Ryan cue per bump or sharp turn, never per sensor packet. Ryan only
   // says moves (lean backward/forward, turn left/right), never a colour.
   // Turn cues stay quiet right after another warning so he never nags.
   const round=sim;let warned=bumpWarnings.get(round);if(!warned){warned=new Set();bumpWarnings.set(round,warned)}
   const key=hazard.kind+':'+hazard.distance,recent=hazardCue(round),now=performance.now();
   if(!safe&&!warned.has(key)&&(!turn||now-recent.at>3500)){
    const valid=()=>active&&!doc.hidden&&state==='race'&&sim===round&&(round.nextHazard||round.nextBrake)===hazard&&hazard.distance-round.progress>12;
    if(window.BallZVoice?.speak(turn?'Lean backward! Big turn ahead!':'Lean backward! Bump ahead!',{channel:'racing',priority:3,replace:true,volume:.66,maxAge:1600,valid})){warned.add(key);recent.at=now}
   }
   return;
  }
  const g=sim.nextMarker;
  if(g){
   const delta=g.lane-sim.lane,reach=g.width/2+(config.mode==='easy'?.10:0),distance=Math.max(0,Math.round(g.distance-sim.progress));
   if(coachGate!==g.id){coachGate=g.id;coachNear=false}
   // A small hysteresis keeps coaching steady at the edge of the green zone,
   // but never says HOLD outside the actual collection window.
   const threshold=sim.flagship?Math.max(.05,reach-(coachNear?.008:.025)):Math.min(reach,Math.max(.18,g.width*.32)+(coachNear?.015:0));
   const near=coachNear=Math.abs(delta)<=threshold;
   const isStar=g.id.includes('-g');dataValue($('raceCoach'),'urgency',sim.flagship&&near&&distance>65?'calm':'active');
   // Pictures, not words: a star or a lightning bolt, then one big arrow.
   setText('raceCoachDistance',isStar?'★':'⚡');dataValue($('raceCoach'),'target',isStar?'star':'pad');
   setText('raceCoachPrompt',near?'↑':delta<0?'←':'→');
   dataValue($('raceCoach'),'direction',near?'center':delta<0?'left':'right');
   if(config.physical&&ready){
    const round=sim,gesture=near?'hold':delta<0?'left':'right';
    // One recorded cue per direction per race, with continuous visual
    // coaching from the real next marker; no new steering input.
    // Ryan never names a colour while racing: turn, lean, hold.
    const words=near?'Hold your ball level.':delta<0?'Turn left.':'Turn right.';
    window.BallZLiveCoach?.show($('raceCoach'),gesture,{session:round,channel:'racing',words,success:near&&Math.abs(steer)>.08,valid:()=>active&&ready&&state==='race'&&sim===round&&config.physical});
    // Move card: big the first time each turn is asked for, with the track in
    // grey until the player tilts that way; reaching the star counts as learned.
    const card=raceCard();
    if(near)card?.step(null);
    else card?.step(gesture,{verb:gesture==='left'?'Turn left':'Turn right',line:gesture==='left'?'Red side down':'Blue side down',gesture,tone:gesture,moving:gesture==='left'?steer<-.08:steer>.08});
    $('raceCoach').dataset.bzMoveCard=String(!!card&&!near);
   }else{window.BallZLiveCoach?.hide($('raceCoach'));raceLesson?.hide()}

   const lo=clamp((g.lane-reach+1)*50,0,100),hi=clamp((g.lane+reach+1)*50,0,100);
   styleValue($('raceGateZone'),'left',percent(lo));styleValue($('raceGateZone'),'width',percent(hi-lo));styleValue($('raceCarMarker'),'left',percent(clamp((sim.lane+1)*50,1,99)));
  }else{
   setText('raceCoachDistance','🏁');setText('raceCoachPrompt','GO!');
   dataValue($('raceCoach'),'direction','finish');window.BallZLiveCoach?.hide($('raceCoach'));raceLesson?.step(null);
  }
 }
}
// After a good slow-down, Ryan cheers the speed-up twice per race to teach the rhythm.
function praiseLean(){
 const round=sim,c=hazardCue(round);if(c.praise>=2)return;
 if(window.BallZVoice?.speak('Nice! Now lean forward!',{channel:'racing',priority:2,volume:.66,maxAge:1200,valid:()=>active&&!doc.hidden&&state==='race'&&sim===round}))c.praise++;
}
function toast(message,kind='reward',duration=1250){
 const n=$('raceToast');n.textContent=message;n.dataset.kind=kind;n.dataset.boostStyle=sim?.flagship&&(kind==='boost'||kind==='corner'||message.startsWith('STAR BOOST'))?boostStyle:'';n.hidden=false;toastUntil=performance.now()+duration;
}
function eventFeedback(){
 const events=sim.drain();
 for(const e of events){
  if(sim.flagship&&['star','boost','glide','fastlane','draft','flow','corner'].includes(e.type))boostStyle=e.type;
  if(sim.flagship&&e.type==='turn-good')boostStyle='corner';
  if(e.type==='star'){toast('STAR BOOST! · '+sim.stars+'/'+sim.track.gates.length,'reward',1000);cue('star')}
  else if(e.type==='boost'){toast('BOOST!','boost');cue('boost')}
  else if(e.type==='glide'){toast('GLIDE BOOST!','boost',1150);cue('boost')}
  else if(e.type==='fastlane'){toast('FAST LANE!','boost',1150);cue('boost')}
  else if(e.type==='draft'){toast('DRAFT BOOST!','boost',1100);cue('boost')}
  else if(e.type==='flow'){toast('SMOOTH TURN BOOST!','corner',1100);cue('corner')}
  else if(e.type==='pass'&&events.length===1&&$('raceToast').hidden){toast(e.position===1?'YOU’RE LEADING!':'NICE PASS!','reward',1000);if(sim.flagship)cue('pass')}
  else if(e.type==='brake-good'){toast('NICE BRAKING!','corner',1150);cue('corner')}
  else if(e.type==='brake-soft'){toast('Little bounce!','corner',900);cue('bump')}
  else if(e.type==='brake-hit'){toast('BOING! Too fast!','bump-hit',1200);cue('bump')}
  else if(e.type==='turn-slide'){toast('WHOA! Too fast to turn!','bump-hit',1200);cue('bump')}
  else if(e.type==='turn-good'){toast('GRIP BOOST!','corner',1150);cue('corner')}
  if((e.type==='brake-good'||e.type==='turn-good')&&config.physical)praiseLean();
  else if(e.type==='corner'){toast('CLEAN CORNER!','corner',850);cue('corner')}
  else if(e.type==='miss'){toast('Missed star · keep racing','miss',850)}
  else if(e.type==='edge'){toast('Turn back to the road','edge',1100);cue('edge')}
  else if(e.type==='finish')finishDriver();
 }
}
function finishDriver(){
 if(state!=='race')return;
 stopEngine();setState('results');const result={driver:driver+1,...sim.result()};results[driver]=result;navMode();cue('finish');freshRecord=false;result.medal=Physics.medal(result,sim.track.gates.length);if(sim.flagship)result.margin=finishMargin(sim);
 const oldUnlocks=sim.flagship||sim.kart?PAINTS.filter(p=>unlocked(p,config.physical)).map(p=>p.id):[];
 if(config.players===1&&recordEligible&&Physics.validTrace(sim.trace,sim.track.length,true)){
  const key=recordKey(config),records=recordMap(),old=recordFor(config)||{};
  result.firstRecord=!Number.isFinite(old.time);freshRecord=result.firstRecord||result.time<old.time;
  records[key]={time:freshRecord?result.time:old.time,trace:freshRecord?sim.trace:old.trace,
    stars:Math.max(old.stars||0,result.stars),medal:(recordRank[old.medal]||0)>recordRank[result.medal]?old.medal:result.medal};
  if(Number.isFinite(old.time))result.delta=result.time-old.time;
  write(RECORDS,records);
 }
 if((sim.flagship||sim.kart)&&config.players===1&&recordEligible&&Number.isInteger(config.cup)&&CUP_HEATS[config.cup]){
  const heat=CUP_HEATS[config.cup];result.cup=config.cup;result.cupPassed=cupPassed(heat,result);
  if(result.cupPassed){const levels=objectStore(CUP);levels[cupKey(config.physical,config.cup>=3)]=Math.max(cupLevel(config.physical,config.cup>=3),config.cup%3+1);write(CUP,levels)}
 }
 if((sim.flagship||sim.kart)&&config.players===1&&recordEligible)result.unlocks=PAINTS.filter(p=>unlocked(p,config.physical)&&!oldUnlocks.includes(p.id)).map(p=>p.name);
 presentResults(result);
}
function replayTip(result,medal,total){
 const missing=Math.max(0,total-result.stars),silver=Math.max(0,Math.ceil(total/2)-result.stars);
 if(Number.isInteger(result.cup)){
  const heat=CUP_HEATS[result.cup];
  if(result.cupPassed)return 'Heat cleared · '+cupLevel(config.physical,result.cup>=3)+'/3';
  const stars=Math.max(0,heat.stars-result.stars),corners=Math.max(0,heat.corners-(result.corners||0));
  if(result.position>heat.position)return heat.goal+' · Try: '+(heat.position===1?'1st':'top '+heat.position)+'!';
  if(stars)return heat.goal+' · Try: ★ '+stars+' more!';
  if(corners)return heat.goal+' · Try: ↪ '+corners+' more!';
  return heat.goal;
 }
 if(medal==='gold')return 'Beat '+Physics.formatTime(Math.min(result.time,Number.isFinite(result.delta)?result.time-result.delta:result.time))+'!';
 return result.position===2?'Win for gold!':'Get 2nd for silver!';
}
function presentResults(result,announce=true){
 const multi=config.players>1,more=driver<config.players-1;
 const medal=result.medal||Physics.medal(result,sim.track.gates.length);
 const champion=Number.isInteger(result.cup)&&result.cup%3===2&&result.cupPassed;
 const heading=champion?(result.cup>=3?'World Tour champion!':'Coral Cup champion!'):more?`Driver ${driver+1} finished!`:multi?'Race results':result.position+ordinal(result.position)+' place!';
 const panel=openDialog(heading,more?'Pass the ball':multi?sim.track.name:'',{kind:'results'});
 if(!multi){
  overlay.dataset.flagship=String(!!sim.flagship);overlay.dataset.medal=medal;
  const hero=doc.createElement('div');hero.className='race-victory-medal';hero.dataset.medal=medal;
  const face=doc.createElement('span');face.className='race-medal-name';face.textContent=medal[0].toUpperCase()+medal.slice(1)+' medal';hero.append(face);const emblem=doc.createElement('b');emblem.className='race-medal-emblem';emblem.setAttribute('aria-hidden','true');emblem.textContent='★';hero.append(emblem);
  const celebrate=doc.createElement('div');celebrate.className='race-medal-burst';celebrate.setAttribute('aria-hidden','true');
  for(let i=0;i<8;i++)celebrate.append(doc.createElement('i'));hero.append(celebrate);
  $('raceDialogTitle').before(hero);
 }else{overlay.dataset.flagship='false';overlay.dataset.medal=''}

 const ribbon=doc.createElement('div');ribbon.className='race-result-ribbon';
 const stat=(label,value,extra='')=>{const box=doc.createElement('div');if(extra)box.className=extra;const labelEl=doc.createElement('span'),val=doc.createElement('strong');labelEl.textContent=label;val.textContent=value;box.append(labelEl,val);ribbon.append(box)};
 if(multi||champion)stat('PLACE',result.position+ordinal(result.position),'race-place-result');stat('TIME',Physics.formatTime(result.time));
 const stars=doc.createElement('div');stars.className='race-result-stars';stars.setAttribute('aria-label',result.stars+' of '+sim.track.gates.length+' stars');
 const starArt=doc.createElement('div');starArt.className='race-star-art';starArt.setAttribute('aria-hidden','true');
 for(let i=0;i<sim.track.gates.length;i++){const star=doc.createElement('i');star.textContent=i<result.stars?'★':'☆';star.dataset.earned=String(i<result.stars);starArt.append(star)}
 const count=doc.createElement('strong');count.textContent=result.stars+' / '+sim.track.gates.length;stars.append(starArt,count);ribbon.append(stars);
 panel.before(ribbon);
 if(!multi){
  const summary=doc.createElement('div');summary.className='race-medal-summary';summary.dataset.medal=medal;
  const goal=doc.createElement('span');if(sim.flagship)goal.className='race-replay-tip';goal.textContent=sim.flagship?replayTip(result,medal,sim.track.gates.length):Number.isInteger(result.cup)?(result.cupPassed?'Heat cleared · '+cupLevel(config.physical,result.cup>=3)+'/3':CUP_HEATS[result.cup].goal):medal==='gold'?'You won!':medal==='silver'?'Win for gold!':'Get 2nd for silver!';summary.append(goal);
  if(Number.isFinite(result.delta)){const d=doc.createElement('span');d.textContent=Math.abs(result.delta)<.005?'Matched your best':Math.abs(result.delta).toFixed(2)+'s '+(result.delta<0?'faster than':'behind')+' your PB';summary.append(d)}
  if(result.margin){const margin=doc.createElement('span');margin.textContent=result.margin;summary.append(margin)}
  if(sim.flagship){const corners=doc.createElement('span');corners.textContent='Clean corners: '+(result.corners||0)+' / '+sim.track.corners.length;summary.append(corners)}
  const details=doc.createElement('details');details.className='race-result-details';const caption=doc.createElement('summary');caption.textContent='Race details';details.append(caption,summary);dialog.append(details);
 }
 if(!sim.flagship&&result.stars===sim.track.gates.length){const award=doc.createElement('div');award.className='race-record';award.textContent='All stars collected!';panel.before(award)}
 if(result.unlocks?.length){const unlockedLabel=doc.createElement('div');unlockedLabel.className='race-unlock';unlockedLabel.textContent='Livery unlocked: '+result.unlocks.join(' · ');panel.before(unlockedLabel)}
 if(freshRecord){const r=doc.createElement('div');r.className='race-record';r.textContent=sim.flagship&&result.firstRecord?'First race recorded!':'✦ New personal best!';panel.before(r)}
 if(multi&&!more){
  const rank=results.slice().filter(Boolean).sort((a,b)=>a.time-b.time);const rows=doc.createElement('div');rows.className='race-standing-list';
  rank.forEach((r,i)=>{const line=doc.createElement('div'),a=doc.createElement('strong'),b=doc.createElement('span');a.textContent=`${i+1}. Driver ${r.driver}`;b.textContent=Physics.formatTime(r.time);line.append(a,b);rows.append(line)});panel.before(rows);
 }
 if(more){button(panel,`Next: Driver ${driver+2}`,ready?'Pass the ball, then tap green':'Pass the controls to the next driver',()=>{driver++;startDriver()},{primary:true})}
 else if(Number.isInteger(result.cup)&&result.cupPassed&&result.cup%3<2)button(panel,'Next heat',CUP_HEATS[result.cup+1].goal,()=>startCup(result.cup+1,config.physical),{primary:true});
 else if(Number.isInteger(result.cup)&&!result.cupPassed)button(panel,'Retry heat',CUP_HEATS[result.cup].goal,()=>startCup(result.cup,config.physical),{primary:true});
 else button(panel,'Race again','',()=>{config.cup=null;newSeries(config.physical)},{primary:true});
 // Turbo is available in Race options; keep the results actions on one page.
 button(panel,'Choose track','',()=>showSetup());button(panel,'Home','',goHome);focusChoice(0);
 if(!announce)return;
 if(champion)speak('You win',true);
 else if(more)speak('Great race! Pass the ball to the next driver.',true);
 else if(!multi&&result.position===1)speak('First place! Great driving.',true);
 else if(!multi&&freshRecord&&!result.firstRecord)speak('Well played.',true);
}
function keyboardSteer(){return touch||(keyboard.has('ArrowRight')||keyboard.has('d')?1:0)-(keyboard.has('ArrowLeft')||keyboard.has('a')?1:0)}
const directMenu=window.BallZDirectMenu;
directMenu?.register('racing',()=>{
 if(!active||!ready||overlay.hidden)return null;
 if(state==='setup'&&overlay.dataset.kind==='help')return {key:'help',kind:'short',items:directMenu.build(menuItems()).map(x=>({...x,color:x.label==='Practice driving'?'green':'blue'}))};
 if(state==='setup'&&overlay.dataset.kind==='confirm')return {key:'replace',kind:'confirm',items:directMenu.build(menuItems())};
 if(!['paused','results'].includes(state))return null;
 return {key:overlay.dataset.kind,kind:state==='results'?'results':confirmExit?'confirm':'pause',countdown:false,items:directMenu.build(menuItems()).map(x=>({...x,nativeConfirm:['Restart race','End race'].includes(x.label)}))};
});
function action(a,source='ball'){
 if(!active)return;
 if(state==='practice'){if(a==='menu'||a==='back'&&source==='keyboard')previousPractice();else if(a==='lesson-skip'||a==='back')skipPractice();return}
 if(state==='align'&&lessonPending&&(a==='lesson-skip'||a==='right'&&source==='ball'&&gripReading)){skipAlignmentLesson();return}
 if(state==='align'&&(a==='start'||a==='select')){requestStart();return}
 if(state==='align'&&gripReading&&lessonPending&&source==='ball')return;
 if(a==='menu'&&source==='ball'&&['setup','paused','results'].includes(state))return;
 if(['menu','back'].includes(a)){
  if(directMenu?.cancel('racing'))return;
  if(state==='setup'){backSetup();return}
  if(state==='results'){goHome();return}
  if(state==='paused'){if(confirmExit){confirmExit='';pauseDialogAgain()}else if(config.physical&&!ready){goHome()}else resume();return}
  if(['race','countdown','align','loading'].includes(state)){cue('back');pause('',false,source==='keyboard'?'keyboard-escape':'double-blue');return}
 }
 if(!overlay.hidden&&overlay.dataset.kind==='align')return;
 if((state==='setup'||state==='paused'||state==='results')&&['left','right','select'].includes(a)){
  if(directMenu?.dispatch('racing',a,source))return;
  const list=menuItems();if(!list.length)return;
  if(a==='left'||a==='right'){directMenu?.cancelSelection?.('racing');const n=clamp(choiceIndex+(a==='right'?1:-1),0,list.length-1);cue(n===choiceIndex?'unavailable':a);focusChoice(n,{scroll:true})}
  if(a==='select'){const b=list[choiceIndex];if(b)directMenu?.select?.(b,undefined,'racing')??b.click();}
 }
}
function ballCanvas(n,axis,fixed=false){
 if(!n||!n.getClientRects().length)return;
 const ctx=n.getContext('2d');if(!ctx)return;
 const cx=n.width/2,cy=n.height/2,r=Math.min(cx,cy)-5;ctx.clearRect(0,0,n.width,n.height);
 try{if(window.BallZLivingBall?.draw?.(ctx,cx,cy,r,axis))return}catch{}
 // Disconnected illustration uses the same colors, groove and shading.
 // Wheel hold: blue left, red right, green seam up the middle.
 const tilt=fixed?0:clamp(steer,-1,1)*.65;ctx.save();ctx.translate(cx,cy);ctx.rotate(tilt);ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.clip();
 ctx.fillStyle='#3571e6';ctx.fillRect(-r,-r,r,r*2);ctx.fillStyle='#e54155';ctx.fillRect(0,-r,r,r*2);ctx.fillStyle='#adf037';ctx.fillRect(-r*.07,-r,r*.14,r*2);
 const shade=ctx.createRadialGradient(-r*.35,-r*.48,r*.08,0,0,r*1.06);shade.addColorStop(0,'#fff5');shade.addColorStop(.65,'transparent');shade.addColorStop(1,'#0206168c');ctx.fillStyle=shade;ctx.fillRect(-r,-r,r*2,r*2);ctx.restore();
}
function updateBall(t){
 if(!ready||!(state==='practice'?practice?.physical:config.physical)||t-ballPaintAt<35)return;ballPaintAt=t;
 let axis;try{axis=window.BallZLivingBall?.liveAxis?.()||null}catch{axis=null}
 stage.dataset.poseLive=String(!!axis);
 if(axis)liveAxis=axis;
 // Wheel hold: blue to the left, green seam straight up the middle.
 const reference=[-1,0,0];
 ballCanvas($('raceHudBall'),liveAxis||reference);
 const liveLabel=hud.querySelector('.race-live-guide small');if(liveLabel)liveLabel.textContent=axis?'YOUR BALL':'HOLD STEADY';
}
function frame(t){
 if(!active){loop=0;return}loop=requestAnimationFrame(frame);
 // Race.step already splits elapsed time into 120 Hz substeps. Accept up
 // to its full supported interval so brief dropped frames don't slow races.
 // A background-tab gap never simulates a huge jump.
 let dt=last?Math.min(.12,Math.max(0,(t-last)/1000)):.016;last=t;
 if(doc.hidden)return;
 controls?.tick?.(t);
 // A soft hold keeps the current scene, time, opponents and countdown in
 // place. It is not a state transition to the pause menu and does not re-arm
 // steering or switch the motion detector to navigation.
 if(motionHold&&config.physical&&['race','countdown'].includes(state)){
  if(t-motionHold.at>=320){const badge=$('raceMotionHold');if(badge)badge.hidden=false;}
  return;
 }
 if(skipRecoveryFrame){skipRecoveryFrame=false;last=t;return;}
 if(state==='align')lessonVoiceReady();
 if(state==='align'&&gripReading&&gripRead.ready()){
  gripReading=false;steerMode();controls?.recenter?.();
 }
 if(state==='align'||state==='practice')paintHold();
 if(state==='align'&&alignStart&&alignReadyAt&&t-alignReadyAt>900&&controls?.snapshot?.().state==='ready'&&lessonVoiceReady()){
  alignReadyAt=0;alignStart=false;if(sim?.time===0&&lessonPending){resumeRace=false;startPractice({race:true})}else beginCountdown(resumeRace?2:3);
 }
 if(state==='practice')practiceFrame(dt);
 if(state==='countdown'){
  countdown-=dt;if(countdown<=0){dt=Math.max(0,-countdown);raceStart();last=t}else if(Math.ceil(countdown)!==displayCount)countBeep(countdown)
 }
 if(state==='race'&&sim&&!sim.done){
  if(!config.physical)steer=keyboardSteer();
  sim.step(dt,steer,config.physical?throttle:undefined);eventFeedback();paintWheel();
  if(sim.flagship&&state==='race'){
   if(!finalCue&&sim.remaining<=230){finalCue=true;cue('final');if($('raceToast').hidden)toast('FINAL STRETCH!','final',1350)}
   // The live coach, star/boost effects and gear audio handle all mid-race feedback.
   if(sim.gear!==lastGear){lastGear=sim.gear;cue('shift')}
  }

  if(t-audioAt>=40){audioAt=t;updateAudio()}
 }
 if(toastUntil&&t>=toastUntil){$('raceToast').hidden=true;toastUntil=0}
 const hudLive=state==='race'||state==='align'||state==='countdown';
 if(sim&&state!=='setup'&&(hudState!==state||(hudLive&&t-lastDraw>=33))){lastDraw=t;hudState=state;paintHud()}
 if(t-ballPaintAt>=35)updateBall(t);
 if(!scene||renderError)return;
 const revealing=state==='countdown'&&introActive&&countdown>1.75&&!reduce();
 const key=state==='setup'?'setup:'+previewCourse+':'+step+':'+racePaint:state+(revealing?':reveal':'');
 const dirty=sceneKey!==key||scene.needsRedraw?.();
 // Static screens freeze their world, not their input or responsive layout.
 // Only real gameplay/practice needs every animation frame.
 const animateLobby=state==='setup'&&overlay.hidden&&!reduce();
 const live=state==='race'||state==='practice';
 if(!(dirty||live||(revealing&&t-introDrawAt>=32)||(animateLobby&&t-previewAt>=32)))return;
 if(revealing)introDrawAt=t;sceneKey=key;
 if(state==='practice'&&practice){
  const track=Physics.TRACKS[config.course];try{scene.render({course:track.id,track,progress:60,distance:track.length,speed:0,steer,lane:practice.lane,phase:'practice',opponents:[],time:0,renderTime:t/1000,boost:0,status:''})}catch(e){renderError=true;console.error('Racing practice',e);showSetup('track')}
 }else if(state!=='setup'){
  try{
   const track=Physics.TRACKS[config.course],f=sim?renderFrame(state==='align'||state==='loading'?'practice':state):{course:track.id,track,progress:0,distance:track.length,speed:0,lane:0,phase:'practice',opponents:[],time:0};
   scene.render({...f,renderTime:t/1000});
  }catch(e){renderError=true;console.error('Racing render',e);pause('The track stopped. Choose a track to try again.',true,'render-error')}
 }else{
  if(previewAt&&animateLobby)previewTime+=Math.min(.1,(t-previewAt)/1000);
  previewAt=t;const track=Physics.TRACKS[previewCourse],start=reduce()?34:28+10*(1-Math.cos(previewTime*.28));
  try{scene.render({course:track.id,track,progress:start,distance:track.length,speed:0,steer:0,lane:0,phase:'setup',paint:racePaint,opponents:[],time:previewTime,renderTime:t/1000,boost:0,status:''})}catch(e){renderError=true;console.error('Racing preview',e)}
 }
}
let ctx=null,engine=null,engineLevel=null,engineFilter=null,harmonic=null,harmonicGain=null,tire=null,tireFilter=null,tireGain=null,tireBuffer=null,windFilter=null,windGain=null,raceMusic=null;
function startRaceMusic(){
 if(window.BallZArcadeMusic?.ownsGameMusic)return;
 if(!sim?.flagship||window.BallZMasterSound?.muted||doc.hidden||!active||state!=='race'||typeof window.Audio!=='function')return;
 try{
  if(!raceMusic){raceMusic=new window.Audio('console-shell/music/turbo-tags.mp3?v=lobby-ten');raceMusic.loop=true;raceMusic.preload='auto';raceMusic.volume=.065;}
  const music=raceMusic;music.currentTime=sim.time%Math.max(1,Number.isFinite(music.duration)?music.duration:90);
  music.playbackRate=1;music.play()?.catch?.(()=>{});
 }catch{}
}
function stopRaceMusic(){if(raceMusic){try{raceMusic.pause();raceMusic.volume=0;raceMusic.playbackRate=1;}catch{}}}
function updateRaceMusic(){
 if(!raceMusic||!sim?.flagship||state!=='race'||doc.hidden||window.BallZMasterSound?.muted)return;
 const finale=clamp((230-sim.remaining)/200,0,1),target=(.065+finale*.045)*(window.BallZVoice?.speaking ? .40:1);
 raceMusic.volume=clamp(raceMusic.volume+(target-raceMusic.volume)*.10,0,.11);
 // Preserve the song's pitch while the final quarter gains momentum.
 const rate=1+Math.round(finale*15)*.005;if(raceMusic.playbackRate!==rate)raceMusic.playbackRate=rate;
}
function audio(){
 if(window.BallZMasterSound?.muted||doc.hidden||!active)return null;
 try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;if(!ctx)ctx=new C();if(ctx.state==='suspended')ctx.resume().catch(()=>{});return ctx}catch{return null}
}
function cue(type){
 if(window.BallZMasterSound?.muted||!active||doc.hidden)return;
 if(['left','right','select','back','unavailable'].includes(type)&&window.BallZConsoleTone){window.BallZConsoleTone(type==='select'?'confirm':type);return}
 const a=audio();if(!a)return;
 // Repeated moments rotate through takes; the start lights stay a signal.
 const kit=window.BallZSoundKit;if(kit?.FAMILIES[type]){kit.play(a,a.destination,null,kit.next(type),sim?.flagship?.62:.85);return}
 const sounds={count:[440],go:[880,1174],star:[720,960],boost:[420,620,920],pass:[660,880],final:[392,523,784],edge:[240],shift:[180],corner:[587,784],bump:[220,130,294],unavailable:[210],finish:[392,523,659,784,1046],select:[580],back:[310],left:[440],right:[490]};
 for(const [i,f] of (sounds[type]||[]).entries()){
  const o=a.createOscillator(),g=a.createGain(),start=a.currentTime+i*.074,duration=type==='finish'?.29:.13;o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(type==='edge'?.022:type==='shift'?.018:sim?.flagship?.065:.11,start+.014);g.gain.exponentialRampToValueAtTime(.0001,start+duration);o.connect(g);g.connect(a.destination);o.start(start);o.stop(start+duration+.025);o.onended=()=>{o.disconnect();g.disconnect()}
 }
}
function startRev(count){
 const a=audio();if(!a||!sim?.flagship)return;
 try{const o=a.createOscillator(),g=a.createGain(),filter=a.createBiquadFilter(),t=a.currentTime;
  o.type='triangle';o.frequency.setValueAtTime(52+(3-count)*9,t);
  o.frequency.exponentialRampToValueAtTime(85+(3-count)*13,t+.15);o.frequency.exponentialRampToValueAtTime(58,t+.30);
  filter.type='lowpass';filter.frequency.value=230;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.014,t+.06);g.gain.exponentialRampToValueAtTime(.0001,t+.30);
  o.connect(filter);filter.connect(g);g.connect(a.destination);o.start(t);o.stop(t+.31);o.onended=()=>{o.disconnect();filter.disconnect();g.disconnect()};
 }catch{}
}
function startEngine(){
 if(engine)return;startRaceMusic();const a=audio();if(!a)return;
 try{engine=a.createOscillator();engine.type='triangle';engine.frequency.value=58;engineLevel=a.createGain();engineLevel.gain.value=.0001;engineFilter=a.createBiquadFilter();engineFilter.type='lowpass';engineFilter.frequency.value=260;engine.connect(engineFilter);engineFilter.connect(engineLevel);engineLevel.connect(a.destination);engine.start();
 if(sim?.flagship){
  harmonic=a.createOscillator();harmonic.type='sine';harmonicGain=a.createGain();harmonicGain.gain.value=.0001;
  harmonic.connect(harmonicGain);harmonicGain.connect(engineFilter);harmonic.start();
  if(!tireBuffer){tireBuffer=a.createBuffer(1,Math.floor(a.sampleRate*.8),a.sampleRate);const samples=tireBuffer.getChannelData(0);let seed=6173;for(let i=0;i<samples.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;samples[i]=(seed/4294967296*2-1)*.65}}
  tire=a.createBufferSource();tire.buffer=tireBuffer;tire.loop=true;tireFilter=a.createBiquadFilter();tireFilter.type='bandpass';tireFilter.frequency.value=950;tireFilter.Q.value=.7;tireGain=a.createGain();tireGain.gain.value=.0001;tire.connect(tireFilter);tireFilter.connect(tireGain);tireGain.connect(a.destination);
  // The same cached noise source supplies a separate, softly filtered wind bed.
  windFilter=a.createBiquadFilter();windFilter.type='lowpass';windFilter.frequency.value=700;windGain=a.createGain();windGain.gain.value=.0001;
  tire.connect(windFilter);windFilter.connect(windGain);windGain.connect(a.destination);tire.start();
 }
 updateAudio()}catch{stopEngine()}
}
function stopEngine(){
 stopRaceMusic();
 for(const n of [engine,harmonic,tire]){try{n?.stop()}catch{}}for(const n of [engine,engineLevel,engineFilter,harmonic,harmonicGain,tire,tireFilter,tireGain,windFilter,windGain]){try{n?.disconnect()}catch{}}engine=engineLevel=engineFilter=harmonic=harmonicGain=tire=tireFilter=tireGain=windFilter=windGain=null;
}
function updateAudio(){
 updateRaceMusic();
 if(!engine)return;
 const mute=window.BallZMasterSound?.muted||state!=='race'||doc.hidden||!!motionHold,bed=window.BallZVoice?.speaking ? .55:1;try{
 const speed=Math.abs(sim?.speed||0),flag=sim?.flagship,rpm=clamp((speed-((sim?.gear||1)-1)*7)/13,0,1),pitch=flag?51+rpm*60+speed*.67:48+speed*2.9;
 engine.frequency.setTargetAtTime(pitch,ctx.currentTime,flag?.075:.045);engineLevel.gain.setTargetAtTime(mute?.0001:bed*(flag?.010+(sim?.boost||0)*.006:.018+(sim?.boost||0)*.009),ctx.currentTime,.08);
 if(flag&&harmonic&&tireGain){harmonic.frequency.setTargetAtTime(pitch*2.01,ctx.currentTime,.05);harmonicGain.gain.setTargetAtTime(mute?.0001:.45*bed,ctx.currentTime,.08);tireGain.gain.setTargetAtTime(mute?.0001:bed*clamp((sim.slip||0)*.017+(sim.offroad?.009:0)+speed*.00008,.0001,.027),ctx.currentTime,.075);tireFilter.frequency.setTargetAtTime(590+speed*12,ctx.currentTime,.15)}
 const inside=flag&&['temple','temple2'].includes(sim.section?.id);
 if(flag&&windGain){const flow=clamp((speed-8)/38,0,1);windGain.gain.setTargetAtTime(mute?.0001:(.001+flow*.009)*(inside?.45:1),ctx.currentTime,.15);windFilter.frequency.setTargetAtTime(400+flow*1000,ctx.currentTime,.2)}
 engineFilter.frequency.setTargetAtTime((inside?135:190)+(sim?.speed||0)*(inside?8:11),ctx.currentTime,.12)
 }catch{}
}
function speak(words,result=false,relevant=()=>true){
 // Once racing, let the on-screen coach and engine/star sounds do their
 // work. The separate speed-bump safety cue is the only midrace exception.
 if(state==='race'&&!result&&String(words).trim().toLowerCase().replace(/[.!?]+$/,'')!=='game on')return;
 if(!(state==='practice'?practice?.physical:config.physical||sim?.flagship)||doc.hidden)return;
 const race=sim,currentState=state;
 return window.BallZVoice?.speak(words,{channel:'racing',priority:result?3:2,replace:result||state==='practice',volume:sim?.flagship?.54:.62,
  valid:()=>active&&sim===race&&state===currentState&&!doc.hidden&&relevant()});
}
function enter(){
 if(active)return;active=true;ready=(typeof phase!=='undefined'&&typeof calDone!=='undefined')?phase==='ready'&&!!calDone:!!window.BallZConnectionUX?.snapshot?.()?.ready;buildControls();
 if(!sceneInit())return;renderError=false;last=0;lastDraw=0;sceneKey='';previewTime=0;hudState='';audioAt=0;inputBadge();showSetup('track');if(!loop)loop=requestAnimationFrame(frame);
}
function leave(){
 if(!active)return;window.BallZLiveCoach?.hide($('raceCoach'));practice=null;lessonPending=false;active=false;controls?.setDriving?.(false);clearMotionHold();skipRecoveryFrame=false;stopControls();stopEngine();window.BallZVoice?.stop('racing');if(loop)cancelAnimationFrame(loop);loop=0;hideDialog();lobby.hidden=false;hud.hidden=true;sim=null;state='setup';scene?.destroy?.();scene=null;
}
function setReady(next){
 next=!!next;if(ready===next){controls?.setReady?.(next);return}
 ready=next;controls?.setReady?.(ready);if(!active)return;inputBadge();
 if(state==='setup'){if(window.BallZDevDemo===false){showSetup(step);return}if(step==='cup'||step==='tour'||step==='garage')showSetup(step);else{setText('raceCup','Coral Cup · '+cupLevel(ready)+'/3');setText('raceTour','World Tour · '+cupLevel(ready,true)+'/3');racePaint=currentPaint(ready).color;navMode()}return}
 if(state==='practice'){if(!ready&&practice?.physical){if(practice.race){practice=null;setState('align');pause('Ball2 disconnected.',true,'connection')}else showSetup('track')}return}
 if(config.physical){
  if(!ready&&['align','countdown','race'].includes(state)){pause('Ball2 disconnected.',true,'connection');return}
  if(state==='paused'){pauseDialogAgain();return}
 }
 if(state==='results')navMode();
}
function sample(a,g,dt,q){
 if(active&&ready&&!doc.hidden&&(state==='setup'||state==='paused'||state==='results'||(state==='practice'?practice?.physical:config.physical)))controls?.sample?.(a,g,dt,q)
}
function startDemo(){
 if(window.BallZDevDemo===false)return;
 if(!active)enter();if(!scene)return;
 config={...config,cup:null,course:Physics.TRACKS[config.course]?config.course:'coast',mode:'easy',players:1,physical:false};newSeries(false);
}
attachChoice($('raceBack'),backSetup);attachChoice($('raceHelp'),help);attachChoice($('raceConnect'),connect);$('racePause').onclick=()=>pause('',false,'screen-button');
attachChoice($('raceMoreOptions'),()=>showSetup('options'));
attachChoice($('raceSpeedChoice'),()=>showSetup('mode'));
attachChoice($('raceCup'),()=>showSetup('cup'));
attachChoice($('raceTour'),()=>showSetup('tour'));
attachChoice($('raceGarage'),()=>showSetup('garage'));
for(const b of $('raceTouch').querySelectorAll('button')){
 b.addEventListener('pointerdown',e=>{e.preventDefault();if(!active||state!=='race'||config.physical)return;touch=Number(b.dataset.steer);b.setPointerCapture?.(e.pointerId);b.classList.add('pressed')});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(type,()=>{touch=0;b.classList.remove('pressed')});
}
window.addEventListener('keydown',e=>{
 if(!active||e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key;
 if(k==='Escape'){e.preventDefault();if(!e.repeat)action('back','keyboard');return}
 if(state==='practice'&&practice&&k==='Enter'&&!e.repeat){e.preventDefault();skipPractice();return}
 if(state==='align'&&(k==='Enter'||k===' ')&&!e.repeat){e.preventDefault();requestStart();return}
 if((state==='race'&&!config.physical||state==='practice'&&!practice?.physical)&&['ArrowLeft','ArrowRight','a','d'].includes(k)){e.preventDefault();keyboard.add(k);return}
 if(!e.repeat&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter',' '].includes(k)&&['setup','paused','results'].includes(state)){
  e.preventDefault();action(k==='ArrowLeft'||k==='ArrowUp'?'left':k==='ArrowRight'||k==='ArrowDown'?'right':'select','keyboard');
 }
});
window.addEventListener('keyup',e=>keyboard.delete(e.key));window.addEventListener('blur',()=>{keyboard.clear();touch=0});
doc.addEventListener('visibilitychange',()=>{if(!active)return;last=0;sceneKey='';if(doc.hidden){keyboard.clear();touch=0;if(state==='practice'){if(practice?.race){practice=null;setState('align');pause('Paused while away.',false,'tab-hidden')}else showSetup('track')}else if(['align','countdown','race'].includes(state))pause('Paused while away.',false,'tab-hidden');else stopEngine()}else if(['setup','paused','results'].includes(state))navMode()});
window.BallZMasterSound?.subscribe?.(muted=>{if(muted){stopEngine();window.BallZVoice?.stop('racing');}else if(active&&state==='race')startEngine()});
window.BallZRacing={enter,leave,setReady,sample,action,startDemo,diagnostics:raceDiagnostics,openSetup:()=>showSetup('track'),get state(){return state},get setup(){return state==='setup'},get active(){return active}};
})();


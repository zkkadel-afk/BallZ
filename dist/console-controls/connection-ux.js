/* Ball-first connection presentation. The original engine owns every
   Bluetooth permission, device handle, retry, calibration and phase.
   This bridge reads that state; it never initiates a connection. */
(function(root,factory){
 'use strict';
 const api=factory();
 if(typeof module==='object'&&module.exports){module.exports=api;return;}
 root.BallZConnectionUX=api;
 if(root.document)api.mount(root);
})(typeof window!=='undefined'?window:globalThis,function(){
 'use strict';
 const phases=new Set(['disconnected','error','connecting','reconnecting','calibrating','ready']);
 function describe(input={}){
  const supported=!!input.supported,phase=phases.has(input.phase)?input.phase:'disconnected',ready=phase==='ready';
  const remembered=!!input.remembered,owner=ready&&input.owner==='ball'?'ball':'mouse',restoring=!!input.restoring&&phase==='disconnected';
  const nickname=typeof input.nickname==='string'?input.nickname.trim():'';
  const nativeDetail=String(input.nativeDetail||'');
  let title,detail,action=null;
  if(ready){
   title=owner==='ball'?'Ball in control':nickname?nickname+' is ready':'Ball ready';
   detail=owner==='ball'?(nickname?nickname+' · Tap to browse':'Tap red or blue to browse'):'Ready for menu control';
   action='Disconnect';
  }else if(!supported&&['disconnected','error'].includes(phase)){
   title='Explore BallZ';detail='Play with your ball in desktop Chrome with Bluetooth.';
  }else if(phase==='connecting'||phase==='reconnecting'){
   title=/Listening for your saved ball/i.test(nativeDetail)?'Looking nearby':phase==='reconnecting'?'Finding your ball…':'Connecting your ball…';
   detail=/Listening for your saved ball/i.test(nativeDetail)?'We’ll connect when it’s detected.':/choose.*bluetooth/i.test(nativeDetail)?'Choose your ball in the Bluetooth window.':/checking your saved Bluetooth/i.test(nativeDetail)?'Checking your saved Bluetooth connection.':phase==='reconnecting'?'Keep your ball nearby. We’ll reconnect.':'Keep your ball close.';
   action='Cancel';
  }else if(phase==='calibrating'){
   title='Align your ball';detail=nativeDetail.toLowerCase().includes('hold the ball still')?'Keep your ball still.':'Blue side up · Hold still';
  }else if(/multiple Ball2s available/i.test(nativeDetail)){
   title='Choose your ball';detail='More than one Ball2 is remembered.';action='Choose ball';
  }else if(restoring&&remembered){
   title='Finding your ball…';detail='Checking your saved Bluetooth connection.';action='Connect ball';
  }else{
   title=remembered?(/listening for your saved ball/i.test(nativeDetail)?'Looking nearby':/connection timed out|could not reach your ball/i.test(nativeDetail)?'Ball not found':'Your ball is remembered'):'Arcade in standby';
   detail=remembered?(/listening for your saved ball/i.test(nativeDetail)?'We’ll connect when it’s detected.':/connection timed out|could not reach your ball/i.test(nativeDetail)?'Select your ball again if needed.':/cannot restore Bluetooth permission after refresh/i.test(nativeDetail)?'Your browser requires Bluetooth selection again after refresh.':/permission|select it again|grant Bluetooth/i.test(nativeDetail)?'Select your remembered ball in the Bluetooth window.':'Connect to unlock the arcade.'):'Connect your ball to unlock the arcade.';
   if(phase==='error'){title='Ball not connected';detail=remembered?'Keep your ball close. Tap Connect ball.':'Turn on Bluetooth and try again.';}
   action='Connect ball';
  }
  return {supported,phase,ready,remembered,title,detail,action,owner,restoring};
 }
 // Only real native connection phases advance this presentation. Scanning
 // is indeterminate; the alignment bar is driven by the actual sensor count.
 function momentFor(view,nativeDetail=''){
  if(!view.supported)return null;
  if(view.ready)return {kind:'success',title:'Ready to play!',detail:''};
  if(view.phase==='calibrating')return {kind:'align'};
  if(/Listening for your saved ball/i.test(nativeDetail))return null;
  if(view.restoring&&view.remembered)return {kind:'search',title:'Finding your Ball2',detail:'',action:'Cancel'};
  if(['connecting','reconnecting'].includes(view.phase)){
   if(/choose.*bluetooth/i.test(nativeDetail))return {kind:'search',title:'Choose your Ball2',detail:'Bluetooth window',action:'Cancel'};
   if(/restarting precision stream/i.test(nativeDetail))return {kind:'search',title:'Ball found',detail:'Restarting motion…',action:'Cancel'};
   if(/precision stream/i.test(nativeDetail))return {kind:'search',title:'Ball found',detail:'Starting motion…',action:'Cancel'};
   return {kind:'search',title:'Connecting your ball',detail:'Keep Ball2 nearby',action:'Cancel'};
  }
  if(view.action==='Choose ball')return null;
  if(view.phase==='error'||/timed out|could not reach|browser cannot restore|grant Bluetooth|select it again|permission|Listening for your saved ball/i.test(nativeDetail))
   return {kind:'retry',title:view.title,detail:view.detail,action:view.action};
  return null;
 }
 // One uninterrupted startup surface, even during native passive polling.
 function startupMoment(view,nativeDetail='',elapsed=0){
  if(!view.supported||view.ready||view.phase==='calibrating'||view.action==='Choose ball')return null;
  const choosing=/choose.*bluetooth/i.test(nativeDetail);
  const passive=/Listening for your saved ball/i.test(nativeDetail);
  const permission=/permission|grant Bluetooth|select it again|browser cannot restore/i.test(nativeDetail)&&!view.restoring&&!['connecting','reconnecting'].includes(view.phase)&&!passive;
  const connecting=view.restoring||passive||['connecting','reconnecting'].includes(view.phase);
  if(permission||!connecting)return {kind:'search',title:'Connect your ball',detail:'Tap Connect ball to choose your Ball2.',action:'Connect ball'};
  if(choosing)return {kind:'search',title:'Choose your Ball2',detail:'Choose your ball in the Bluetooth window.',action:'Cancel'};
  const motion=/precision stream/i.test(nativeDetail),grant=/checking your saved Bluetooth|retrying Bluetooth automatically/i.test(nativeDetail);
  return {kind:'search',title:motion?'Waking up your ball':'Finding your Ball2',detail:elapsed>=5000?(motion?'Keep your ball close and still.':grant?'Make sure Bluetooth is on.':'Roll your ball gently to wake it up.'):'Keep your ball close.',action:'Cancel'};
 }
 function failureMoment(diagnostics){
  const failure=diagnostics?.lastFailure;if(!failure)return null;
  const detail=failure.stage==='bluetooth'?'Bluetooth did not finish connecting. Try again.':failure.stage==='setup'?'Ball linked, but setup stopped. Try again.':failure.stage==='header'?'Ball linked, but motion startup did not finish. Try again.':failure.stage==='samples'?'Ball linked, but usable motion did not arrive.':'Ball linked, but no motion arrived. Close other apps using this ball, then try again.';
  return {kind:'retry',title:'Let’s try again',detail,action:'Try again'};
 }
 // Only real sensor readiness restores full color.
 function powerFor(view,learning=false){
  if(view.ready)return learning?'training':'live';
  if(view.phase==='calibrating')return 'aligning';
  if(view.restoring||['connecting','reconnecting'].includes(view.phase))return 'connecting';
  return 'standby';
 }
 // Cover the farthest viewport corner, even on ultrawide TVs and phones.
 function waveGeometry(rect,width,height){
  const x=rect&&rect.width>0?rect.left+rect.width/2:width*.85;
  const y=rect&&rect.height>0?rect.top+rect.height/2:height*.07;
  const cx=Math.max(0,Math.min(width,x)),cy=Math.max(0,Math.min(height,y));
  return {x:cx,y:cy,distance:Math.ceil(Math.hypot(Math.max(cx,width-cx),Math.max(cy,height-cy))+125)};
 }
 function alignmentPercent(value){
  const match=String(value||'').match(/(\d+)\s*%/);return match?Math.max(0,Math.min(100,Number(match[1]))):null;
 }
 // Presentation only: use the same blue-up predicate as the
 // native visible align() routine, without changing its stationary timing.
 function alignmentCoachView({tiltOnly=false,sampleCount=0,lastSampleAt=0,now=0,acceleration=[],stationary=null,targetSamples=800,reading=false}={}){
  const mode=tiltOnly?'tilt':'match',title=tiltOnly?'Hold still':'Blue side up!';
  const view=(state,message,progress=null,seconds=null,accepted=false)=>({mode,title,state,message,progress,seconds,accepted});
  if(!sampleCount||!Number.isFinite(lastSampleAt)||now-lastSampleAt>1000)return view('waiting','Waiting for motion');
  const n=stationary?.n||0;
  const avg=n>0&&Array.isArray(stationary.a)?stationary.a.map(v=>v/n):acceleration;
  const magnitude=Array.isArray(avg)?Math.hypot(...avg):0;
  // Blue-up is directly observable from gravity, independent of heading.
  const limit=typeof ALIGNMENT_BLUE_UP_MIN!=='undefined'?ALIGNMENT_BLUE_UP_MIN:Math.sqrt(3)/2;
  const measurable=magnitude>=8.4&&magnitude<=11.2;
  if(!tiltOnly&&measurable&&avg[1]/magnitude<limit)return view('pose','');
  const accepted=measurable&&(tiltOnly||avg[1]/magnitude>=limit);
  if(reading||!n||!accepted)return view('moving','Hold still!',null,null,accepted);
  const progress=Math.min(99,Math.max(0,Math.floor(n*100/Math.max(1,targetSamples))));
  const confirming=!tiltOnly&&targetSamples>=2800&&n>=targetSamples-400;
  return view(confirming?'confirming':'holding',confirming?'Perfect!':'Hold still!',progress,Math.max(1,Math.ceil((targetSamples-n)/800)),accepted);
 }
 // Preview shares the live quaternion renderer, but owns a temporary camera
 // reference until native calibration succeeds. Never write sensor state.
 const BLUE_UP_AXIS=Object.freeze([0,1,0]);
 function createAlignmentPreview(ball){return ball.createPreviewPose();}
 const alignmentPreviews=new WeakMap();
 function resetAlignmentPreview(doc){
  alignmentPreviews.delete(doc);
  const canvas=doc.getElementById('bzAlignmentBall'),root=doc.getElementById('calibration');
  if(canvas)canvas.hidden=true;
  if(root)delete root.dataset.alignmentLive;
 }
 // Like the lobby ball's frame blend, glide each change over a few frames
 // instead of painting every correction as a jump. Time-based, so 60 Hz
 // and 120 Hz screens feel the same; a long gap shows the pose directly.
 const ALIGNMENT_SMOOTH_MS=45;
 function smoothAlignmentAxis(state,target,now){
  const dt=Number.isFinite(now)&&Number.isFinite(state.at)?now-state.at:Infinity;
  if(Number.isFinite(now))state.at=now;
  if(!state.shown||!(dt>=0&&dt<250)){state.shown=target.slice();return state.shown;}
  const k=1-Math.exp(-dt/ALIGNMENT_SMOOTH_MS),next=state.shown.map((v,i)=>v+(target[i]-v)*k),len=Math.hypot(...next);
  state.shown=len>1e-6?next.map(v=>v/len):target.slice();
  return state.shown;
 }
 function renderAlignmentPreview(doc,input,ball){
  const root=doc.getElementById('calibration'),canvas=doc.getElementById('bzAlignmentBall');
  if(!root||root.hidden||doc.hidden||!canvas||!ball?.previewSurface||!ball?.createPreviewPose)return;
  let state=alignmentPreviews.get(doc);
  if(!state){
   const ctx=canvas.getContext('2d');if(!ctx)return;
   state={preview:createAlignmentPreview(ball),ctx,surface:null,pixels:null,axis:null,target:null,shown:null,at:null,size:0,live:false};
   alignmentPreviews.set(doc,state);
  }
  // Size to actual device pixels (not a fixed upscaled thumbnail). The
  // parent is measurable even on the first frame before the canvas is shown.
  const win=doc.defaultView,cssSize=canvas.parentElement?.clientWidth||canvas.clientWidth||canvas.width;
  const size=Math.min(1024,Math.max(2,Math.round(cssSize*(win?.devicePixelRatio||1))));
  const resized=state.size!==size;
  if(resized){
   canvas.width=canvas.height=size;state.size=size;
   state.surface=ball.previewSurface(size);state.pixels=state.ctx.createImageData(size,size);
  }
  const measured=state.preview.sample(input);
  if(measured)state.target=measured;
  const axis=smoothAlignmentAxis(state,state.target||BLUE_UP_AXIS,input?.now);
  if(resized||!state.axis||Math.hypot(...axis.map((v,i)=>v-state.axis[i]))>.003){
   state.surface.draw(state.pixels.data,axis);state.ctx.putImageData(state.pixels,0,0);state.axis=axis;
  }
  canvas.hidden=false;
  if(measured&&!state.live){
   state.live=true;root.dataset.alignmentLive='true';
   // Existing quiet, mute-aware menu sound. Once per visible alignment,
   // not per sample, and never on the static placeholder.
   try{win?.BallZConsoleTone?.('wake');}catch{}
  }
 }
 function renderAlignmentCoach(doc,view){
  const get=id=>doc.getElementById(id),root=get('calibration'),title=get('bzAlignmentTitle'),status=get('calProgress'),bar=get('bzAlignmentProgress'),tilt=get('tiltOnly');
  if(!root||!status||!bar)return;
  if(root.dataset.alignmentState!==view.state)root.dataset.alignmentState=view.state;
  if(root.dataset.alignmentMode!==view.mode)root.dataset.alignmentMode=view.mode;
  if(root.dataset.alignmentAccepted!==String(view.accepted))root.dataset.alignmentAccepted=String(view.accepted);
  const set=(node,copy)=>{if(node&&node.textContent!==copy)node.textContent=copy;};
  set(title,view.title);set(status,view.message);
  const count=get('bzAlignmentCountdown');if(count){const holding=view.seconds!==null;count.hidden=!holding;set(count,holding?String(view.seconds):'');}
  const progress=view.progress===null?'':String(view.progress);
  if(status.dataset.progress!==progress){status.dataset.progress=progress;root.style?.setProperty('--bz-grip-progress', (progress||'0')+'%');}
  if(view.progress===null){if(!bar.hidden)bar.hidden=true;}
  else{if(bar.value!==view.progress)bar.value=view.progress;if(bar.hidden)bar.hidden=false;}
  // Preserve the native compatibility node, not a second grip choice.
  if(tilt)tilt.hidden=true;
 }
 let snapshot=()=>describe(),mounted=false,mountedWindow=null;
 function mount(win){
  if(mounted)return;
  const doc=win.document,get=id=>doc.getElementById(id),connect=get('connect'),nativeStatus=get('connectionStatus'),nativeDetail=get('connectionDetail');
  const bar=connect?.closest('.connection');if(!bar||!nativeStatus||!nativeDetail)return;
  mounted=true;mountedWindow=win;
  // Keep original labels intact; engineering and game hooks still read them.
  // In launcher and lobbies only, expose the friendlier rendering to players.
  const copy=nativeStatus.parentElement,heading=doc.createElement('strong'),detail=doc.createElement('small');
  heading.className='bz-connection-title';detail.className='bz-connection-detail';
  nativeStatus.classList.add('bz-connection-native');nativeDetail.classList.add('bz-connection-native');
  copy.append(heading,detail);bar.classList.add('bz-connection-ux');
  function read(){
   let remembered=false,restoringNow=false,nickname='';
   try{remembered=!!win.localStorage.getItem('ballz-device');}catch{}
   // Native pending restore is deliberately read-only. No duplicate getDevices.
   try{restoringNow=typeof restoring!=='undefined'&&!!restoring;}catch{}
   const currentPhase=bar.dataset.state||'disconnected';
   if(currentPhase==='ready')try{nickname=win.BallZMyBall?.nickname()||'';}catch{}
   const owner=doc.body.dataset.bzMenuOwner==='ball'?'ball':'mouse';
   return describe({supported:!!win.navigator?.bluetooth&&typeof win.navigator.bluetooth.requestDevice==='function',
     phase:currentPhase,remembered,nativeDetail:nativeDetail.textContent,nativeAction:connect.textContent,owner,nickname,restoring:restoringNow});
  }
  // The prominent moment is nonmodal and out of document flow. The existing
  // calibration UI and original connect/disconnect buttons remain authoritative.
  const moment=get('bzConnectionMoment'),momentTitle=get('bzMomentTitle'),momentDetail=get('bzMomentDetail'),momentAction=get('bzMomentAction'),momentOther=get('bzMomentOther');
  const calProgress=get('calProgress'),alignmentBar=get('bzAlignmentProgress');
  let startup=!!doc.documentElement?.dataset?.bzBootConnecting;
  let startupAt=win.BallZBootConnectionAt??win.performance?.now?.()??0,hintTimer=null;
  if(win.BallZBootHintTimer!==undefined)win.clearTimeout(win.BallZBootHintTimer);
  if(momentAction)momentAction.onclick=null;
  function endStartup(){
   startup=false;
   if(doc.documentElement?.dataset)delete doc.documentElement.dataset.bzBootConnecting;
   if(hintTimer!==null){win.clearTimeout(hintTimer);hintTimer=null;}
  }
  let seenSession=false,momentKind='',momentTimer=null,momentKey='';
  function dismissMoment(){
   if(momentTimer!==null){win.clearTimeout(momentTimer);momentTimer=null;}
   if(moment)moment.hidden=true;momentKind='';momentKey='';
  }
  function presentMoment(item,autoHide=0){
   if(!moment||!momentTitle||!momentDetail||!momentAction)return;
   // Follow the engine: offered whenever a saved ball can be replaced.
   if(momentOther)momentOther.hidden=!['search','retry'].includes(item.kind)||get('changeBall')?.hidden!==false;
   const key=JSON.stringify(item);
   if(key===momentKey&&!moment.hidden)return;
   if(momentTimer!==null){win.clearTimeout(momentTimer);momentTimer=null;}
   momentKey=key;momentKind=item.kind;moment.dataset.kind=item.kind;
   momentTitle.textContent=item.title;momentDetail.textContent=item.detail;momentDetail.hidden=!item.detail;
   momentAction.hidden=!item.action;momentAction.textContent=item.action||'';
   moment.hidden=false;
   if(autoHide)momentTimer=win.setTimeout(dismissMoment,autoHide);
  }
  function renderMoment(view){
   if(!moment)return;
   const failure=!view.ready&&view.phase!=='calibrating'&&typeof connectionDiagnostics==='function'?failureMoment(connectionDiagnostics()):null;
   if(failure){endStartup();presentMoment(failure);return;}
   if(startup){
    const elapsed=win.performance.now()-startupAt;
    const item=startupMoment(view,nativeDetail.textContent,elapsed);
    if(item){
     presentMoment(item);
     if(elapsed<5000&&hintTimer===null)hintTimer=win.setTimeout(()=>{hintTimer=null;render();},5000-elapsed);
     return;
    }
    endStartup();
   }
   if(view.ready&&win.BallZConnectIntro?.pending){dismissMoment();return;}
   const item=momentFor(view,nativeDetail.textContent);
   if(item?.kind==='search'){seenSession=true;presentMoment(item);return;}
   // Passive wake discovery has no task for the player. Keep the persistent
   // header available without covering the menu with a repeating retry card.
   if(item?.kind==='retry'&&/Listening for your saved ball/i.test(nativeDetail.textContent)){seenSession=false;dismissMoment();return;}
   if(item?.kind==='align'){seenSession=true;dismissMoment();return;}
   if(item?.kind==='success'&&seenSession){seenSession=false;if(menuVisible()){dismissMoment();return;}presentMoment(item,1500);return;}
   if(item?.kind==='success'&&momentKind==='success')return;
   if(seenSession){
    seenSession=false;
    if(item?.kind==='retry'){presentMoment(item,6400);return;}
   }
   if(momentKind==='retry'&&item?.kind==='retry')return;
   dismissMoment();
  }
  if(momentAction)momentAction.addEventListener('click',()=>{
   if(momentKind==='search'&&momentAction.textContent==='Cancel'){endStartup();get('disconnect')?.click();dismissMoment();}
   else if(momentKind==='search')connect.click();
   if(momentKind==='retry')connect.click();
  });
  momentOther?.addEventListener('click',()=>{endStartup();dismissMoment();get('changeBall')?.click();});
  const diagnostics=get('bzMomentDiagnostics');
  diagnostics?.addEventListener('click',async()=>{
   try{
    await win.navigator.clipboard.writeText(JSON.stringify({...connectionDiagnostics(),report:connectionReport()},null,2));
    diagnostics.textContent='Diagnostics copied';
   }catch{diagnostics.textContent='Copy failed · use Motion Lab';}
  });
  if(get('bzAlignCancel')&&!get('bzAlignCancel').onclick)get('bzAlignCancel').onclick=()=>get('disconnect')?.click();
  if(calProgress&&alignmentBar){
   let previous;
   const updateAlignment=()=>{
    const coachProgress=calProgress.dataset?.progress;const n=coachProgress===undefined?alignmentPercent(calProgress.textContent):coachProgress===''?null:Number(coachProgress);if(n===previous)return;previous=n;
    if(n===null)alignmentBar.removeAttribute('value');else alignmentBar.value=n;
   };
   new win.MutationObserver(updateAlignment).observe(calProgress,{childList:true,subtree:true,characterData:true});
   updateAlignment();
  }
  let currentView=null;
  // The menu render runs every frame. Reuse the last observed presentation
  // rather than repeatedly reading stored identity or profile data.
  snapshot=()=>currentView||read();
  let last='',restoreTimer=0,power='standby',unlockTimer=null;
  const wave=get('bzPowerWave');
  function menuVisible(){return !!(doc.body.classList.contains?.('bz-console-home')||doc.body.dataset.bzGameMenu);}
  function reduced(){return !!(get('bzConsole')?.classList.contains?.('bz-reduce')||win.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);}
  function stopWave(){
   if(doc.body.dataset.bzPowerWave==='true')doc.body.dataset.bzPowerWave='false';
   if(wave&&wave.parentElement!==doc.body&&wave.parentElement)doc.body.append(wave);
  }
  function startWave(){
   if(!wave||!menuVisible()||doc.hidden||reduced()||!win.CSS?.registerProperty||!win.CSS.supports('backdrop-filter','grayscale(1)'))return;
   // The indicator is an orb on the launcher and a live dot in game lobbies.
   const orb=bar.querySelector('.bz-pair-orb'),dot=bar.querySelector('.dot');
   const orbRect=orb?.getBoundingClientRect(),rect=win.BallZConnectIntro?.takeOrigin()||(orbRect?.width?orbRect:dot?.getBoundingClientRect()||bar.getBoundingClientRect());
   // A new ball can be connected from a guided game lobby too. Render the
   // same wave in that top-layer dialog, not behind it.
   const lobby=doc.getElementById('bzGuidedSetup');if(lobby?.open&&wave.parentElement!==lobby)lobby.append(wave);
   const g=waveGeometry(rect,win.innerWidth,win.innerHeight);
   wave.style.setProperty('--bz-wave-x',g.x+'px');
   wave.style.setProperty('--bz-wave-y',g.y+'px');
   wave.style.setProperty('--bz-wave-distance',g.distance+'px');
   doc.body.dataset.bzPowerWave='true';
  }
  function finishUnlock(){doc.body.dataset.bzUnlockEffect='false';stopWave();unlockTimer=null;}

  function renderPower(view){
   const learning=!!win.BallZConnectIntro?.observe({ready:view.ready,id:typeof device!=='undefined'&&device?.id?String(device.id):null,eligible:menuVisible()&&!(typeof remoteOn!=='undefined'&&remoteOn)});
   const next=powerFor(view,learning),wasLive=power==='live';
   if(doc.body.dataset.bzBallPower!==next)doc.body.dataset.bzBallPower=next;
   power=next;
   if(next==='live'&&!wasLive){
    seenSession=true;
    doc.body.dataset.bzUnlockEffect='true';
    startWave();
    if(unlockTimer!==null)win.clearTimeout(unlockTimer);
    unlockTimer=win.setTimeout(finishUnlock,2000);
    doc.dispatchEvent(new win.CustomEvent('ballz:arcade-unlocked',{detail:view}));
   }else if(next!=='live'&&wasLive){
    if(unlockTimer!==null)win.clearTimeout(unlockTimer);finishUnlock();
   }
   // Never carry a menu effect over an active game or resume it on focus.
   if(!menuVisible()||doc.hidden||reduced())stopWave();
  }
  function render(){
   const view=read(),key=JSON.stringify(view);currentView=view;renderPower(view);renderMoment(view);
   if(view.restoring&&!restoreTimer){restoreTimer=win.setTimeout(()=>{restoreTimer=0;render();},200);}
   if(key===last)return;last=key;
   bar.dataset.bzSupported=String(view.supported);
   bar.dataset.bzConnectionOwner=view.owner;
   bar.dataset.bzRemembered=String(view.remembered);
   bar.dataset.bzRestoring=String(view.restoring);
   heading.textContent=view.title;detail.textContent=view.detail;
   doc.dispatchEvent(new win.CustomEvent('ballz:connection-ui',{detail:view}));
  }
  const observer=new win.MutationObserver(render);
  observer.observe(nativeStatus,{childList:true,subtree:true,characterData:true});
  observer.observe(nativeDetail,{childList:true,subtree:true,characterData:true});
  observer.observe(bar,{attributes:true,attributeFilter:['data-state']});
  observer.observe(doc.body,{attributes:true,attributeFilter:['data-bz-menu-owner','data-bz-game-menu','data-bz-controller-state','class']});
  doc.addEventListener('visibilitychange',render);
  win.addEventListener('resize',stopWave);
  win.addEventListener('focus',render);
  win.addEventListener('storage',render);
  // Same document nickname edits do not emit a storage event; panel can notify.
  doc.addEventListener('ballz:profile-changed',render);
  doc.addEventListener('ballz:intro-complete',render);
  doc.addEventListener('submit',event=>{if(event.target?.matches?.('.bz-player-nickname-form'))win.setTimeout(render,0);});
  render();
  // Early restore may discover multiple saved balls before this UI mounts.
  // Present the same explicit selection rather than silently picking one.
  if(typeof chooseAmongBalls!=='undefined'&&chooseAmongBalls&&typeof showKnownBallChoices==='function')showKnownBallChoices();
 }
 // Multiple already-authorized balls: choose in BallZ without another
 // native pairing flow. A new device still uses Chrome's own chooser.
 function chooseKnown(balls,onPick,onNew,onRename){
  if(!mounted||!Array.isArray(balls)||balls.length<2)return false;
  const doc=mountedWindow.document;
  let existing=doc.getElementById('bzKnownBallPicker');if(existing?.open)return true;
  existing?.remove();
  const dialog=doc.createElement('dialog');
  if(typeof dialog.showModal!=='function')return false;
  dialog.id='bzKnownBallPicker';dialog.className='bz-known-ball-picker';dialog.setAttribute('aria-labelledby','bzBallPickerTitle');
  const title=doc.createElement('h2');title.id='bzBallPickerTitle';title.textContent='Choose your ball';
  const desc=doc.createElement('p');desc.textContent='Which ball are you playing with?';
  const list=doc.createElement('div');list.className='bz-known-ball-list';
  const dismiss=()=>{dialog.close();dialog.remove();};
  const button=(label,action,cls='')=>{const el=doc.createElement('button');el.type='button';el.className=cls;el.textContent=label;el.addEventListener('click',action);return el};
  for(const ball of balls){
   const choice=button(ball.name,()=>{dismiss();onPick(ball.id)},'bz-known-ball-choice');
   const label=()=>{choice.textContent=ball.name;if(ball.last){const tag=doc.createElement('small');tag.textContent='Last used';choice.append(tag);}};label();
   if(!onRename){list.append(choice);continue;}
   const row=doc.createElement('div');row.className='bz-known-ball-row';
   const rename=button('',()=>edit(),'bz-known-ball-rename');
   const caption=()=>{rename.textContent=ball.nickname?'Rename':'Name';rename.setAttribute('aria-label',(ball.nickname?'Rename ':'Name ')+ball.name);};caption();
   row.append(choice,rename);list.append(row);
   function edit(){
    const form=doc.createElement('form'),input=doc.createElement('input'),save=doc.createElement('button');
    form.className='bz-known-ball-edit';
    input.type='text';input.maxLength=24;input.autocomplete='off';input.value=ball.nickname||'';input.placeholder='Name this ball';input.setAttribute('aria-label','Name for '+ball.name);
    save.type='submit';save.textContent='Save';
    const finish=()=>{form.replaceWith(row);rename.focus();};
    form.append(input,save,button('Cancel',finish));
    form.addEventListener('submit',event=>{event.preventDefault();Object.assign(ball,onRename(ball.id,input.value));label();caption();finish();});
    // Typing must not reach game shortcuts; Escape leaves the editor only.
    form.addEventListener('keydown',event=>{event.stopPropagation();if(event.key==='Escape'){event.preventDefault();finish();}});
    row.replaceWith(form);input.focus();input.select();
   }
  }
  const actions=doc.createElement('div');actions.className='bz-known-ball-actions';
  actions.append(button('Not now',dismiss),button('Connect a new ball',()=>{dismiss();onNew()}));
  dialog.append(title,desc,list,actions);dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  doc.body.append(dialog);try{dialog.showModal();return true;}catch{dialog.remove();return false;}
 }
 return {describe,momentFor,startupMoment,failureMoment,powerFor,waveGeometry,alignmentPercent,alignmentCoachView,renderAlignmentCoach,createAlignmentPreview,smoothAlignmentAxis,renderAlignmentPreview,resetAlignmentPreview,mount,chooseKnown,snapshot:()=>snapshot()};
});

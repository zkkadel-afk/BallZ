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
   title='Align your ball';detail=nativeDetail.toLowerCase().includes('hold the ball still')?'Keep your ball still.':'Red side forward · Hold still';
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
 // Presentation only: use the same horizontal-red-axis predicate as the
 // native align() routine, without changing its actual sample/pose gates.
 function alignmentCoachView({tiltOnly=false,sampleCount=0,lastSampleAt=0,now=0,acceleration=[],stationary=null,targetSamples=800,reading=false}={}){
  const mode=tiltOnly?'tilt':'match',title=tiltOnly?'Hold still':'Match the ball!';
  const view=(state,message,progress=null,seconds=null)=>({mode,title,state,message,progress,seconds});
  if(!sampleCount||!Number.isFinite(lastSampleAt)||now-lastSampleAt>1000)return view('waiting','Waiting for motion');
  const n=stationary?.n||0;
  const avg=n>0&&Array.isArray(stationary.a)?stationary.a.map(v=>v/n):acceleration;
  const magnitude=Array.isArray(avg)?Math.hypot(...avg):0;
  // Native alignment requires a horizontal red-blue axis, not observable yaw.
  if(!tiltOnly&&magnitude>=8.4&&magnitude<=11.2&&Math.abs(avg[1]/magnitude)>.35)return view('pose','Turn the green stripe upright');
  if(reading||!n)return view('moving','Hold the ball still');
  const progress=Math.min(99,Math.max(0,Math.floor(n*100/Math.max(1,targetSamples))));
  const confirming=!tiltOnly&&targetSamples>=2800&&n>=targetSamples-400;
  return view(confirming?'confirming':'holding',confirming?'Perfect match!':'Hold still!',progress,Math.max(1,Math.ceil((targetSamples-n)/800)));
 }
 // Read-only preview: gravity establishes up; the horizontal heading is a
 // reference, not a claim about where the player is standing. Relative turns
 // use the native gyro integration even before calDone becomes true.
 const vectorDot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
 const vectorCross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const vectorUnit=a=>{const len=Math.hypot(...a);return len>1e-6?a.map(v=>v/len):null;};
 const vectorProject=(v,up)=>v.map((x,i)=>x-vectorDot(v,up)*up[i]);
 function rotate(q,v){const [w,x,y,z]=q,p=[x,y,z],t=vectorCross(p,v).map(n=>2*n),c=vectorCross(p,t);return v.map((n,i)=>n+w*t[i]+c[i]);}
 function createAlignmentPreview(){
  let basis=null,lastCount=0,lastAt=-Infinity;
  function reset(){basis=null;lastCount=0;lastAt=-Infinity;}
  function sample({quaternion,acceleration,sampleCount=0,lastSampleAt,now=0}={}){
   if(!sampleCount||!Number.isFinite(lastSampleAt)||now-lastSampleAt>1000||
      !Array.isArray(quaternion)||quaternion.length!==4||!quaternion.every(Number.isFinite))return null;
   const q=vectorUnit(quaternion);if(!q)return null;
   if(sampleCount<lastCount||lastSampleAt-lastAt>1000)reset();
   const blue=rotate(q,[0,1,0]);
   if(!basis){
    if(!Array.isArray(acceleration)||acceleration.length!==3||!acceleration.every(Number.isFinite))return null;
    const magnitude=Math.hypot(...acceleration);if(magnitude<8.4||magnitude>11.2)return null;
    const up=vectorUnit(rotate(q,vectorUnit(acceleration)));
    // Show the seam at first glance. This is an arbitrary preview camera,
    // not a pose to copy or a substitute for the physical red-side cue.
    let right=vectorUnit(vectorProject(blue,up));
    if(Math.abs(vectorDot(blue,up))>.98)right=vectorUnit(vectorProject(rotate(q,[1,0,0]),up));
    if(!right)return null;
    const front=vectorCross(right,up),c=Math.sqrt(3)/2,s=.5;
    basis=[right.map((v,i)=>c*v+s*front[i]),up,front.map((v,i)=>c*v-s*right[i])];
   }
   lastCount=sampleCount;lastAt=lastSampleAt;
   return vectorUnit(basis.map(v=>vectorDot(blue,v)));
  }
  return {sample,reset};
 }
 const alignmentPreviews=new WeakMap();
 function resetAlignmentPreview(doc){
  alignmentPreviews.delete(doc);
  const canvas=doc.getElementById('bzAlignmentBall'),live=doc.getElementById('bzAlignmentLive');
  if(canvas)canvas.hidden=true;if(live)live.hidden=true;
 }
 function renderAlignmentPreview(doc,input,ball){
  const root=doc.getElementById('calibration'),canvas=doc.getElementById('bzAlignmentBall'),live=doc.getElementById('bzAlignmentLive');
  if(!root||root.hidden||doc.hidden||!canvas||!ball?.sphere||!ball?.paint)return;
  let state=alignmentPreviews.get(doc);
  if(!state){
   const ctx=canvas.getContext('2d');if(!ctx)return;
   state={preview:createAlignmentPreview(),ctx,points:ball.sphere(canvas.width),pixels:ctx.createImageData(canvas.width,canvas.height),axis:null,paintAt:-Infinity};
   alignmentPreviews.set(doc,state);
  }
  const axis=state.preview.sample(input);
  if(live)live.hidden=!axis;
  if(!axis)return; // freeze the last genuine view on stale data
  if(input.now-state.paintAt>=32&&(!state.axis||axis.some((v,i)=>Math.abs(v-state.axis[i])>.0015))){
   ball.paint(state.pixels.data,state.points,axis);state.ctx.putImageData(state.pixels,0,0);state.axis=axis;state.paintAt=input.now;
  }
  root.dataset.tiltDirection=axis[0]*axis[1]>=0?'clockwise':'counterclockwise';
  canvas.hidden=false;
 }
 function renderAlignmentCoach(doc,view){
  const get=id=>doc.getElementById(id),root=get('calibration'),title=get('bzAlignmentTitle'),status=get('calProgress'),bar=get('bzAlignmentProgress'),tilt=get('tiltOnly');
  if(!root||!status||!bar)return;
  if(root.dataset.alignmentState!==view.state)root.dataset.alignmentState=view.state;
  if(root.dataset.alignmentMode!==view.mode)root.dataset.alignmentMode=view.mode;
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
  const moment=get('bzConnectionMoment'),momentTitle=get('bzMomentTitle'),momentDetail=get('bzMomentDetail'),momentAction=get('bzMomentAction');
  const calProgress=get('calProgress'),alignmentBar=get('bzAlignmentProgress');
  let seenSession=false,momentKind='',momentTimer=null,momentKey='';
  function dismissMoment(){
   if(momentTimer!==null){win.clearTimeout(momentTimer);momentTimer=null;}
   if(moment)moment.hidden=true;momentKind='';momentKey='';
  }
  function presentMoment(item,autoHide=0){
   if(!moment||!momentTitle||!momentDetail||!momentAction)return;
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
   if(momentKind==='search')get('disconnect')?.click();
   if(momentKind==='retry')connect.click();
  });
  const diagnostics=get('bzMomentDiagnostics');
  diagnostics?.addEventListener('click',async()=>{
   try{
    await win.navigator.clipboard.writeText(JSON.stringify(connectionDiagnostics(),null,2));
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
 function chooseKnown(balls,onPick,onNew){
  if(!mounted||!Array.isArray(balls)||balls.length<2)return false;
  const doc=mountedWindow.document;
  let existing=doc.getElementById('bzKnownBallPicker');if(existing?.open)return true;
  existing?.remove();
  const dialog=doc.createElement('dialog');
  if(typeof dialog.showModal!=='function')return false;
  dialog.id='bzKnownBallPicker';dialog.className='bz-known-ball-picker';dialog.setAttribute('aria-labelledby','bzBallPickerTitle');
  const title=doc.createElement('h2');title.id='bzBallPickerTitle';title.textContent='Choose your ball';
  const desc=doc.createElement('p');desc.textContent='Select a previously connected Ball2.';
  const list=doc.createElement('div');list.className='bz-known-ball-list';
  const dismiss=()=>{dialog.close();dialog.remove();};
  const button=(label,action,cls='')=>{const el=doc.createElement('button');el.type='button';el.className=cls;el.textContent=label;el.addEventListener('click',action);return el};
  for(const ball of balls)list.append(button(ball.name,()=>{dismiss();onPick(ball.id)},'bz-known-ball-choice'));
  const actions=doc.createElement('div');actions.className='bz-known-ball-actions';
  actions.append(button('Not now',dismiss),button('Connect a new ball',()=>{dismiss();onNew()}));
  dialog.append(title,desc,list,actions);dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  doc.body.append(dialog);try{dialog.showModal();return true;}catch{dialog.remove();return false;}
 }
 return {describe,momentFor,powerFor,waveGeometry,alignmentPercent,alignmentCoachView,renderAlignmentCoach,createAlignmentPreview,renderAlignmentPreview,resetAlignmentPreview,mount,chooseKnown,snapshot:()=>snapshot()};
});

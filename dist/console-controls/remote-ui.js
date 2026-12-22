/* Browser-only remote controller. Actions are restricted to a safe allowlist;
   practice records observations without causing site navigation. */
const remoteMotion=new RemoteMotion(),remotePages=['studio','lab','home','remote'];
const remoteTitles={studio:'Calibrate',lab:'Motion Lab',home:'Arcade',remote:'Remote'};
const remoteTests=[['btnLeft','Tap red — left'],['btnRight','Tap blue — right'],['btnSelect','Green tap — select'],['btnBack','Toss & catch — back'],['mouseLeft','Tilt left — cursor left'],['mouseRight','Tilt right — cursor right'],['mouseUp','Tilt forward — cursor up'],['mouseDown','Tilt backward — cursor down'],['mouseClick','Aim at target and tap blue']];
let remoteOn=false,remoteIsPractice=true,remoteReady=false,remotePhaseValue='disconnected',remoteLog=[],remoteDone={},remoteLastAt=0,remoteLastFrame=0,remoteLastScroll=0,remotePointer={x:0,y:0},remoteAim={x:0,y:0},remoteHighlight=null,remoteHistory=[],remoteGesture=null,remoteDeviceKey='',remoteConfig={},remoteScrollTotal=0;
const remoteText=(id,t)=>{const el=$(id);if(el.textContent!==t)el.textContent=t;};
function remoteStorageKey(){return 'ballz-remote-v1:'+encodeURIComponent(studioDeviceId||'none');}
function remoteRead(){const key=remoteStorageKey();if(key===remoteDeviceKey)return;remoteDeviceKey=key;let saved={};try{saved=JSON.parse(localStorage.getItem(key)||'{}')||{};}catch{}remoteConfig={bindings:saved.bindings||{},reverseX:!!saved.reverseX,reverseY:!!saved.reverseY,reverseScroll:!!saved.reverseScroll,duration:[2.5,5,8,12].includes(saved.duration)?saved.duration:2.5};remoteDone=saved.done||{};remoteLog=Array.isArray(saved.log)?saved.log.slice(-50):[];
 remoteMotion.reverseX=remoteConfig.reverseX;remoteMotion.reverseY=remoteConfig.reverseY;remoteMotion.reverseScroll=remoteConfig.reverseScroll;
 $('remoteReverseX').checked=remoteConfig.reverseX;$('remoteReverseY').checked=remoteConfig.reverseY;$('remoteReverseScroll').checked=remoteConfig.reverseScroll;$('remoteGestureDuration').value=String(remoteConfig.duration);$('remoteGestureEnable').checked=false;remoteChecklist();remoteRenderGestures();}
function remoteSave(){try{localStorage.setItem(remoteStorageKey(),JSON.stringify({...remoteConfig,done:remoteDone,log:remoteLog}));}catch{}}
function remoteChecklist(){const root=$('remoteChecklist');root.replaceChildren();for(let i=0;i<remoteTests.length;i++){if(i===0||i===4){const h=document.createElement('div');h.className='remote-check-group';h.textContent=i===0?'NAVIGATION':'AIR MOUSE';root.append(h);}const [id,label]=remoteTests[i],row=document.createElement('div'),mark=document.createElement('span'),copy=document.createElement('span');row.className='remote-check';row.dataset.done=String(!!remoteDone[id]);mark.className='remote-check-mark';mark.textContent=remoteDone[id]?'✓':'○';copy.textContent=label;row.append(mark,copy);root.append(row);}remoteText('remoteProgress',remoteTests.filter(([id])=>remoteDone[id]).length+'/'+remoteTests.length);}
function remoteRecord(action,details=''){remoteText('remoteCommand',action);remoteLog.push({at:new Date().toISOString(),mode:remoteMotion.mode,practice:remoteIsPractice,action,details});if(remoteLog.length>50)remoteLog.shift();remoteSave();}
function remotePass(id,detail){if(!remoteTests.some(t=>t[0]===id))return;if(!remoteDone[id]){remoteDone[id]=true;remoteRecord(remoteTests.find(t=>t[0]===id)[1],detail);remoteChecklist();}else remoteText('remoteCommand',remoteTests.find(t=>t[0]===id)[1]);}
function remoteAllowed(){return remotePhaseValue==='ready'&&!round&&!studioCapture&&!gestureCapture&&!['color','spin','tests','price','golf'].includes(page)&&!document.hidden;}
function remoteRemoveHighlight(){if(remoteHighlight)remoteHighlight.classList.remove('remote-highlight');remoteHighlight=null;}
function remoteUpdateUI(){
 const s=!remoteOn?'Remote off':remoteMotion.state==='align'?'Finding your neutral grip':remoteReady?(remoteIsPractice?'Practice active':'Live remote active'):'Waiting for motion';
 remoteText('remoteState',s);$('remoteState').dataset.active=String(remoteOn);$('remoteStart').disabled=remoteOn||!remoteAllowed();$('remoteAlign').disabled=!remoteOn;$('remoteStop').disabled=!remoteOn;$('remoteLive').disabled=!remoteOn||!remoteReady||!remoteIsPractice;$('remotePractice').disabled=!remoteOn||remoteIsPractice;$('remoteFloating').hidden=!remoteOn||remoteIsPractice;
 document.body.classList.toggle('remote-live',remoteOn&&!remoteIsPractice);$('remoteNav').setAttribute('aria-pressed',String(remoteMotion.mode==='nav'));$('remoteMouse').setAttribute('aria-pressed',String(remoteMotion.mode==='mouse'));remoteText('remoteModeTitle',remoteMotion.mode==='nav'?'Navigation':'Air Mouse');remoteText('remotePadLabel',remoteIsPractice?'Practice area':'Live website control');$('remoteTarget').hidden=!remoteOn||!remoteIsPractice||remoteMotion.mode!=='mouse';$('remotePracticeCursor').hidden=!remoteOn||!remoteIsPractice||remoteMotion.mode!=='mouse';$('remoteCursor').hidden=!remoteOn||remoteIsPractice||!remoteReady||remoteMotion.mode!=='mouse'||!!remoteGesture;
 remoteText('remoteFloatStatus',remoteMotion.mode==='mouse'?'Air Mouse active':'Navigation active');remoteText('remoteFloatHint',remoteGesture?'Listening for a shortcut…':remoteMotion.state==='align'?'Hold a steady neutral grip':remoteMotion.mode==='nav'?'Red left · Blue right · Green select · Shake menu · Toss back':'Blue selects · Red goes back');remoteGestureUI();
}
function remoteSetPointer(){const rect=$('remotePad').getBoundingClientRect();remotePointer=remoteIsPractice?{x:rect.width*.5,y:rect.height*.5}:{x:innerWidth*.5,y:innerHeight*.43};remoteAim={...remotePointer};}
function remoteAlignGrip(){
 if(!remoteOn||!remoteAllowed())return;
 remoteGesture=null;remoteMotion.arm();remoteReady=false;remoteLastAt=performance.now();remoteScrollTotal=0;remoteRemoveHighlight();remoteText('remoteGuide','Hold the red side toward you, green groove vertical. Keep the ball still until it says ready.');remoteText('remoteSignal','Finding neutral grip…');remoteSetPointer();remoteUpdateUI();
}
function remoteStart(practice=true){if(!remoteAllowed())return;remoteRead();remoteOn=true;remoteIsPractice=practice;remoteHistory=[];remoteLastFrame=0;remoteAlignGrip();}
function remoteStop(reason='Remote turned off.'){remoteOn=false;remoteReady=false;remoteGesture=null;$('remoteGestureEnable').checked=false;remoteMotion.stop();remoteRemoveHighlight();remoteText('remoteGuide',reason);remoteText('remoteSignal','Remote off');$('remoteMeter').style.width='0%';remoteUpdateUI();}
function remoteSetMode(mode){
 if(remoteMotion.mode===mode)return;remoteMotion.mode=mode;
 if(remoteOn)remoteAlignGrip();else remoteUpdateUI();
}
function remotePhase(p){remotePhaseValue=p;remoteRead();if(p!=='ready'&&remoteOn)remoteStop('Connection interrupted. Remote is off; start again after connecting.');else remoteUpdateUI();}
function remotePageChange(old,p){
 if(!remoteOn)return;if(['color','spin','tests','price','golf'].includes(p)){remoteStop('Remote turned off for a game or raw diagnostics.');return;}
 if(remoteIsPractice&&p!=='remote'){remoteStop('Practice ended when you left the Remote page.');return;}
 if(old!==p){remoteRemoveHighlight();if(!remoteBackGoing){remoteHistory.push(old);if(remoteHistory.length>20)remoteHistory.shift();}}
}
function remoteSample(a,g){
 if(!remoteOn)return;remoteLastAt=performance.now();
 if(!remoteAllowed()){remoteStop('Remote paused for another recording or activity.');return;}
 if(remoteGesture){
  const c=remoteGesture;if(c.wait>0){c.wait--;return;}
  if(Math.hypot(...a)<.35*9.81){if((c.low=(c.low||0)+1)>=100){remoteStop('Remote turned off: flight detected during shortcut.');return;}}else c.low=0;
  if(c.rows.length<c.samples)c.rows.push([...(typeof rawAccel!=='undefined'?rawAccel:a),...g]);
  if(c.rows.length>=c.samples)c.complete=true;
  return;
 }
 remoteMotion.push(a,g);
}
function remoteSafe(el){
 if(!el||!el.isConnected||el.closest('[hidden]')||el.disabled||el.getAttribute('aria-disabled')==='true')return false;
 if(el.closest('#remoteFloating')||el.closest('#remote'))return el.id==='remoteReturn'||el.id==='remoteStopGlobal'||el.id==='remoteTeach';
 return el.matches('button[data-page], summary, [data-remote-safe="true"]')&&(!el.dataset.page||remotePages.includes(el.dataset.page)||['color','spin','golf'].includes(el.dataset.page));
}
function remoteTargetForMode(){
 if(remoteMotion.mode==='mouse'){
  const el=document.elementFromPoint(remotePointer.x,remotePointer.y)?.closest('button,summary,[data-remote-safe="true"]');return remoteSafe(el)?el:null;
 }
 const fixed=document.activeElement;if(remoteSafe(fixed)&&fixed.getBoundingClientRect().top>=0&&fixed.getBoundingClientRect().bottom<=innerHeight)return fixed;
 const els=[...document.querySelectorAll('button[data-page], summary, [data-remote-safe="true"]')].filter(el=>remoteSafe(el)&&!el.classList.contains('active')&&el.getBoundingClientRect().height>0&&el.getBoundingClientRect().top>=70&&el.getBoundingClientRect().bottom<innerHeight-30);
 const center=innerHeight*.48;els.sort((a,b)=>Math.abs((a.getBoundingClientRect().top+a.getBoundingClientRect().bottom)/2-center)-Math.abs((b.getBoundingClientRect().top+b.getBoundingClientRect().bottom)/2-center));return els[0]||null;
}
function remoteHighlightTarget(el){if(el===remoteHighlight)return;remoteRemoveHighlight();remoteHighlight=el;if(el)el.classList.add('remote-highlight');}
let remoteBackGoing=false;
function remoteGoBack(){let p;while(remoteHistory.length&&!p){const a=remoteHistory.pop();if(a!==page&&remotePages.includes(a))p=a;}remoteBackGoing=true;showPage(p||'remote');remoteBackGoing=false;}
function remotePracticeClick(){const a=$('remotePad').getBoundingClientRect(),b=$('remoteTarget').getBoundingClientRect(),x=remotePointer.x+a.left,y=remotePointer.y+a.top;if(x>=b.left&&x<=b.right&&y>=b.top&&y<=b.bottom){remotePass('mouseClick','Cursor within target when blue tapped');remoteText('remoteGuide','Target selected! Your Air Mouse test is complete when all five checks are green.');}else remoteText('remoteGuide','Move the dot onto the green target, hold still, then tap blue.');}
let remotePracticeBack=false;
function remoteAction(kind){
 if(kind==='aligned'){remotePracticeBack=false;remoteReady=true;remoteSetPointer();remoteText('remoteGuide',remoteMotion.mode==='nav'?'Ready! Tap red to go left, blue to go right, tap green to select. Toss twice to leave practice.':'Ready! Tilt the ball gently in each direction, move the dot onto the target, then tap blue. Shake to leave practice.');remoteText('remoteCommand','Grip centered');remoteUpdateUI();return;}
 if(kind==='flight'||kind==='invalid'){remoteStop('Remote turned off: flight or invalid data detected. Hold the ball and start again.');return;}
 if(!remoteReady||document.getElementById?.('bzWelcome')?.open)return;
 if(kind==='shortcut'){if($('remoteGestureEnable').checked)remoteBeginGesture();else remoteText('remoteCommand','Groove tap — shortcuts not enabled');return;}
 const labels=remoteMotion.mode==='nav'?{left:'Red tap — left',right:'Blue tap — right',select:'Green tap — select',back:'Toss and catch — back',menu:'Shake — menu'}:{select:'Blue tap — select',back:'Red tap — back',home:'Shake — home'};
 if(remoteIsPractice){
  if(remoteMotion.mode==='nav'&&kind==='back'){if(remotePracticeBack){remoteStop('Practice complete. Choose a control or return to Arcade.');return;}remotePracticeBack=true;remoteText('remoteGuide','Toss again to leave practice.');}
  if(remoteMotion.mode==='mouse'&&(kind==='home'||kind==='back')){remoteStop('Practice ended. Choose a control or return to Arcade.');return;}
  if(remoteMotion.mode==='nav'&&['left','right','select','back','menu'].includes(kind)){window.BallZConsoleRemoteFeedback?.(kind);remotePass('btn'+kind[0].toUpperCase()+kind.slice(1),'Recognized in practice; no navigation');}
  else if(remoteMotion.mode==='mouse'&&kind==='select')remotePracticeClick();
  else remoteText('remoteCommand',labels[kind]||kind);
  return;
 }
 if(page==='remote'&&kind==='back'){remoteStop('Remote turned off.');return;}
 if(remoteMotion.mode==='nav'&&page==='home'&&typeof window.BallZConsoleRemoteAction==='function'&&['left','right','select','back','menu'].includes(kind)&&window.BallZConsoleRemoteAction(kind)){if(remoteOn)remoteRecord(labels[kind]||kind);return;}
 if(remoteMotion.mode==='nav'&&['left','right','select','back','menu'].includes(kind))window.BallZConsoleRemoteFeedback?.(kind);
 if(kind==='left'||kind==='right'){const i=remotePages.indexOf(page);showPage(remotePages[(Math.max(0,i)+(kind==='right'?1:-1)+remotePages.length)%remotePages.length]);}
 else if(kind==='home'||kind==='menu')showPage('home');
 else if(kind==='back')remoteGoBack();
 else if(kind==='select'){const el=remoteTargetForMode();if(el){remoteRecord('Selected '+(el.textContent||'control').trim().slice(0,80));el.click();return;}remoteText('remoteCommand','No selectable control under the cursor');return;}
 remoteRecord(labels[kind]||kind);remoteText('remoteFloatHint',labels[kind]||kind);
}
function remoteFrame(now){
 if(!remoteOn){return;}
 if(!remoteAllowed()){remoteStop('Remote turned off for another activity.');return;}
 if(now-remoteLastAt>1000){remoteStop('Live motion stopped. Connect or start again when the ball is sending data.');return;}
 const elapsed=remoteLastFrame?Math.min(.07,(now-remoteLastFrame)/1000):0;remoteLastFrame=now;
 if(remoteGesture){remoteGestureFrame();return;}
 if(remoteMotion.state==='align'){const n=Math.min(100,remoteMotion.neutralCount/(.65*remoteMotion.hz)*100);$('remoteMeter').style.width=n+'%';remoteText('remoteSignal',n>0?'Hold still… '+Math.round(n)+'%':'Hold red toward you, groove vertical');}
 const o=remoteMotion.drain();for(const e of o.events){if(!remoteOn)break;remoteAction(e);}if(!remoteOn||!remoteReady||remoteGesture)return;
 if(remoteMotion.mode==='nav'){
  $('remoteMeter').style.width=Math.min(100,Math.abs(o.scroll)*5)+'%';
  if(Math.abs(o.scroll)>.1){remoteScrollTotal+=o.scroll;remoteLastScroll=now;if(remoteIsPractice){remoteText('remoteSignal',o.scroll>0?'Scrolling down':'Scrolling up');if(remoteScrollTotal>32){remotePass('scrollDown','Forward rotation');remoteScrollTotal=0;}if(remoteScrollTotal<-32){remotePass('scrollUp','Backward rotation');remoteScrollTotal=0;}}else window.scrollBy(0,o.scroll);}
  else if(now-remoteLastScroll>300){remoteScrollTotal=0;remoteText('remoteSignal','Ready for your next move');}
 }else{
  const rect=$('remotePad').getBoundingClientRect(),w=remoteIsPractice?rect.width:innerWidth,h=remoteIsPractice?rect.height:innerHeight;
  remotePointer.x=rClamp(remotePointer.x+o.vx*elapsed,10,Math.max(10,w-10));remotePointer.y=rClamp(remotePointer.y+o.vy*elapsed,10,Math.max(10,h-10));
  const cursor=remoteIsPractice?$('remotePracticeCursor'):$('remoteCursor');cursor.style.left=remotePointer.x+'px';cursor.style.top=remotePointer.y+'px';
  if(remoteIsPractice){const dx=remotePointer.x-remoteAim.x,dy=remotePointer.y-remoteAim.y;if(Math.abs(dx)>34){remotePass(dx<0?'mouseLeft':'mouseRight','Cursor traveled '+Math.round(Math.abs(dx))+' px');remoteAim.x=remotePointer.x;}if(Math.abs(dy)>34){remotePass(dy<0?'mouseUp':'mouseDown','Cursor traveled '+Math.round(Math.abs(dy))+' px');remoteAim.y=remotePointer.y;}remoteText('remoteSignal','Tilt to move • Blue to select');}
  $('remoteMeter').style.width=Math.min(100,Math.hypot(o.vx,o.vy)/7)+'%';
 }
 if(!remoteIsPractice&&remoteMotion.mode==='nav'&&page==='home'&&typeof window.BallZConsoleRemoteAction==='function'){remoteRemoveHighlight();remoteText('remoteFloatHint','Red left · Blue right · Green select · Shake menu · Toss back');}
 else if(!remoteIsPractice){remoteHighlightTarget(remoteTargetForMode());const el=remoteHighlight;remoteText('remoteFloatHint',el?(remoteMotion.mode==='nav'?'Green select · Shake menus: ':'Blue selects: ')+el.textContent.trim().slice(0,32):remoteMotion.mode==='mouse'?'Aim at a page button or section':'Red left · Blue right · Green select · Shake menu · Toss back');}
}
function remoteModels(){return (studioSaved.gestures||[]).filter(m=>Array.isArray(m.examples)&&m.examples.length>=3);}
function remoteEligible(){return remoteModels().filter(m=>gestureLength(m)===Number($('remoteGestureDuration').value));}
function remoteRenderGestures(){
 const root=$('remoteGestureModels');root.replaceChildren();const models=remoteModels();
 if(!models.length){const p=document.createElement('p');p.className='muted';p.textContent='No trained movements yet. You can skip this until later.';root.append(p);}
 for(const m of models){const row=document.createElement('div'),label=document.createElement('span'),select=document.createElement('select');row.className='remote-shortcut-row';label.textContent=m.label+' · '+gestureLength(m)+' seconds';select.setAttribute('aria-label','Destination for '+m.label);for(const [value,name] of [['','No shortcut'],...remotePages.map(p=>[p,remoteTitles[p]])]){const o=document.createElement('option');o.value=value;o.textContent=name;select.append(o);}select.value=remoteConfig.bindings[m.label]||'';select.onchange=()=>{if(remotePages.includes(select.value))remoteConfig.bindings[m.label]=select.value;else delete remoteConfig.bindings[m.label];remoteSave();remoteGestureUI();};row.append(label,select);root.append(row);}
 remoteGestureUI();
}
function remoteGestureUI(){const models=remoteEligible(),eligible=models.length>=2&&models.some(m=>remotePages.includes(remoteConfig.bindings?.[m.label]));$('remoteGestureEnable').disabled=!eligible;if(!eligible)$('remoteGestureEnable').checked=false;$('remoteGestureTry').disabled=!eligible||!remoteOn||!remoteReady||!!remoteGesture;}
function remoteBeginGesture(){
 const models=remoteEligible();if(!remoteOn||!remoteReady||remoteGesture||models.length<2||!models.some(m=>remotePages.includes(remoteConfig.bindings?.[m.label])))return;
 const d=Number($('remoteGestureDuration').value);remoteGesture={models,duration:d,wait:800,samples:Math.round(d*800),rows:[],complete:false};remoteRemoveHighlight();remoteText('remoteGestureStatus','Get ready. Perform your trained movement when the countdown ends.');remoteText('remoteGuide','Shortcut listening. Get ready, then do the trained motion.');remoteUpdateUI();
}
function remoteGestureFrame(){
 const c=remoteGesture;if(!c)return;
 if(c.wait>0){remoteText('remoteSignal','Get ready…');return;}
 remoteText('remoteSignal','Gesture recording '+Math.max(0,(c.samples-c.rows.length)/800).toFixed(1)+'s');remoteText('remoteFloatHint','Gesture recording…');
 if(!c.complete)return;
 const res=iMatchGesture(iFingerprint(c.rows),c.models),p=res.matched?remoteConfig.bindings[res.label]:null;remoteGesture=null;
 if(res.matched&&remotePages.includes(p)){remoteRecord('Shortcut: '+res.label,remoteIsPractice?'Would open '+remoteTitles[p]:'Opened '+remoteTitles[p]);remoteText('remoteGestureStatus',remoteIsPractice?'Matched '+res.label+' — would open '+remoteTitles[p]:'Matched '+res.label+' — opening '+remoteTitles[p]);if(!remoteIsPractice)showPage(p);}
 else remoteText('remoteGestureStatus',res.matched?'Movement recognized, but it has no shortcut assigned.':'Unknown or uncertain movement. Nothing opened.');
 remoteAlignGrip();
}
function remoteExport(){const a=document.createElement('a'),blob=new Blob([JSON.stringify({format:'BallZ Remote Test v1',sampleRateNominalHz:800,checks:remoteDone,log:remoteLog,settings:{...remoteConfig},mode:remoteMotion.mode,notes:'Practice observations on one device; not independent accuracy validation.'},null,2)],{type:'application/json'});a.href=URL.createObjectURL(blob);a.download='BallZ-remote-test-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);}
$('remoteStart').onclick=()=>remoteStart(true);$('remoteAlign').onclick=remoteAlignGrip;$('remoteStop').onclick=$('remoteStopGlobal').onclick=()=>remoteStop();$('remoteReturn').onclick=()=>showPage('remote');$('remoteNav').onclick=()=>remoteSetMode('nav');$('remoteMouse').onclick=()=>remoteSetMode('mouse');
$('remoteLive').onclick=()=>{if(remoteOn&&remoteReady){remoteIsPractice=false;remoteHistory=[];remoteSetPointer();remoteText('remoteGuide','Live mode: your ball now controls this website. Click Turn off or press Esc to stop.');remoteUpdateUI();}};
$('remotePractice').onclick=()=>{if(remoteOn){remoteIsPractice=true;remoteHistory=[];remoteRemoveHighlight();remoteAlignGrip();}};
$('remoteClear').onclick=()=>{remoteDone={};remoteLog=[];remoteSave();remoteChecklist();remoteText('remoteCommand','Checks reset');};
$('remoteExport').onclick=remoteExport;
for(const [field,id] of [['reverseX','remoteReverseX'],['reverseY','remoteReverseY'],['reverseScroll','remoteReverseScroll']])$(id).onchange=()=>{remoteConfig[field]=remoteMotion[field]=$(id).checked;remoteSave();};
$('remoteGestureDuration').onchange=()=>{remoteConfig.duration=Number($('remoteGestureDuration').value);remoteSave();remoteGestureUI();};
$('remoteGestureTry').onclick=remoteBeginGesture;
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&remoteOn){e.preventDefault();remoteStop('Remote turned off with Escape.');}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&remoteOn)remoteStop('Remote turned off because the tab was hidden.');});
remoteRead();remoteChecklist();

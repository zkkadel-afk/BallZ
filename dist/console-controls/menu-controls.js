/* BallZ console. Automatic calibrated menu-only input; the existing app and router
   retain ownership of all gameplay, calibration, and connection handling. */
(()=>{
 'use strict';
 const get=id=>document.getElementById(id),home=get('home'),launcher=get('bzConsole'),shelf=get('bzShelf'),dock=launcher?.querySelector('.bz-dock'),play=get('bzPlay'),shellPanel=get('bzPanel');
 if(!home||!launcher||!shelf||!dock||!play||!shellPanel||get('bzBallControl')?.dataset.hydrated==='true'||typeof onMotion!=='function'||typeof invRotate!=='function'||typeof window.BallZInternet?.MotionInput!=='function'||typeof ImpactDetector!=='function'||typeof ShakeDetector!=='function'||!window.BallZMenuMotion)return;
 const newInput=()=>new BallZInternet.MotionInput({Impact:ImpactDetector,Shake:ShakeDetector});
 const session=new BallZMenuMotion.ConsoleInput(newInput(),ShakeDetector,{buttons:true,retainOnStale:true,autoActivate:true});
 // Navigation only: Air Mouse keeps its original input behavior.
 if(typeof remoteMotion!=='undefined')BallZMenuMotion.attachRemoteButtons(remoteMotion,newInput(),ShakeDetector);
 const now=()=>performance.now(),ball=()=>session.mode==='ball';
 const remoteNavLive=()=>typeof remoteOn!=='undefined'&&remoteOn&&typeof remoteReady!=='undefined'&&remoteReady&&typeof remoteIsPractice!=='undefined'&&!remoteIsPractice&&remoteMotion.mode==='nav';
 const controlled=()=>ball()||remoteNavLive();
 const toggle=get('bzBallControl')||document.createElement('button');toggle.type='button';toggle.id='bzBallControl';toggle.dataset.hydrated='true';toggle.disabled=false;
 toggle.innerHTML='<span aria-hidden="true" class="bz-mode-icon"></span><span class="bz-mode-caption"><strong class="bz-mode-label"></strong><small class="bz-mode-action"></small></span>';
 if(!toggle.parentElement)dock.insertBefore(toggle,dock.querySelector('.bz-dock-spacer')||null);
 const status=get('bzBallControlHint')||document.createElement('div');status.id='bzBallControlHint';status.className='bz-ball-nav-hint';status.setAttribute('role','status');status.setAttribute('aria-live','polite');if(!status.parentElement)dock.before(status);
 const legend=launcher.querySelector('.bz-control-legend')||document.createElement('div');legend.className='bz-control-legend';legend.setAttribute('aria-label','Ball2 controls');legend.hidden=false;if(!legend.children.length)legend.innerHTML='<span class="bz-control-step" data-gesture="left"><i class="bz-gesture-art" aria-hidden="true"><i class="bz-gesture-ball"></i><i class="bz-gesture-mark"></i></i><span class="bz-gesture-copy"><b>Left</b><small>Tap blue</small></span></span><span class="bz-control-step" data-gesture="right"><i class="bz-gesture-art" aria-hidden="true"><i class="bz-gesture-ball"></i><i class="bz-gesture-mark"></i></i><span class="bz-gesture-copy"><b>Right</b><small>Tap red</small></span></span><span class="bz-control-step" data-gesture="select"><i class="bz-gesture-art" aria-hidden="true"><i class="bz-gesture-ball"></i><i class="bz-gesture-mark"></i></i><span class="bz-gesture-copy"><b>Select</b><small>Tap green</small></span></span><span class="bz-control-step" data-gesture="back"><i class="bz-gesture-art" aria-hidden="true"><i class="bz-gesture-ball"></i><i class="bz-gesture-mark"></i></i><span class="bz-gesture-copy"><b>Back</b><small>Toss</small></span></span>';if(!legend.parentElement)dock.before(legend);
 if(!legend.querySelector('[data-gesture="menu"]')){const menu=document.createElement('span');menu.className='bz-control-step';menu.dataset.gesture='menu';menu.innerHTML='<i class="bz-gesture-art" aria-hidden="true"><i class="bz-gesture-ball"></i><i class="bz-gesture-mark"></i></i><span class="bz-gesture-copy"><b>Menu</b><small>Shake</small></span>';legend.append(menu);}
 // Keep the navigation key immediately below the game choices.
 shelf.after(legend);
 const backKey=legend.querySelector('[data-gesture=back]');if(backKey)legend.append(backKey);
 const chooseKey=legend.querySelector('[data-gesture=select] b');if(chooseKey)chooseKey.textContent='Choose';
 const backCopy=legend.querySelector('[data-gesture=back] small');if(backCopy)backCopy.textContent='Toss';
 const panelKeys=document.createElement('div');panelKeys.className='bz-panel-keys';panelKeys.setAttribute('aria-label','Ball menu controls');
 panelKeys.innerHTML='<span><i class="bz-key-blue"></i><i class="bz-key-red"></i> Move</span><span><i class="bz-key-green"></i> Choose</span><span data-bz-panel-back> Toss · Back</span><span data-bz-panel-close> Shake · Close</span>';
 shellPanel.append(panelKeys);
 const remoteLegend=legend.cloneNode(true);remoteLegend.hidden=false;get('remote')?.querySelector('.remote-intro')?.after(remoteLegend);
 const remoteBack=remoteLegend.querySelector('[data-gesture=back] b');if(remoteBack)remoteBack.textContent='Back';
 const master=window.BallZMasterSound,muteKey=legend.querySelector('[data-gesture=back] b');
 function paintMuteKey(){if(muteKey)muteKey.textContent=master?.muted?'Unmute':'Mute';}
 paintMuteKey();master?.subscribe?.(paintMuteKey);
 let feedbackTimer=0,feedbackTarget=null,wakeTimer=0;
 function illuminate(action,target=legend){
  if(!['left','right','select','back','menu'].includes(action))return;
  if(feedbackTarget&&feedbackTarget!==target)delete feedbackTarget.dataset.pulse;
  feedbackTarget=target;target.dataset.pulse=action;
  clearTimeout(feedbackTimer);feedbackTimer=setTimeout(()=>{delete target.dataset.pulse;feedbackTarget=null;},550);
 }
 const cue=action=>window.BallZConsoleTone?.(action==='select'?'confirm':action);
 // Extra scenes have a separate route from lobbies; never expose gameplay
 // to the menu renderer, tutorial observer or setup-memory hooks.
 function extraState(){
  return {page:typeof page==='undefined'?'':page,ready:typeof phase!=='undefined'&&phase==='ready'&&typeof calDone!=='undefined'&&calDone,
   recording:(typeof studioCapture!=='undefined'&&!!studioCapture)||(typeof gestureCapture!=='undefined'&&!!gestureCapture)||(typeof testRun!=='undefined'&&!!testRun),
   remote:typeof remoteOn!=='undefined'&&!!remoteOn,twinPending:window.BallZTwinEntry?.pending!==false,
   priceLoading:typeof priceLoading!=='undefined'&&priceLoading,priceState:typeof priceSession!=='undefined'?priceSession?.state:null,
   pricePhysical:typeof pricePhysical!=='undefined'&&pricePhysical,pricePaused:typeof pricePaused!=='undefined'&&pricePaused,
   bonusScreen:typeof priceBonusScreen!=='undefined'?priceBonusScreen:'',bonusPause:typeof priceBonusPauseMode!=='undefined'?priceBonusPauseMode:''};
 }
 const extra=window.BallZBallOnly?.mount({document,window,state:extraState,cue,goHome:()=>{showPage('home');sync();}});
 const extraRoute=()=>extra?.route()||'';
 const navigable=()=>onMenu()||!!extraRoute();

 const lobby=window.BallZLobbyControls?.create(document,legend,()=>toggle.click(),cue,id=>tutorial?.openGuide(id),id=>setupMemory?.preferredStart(id));
 legend.setAttribute('role','button');legend.setAttribute('tabindex','0');legend.setAttribute('aria-label','Ball2 controls — open the guide');legend.title='See how to use your ball';
 legend.addEventListener('click',()=>{if(onHome()&&!shellPanel.open){cue('confirm');openGuide();}});
 legend.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();legend.click();}});
 function wakeFeedback(){
  toggle.dataset.wake='true';clearTimeout(wakeTimer);wakeTimer=setTimeout(()=>delete toggle.dataset.wake,390);
  cue('wake');try{window.BallZLivingBall?.pulse('wake');}catch{}
 }
 window.BallZConsoleRemoteFeedback=action=>{
  if(typeof page!=='undefined'&&page==='remote'&&!remoteLegend.hidden){illuminate(action,remoteLegend);cue(action);}
 };

 const practice=document.createElement('dialog');practice.id='bzBallPractice';practice.className='bz-panel bz-practice';practice.setAttribute('aria-labelledby','bzPracticeTitle');
 practice.innerHTML='<div class="bz-panel-head"><h2 id="bzPracticeTitle">Try your ball</h2><button class="bz-close" type="button" aria-label="Close practice">×</button></div><div class="bz-practice-scene"><div class="bz-practice-art" aria-hidden="true"><span class="bz-practice-ball"></span><i class="bz-practice-touch"></i><i class="bz-practice-motion"></i></div><h3 id="bzPracticeMove" tabindex="-1" autofocus>Tap blue</h3><span class="bz-practice-result" aria-hidden="true"></span><p id="bzPracticeFeedback" role="status"></p></div><div class="bz-practice-steps" aria-label="Practice progress"><div data-practice="left"><span class="bz-practice-symbol bz-blue">←</span><strong>Blue</strong><span class="bz-practice-check">Try it</span></div><div data-practice="right"><span class="bz-practice-symbol bz-red">→</span><strong>Red</strong><span class="bz-practice-check">Next</span></div><div data-practice="select"><span class="bz-practice-symbol">✓</span><strong>Green</strong><span class="bz-practice-check">Next</span></div><div data-practice="menu"><span class="bz-practice-symbol">≋</span><strong>Menu</strong><span class="bz-practice-check">Next</span></div><div data-practice="back"><span class="bz-practice-symbol">↩</span><strong>Back</strong><span class="bz-practice-check">Next</span></div></div><div class="bz-practice-charge" aria-label="Practice progress"><i></i><i></i><i></i><i></i><i></i></div><div class="bz-practice-actions"><button type="button" id="bzPracticeBack" hidden>Tap red · Back</button><button type="button" id="bzPracticeSkip">Skip</button><button type="button" id="bzPracticeOff">Turn off</button></div>';
 document.body.append(practice);
 // One-page visual guide, available on demand. The startup practice is
 // tracked separately, only for the current page visit.
 const guide=document.createElement('dialog');guide.id='bzWelcome';guide.setAttribute('aria-labelledby','bzWelcomeTitle');
 guide.innerHTML='<div class="bz-guide-top"><div><h2 id="bzWelcomeTitle">Ball ready</h2></div><button type="button" class="bz-guide-close" aria-label="Close guide">×</button></div><div class="bz-guide-grid"><div class="bz-guide-step"><div class="bz-guide-art" aria-hidden="true"><span class="bz-guide-ball"></span><i class="bz-guide-touch bz-guide-touch-blue"></i><i class="bz-guide-symbol">←</i></div><strong>Tap blue</strong><small>Left</small></div><div class="bz-guide-step"><div class="bz-guide-art" aria-hidden="true"><span class="bz-guide-ball"></span><i class="bz-guide-touch bz-guide-touch-red"></i><i class="bz-guide-symbol">→</i></div><strong>Tap red</strong><small>Right</small></div><div class="bz-guide-step"><div class="bz-guide-art" aria-hidden="true"><span class="bz-guide-ball"></span><i class="bz-guide-touch bz-guide-touch-green"></i><i class="bz-guide-symbol">✓</i></div><strong>Tap green</strong><small>Choose</small></div><div class="bz-guide-step"><div class="bz-guide-art" aria-hidden="true"><span class="bz-guide-ball"></span><i class="bz-guide-symbol">≋</i></div><strong>Shake</strong><small>Menu</small></div><div class="bz-guide-step"><div class="bz-guide-art" aria-hidden="true"><span class="bz-guide-ball bz-guide-toss"></span><i class="bz-guide-symbol">↑</i></div><strong>Toss</strong><small>Back</small></div></div><div class="bz-guide-bottom"><button type="button" class="bz-guide-skip" hidden>Skip</button><button type="button" class="bz-guide-done">Got it</button></div>';
 document.body.append(guide);
 let guideDevice=null,introActiveId=null,welcomePending=false;const intro=window.BallZConnectIntro;
 function connectedId(){return typeof device!=='undefined'&&device?.id?String(device.id):null;}
 function dismissGuide(remember=true){
  guideDevice=null;for(const host of guide.querySelectorAll('.bz-guide-art[data-bz-coaching]'))window.BallZLiveCoach?.hide(host);if(guide.open)guide.close();
 }
 let guideChoice=1;
 const guideRead=window.BallZInstructionGate?.create(),practiceRead=window.BallZInstructionGate?.create({readMs:1000});
 function chooseGuide(index,move=true){guideChoice=(index+2)%2;const buttons=[guide.querySelector('.bz-guide-skip'),guide.querySelector('.bz-guide-done')];buttons.forEach((b,i)=>b.classList.toggle('bz-guide-focus',i===guideChoice));if(move)buttons[guideChoice].focus({preventScroll:true});}
 function openGuide(id=null){if(guide.open)return;window.BallZQuickPreview?.stop();guideDevice=id;guide.dataset.onboarding=String(!!id);guide.querySelector('#bzWelcomeTitle').textContent=id?'Your ball is ready.':'How to use Ball2';const canPractice=environment().ready&&!environment().remote;guide.querySelector('.bz-guide-done').textContent=canPractice?'Try controls':'Got it';guide.querySelector('.bz-guide-skip').textContent=canPractice?'Toss · Skip':'Done';guide.querySelector('.bz-guide-skip').hidden=!canPractice;guide.showModal();const steps=[...guide.querySelectorAll('.bz-guide-step')];const gestures=['tap-side-blue','tap-red','tap-green','shake','toss-plain'];steps.forEach((step,i)=>{if(i===4)step.querySelector('small').textContent=onMenu()?'Mute / unmute':'Back';window.BallZLiveCoach?.show(step.querySelector('.bz-guide-art'),gestures[i],{session:'controls-guide',valid:()=>guide.open});});guideRead?.reset();if(canPractice)chooseGuide(1);}

 guide.querySelector('.bz-guide-close').addEventListener('click',()=>dismissGuide());
 guide.querySelector('.bz-guide-done').addEventListener('click',()=>{const start=environment().ready&&!environment().remote&&onMenu();dismissGuide();if(start)startPractice();});
 guide.querySelector('.bz-guide-skip').addEventListener('click',()=>dismissGuide());
 guide.addEventListener('cancel',e=>{e.preventDefault();dismissGuide();});
 function updateGuide(){
  const env=environment(),id=connectedId(),eligible=onMenu()&&!env.remote;
  if(globalThis.BallZVoice?.channel==='welcome'&&(!env.ready||!eligible||!welcomeContext()))globalThis.BallZVoice.stop('welcome');
  const pending=intro?.observe({ready:env.ready,id,eligible});
  tryWelcome();
  if(guide.open&&!(onMenu()||typeof page!=='undefined'&&page==='remote'))dismissGuide(false);
  if(!pending){
   if(introActiveId)closePractice();
   return;
  }
  if(!env.visible||!session.listening)return;
  if(introActiveId===id&&practice.open)return;
  if(guide.open)dismissGuide(false);
  if(practice.open)closePractice();
  // Sensor readiness comes first. The signature wave waits until the child
  // finishes or explicitly skips this one-gesture-at-a-time lesson.
  startPractice(id);
 }
 // Reuse the browser's opaque Bluetooth device ID, with a separate guest
 // profile for keyboard play. Never persist raw motion or connection state.
 function playerProfile(){
  if(typeof phase==='undefined'||['connecting','reconnecting','calibrating'].includes(phase))return null;
  return BallZGameGuides.profileKey(phase==='ready'?connectedId():null);
 }
 let profileStorage;try{profileStorage=window.localStorage;}catch{}
 const setupMemory=window.BallZSetupMemory?.mount({document,storage:profileStorage,profile:playerProfile,route:menuRoute});
 const tutorial=window.BallZGameGuides?.create({document,storage:profileStorage,profile:playerProfile,active:()=>controlled(),reset:()=>session.resetPipeline(now()),cue});
 const profileStore=window.BallZPlayerProfile?.createStore(profileStorage);
 const profileRecords=profileStore&&window.BallZProfileRecords?.attach(profileStore,playerProfile);
 const playerPanel=profileStore&&window.BallZPlayerProfile?.createPanel({document,store:profileStore,profile:playerProfile,played:key=>tutorial?.profileInfo(key)?.played||[],panel:shellPanel,dock,cue});
 function playingGame(){
  if(typeof page==='undefined')return '';
  if(page==='golf'&&typeof golfState!=='undefined'&&!['lobby','finished'].includes(golfState))return 'golf';
  if(page==='price'&&typeof priceSession!=='undefined'&&priceSession&&(priceSession.state!=='finished'||(typeof priceBonusActive==='function'&&priceBonusActive())))return 'price';
  if((page==='color'||page==='spin')&&typeof round!=='undefined'&&round?.type===page)return page;
  if(page==='twin'&&window.BallZTwinEntry?.pending===false&&window.BallZTwin)return 'twin';
  return '';
 }
 let modeRevision=-1,modeOwner='',modeReady=null,step=0,practiceRun=0,practiceAdvancing=false,libraryIndex=-1,librarySignature='',hintUntil=0,lastState='',lastContext='',wasHome=false,wasListening=false;
 const onHome=()=>typeof page!=='undefined'&&page==='home'&&!home.hidden;
 function menuRoute(){
  if(onHome())return 'home';
  if(typeof page==='undefined'||!window.BallZLobbyControls)return '';
  return BallZLobbyControls.menuRoute(page,{visible:!get(page)?.hidden,lobby:page==='golf'?get('golfLobby')?.hidden===false:page==='price'?get('priceLobby')?.hidden===false:false,golfState:typeof golfState==='undefined'?null:golfState,priceLoading:typeof priceLoading!=='undefined'&&priceLoading,priceSession:typeof priceSession!=='undefined'&&!!priceSession,round:typeof round!=='undefined'&&!!round,twinMenu:window.BallZTwinEntry?.pending===true});
 }
 const onMenu=()=>!!menuRoute();
 function environment(){
  return {home:navigable(),ready:typeof phase!=='undefined'&&phase==='ready'&&typeof calDone!=='undefined'&&calDone,visible:!document.hidden,remote:typeof remoteOn!=='undefined'&&!!remoteOn};
 }
 let lastDeviceId=null,lastMenu='';
 function sync(){
  const env=environment(),time=now(),id=env.ready?connectedId():null;
  // Do not carry a control session into a different physical ball, even if
  // the browser misses a frame during a rapid reconnect.
  if(id!==lastDeviceId){session.mouse(time,'connection');lastDeviceId=id;}
  session.environment(env,time);
  const route=menuRoute()||extraRoute();if(route!==lastMenu){lastMenu=route;window.BallZDirectMenu?.reset?.();session.resetPipeline(time);}
 }
 function clearFocus(){shellPanel.querySelectorAll('.bz-motion-focus').forEach(x=>x.classList.remove('bz-motion-focus'));libraryIndex=-1;librarySignature='';utilityFocus=null;}
 function refreshActionLabel(){const env=environment(),el=toggle.querySelector('.bz-mode-action'),text=remoteNavLive()?'Pause remote':ball()?(lastState==='waiting'?'Waiting for motion':'Pause controls'):(env.ready?(session.autoHold==='recover'?'Hold still':'Resume controls'):'Connect ball');if(el.textContent!==text)el.textContent=text;}
 function setHint(text,duration=0){hintUntil=duration?now()+duration:0;if(status.textContent!==text)status.textContent=text;status.classList.toggle('bz-transient',!!duration);status.hidden=!onHome()||!text;refreshActionLabel();}
 function defaultHint(){
  if(controlled())return lastState==='waiting'?'Waiting for fresh ball motion · hold it still':'Tap red or blue to browse · Green to choose';
  const env=environment();
  const connection=window.BallZConnectionUX?.snapshot();
  return env.remote?'Turn off BallZ Remote first.':!env.ready?(connection?.supported===false?(window.BallZDevDemo===false?'Open BallZ in desktop Chrome to connect your ball':'Try a demo with your mouse or keyboard'):connection?.phase==='calibrating'?'Hold your ball still to align':connection?.phase==='connecting'||connection?.phase==='reconnecting'||connection?.restoring?'Getting your ball ready…':(window.BallZDevDemo===false?'Connect your ball to play':'Connect your ball, or try a demo')):(session.autoHold==='recover'?'Hold the ball still to resume controls':'Ball controls paused · Mouse and keyboard ready');
 }
 function closePractice(finishToss=false){session.nav.setPracticeGesture?.(null);practiceRun++;practiceAdvancing=false;introActiveId=null;clearTimeout(practiceAdvanceTimer);practiceAdvanceTimer=0;stopPracticeVoice(finishToss);if(practice.open)practice.close();}
 function refreshMode(force=false){
  const owner=remoteNavLive()?'remote':session.mode;
  const ready=environment().ready;
  if(!force&&modeRevision===session.revision&&modeOwner===owner&&modeReady===ready)return;
  const woke=owner==='ball'&&modeOwner!=='ball'&&onMenu(),ownerChanged=!!modeOwner&&modeOwner!==owner;
  if(ownerChanged||!ready)window.BallZDirectMenu?.reset?.();modeRevision=session.revision;modeOwner=owner;modeReady=ready;clearFocus();if(woke&&!['auto','recover'].includes(session.reason))wakeFeedback();
  if(!ball()){
   // A tiny failed catch or interrupted signal may temporarily suspend the
   // detector. Keep the current first-time lesson open while it recovers.
   if(!introActiveId||!ready||!onMenu())closePractice();
   else if(practice.open){practice.dataset.recovering='true';get('bzPracticeFeedback').textContent=session.reason==='flight'?'Try again':'Hold still';}
   lobby?.clear();
  }else if(practice.open&&practice.dataset.recovering==='true'){delete practice.dataset.recovering;get('bzPracticeFeedback').textContent=practiceAdvancing?'Nice!':'';}
  launcher.dataset.controlMode=controlled()?'ball':'mouse';
  const playText=get('bzPlayText');if(playText)playText.textContent=window.BallZConsolePresentation?.playLabel||(controlled()?'Tap green to play':'Play');
  toggle.setAttribute('aria-pressed',String(controlled()));
  toggle.dataset.ready=String(ready);toggle.hidden=!ready;
  toggle.querySelector('.bz-mode-label').textContent=controlled()?'Ball in control':ready?(session.autoHold==='recover'?'Ball settling':'Ball paused'):'Ball control';
  toggle.querySelector('.bz-mode-action').textContent=remoteNavLive()?'Pause remote':ball()?'Pause controls':ready?(session.autoHold==='recover'?'Hold still':'Resume controls'):'Connect ball';
  toggle.setAttribute('aria-label',controlled()?'Pause Ball2 menu controls':ready?'Resume Ball2 menu controls':'Connect Ball2 for menu controls');
  const feedback={auto:'Ball2 connected · Tap red or blue to browse · Green to choose',recover:'Welcome back! · Tap red or blue to browse · Green to choose',shake:'Ball2 active · Tap red or blue to browse · Green to choose',manual:ball()?'Ball2 active · Tap red or blue to browse · Green to choose':'Mouse & Keyboard active',mouse:'Mouse & Keyboard active',keyboard:'Mouse & Keyboard active',connection:'Ball disconnected — Mouse & Keyboard active',hidden:'Ball2 control paused while away',remote:'BallZ Remote is active — console ball controls off',stale:'Motion signal stopped — Mouse & Keyboard active',flight:'Hold Ball2 still to resume controls',signalLost:'Waiting for steady Ball2 motion',error:'Waiting for steady Ball2 motion'};
  if(feedback[session.reason]&&!force)setHint(feedback[session.reason],2100);else setHint(defaultHint());
 }
 function enable(reason='manual'){
  sync();
  if(!session.listening){setHint(defaultHint(),3500);const connect=get('connect');if(connect&&!connect.hidden)connect.focus({preventScroll:true});return false;}
  session.activate(now(),reason);lastState='settling';refreshMode();return true;
 }
 function mouse(reason){if((reason==='mouse'||reason==='keyboard')&&onHome()&&remoteNavLive())remoteStop('Mouse and keyboard active.');session.mouse(now(),reason);lastState='mouse';refreshMode();}
 toggle.addEventListener('click',()=>{if(remoteNavLive()){cue('back');remoteStop('Remote turned off.');refreshMode(true);}else if(ball()){cue('back');mouse('manual');}else enable();});
 let practiceAdvanceTimer=0,practiceVoiceEnabled=true;const practiceSpoken=new Set();
 function welcomeContext(){return onMenu()&&!document.hidden&&!document.querySelector('dialog[open]');}
 function stopPracticeVoice(finishToss=false){
  const voice=window.BallZVoice;
  // Completing the last move may close the lesson immediately. Let only the
  // already-playing Toss cue finish naturally; discard any queued instruction.
  if(finishToss===true&&voice?.channel==='practice'&&voice.activeCue==='toss'){voice.discard?.('practice');return;}
  voice?.stop('practice');
 }
 function speakPractice(words){
  const shownStep=step,run=practiceRun;
  window.BallZVoice?.discard?.('practice');
  if(!practiceVoiceEnabled||practiceSpoken.has(shownStep))return;
  if(window.BallZVoice?.speak(words,{channel:'practice',priority:3,replace:true,volume:.66,valid:()=>practice.open&&practiceRun===run&&step===shownStep&&!practiceAdvancing}))practiceSpoken.add(shownStep);
 }
 window.BallZMasterSound?.subscribe?.(muted=>{if(muted)stopPracticeVoice();});
 function tryWelcome(){
  if(!welcomePending||!environment().ready||!welcomeContext()||window.BallZMasterSound?.muted)return;
  const voice=window.BallZVoice;
  // If the final Toss cue or any other useful clip is still
  // playing, retry when it ends rather than silently losing the welcome.
  if(!voice||voice.speaking)return;
  const valid=()=>environment().ready&&welcomeContext();
  if(voice.speak('Welcome to BallZ! Ready for an adventure?',{channel:'welcome',priority:0,replace:true,volume:.66,valid}))welcomePending=false;
 }
 function finishPractice(){
  const id=introActiveId,rect=practice.querySelector('.bz-practice-ball')?.getBoundingClientRect?.();
  const origin=rect?{left:rect.left,top:rect.top,width:rect.width,height:rect.height}:null;
  closePractice(true);session.resetPipeline(now());lastState='settling';setHint(defaultHint());if(onHome())shelf.querySelector('.bz-active')?.focus({preventScroll:true});
  if(id&&environment().ready&&connectedId()===id&&intro?.finish(id,origin)){
   welcomePending=true;
   document.dispatchEvent(new CustomEvent('ballz:intro-complete'));
   tryWelcome();
  }
 }
 const practiceMoves=[
  ['left','Tap blue','Left','Tap blue for left.'],
  ['right','Tap red','Right','Tap red for right.'],
  ['select','Tap green','Choose','Tap green to choose.'],
  ['menu','Shake','Menu','Shake.'],
  ['back','Toss','Open BallZ','Toss.']
 ];
 function paintPracticeSkip(){
  const skip=get('bzPracticeSkip');
  skip.textContent=step===practiceMoves.length-1?'Toss to open BallZ':'Toss to skip';skip.setAttribute('aria-label',step===practiceMoves.length-1?'Open BallZ with one toss':'Toss to skip tutorial');
 }
 function paintCharge(count){practice.querySelectorAll('.bz-practice-charge i').forEach((part,i)=>part.dataset.charged=String(i<count));}
 function showPracticeStep(){
  const move=practiceMoves[step];if(!move)return;
  session.nav.setPracticeGesture?.(move[0]);practiceRead?.reset();
  clearTimeout(practiceAdvanceTimer);practiceAdvanceTimer=0;paintPracticeSkip();
  practice.dataset.move=move[0];practice.dataset.progress=(step+1)+' / '+practiceMoves.length;delete practice.dataset.success;delete practice.dataset.recovering;
  get('bzPracticeBack').hidden=step===0;get('bzPracticeBack').textContent=move[0]==='menu'?'Tap red · Back':'Shake · Back';get('bzPracticeMove').textContent=move[1];get('bzPracticeFeedback').textContent='';
  practice.querySelector('.bz-practice-result').textContent=move[2];
  practice.querySelectorAll('[data-practice]').forEach((row,i)=>{row.dataset.current=String(i===step);row.dataset.done=String(i<step);row.querySelector('.bz-practice-check').textContent=i<step?'✓':i===step?'Try it':'Next';});
  paintCharge(step);speakPractice(move[3]);

 }
 function startPractice(id=null){
  if(!enable())return false;
  window.BallZVoice?.stop('welcome');practiceSpoken.clear();practiceVoiceEnabled=true;
  practiceRun++;step=0;practiceAdvancing=false;introActiveId=id;practice.dataset.intro=String(!!id);
  practice.querySelector('.bz-panel-head h2').textContent=id?'BallZ':'Practice';
  practice.querySelectorAll('[data-practice]').forEach(row=>row.dataset.done='false');
  paintPracticeSkip();get('bzPracticeOff').hidden=!!id;
  if(shellPanel.open)shellPanel.close();if(!practice.open)practice.showModal();
  showPracticeStep();session.resetPipeline(now());lastState='settling';return true;
 }
 practice.querySelector('.bz-close').addEventListener('click',finishPractice);
 get('bzPracticeSkip').addEventListener('click',finishPractice);
 get('bzPracticeBack').addEventListener('click',previousPractice);
 get('bzPracticeOff').addEventListener('click',()=>mouse('manual'));
 practice.addEventListener('cancel',e=>{e.preventDefault();finishPractice();});
 function advancePractice(){
  if(!practice.open||!practiceAdvancing)return;
  step++;paintCharge(step);session.resetPipeline(now());
  if(step===practiceMoves.length){finishPractice();return;}
  practiceAdvancing=false;showPracticeStep();
 }
 function previousPractice(){
  if(!practice.open||step===0)return;
  practiceAdvancing=false;step--;showPracticeStep();session.resetPipeline(now());
 }
 function practiceAction(action){
  if(!practice.open||document.hidden)return;
  // A released toss is an explicit skip, even while narration is
  // playing. All other practice actions still wait for the reading gate.
  if(action==='back'){finishPractice();return;}
  if(practiceRead&&!practiceRead.ready())return;
  const move=practiceMoves[step];if(!move)return;
  // One successful gesture advances. Ignore catch/gesture tails during
  // the brief success beat so the next instruction cannot be skipped.
  if(practiceAdvancing)return;
  // Shake rewinds except while demonstrating that exact gesture.
  if(action==='menu'&&move[0]!=='menu'){if(step>0)previousPractice();return;}
  if(move[0]==='menu'&&action==='right'){previousPractice();return;}
  if(move[0]!==action)return;
  window.BallZVoice?.discard?.('practice');cue('select');practice.dataset.success='true';
  get('bzPracticeFeedback').textContent='Nice!';
  practiceAdvancing=true;if(move[0]==='menu')get('bzPracticeBack').textContent='Shake · Back';paintCharge(step+1);practiceRead?.confirm();session.resetPipeline(now());
  schedulePracticeAdvance();
 }
 function schedulePracticeAdvance(){
  if(!practice.open||!practiceAdvancing||practiceAdvanceTimer||document.hidden)return;
  const run=practiceRun,shown=step;
  practiceAdvanceTimer=setTimeout(()=>{
   practiceAdvanceTimer=0;
   if(run!==practiceRun||step!==shown||!practice.open||!practiceAdvancing||document.hidden)return;
   advancePractice();
  },600);
 }

 // One bounded focus path: game browsing stops at the featured shelf. Shake is the sole motion
 // entrance to console utilities; the same dialog remains mouse accessible.
 function shelfItems(){return [...shelf.querySelectorAll('.bz-tile')].filter(x=>!x.hidden);}
 function chooseShelf(delta){
  const tiles=shelfItems(),at=tiles.findIndex(t=>t.classList.contains('bz-active'));
  if(at<0)return;
  const to=at+delta;if(to<0||to>=tiles.length){cue('edge');return;}
  const next=tiles[to];
  if(!window.BallZConsolePresentation?.selectGame(next.dataset.game,delta>0?'right':'left'))next.click();
  const selected=shelfItems().find(t=>t.dataset.game===next.dataset.game)||next;
  selected.focus({preventScroll:true});selected.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
  setHint(selected.getAttribute('aria-label')||'Game selected');
 }
 function toggleHomeAudio(){
  if(!master)return;
  master.toggle();paintMuteKey();if(!master.muted)cue('confirm');
  setHint(master.muted?'Audio muted':'Audio on',1600);
 }
 function libraryTiles(){return [...shellPanel.querySelectorAll('.bz-library-grid .bz-tile,.bz-library-future summary')].filter(el=>!el.disabled&&(!el.closest('details:not([open])')||el.matches('summary')));}
 function prepareLibrary(){
  const tiles=libraryTiles(),signature=tiles.map(e=>e.dataset.game).join('|');
  if(signature!==librarySignature||libraryIndex<0||libraryIndex>=tiles.length){clearFocus();librarySignature=signature;const focused=tiles.indexOf(document.activeElement);libraryIndex=focused>=0?focused:Math.max(0,tiles.findIndex(x=>x.dataset.game===shelf.querySelector('.bz-active')?.dataset.game));}return tiles;
 }
 function libraryFocus(tiles,i){if(!tiles.length)return;tiles.forEach(t=>t.classList.remove('bz-motion-focus'));libraryIndex=(i+tiles.length)%tiles.length;const t=tiles[libraryIndex];t.classList.add('bz-motion-focus');t.focus({preventScroll:true});t.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});}
 let utilityFocus=null;
 function utilityItems(){
  if(!shellPanel.open)return [];
  if(!['console','settings','my-ball','controller','multiplayer','resume'].includes(shellPanel.dataset.panel))return [];
  return [...get('bzPanelBody').querySelectorAll('button,summary,select,input:not([type=file]):not([type=hidden])')].filter(el=>!el.disabled&&!el.hasAttribute('data-bz-pointer-only')&&!el.closest('[hidden],[inert]')&&(!el.closest('details:not([open])')||el.matches('summary'))&&el.getClientRects().length>0);
 }
 function utilityChoose(list,i){if(!list.length)return;utilityFocus?.classList.remove('bz-motion-focus');utilityFocus=list[(i+list.length)%list.length];utilityFocus.classList.add('bz-motion-focus');utilityFocus.focus({preventScroll:true});utilityFocus.scrollIntoView({block:'nearest',behavior:'instant'});}
 function context(){if(introActiveId&&practice.open)return 'practice';if(extra?.editorOpen||extraRoute())return extra.context();if(window.BallZPuttSpacePrompt?.open)return 'putt-space';if(guide.open)return 'guide';if(practice.open)return 'practice';if(tutorial?.open)return 'tutorial';if(window.BallZGuidedSetup?.open)return 'guided-setup';const route=menuRoute();if(route!=='home')return route;return guide.open?'guide':practice.open?'practice':shellPanel.open?(shellPanel.dataset.panel==='multiplayer'?'utility:multiplayer':libraryTiles().length?'library':'utility:'+shellPanel.dataset.panel):'shelf';}
 function handle(action,fromRemote=false){
  if(!navigable()||(!fromRemote&&(!ball()||!session.listening))||(fromRemote&&!remoteNavLive()))return;
  const confirm=window.BallZDirectMenu;
  if(action==='left'||action==='right')confirm?.cancelSelection?.();
  // Clearing a stale confirmation must never swallow a tutorial skip.
  const instructional=guide.open||practice.open||tutorial?.open||window.BallZPuttSpacePrompt?.canSkip||window.BallZGuidedSetup?.canSkip;
  // Ignore an unadvertised gesture before it can cancel confirmation or
  // change focus. The console root closes with shake; child panels go back
  // with toss. Other instruction/extra owners retain their own commands.
  const separateOwner=instructional||extra?.editorOpen||extraRoute()||window.BallZGuidedSetup?.open||window.BallZPuttSpacePrompt?.open||tutorial?.open;
  if(!separateOwner){
   if(onHome()&&shellPanel.open){
    const root=shellPanel.dataset.panel==='console';
    if((action==='menu'&&!root)||(action==='back'&&root))return;
   }else if(!onHome()&&action==='menu')return;
  }
  if((action==='back'||action==='menu')&&confirm?.cancelSelection?.()&&!(action==='back'&&instructional))return;
  if(guide.open){
   if(action==='back'){dismissGuide();session.resetPipeline(now());return;}
   if(guideRead&&!guideRead.ready())return;
   if(!guide.querySelector('.bz-guide-skip').hidden&&(action==='left'||action==='right')){cue(action);chooseGuide(guideChoice+(action==='right'?1:-1));return;}
   if(action==='select'&&!guide.querySelector('.bz-guide-skip').hidden){const b=guide.querySelector(guideChoice===1?'.bz-guide-done':'.bz-guide-skip');if(confirm?.select?.(b,undefined,'guide')??(b.click(),true))session.resetPipeline(now());return;}
   if(action==='select'){const b=guide.querySelector('.bz-guide-done');if(confirm?.select?.(b,dismissGuide,'guide')??(dismissGuide(),true))session.resetPipeline(now());}return;
  }
  window.BallZConsolePolish?.activity();
  try{window.BallZLivingBall?.pulse(action);}catch{}
  if(introActiveId&&practice.open){practiceAction(action);return;}
  if(extra?.editorOpen||extraRoute()){extra.handle(action);return;}
  if(window.BallZPuttSpacePrompt?.open){cue(action);BallZPuttSpacePrompt.action(action);return;}
  if(practice.open){practiceAction(action);return;}
  if(tutorial?.open){tutorial.action(action);return;}
  if(window.BallZGuidedSetup?.open){cue(action);window.BallZGuidedSetup.action(action);return;}
  if(!onHome()){
   if(guide.open)return;
   const target=lobby?.legend();if(target)illuminate(action,target);
   if(action==='back'){cue('back');showPage('home');sync();return;}
   lobby?.handle(action);return;
  }
  illuminate(action);
  if(action==='menu'){
   if(shellPanel.open){shellPanel.close();clearFocus();cue('back');}
   else window.BallZConsolePresentation?.openConsoleMenu();
   session.resetPipeline(now());return;
  }
  if(shellPanel.open){
   if(action==='back'){if(shellPanel.dataset.panel==='my-ball'&&playerPanel){cue('back');playerPanel.back();clearFocus();return;}window.BallZConsolePresentation?.backPanel();clearFocus();setHint(defaultHint());return;}
   if(['console','settings','my-ball','controller','multiplayer','resume'].includes(shellPanel.dataset.panel)){
    const list=utilityItems();if(!list.length)return;
    const current=list.indexOf(utilityFocus),at=current<0?Math.max(0,list.indexOf(document.activeElement)):current;
    if(action==='left'||action==='right'){cue(action);utilityChoose(list,current<0&&document.activeElement!==list[at]?at:at+(action==='right'?1:-1));}
    else if(action==='select'){const el=list[at],run=()=>extra?extra.activate(el):el.click();if(confirm?.select?.(el,run,'utility')===false)return;if(!confirm?.select)run();if(extra?.editorOpen)return;const after=utilityItems();if(after.length){const focused=after.indexOf(document.activeElement);utilityChoose(after,focused>=0?focused:Math.min(at,after.length-1));}}
    return;
   }
   const tiles=prepareLibrary();if(!tiles.length){cue('unavailable');setHint('Toss to go back',1300);return;}
   if(action==='left'||action==='right'){cue(action);libraryFocus(tiles,libraryIndex+(action==='right'?1:-1));}
   else if(action==='select'&&tiles[libraryIndex]){const item=tiles[libraryIndex];if(confirm?.select?.(item,undefined,'library')===false)return;if(!confirm?.select)item.click();if(item.matches('summary')){cue('select');const after=prepareLibrary();libraryFocus(after,after.indexOf(item));}else clearFocus();}
   return;
  }
  if(action==='left'||action==='right')chooseShelf(action==='right'?1:-1);
  else if(action==='back')toggleHomeAudio();
  else if(action==='select'){
   if(!play.hidden&&!play.disabled){if(confirm?.select?.(play,undefined,'shelf')===false)return;if(!confirm?.select)play.click();session.resetPipeline(now());sync();}
   else {cue('unavailable');setHint('Coming soon — tap red or blue to browse',1500);}
  }
 }
 window.BallZConsoleRemoteAction=action=>{if(onHome()&&remoteNavLive()){handle(action,true);return true;}return false;};
 // My Ball uses the same optional practice, visual guide and per-ball profile.
 // No new motion, calibration, or Bluetooth path is introduced.
 window.BallZMyBall={
  nickname:()=>profileStore?.read(playerProfile()).nickname||'',
  rename:(id,name)=>{profileStore?.setNickname(BallZGameGuides.profileKey(id),name);document.dispatchEvent(new CustomEvent('ballz:profile-changed'));},
  practice:()=>{if(environment().ready&&!environment().remote){startPractice();}else{shellPanel.close();openGuide(null);}}
 };
 // Mouse and keyboard remain useful alongside the ball. Only the explicit
 // mode button, genuine connection/safety loss, or a competing Remote pauses
 // the console owner. A pointer click on a game or its setup must not disarm it.
 document.addEventListener('click',e=>{
  if(e.isTrusted&&onMenu()&&!onHome()&&controlled())lobby?.followPointer(e.target);
 },true);
 // Transfer an explicitly activated standalone Navigation Remote into any
 // game setup regardless of whether the route was chosen by a gesture,
 // mouse, key, or Library. The original route hooks remain authoritative.
 if(typeof showPage==='function'){
  const originalPage=showPage;
  showPage=function(...args){
   const transfer=remoteNavLive()&&onHome()&&['golf','price','color','spin','twin'].includes(args[0]);
   const value=originalPage.apply(this,args);
   sync();
   if(transfer&&onMenu()&&session.listening)enable('manual');
   return value;
  };
 }
 // Setup art is deliberately static. Avoid creating a second full WebGL
 // golf course in the menu, which can stall sensor delivery on first entry.
 // The game's actual renderer and all round state stay intact.
 if(typeof golfLobbyDrawNow==='function'){
  const originalLobbyDraw=golfLobbyDrawNow;
  golfLobbyDrawNow=function(...args){
   if(menuRoute()==='golf'){get('golfLobby3D').hidden=true;get('golfCover').hidden=true;return;}
   return originalLobbyDraw.apply(this,args);
  };
 }
 // Preserve the original callback, receiver, arguments, return value and
 // exception behavior. Menu-only faults fail closed after original handling.
 const originalMotion=onMotion;
 // In a two-ball session, player 2 can hold the remote. Exactly one ball
 // feeds the menu detector, and a swap drops any half-finished gesture.
 window.BallZMenuGuest=(a,g,dt,up)=>{try{sync();if(session.listening)session.push(a,g,dt,up,now());}catch{mouse('error');}};
 window.BallZMenuGuest.reset=()=>session.resetPipeline(now());
 onMotion=function(...args){
  const value=originalMotion.apply(this,args);
  try{sync();if(session.listening&&window.BallZMultiplayer?.remoteSeat()!==1)session.push(accel,gyro,args[1],invRotate([0,1,0]),now());}catch{mouse('error');}
  // Independent read-only presentation; errors cannot alter the input owner.
  try{if(phase==='ready'&&calDone)window.BallZLivingBall?.capture?.(q);if(onMenu()&&environment().ready){window.BallZLivingBall?.sample(q);if(controlled()&&!practice.open&&!guide.open&&!tutorial?.open&&!window.BallZPuttSpacePrompt?.open)window.BallZGuidedSetup?.sample(accel,gyro,invRotate([0,1,0]),args[1]);}}catch{}
  return value;
 };
 let lastInstructionKey='';
 function syncContext(){
  const current=context(),instructionKey=current==='practice'?practice.dataset.move+':'+!!practiceAdvancing:current==='guided-setup'?get('bzGuidedSetup')?.dataset.step:current==='putt-space'?get('bzPuttSpacePrompt')?.dataset.instruction:current==='tutorial'?get('bzGameTutorial')?.dataset.instruction:'';
  if(current===lastContext&&instructionKey===lastInstructionKey){
   // Ownership can return while the library is still open. Repaint the
   // existing cursor without resetting the detector or changing the menu.
   if(controlled()&&current==='library'&&libraryIndex<0){const tiles=prepareLibrary();libraryFocus(tiles,libraryIndex);}
   if(controlled()&&current.startsWith('utility:')&&!utilityFocus){const list=utilityItems();if(list.length)utilityChoose(list,Math.max(0,list.indexOf(document.activeElement)));}
   return false;
  }
  lastInstructionKey=instructionKey;
  lastContext=current;clearFocus();session.resetPipeline(now());
  if(controlled()&&current==='library'){const tiles=prepareLibrary();libraryFocus(tiles,libraryIndex);}
  if(controlled()&&current.startsWith('utility:')){const list=utilityItems();if(list.length){const focus=list.indexOf(document.activeElement),preferred=list.indexOf(get('bzPanelBody').querySelector('[data-bz-practice]'));utilityChoose(list,focus>=0?focus:Math.max(0,preferred));}}
  lastState=ball()?'settling':'mouse';refreshActionLabel();return true;
 }
 // Reuse the visible skip button for short-lived feedback. Restore its
 // original wording after the catch/retry or an instruction transition.
 let tossCopy=null;
 function paintTossFeedback(){
  const button=guide.open?guide.querySelector('.bz-guide-skip'):practice.open?get('bzPracticeSkip'):window.BallZPuttSpacePrompt?.canSkip?get('bzPuttSpacePrompt')?.querySelector('[data-space-skip]'):tutorial?.open?get('bzGameTutorial')?.querySelector('.bz-tut-skip'):window.BallZGuidedSetup?.canSkip?get('bzGuideOptions'):null;
  const hint=button&&!button.hidden?session.tossFeedback():'';
  if(tossCopy&&(!hint||tossCopy.button!==button)){
   if(tossCopy.button.textContent===tossCopy.shown)tossCopy.button.textContent=tossCopy.normal;
   tossCopy=null;
  }
  if(!hint)return;
  if(!tossCopy)tossCopy={button,normal:button.textContent,shown:hint};
  else if(button.textContent!==tossCopy.shown)tossCopy.normal=button.textContent;
  if(button.textContent!==hint)button.textContent=hint;
  tossCopy.shown=hint;
 }
 function tick(){
  requestAnimationFrame(tick);
  try{
   sync();refreshMode();updateGuide();profileRecords?.checkIdentity();try{playerPanel?.update();}catch{}
   // The separate Remote is also visibly listening only when it is ready.
   const hideRemoteLegend=typeof remoteMotion==='undefined'||remoteMotion.mode!=='nav';if(remoteLegend.hidden!==hideRemoteLegend)remoteLegend.hidden=hideRemoteLegend;
   const activeRemote=typeof remoteOn!=='undefined'&&remoteOn&&typeof remoteReady!=='undefined'&&remoteReady&&!document.hidden;
   if(document.body.dataset.bzRemoteGlow!==String(!!activeRemote&&!(onHome()&&remoteNavLive())))document.body.dataset.bzRemoteGlow=String(!!activeRemote&&!(onHome()&&remoteNavLive()));
   const route=menuRoute(),atHome=navigable(),listening=session.listening;
   const setup=route&&route!=='home'?route:typeof page!=='undefined'&&page==='price'&&get('priceLobby')?.hidden===false&&typeof priceLoading!=='undefined'&&priceLoading?'price':'';
   if(document.body.dataset.bzGameMenu!==setup)document.body.dataset.bzGameMenu=setup;
   const active=!!route&&controlled();
   if(document.body.dataset.bzMenuOwner!==(active?'ball':'mouse'))document.body.dataset.bzMenuOwner=active?'ball':'mouse';
   const viewState=route?(active?(lastState==='waiting'?'waiting':'active'):environment().ready?'ready':'disconnected'):'none';
   if(document.body.dataset.bzControllerState!==viewState)document.body.dataset.bzControllerState=viewState;
   if(setupMemory?.observe(route,playerProfile(),typeof page==='undefined'?'':page))lobby?.clear();
   window.BallZGuidedSetup?.observe(route,environment().ready,{profile:playerProfile(),preferred:setupMemory?.preferredStart(route)});
   lobby?.render(setup,active,!!route&&environment().ready,lastState);
   extra?.render(controlled());
   window.BallZPuttSpacePrompt?.observe(route,environment().ready,playerProfile());
   tutorial?.observe(route,playingGame(),guide.open||practice.open||shellPanel.open||window.BallZPuttSpacePrompt?.open||window.BallZGuidedSetup?.open);
   if(shellPanel.open&&shellPanel.dataset.panel==='controller')tutorial?.updateCard(get('bzPanelBody')?.querySelector('.bz-profile-card'));
   paintTossFeedback();
   if(!atHome){if(wasHome){clearTimeout(feedbackTimer);if(feedbackTarget)delete feedbackTarget.dataset.pulse;feedbackTarget=null;delete legend.dataset.pulse;clearTimeout(wakeTimer);delete toggle.dataset.wake;clearFocus();closePractice();status.hidden=true;lastContext='';}wasHome=false;wasListening=false;return;}
   if(!wasHome||listening!==wasListening){lastState=ball()?'settling':'mouse';setHint(defaultHint());}
   wasHome=true;wasListening=listening;
   syncContext();
   // Keep the toss recognizer alive while instructions are visible. A
   // deliberate released toss may skip during reading; taps/shakes may not.
   const gateReady=practice.open?practiceRead?.ready():guide.open?guideRead?.ready():window.BallZPuttSpacePrompt?.open?window.BallZPuttSpacePrompt.inputReady?.():tutorial?.open?tutorial.inputReady?.():window.BallZGuidedSetup?.open?window.BallZGuidedSetup.inputReady?.():true;
   const result=session.instructionFrame(now(),gateReady!==false);refreshMode();
   if(gateReady===false){
    if(result.action==='back'){handle('back');syncContext();}
    return;
   }
   if(result.action)handle(result.action);
   // A confirmation/back can synchronously close a panel or change routes.
   // Reset and show settling in the same render, not one frame later.
   if(!navigable()){sync();return;}
   const transitioned=syncContext(),state=transitioned?(ball()?'settling':'mouse'):result.state;
   if(state!==lastState){lastState=state;refreshActionLabel();if(!hintUntil||now()>hintUntil)setHint(defaultHint());}
   if(hintUntil&&now()>hintUntil)setHint(defaultHint());
  }catch{mouse('error');}
 }
 document.addEventListener('visibilitychange',()=>{sync();refreshMode();if(!document.hidden)schedulePracticeAdvance();});
 document.addEventListener('ballz:connection-ui',()=>{if(onHome()&&(!hintUntil||now()>hintUntil))setHint(defaultHint());});
 // Route changes immediately clear input, not merely at the next frame.
 new MutationObserver(()=>{sync();if(!onHome()){clearFocus();if(!onMenu())closePractice();status.hidden=true;lastContext='';}else{lastState='settling';setHint(defaultHint());}refreshMode();}).observe(home,{attributes:true,attributeFilter:['hidden']});
 intro?.enable();sync();refreshMode(true);requestAnimationFrame(tick);
})();

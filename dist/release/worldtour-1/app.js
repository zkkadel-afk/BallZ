const labels={disconnected:'Ball disconnected',connecting:'Connecting',reconnecting:'Connecting',calibrating:'Match your ball',ready:'Ball connected',error:'Connection needs attention'};
let page='home',round=null;
const liveFlight=new FlightMetrics(800);
function best(k){try{return Number(localStorage.getItem('ballz-best-'+k))||0}catch{return 0}}
function record(k,v){if(v>best(k)){try{localStorage.setItem('ballz-best-'+k,v)}catch{}}updateBest();}
function updateBest(){$('colorBest').textContent='Best: '+best('color');$('spinBest').textContent='Best: '+best('spin').toFixed(1);}
function onPhase(p,detail){window.BallZConnectionUX?.resetAlignmentPreview?.(document);if(page==='racing')window.BallZRacing?.setReady(p==='ready'&&calDone);if(page==='basketball')window.BallZBasketball?.setReady(p==='ready'&&calDone);if(page==='court-games')window.BallZCourtGames?.setReady(p==='ready'&&calDone);if(page==='candy-olympics')window.BallZCandyOlympics?.setReady(p==='ready'&&calDone);if(page==='twin')window.BallZTwinEntry?.phase(p);if(page==='bowling')window.BallZBowlingEntry?.phase(p);
 if(p!=='ready'){liveFlight.reset();renderFlight(false);}
 $('connectionStatus').textContent=labels[p];$('connectionDetail').textContent=detail;
 const connection=$('connect').closest?.('.connection');if(connection)connection.dataset.state=p;
 $('connectionDot').className='dot '+(p==='ready'?'ready':p==='disconnected'||p==='error'?'':'wait');
 $('connect').hidden=['ready','calibrating','connecting','reconnecting'].includes(p);$('disconnect').hidden=p==='disconnected'||p==='error';$('calibration').hidden=p!=='calibrating';
 $('heroConnect').textContent=p==='ready'?'Open motion lab':p==='disconnected'||p==='error'?'Connect your ball':'Connecting…';
 $('heroConnect').disabled=['connecting','calibrating','reconnecting'].includes(p);
 $('colorStart').disabled=p!=='ready'||round?.type==='color';$('spinStart').disabled=p!=='ready'||round?.type==='spin';$('recenter').disabled=p!=='ready';
 if(typeof golfPhase==='function')golfPhase(p);if(typeof pricePhase==='function')pricePhase(p);if(typeof remotePhase==='function')remotePhase(p);if(typeof testPhase==='function')testPhase(p);if(typeof studioPhase==='function')studioPhase(p);window.BallZPlatform?.routePhase(page,p==='ready'&&calDone);if(round?.type==='spin'){if(p!=='ready'){arcadeNeedsMotion=true;arcadeRoundMenu(true);}else if(arcadeMenuPause){arcadeMenuRefresh();}}else if(p!=='ready'&&round)finish('Connection interrupted. Try again when ready.',false);
}
function showPage(p){const previousPage=page;if(p==='color'||p==='spin')p='home';if(!['home','lab','tests','studio','remote','price','golf','twin','bowling','trivia','trivia-duel','science','racing','basketball','court-games','candy-olympics'].includes(p)&&!(window.BallZPlatform?.has(p)&&$(p)))p='home';if(window.BallZLazyGames?.hold(p,showPage))return;window.BallZPlatform?.leaveRoute(previousPage,p);if(previousPage==='racing'&&p!==previousPage)window.BallZRacing?.leave();if(previousPage==='basketball'&&p!==previousPage)window.BallZBasketball?.leave();if(previousPage==='court-games'&&p!==previousPage)window.BallZCourtGames?.leave();if(previousPage==='candy-olympics'&&p!==previousPage)window.BallZCandyOlympics?.leave();if(round&&p!==page){if(round.type==='spin')arcadeParkSpin();else finish('Round ended.',false);}if(page==='tests'&&p!==page&&typeof testLeave==='function')testLeave();if(['studio','lab'].includes(page)&&p!==page&&typeof studioLeave==='function')studioLeave();page=p;for(const el of document.querySelectorAll('.page'))el.hidden=el.id!==(p==='trivia-duel'?'trivia':p);if(document.getElementById('bzConsole')){document.body.classList.toggle('bz-console-home',p==='home');document.documentElement.dataset.ballzRoute=p;document.documentElement.removeAttribute('data-ballz-boot');}for(const el of document.querySelectorAll('.nav'))el.classList.toggle('active',el.dataset.page===p);try{history.replaceState(null,'','#'+p);window.scrollTo(0,0)}catch{}if(typeof remotePageChange==='function'){remotePageChange(previousPage,p);if(p==='remote'){remoteRead();remoteRenderGestures();remoteUpdateUI();}}if(typeof pricePage==='function')pricePage(previousPage,p);if(typeof golfPage==='function')golfPage(previousPage,p);window.BallZTwinEntry?.page(previousPage,p);if((p==="trivia"||p==="trivia-duel"||p==="racing"||p==="basketball"||p==="court-games"||p==="candy-olympics")&&typeof remoteOn!=="undefined"&&remoteOn)remoteStop(p==='racing'?"Remote turned off for Racing.":p==='basketball'?"Remote turned off for Basketball.":"Remote turned off for Trivia.");window.BallZTrivia?.page(previousPage,p);if(previousPage==='bowling'||p==='bowling')window.BallZBowlingEntry?.page(previousPage,p);if(p==='racing'&&previousPage!==p){window.BallZRacing?.setReady(phase==='ready'&&calDone);window.BallZRacing?.enter();}if(p==='basketball'&&previousPage!==p){window.BallZBasketball?.setReady(phase==='ready'&&calDone);window.BallZBasketball?.enter();}if(p==='court-games'&&previousPage!==p){window.BallZCourtGames?.setReady(phase==='ready'&&calDone);window.BallZCourtGames?.enter();}if(p==='candy-olympics'&&previousPage!==p){window.BallZCandyOlympics?.setReady(phase==='ready'&&calDone);window.BallZCandyOlympics?.enter();}if(p==='spin'&&previousPage!==p&&arcadeSavedSpin)arcadeRestoreSpin();window.BallZPlatform?.enterRoute(p,previousPage,phase==='ready'&&calDone);}
document.querySelectorAll('[data-page]').forEach(el=>el.addEventListener('click',()=>showPage(el.dataset.page)));
$('brand').onclick=e=>{e.preventDefault();showPage('home')};
window.addEventListener('hashchange',()=>showPage(location.hash.slice(1)));
$('connect').onclick=chooseDevice;$('connect').disabled=false;$('disconnect').onclick=disconnectBall;
$('heroConnect').onclick=()=>phase==='ready'?showPage('lab'):chooseDevice();
$('recenter').onclick=()=>recenter(false);$('tiltOnly').onclick=()=>{tiltMode=true;stationary=null;if(typeof resetAlignmentRead==='function')resetAlignmentRead();status('Tilt-only alignment · hold still');};
$('reset').onclick=()=>{turns=0;clearTaps();liveFlight.reset();renderFlight(phase==='ready');};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(JSON.stringify({packets,samples:decoder?.samples??0,header:decoder?.header,heads,logs,gyro,accel,turns,calDone,tiltMode,tapCounts,tapHistory,orientation:q},null,2));$('copy').textContent='Copied';setTimeout(()=>$('copy').textContent='Copy diagnostics',1500)}catch{$('copy').textContent='Copy failed';}};
function target(){round.target=Math.random()<.5?'red':'blue';$('colorTarget').dataset.color=round.target;$('colorCue').textContent='Tap '+round.target;$('colorMessage').textContent='Tap the matching hemisphere';}
let arcadeMenuGesture=null,arcadeMenuPause=0,arcadeGameDialog=null,arcadeMenuFocus=0,arcadeSavedSpin=null,arcadeNeedsMotion=false,arcadeColorQueue=[];
window.BallZArcadeResume=id=>id==='spin'&&!!arcadeSavedSpin;
function arcadeSpinHUD(active){document.body.classList.toggle('bz-spin-playing',!!active);if($('spinMenu'))$('spinMenu').hidden=!active;}
function arcadeParkSpin(){
 if(round?.type!=='spin')return;
 arcadeSavedSpin={...round,remaining:Math.max(0,round.end-(arcadeMenuPause||performance.now()))};
 round=null;arcadeMenuPause=0;arcadeNeedsMotion=false;arcadeMenuGesture?.stop();if(arcadeGameDialog?.open)arcadeGameDialog.close();arcadeSpinHUD(false);
 $('spinStart').disabled=phase!=='ready';
}
function arcadeRestoreSpin(){
 if(!arcadeSavedSpin||round)return;
 const {remaining,...data}=arcadeSavedSpin;arcadeSavedSpin=null;round={...data,end:performance.now()+remaining};arcadeNeedsMotion=true;
 arcadeMenuGesture=new BallZInternet.MotionInput({Impact:ImpactDetector,Shake:ShakeDetector,menuShake:true});arcadeMenuGesture.start();arcadeSpinHUD(true);$('spinStart').disabled=true;
 arcadeRoundMenu(true);
}

function arcadeMenuChoose(at){const keys=[...arcadeGameDialog.querySelectorAll('button')].filter(b=>!b.hidden&&!b.disabled);arcadeMenuFocus=Math.max(0,Math.min(keys.length-1,at));keys.forEach((b,i)=>b.classList.toggle('bz-motion-focus',i===arcadeMenuFocus));keys[arcadeMenuFocus]?.focus({preventScroll:true});}
const arcadeDirect=globalThis.BallZDirectMenu;
arcadeDirect?.register('arcade-pause',()=>round&&arcadeGameDialog?.open&&phase==='ready'?{key:round.type,kind:'pause',host:arcadeGameDialog,items:arcadeDirect.build([...arcadeGameDialog.querySelectorAll('button')]).map(x=>x.el?.hasAttribute('data-end')?{...x,confirmTwice:true,run:()=>finish('Round ended.',false)}:x)}:null);
function arcadeMenuTap(color){if(arcadeDirect?.dispatch('arcade-pause',color))return;const keys=[...arcadeGameDialog.querySelectorAll('button')].filter(b=>!b.hidden&&!b.disabled);if(color==='groove'){const b=keys[arcadeMenuFocus];if(b)arcadeDirect?.select?.(b,undefined,'arcade-pause')??b.click();return;}if(color==='red'||color==='blue'){const before=arcadeMenuFocus;arcadeMenuChoose(before+(color==='red'?1:-1));window.BallZConsoleTone?.(before===arcadeMenuFocus?'edge':color==='red'?'right':'left');}}
function arcadeRoundMenu(force=false){
 arcadeColorQueue=[];
 if(!round)return;
 if(arcadeMenuPause&&!force){arcadeResumeRound();return;}
 if(!arcadeMenuPause){arcadeMenuPause=performance.now();if(arcadeGameDialog){delete arcadeGameDialog.dataset.endConfirm;arcadeGameDialog.querySelector('[data-end]').textContent='End round';}}
 if(!arcadeGameDialog){
  arcadeGameDialog=document.createElement('dialog');arcadeGameDialog.className='bz-panel bz-game-pause';arcadeGameDialog.setAttribute('aria-label','Game menu');arcadeGameDialog.innerHTML='<h2>Game paused</h2><p>Tap the color beside an action</p><div class="bz-practice-actions"><button type="button" data-continue>Continue</button><button type="button" data-reconnect hidden>Connect ball</button><button type="button" data-home>Home</button><button type="button" data-end>End round</button></div><p class="bz-pause-help"></p>';
  arcadeGameDialog.querySelector('[data-continue]').onclick=arcadeResumeRound;
  arcadeGameDialog.querySelector('[data-reconnect]').onclick=()=>{if(arcadeGameDialog.open)arcadeGameDialog.close();$('connect').click();};
  arcadeGameDialog.querySelector('[data-end]').onclick=()=>{if(Number(arcadeGameDialog.dataset.endConfirm)>performance.now()){delete arcadeGameDialog.dataset.endConfirm;finish('Round ended.',false);return;}arcadeGameDialog.dataset.endConfirm=String(performance.now()+5000);arcadeGameDialog.querySelector('.bz-pause-help').textContent='Tap red again to end the round.';};
  arcadeGameDialog.querySelector('[data-home]').onclick=()=>showPage('home');
  arcadeGameDialog.addEventListener('cancel',e=>{e.preventDefault();arcadeResumeRound();});
  document.body.append(arcadeGameDialog);
 }
 arcadeMenuRefresh();
}
function arcadeMenuRefresh(){
 if(!round||!arcadeGameDialog)return;
 const connected=phase==='ready',canResume=connected&&!arcadeNeedsMotion,busy=['connecting','reconnecting','calibrating'].includes(phase);
 const reconnect=arcadeGameDialog.querySelector('[data-reconnect]'),cont=arcadeGameDialog.querySelector('[data-continue]');
 cont.disabled=!canResume;cont.textContent=canResume?'Continue':'Waiting for ball';
 reconnect.hidden=connected||busy||$('connect').hidden||$('connect').disabled;
 arcadeGameDialog.querySelector('h2').textContent=canResume?'Game paused':'Your round is safe';
 arcadeGameDialog.querySelector('p').textContent=canResume?'Tap the color beside an action':connected?'Hold your ball still. Your round is waiting.':'Reconnect your ball, then continue.';
 arcadeGameDialog.querySelector('.bz-pause-help').textContent=Number(arcadeGameDialog.dataset?.endConfirm)>performance.now()?'Tap red again to end the round.':round.type==='spin'?'Spin the ball to charge the vault. Double-tap blue to pause.':'Tap the matching color. Double-tap blue to pause.';
 // Let the native pairing and alignment surfaces remain accessible.
 if(busy){if(arcadeGameDialog.open)arcadeGameDialog.close();return;}
 if(!arcadeGameDialog.open)arcadeGameDialog.showModal();arcadeMenuChoose(0);
}
function arcadeResumeRound(){
 if(round&&(phase!=='ready'||arcadeNeedsMotion))return;
 if(round&&arcadeMenuPause)round.end+=performance.now()-arcadeMenuPause;
 arcadeMenuPause=0;arcadeLastMotion=performance.now();if(arcadeGameDialog?.open)arcadeGameDialog.close();arcadeMenuGesture?.start();
}
function start(k){if(phase!=='ready'||round)return;arcadeColorQueue=[];if(k==='spin'&&arcadeSavedSpin){arcadeRestoreSpin();return;}arcadeNeedsMotion=false;if(k==='spin'){arcadeSpinHUD(true);arcadeLastMotion=performance.now();}arcadeMenuGesture=new BallZInternet.MotionInput({Impact:ImpactDetector,Shake:ShakeDetector,menuShake:true});arcadeMenuGesture.start();if(typeof remoteOn!=='undefined'&&remoteOn)remoteStop('Remote turned off for game play.');round={type:k,score:0,end:performance.now()+(k==='color'?20000:15000)};if(k==='color'){if($('colorMenu'))$('colorMenu').hidden=false;$('colorScore').textContent='0';target();}else{$('spinScore').textContent='0.0';$('vaultCircle').style.setProperty('--progress','0%');$('vaultText').textContent='Locked';$('spinMessage').textContent='Spin the ball to charge the vault.';}$('colorStart').disabled=true;$('spinStart').disabled=true;}
function finish(message,save=true){if(!round)return;if(save&&!arcadeMenuPause)arcadeFlushColors(true);arcadeColorQueue=[];const r=round;round=null;if(r.type==='spin'){arcadeSavedSpin=null;arcadeNeedsMotion=false;arcadeSpinHUD(false);}arcadeMenuPause=0;arcadeMenuGesture?.stop();if(arcadeGameDialog?.open)arcadeGameDialog.close();if(save)record(r.type,r.score);if(r.type==='color'){if($('colorMenu'))$('colorMenu').hidden=true;$('colorCue').textContent=message?'Round ended':'Time!';$('colorTarget').dataset.color='';$('colorMessage').textContent=message||'Score: '+r.score;}else{$('spinMessage').textContent=message||'Time! '+r.score.toFixed(1)+' rotations';}$('colorStart').disabled=phase!=='ready';$('spinStart').disabled=phase!=='ready';}
function arcadeColorScore(t){if(!round||round.type!=='color'||t.at>=round.end)return;if(t.color===round.target){round.score++;$('colorScore').textContent=round.score;target();}else if(t.color!=='groove'){$('colorMessage').textContent='Wrong side — try again';}}
function arcadeFlushColors(force=false){if(!arcadeColorQueue.length)return;if(force||!arcadeMenuGesture?.bluePause?.waiting&&performance.now()-arcadeColorQueue[0].at>390){const pending=arcadeColorQueue;arcadeColorQueue=[];for(const t of pending)arcadeColorScore(t);}}
function onTap(t){if(typeof studioTap==='function')studioTap(t);if(arcadeMenuPause||round?.type!=='color'||performance.now()>=round.end)return;const tap={...t,at:Number.isFinite(t.at)?t.at:performance.now()};if(tap.color==='blue'||arcadeColorQueue.length){arcadeColorQueue.push(tap);return;}arcadeColorScore(tap);}
function onMotion(sp,dt){if(phase==='ready'&&calDone)window.BallZPlatform?.input(page,accel,gyro,dt,q);if(page==='court-games'&&phase==='ready'&&calDone){try{window.BallZCourtGames?.sample(accel,gyro,dt,q);}catch{}}if(page==='candy-olympics'&&phase==='ready'&&calDone){try{window.BallZCandyOlympics?.sample(accel,gyro,dt,q);}catch{}}if(page==='racing'&&phase==='ready'&&calDone){try{window.BallZRacing?.sample(accel,gyro,dt,q);}catch{}}if(page==='basketball'&&phase==='ready'&&calDone){try{window.BallZBasketball?.sample(accel,gyro,dt,q);}catch{}}if(page==='trivia'||page==='trivia-duel'){try{window.BallZTrivia?.primarySample(accel,gyro,dt,invRotate([0,1,0]));}catch{}}if(page==='twin')window.BallZTwinEntry?.sample(accel,gyro,q,dt);if(page==='bowling'&&phase==='ready')window.BallZBowlingEntry?.sample(accel,gyro,q,dt);window.BallZPuttSpacePrompt?.sample?.(accel,gyro,q,dt);if(typeof golfSample==='function')golfSample(accel,gyro,dt,q);if(typeof priceSample==='function')priceSample(accel,gyro,dt);if(typeof remoteSample==='function')remoteSample(accel,gyro);liveFlight.push(accel,gyro);if(typeof studioSample==='function')studioSample();if(round&&arcadeMenuGesture){arcadeLastMotion=performance.now();if(arcadeNeedsMotion&&phase==='ready'){arcadeNeedsMotion=false;if(arcadeMenuPause){arcadeMenuRefresh();return;}}arcadeMenuGesture.setGameplayPause(!arcadeMenuPause);arcadeMenuGesture.push(accel,gyro,dt);const e=arcadeMenuGesture.drain().events;if(e.some(v=>v.type==='pause')&&!arcadeMenuPause){arcadeColorQueue=[];arcadeRoundMenu();return;}if(e.some(v=>v.type==='shake')&&arcadeMenuPause){if(!arcadeDirect?.cancel('arcade-pause'))arcadeRoundMenu();return;}if(!arcadeMenuPause)arcadeFlushColors();if(arcadeMenuPause){const tap=e.find(v=>v.type==='tap');if(tap)arcadeMenuTap(tap.color);return;}}if(arcadeMenuPause||round?.type!=='spin'||performance.now()>=round.end)return;if(sp>1.5){round.score+=sp*dt/(2*Math.PI);if(round.score>=8){round.score=8;$('spinScore').textContent='8.0';$('vaultCircle').style.setProperty('--progress','100%');$('vaultText').textContent='Unlocked!';finish('Vault unlocked!');}}}
$('colorStart').onclick=()=>start('color');$('spinStart').onclick=()=>start('spin');if($('spinMenu'))$('spinMenu').onclick=()=>arcadeRoundMenu();if($('colorMenu'))$('colorMenu').onclick=()=>arcadeRoundMenu();
const size=340,cx=170,rad=134,normals=[];let ctx=null,frame=null,data=null;
function prepareLabSphere(){if(ctx)return;ctx=$('sphere').getContext('2d');if(!ctx)return;frame=ctx.createImageData(size,size);data=frame.data;for(let y=0;y<size;y++)for(let x=0;x<size;x++){let nx=(x-cx+.5)/rad,ny=(cx-y-.5)/rad,d=nx*nx+ny*ny;if(d<=1){let nz=Math.sqrt(1-d),shade=.66+.34*Math.max(0,(-.35*nx+.5*ny+.79*nz));normals.push([4*(y*size+x),nx,ny,nz,shade]);}}}
const colors={blue:[42,115,228],red:[226,54,64],groove:[83,219,91]},clamp=x=>Math.min(1,Math.max(-1,x)),deg=x=>x*180/Math.PI;
function renderFlight(ready){
 const f=ready?liveFlight.latest:null;
 $('flightAirtime').textContent=f?f.airtimeSeconds.toFixed(2)+' s':'—';
 $('flightHeight').textContent=f?(f.equalHeightEstimateM*3.28084).toFixed(2)+' ft':'—';
 $('flightSpeed').textContent=f?(f.verticalLaunchEstimateMps*2.23694).toFixed(1)+' mph':'—';
 $('liveRPM').textContent=ready?(mag(gyro)*60/(2*Math.PI)).toFixed(0)+' RPM':'—';
 const text=!ready?'Connect and align your ball to measure a toss.':liveFlight.inFlight?'Free-flight candidate in progress…':f?`${liveFlight.count} flight candidate${liveFlight.count===1?'':'s'} completed · latest shown`:'Make a small, controlled upward toss. Return to the release height.';
 if($('flightStatus').textContent!==text)$('flightStatus').textContent=text;
}
let lastDraw=0,arcadeLastMotion=0;
function redraw(now=0){requestAnimationFrame(redraw);
 // Only the first impression uses display-rate rendering. Existing coach
 // timing and game frame cadence remain exactly as before.
 if(phase==='calibrating')window.BallZConnectionUX?.renderAlignmentPreview?.(document,{quaternion:q,acceleration:accel,gyro,stationary,tiltOnly:tiltMode,sampleCount:liveSampleCount,lastSampleAt:liveSampleAt,now},window.BallZLivingBall);
 if(now-lastDraw<32)return;lastDraw=now;
 if(round?.type==='spin'&&!arcadeMenuPause&&arcadeLastMotion&&now-arcadeLastMotion>1500){arcadeNeedsMotion=true;arcadeRoundMenu(true);}
 if(round&&!arcadeMenuPause){let secs=Math.max(0,(round.end-now)/1000);$(round.type+'Time').textContent=secs.toFixed(1);if(round.type==='spin'){$('spinScore').textContent=round.score.toFixed(1);$('vaultCircle').style.setProperty('--progress',Math.min(100,round.score/8*100)+'%');}if(secs<=0)finish();}
 if(phase==='calibrating'){
  const coach=window.BallZConnectionUX;
  if(coach?.alignmentCoachView)coach.renderAlignmentCoach(document,coach.alignmentCoachView({tiltOnly:tiltMode,sampleCount:liveSampleCount,lastSampleAt:liveSampleAt,now,acceleration:accel,stationary,targetSamples:alignmentSamples,reading:typeof alignmentReadGate!=='undefined'&&!!alignmentReadGate&&!alignmentReadGate.ready()}));
 }
 if(typeof golfFrame==='function')golfFrame(now);if(typeof priceFrame==='function')priceFrame(now);if(typeof remoteFrame==='function')remoteFrame(now);if(page==='tests')testFrame(now);if(page==='studio'||page==='lab')studioFrame(now);if(page!=='lab')return;renderFlight(phase==='ready');
 let n=decoder?.samples??0,sp=mag(gyro),pole=rotate([0,1,0]);
 $('samples').textContent=n.toLocaleString();$('omega').textContent=sp.toFixed(2);$('turns').textContent=turns.toFixed(2);
 $('tilt').textContent=calDone?deg(Math.asin(Math.abs(clamp(pole[1])))).toFixed(1)+'°':'—';$('offGroove').textContent=calDone&&sp>.2?deg(Math.acos(Math.abs(clamp(gyro[1]/sp)))).toFixed(1)+'°':'—';
 $('axes').textContent='Accel XYZ: '+accel.map(x=>x.toFixed(2)).join('  ')+' / Gyro XYZ: '+gyro.map(x=>x.toFixed(2)).join('  ');
 $('orientationHint').textContent=phase==='ready'?(tiltMode?'Tilt aligned · heading approximate':'Aligned · tap either color'):phase==='calibrating'?'Hold your ball still to align':'Waiting for live motion';
 $('red').textContent=tapCounts.red;$('blue').textContent=tapCounts.blue;let flash=$('tapFlash');if(lastTap){flash.dataset.color=lastTap.color;flash.textContent=(lastTap.color==='groove'?'Near groove':lastTap.color[0].toUpperCase()+lastTap.color.slice(1)+' tap')+' · '+lastTap.force.toFixed(1)+' g';}else{flash.dataset.color='';flash.textContent='Tap either side';}
 prepareLabSphere();if(!ctx)return;
 for(const [i,x,y,z,shade] of normals){let d=pole[0]*x+pole[1]*y+pole[2]*z,color=Math.abs(d)<.065?colors.groove:d>0?colors.blue:colors.red;data[i]=color[0]*shade;data[i+1]=color[1]*shade;data[i+2]=color[2]*shade;data[i+3]=255;}ctx.putImageData(frame,0,0);
}
setInterval(()=>{const n=decoder?.samples??0;$('rate').textContent=phase==='ready'||phase==='calibrating'?Math.max(0,n-lastCount):0;lastCount=n;},1000);
showPage(location.hash.slice(1));updateBest();
if(typeof markArcadeBoot==='function')markArcadeBoot();
const bootConnectionDetail=typeof connectionTrace!=='undefined'&&connectionTrace?$('connectionDetail').textContent:'';
onPhase(phase,bootConnectionDetail||(navigator.bluetooth?'Connect your Ball2':'Open in desktop Chrome to connect'));restoreDevice();redraw();

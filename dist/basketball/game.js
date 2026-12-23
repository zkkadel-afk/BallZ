/* BallZ Hoop Club: a no-throw-required living-room shot challenge.
 * All gameplay, pause, retry, and result screens are operable with Ball2.
 * The shell alone owns navigation outside this isolated game page.
 */
(()=>{
'use strict';
const root=document.getElementById('basketball');if(!root)return;
const $=id=>document.getElementById(id),P=window.BallZBasketballPhysics;
const COURSE=P.SHOT_SPOTS,LIMIT=COURSE.length,BEST='ballz-hoop-best-v1',SAVE='ballz-hoop-round-v2';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const read=()=>{try{return Math.max(0,Number(localStorage.getItem(BEST))||0)}catch{return 0}};
const store=v=>{try{localStorage.setItem(BEST,String(v))}catch{}};
root.innerHTML=`<div class="bb-stage" id="bbStage" data-state="lobby" data-input="demo">
 <canvas id="bbCanvas" aria-label="Hoop Club basketball arena"></canvas>
 <section class="bb-lobby" id="basketballLobby" aria-label="Hoop Club setup">
   <header class="bb-lobby-header"><button class="bb-button" id="bbBack" data-bb-choice>Home</button><span class="bb-wordmark">BALL<span>Z</span></span><button class="bb-button" id="bbConnect" data-bb-choice>Connect Ball2</button><span class="bb-connected" id="bbConnected" hidden>Ball2 ready</span></header>
   <div class="bb-lobby-content">
    <div class="bb-hero-copy"><div class="bb-game-kind">BASKETBALL</div><h1>Hoop<span> Club</span></h1><p>Five shots. Find your aim, tap to shoot, and beat your best.</p><div class="bb-personal-best"><span>Personal best</span><strong id="bbBest">0</strong><small>PTS</small></div></div>
    <div class="bb-lobby-options">
     <button class="bb-play bb-primary" id="bbPlayBall" data-bb-choice hidden><strong>Play</strong><span>Lean, lock, and shoot</span></button>
     <button class="bb-play bb-primary" id="bbResume" data-bb-choice hidden><strong>Continue</strong></button>
     <button class="bb-play" id="bbDemo" data-bb-choice><strong>Try a demo</strong><span>Mouse, keys, or touch</span></button>
     <button class="bb-play" id="bbParty" data-bb-choice><strong>Play together</strong><span>2–5 players · pass & play</span></button>
     <button class="bb-play" id="bbMoreGames" data-bb-choice><strong>Basketball modes</strong><span>Full Court &amp; Arcade Basketball</span></button><button class="bb-button bb-help-button" id="bbHelp" data-bb-choice aria-label="Controls">Controls</button>
    </div>
   </div>
   <footer class="bb-key" aria-label="Menu controls"><span class="bb-key-demo"><b>← →</b> Choose</span><span class="bb-key-demo"><b>Enter</b> Select</span><span class="bb-key-demo"><b>Esc</b> Back</span><span class="bb-key-ball"><i class="bb-blue"></i> Tap blue <b>Previous</b></span><span class="bb-key-ball"><i class="bb-red"></i> Tap red <b>Next</b></span><span class="bb-key-ball"><i class="bb-green"></i> Tap green <b>Choose</b></span><span class="bb-key-ball"><b>Toss</b> to go back</span></footer>
 </section>
 <section class="bb-hud" id="bbHud" hidden>
   <header class="bb-game-head"><div class="bb-score"><small>SCORE</small><strong id="bbScore">0</strong><span>PTS</span></div><div class="bb-round"><span class="bb-player" id="bbPlayer" hidden></span><small id="bbAttempt">SHOT 1 / 5</small><div id="bbShotDots" aria-label="Shot results"></div><strong id="bbValue">2-point shot</strong></div><button class="bb-button bb-game-menu" id="bbMenu"><span>Ⅱ</span> Pause <small id="bbMenuHint">Esc</small></button></header>
   <div id="bbCommand" class="bb-command" role="status" aria-live="polite">
     <div id="bbGrip" class="bb-grip" hidden><span class="bb-grip-icon" aria-hidden="true"></span><div><strong>Red left. Blue right.</strong><small>Hold Ball2 like a steering wheel.</small></div></div>
     <div class="bb-command-copy"><h2 id="bbPrompt">Aim for the hoop</h2><p id="bbDetail">Lean Ball2 left or right.</p></div>
     <div class="bb-readybar" id="bbReadyBar" hidden><span></span></div>
   </div>
   <div class="bb-shot-result" id="bbShotResult" hidden><strong id="bbShotMark"></strong><span id="bbShotMessage"></span></div>
   <footer class="bb-shot-control" id="bbShotControl">
    <div id="bbAimControl" class="bb-aim-control"><div class="bb-meter-heading"><strong>AIM</strong><span id="bbAimHint">Aim at the hoop</span></div><div class="bb-meter bb-aim-meter"><span class="bb-aim-zone" id="bbAimZone"></span><span class="bb-meter-cursor" id="bbAimCursor"></span><input id="bbAimRange" aria-label="Aim" type="range" min="-100" max="100" value="0"></div></div>
    <div id="bbPowerControl" class="bb-power-control" hidden><div class="bb-meter-heading"><strong>POWER</strong><span id="bbPowerHint">Hit the green zone!</span></div><div class="bb-meter bb-power-meter"><span id="bbPowerZone"></span><span class="bb-meter-cursor" id="bbPowerCursor"></span></div></div>
    <div class="bb-confirm-stack"><button type="button" class="bb-play bb-primary bb-confirm" id="bbConfirm"><strong id="bbConfirmTitle">Lock aim</strong><span id="bbConfirmKey">Enter to confirm</span></button><button type="button" class="bb-button bb-reaim" id="bbReaim" hidden>Aim again</button></div>
   </footer>
 </section>
 <section id="bbOverlay" class="bb-overlay" hidden role="dialog" aria-modal="true" aria-labelledby="bbOverlayTitle"><div class="bb-overlay-panel"><div class="bb-overlay-content" id="bbOverlayContent"></div><div class="bb-overlay-actions" id="bbOverlayActions"></div><div class="bb-key bb-overlay-key" id="bbOverlayKey"><span class="bb-key-demo"><b>← →</b> Move</span><span class="bb-key-demo"><b>Enter</b> Choose</span><span class="bb-key-demo"><b>Esc</b> Back</span><span class="bb-key-ball"><i class="bb-blue"></i> Blue <b>Previous</b></span><span class="bb-key-ball"><i class="bb-red"></i> Red <b>Next</b></span><span class="bb-key-ball"><i class="bb-green"></i> Green <b>Choose</b></span><span class="bb-key-ball"><b>Toss</b> Back</span></div></div></section>
 </div>`;
let visible=false,ready=false,state='lobby',physical=false,scene=null,controls=null,round=null,aim=0,power=0,shot=null,shotAxis=null,flightTime=0,resultTime=0,elapsed=0,committed=false,inputReady=false,pausedFrom='lobby',series={players:1,player:0,results:[]},focus=0,raf=0,lastFrame=0,returnRound=false,resumeState='aim',audio=null;
const stage=$('bbStage'),lobby=$('basketballLobby'),hud=$('bbHud'),overlay=$('bbOverlay');
const bbEvents=(()=>{try{return JSON.parse(localStorage.getItem('ballz-basketball-motion-events-v1'))||[]}catch{return []}})();
function bbLog(event,cause,detail={}){bbEvents.push({at:new Date().toISOString(),state,event,cause,...detail});if(bbEvents.length>40)bbEvents.splice(0,bbEvents.length-40);try{localStorage.setItem('ballz-basketball-motion-events-v1',JSON.stringify(bbEvents))}catch{}}
let bbSkipRecoveryFrame=false;
const bbRecovering=()=>!!controls?.snapshot?.()?.recovering;
const active=()=>['aim','power','flight','result'].includes(state);
const canContinue=()=>!physical||ready;
const intermediate=()=>series.players>1&&series.player<series.players-1;
const menuStates=['lobby','help','party','confirm','paused','finish','handoff'];
function sound(kind){
 if(!visible||document.hidden||window.BallZMasterSound?.muted)return;
 if(window.BallZConsoleTone&&['select','made','miss'].includes(kind)){window.BallZConsoleTone({select:'confirm',made:'success',miss:'mistake'}[kind]);return;}
 try{
  const C=window.AudioContext||window.webkitAudioContext;if(!C)return;audio ||= new C();if(audio.state==='suspended')audio.resume().catch(()=>{});
  const now=audio.currentTime,notes=kind==='made'?[493,659,784]:kind==='miss'?[180,130]:kind==='start'?[440,587]:[320,460];
  notes.forEach((freq,i)=>{const o=audio.createOscillator(),g=audio.createGain(),t=now+i*.075;o.type=kind==='miss'?'triangle':'sine';o.frequency.value=freq;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.072,t+.015);g.gain.exponentialRampToValueAtTime(.0001,t+.25);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+.27);o.onended=()=>{o.disconnect();g.disconnect()}});
 }catch{}
}
let powerWindow=null,confirmBack=showLobby,voiceRound=null,voiceLast=-Infinity;const voiceCues=new Set(),voiceGuidance=new Set();
function say(words,achievement=false){
 if(!physical||!visible||document.hidden||!round)return;
 if(voiceRound!==round){voiceRound=round;voiceCues.clear();voiceLast=-Infinity;}
 const group=achievement?'finish':state==='aim'?'aim':state==='power'?'power':'result';
 if(voiceCues.has(group)||voiceGuidance.has(group))return;
 if(group==='result'){
  if(!shot?.swish||round.shots.length<3||!round.shots.slice(-3).every(s=>s.swish)||performance.now()-voiceLast<12000||window.BallZVoice?.speaking)return;
  words='Nice shot!';
 }
 const spokenRound=round,spokenState=state;
 if(window.BallZVoice?.speak(words,{channel:'basketball',priority:achievement?3:2,replace:achievement||group==='aim'||group==='power',volume:.62,maxAge:achievement?3000:1000,valid:()=>visible&&physical&&round===spokenRound&&state===spokenState})){voiceCues.add(group);if(group==='aim'||group==='power')voiceGuidance.add(group);voiceLast=performance.now();}
}
function setControl(mode){
 if(!controls)return;
 controls.setReady(ready).activate(physical?mode:(ready?'menu':'off'));
}
function ensure(){
 if(scene&&controls)return true;
 if(!P||!window.BallZBasketballScene?.Scene||!window.BallZBasketballControls?.create)return false;
 try{
  scene=new window.BallZBasketballScene.Scene($('bbCanvas'));
  controls=window.BallZBasketballControls.create({
   onAim:v=>{if(visible&&state==='aim'&&physical&&inputReady){aim=v;updateAim()}},
   onAction:action,onStatus:controlStatus,onReady:s=>{if(!visible||!physical||s.mode!==state)return;inputReady=true;setInputCue();if(state==='aim')updateAim()},
   onDiagnostic:e=>{if(visible&&physical){bbLog(e.event,e.cause,e);if(e.event==='recovered')bbSkipRecoveryFrame=true;}},
   onFault:r=>{if(!visible||!physical||!active())return;if(['flight','result'].includes(state)){bbLog('deferred',r);return;}pause(r==='connection'?'Reconnect Ball2 to continue.':'Hold Ball2 still, then resume.',r)}
  });
  return true;
 }catch(e){console.error('Hoop Club',e);return false}
}
function setState(v){
 state=v;stage.dataset.state=v;stage.dataset.input=physical?'ball':'demo';stage.dataset.menuInput=ready?'ball':'demo';text('bbMenuHint',physical?'Tap blue twice':'Esc');
 lobby.hidden=!['lobby','help','party','confirm'].includes(v);hud.hidden=!active()&&!['paused','finish','handoff'].includes(v);
 if(!['paused','finish','handoff','help','party','confirm'].includes(v))overlay.hidden=true;
}
function text(id,value){const x=$(id);if(x.textContent!==String(value))x.textContent=value}
// Save completed shots, not raw motion or a partially released ball. A reload
// repeats the unscored shot; a basket already committed is never duplicated.
function readCheckpoint(){
 try{
  const v=JSON.parse(localStorage.getItem(SAVE)||'null');
  if(!v||v.v!==2||!Number.isInteger(v.players)||v.players<1||v.players>5||
    !Number.isInteger(v.player)||v.player<0||v.player>=v.players||typeof v.ballMode!=='boolean'||
    !Array.isArray(v.shots)||v.shots.length>LIMIT||
    !v.shots.every(s=>s&&Number.isFinite(s.aim)&&s.aim>=-1&&s.aim<=1&&Number.isFinite(s.power)&&s.power>=0&&s.power<=1)||
    !Array.isArray(v.results)||v.results.length<v.player||v.results.length>v.player+1||
    !v.results.slice(0,v.player).every(r=>r&&Number.isInteger(r.score)&&r.score>=0&&r.score<=11&&Number.isInteger(r.made)&&r.made>=0&&r.made<=LIMIT&&Number.isInteger(r.swishes)&&r.swishes>=0&&r.swishes<=r.made))return null;
  return v;
 }catch{return null}
}
function persistRound(){
 if(!round)return;
 round.ballMode=physical;
 try{localStorage.setItem(SAVE,JSON.stringify({v:2,players:series.players,player:series.player,
   results:series.results.slice(0,series.player),ballMode:round.ballMode,shots:round.shots.map(s=>({aim:s.aim,power:s.power}))}))}catch{}
}
function loadCheckpoint(){
 if(returnRound)return;
 const v=readCheckpoint();if(!v||(!v.ballMode&&window.BallZDevDemo===false))return;
 series={players:v.players,player:v.player,results:v.results.slice(0,v.player)};
 round={total:LIMIT,ballMode:v.ballMode,shots:v.shots.map((s,i)=>P.shot(s.aim,s.power,COURSE[i].distance,'club',COURSE[i].targetX))};
 returnRound=true;resumeState='checkpoint';committed=false;shot=null;shotAxis=null;flightTime=0;resultTime=0;aim=0;power=0;
}
function clearCheckpoint(){try{localStorage.removeItem(SAVE)}catch{}}
function layoutKey(){
 $('bbConnected').hidden=!ready;$('bbConnect').hidden=ready||!navigator.bluetooth;$('bbPlayBall').hidden=!ready;
 $('bbResume').hidden=!returnRound||(!ready&&window.BallZDevDemo===false);$('bbDemo').hidden=window.BallZDevDemo===false;$('bbParty').hidden=!ready&&window.BallZDevDemo===false;$('bbHelp').hidden=!ready&&window.BallZDevDemo===false;if(returnRound&&window.BallZDevDemo===false)$('bbPlayBall').firstElementChild.textContent='New game';else $('bbPlayBall').firstElementChild.textContent='Play';$('bbDemo').classList.toggle('bb-primary',!ready&&!returnRound);
 text('bbBest',read());
}
function buttons(){
 const here=!overlay.hidden?$('bbOverlayActions'):lobby;
 return [...here.querySelectorAll('[data-bb-choice]')].filter(b=>!b.hidden&&!b.disabled&&!b.closest('[hidden]')&&b.getClientRects().length)
}
function setFocus(i,move=false){
 const list=buttons();focus=clamp(i,0,Math.max(0,list.length-1));
 list.forEach((b,n)=>{b.classList.toggle('bb-focus',n===focus);b.setAttribute('aria-current',n===focus?'true':'false')});
 if(move&&list[focus])list[focus].focus({preventScroll:true});
}
function preferred(){
 const list=buttons(),id=returnRound?'bbResume':ready?'bbPlayBall':'bbDemo';setFocus(Math.max(0,list.findIndex(b=>b.id===id)));
}
function showLobby(){
 stopSpeech();
 physical=false;setState('lobby');layoutKey();controls?.setReady(ready).activate(ready?'menu':'off');preferred();
}
function requestRound(useBall,players=1){
 if(!useBall&&window.BallZDevDemo===false)return;
 if(returnRound&&round){
  confirmBack=showLobby;setState('confirm');controlMenu();panel('Start a new game?','Your unfinished game will be replaced.');
  menuButton('Keep game','',showLobby,true).dataset.kidSaveIcon='↩';
  menuButton('Start new','',()=>newRound(useBall,players)).dataset.kidSaveIcon='↻';setFocus(0);return;
 }
 newRound(useBall,players);
}
function newRound(useBall,players=1){
 if(!ensure())return;
 if(useBall&&!ready){showLobby();return}
 series={players:clamp(players|0,1,5),player:0,results:[]};startPlayer(useBall);
}
function startPlayer(useBall){
 stopSpeech();physical=!!useBall;returnRound=false;round={shots:[],total:LIMIT,ballMode:physical};controls.activate('off');controls.setReady(ready);
 sound('start');beginShot();
}
function party(){
 setState('party');controlMenu();panel('Who’s playing?',ready?'Take turns with one Ball2. Five shots each.':'Take turns with the same controls. Five shots each.');
 for(let n=2;n<=5;n++)menuButton(n+' players','',()=>requestRound(ready,n),n===2);
 menuButton('Back','',showLobby);setFocus(0);
}
function updateScore(){
 const total=P.scoreRound(round?.shots||[]);text('bbScore',total.score);
 const n=Math.min(Math.max(1,(round?.shots.length||0)+(committed?0:1)),LIMIT);
 text('bbAttempt','SHOT '+n+' / '+LIMIT);$('bbPlayer').hidden=series.players===1;text('bbPlayer','PLAYER '+(series.player+1)+' OF '+series.players);
 text('bbValue',currentDistance()>=5.65?'3-point finale':'2-point shot');
 const dots=$('bbShotDots');const signature=(round?.shots||[]).map(v=>v.make?'1':'0').join('')+state;
 if(dots.dataset.key!==signature){
  dots.dataset.key=signature;dots.replaceChildren();for(let i=0;i<LIMIT;i++){const z=document.createElement('span'),s=round?.shots[i];z.className=s?(s.make?'made':'missed'):i===round?.shots.length?'current':'';z.title=s?(s.make?'Made':'Missed'):i===round?.shots.length?'Current shot':'Remaining shot';dots.append(z)}
 }
}
function currentSpot(){const index=round?Math.min(LIMIT-1,round.shots.length-(committed?1:0)):0;return COURSE[Math.max(0,index)]||COURSE[0]}
function currentDistance(){return currentSpot().distance}
function currentTarget(){return currentSpot().targetX}
function aimBand(){return P.aimBand(currentDistance(),currentTarget())}
function setInputCue(){
 const aiming=state==='aim',$grip=$('bbGrip'),$bar=$('bbReadyBar'),$confirm=$('bbConfirm');
 $grip.hidden=!(physical&&aiming&&!inputReady);$bar.hidden=!(physical&&aiming&&!inputReady);
 $confirm.disabled=physical&&!inputReady;
 $('bbAimRange').disabled=physical;
 $('bbReaim').hidden=state!=='power';text('bbReaim',physical?'Tap red · Aim again':'Aim again · Backspace');
 if(aiming){
  text('bbPrompt',physical&&!inputReady?'Hold Ball2 still':'Aim for the hoop');
  text('bbDetail',physical?(!inputReady?'Red left. Blue right. Keep still.':'Lean toward the hoop · tap green to lock.'):'Move the aim marker · Enter to lock.');
  text('bbConfirmTitle','Lock aim');
 }else if(state==='power'){
  text('bbPrompt',physical&&!inputReady?'Hold still to shoot':powerWindow&&!powerWindow.possible?'Try aiming again':'Find the green!');
  text('bbDetail',powerWindow&&!powerWindow.possible?(physical?'Tap red or green to aim again.':'Select Aim again to retry.'):(physical?'Green to shoot · Red to aim again.':'Shoot in the green zone · Backspace to aim again.'));
  text('bbConfirmTitle',powerWindow&&!powerWindow.possible?'Aim again':'Shoot!');
 }
 text('bbConfirmKey',physical?'Tap green':state==='aim'?'Enter to lock':'Enter or Space');
}
function controlStatus(s){
 if(!visible||!physical||s.mode!==state||!['aim','power'].includes(state))return;
 if(s.state==='waiting'){inputReady=false;setInputCue();}
 if(state==='aim'&&!inputReady){
  $('bbReadyBar').firstElementChild.style.width=(s.progress*100)+'%';
 }
}
function beginShot(){
 if(!round)return;
 if(round.shots.length>=LIMIT){finish();return}
 committed=false;shot=null;shotAxis=null;flightTime=0;resultTime=0;aim=0;power=P.idealPower(currentDistance());elapsed=0;inputReady=!physical;
 setState('aim');$('bbShotResult').hidden=true;$('bbShotControl').hidden=false;$('bbAimControl').hidden=false;$('bbPowerControl').hidden=true;powerWindow=null;setInputCue();updateAim();updateScore();setControl('aim');persistRound();if(physical&&!ready){pause('Reconnect Ball2 to continue.','connection');return;}say(currentTarget()>.01?'Tip blue down to aim right.':currentTarget()<-.01?'Tip red down to aim left.':'Aim at the hoop. Tap green to lock.');
}
function updateAim(){
 const x=(aim+1)*50,band=aimBand(),aligned=aim>=band.min&&aim<=band.max;
 $('bbAimCursor').style.left=x+'%';$('bbAimRange').value=String(Math.round(aim*100));
 $('bbAimZone').style.left=(band.min+1)*50+'%';$('bbAimZone').style.width=(band.max-band.min)*50+'%';
 $('bbAimControl').dataset.aligned=String(aligned);
 text('bbAimHint',aligned?'On target!':aim<band.ideal?'Aim right':'Aim left');
 if(state==='aim')$('bbConfirm').disabled=!aligned||physical&&!inputReady;
 if(state==='aim'&&inputReady){
  text('bbPrompt',aligned?'On target!':aim<band.ideal?'Aim a little right':'Aim a little left');
  text('bbDetail',aligned?(physical?'Tap green to lock aim.':'Press Enter to lock aim.'):(physical?(aim<band.ideal?'Tip the blue side down.':'Tip the red side down.'):'Use arrows or move the aim marker.'));
 }
}
function lock(){
 if(state!=='aim'||physical&&(!inputReady||bbRecovering()))return;
 const band=aimBand();if(aim<band.min||aim>band.max){updateAim();return;}
 sound('select');setState('power');elapsed=0;power=P.meter(0);inputReady=!physical;
 $('bbAimControl').hidden=true;$('bbPowerControl').hidden=false;
 $('bbPowerControl').dataset.inZone='false';powerWindow=P.powerBand(currentDistance(),'club',aim,currentTarget());$('bbPowerZone').style.left=powerWindow.min*100+'%';$('bbPowerZone').style.width=(powerWindow.max-powerWindow.min)*100+'%';text('bbPowerHint',powerWindow.possible?'Hit the green zone!':'Aim again for a better shot');
 $('bbPowerCursor').style.left=power*100+'%';setInputCue();setControl('power');say(powerWindow.possible?'Tap green in the green zone.':'Tap red or green to aim again.');
}
function reaim(){if(state==='power'){sound('select');beginShot()}}
function launch(){
 if(state!=='power'||physical&&(!inputReady||bbRecovering()))return;
 if(powerWindow&&!powerWindow.possible){reaim();return}
 sound('shoot');shot=P.shot(aim,power,currentDistance(),'club',currentTarget());shotAxis=window.BallZLivingBall?.liveAxis?.()||null;
 committed=false;flightTime=0;resultTime=0;setState('flight');setControl('flight');
 $('bbShotControl').hidden=true;$('bbGrip').hidden=true;$('bbReadyBar').hidden=true;text('bbPrompt','Up it goes!');text('bbDetail','Watch your shot.');
}
function commit(){
 if(!shot||committed||!round)return;
 committed=true;round.shots.push(shot);persistRound();updateScore();sound(shot.make?'made':'miss');
 $('bbShotResult').dataset.result=shot.make?'make':'miss';$('bbShotResult').hidden=false;
 text('bbShotMark',shot.make?'+'+shot.points:'Next one!');
 text('bbShotMessage',shot.result);text('bbPrompt',shot.make?shot.result:'Keep shooting!');text('bbDetail',shot.make?'Nice release.':shot.result);say(shot.result);
}
function menuButton(title,detail,fn,primary=false){
 const b=document.createElement('button');b.className='bb-play'+(primary?' bb-primary':'');b.type='button';b.dataset.bbChoice='';const count=title.match(/^(\d+) players$/);if(count)b.dataset.kidPlayers=count[1];
 const strong=document.createElement('strong');strong.textContent=title;b.append(strong);
 if(detail){const sm=document.createElement('span');sm.textContent=detail;b.append(sm)}
 b.onclick=()=>{sound('select');fn()};$('bbOverlayActions').append(b);return b;
}
function panel(title,copy){
 overlay.hidden=false;$('bbOverlayContent').replaceChildren();$('bbOverlayActions').replaceChildren();
 const h=document.createElement('h2');h.id='bbOverlayTitle';h.textContent=title;$('bbOverlayContent').append(h);
 if(copy){const p=document.createElement('p');p.textContent=copy;$('bbOverlayContent').append(p)}
}
function pause(reason='',cause='manual'){
 if(!active())return;
 if(physical)bbLog('pause',cause);
 stopSpeech();pausedFrom=state;setState('paused');controlMenu();panel('Game paused',reason);
 drawPause();
}
function drawPause(){
 $('bbOverlayActions').replaceChildren();const allow=canContinue();
 menuButton('Resume',allow?'':'Reconnect Ball2 first',resume,true).disabled=!allow;
 if(!allow&&navigator.bluetooth){const b=menuButton('Reconnect Ball2','Keep your score',()=>document.getElementById('connect')?.click());window.BallZPlatform?.bindRecovery(b);}
 if(!allow&&window.BallZDevDemo!==false)menuButton('Continue demo','Use mouse or keyboard',()=>{physical=false;resume()});
 menuButton('Restart this game','',()=>{const players=series.players,useBall=physical;confirmBack=()=>{setState('paused');panel('Game paused','');drawPause()};setState('confirm');controlMenu();panel('Restart this game?','All shots in this game will be cleared.');menuButton('Keep playing','',confirmBack,true);menuButton('Restart','',()=>newRound(useBall,players)).disabled=useBall&&!ready;setFocus(0)});
 menuButton('Home','',goHome);setFocus(0);
}
function controlMenu(){controls?.setReady(ready).activate(ready?'menu':'off')}
function resume(){
 if(state!=='paused'||!canContinue())return;
 const dest=pausedFrom;setState(dest);
 if(dest==='aim'||dest==='power'){inputReady=!physical;if(dest==='aim'&&physical)aim=0;setInputCue();if(dest==='aim')updateAim()}
 setControl(dest==='result'?'flight':dest);persistRound();
}
function totalsView(total){
 const results=document.createElement('div');results.className='bb-finish-stats';
 for(const [label,value] of [['Points',total.score],['Baskets',total.made+'/'+LIMIT],['Swishes',total.swishes]]){
  const card=document.createElement('div'),b=document.createElement('strong'),sm=document.createElement('small');b.textContent=value;sm.textContent=label;card.append(b,sm);results.append(card);
 }
 $('bbOverlayContent').append(results);
}
function standings(){
 const rows=document.createElement('div');rows.className='bb-standings';
 const rank=series.results.map((r,i)=>({...r,player:i+1})).sort((a,b)=>b.score-a.score);
 const high=rank[0]?.score||0;
 rank.forEach((r,i)=>{
  const row=document.createElement('div'),label=document.createElement('strong'),value=document.createElement('span');
  row.dataset.winner=String(r.score===high);label.textContent='Player '+r.player;value.textContent=r.score+' pts';row.append(label,value);rows.append(row);
 });$('bbOverlayContent').append(rows);
}
function showHandoff(){
 setState('handoff');controlMenu();panel('Pass to Player '+(series.player+2),'Player '+(series.player+1)+' scored '+series.results[series.player].score+' points. Take your time.');
 standings();const allow=canContinue();
 menuButton('Player '+(series.player+2)+' · Ready',allow?'Start five fresh shots':'Reconnect Ball2 first',()=>{series.player++;startPlayer(physical)},true).disabled=!allow;
 if(!allow&&navigator.bluetooth)menuButton('Reconnect Ball2','Keep all scores',()=>document.getElementById('connect')?.click());
 if(!allow&&window.BallZDevDemo!==false)menuButton('Continue with keyboard','Same players and score',()=>{series.player++;startPlayer(false)});
 menuButton('Home','Continue later',goHome);setFocus(0);
}
function finish(){
 if(!round)return;
 const total=P.scoreRound(round.shots),best=read();returnRound=false;store(Math.max(best,total.score));series.results[series.player]=total;
 $('bbShotResult').hidden=true;$('bbShotControl').hidden=true;sound('made');
 if(intermediate()){persistRound();showHandoff();return}
 clearCheckpoint();setState('finish');controlMenu();
 if(series.players>1){
  const high=Math.max(...series.results.map(r=>r.score)),winners=series.results.map((r,i)=>r.score===high?i+1:null).filter(Boolean);
  panel(winners.length>1?'It’s a tie!':'Player '+winners[0]+' wins!',high+' points · Great shooting, everyone.');
  standings();
 }else{
  panel(total.made===LIMIT?'Perfect round!':'Round complete',total.score>best?'New personal best!':'Great shooting.');
  totalsView(total);
  if(total.score>best&&best>0)say('New high score!',true);else if(total.made===LIMIT)say('Well played.',true);
 }
 menuButton('Play again',series.players>1?'Same players':'Beat '+Math.max(total.score,best)+' points',()=>{if(physical&&!ready)showLobby();else newRound(physical,series.players)},true);
 menuButton('Game setup','Choose a new game',showLobby);menuButton('Home','',goHome);setFocus(0);
}
function help(){
 setState('help');controlMenu();panel('How to shoot',ready?'Keep Ball2 safely in both hands.':'');
 const moves=document.createElement('div');moves.className='bb-lesson bz-sport-lesson';
 const steps=ready?[
  ['aim','Aim','Tilt to aim','<b>↶</b><i class="bz-sport-ball tilt"></i><b>↷</b>'],
  ['lock','Lock aim','Tap green','<i class="bz-sport-ball groove"></i><b class="bz-sport-tap">TAP</b>'],
  ['shoot','Shoot!','Tap on green','<i class="bz-sport-meter"></i>']
 ]:[
  ['aim','Aim','Arrow keys or the aim slider.','<b class="bz-sport-keycap">←</b><b class="bz-sport-keycap">→</b>'],
  ['lock','Lock aim','Enter. Backspace to aim again.','<b class="bz-sport-keycap">Enter</b>'],
  ['shoot','Shoot!','Enter or Space in the green zone.','<i class="bz-sport-meter"></i>']
 ];
 for(const [kind,title,detail,art] of steps){
  const row=document.createElement('div'),visual=document.createElement('div'),s=document.createElement('strong'),sm=document.createElement('span');row.dataset.guide=kind;visual.className='bz-sport-visual';visual.setAttribute('aria-hidden','true');visual.innerHTML=art;s.textContent=title;sm.textContent=detail;row.append(visual,s,sm);moves.append(row)
 }
 $('bbOverlayContent').append(moves);menuButton('Got it','',showLobby,true);setFocus(0);
}
function returnToRound(){
 if(!returnRound||!round)return;
 returnRound=false;if(resumeState==='checkpoint'){
  if(round.shots.length>=LIMIT){shot=round.shots.at(-1);committed=true;flightTime=shot?.duration||0;updateScore();finish();return}
  beginShot();if(physical&&!ready)pause('Reconnect Ball2 to continue.');return;
 }
 if(resumeState==='handoff'){showHandoff();return}pausedFrom=resumeState;setState('paused');controlMenu();panel('Continue your round','Your completed shots are safe.');drawPause();
}
function goHome(){
 if(typeof showPage==='function')showPage('home');else location.hash='#home';
}
const directMenu=window.BallZDirectMenu;
directMenu?.register('basketball',()=>{
 if(!visible||!ready||!['paused','confirm','finish','handoff','help'].includes(state))return null;
 const items=directMenu.build(buttons());
 if(state==='handoff'||state==='help')return {key:state,kind:'short',items:items.map(x=>({...x,color:/^(Player |Got it)/.test(x.label)?'green':/^Home$/.test(x.label)?'red':'blue'}))};
 if(state==='confirm'&&!/Restart this game/i.test($('bbOverlayTitle')?.textContent||''))return {key:'replace',kind:'confirm',items:items.map(x=>({...x,color:/Start new/.test(x.label)?'red':'blue'}))};
 return {key:state,kind:state==='finish'?'results':state==='confirm'?'confirm':'pause',items:items.map(x=>({...x,nativeConfirm:x.label==='Restart this game'}))};
});
function action(a,source='ball'){
 if(!visible)return;
 if(menuStates.includes(state)){
  if(a==='menu'&&source==='ball')return;
  if((a==='menu'||a==='back')&&directMenu?.cancel('basketball'))return;
  if(directMenu?.dispatch('basketball',a,source))return;
  if(a==='left'||a==='right'){directMenu?.cancelSelection?.('basketball');window.BallZConsoleTone?.(a);setFocus(focus+(a==='right'?1:-1),true);}
  else if(a==='select'){const b=buttons()[focus];if(b)directMenu?.select?.(b,undefined,'basketball')??b.click();}
  else if(a==='menu'||a==='back'){
   if(state==='help'||state==='party')showLobby();else if(state==='confirm')confirmBack();else if(state==='paused')resume();else goHome();
  }
  return;
 }
 if(a==='menu'||a==='back'){pause(undefined,a==='menu'?'double-blue':'back');return}
 if(state==='aim'){
  if(!physical&&(a==='left'||a==='right')){aim=clamp(aim+(a==='right'?.10:-.10),-1,1);updateAim()}
  if(a==='select')lock();
 }else if(state==='power'){if(a==='select')launch();else if(a==='reaim')reaim();}
}
function drawFrame(time){
 raf=0;if(!visible)return;
 const dt=lastFrame?Math.min(.14,Math.max(0,(time-lastFrame)/1000)):0;lastFrame=time;
 if(document.hidden){if(active())pause('Take your time. Continue when you return.','tab-hidden');raf=requestAnimationFrame(drawFrame);return}
 controls?.tick();
 const recoveredFrame=bbSkipRecoveryFrame;bbSkipRecoveryFrame=false;
 if(state==='power'&&inputReady&&!recoveredFrame&&!bbRecovering()&&powerWindow?.possible){elapsed+=dt;power=P.meter(elapsed);$('bbPowerCursor').style.left=power*100+'%';const good=!!powerWindow?.possible&&power>=powerWindow.min&&power<=powerWindow.max;$('bbPowerControl').dataset.inZone=String(good);}
 if(state==='flight'){
  flightTime+=dt;if(!committed&&flightTime>=shot.rimTime)commit();
  if(flightTime>=shot.duration){setState('result');resultTime=0;}
 }else if(state==='result'){resultTime+=dt;if(resultTime>=1.35)beginShot();}
 if(lobby.hidden&&scene&&round){
  const view=state==='paused'?pausedFrom:['finish','handoff'].includes(state)?'result':state;
  scene.draw({state:view,distance:currentDistance(),targetX:currentTarget(),aim,power,shot,axis:shotAxis,flightTime,kind:'club'});
 }
 raf=requestAnimationFrame(drawFrame);
}
function setReady(v){
 v=!!v;if(v===ready){controls?.setReady(v);return}
 ready=v;controls?.setReady(v);if(!visible)return;stage.dataset.menuInput=ready?'ball':'demo';
 if(!ready&&physical&&active()&&!['flight','result'].includes(state))pause('Reconnect Ball2 to continue.','connection');
 if(state==='lobby'){layoutKey();preferred();controlMenu()}
 else if(state==='paused')drawPause();else if(state==='handoff')showHandoff();
}
function enter(initialReady){
 if(typeof initialReady==='boolean')ready=initialReady;
 if(visible)return;
 visible=true;if(!ensure()){showLobby();return}
 loadCheckpoint();showLobby();lastFrame=0;if(!raf)raf=requestAnimationFrame(drawFrame);
}
function leave(){
 if(!visible)return;
 if(active()||state==='paused'||state==='handoff'){returnRound=!!round;resumeState=state==='paused'?pausedFrom:state;round&&(round.ballMode=physical);persistRound()}
 stopSpeech();visible=false;cancelAnimationFrame(raf);raf=0;lastFrame=0;controls?.activate('off');overlay.hidden=true;
}
function sample(a,g,dt,q){if(visible&&!document.hidden&&ready)controls?.sample(a,g,dt,q)}
function startDemo(){if(window.BallZDevDemo===false)return;if(!visible)enter();if(returnRound){showLobby();return}newRound(false);}
function resumeSaved(){if(!visible)enter();if(returnRound){physical=!!round?.ballMode;returnToRound()}}
$('bbBack').onclick=goHome;$('bbConnect').onclick=()=>document.getElementById('connect')?.click();
$('bbPlayBall').onclick=()=>requestRound(true);$('bbDemo').onclick=()=>requestRound(false);$('bbParty').onclick=party;$('bbHelp').onclick=help;
$('bbMoreGames').onclick=()=>showPage('court-games');
$('bbResume').onclick=()=>{physical=!!round?.ballMode;returnToRound()};
$('bbMenu').onclick=()=>pause();$('bbReaim').onclick=reaim;$('bbConfirm').onclick=()=>{if(state==='aim')lock();else if(state==='power')launch()};
$('bbAimRange').oninput=e=>{if(!physical&&state==='aim'){aim=clamp(Number(e.target.value)/100,-1,1);updateAim()}};
root.addEventListener('click',e=>{const b=e.target.closest('[data-bb-choice]');if(b&&buttons().includes(b))setFocus(buttons().indexOf(b));});
document.addEventListener('keydown',e=>{
 if(!visible||e.defaultPrevented)return;
 if(e.target=== $('bbAimRange')&&['ArrowLeft','ArrowRight'].includes(e.key))return;
 if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter',' ','Escape','Backspace'].includes(e.key))return;
 if(e.key==='Backspace'){if(state==='power'&&!physical){e.preventDefault();reaim()}return}
 if(e.repeat&&!['ArrowLeft','ArrowRight'].includes(e.key))return;
 const nav=menuStates.includes(state);
 if(nav&&e.key==='Enter'&&e.target instanceof HTMLButtonElement&&buttons().includes(e.target))return;
 e.preventDefault();e.stopPropagation();
 if(e.key==='Escape')action('menu','keyboard');else if(e.key==='ArrowLeft'||e.key==='ArrowUp')action('left','keyboard');else if(e.key==='ArrowRight'||e.key==='ArrowDown')action('right','keyboard');else action('select','keyboard');
});
function stopSpeech(){window.BallZVoice?.stop('basketball')}
window.BallZMasterSound?.subscribe?.(m=>{if(m)stopSpeech()});
document.addEventListener('visibilitychange',()=>{if(visible&&document.hidden){stopSpeech();if(active())pause('Take your time. Continue when you return.','tab-hidden')}});

window.BallZBasketball={diagnostics:()=>({events:bbEvents.slice(),controller:controls?.snapshot?.()}),enter,leave,setReady,sample,startDemo,resumeSaved,discardSaved:()=>{returnRound=false;round=null;clearCheckpoint();},get hasSaved(){return returnRound||!!readCheckpoint()},get active(){return visible},get state(){return state},get setup(){return ['lobby','help','party','confirm'].includes(state)}};
})();

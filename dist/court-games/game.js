/* Arcade Basketball and 3v3 Full Court: separate game sessions and input ownership. */
(()=>{
'use strict';
const root=document.getElementById('court-games');if(!root)return;
const M=window.BallZCourtModel,P=window.BallZBasketballPhysics,$=id=>document.getElementById(id);
root.innerHTML=`<div class="cg-shell">
 <header class="cg-top"><button id="cgBack" data-cg-choice>Home</button><strong id="cgBrand">Basketball</strong><button id="cgConnect" data-cg-choice>Connect Ball2</button><section id="fcScore" class="fc-score" hidden aria-label="Full Court score"><div class="fc-team fc-us"><span>YOUR TEAM</span><b id="fcYou">0</b></div><div class="fc-round"><span id="fcRound">Round 1 of 3</span><div id="fcRounds" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div></div><div class="fc-team fc-rival"><b id="fcRival">0</b><span>RIVALS</span></div></section><span id="cgLive" class="cg-status" hidden>● Ball2 ready</span><button id="cgPause" hidden>Ⅱ Pause</button></header>
 <div class="cg-key" id="cgKey" aria-label="Controls"></div>
 <section id="cgLobby" class="cg-main-panel"></section>
 <section id="cgScore" class="cg-score" hidden><span><b id="cgPoints">0</b> points</span><span id="cgRound"></span><span id="cgOther"></span></section>
 <section id="cgPlay" class="cg-play" hidden><canvas id="cgCanvas" aria-label="Basketball court"></canvas><div id="cgCoach" class="cg-coach"><div id="cgPrompt" class="cg-prompt" role="status" aria-live="polite"><h2 id="cgTitle"></h2><p id="cgDetail"></p></div><div id="cgAim" class="cg-aim" hidden aria-label="Aim timing meter"><div class="cg-aim-track"><span id="cgAimZone"></span><i id="cgAimNeedle"></i></div><p id="cgAimStatus"></p></div><canvas id="fcGesture" aria-hidden="true"></canvas><div id="fcDefense" class="fc-defense" hidden><span></span></div><div class="cg-progress" id="cgProgress" aria-label="Progress"><i>1</i><i>2</i><i>3</i></div><div id="cgSpinRead" class="cg-spin-read" hidden></div></div><div id="cgDemo" class="cg-demo"><button id="cgLeft">← Left</button><button class="cg-main" id="cgAct">Spin</button><button id="cgRight">Right →</button><button id="cgPass" hidden>Pass</button></div></section>
 <section id="cgOverlay" class="cg-overlay" hidden role="dialog" aria-modal="true"><canvas id="cgConfetti" class="cg-confetti" aria-hidden="true"></canvas><div><h2 id="cgOverlayTitle"></h2><p id="cgOverlayText"></p><div id="cgOverlayActions" class="cg-options"></div><div class="cg-key" id="cgOverlayKey" style="margin-top:17px"></div></div></section>
 </div>`;
const lobby=$('cgLobby'),play=$('cgPlay'),overlay=$('cgOverlay'),canvas=$('cgCanvas'),ctx=canvas.getContext('2d');
let visible=false,ready=false,state='hub',mode='arcade',physical=false,air=false,focus=0,raf=0,lastFrame=0,lastSample=0,nav=null,wake=null,turns=null,dribble=null,match=null,navMode='',scene=null,score=0,baskets=0,virtualShot=null,flight=0,feedback=0,neutral=null,quiet=0,steer=0,demoTurns=0,pausedState='',lastPhase='',lastWords='',speech=null,ballAxis=[.94,.02,.34],lastProgress=-1,demoKey=0,settleCue=false,drawDribbles=0,dribblePulse=0,fullScene=null,fullGesture="dribble",celebrated=false,lastFullKey="",shotGate=null,liveLift=null,liveOffset=0,arenaAudio=null,arenaGain=null,arenaNoise=null,courtPending=[],sweep=null,raise=null,lateralBase=0,roomSource=null,roomEnabled=true,lastRoomFrame=0,lastRivalBeat=-1,arcade=null,arcadeScene=null,arcadeAim=0,passPush=null,arcadeTick=-1,aimMeter=null,aimTap=null;
const active=()=>state==='play', menu=()=>!active(), live=()=>visible&&ready&&!document.hidden;
const text=(id,t)=>{if($(id).textContent!==String(t))$(id).textContent=t};
const safeStore=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const best=()=>{try{return Number(localStorage.getItem(mode==='arcade'?arcadeRecordKey():'ballz-court-best-'+mode))||0}catch{return 0}};
let coachDribbles=0,arcadeChallenge='classic',arcadeTheme=0,familyFirst=null,familyHandoff=false;
// Point scoring starts fresh records; earlier basket counts stay untouched.
const arcadeRules=()=>arcadeChallenge==='streak'?'':'-points';
const arcadeRecordKey=()=> 'ballz-court-best-arcade'+(arcadeChallenge==='classic'?'':'-'+arcadeChallenge)+arcadeRules();
function readArcade(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
function arcadeRecords(){return readArcade('ballz-arcade-scores-'+arcadeChallenge+arcadeRules(),[])}
function arcadeValue(){return arcadeChallenge==='streak'?arcade.bestStreak:arcade.score}
function arcadeModes(){
 state='setup';mode='arcade';layout();lobby.innerHTML='<h1>Pick a challenge</h1><div class="cg-options" id="cgOptions"></div>';const p=$('cgOptions'),useBall=physical&&ready;
 const choose=(kind)=>{arcadeChallenge=kind;familyFirst=null;start(useBall,false)};
 option('cgClassic','30 seconds','',()=>choose('classic'),true,p);
 option('cgStreak','Streak','',()=>choose('streak'),false,p);
 option('cgMoving','Moving hoop','',()=>choose('moving'),false,p);
 option('cgFamily','Family challenge','2 players',()=>choose('family'),false,p);
 const unlocked=Math.min(2,Math.floor(readArcade('ballz-arcade-lifetime',0)/10));
 if(unlocked)option('cgTheme','Court lights', ['Classic','Neon','Glow'][arcadeTheme],()=>{arcadeTheme=(arcadeTheme+1)%(unlocked+1);safeStore('ballz-arcade-theme',arcadeTheme);arcadeModes()},false,p);
 option('cgRecords','High scores','',()=>{lobby.innerHTML='<h1>High scores</h1><div class="cg-options" id="cgOptions"></div>';const list=$('cgOptions');for(const n of arcadeRecords()){const row=document.createElement('div');row.className='cg-record';row.textContent='🏀 '+n;list.append(row)}option('cgRecordsBack','Back','',arcadeModes,true,list);prefer('cgRecordsBack')},false,p);option('cgModeBack','Back','',hub,false,p);prefer('cgClassic')
}

function liveCourtCoach(gesture,title,success=false){
 const host=$('cgCoach'),coach=window.BallZLiveCoach;root.dataset.fcLearning=String(mode==='full'&&physical&&coachDribbles<3&&match?.phase==='drive');
 if(!physical||!ready||!active()||mode==='arcade'){coach?.hide(host);return}
 const visual={hold:'hold',dribble:dribble?.phase==='down'?'up':'dribble',tap:'tap-blue','pass-red':'tap-red','pass-blue':'tap-side-blue',toss:mode==='full'?'shoot-three':'shoot',raise:'raise',left:'left',right:'right','cross-left':'cross-left','cross-right':'cross-right'}[gesture];
 if(!visual){coach?.hide(host);return}
 const round=mode==='full'?match:arcade;
 let words=({dribble:"Let's play.",tap:'Tap blue.','pass-red':'Tap red.','pass-blue':'Tap blue.',toss:'',left:'Tip red down. Turn left.',right:'Tip blue down. Turn right.'})[gesture];
 const reward=gesture==='dribble'&&coachDribbles===1&&dribblePulse>.42;
 if(reward)words='You did it.';
 coach?.show(host,visual,{session:round,channel:'court-games',words,voiceKey:reward?'first-dribble':gesture,success:reward||success&&gesture==='dribble',valid:()=>visible&&ready&&active()&&physical&&(mode==='full'?match:arcade)===round});
}
function cue(title,detail='',success=false){text('cgTitle',title);text('cgDetail',detail);$('cgPrompt').dataset.success=String(success);if(mode==='arcade')liveCourtCoach(/^(Ready\? Shoot!|Shoot again!|Try again!)$/.test(title)?'toss':'wait',title,success);if(title!==lastWords&&physical&&visible&&!document.hidden){lastWords=title;const round=mode==='full'?match:arcade;if(title!=='Time!')window.BallZVoice?.courtCue?.(mode,title,{round,perfectStreak:(mode==='full'?match?.shotResult:arcade?.last)?.perfectStreak||0,valid:()=>visible&&physical&&active()&&(mode==='full'?match:arcade)===round&&$('cgTitle').textContent===title})}}
function tone(k){window.BallZConsoleTone?.(k)}
// Original, short court sounds: hollow bounce, release swish, net/crowd.
// Small envelopes and a single master gain obey the existing site mute.
// Duck the court gently under the host, not the motion/score logic.
function courtMix(){if(!arenaGain)return;const target=visible&&active()&&!document.hidden&&!window.BallZMasterSound?.muted ? .55*(window.BallZVoice?.speaking ? .78:1):0;const gain=arenaGain.gain,now=arenaAudio.currentTime;gain.cancelScheduledValues?.(now);if(!target){if(gain.setValueAtTime)gain.setValueAtTime(0,now);else gain.value=0;}else if(gain.setTargetAtTime)gain.setTargetAtTime(target,now,.08);else gain.value=target;}
const HoopSounds=window.BallZHoopSounds,nextRim=HoopSounds?.bag(HoopSounds.RIM),nextBoard=HoopSounds?.bag(HoopSounds.BOARD),nextSwish=HoopSounds?.bag(HoopSounds.SWISH),nextWood=HoopSounds?.bag(HoopSounds.WOOD);
function courtSound(kind,streak=1,power=1){
 if(!visible||document.hidden||window.BallZMasterSound?.muted)return;
 try{
  const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
  if(!arenaAudio){arenaAudio=new C();arenaGain=arenaAudio.createGain();arenaGain.gain.value=.55*(window.BallZVoice?.speaking ? .78:1);arenaGain.connect(arenaAudio.destination);arenaNoise=arenaAudio.createBuffer(1,Math.round(arenaAudio.sampleRate*.85),arenaAudio.sampleRate);const b=arenaNoise.getChannelData(0);let x=5;for(let i=0;i<b.length;i++){x=(x*16807)%2147483647;b[i]=x/1073741823.5-1}}
  const a=arenaAudio;courtMix();if(a.state==='suspended')a.resume().catch(()=>{});const t=a.currentTime+.007;const pitch=['bounce','rivalBounce','squeak','rim'].includes(kind)? .96+Math.random()*.08:1;
  function note(f,to,len,volume,delay=0){const o=a.createOscillator(),g=a.createGain(),start=t+delay;o.type='sine';o.frequency.setValueAtTime(f*pitch,start);o.frequency.exponentialRampToValueAtTime(to*pitch,start+len*.82);g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(volume,start+.006);g.gain.exponentialRampToValueAtTime(.0001,start+len);o.connect(g);g.connect(arenaGain);o.start(start);o.stop(start+len+.01);o.onended=()=>{o.disconnect();g.disconnect()}}
  function noise(freq,q,len,volume,delay=0){const n=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain(),start=t+delay;n.buffer=arenaNoise;f.type='bandpass';f.frequency.value=freq*(.96+Math.random()*.08);f.Q.value=q;g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(volume,start+.015);g.gain.exponentialRampToValueAtTime(.0001,start+len);n.connect(f);f.connect(g);g.connect(arenaGain);n.start(start,Math.random()*Math.max(0,.85-len-.02));n.stop(start+len+.01);n.onended=()=>{n.disconnect();f.disconnect();g.disconnect()}}
  // Arcade baskets climb a major scale with the streak.
  const climb=mode==='arcade'?[1,1.125,1.25,1.5,1.667,2,2.25,2.5][M.clamp(streak-1,0,7)]:1;
  if(kind==='ignite'){noise(420,.7,.75,.30);noise(1500,.5,.55,.16,.06);[440,554,659,880].forEach((f,i)=>note(f,f,.26,.07,.05+i*.065))}
  if(kind==='showtime'){note(330,62,.40,.20);noise(260,.6,.4,.16);[523,659,784,1047].forEach((f,i)=>note(f,f,.34,.065,.42+i*.085));noise(2400,.5,.5,.07,.42)}
  if(kind==='record'){[523,659,784,1047,1319].forEach((f,i)=>note(f,f,i===4?.6:.2,.075,i*.10));noise(950,.5,.84,.17,.05);noise(1700,.5,.8,.09,.3)}
  if(kind==='squeak'){noise(2600,4,.11,.12);note(1050,560,.07,.022)}
  const nextHit=HoopSounds&&{rim:nextRim,board:nextBoard,lane:nextWood,bounce:nextWood,rivalBounce:nextWood,rivalSwish:nextSwish,swish:nextSwish,three:nextSwish,perfect:nextSwish}[kind];
  if(nextHit)HoopSounds.play(a,arenaGain,arenaNoise,nextHit(),kind==='rivalBounce'?.5:kind==='rivalSwish'?.8:power,.97+Math.random()*.06,t);
  if(kind==='buzzer'){note(390,290,.24,.11)}
  if(kind==='release')noise(1250,.8,.15,.075);
  if(kind==='swish'||kind==='three'){noise(720,.45,.70,.07,.05);note(587*climb,587*climb,.17,.06,.08);note(880*climb,880*climb,.28,.058,.16);if(mode==='full'){noise(1150,.75,.75,.17,.045);note(1175,1175,.25,.044,.24);if(kind==='three'){note(1397,1397,.27,.055,.31);noise(900,.75,.78,.19,.13)}}}
  if(kind==='perfect'){if(mode==='full')noise(950,.72,.78,.20,.04);noise(910,.5,.34,.05,.025);note(659*climb,659*climb,.12,.06,.03);note(880*climb,880*climb,.16,.058,.10);note(1175*climb,1175*climb,.23,.05,.18);if(streak>=2)note(streak>=3?1760:1397,streak>=3?1760:1397,.23,.04,.25)}
  if(kind==='stop'||kind==='block'||kind==='steal'){note(250,170,.11,.12);note(660,880,.25,.056,.07);noise(730,.70,.45,.075,.06);if(kind==='block')noise(1200,4,.12,.14);if(kind==='steal')note(1175,1175,.20,.047,.20)}
 }catch{}
}
function keyHTML(ball,game=false){if(!game){if(!ball)return '<span>← → / ↑ ↓ Choose</span><span>Enter · Select</span><span>Esc · Back</span>';if(state==='setup')return '<span><i class="cg-green"></i>Tap green · Play</span><span>Toss · Back</span>';return '<span><i class="cg-blue"></i>Tap blue · Left</span><span><i class="cg-red"></i>Tap red · Right</span><span><i class="cg-green"></i>Tap green · Choose</span><span>Toss · Back</span>';}
 if(mode==='arcade')return ball?'<span>Shoot · 1 clean spin</span><span>Tap blue twice · Pause</span>':'Space · Shoot · Esc to pause';
 if(!ball){const p=match?.phase;return (p==='drive'?'<span>Space · Dribble</span><span>Q / E · Pass</span>':p==='shoot'?'<span>Space · Shoot</span>':p==='defend'?'<span>← → Defend</span>':'<span>Watch the play</span>')+'<span>Esc · Pause</span>'}
 const phase=match?.phase;
 if(phase==='drive'&&coachDribbles<3)return '<span>Tap blue twice · Pause</span>';
 const passHint=match?.canPass&&match.passOptions.some(p=>p.available)&&shotGate?.lift===0&&['ready','settle'].includes(shotGate?.phase)?'<span>Tap red / blue · Pass</span>':'';
 const move=match?.guardWindow&&match.inDefenseLane?'<span>Raise Ball2 · Contest</span>':match?.retreating?'<span>Auto transition</span>':match?.hasRoom?'<span>Follow ballhandler</span>':'<span>Tilt toward ballhandler</span>';
 return (phase==='pass'?'<span>Get ready</span>':phase==='drive'?((match?.hasRoom?'<span>Move & dribble</span>':'<span>Sideways · Crossover</span>')+passHint):phase==='shoot'?(match?.aimLock?'<span>Toss · 3 spins</span>':'<span>Then toss · 3 spins</span>'):phase==='defend'?move:['basket','miss'].includes(phase)?'<span>Next: defend</span>':'<span>Next: dribble</span>')+(phase==='shoot'&&!match?.aimLock?'':'<span>Tap blue twice · Pause</span>')}
function syncFullKey(){if(mode!=='full'||!active())return;const k=keyHTML(physical,true);if(k!==lastFullKey){$('cgKey').innerHTML=k;lastFullKey=k}}
function buttons(){return [...(overlay.hidden?root:overlay).querySelectorAll('[data-cg-choice]')].filter(b=>!b.disabled&&!b.hidden&&!b.closest('[hidden]')&&b.getClientRects().length)}
function select(n,scroll=false){const list=buttons();focus=M.clamp(n,0,Math.max(0,list.length-1));list.forEach((b,i)=>{b.classList.toggle('cg-selected',i===focus);b.setAttribute('aria-current',i===focus?'true':'false')});if(scroll&&list[focus])list[focus].focus({preventScroll:true})}
function prefer(id){select(Math.max(0,buttons().findIndex(b=>b.id===id)))}
function setupNav(kind){if(navMode===kind)return;navMode=kind;nav?.stop();wake?.reset();if(kind==='menu'||kind==='shoot')nav?.start()}
function resetMotion(){arcade?.cancelRelease();neutral=null;quiet=0;steer=0;lateralBase=match?.lane||0;sweep?.reset();raise?.reset();passPush?.reset();arcadeAim=0;aimTap?.reset();if(match?.phase==='shoot'&&!match.aimLock)aimMeter?.reset();lastSample=performance.now();settleCue=physical;turns?.reset();dribble?.reset();shotGate?.reset();liveLift?.reset();liveOffset=0;courtPending=[];navMode='';setupNav(menu()?'menu':'motion')}
function layout(){if(!active()){window.BallZLiveCoach?.hide($('cgCoach'));arcadeMoveCard?.hide()}root.dataset.state=state;root.dataset.mode=mode;root.dataset.fcInput=physical?'ball':'demo';const inPlay=active()||state==='pause'||state==='finish';lobby.hidden=inPlay;play.hidden=!inPlay;$('cgScore').hidden=!inPlay||mode==='full';$('fcScore').hidden=!inPlay||mode!=='full';overlay.hidden=state!=='pause'&&state!=='finish';$('cgBack').hidden=inPlay;text('cgBack',state==='hub'?'Home':'Back');$('cgConnect').hidden=ready||inPlay||!navigator.bluetooth||state==='setup'&&window.BallZDevDemo===false;$('cgLive').hidden=!ready||(inPlay&&!(mode==='full'&&physical&&active()));text('cgLive',inPlay?'Ball2 ready':'● Ball2 ready');$('cgPause').hidden=!active();$('cgKey').innerHTML=keyHTML(active()?physical:ready,active());lastFullKey=$('cgKey').innerHTML;$('cgOverlayKey').innerHTML=keyHTML(ready);if(!active()){window.BallZMenuKey?.decorate($('cgKey'));window.BallZMenuKey?.decorate($('cgOverlayKey'));}$('cgDemo').hidden=physical||!active();$('cgBrand').textContent=state==='hub'?'Basketball':mode==='arcade'?'Arcade Basketball':'Full Court';if(menu())setupNav('menu')}
function option(id,title,sub,fn,primary=false,parent=lobby){const b=document.createElement('button');b.id=id;b.dataset.cgChoice='';b.className=primary?'cg-main':'';b.innerHTML='<strong></strong><small></small>';b.firstElementChild.textContent=title;b.lastElementChild.textContent=sub;b.onclick=fn;parent.append(b);return b}
// One static gameplay-inspired image per selection card. Existing renderers,
 // isolated from match state and input, draw at a small fixed resolution.
function courtCardArt(button,renderer){
 try{if(renderer&&renderer===window.BallZArcadeCourt){const photo=document.createElement('img');photo.className='cg-card-art';photo.alt='';photo.src='court-games/shootout-hall.webp';button.prepend(photo);return}if(!renderer?.paintCard)return;const image=document.createElement('canvas');image.width=720;image.height=360;image.className='cg-card-art';image.setAttribute('aria-hidden','true');renderer.paintCard(image);button.prepend(image)}catch{}
}
function hub(){window.BallZVoice?.stop('court-games');state='hub';physical=false;lastWords='';lobby.innerHTML='<div class="cg-cards" id="cgCards" role="group" aria-label="Basketball modes"></div>';const cards=$('cgCards');
 const a=option('cgArcade','Arcade Basketball','30-second shootout',()=>{arcadeChallenge='classic';familyFirst=null;arcadeTheme=Math.min(readArcade('ballz-arcade-theme',0),Math.min(2,Math.floor(readArcade('ballz-arcade-lifetime',0)/10)));if(ready){mode='arcade';start(true,false)}else setup('arcade')},false,cards);a.className='cg-card cg-school';courtCardArt(a,window.BallZArcadeCourt);if(ready)a.dataset.bzConfirm='twice';
 const b=option('cgFull','Full Court','3v3 basketball · (beta)',()=>{if(ready){mode='full';start(true,false)}else setup('full')},false,cards);b.className='cg-card cg-full';courtCardArt(b,window.BallZFullCourtCamera);if(ready)b.dataset.bzConfirm='twice';
 layout();prefer('cgArcade')}
function setup(m){window.BallZVoice?.stop('court-games');mode=m;state='setup';physical=false;air=false;const dev=window.BallZDevDemo!==false;const title=ready?'':dev?'Try a demo':'Ball2 required';lobby.innerHTML=(title?'<h1>'+title+'</h1>':'')+'<p>'+(m==='arcade'?(ready||!dev?'Clear some space. Shoot with one clean spin. Too many, or not a full spin, is a miss.':'Press Space to shoot.')+' 30 seconds from the first shot.':(ready||!dev?'Hold Ball2 in your hands, red on your left and blue on your right. Dribble down and up to move toward the hoop.':'Space to dribble and shoot · Arrow keys to defend'))+'</p><div class="cg-options" id="cgOptions"></div>';const opts=$('cgOptions');
 if(ready)option('cgBall','Play','',()=>start(true,false),true,opts);
 else if(dev)option('cgDemoStart','Play demo','No ball needed',()=>start(false,false),true,opts);
 else if(navigator.bluetooth)option('cgConnectStart','Connect your ball','',()=>$('connect')?.click(),true,opts);
 else {const p=document.createElement('p');p.textContent='Open BallZ in desktop Chrome to connect your ball.';opts.append(p);}
 layout();prefer(ready?'cgBall':dev?'cgDemoStart':'cgConnectStart')}
function start(useBall,useAir){if(useBall&&!ready||!useBall&&window.BallZDevDemo===false){setup(mode);return}window.BallZVoice?.stop('court-games');physical=useBall;air=false;state='play';familyHandoff=false;coachDribbles=0;score=0;baskets=0;virtualShot=null;flight=0;feedback=0;demoTurns=0;match=mode==='full'?new M.Match({junior:true,motionPlay:true,skillShots:useBall,liveCourt:true,teamPlay:true,dynamicTeam:true,timedAim:useBall,dribblesPerDrive:3}):null;arcade=mode==='arcade'?new M.ArcadeRound({challenge:arcadeChallenge,theme:arcadeTheme}):null;arcadeTick=-1;turns=null;dribble=new M.Dribble({rhythm:mode==='full'&&useBall,directional:mode==='full'&&useBall});shotGate=new M.SpinShot(mode==='arcade'?{minTurns:.12}:undefined);liveLift=new M.LiveLift();sweep=new M.SideSweep();raise=new M.GuardRaise();passPush=new M.PassPush();aimMeter=null;aimTap=new M.BlueAimTap(typeof ImpactDetector==='function'?ImpactDetector:null);roomEnabled=true;lastRoomFrame=0;lastRivalBeat=-1;lastPhase='';lastWords='';lastProgress=-1;drawDribbles=0;dribblePulse=0;celebrated=false;lastFullKey='';fullScene?.reset();resetMotion();layout();update();tone('confirm')}
function arcadeShot(){if(!active()||!arcade||(!arcade.accepting&&!arcade.pendingRelease)||physical&&(shotGate.phase!=='released'||!arcade.pendingRelease))return false;const ok=arcade.shoot(physical?shotGate.turns:1,0);if(ok){courtSound('release');shotGate.reset(true);wake?.reset();lastWords=''}return ok}
function progress(n,goal=3,checks=false){const value=Math.round(n*20)/20,key=value+':'+goal+':'+checks;if(key===lastProgress)return;lastProgress=key;[...$('cgProgress').children].forEach((p,i)=>{const done=value>=i+1;p.hidden=i>=goal;p.classList.toggle('on',done);p.classList.toggle('fc-next',checks&&i===Math.floor(value));p.textContent=checks?(done?'✓':'•'):String(i+1);p.style.setProperty('--fill',Math.round(M.clamp(value-i,0,1)*100)+'%')})}
function spinRead(n,goal){text('cgSpinRead',Math.max(0,n).toFixed(2)+' / '+goal+' spin'+(goal===1?'':'s'));$('cgSpinRead').hidden=false}
function showAim(m){
 const aim=$('cgAim'),show=physical&&m.phase==='shoot'&&!m.aimLock;
 aim.hidden=!show;root.dataset.fcAim=String(show);if(!show||!aimMeter)return;
 aim.dataset.ready=String(aimMeter.ready);aim.dataset.position=String(aimMeter.position);aim.style.setProperty('--aim-pos',Math.round(aimMeter.position*10000)/100+'%');aim.style.setProperty('--aim-band',aimMeter.band*200+'%');
 text('cgAimStatus',aimMeter.ready?'':'Hold still to start the meter');
}
// UI uses the same scoring window for both 2PT and 3PT shots.
const fullWindow=M.SPIN_WINDOWS.full;
const resultMoment=window.BallZFullCourtCamera?.resultMoment||((phase,kind)=>phase==='stop'?(kind==='steal'?.62:kind==='block'?.22:.30):.78);
const onCourtResult=m=>feedback>=resultMoment(m.phase,m.result);
const quietCourt=m=>['basket','miss','stop','opponent'].includes(m.phase);
function fullHighlight(m){
 if(!quietCourt(m)||!onCourtResult(m))return 'none';
 if(m.phase==='basket')return m.shotResult?.perfect?'perfect':m.shotResult?.points===3?'three':'make';
 if(m.phase==='stop')return m.result==='steal'?'steal':m.result==='block'?'block':'stop';
 return m.phase==='miss'?'miss':'rival';
}
function fullCue(m){
 if(m.phase==='basket'){
  if(!onCourtResult(m))return ['Shot in the air','Watch the rim.','wait',false];
  const r=m.shotResult,detail='+'+r.points+' points';
  return [r.giveAndGo?'GIVE & GO!':r.assisted?'TEAM BASKET!':r.perfect?'PERFECT!':r.points===3?'THREE-POINTER!':'SWISH!',detail+(r.assisted?' · Assist':'')+(r.perfectStreak>1?' · '+r.perfectStreak+' in a row':''),'success',true]
 }
 if(m.phase==='miss'){
  if(!onCourtResult(m))return ['Watch your shot','','wait',false];
  const result=m.shotResult,detail=result.kind==='short'||result.kind==='long'?(result.kind==='long'?'Spin a little less.':'Spin a little more.')+' Aim for three turns.':(result.aimQuality==='early'?'Tap blue a little later.':result.aimQuality==='late'?'Tap blue a little sooner.':'Tap blue when the needle reaches green');
  return [result.kind==='short'?'Short!':result.kind==='long'?'Long!':result.kind==='wide'?'Airball!':'Off the rim!',detail,'wait',false]
 }
 if(m.phase==='pass')return [m.passFlight?.open?'Great pass!':'Pass!','Ball moving to your teammate.','wait',true];
 if(m.phase==='opponent')return !onCourtResult(m)?['Rivals shoot','Watch the rim.','wait',false]:['Your ball!','Get ready to drive.','wait',false];
 if(m.phase==='stop'){
  if(m.possession===(m.teamPlay?2:0)&&feedback>1.15)return ['Switch sides!','Next round.','wait',false];
  if(!onCourtResult(m))return ['Watch the play',m.result==='steal'?'Intercepting the ball.':m.result==='block'?'Contesting the shot.':'','wait',false];
  return [m.result==='block'?'Blocked!':m.result==='steal'?'Steal!':'Great stop!',m.result==='steal'?'Lane defended · Your possession.':m.result==='block'?'Contest made · Your possession.':'Lane held · Your possession.','success',true];
 }
 if(physical&&settleCue)return ['Hold still',m.phase==='shoot'?'Blue side up. Keep the ball still.':'Both hands on Ball2.','hold',false];
 if(m.phase==='drive'){
  if(m.hasRoom&&m.dribbles>=m.driveGoal)return ['Move to the spot','Stay in your marked area.','wait',false];
  if(physical&&m.crossTime>.14)return ['Ball switched','Down → up to advance.','dribble',true];
  if(physical&&dribble.phase==='down')return ['Bring it up!','Keep Ball2 in your hands.','dribble',false];
  if(dribblePulse>.42)return ['Nice dribble!','Down, then up.','dribble',true];
  if(physical&&coachDribbles>=3&&m.canPass&&m.openReceiver&&(m.crowded||m.passes===0)&&dribble.phase==='ready'){
   const color=m.openReceiver.color;return [color==='red'?'Tap red!':'Tap blue!','Pass to the open teammate.',color==='red'?'pass-red':'pass-blue',false]
  }
  if(physical&&m.crowded)return [m.hand===1?'Cross left!':'Cross right!','Slide Ball2 sideways.',m.hand===1?'cross-left':'cross-right',false];
  return [m.fastBreak&&!m.dribbles?'Fast break!':'Dribble!',physical?'Down, then up — in your hands.':'Each dribble moves you forward.','dribble',false]
 }
 if(m.phase==='shoot'&&physical&&!m.aimLock)return ['Lock aim','Blue side up. Tap blue when the needle reaches green.','tap',false];
 if(m.phase==='shoot'&&physical&&['flight','catch'].includes(shotGate.phase))return ['Shot in the air','Counting your spins · 3 clean spins to score.','toss',false];
 if(m.phase==='shoot'&&physical&&shotGate.phase==='settle')return ['Aim locked!',(m.aimLock?.green?'On target':m.aimLock?.quality==='early'?'Early':'Late')+' · 3 clean spins. Too many or too few is a miss!','toss',!!m.aimLock?.green];
 if(m.phase==='shoot')return [physical?'3 clean spins!':'Shoot!',physical?'Shoot gently. Too many or too few is a miss!':'Space to shoot from this spot.','toss',!physical||m.aimOnTarget];
 if(m.rivalPass)return ['Follow the pass!','Move in front of the receiver.','wait',false];
 if(m.retreating)return ['Switching to defense','Watch the rivals advance.','wait',false];
 if(m.inDefenseLane&&m.guardWindow)return ['Raise to contest','Lift Ball2 in your hands, then stop.','raise',true];
 if(m.possession>0&&m.rivalStage==='drive'&&Math.abs(m.attackLane-m.lane)<=.24){
  const dir=m.attackLane>=m.lane?1:-1;return ['Swipe to steal!','Slide Ball2 toward the ball.',dir===1?'cross-right':'cross-left',true]
 }
 if(m.inDefenseLane)return ['Stay there!','Keep red left, blue right. Hold your position.','hold',true];
 const right=m.target>m.lane;
 return [physical&&!m.hasRoom?(right?'Tip blue down':'Tip red down'):(right?'Move right':'Move left'),'Red left, blue right. Tilt to follow the rival.',right?'right':'left',false];
}
function updateFullScore(m){
 text('fcYou',m.score-(m.phase==='basket'&&!onCourtResult(m)?(m.shotResult?.points||2):0));text('fcRival',m.opponent-(m.phase==='opponent'&&!onCourtResult(m)?2:0));
 text('fcRound','3v3 · Round '+Math.min(m.possession+1,m.totalRounds)+' of '+m.totalRounds+(m.liveCourt&&['drive','shoot','basket','miss'].includes(m.phase)?' · '+(m.shotResult?.points||m.shotPoints)+' PT':''));
 [...$('fcRounds').children].forEach((p,i)=>{p.classList.toggle('done',i<m.possession);p.classList.toggle('now',i===m.possession)});
}
// Arcade move card: big and in colour on a grey court until the first
// basket, then a small chip. It grows back after two misses in a row or a
// few seconds with no shot. A shot either registers or it does not; the card
// only names what happened (too many spins, not enough spin).
let arcadeCardRound=null,arcadeCardShot=0,arcadeLastActivity=0,arcadeSaid=new Set();
function arcadeSay(words,key){
 const round=arcade;if(arcadeSaid.has(key))return;arcadeSaid.add(key);
 window.BallZVoice?.speak?.(words,{channel:'court-games',priority:2,replace:true,volume:.62,maxAge:2500,valid:()=>visible&&physical&&active()&&arcade===round});
}
// Half a spin, one spin, two spins: only the middle one scores.
const spinArt=(turns,ok,label)=>{
 const loop=(r,sweep)=>{const a=-Math.PI/2+sweep*Math.PI*2,x=(24+Math.cos(a)*r).toFixed(1),y=(24+Math.sin(a)*r).toFixed(1);return '<path d="M24 '+(24-r)+'A'+r+' '+r+' 0 '+(sweep>.5?1:0)+' 1 '+x+' '+y+'"/><circle cx="'+x+'" cy="'+y+'" r="3.6"/>'};
 return '<span data-ok="'+ok+'"><svg viewBox="0 0 48 48" aria-hidden="true">'+(turns<1?loop(17,.5):turns===1?loop(17,.93):loop(20,.93)+loop(10,.93))+'</svg><b>'+label+'</b><i>'+(ok?'✓ In':'✕ Miss')+'</i></span>';
};
const ONE_SPIN=spinArt(.5,false,'Half')+spinArt(1,true,'1 spin')+spinArt(2,false,'2 spins');
function arcadeCard(teach){
 const card=moveCard();if(!card)return;
 if(!physical||!arcade||!arcade.accepting||!visible){card.hide();return}
 const now=performance.now(),win=M.SPIN_WINDOWS.arcade;
 if(arcadeCardRound!==arcade){arcadeCardRound=arcade;arcadeCardShot=0;arcadeLastActivity=now;arcadeSaid=new Set()}
 const busy=arcade.shots.length||['flight','catch'].includes(shotGate.phase)||arcade.pendingRelease;
 if(busy)arcadeLastActivity=now;
 const last=arcade.last,fresh=last&&last.id!==arcadeCardShot;
 const tip=last&&!last.make?(last.turns>win.max?'Miss! Too many spins':last.turns<win.min?'Miss! Not a full spin':''):'';
 const learned=arcade.makes>0,stuck=learned&&(arcade.misses>=2||now-arcadeLastActivity>5000),celebrating=arcade.makes===1&&last?.make&&arcade.resultAge<1.1;
 const size=learned&&!stuck&&!celebrating?'chip':'big';
 card.show(size==='chip'?{verb:'Shoot',line:'1 clean spin',gesture:'shoot',size,tone:'shot'}:{verb:'1 clean spin!',line:'Shoot it up. Too many, or not a full spin, is a miss!',gesture:'shoot',size,tone:'shot',rule:ONE_SPIN});
 if(teach)arcadeSay('One clean spin! Too many spins, or not a full spin, is a miss.','teach');
 if(fresh){
  arcadeCardShot=last.id;
  if(last.make){card.hint(arcade.makes===1?'Nice!':'','go');if(arcade.makes===1){card.success();arcadeSay('Nice! Keep shooting.','first')}}
  else{card.hint(tip,'tip');if(tip&&size==='big'){card.bump();arcadeSay(tip+'.','tip-'+last.id)}}
 }else if(last&&arcade.resultAge>1.8&&!stuck)card.hint('');
 if(stuck&&!arcadeSaid.has('stuck-'+arcade.attempts)){card.bump();if(!tip)arcadeSay('One clean spin.','stuck-'+arcade.attempts);else arcadeSaid.add('stuck-'+arcade.attempts)}
}
let arcadeMoveCard=null;
function moveCard(){if(!arcadeMoveCard&&window.BallZMoveCard)arcadeMoveCard=window.BallZMoveCard.create({document,host:$('cgPlay')});return arcadeMoveCard}
function update(){if(!active())return;
 if(mode==='arcade'){
  $('cgAim').hidden=true;$('fcGesture').hidden=true;$('fcDefense').hidden=true;$('cgProgress').hidden=true;$('cgSpinRead').hidden=true;
  $('cgLeft').hidden=true;$('cgRight').hidden=true;$('cgPass').hidden=true;$('cgAct').hidden=false;$('cgAct').disabled=!arcade.accepting;text('cgAct','Shoot');
  text('cgPoints',arcade.score);text('cgRound',Math.ceil(arcade.remaining)+'s');text('cgOther',arcadeChallenge==='family'?'Player '+(familyFirst===null?'1':'2'):arcadeChallenge==='streak'?'Streak '+arcade.streak:'Best '+Math.max(best(),arcade.score));
  root.dataset.arcadeUrgent=String(arcade.started&&arcade.remaining<=5);root.dataset.arcadeRunning=String(arcade.started);root.dataset.arcadeFire=String(arcade.onFire);root.dataset.arcadeShow=String(arcade.started&&arcade.remaining<=arcade.showAt);
  // One silent demonstration before the first shot. After that a toss either
  // registers or it does not: never prompt the player to throw again.
  const teach=physical&&arcade.accepting&&!arcade.started&&!arcade.shots.length&&!['flight','catch'].includes(shotGate.phase);
  root.dataset.arcadeTeach=String(teach);
  window.BallZLiveCoach?.hide($('cgCoach'));text('cgTitle','');text('cgDetail','');
  arcadeCard(teach);
  return
 }
 const m=match;updateFullScore(m);syncFullKey();showAim(m);$('fcGesture').hidden=!physical||['basket','miss','stop','opponent','pass'].includes(m.phase);
 root.dataset.fcDribblePreview=String(physical&&m.phase==='drive'&&dribble.phase==='down');
 $('cgAct').disabled=false;$('cgAct').hidden=!['drive','shoot'].includes(m.phase);const canMove=m.phase==='defend';$('cgPass').hidden=physical||!m.canPass;$('cgLeft').hidden=!canMove;$('cgRight').hidden=!canMove;$('cgDemo').hidden=physical||!['drive','shoot','defend'].includes(m.phase);
 const spinProgress=physical&&m.phase==='shoot'&&!!m.aimLock;$('cgSpinRead').hidden=!spinProgress;if(spinProgress)spinRead(shotGate.lastAttempt?.turns??shotGate.turns,fullWindow.target);$('cgProgress').dataset.kind=spinProgress?'spin':'drive';$('cgProgress').setAttribute('aria-label',spinProgress?'Airborne spins, target three':'Dribble progress');$('cgProgress').hidden=m.phase!=='drive'&&!spinProgress;progress(spinProgress?Math.min(M.SHOT_TURNS,shotGate.lastAttempt?.turns??shotGate.turns):m.dribbles,spinProgress?M.SHOT_TURNS:m.driveGoal,!spinProgress);
 $('fcDefense').hidden=m.phase!=='defend';$('fcDefense').firstElementChild.style.width=(m.defenseProgress*100)+'%';
 text('cgAct',m.phase==='drive'?'Dribble':'Shoot');
 const [title,detail,gesture,success]=fullCue(m);fullGesture=gesture;cue(title,detail,success);liveCourtCoach(gesture,title,success);
 root.dataset.fcPhase=m.phase;root.dataset.fcGesture=gesture;root.dataset.fcQuiet=String(quietCourt(m));root.dataset.fcHighlight=fullHighlight(m);

}
function doPass(color){const to=match?.passOptions.find(p=>p.color===color&&p.available)?.id;if(color&&to===undefined)return false;if(!match?.pass(to))return false;aimMeter=null;aimTap?.reset();dribble.reset();shotGate.reset();sweep.reset();raise.reset();wake?.reset();courtPending.push('release');return true}
function prepareShot(){shotGate.reset();if(physical){match.aimLock=null;aimMeter=new M.AimMeter({band:Math.max(.10,(match.possession===0?.18:.15)-match.shotPressure*.035)});aimTap?.reset();lastWords=''}wake?.reset();sweep?.reset();raise?.reset()}
function doDribble(){if(!match.dribble())return;coachDribbles++;dribblePulse=1;courtPending.push('bounce');lateralBase=M.clamp(match.lane-steer,-1,1);if(match.phase==='shoot')prepareShot()}
function readRoom(t){
 if(!roomSource||!roomEnabled||!physical||!match?.liveCourt||neutral===null||!['drive','defend'].includes(match.phase))return;
 let f;try{f=roomSource({phase:match.phase,round:match.possession+1,attackEnd:match.attackEnd,player:match.activePlayer})}catch{}
 // Only explicitly calibrated, current, phase-specific position frames are
 // consumed; never use a research trace or guess an absolute room position.
 if(f?.calibrated===true&&f.valid===true&&f.phase===match.phase&&f.round===match.possession+1&&Number.isFinite(f.at)&&f.at<=t+20&&t-f.at<=300&&f.at>=lastRoomFrame){
  const old=match.phase;
  if(match.roomPose(f.lane,f.forward)){lastRoomFrame=f.at;if(old==='drive'&&match.phase==='shoot')prepareShot();return}
 }
 if(match.hasRoom&&t-lastRoomFrame>350){match.leaveRoom();roomEnabled=false;lateralBase=match.lane;steer=0;pause('Room tracking paused. Continue with Ball2.')}
}
function setRoomSource(source){if(source!==null&&typeof source!=='function')return false;if(active())return false;roomSource=source;return true}
function doShot(){if(physical&&(shotGate.phase!=='released'||!match.aimLock))return;if(!match.shoot(physical?shotGate.turns:undefined))return;feedback=0;celebrated=false;setupNav('motion');wake?.reset();courtPending.push('release')}
function pause(reason=''){if(!active())return;pausedState=state;state='pause';courtMix();window.BallZVoice?.stop('court-games');drawPause(reason)}
function drawPause(reason=''){layout();text('cgOverlayTitle','Paused');text('cgOverlayText',reason);const p=$('cgOverlayActions');p.innerHTML='';if(!physical||ready)option('cgResume','Resume','',resume,true,p);else {const b=option('cgWait','Reconnect Ball2','Your score is safe',()=>document.getElementById('connect')?.click(),true,p);window.BallZPlatform?.bindRecovery(b);}option('cgQuit','Restart','Start this round over',confirmRestart,false,p);option('cgHome','Home','',()=>showPage('home'),false,p);prefer(physical&&!ready?'cgWait':'cgResume')}
function confirmRestart(){const p=$('cgOverlayActions');p.innerHTML='';text('cgOverlayTitle','Start over?');text('cgOverlayText','Your current score will reset.');option('cgKeep','Keep playing','',()=>drawPause(),true,p);option('cgRestartNow','Restart','',()=>start(physical,air),false,p);prefer('cgKeep');}
function resume(){if(physical&&!ready)return;state=pausedState||'play';if(physical&&mode==='full'&&match?.phase==='shoot'&&!match.aimLock)prepareShot();resetMotion();lastWords='';layout();update()}
// Confetti over the results. Stops by itself, on leaving, or on a new round.
let partyId=0;
function celebrate(){
 const Show=window.BallZArcadeShow,el=$('cgConfetti'),c=el?.getContext?.('2d'),id=++partyId;
 if(!Show||!c||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||document.querySelector('#bzConsole')?.classList.contains('bz-reduce'))return;
 const began=performance.now(),dp=Math.min(2,window.devicePixelRatio||1);
 (function paint(){
  const age=(performance.now()-began)/1000,w=el.clientWidth,h=el.clientHeight;
  if(id!==partyId||!visible||state!=='finish'||age>5.6){el.width=el.width;return}
  if(el.width!==Math.round(w*dp)||el.height!==Math.round(h*dp)){el.width=Math.round(w*dp);el.height=Math.round(h*dp)}
  c.setTransform(dp,0,0,dp,0,0);c.clearRect(0,0,w,h);Show.confetti(c,w,h,age,190,arcade?.score||1);requestAnimationFrame(paint)
 })();
}
function finishArcade(){
 const previousBest=best(),value=arcadeValue(),record=value>previousBest;
 safeStore(arcadeRecordKey(),Math.max(value,previousBest));
 const records=[...arcadeRecords(),value].sort((a,b)=>b-a).slice(0,5);safeStore('ballz-arcade-scores-'+arcadeChallenge+arcadeRules(),JSON.stringify(records));
 safeStore('ballz-arcade-lifetime',readArcade('ballz-arcade-lifetime',0)+arcade.makes);
 score=arcade.score;if(record)courtSound('record');state='finish';layout();if(record||arcade.last?.buzzer)celebrate();
 const isFamily=arcadeChallenge==='family',first=isFamily&&familyFirst===null;familyHandoff=first;
 const title=first?'Pass the ball':isFamily?(familyFirst===score?'Tie game!':'Player '+(familyFirst>score?'1':'2')+' wins!'):record?'New record!':'Time’s up!';
 text('cgOverlayTitle',title);const result=$('cgOverlayText'),big=document.createElement('span'),detail=document.createElement('span');big.className='kid-result-score';big.textContent=isFamily&&!first?familyFirst+' – '+score:arcadeChallenge==='streak'?arcade.bestStreak+' in a row':score+(score===1?' point':' points');detail.className='kid-result-detail';detail.textContent=isFamily?'': arcade.makes+(arcade.makes===1?' basket':' baskets')+'  ·  '+arcade.perfects+' perfect  ·  Streak '+arcade.bestStreak+'  ·  Best '+best();result.replaceChildren(big,detail);
 const p=$('cgOverlayActions');p.innerHTML='';
 if(first){familyFirst=score;option('cgAgain','Player 2','Tap green',()=>start(physical,false),true,p)}
 else{option('cgAgain','Play again','',()=>{familyFirst=null;start(physical,false)},true,p);option('cgChooseAgain','Challenges','',arcadeModes,false,p)}
 option('cgFinishHome','Home','',()=>showPage('home'),false,p);prefer('cgAgain');
}
function finish(){if(mode==='arcade'){finishArcade();return}const previousBest=best();state='finish';if(mode==='full'){updateFullScore(match);score=match.score;safeStore('ballz-court-best-full',Math.max(score,best()))}else{score=arcade.score;safeStore('ballz-court-best-arcade',Math.max(score,best()))}layout();text('cgOverlayTitle',mode==='arcade'?'Time’s up!':match.score===match.opponent?'Tie game!':match.score>match.opponent?'You win!':'Great game!');text('cgOverlayText',mode==='arcade'?score+(score===1?' basket':' baskets')+' · Best '+best():match.score+' – '+match.opponent+' · '+match.passes+' passes · '+match.assists+' assists · '+match.steals+' steals · '+match.blocks+' blocks');{const result=$('cgOverlayText');const resultScore=document.createElement('span');resultScore.className='kid-result-score';resultScore.textContent=mode==='arcade'?score+(score===1?' basket':' baskets'):match.score+' – '+match.opponent;const detail=document.createElement('span');detail.className='kid-result-detail';detail.textContent=mode==='arcade'?'Best '+best():match.passes+' passes · '+match.assists+' assists · '+match.steals+' steals · '+match.blocks+' blocks';result.replaceChildren(resultScore,detail)}if(mode==='full'){const award=document.createElement('div');award.className='fc-awards';award.setAttribute('aria-label','Match completed');award.textContent='★ ★ ★';$('cgOverlayText').append(award)}const p=$('cgOverlayActions');p.innerHTML='';option('cgAgain','Play again','',()=>start(physical,air),true,p);option('cgChooseAgain','Choose another court','',hub,false,p);option('cgFinishHome','Home','',()=>showPage('home'),false,p);prefer('cgAgain');if(physical){const round=mode==='full'?match:arcade,title=mode==='arcade'?(previousBest>0&&score>previousBest?'New high score':''):match.score>match.opponent?'You win!':match.score===match.opponent?'Tie game!':'Great game!';if(title)window.BallZVoice?.courtCue?.(mode,title,{round,valid:()=>visible&&physical&&state==='finish'&&(mode==='full'?match:arcade)===round})}}
const directMenu=window.BallZDirectMenu;
directMenu?.register('court',()=>{
 if(!visible||!ready)return null;
 return ['pause','finish'].includes(state)?{key:state+':'+mode+':'+$('cgOverlayTitle').textContent,kind:state==='finish'?'results':$('cgRestartNow')?.getClientRects().length?'confirm':'pause',items:directMenu.build(buttons()).map(x=>({...x,nativeConfirm:x.id==='cgQuit'}))}:null;
});
function action(a,source='ball'){if(!visible)return;if(menu()){if(a==='menu'&&source==='ball')return;if((a==='menu'||a==='back')&&directMenu?.cancel('court'))return;if(directMenu?.dispatch('court',a,source))return;if(a==='left'||a==='right'){directMenu?.cancelSelection?.('court');tone('move');select(focus+(a==='right'?1:-1),true)}else if(a==='select'){const b=buttons()[focus];if(b)directMenu?.select?.(b,undefined,'court')??b.click()}else if(a==='menu'||a==='back'){if(state==='pause'){if($('cgRestartNow'))drawPause();else resume()}else if(state==='hub')showPage('home');else hub()}return}
 if(a==='menu'){pause();return}
 if(mode==='arcade'){if(!physical&&a==='select')arcadeShot();update();return}
 if(['pass','pass-red','pass-blue'].includes(a)&&!physical){doPass(a==='pass'?undefined:a.slice(5));update();return}
 if(!physical&&(a==='left'||a==='right'))match.steer(match.lane+(a==='right'?.26:-.26));
 if(a==='select'&&!physical){if(match.phase==='drive')doDribble();else if(match.phase==='shoot')doShot()}update()
}
function physicalSample(a,g,dt,q){
 if(!live())return;const s=M.sample(a,g,dt,q);if(!s){if(active()&&physical)pause('Signal interrupted. Hold still and continue.');else{navMode='';setupNav('menu')}return}
 lastSample=performance.now();
 if(menu()){
  if(navMode!=='menu')setupNav('menu');
  nav?.push(a,g,dt,up(q));const e=nav?.frame();
  if(e?.action==='fault'){navMode='';setupNav('menu')}
  else if(e?.action&&e.action!=='back'){action(e.action);return}
  else if(menu()&&e?.action==='back'){action('back');return}
 }
 if(!active()||!physical)return;
 const aiming=mode==='full'&&match?.phase==='shoot'&&!match.aimLock;
 const passReady=mode==='full'&&match?.phase==='drive'&&coachDribbles>=3&&neutral!==null&&match.canPass&&dribble.phase==='ready'&&dribble.drive===0&&shotGate?.lift===0&&['ready','settle'].includes(shotGate?.phase);
 const pauseTap=aiming||['flight','catch'].includes(shotGate?.phase)?null:wake?.push(a,g,dt,up(q),passReady);
 if(pauseTap?.pause){pause();return;}
 if(passReady&&pauseTap?.tap){doPass(pauseTap.tap);return}
 if(mode==='arcade'){
  if(!arcade||(!arcade.accepting&&!arcade.pendingRelease))return;
  const pose=window.BallZLivingBall?.axis?.(q.map(v=>v/Math.hypot(...q)));if(pose)ballAxis=pose;liveOffset=liveLift.push(s);
  if(neutral===null){quiet=s.mag>.84&&s.mag<1.16&&s.spd<.8?quiet+dt:0;if(quiet>=.14)neutral=s.tilt}
  const before=shotGate.phase,event=shotGate.push(s);
  if(before!=='flight'&&shotGate.phase==='flight'&&(!arcade.started||!lastFrame||performance.now()-lastFrame<arcade.remaining*1000))arcade.beginRelease();
  if(shotGate.phase==='flight'||shotGate.phase==='catch')wake?.reset();
  if(event==='shot')arcadeShot();else if(event==='retry'){arcade.cancelRelease();wake?.reset()}return
 }
 // Use the same calibrated quaternion-axis conversion as the home ball.
 const pose=window.BallZLivingBall?.axis?.(q.map(v=>v/Math.hypot(...q)));if(pose)ballAxis=pose;
 liveOffset=liveLift.push(s);
 if(neutral===null){const still=s.mag>.84&&s.mag<1.16&&s.spd<.8;quiet=still?quiet+dt:0;if(quiet>=.22){neutral=s.tilt;settleCue=false}return}
 if(match.phase==='pass')return;
 if(match.canPass&&['ready','settle'].includes(shotGate.phase)&&shotGate.lift===0&&passPush.push(s)){if(doPass())return}
 if(['drive','defend'].includes(match.phase)&&Math.abs(neutral)<1.1&&s.mag>.65&&s.mag<1.4&&s.spd<8){const v=s.tilt-neutral,target=Math.sign(v)*M.clamp((Math.abs(v)-.06)/.47,0,1);steer+=(target-steer)*(1-Math.exp(-dt/.09));if(!match.hasRoom)match.steer(lateralBase+steer)}
 if(match.liveCourt&&['drive','defend'].includes(match.phase)){
  const direction=sweep.push(s);
  if(direction&&(match.phase==='drive'?match.crossover(direction):match.trySteal(direction)||match.shift(direction))){
   lateralBase=M.clamp(match.lane-steer,-1,1);courtPending.push('squeak');
   // One physical gesture, one action. The crossover can move sideways
   // but may not complete a pending down/up dribble on this same sample.
   if(match.phase==='drive'){dribble.reset();wake?.reset();return}
  }
  if(match.phase==='defend'&&raise.push(s)&&match.contest())courtPending.push('squeak');
 }
 if(match.phase==='drive'){
  const counted=dribble.push(s);
  // The ball bounces live; court position advances only on a committed dribble.
  if(counted){wake?.reset();doDribble()}
 }else if(match.phase==='shoot'){
  if(dribble.phase==='return')dribble.age+=dt;
  if(!match.aimLock){
   if(!aimMeter)prepareShot();
   const still=s.mag>.84&&s.mag<1.16&&s.spd<1.25;
   aimMeter.tick(dt,still);
   const at=aimTap?.push(a,g,dt,aimMeter.position,aimMeter.ready);
   if(at!==null&&at!==undefined&&aimMeter.lock(at)&&match.lockTiming(aimMeter)){
    shotGate.reset();wake?.reset();aimTap.reset();tone('confirm');lastWords='';
   }
   // The aiming tap, or any toss before the aim is locked, cannot shoot.
   return
  }
  const event=shotGate.push(s);if(shotGate.phase==='flight'||shotGate.phase==='catch')wake?.reset();
  if(event==='shot')doShot();else if(event==='retry'){wake?.reset()}
 }

}
function up(q){const n=Math.hypot(...q),[w,x,y,z]=q.map(v=>v/n);return [2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x)]}
function drawCourt(t,dt){
 const spin=['basket','miss'].includes(match.phase)?feedback*23:match.phase==='shoot'?t*.005:0;const axis=physical?ballAxis:[Math.cos(spin),Math.sin(spin),0];
 fullScene?.draw(match,{t,dt,feedback,dribbles:drawDribbles,pulse:dribblePulse,axis,physical,settling:physical&&settleCue,gesture:fullGesture,dribbleStage:dribble?.phase,liveOffset:physical?liveOffset:0,shotStage:shotGate?.phase,dribbleBounce:physical?dribble?.bounce:undefined,shotLift:physical?shotGate?.lift:0,showPassHint:!physical||coachDribbles>=3&&!settleCue&&match.phase==='drive'&&dribble.phase==='ready'&&dribble.drive===0});
}
function frame(t){raf=0;if(!visible)return;const realDt=lastFrame?Math.max(0,(t-lastFrame)/1000):0,dt=Math.min(.08,realDt);lastFrame=t;
 if(active()&&document.hidden){pause('Continue when you return.')}
 if(active()&&physical&&t-lastSample>760){pause('Ball2 signal paused. Reconnect and continue.')}
 if(active()){
  if(mode==='full')readRoom(t);
  if(!active()){raf=requestAnimationFrame(frame);return}
  if(mode==='full'&&courtPending.length){for(const kind of courtPending.splice(0))courtSound(kind)}
  if(mode==='arcade'){
   const wasAccepting=arcade.accepting,moment=arcade.moment;
   // The clock is over and the last ball is in the air: hold the breath.
   const last=!arcade.accepting&&!arcade.pendingRelease&&arcade.shots.some(x=>!x.resolved),events=arcade.tick(realDt*(last?.45:1));
   if(arcade.moment!==moment)courtSound(arcade.moment.kind==='show'?'showtime':arcade.moment.kind==='buzzer'?'record':'ignite');
   for(const result of events){if(result.make){if(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)$('cgPoints').animate?.([{transform:'scale('+(result.points>1?1.7:1.35)+')'},{transform:'scale(1)'}],{duration:280,easing:'ease-out'});courtSound(result.streak>=5||result.perfect?'perfect':'swish',result.streak)}}
   // Every sound comes from an actual contact, as loud as the hit.
   for(const hit of arcade.contacts)if(hit.power>.13)courtSound(hit.kind==='floor'?'lane':hit.kind==='wall'?'board':hit.kind,1,Math.min(1,.25+hit.power));
   if(wasAccepting&&!arcade.accepting){courtSound('buzzer');const round=arcade;if(physical)window.BallZVoice?.courtCue?.(mode,'Time!',{round,valid:()=>visible&&physical&&active()&&arcade===round&&!round.accepting});}
   const clock=Math.ceil(arcade.remaining);if(arcade.started&&clock!==arcadeTick&&clock>0&&clock<=5)tone('move');arcadeTick=clock;
   arcadeScene?.draw({round:arcade,gate:shotGate,liveOffset,axis:ballAxis});
   if(arcade.done&&!(arcade.last?.buzzer&&arcade.resultAge<1.7)){update();finish()}
  }else{
   if(match.phase!==lastPhase){lastPhase=match.phase;feedback=0;celebrated=false}drawDribbles+=(match.dribbles-drawDribbles)*(1-Math.exp(-dt/.23));dribblePulse=Math.max(0,dribblePulse-dt*2.45);
   if(['basket','miss','stop','opponent'].includes(match.phase)){feedback+=dt;const mark=resultMoment(match.phase,match.result);if(feedback>=mark&&!celebrated){celebrated=true;if(match.phase==='basket'){courtSound(match.shotResult?.perfect?'perfect':match.shotResult?.points===3?'three':'swish',match.shotResult?.perfectStreak)}else if(match.phase==='miss'){if(match.shotResult?.contact||match.shotResult?.kind==='long')courtSound('rim')}else if(match.phase==='stop')courtSound(match.result==='block'?'block':match.result==='steal'?'steal':'stop');else courtSound('rivalSwish')}if(feedback>=(match.phase==='stop'?(match.possession===0?1.65:1.20):1.65)){match.next();if(match.phase==='drive')drawDribbles=0;lastPhase='';if(match.phase==='finish')finish();else{dribble.reset();shotGate.reset();if(physical){navMode='';setupNav('motion');wake?.reset();sweep?.reset();raise?.reset();passPush?.reset();lastRivalBeat=-1;lateralBase=M.clamp(match.lane-steer,-1,1);if(match.phase==='defend'){neutral=null;quiet=0;steer=0;lateralBase=match.lane;settleCue=true}}}}}
   else if(!physical||neutral!==null){
    const wasPass=match.phase==='pass';match.tick(dt);if(wasPass&&match.phase!=='pass'){steer=0;lateralBase=match.lane;passPush.reset();passPush.cool=.8;dribble.reset();if(match.phase==='shoot')prepareShot();courtPending.push('bounce')}
    if(match.liveCourt&&match.phase==='defend'&&!match.retreating&&match.rivalStage==='drive'&&!match.rivalPass){
     const beat=Math.floor(match.attackClock*2.3+.5);
     if(lastRivalBeat!==beat){if(lastRivalBeat>=0)courtSound('rivalBounce');lastRivalBeat=beat}
    }
   }
   if(active()){update();drawCourt(t,dt)}
  }
  if(active()&&mode==='arcade')update()
 }
 raf=requestAnimationFrame(frame)
}
function setReady(v){const prev=ready;ready=!!v;if(!visible||prev===ready)return;if(!ready&&active()&&physical)pause('Reconnect Ball2 to continue.');else if(state==='setup')setup(mode);else if(state==='pause'){drawPause(ready?'Ball2 is ready.':'Reconnect Ball2 to continue.')}else if(menu()){if(state==='hub')for(const id of ['cgFull','cgArcade']){const b=$(id);if(b){if(ready)b.dataset.bzConfirm='twice';else delete b.dataset.bzConfirm}}layout();prefer(state==='hub'?'cgArcade':'cgAgain')}if(ready){navMode='';setupNav(menu()?'menu':'motion');lastSample=performance.now()}else nav?.stop()}
function enter(){if(visible)return;visible=true;arcadeScene ||=window.BallZArcadeCourt?new window.BallZArcadeCourt.Scene(canvas):null;fullScene ||=new window.BallZFullCourtScene.Scene(canvas,$('fcGesture'));try{nav ||=new window.BallZMenuMotion.ButtonNavigation(new window.BallZInternet.MotionInput({Impact:ImpactDetector,Shake:ShakeDetector}),ShakeDetector);wake ||=new window.BallZMenuMotion.BluePauseGesture(ImpactDetector)}catch(e){console.error('Court input unavailable',e)}navMode='';if(state==='pause')drawPause(physical&&!ready?'Reconnect Ball2 to continue.':'Your game is waiting.');else if(familyHandoff){layout();prefer('cgAgain');}else hub();lastFrame=0;lastSample=performance.now();raf=requestAnimationFrame(frame)}
function leave(){if(active())pause('Your game is waiting.');visible=false;courtMix();cancelAnimationFrame(raf);raf=0;nav?.stop();wake?.reset();navMode='';window.BallZVoice?.stop('court-games')}
$('cgBack').onclick=()=>action('back');$('cgConnect').onclick=()=>document.getElementById('connect')?.click();$('cgPause').onclick=()=>pause();$('cgLeft').onclick=()=>action('left');$('cgRight').onclick=()=>action('right');$('cgAct').onclick=()=>action('select');$('cgPass').onclick=()=>action('pass');root.addEventListener('click',e=>{const b=e.target.closest('[data-cg-choice]');if(b&&buttons().includes(b))select(buttons().indexOf(b))});
document.addEventListener('keydown',e=>{if(!visible||e.defaultPrevented||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter',' ','Escape','q','Q','e','E'].includes(e.key))return;if(e.repeat&&!['ArrowLeft','ArrowRight'].includes(e.key))return;const selected=buttons()[focus];if(menu()&&e.key==='Enter'&&selected===e.target)return;if(['q','Q','e','E'].includes(e.key)){if(!menu()&&!physical&&mode==='full'){e.preventDefault();e.stopPropagation();action(e.key.toLowerCase()==='q'?'pass-red':'pass-blue')}return}e.preventDefault();e.stopPropagation();action(e.key==='Escape'?'menu':e.key==='ArrowLeft'||e.key==='ArrowUp'?'left':e.key==='ArrowRight'||e.key==='ArrowDown'?'right':'select','keyboard')});
window.BallZVoice?.subscribe?.(()=>courtMix());
window.BallZMasterSound?.subscribe?.(muted=>{courtMix();if(muted)window.BallZVoice?.stop('court-games')});
document.addEventListener('visibilitychange',()=>{if(visible&&document.hidden){if(active())pause();nav?.stop();navMode=''}else if(visible){navMode='';setupNav(menu()?'menu':'motion')}});
window.BallZPlatform?.register('court-games',{resumeLabel:()=>state==='pause'||familyHandoff?'Continue game':null,continueGame:resume,newGame:()=>{state='hub';pausedState=null;match=null;arcade=null;familyFirst=null;familyHandoff=false;}});
window.BallZCourtGames={enter,leave,setReady,setRoomSource,sample:physicalSample,get state(){return state},get active(){return visible}};
})();



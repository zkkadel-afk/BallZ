/* Candy Cane Olympics: turns, screens and ball input for the 3D snow park.
   Rules live in model.js and pictures in scene.js; this file joins them. */
(()=>{
'use strict';
const root=document.getElementById('candy-olympics');if(!root)return;
const M=window.BallZCandyModel,SceneLib=window.BallZCandyScene,$=id=>document.getElementById(id);
const Impact=typeof ImpactDetector==='function'?ImpactDetector:window.ImpactDetector,Shake=typeof ShakeDetector==='function'?ShakeDetector:window.ShakeDetector;
const EV=Object.fromEntries(M.EVENTS.map(e=>[e.id,e]));
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

root.innerHTML=`<div class="cco-shell">
 <canvas class="cco-stage" id="ccoStage" aria-label="Candy Cane Olympics snow park"></canvas>
 <div class="cco-vignette" aria-hidden="true"></div>
 <header class="cco-top">
  <div class="cco-left"><button class="cco-btn" id="ccoHome" type="button">Home<small class="cco-home-hint" id="ccoHomeHint" hidden aria-hidden="true">Shake</small></button>
   <div class="cco-tag cco-panel" id="ccoTag"><div class="cco-cane" aria-hidden="true"></div><div><small class="cco-kicker" id="ccoKicker">BallZ presents</small><b class="cco-title cco-disp" id="ccoTitle">Candy Cane Olympics</b></div></div></div>
  <div class="cco-right" id="ccoRight"></div>
 </header>
 <section class="cco-hub" id="ccoHub" hidden>
  <div class="cco-hub-left">
   <div><h1 class="cco-logo cco-disp">Candy Cane<br>Olympics</h1><div class="cco-logo-bar cco-cane" aria-hidden="true"></div>
    <p class="cco-sub" id="ccoSub"></p></div>
   <div class="cco-teams" id="ccoTeams"></div>
  </div>
  <div class="cco-table" id="ccoTable"></div>
 </section>
 <section class="cco-hud cco-counter" id="ccoCounter" hidden><small id="ccoCounterLabel"></small><b class="cco-disp" id="ccoCounterValue">0</b></section>
 <section class="cco-hud cco-tosses" id="ccoTosses" hidden></section>
 <section class="cco-hud cco-pattern" id="ccoPattern" hidden aria-label="Ornament pattern"></section>
 <section class="cco-hud cco-ring" id="ccoRing" hidden><div><small>SPINS</small><b class="cco-disp" id="ccoSpins">0.0</b><span>of 8 to open it</span></div></section>
 <div class="cco-count" id="ccoCount" hidden><b class="cco-disp" id="ccoCountText">3</b></div>
 <section class="cco-card" id="ccoCard" hidden role="dialog" aria-modal="false" aria-live="polite"></section>
 <div class="cco-cue" id="ccoCue" hidden><div class="cco-ball" aria-hidden="true"></div><b class="cco-disp" id="ccoCueText"></b><span id="ccoCueSub"></span></div>
 <div class="cco-toast cco-disp" id="ccoToast" hidden></div>
 <div class="cco-offline" id="ccoOffline" hidden><span id="ccoOfflineText">Connect your ball to play.</span><button type="button" id="ccoConnect"><strong>Connect ball</strong></button></div>
 <div class="cco-keys" id="ccoKeys">No ball? Keys: B blue · R red · Space shake, toss or twist · ← → steer</div>
</div>`;

/* Sound: short synthesized cues, silent whenever BallZ is muted. */
const Sound=(()=>{
 let ctx=null,out=null;
 function ensure(){
  if(window.BallZMasterSound?.muted||document.hidden)return null;
  try{if(!ctx){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;ctx=new AC();out=ctx.createGain();out.gain.value=.45;out.connect(ctx.destination);}
   if(ctx.state==='suspended')ctx.resume().catch(()=>{});}catch{return null}
  return ctx;
 }
 function tone(f,dur,{type='sine',gain=.25,delay=0,slide=0}={}){
  const c=ensure();if(!c)return;const t=c.currentTime+delay,o=c.createOscillator(),g=c.createGain();
  o.type=type;o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(20,f*slide),t+dur);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);g.connect(out);o.start(t);o.stop(t+dur+.05);
 }
 return {
  bell(){const f=1250+Math.random()*450;tone(f,.4,{gain:.15});tone(f*2.76,.22,{gain:.06});tone(f*5.4,.1,{gain:.035})},
  pop(){tone(520,.14,{type:'triangle',gain:.22,slide:2.4});tone(1560,.2,{gain:.08,delay:.06})},
  tick(){tone(880,.08,{type:'square',gain:.05})},
  go(){tone(1046,.12,{type:'triangle',gain:.2});tone(1568,.35,{type:'triangle',gain:.18,delay:.1})},
  red(){tone(392,.28,{type:'triangle',gain:.22});tone(784,.2,{gain:.06})},
  blue(){tone(587,.28,{type:'triangle',gain:.22});tone(1174,.2,{gain:.06})},
  wrong(){tone(233,.45,{type:'sawtooth',gain:.09,slide:.55})},
  whoosh(){tone(260,.5,{type:'triangle',gain:.12,slide:3.2})},
  thud(){tone(140,.2,{type:'sine',gain:.25,slide:.5})},
  fanfare(){[523,659,784,1047,1319].forEach((f,i)=>tone(f,.45,{type:'triangle',gain:.17,delay:i*.11}))},
  ui(){tone(740,.07,{type:'triangle',gain:.1})},
  suspend(){try{ctx?.suspend()}catch{}}
 };
})();

/* State */
const store=window.BallZPlatform?.createStore?.('candy-olympics',{validate:v=>!!M.Olympics.fromJSON(v)})||null;
let visible=false,ready=false,state='setup',game=null,scene=null,sceneFailed=false,turn=null,pendingPlayers=10,menuConfirm=0,raf=0,lastNow=0,stateAt=0,timers=[];
let pauseMenu=null,menuInput=null,pauseGesture=null,pausedFrom=null,keySteer=0,cardActions={};
const later=(fn,ms)=>{const id=setTimeout(()=>{timers=timers.filter(x=>x!==id);fn()},ms);timers.push(id);return id};
const clearLater=()=>{for(const id of timers)clearTimeout(id);timers=[]};
function save(){if(game)store?.write(game.toJSON())}
function teamClass(id){return id==='gingerbread'?'gin':'pep'}

function ensureScene(){
 if(scene||sceneFailed)return scene;
 try{
  if(!SceneLib?.supported||/[?&]cco2d=1/.test(location.search))throw new Error('3D unavailable');
  scene=SceneLib.create($('ccoStage'),{onCatch:()=>turnEvent('catch'),onMiss:()=>turnEvent('miss')});
 }catch(e){sceneFailed=true;console.warn('Candy Cane Olympics 3D unavailable',e);const f=document.createElement('div');f.className='cco-fallback';root.querySelector('.cco-shell').prepend(f);}
 return scene;
}
const sc=(fn,...args)=>{try{scene?.[fn]?.(...args)}catch(e){console.warn('Candy Cane Olympics scene',fn,e)}};

function startMenuInput(){
 if(!window.BallZInternet?.MotionInput||!Impact)return;
 menuInput=new window.BallZInternet.MotionInput({Impact,Shake});menuInput.start();
}
function startPause(){pauseGesture=window.BallZMenuMotion?.BluePauseGesture&&Impact?new window.BallZMenuMotion.BluePauseGesture(Impact):null}

/* Screens ---------------------------------------------------------------- */
function hideAll(){
 for(const id of ['ccoHub','ccoCounter','ccoTosses','ccoPattern','ccoRing','ccoCount','ccoCard','ccoCue'])$(id).hidden=true;
 $('ccoRight').innerHTML='';cardActions={};pauseMenu?.hide();
}
function setState(s){state=s;stateAt=performance.now();menuConfirm=0;startMenuInput()}
function tag(kicker,title){$('ccoKicker').textContent=kicker;$('ccoTitle').textContent=title}
function cue(text,sub=''){$('ccoCue').hidden=false;$('ccoCueText').innerHTML=text;$('ccoCueSub').innerHTML=sub}
function card(html,actions={}){
 const c=$('ccoCard');c.hidden=false;
 const buttons=[];
 if(actions.blue)buttons.push(`<button type="button" class="cco-action blue" data-act="blue"><i aria-hidden="true"></i>${esc(actions.blue[0])}</button>`);
 if(actions.red)buttons.push(`<button type="button" class="cco-action red" data-act="red"><i aria-hidden="true"></i>${esc(actions.red[0])}</button>`);
 c.innerHTML=html+(buttons.length?`<div class="cco-actions">${buttons.join('')}</div>`:'');
 cardActions={blue:actions.blue?.[1],red:actions.red?.[1]};
 c.style.animation='none';void c.offsetWidth;c.style.animation='';
 for(const b of c.querySelectorAll('[data-act]'))b.onclick=()=>act(b.dataset.act,true);
}
function totalsChip(eventId){
 const e=EV[eventId];if(!e||!game)return '';
 const f=v=>M.formatScore(e,v);
 return `<div class="cco-totals cco-panel"><span><i class="cco-dot pep"></i>Peppermint</span><b>${f(game.teamTotal(e.id,'peppermint'))}</b><span><i class="cco-dot gin"></i>Gingerbread</span><b>${f(game.teamTotal(e.id,'gingerbread'))}</b></div>`;
}
function topRight(extra=''){if(!game||!game.event){$('ccoRight').innerHTML=extra;return}$('ccoRight').innerHTML=totalsChip(game.event.id)+extra}
function timeChip(seconds){return `<div class="cco-chip cco-time"><small>Time</small><b class="cco-disp" id="ccoTime">${seconds}</b></div>`}

function showSetup(){
 setState('setup');hideAll();sc('setStage','hub');tag('BallZ presents','Candy Cane Olympics');
 const counts=M.PLAYER_COUNTS.map(n=>`<span class="cco-disp${n===pendingPlayers?' on':''}">${n}</span>`).join('');
 card(`<small class="cco-kicker">Two teams · five events · one ball</small><h2 class="cco-disp">How many players?</h2>
  <p>Players split into Team Peppermint and Team Gingerbread. Everyone takes a turn in every event, and the ball passes between the teams.</p>
  <div class="cco-counts">${counts}</div>`,{blue:['Start the games',startGames],red:['Change players',()=>{const i=M.PLAYER_COUNTS.indexOf(pendingPlayers);pendingPlayers=M.PLAYER_COUNTS[(i+1)%M.PLAYER_COUNTS.length];Sound.ui();showSetup()}]});
 cue('Tap <span class="bl">blue</span> to start','Tap red to change the number of players');
}
function startGames(){game=new M.Olympics({players:pendingPlayers});save();Sound.fanfare();showHub()}

function showHub(){
 if(!game){showSetup();return}
 if(game.finished){showCeremony();return}
 setState('hub');hideAll();sc('setStage','hub');tag('Medal table','Candy Cane Olympics');
 $('ccoHub').hidden=false;
 const half=game.players.length/2;
 $('ccoSub').textContent=`${game.players.length} players, 2 teams, 5 events, 1 ball. Pass it down the line!`;
 $('ccoTeams').innerHTML=M.TEAMS.map(t=>{const c=teamClass(t.id),g=game.golds(t.id);
  return `<div class="cco-team cco-panel ${c}"><h3 class="cco-disp"><i class="cco-dot ${c}"></i>${t.name}</h3><div class="cco-players">${game.players.filter(p=>p.team===t.id).map(p=>`<span>${esc(p.name)}</span>`).join('')}</div>
   <div class="cco-golds"><span class="cco-medal" aria-hidden="true"></span><b>${g}</b>${g===1?'gold medal':'gold medals'}</div></div>`}).join('');
 const done=M.EVENTS.filter(e=>game.complete(e.id)).length;
 $('ccoTable').innerHTML=`<header><h2 class="cco-disp">Medal table</h2><span>${done} of 5 done</span></header>`+M.EVENTS.map((e,i)=>{
  const w=game.winner(e.id);let right='',cls='';
  if(w)right=w==='tie'?'<span class="win tie">Tie: both gold</span>':`<span class="win ${teamClass(w)}">${game.team(w).short}</span>`;
  else if(i===game.eventIndex){cls=' next';right=game.turnIndex>0?'<span class="tag">In progress</span>':'<span class="tag">Up next</span>';}
  else{cls=' later';right=i===4?'<span class="tag" style="color:#5f7a70">Finale</span>':'';}
  return `<div class="cco-row${cls}"><span class="n cco-disp">${e.number}</span><span class="name">${e.name}</span>${right}</div>`}).join('');
 void half;
 cue(`Tap <span class="bl">blue</span> to ${game.turnIndex>0?'keep playing':'start'} ${esc(game.event.name)}`,'Tap red for the game menu');
}
function showMenu(){
 setState('menu');hideAll();tag('Game menu','Candy Cane Olympics');
 card(`<small class="cco-kicker">Game menu</small><h2 class="cco-disp">Take a break?</h2><p>Your medals are saved. Start over to change the number of players.</p>`,
  {blue:['Back to the medal table',showHub],red:['Start over',confirmRestart]});
 cue('Tap <span class="bl">blue</span> to go back','Tap red to start over · Shake for Home');
}
function confirmRestart(){
 setState('confirm');hideAll();
 card(`<small class="cco-kicker">Start over</small><h2 class="cco-disp">Clear all the medals?</h2><p>This starts a brand new Candy Cane Olympics.</p>`,
  {blue:['Keep my medals',showHub],red:['Yes, start over',()=>{store?.clear();game=null;showSetup()}]});
 cue('Tap <span class="bl">blue</span> to keep playing','Tap red again to clear the medals');
}
function showIntro(){
 const e=game.event;setState('intro');hideAll();sc('setStage',e.id);tag(`Event ${e.number} of 5`,e.name);topRight();
 const notes={snowball:'Feet means how high the ball went, worked out from how long it stayed in the air.',sleigh:'Hold the ball still for a moment first, so it knows which way is level.',elf:'Taps take a moment to count, so tap one color at a time.',unwrap:'Fastest time wins, so lower is better.',jingle:'Ten seconds each. Every shake rings a bell.'};
 card(`<small class="cco-kicker">Event ${e.number} of 5</small><h2 class="cco-disp">${e.name}</h2><p>${esc(e.how)}</p><p class="cco-note">${esc(notes[e.id]||'')}</p>`,{blue:['Let\u2019s go',showPass],red:['Medal table',showHub]});
 cue('Tap <span class="bl">blue</span> when everyone is ready','Tap red for the medal table');
}
function showPass(){
 const e=game.event,p=game.player;setState('pass');hideAll();sc('setStage',e.id);tag(`Event ${e.number} of 5`,e.name);topRight();
 const holds={jingle:'Grab the ball with both hands.',sleigh:'Hold it like a steering wheel, red facing you.',snowball:'Stand where there\u2019s room above you.',elf:'Hold it so you can tap the red and blue sides.',unwrap:'Hold it in one hand, ready to twist.'};
 card(`<small class="cco-kicker">Pass the ball to</small><div class="cco-who ${teamClass(p.team)}"><i class="cco-dot ${teamClass(p.team)}"></i>${esc(p.name)}</div>
  <h2 class="cco-disp">${esc(p.name)}, you\u2019re up!</h2><p>${esc(holds[e.id])}</p>`,{blue:['I\u2019m ready',beginTurn]});
 cue('Tap <span class="bl">blue</span> when you have the ball',`Turn ${game.turnIndex+1} of ${game.players.length}`);
}

/* Turns -------------------------------------------------------------------- */
function beginTurn(){
 const e=game.event;setState('countdown');hideAll();sc('setStage',e.id);topRight(e.seconds?timeChip(e.seconds):'');
 turn={event:e,player:game.player,t:0,score:0,phase:'count',seed:Math.floor(Math.random()*1e9),rates:[],idle:0};
 if(e.id==='sleigh'){turn.tilt=new M.TiltSteer();turn.schedule=M.presentSchedule(turn.seed,e.seconds);turn.next=0}
 if(e.id==='jingle')turn.jingle=new M.JingleCounter();
 if(e.id==='snowball'){turn.toss=new M.TossTracker();turn.results=[];turn.inAir=false}
 if(e.id==='elf'){turn.pattern=new M.ElfPattern({seed:turn.seed,start:e.start,max:e.max})}
 if(e.id==='unwrap'){turn.twist=new M.TwistCounter();turn.opened=false}
 startPause();
 const steps=['3','2','1','Go!'];let i=0;
 const step=()=>{if(state!=='countdown')return;$('ccoCount').hidden=false;const b=$('ccoCountText');b.textContent=steps[i];b.style.animation='none';void b.offsetWidth;b.style.animation='';
  if(i<3)Sound.tick();else Sound.go();
  i++;if(i<steps.length)later(step,750);else later(()=>{$('ccoCount').hidden=true;play()},500)};
 if(e.id==='sleigh')cue('Hold the ball level and still','Red facing you, like a steering wheel');
 else cue(esc(e.cue));
 step();
}
function play(){
 const e=turn.event;setState('play');turn.phase='play';turn.t=0;
 if(e.id==='jingle'){counter('Jingles',0);cue('Shake, shake, shake!',esc(turn.player.name))}
 if(e.id==='sleigh'){counter('Presents',0);cue('Tilt to catch the presents!',turn.tilt.ready?'':'Hold still a moment to start steering')}
 if(e.id==='snowball'){renderTosses();cue('Toss it straight up and catch it','3 tosses, every foot counts');sc('resetSnowball')}
 if(e.id==='elf'){renderPattern();showPattern()}
 if(e.id==='unwrap'){$('ccoRing').hidden=false;spins(0);cue('Twist, twist, twist!','Fastest to 8 spins wins');sc('setUnwrap',0)}
}
function counter(label,value,bump=false){
 const c=$('ccoCounter');c.hidden=false;$('ccoCounterLabel').textContent=label;$('ccoCounterValue').textContent=value;
 if(bump){c.classList.remove('bump');void c.offsetWidth;c.classList.add('bump');}
}
function spins(v){$('ccoSpins').textContent=v.toFixed(1);$('ccoRing').style.setProperty('--p',Math.min(100,v/8*100)+'%')}
function renderTosses(){
 const r=turn.results;$('ccoTosses').hidden=false;
 $('ccoTosses').innerHTML=[0,1,2].map(i=>{const res=r[i],live=i===r.length&&turn.inAir;
  return `<span class="${live?'live':''}"><small>TOSS ${i+1}</small><b class="cco-disp">${res?M.formatScore(EV.snowball,res.feet):live?'In the air!':'—'}</b></span>`}).join('')+
  `<span class="live"><small>TOTAL</small><b class="cco-disp">${M.formatScore(EV.snowball,r.reduce((s,x)=>s+x.feet,0))}</b></span>`;
}
function renderPattern(){
 const p=turn.pattern,seq=p.sequence;$('ccoPattern').hidden=false;
 $('ccoPattern').innerHTML=seq.map((c,i)=>{const shown=turn.phase==='show'?i<turn.shown:i<p.input;const now=turn.phase==='input'&&i===p.input;
  return `<i class="${shown?c:''}${now?' now':''}" aria-label="${shown?c:'hidden'}"></i>`}).join('');
}
function showPattern(){
 const p=turn.pattern;turn.phase='show';turn.shown=0;renderPattern();sc('mood',0);
 cue('Watch the elf…',`Pattern of ${p.length}`);
 const seq=[...p.sequence];let i=0;
 const step=()=>{if(state!=='play'||!turn||turn.phase!=='show')return;
  if(i>=seq.length){turn.phase='input';turn.idle=0;turn.shown=0;renderPattern();cue('Your turn! Tap the same colors',`${p.length} ornaments`);drainMenu();return}
  const c=seq[i];sc('flash',c,.5);Sound[c]();turn.shown=i+1;renderPattern();i++;later(step,820)};
 later(step,700);
}
function drainMenu(){menuInput?.drain()}
function elfTap(color){
 if(!turn||turn.phase!=='input')return;
 const r=turn.pattern.tap(color);turn.idle=0;
 if(r.result==='ignored')return;
 sc('flash',color,.3);
 if(r.result==='right'){Sound[color]();renderPattern();return}
 if(r.result==='round'){Sound[color]();turn.phase='between';sc('mood',1);toast(`${r.best} in a row!`);renderPattern();later(()=>{if(turn&&state==='play'){sc('mood',0);showPattern()}},1300);return}
 if(r.result==='perfect'){Sound.fanfare();sc('mood',1);turn.score=r.best;finishTurn(r.best,1400);return}
 if(r.result==='wrong'){Sound.wrong();sc('mood',-1);turn.phase='over';cue(`The elf said ${esc(r.expected)}`,'Nice try!');finishTurn(turn.pattern.best,1600)}
}
function toast(text){const t=$('ccoToast');t.hidden=false;t.textContent=text;t.style.animation='none';void t.offsetWidth;t.style.animation=''}

function turnEvent(kind){
 if(state!=='play'||!turn)return;
 if(turn.event.id==='sleigh'&&kind==='catch'){turn.score++;counter('Presents',turn.score,true);Sound.pop()}
 if(turn.event.id==='sleigh'&&kind==='miss')Sound.thud();
}
function addJingle(){turn.score++;turn.rates.push(turn.t);counter('Jingles',turn.score,true);sc('ring');Sound.bell()}
function tossLaunch(){if(turn.inAir)return;turn.inAir=true;renderTosses();sc('launch');Sound.whoosh();cue('In the air!','Catch it!')}
function tossLand(feet){
 turn.inAir=false;turn.results.push({feet});turn.score=turn.results.reduce((s,x)=>s+x.feet,0);sc('tossResult',feet);Sound.pop();renderTosses();topRight();
 if(turn.results.length>=3){turn.phase='over';cue(`${M.formatScore(EV.snowball,turn.score)} in total!`,'Great tossing');finishTurn(turn.score,2600)}
 else cue('Toss it straight up again',`Toss ${turn.results.length+1} of 3`);
}
function finishTurn(score,delay=900){
 if(!turn||turn.finishing)return;turn.finishing=true;turn.phase='over';
 later(()=>{if(state!=='play'||!turn)return;recordTurn(score)},delay);
}
function recordTurn(score){
 const e=turn.event,p=turn.player;sc('stopSleigh');
 const before=game.best(e.id);
 const r=game.recordScore(score);save();turn=null;
 setState('turnResult');hideAll();topRight();Sound.fanfare();
 const val=M.formatScore(e,r.value),unit=e.id==='jingle'?'jingles':e.id==='sleigh'?'presents':e.id==='elf'?'in a row':'';
 const record=!before||(e.better==='lower'?r.value<before.value:r.value>before.value);
 card(`<small class="cco-kicker">${esc(e.name)}</small><div class="cco-who ${teamClass(p.team)}"><i class="cco-dot ${teamClass(p.team)}"></i>${esc(p.name)}</div>
  <div class="cco-big cco-disp">${val}</div><p>${unit?esc(unit):e.id==='unwrap'&&r.value>=e.seconds?'The present stayed shut this time.':''}</p>
  ${record&&game.players.length>1?'<p class="cco-note">Best in the event so far!</p>':''}`,{blue:[r.eventDone?'See who won':'Next player',r.eventDone?showEventResult:showPass]});
 cue(`Tap <span class="bl">blue</span> for ${r.eventDone?'the results':'the next player'}`);
 const shownAt=stateAt;later(()=>{if(state==='turnResult'&&stateAt===shownAt)(r.eventDone?showEventResult:showPass)()},4200);
}
function showEventResult(){
 const e=game.event,w=game.winner(e.id),best=game.best(e.id);setState('eventResult');hideAll();sc('setStage',e.id);tag(`Event ${e.number} results`,e.name);
 const f=v=>M.formatScore(e,v),cls=t=>w===t||w==='tie'?' gold':'';
 card(`<small class="cco-kicker">${esc(e.name)} results</small><h2 class="cco-disp">${w==='tie'?'It\u2019s a tie! Gold for both!':`Gold for ${game.team(w).name}!`}</h2>
  <div class="cco-split"><div class="pep${cls('peppermint')}"><small>Team Peppermint</small><b class="cco-disp">${f(game.teamTotal(e.id,'peppermint'))}</b></div><div class="gin${cls('gingerbread')}"><small>Team Gingerbread</small><b class="cco-disp">${f(game.teamTotal(e.id,'gingerbread'))}</b></div></div>
  ${best?`<p class="cco-note">Star of the event: ${esc(best.player.name)} with ${f(best.value)}${e.id==='jingle'?' jingles':e.id==='sleigh'?' presents':e.id==='elf'?' in a row':''}.</p>`:''}
  ${e.better==='lower'?'<p class="cco-note">Lowest total time wins this one.</p>':''}`,{blue:['Medal table',()=>{game.nextEvent();save();showHub()}]});
 sc('cheer',w);Sound.fanfare();
 cue('Tap <span class="bl">blue</span> for the medal table');
}
function showCeremony(){
 setState('ceremony');hideAll();sc('setStage','ceremony');const c=game.champion();sc('celebrate',c);Sound.fanfare();tag('Closing ceremony','Candy Cane Olympics');
 const a=game.golds('peppermint'),b=game.golds('gingerbread');
 card(`<small class="cco-kicker">Closing ceremony</small><h2 class="cco-disp">${c==='tie'?'Both teams are champions!':`${game.team(c).name} wins!`}</h2>
  <div class="cco-split"><div class="pep${c!=='gingerbread'?' gold':''}"><small>Peppermint golds</small><b class="cco-disp">${a}</b></div><div class="gin${c!=='peppermint'?' gold':''}"><small>Gingerbread golds</small><b class="cco-disp">${b}</b></div></div>
  <p class="cco-note">Thanks for playing the Candy Cane Olympics. Merry Christmas!</p>`,
  {blue:['Play again',()=>{store?.clear();pendingPlayers=game.players.length;game=null;showSetup()}],red:['Home',()=>goHome()]});
 cue('Tap <span class="bl">blue</span> to play again','Tap red to go home');
}
function pause(reason=''){
 if(state!=='play'&&state!=='countdown')return;
 clearLater();pausedFrom={event:turn?.event?.id};turn=null;sc('stopSleigh');
 setState('pause');hideAll();
 // The site's pause menu, the same one Putt Club and Racing use.
 pauseMenu??=window.BallZPauseMenu?.create({owner:'candy-olympics',game:'Candy Cane Olympics',host:document.getElementById('candy-olympics')||document.body,ready:()=>ready,onBack:()=>closePause(showPass)});
 if(!pauseMenu){
  card(`<small class="cco-kicker">Paused</small><h2 class="cco-disp">Time out!</h2><p>${esc(reason||'This turn will start again from the beginning.')}</p>`,
   {blue:['Try the turn again',showPass],red:['Medal table',showHub]});
  cue('Tap <span class="bl">blue</span> to try again','Tap red for the medal table');return;
 }
 pauseMenu.show({title:'Time out!',reason:reason||'',actions:[
  {id:'again',label:'Try the turn again',sub:'Same player, same event',primary:true,countdown:false,run:()=>closePause(showPass)},
  {id:'medals',label:'Medal table',sub:'See the scores so far',run:()=>closePause(showHub)},
  {id:'home',label:'Home',sub:'Your game is saved',run:()=>closePause(goHome)}
 ]});
}
function closePause(next){pauseMenu?.hide();Sound.ui();next?.();}
function goHome(){if(typeof showPage==='function')showPage('home')}

/* Input -------------------------------------------------------------------- */
function act(color,clicked=false){
 if(!visible)return;
 if(!clicked&&performance.now()-stateAt<650)return;
 if(state==='play'){if(turn?.event.id==='elf')elfTap(color);return}
 if(state==='hub'){if(color==='blue'){Sound.ui();showIntroOrPass()}else{Sound.ui();showMenu()}return}
 const fn=cardActions[color];if(fn){Sound.ui();fn()}
}
// Shake on any card: from the game menu (or before a game exists) it goes
// Home; everywhere else it opens the game menu. Medals are saved either way.
function shakeOut(){
 if(!visible||performance.now()-stateAt<650)return;
 Sound.ui();
 if(state==='menu'||state==='setup'||state==='ceremony'||!game)goHome();
 else showMenu();
}
function showIntroOrPass(){if(game.turnIndex===0)showIntro();else showPass()}
function sample(a,g,dt,q){
 if(!visible||!Array.isArray(a)||!Array.isArray(g))return;
 dt=Number.isFinite(dt)&&dt>0?Math.min(dt,.05):1/800;
 if(state==='play'&&turn&&turn.phase!=='over'){
  const id=turn.event.id;
  if(pauseGesture&&(id==='sleigh'||(id==='snowball'&&!turn.inAir))){const r=pauseGesture.push(a,g,dt,null);if(r?.pause){pause();return}}
  if(id==='jingle'&&turn.jingle.push(a,dt))addJingle();
  if(id==='sleigh'){turn.steer=turn.tilt.push(a,g,q,dt)}
  if(id==='snowball'){const ev=turn.toss.push(a,dt);if(ev?.type==='launch')tossLaunch();if(ev?.type==='toss')tossLand(ev.feet);if(ev?.type==='invalid'){turn.inAir=false;renderTosses()}}
  if(id==='unwrap'&&!turn.opened){turn.twist.push(g,dt)}
  if(id==='elf'&&menuInput){menuInput.push(a,g,dt);for(const e of menuInput.drain().events){if(e.type==='tap'&&(e.color==='red'||e.color==='blue'))elfTap(e.color);if(e.type==='flight')startMenuInput()}}
  return;
 }
 if(['countdown','play'].includes(state))return;
 if(!menuInput)return;
 menuInput.push(a,g,dt);
 if(pauseMenu?.open){
  // Paused: each color picks its button, like every BallZ pause menu.
  for(const e of menuInput.drain().events){if(e.type==='tap')pauseMenu.action(e.color==='blue'?'left':e.color==='red'?'right':'select','ball');if(e.type==='flight'||e.type==='signalLost')startMenuInput()}
  return;
 }
 for(const e of menuInput.drain().events){if(e.type==='tap'&&(e.color==='red'||e.color==='blue'))act(e.color);if(e.type==='shake'){shakeOut();startMenuInput();break}if(e.type==='flight'||e.type==='signalLost')startMenuInput()}
}
const keys=new Set();
function onKey(ev){
 if(!visible||ev.altKey||ev.ctrlKey||ev.metaKey)return;
 const k=ev.key,down=ev.type==='keydown';
 if(pauseMenu?.open){if(down)pauseMenu.keydown(ev);return}
 if(['ArrowLeft','ArrowRight'].includes(k)){if(down)keys.add(k);else keys.delete(k);keySteer=(keys.has('ArrowRight')?1:0)-(keys.has('ArrowLeft')?1:0);ev.preventDefault();return}
 if(!down||ev.repeat)return;
 if(k==='Escape'){if(state==='play'||state==='countdown')pause();else if(state==='hub')showMenu();ev.preventDefault();return}
 if(k==='b'||k==='B'||k==='Enter'){if(ev.target?.closest?.('button')&&k==='Enter')return;act('blue',true);ev.preventDefault();return}
 if(k==='r'||k==='R'||k==='Backspace'){act('red',true);ev.preventDefault();return}
 if(k===' '&&state==='play'&&turn&&turn.phase!=='over'){
  ev.preventDefault();const id=turn.event.id;
  if(id==='jingle')addJingle();
  if(id==='snowball'&&!turn.inAir){tossLaunch();const air=.45+Math.random()*.4;later(()=>{if(turn&&state==='play')tossLand(M.feetFor(air))},air*1000+250)}
  if(id==='unwrap'&&!turn.opened)turn.twist.turns+=.45;
 }
}
addEventListener('keydown',onKey);addEventListener('keyup',onKey);

/* Frame loop ------------------------------------------------------------- */
function frame(now){
 if(!visible)return;raf=requestAnimationFrame(frame);
 const dt=Math.min(.5,lastNow?(now-lastNow)/1000:.016);lastNow=now;
 if(state!=='play'||!turn||turn.phase==='over'&&turn.event.id!=='sleigh')return;
 const e=turn.event;turn.t+=dt;
 if(e.seconds&&$('ccoTime')){const left=Math.max(0,e.seconds-turn.t);$('ccoTime').textContent=left>=9.95?String(Math.ceil(left)):left.toFixed(1)}
 if(e.id==='jingle'){
  const recent=turn.rates.filter(t=>turn.t-t<1).length;sc('setShake',recent/7);
  if(turn.t>=e.seconds){turn.phase='over';cue(`${turn.score} jingles!`,'Ding ding ding!');finishTurn(turn.score,800)}
 }
 if(e.id==='sleigh'){
  const physical=turn.tilt.ready?turn.steer||0:0,steer=keySteer||physical;
  if(turn.phase==='play'){sc('setSteer',steer);
   if(!turn.tilt.ready&&!keySteer&&turn.t<6)cue('Tilt to catch the presents!','Hold still a moment to start steering');
   else if(turn.t<1.2||turn.cueSet!==true){turn.cueSet=true;cue('Tilt to catch the presents!',esc(turn.player.name))}
   while(turn.next<turn.schedule.length&&turn.schedule[turn.next].t<=turn.t){const p=turn.schedule[turn.next++];sc('dropPresent',p.x,p.kind)}
   if(turn.t>=e.seconds){turn.phase='over';sc('stopSleigh');cue(`${turn.score} presents!`,'What a ride');later(()=>{if(state==='play'&&turn)recordTurn(turn.score)},1800)}
  }
 }
 if(e.id==='snowball'&&turn.t>45&&!turn.inAir){turn.phase='over';cue('Time is up!',`${M.formatScore(EV.snowball,turn.score)} in total`);finishTurn(turn.score,1200)}
 if(e.id==='elf'&&turn.phase==='input'){turn.idle+=dt;if(turn.idle>10){turn.phase='over';cue('Too slow, but nice try!');finishTurn(turn.pattern.best,1200)}}
 if(e.id==='unwrap'&&!turn.opened){
  const v=Math.min(e.target,turn.twist.turns);spins(v);sc('setUnwrap',v/e.target);
  if(v>=e.target){turn.opened=true;turn.score=turn.t;sc('open');Sound.fanfare();cue(`Opened in ${M.formatScore(e,turn.t)}!`,'Pop!');finishTurn(turn.t,1800)}
  else if(turn.t>=e.seconds){turn.opened=true;turn.phase='over';cue('Time is up!','So close');finishTurn(e.seconds,1200)}
 }
}

/* Lifecycle -------------------------------------------------------------- */
function refreshOffline(){
 const show=visible&&!ready&&!globalThis.BallZDevDemo;$('ccoOffline').hidden=!show;
 // With the ball, Home names its ball way: shake (Home from the menus, the game menu during an event).
 $('ccoHomeHint').hidden=!ready;
 if(show)window.BallZPlatform?.bindRecovery?.($('ccoConnect'));
}
function enter(){
 if(visible)return;visible=true;ensureScene();scene?.start?.();
 if(!game){const saved=M.Olympics.fromJSON(store?.read?.());if(saved&&!saved.finished)game=saved;}
 startMenuInput();
 if(game)showHub();else showSetup();
 refreshOffline();lastNow=0;raf=requestAnimationFrame(frame);
 window.BallZVoice?.stop?.('candy-olympics');
}
function leave(){
 if(!visible)return;
 if(state==='play'||state==='countdown')pause('Your game is saved.');
 visible=false;clearLater();cancelAnimationFrame(raf);scene?.stop?.();menuInput?.stop?.();Sound.suspend();keys.clear();keySteer=0;$('ccoOffline').hidden=true;
}
function setReady(v){
 const was=ready;ready=!!v;if(!visible)return;refreshOffline();
 if(was&&!ready&&(state==='play'||state==='countdown')&&!globalThis.BallZDevDemo)pause('The ball disconnected. Reconnect it and try the turn again.');
}
$('ccoHome').onclick=()=>{if(state==='play'||state==='countdown'){pause();return}goHome()};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&visible&&(state==='play'||state==='countdown'))pause('The game paused while the screen was hidden.')});
window.BallZCandyOlympics={enter,leave,setReady,sample,get state(){return state},get active(){return visible},get game(){return game},get _scene(){return scene},get _turn(){return turn},_act:act};
})();

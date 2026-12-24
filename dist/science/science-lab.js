/* BallZ Science Lab: six experiments (drop, bounce, throw, spin, swing and
   Explore, which shows every channel the ball gives), an animated replay of
   each trial, trial statistics with error bars, overlaid runs, challenges and
   a guided science-fair project. Live data comes from the same calibrated
   samples games receive through BallZPlatform; sample data runs the same
   measurement code with no ball. Nothing here changes Bluetooth, calibration,
   scoring or other games. */
(()=>{
 'use strict';
 const C=window.BallZScienceCore,Graph=window.BallZScienceGraph,Stage=window.BallZScienceStage,section=document.getElementById('science');
 if(!C||!Graph||!Stage||!section||section.dataset.built==='true')return;
 section.dataset.built='true';
 const $=sel=>section.querySelector(sel),$$=sel=>[...section.querySelectorAll(sel)];
 const G=C.G;
 const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fix=(v,d=2)=>Number.isFinite(v)?v.toFixed(d):'–';
 const pct=v=>Number.isFinite(v)?Math.round(v*100)+'%':'–';
 const mph=ms=>ms*2.23694,inches=cm=>cm/2.54;
 const many=(n,word)=>n+' '+word+(n===1?'':'s');
 const storeKey='ballz-science-lab-v1';
 let saved={};try{saved=JSON.parse(localStorage.getItem(storeKey))||{};}catch{}
 const KINDS=['drop','bounce','throw','spin','swing'];
 const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
 const prefs={dropHeightCm:saved.dropHeightCm||'',swingLengthCm:saved.swingLengthCm||60,explore:Array.isArray(saved.explore)?saved.explore:['gforce','rpm','tilt'],rate:saved.rate||100,
  slow:[.25,.5,1].includes(saved.slow)?saved.slow:.5,condition:obj(saved.condition),metric:obj(saved.metric),fair:obj(saved.fair),badges:obj(saved.badges)};
 const trials=Object.fromEntries(KINDS.map(k=>[k,Array.isArray(saved.trials?.[k])?saved.trials[k].slice(-24):[]]));
 function persist(){
  // Trials keep their numbers; full graphs stay in memory for this visit.
  const lite={};for(const k of KINDS)lite[k]=trials[k].map(({trace,...rest})=>rest);
  try{localStorage.setItem(storeKey,JSON.stringify({...prefs,trials:lite}));}catch{}
 }

 // ---------- Experiments ----------
 const offG=v=>Number.isFinite(v)?Math.abs(v-G)/G:Infinity;
 const EXPERIMENTS={
  drop:{name:'Drop',title:'Drop test',icon:'↓',color:'#ffd166',
   how:'Hold the ball still over a bed, sofa or pillow. Then let go.',
   safety:'Drop onto something soft, never onto a hard floor.',
   science:'When nothing holds it up, the ball is in free fall. Its sensor reads close to 0 g, as if it weighs nothing. Gravity speeds it up by 9.81 m/s every second, so the longer it falls, the faster it goes.',
   formula:['height = ½ × g × time²','landing speed = g × time','g = 2 × height ÷ time²'],
   facts:['On the Moon, a hammer and a feather dropped together land at the same moment, because there is no air to slow the feather.','Astronauts on the space station float because they are falling all the time, just like your ball in free fall.','After 1 second of free fall, anything is going about 35 km/h.'],
   questions:['Does a higher drop take longer to fall?','Can I measure gravity with a falling ball?','Does the ball land faster from higher up?'],
   metrics:{fallTime:['Fall time','s',t=>t.fallTime,3],height:['Drop height','cm',t=>t.height*100,0],landingSpeed:['Landing speed','m/s',t=>t.landingSpeed,2],gravity:['Gravity','m/s²',t=>t.gravity,2]},
   cols:['fallTime','height','gravity'],
   challenges:[
    {id:'drop-1',name:'First fall',goal:'Drop the ball once',test:t=>!!t},
    {id:'drop-g',name:'Gravity detective',goal:'Measure gravity within 5% (type your drop height)',test:t=>offG(t?.gravity)<=.05},
    {id:'drop-steady',name:'Steady scientist',goal:'3 drops with fall times within 3% of each other',test:(t,list)=>{const s=C.summarize(list.slice(-3).map(x=>x.fallTime));return s.n>=3&&s.spreadPct<3;}}]},
  bounce:{name:'Bounce',title:'Bounce lab',icon:'⤓',color:'#ff9f5a',
   how:'Hold the ball still, let it fall onto the floor and let it bounce until it stops. Try different floors.',
   safety:'Clear the space around you and keep anything breakable away.',
   science:'Every time the ball hits the floor, some of its energy turns into sound, heat and squish. The bounce height shows how much energy is left. Bounciness (e) compares the speed after a hit to the speed before it.',
   formula:['drop height = ½ × g × fall time²','bounce height = g × air time² ÷ 8','energy kept = new height ÷ old height','bounciness e = √(energy kept)'],
   facts:['A super ball can keep about 80% of its energy on each bounce.','Bouncing balls get a tiny bit warmer: the lost energy becomes heat.','Official basketballs are tested by dropping them from 1.8 m and checking how high they bounce back.'],
   questions:['Does the floor change how much a ball bounces?','Does every bounce lose the same share of energy?','Does a higher drop change the bounciness?'],
   metrics:{meanKept:['Energy kept','%',t=>t.meanKept*100,0],meanE:['Bounciness e','',t=>t.meanE,2],count:['Bounces','',t=>t.count,0],first:['First bounce','cm',t=>t.bounces?.[0]?.height*100,0]},
   cols:['count','meanKept','meanE'],
   challenges:[
    {id:'bounce-1',name:'First bounce',goal:'Record a bounce',test:t=>t?.count>=1},
    {id:'bounce-5',name:'Bounce counter',goal:'Count 5 bounces in one go',test:t=>t?.count>=5},
    {id:'bounce-floors',name:'Floor scientist',goal:'Test 2 floors, 2 bounces each (name them in “This run”)',test:(t,list)=>C.groupTrials(list,x=>x.meanKept).filter(x=>x.n>=2).length>=2}]},
  throw:{name:'Throw',title:'Throw lab',icon:'⤒',color:'#5ef2c2',
   how:'Toss the ball straight up a little way and catch it at the same height you let go.',
   safety:'Toss gently, not over your head, and catch with two hands.',
   science:'Once it leaves your hand, only gravity acts on the ball. It slows down on the way up, stops for an instant at the top, then speeds up on the way down. Up takes as long as down, so the time in the air tells how high it went.',
   formula:['height = g × hang time² ÷ 8','launch speed = g × hang time ÷ 2','time up = time down'],
   facts:['At the very top of a throw the ball stops moving up for an instant, but gravity is still pulling on it.','A player who jumps 1 m high is in the air for about 0.9 seconds.','On the Moon, the same toss would go about 6 times higher.'],
   questions:['Does a higher toss stay in the air longer?','Is the time going up the same as coming down?','How fast does a ball leave my hand?'],
   metrics:{hangtime:['Hang time','s',t=>t.hangtime,2],height:['Height','cm',t=>t.height*100,0],launchSpeed:['Launch speed','m/s',t=>t.launchSpeed,2]},
   cols:['hangtime','height','launchSpeed'],
   challenges:[
    {id:'throw-1',name:'Lift-off',goal:'Toss and catch once',test:t=>!!t},
    {id:'throw-hang',name:'Hang time',goal:'Stay in the air for 0.5 s',test:t=>t?.hangtime>=.5},
    {id:'throw-twins',name:'Twin tosses',goal:'2 tosses in a row within 2 cm of each other',test:(t,list)=>list.length>=2&&Math.abs(list.at(-1).height-list.at(-2).height)<=.02}]},
  spin:{name:'Spin',title:'Spin test',icon:'↻',color:'#c792ff',
   how:'Spin the ball like a top on a table, or twist it fast in your hands.',
   safety:'Spin it in the middle of the table, away from the edge.',
   science:'The gyroscope inside the ball measures how fast it turns. Friction from the table and the air slowly steals the spin, so the line drops over time.',
   formula:['RPM = turns per minute','1 RPM = 6° per second','turns = RPM × minutes'],
   facts:['A washing machine can spin at about 1,000 RPM.','The Earth spins once a day, which is about 0.0007 RPM.','Figure skaters spin faster by pulling their arms in.'],
   questions:['Does a ball spin longer on a smooth table?','Does a faster start mean a longer spin?','How fast can I spin the ball?'],
   metrics:{peakRPM:['Top spin','RPM',t=>t.peakRPM,0],averageRPM:['Average spin','RPM',t=>t.averageRPM,0],duration:['Spin time','s',t=>t.duration,1],turns:['Turns','',t=>t.turns,1]},
   cols:['peakRPM','duration','turns'],
   challenges:[
    {id:'spin-1',name:'Spinner',goal:'Spin the ball once',test:t=>!!t},
    {id:'spin-300',name:'Tornado',goal:'Reach 300 RPM',test:t=>t?.peakRPM>=300},
    {id:'spin-long',name:'Marathon spin',goal:'Spin for 8 seconds',test:t=>t?.duration>=8}]},
  swing:{name:'Swing',title:'Swing test',icon:'↔',color:'#67d9ff',
   how:'Hang the ball in a sock or bag on a string and let it swing. Set the swing length first.',
   safety:'Keep the swing small and clear of faces and windows.',
   science:'A pendulum’s swing time depends only on its length and gravity, not on how heavy it is. At the bottom of each swing the string pulls hardest, so g-force peaks there.',
   formula:['speed = turn rate × length','swing time T = 2π × √(length ÷ g)','g = 4π² × length ÷ T²'],
   facts:['Galileo noticed a swinging church lamp kept a steady beat, which led to pendulum clocks.','A 1 m pendulum takes about 2 seconds for each full swing.','Pendulum clocks run a little slow on mountains, where gravity is a bit weaker.'],
   questions:['Does a longer string swing more slowly?','Can a pendulum measure gravity?','Does a bigger swing take longer?'],
   metrics:{period:['Swing time','s',t=>t.period,2],gravity:['Gravity','m/s²',t=>t.gravity,2],peakSpeed:['Top speed','m/s',t=>t.peakSpeed,2],length:['Length','cm',t=>t.length*100,0]},
   cols:['period','gravity','peakSpeed'],
   challenges:[
    {id:'swing-1',name:'Pendulum',goal:'Swing 3 times',test:t=>t?.swings>=3},
    {id:'swing-g',name:'Gravity on a string',goal:'Measure gravity within 3%',test:t=>offG(t?.gravity)<=.03},
    {id:'swing-10',name:'Ten swings',goal:'Keep it going for 10 swings',test:t=>t?.swings>=10}]},
  explore:{name:'Explore',title:'Explore every channel',icon:'≋',color:'#67d9ff',
   how:'Pick the data you want to see, then move the ball any way you like. Press Record to keep up to 2 minutes.',
   safety:'Keep a good grip, and keep tosses small.',
   science:'The ball measures acceleration on three axes (X, Y, Z) and rotation on three axes, 800 times a second. Everything else here is worked out from those six numbers.',
   formula:['g-force = √(X² + Y² + Z²) ÷ 9.81','spin RPM = rotation in °/s ÷ 6','hangtime height = g × time² ÷ 8'],
   facts:['Phones use the same kind of sensors to know which way is up.','800 readings a second is more than 13 times faster than a normal video.','Jerk is a real science word: how fast acceleration changes.'],
   challenges:[
    {id:'explore-rec',name:'Data collector',goal:'Record 20 seconds',test:t=>!!t?.rows&&t.rows.length/t.rate>=20},
    {id:'explore-air',name:'Air time',goal:'Catch a hangtime in a recording',test:t=>!!t?.events?.some(e=>e.type==='flight')},
    {id:'explore-all',name:'Every channel',goal:'Show all 15 channels at once',test:()=>prefs.explore.length===C.CHANNELS.length}]}
 };
 const TABS=Object.keys(EXPERIMENTS);
 const CH=Object.fromEntries(C.CHANNELS.map(c=>[c.id,c]));
 const GROUPS=[
  {id:'accel',name:'Acceleration',ids:['ax','ay','az']},
  {id:'gforce',name:'G-force',ids:['gforce']},
  {id:'gyro',name:'Rotation',ids:['gx','gy','gz']},
  {id:'rpm',name:'Spin',ids:['rpm']},
  {id:'motion',name:'Motion without gravity',ids:['motion','vertical']},
  {id:'vspeed',name:'Up/down speed',ids:['vspeed']},
  {id:'jerk',name:'Jerk',ids:['jerk']},
  {id:'angle',name:'Orientation',ids:['tilt','heading']},
  {id:'turns',name:'Turns',ids:['turns']}
 ];
 const NOTES={motion:'Estimate',vertical:'Estimate',vspeed:'Estimate, resets at rest',heading:'Drifts slowly',jerk:'How sharply g-force changes'};
 const OVERLAY=['#ffd166','#67d9ff','#ff6fae','#b9fa66','#c792ff','#ff9f5a'];

 let tab='drop',view='live',source='none',lastBallAt=0,sample=null,sampleClock=0,recording=null,flash='',flashUntil=0,fallAt=0,factIndex=0,paperMode='report';
 const captured={drop:null,bounce:null,throw:null,spin:null,swing:null,explore:null};
 const compare=Object.fromEntries(KINDS.map(k=>[k,new Set()]));
 const events=[];
 const handlers={
  drop:C.createDrop({onResult:r=>addTrial('drop',r)}),
  bounce:C.createBounce({onResult:r=>addTrial('bounce',r)}),
  throw:C.createThrow({onResult:r=>addTrial('throw',r)}),
  spin:C.createSpin({onResult:r=>addTrial('spin',r)}),
  swing:C.createSwing({onResult:r=>addTrial('swing',r),length:prefs.swingLengthCm/100}),
  explore:C.createExplorer({onEvent:e=>{events.unshift({...e,source:sample?'sample':'ball'});if(events.length>30)events.pop();dirty=true;}})
 };
 function feed(a,g,dt){
  if(tab==='drop')handlers.drop.push(a,dt);
  else if(tab==='bounce')handlers.bounce.push(a,dt);
  else if(tab==='throw')handlers.throw.push(a,g,dt);
  else if(tab==='spin')handlers.spin.push(g,dt);
  else if(tab==='swing')handlers.swing.push(a,g,dt);
  else handlers.explore.push(a,g,dt);
 }
 function addTrial(kind,r){
  const list=trials[kind],n=(list.at(-1)?.n||0)+1;
  const trial={...r,n,source:sample?'sample':'ball',at:Date.now(),label:(prefs.condition[kind]||'').trim().slice(0,30)};
  if(kind==='drop'){const h=parseFloat(prefs.dropHeightCm);trial.measuredHeightCm=h>0?h:null;trial.gravity=h>0?C.gravityFromDrop(h/100,r.fallTime):null;}
  list.push(trial);if(list.length>24)list.shift();
  captured[kind]=trial;compare[kind].clear();if(!sample)learnedMoves.add(kind);
  if(kind===tab){view='trial';syncStage();stage.replay();say('Trial '+n+' saved');chime('trial');}
  checkBadges(kind,trial);
  persist();renderAll();
 }
 function say(text,ms=2600){flash=text;flashUntil=performance.now()+ms;dirty=true;}

 // ---------- Sound: tiny synthesized cues, silent when BallZ is muted ----------
 let audio=null;
 function chime(kind){
  if(window.BallZMasterSound?.muted||document.hidden)return;
  try{
   const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
   audio=audio||new AC();if(audio.state==='suspended')audio.resume().catch(()=>{});if(audio.state!=='running'&&!navigator.userActivation?.hasBeenActive)return;
   const notes={trial:[[784,0],[1175,.08]],badge:[[659,0],[880,.09],[1319,.18],[1760,.27]],tick:[[1400,0]],land:[[220,0]]}[kind]||[[880,0]];
   const t0=audio.currentTime;
   for(const [f,d] of notes){const o=audio.createOscillator(),g=audio.createGain();o.type=kind==='land'?'triangle':'sine';o.frequency.value=f;
    const len=kind==='tick'?.05:kind==='badge'?.22:.16,lvl=kind==='tick'?.05:.09;
    g.gain.setValueAtTime(0,t0+d);g.gain.linearRampToValueAtTime(lvl,t0+d+.01);g.gain.exponentialRampToValueAtTime(.0001,t0+d+len);
    o.connect(g).connect(audio.destination);o.start(t0+d);o.stop(t0+d+len+.02);}
  }catch{}
 }

 // ---------- Challenges ----------
 // Sample data earns a practice badge; the real ball earns the gold one.
 function checkBadges(kind,trial){
  const e=EXPERIMENTS[kind];if(!e?.challenges)return;
  const list=kind==='explore'?[]:trials[kind];
  for(const c of e.challenges){
   const was=prefs.badges[c.id],src=trial?.source||(sample?'sample':'ball');
   if(was==='ball'||(was==='sample'&&src==='sample'))continue;
   let ok=false;try{ok=!!c.test(trial,list);}catch{}
   if(ok){prefs.badges[c.id]=src;persist();toast(c,src);}
  }
 }
 function toast(c,src){
  const t=el('div','sci-toast');t.setAttribute('role','status');t.dataset.kind=src;
  t.innerHTML=`<i aria-hidden="true">★</i><div><small>${src==='sample'?'Practice badge':'Badge earned!'}</small><strong>${esc(c.name)}</strong></div>`;
  section.querySelector('.sci-shell').append(t);chime('badge');
  setTimeout(()=>t.classList.add('is-out'),2800);setTimeout(()=>t.remove(),3400);
 }

 // ---------- Markup ----------
 section.innerHTML=`<div class="sci-shell">
  <header class="sci-header">
   <button type="button" class="sci-quiet sci-back" data-sci-home>‹ Home</button>
   <div class="sci-heading"><p class="sci-kicker">BallZ</p><h1>Science <span>Lab</span></h1></div>
   <button type="button" class="sci-fair-open" data-sci-fair><b aria-hidden="true">★</b> Science fair project</button>
   <div class="sci-source" role="status"><i aria-hidden="true"></i><span data-sci-source>No ball</span></div>
  </header>
  <div class="sci-tabs" role="tablist" aria-label="Experiments">${TABS.map(id=>{const e=EXPERIMENTS[id];return `<button type="button" role="tab" id="sci-tab-${id}" data-sci-tab="${id}" aria-controls="sci-panel" style="--c:${e.color}"><b aria-hidden="true">${e.icon}</b><span>${e.name}</span></button>`;}).join('')}</div>
  <div class="sci-body" id="sci-panel" role="tabpanel">
   <main class="sci-main">
    <div class="sci-step"><div><h2 data-sci-title></h2><p data-sci-how></p><p class="sci-safety" data-sci-safety></p></div><p class="sci-status" data-sci-status aria-live="polite"></p></div>
    <div class="sci-hero">
     <figure class="sci-stage-card"><canvas data-sci-stage role="img" aria-label="Animated picture of the experiment"></canvas>
      <div class="sci-stage-bar"><button type="button" class="sci-chip-btn" data-sci-replay>↺ Replay</button><div class="sci-seg sci-speed" role="group" aria-label="Replay speed">${[[.25,'¼×'],[.5,'½×'],[1,'1×']].map(([v,l])=>`<button type="button" data-sci-slow="${v}">${l}</button>`).join('')}</div></div>
     </figure>
     <div class="sci-tiles" data-sci-tiles></div>
    </div>
    <div class="sci-viewbar"><div class="sci-seg" role="group" aria-label="Graph view"><button type="button" data-sci-view="live">Live</button><button type="button" data-sci-view="trial" data-sci-trial-label>Last trial</button></div><span class="sci-hint" data-sci-hint></span></div>
    <div class="sci-graphs" data-sci-graphs></div>
    <section class="sci-compare" data-sci-compare hidden></section>
    <div class="sci-actions">
     <button type="button" class="sci-primary" data-sci-sample>▶ Try sample data</button>
     <button type="button" class="sci-quiet" data-sci-finish hidden>Finish swing</button>
     <button type="button" class="sci-record" data-sci-record hidden><i aria-hidden="true"></i><span>Record</span></button>
     <span class="sci-spacer"></span>
     <button type="button" class="sci-quiet" data-sci-csv>Download data</button>
     <button type="button" class="sci-primary sci-report-open" data-sci-report>Lab report</button>
    </div>
   </main>
   <aside class="sci-side">
    <section class="sci-card" data-sci-settings></section>
    <section class="sci-card" data-sci-trials></section>
    <section class="sci-card sci-badges" data-sci-badges></section>
    <section class="sci-card sci-science"><h3>The science</h3><p data-sci-science></p><ul class="sci-formula" data-sci-formula></ul><div class="sci-fact"><b>Did you know?</b><p data-sci-fact></p><button type="button" class="sci-link" data-sci-next-fact>Another fact ›</button></div></section>
   </aside>
  </div>
  <div class="sci-report" data-sci-report-view hidden role="dialog" aria-modal="true" aria-label="Lab report">
   <div class="sci-report-bar"><button type="button" class="sci-quiet" data-sci-report-close>‹ Back to lab</button><span class="sci-spacer"></span><button type="button" class="sci-quiet" data-sci-report-csv>Download data</button><button type="button" class="sci-quiet" data-sci-print>Print or save PDF</button><button type="button" class="sci-primary" data-sci-png>Save picture</button></div>
   <article class="sci-paper" data-sci-paper></article>
  </div>
 </div>`;

 // ---------- Stage ----------
 const stage=Stage.create($('[data-sci-stage]'));stage.slow=prefs.slow;
 stage.onTick=key=>{if(key==='land'||key==='catch')chime('land');else chime('tick');};
 stage.setLive(()=>{
  if(tab==='drop'){const d=handlers.drop;if(d.falling&&!fallAt)fallAt=performance.now();if(!d.falling)fallAt=0;return {falling:d.falling,fallFor:fallAt?(performance.now()-fallAt)/1000:0,label:d.falling?'Falling!':d.still?'Ready to drop':'Hold still'};}
  if(tab==='bounce'){const b=handlers.bounce;return {label:b.bouncing?many(b.count,'bounce'):'Ready to drop'};}
  if(tab==='throw')return {label:handlers.throw.flying?'In the air!':'Ready to toss'};
  if(tab==='spin')return {rpm:handlers.spin.live.rpm.v.at(-1)||0,label:handlers.spin.spinning?'Spinning':'Ready'};
  if(tab==='swing')return {omega:handlers.swing.signedRate,length:handlers.swing.length};
  return {};
 });
 function stageTrial(){
  const t=captured[tab];if(view!=='trial'||!t||overlayTrials(tab))return null;
  // Trials from an earlier visit keep their numbers but not their graphs.
  return t.trace||tab==='drop'||tab==='throw'?t:null;
 }
 function syncStage(){
  const hero=$('.sci-hero');
  if(tab==='explore'){hero.dataset.stage='off';return;}
  hero.dataset.stage='on';
  stage.show(tab,stageTrial(),{replay:false});
 }

 // ---------- Move card ----------
 // With Ball2, each experiment shows its move on a big card over a grey stage
 // until the first real trial of this visit, then as a small chip. The card
 // steps aside while the ball is moving so the experiment can be watched.
 const MOVES={drop:{verb:'Drop',line:'Hold still, then let go',gesture:'drop'},bounce:{verb:'Drop',line:'Let it bounce',gesture:'bounce'},
  throw:{verb:'Toss',line:'Straight up, then catch',gesture:'toss-plain',tone:'spin'},spin:{verb:'Spin',line:'Like a top',gesture:'twist-only',tone:'spin'}};
 const learnedMoves=new Set();let moveCard=null;
 function paintMoveCard(){
  if(!moveCard&&window.BallZMoveCard?.create)moveCard=window.BallZMoveCard.create({host:$('.sci-stage-card')});
  const c=moveCard,move=MOVES[tab],canvas=$('[data-sci-stage]');if(!c)return;
  const h=handlers[tab],moving=!!(h&&(h.falling||h.bouncing||h.flying||h.spinning));
  const show=active&&!sample&&!!move&&['ball','idle'].includes(sourceState())&&!moving&&$('[data-sci-report-view]').hidden;
  if(!show){c.hide();canvas.dataset.bzLearning='false';return}
  const big=!learnedMoves.has(tab);
  c.show({verb:move.verb,line:big?move.line:'',gesture:move.gesture,size:big?'big':'chip',tone:move.tone||'go'});
  canvas.dataset.bzLearning=String(big);
 }

 // ---------- Source of samples ----------
 function ballReady(){return typeof phase!=='undefined'&&phase==='ready'&&typeof calDone!=='undefined'&&!!calDone;}
 function sourceState(){
  if(sample)return 'sample';
  if(performance.now()-lastBallAt<1200)return 'ball';
  return ballReady()?'idle':'none';
 }
 function paintSource(){
  const s=sourceState();source=s;
  const pill=$('.sci-source');pill.dataset.state=s;
  $('[data-sci-source]').textContent={sample:'Sample data',ball:'Ball live',idle:'Ball connected',none:'No ball'}[s];
 }

 // ---------- Tiles ----------
 function tile(label,value,unit,sub='',accent=false){return `<div class="sci-tile${accent?' is-accent':''}"><span>${label}</span><strong>${value}<small>${unit}</small></strong><em>${sub}</em></div>`;}
 function tilesHTML(){
  const t=captured[tab];
  if(tab==='drop'){
   if(!t)return tile('Fall time','–','s','Drop the ball')+tile('Drop height','–','cm','')+tile('Landing speed','–','m/s','')+tile('G-force while falling','–','g','');
   const cm=t.height*100;
   return tile('Fall time',fix(t.fallTime,3),'s','Timed by the sensor',true)+tile('Drop height',fix(cm,0),'cm',fix(inches(cm),0)+' in · calculated')+tile('Landing speed',fix(t.landingSpeed,2),'m/s',fix(mph(t.landingSpeed),1)+' mph · calculated')+(t.gravity?tile('Your gravity',fix(t.gravity,2),'m/s²','Earth: 9.81 m/s²',true):tile('G-force while falling',fix(t.meanFallG,2),'g','Almost weightless'));
  }
  if(tab==='bounce'){
   if(!t)return tile('Drop height','–','cm','Drop and let it bounce')+tile('Bounces','–','','')+tile('Energy kept','–','%','Each bounce')+tile('Bounciness','–','e','0 = splat, 1 = perfect');
   return tile('Drop height',fix(t.dropHeight*100,0),'cm','From the fall time')+tile('Bounces',String(t.count),'','Counted by the sensor',true)+tile('Energy kept',fix(t.meanKept*100,0),'%','Average per bounce',true)+tile('Bounciness',fix(t.meanE,2),'e','0 = splat, 1 = perfect');
  }
  if(tab==='throw'){
   if(!t)return tile('Hang time','–','s','Toss and catch')+tile('Height','–','cm','')+tile('Launch speed','–','m/s','')+tile('Spin in the air','–','RPM','');
   return tile('Hang time',fix(t.hangtime,2),'s','Timed by the sensor',true)+tile('Height',fix(t.height*100,0),'cm',fix(inches(t.height*100),0)+' in · calculated',true)+tile('Launch speed',fix(t.launchSpeed,2),'m/s',fix(mph(t.launchSpeed),1)+' mph · calculated')+tile('Spin in the air',fix(t.meanRPM,0),'RPM','Average while flying');
  }
  if(tab==='spin'){
   const live=handlers.spin.live.rpm.v.at(-1)||0;
   return tile('Spin now',fix(live,0),'RPM',fix(live*6,0)+' °/s')+tile('Top spin',t?fix(t.peakRPM,0):'–','RPM',t?.saturated?'Over the sensor’s limit':'Last trial',true)+tile('Average spin',t?fix(t.averageRPM,0):'–','RPM',t?fix(t.duration,1)+' s spinning':'')+tile('Turns',t?fix(t.turns,1):'–','',t?'Last trial':'');
  }
  if(tab==='swing'){
   const w=handlers.swing,live=w.live.speed.v.at(-1)||0,T=w.swinging?w.currentPeriod:t?.period;
   return tile('Speed now',fix(live,2),'m/s',fix(mph(live),1)+' mph')+tile('Top speed',t?fix(t.peakSpeed,2):'–','m/s',t?fix(mph(t.peakSpeed),1)+' mph':'Last trial')+tile('Swings',w.swinging?String(w.swingCount):t?String(t.swings):'–','',T?'Each takes '+fix(T,2)+' s':'Back and forth = 1',true)+(t?.gravity?tile('Your gravity',fix(t.gravity,2),'m/s²','Earth: 9.81 m/s²',true):tile('Top g-force',t?fix(t.peakG,2):'–','g','At the bottom of the swing'));
  }
  const v=handlers.explore.latest,last=events.find(e=>e.type==='flight');
  return tile('G-force',fix(v.gforce,2),'g','')+tile('Spin',fix(v.rpm,0),'RPM','')+tile('Tilt',fix(v.tilt,0),'°','From upright')+tile('Last hangtime',last?fix(last.airtime,2):'–','s',last?fix(last.height*100,0)+' cm high':'Toss the ball');
 }

 // ---------- Graphs ----------
 function trialTag(t){return 'Trial '+t.n+(t.label?' · '+t.label:'');}
 function overlayTrials(kind){
  const ids=compare[kind];if(!ids?.size)return null;
  const list=trials[kind].filter(t=>ids.has(t.n)&&t.trace);return list.length?list:null;
 }
 function trialSpecs(kind,list){
  const one=list.length===1,t=list[0],colorOf=(i,c)=>one?c:OVERLAY[i%OVERLAY.length];
  const series=(key,c)=>list.map((x,i)=>({t:x.trace.time,v:x.trace[key],color:colorOf(i,c),label:trialTag(x)}));
  const legend=one?null:list.map((x,i)=>({label:trialTag(x),color:colorOf(i)}));
  if(kind==='drop')return [
   {title:'Acceleration the ball feels',unit:'g (1 g = resting)',series:series('accel','#ffd166'),include:[0,1.2],legend,shade:one?[[0,t.fallTime]]:[],markers:one?[{t:0,label:'Let go'},{t:t.fallTime,label:'Landed'}]:[]},
   {title:'Speed while falling (from the sensor)',unit:'m/s',series:series('speed','#67d9ff'),include:[0],legend,shade:one?[[0,t.fallTime]]:[]}];
  if(kind==='bounce')return [
   {title:'Height of the ball (calculated from timing)',unit:'m',series:series('height','#ff9f5a'),include:[0],legend,markers:one?t.bounces.slice(0,6).map(b=>({t:b.start+b.airtime/2,label:Math.round(b.height*100)+' cm'})):[]},
   {title:'Acceleration the ball feels',unit:'g',series:series('accel','#ffd166'),include:[0,1.2],legend,shade:one?[[0,t.fallTime],...t.bounces.map(b=>[b.start,b.start+b.airtime])]:[]}];
  if(kind==='throw')return [
   {title:'Height (calculated from hang time)',unit:'m',series:series('height','#5ef2c2'),include:[0],legend,shade:one?[[0,t.hangtime]]:[],markers:one?[{t:0,label:'Let go'},{t:t.hangtime/2,label:'Top'},{t:t.hangtime,label:'Caught'}]:[]},
   {title:'Acceleration the ball feels',unit:'g (1 g = resting)',series:series('accel','#ffd166'),include:[0,1.2],legend,shade:one?[[0,t.hangtime]]:[]}];
  if(kind==='spin')return [
   {title:'Spin speed',unit:'RPM',series:series('rpm','#c792ff'),include:[0],legend},
   {title:'Turns counted',unit:'turns',series:series('turns','#b9fa66'),include:[0],legend}];
  return [
   {title:'G-force',unit:'g (1 g = resting)',series:series('accel','#ffd166'),include:[0,1.2],legend},
   {title:'Speed of the ball',unit:'m/s',series:series('speed','#5ef2c2'),include:[0],legend}];
 }
 function graphSpecs(){
  const live=view==='live',t=captured[tab];
  if(tab!=='explore'){
   if(!live){const list=overlayTrials(tab)||(t?.trace?[t]:null);if(list)return trialSpecs(tab,list);}
   const L=handlers[tab].live,snap=s=>s.snapshot();
   if(tab==='drop')return [{title:'Acceleration the ball feels',unit:'g (1 g = resting)',series:[{...snap(L.accel),color:'#ffd166'}],include:[0,1.2],live:true},{title:'Speed while falling (from the sensor)',unit:'m/s',series:[{...snap(L.speed),color:'#67d9ff'}],include:[0,1],live:true}];
   if(tab==='bounce')return [{title:'Acceleration the ball feels',unit:'g (1 g = resting)',series:[{...snap(L.accel),color:'#ff9f5a'}],include:[0,1.2],live:true}];
   if(tab==='throw')return [{title:'Acceleration the ball feels',unit:'g (1 g = resting)',series:[{...snap(L.accel),color:'#ffd166'}],include:[0,1.2],live:true},{title:'Spin',unit:'RPM',series:[{...snap(L.rpm),color:'#c792ff'}],include:[0,60],live:true}];
   if(tab==='spin')return [{title:'Spin speed',unit:'RPM',series:[{...snap(L.rpm),color:'#c792ff'}],include:[0,60],live:true},{title:'Turns counted',unit:'turns',series:[{...snap(L.turns),color:'#b9fa66'}],include:[0],live:true}];
   return [{title:'G-force',unit:'g (1 g = resting)',series:[{...snap(L.accel),color:'#ffd166'}],include:[0,1.2],live:true},{title:'Speed of the ball',unit:'m/s',series:[{...snap(L.speed),color:'#5ef2c2'}],include:[0,.5],live:true}];
  }
  const chosen=new Set(prefs.explore),rec=captured.explore;
  return GROUPS.filter(g=>g.ids.some(id=>chosen.has(id))).map(g=>{
   const ids=g.ids.filter(id=>chosen.has(id));
   // A small minimum range keeps sensor noise from filling the graph.
   const include={accel:[-2,10],gforce:[0,1.2],gyro:[-30,30],rpm:[0,60],motion:[-2,2],vspeed:[-1,1],jerk:[-5,5],angle:[0,30],turns:[0,1]}[g.id]||[];
   const legend=ids.length>1?ids.map(id=>({label:CH[id].label,color:CH[id].color,note:NOTES[id]})):null;
   if(!live&&rec){const ti=rec.rows.map(r=>r[0]);return {title:g.name,unit:CH[ids[0]].unit,legend,include,
    series:ids.map(id=>{const k=rec.columns.indexOf(id);return {t:ti,v:rec.rows.map(r=>r[k]),color:CH[id].color,label:CH[id].label};}),
    markers:rec.events.map(e=>({t:e.time,label:e.type==='flight'?'Air '+fix(e.airtime,2)+'s':'Hit '+fix(e.peakG,1)+'g',color:e.type==='flight'?'#5ef2c2':'#ff6fae'}))};}
   return {title:g.name,unit:CH[ids[0]].unit,legend,include,live:true,series:ids.map(id=>({...handlers.explore.live[id].snapshot(),color:CH[id].color,label:CH[id].label}))};
  });
 }
 let graphKey='';
 function layoutGraphs(specs){
  const key=tab+view+specs.map(s=>s.title+(s.legend||[]).map(l=>l.label).join()).join('|');
  if(key===graphKey)return;graphKey=key;
  const box=$('[data-sci-graphs]');box.replaceChildren();
  box.dataset.count=String(specs.length);
  for(const s of specs){
   const card=el('figure','sci-graph'),cap=el('figcaption'),title=el('strong','',s.title);cap.append(title);
   if(s.legend){const lg=el('span','sci-legend');for(const l of s.legend){const k=el('em','',l.label);k.style.setProperty('--c',l.color);if(l.note)k.title=l.note;lg.append(k);}cap.append(lg);}
   const canvas=el('canvas');canvas.setAttribute('role','img');canvas.setAttribute('aria-label',s.title+' graph, '+s.unit);
   card.append(cap,canvas);box.append(card);
  }
 }
 function drawGraphs(){
  const specs=graphSpecs();layoutGraphs(specs);
  const canvases=$$('[data-sci-graphs] canvas');
  specs.forEach((s,i)=>{
   const c=canvases[i];if(!c)return;
   const last=s.series.reduce((m,x)=>Math.max(m,x.t.at(-1)??0),0),span=tab==='spin'||tab==='explore'?10:tab==='swing'?8:6;
   Graph.render(c,{series:s.series,unit:s.unit,include:s.include,shade:s.shade||[],markers:s.markers||[],
    range:s.live?[last-span,last]:null,xOffset:s.live?-last:0,
    xLabel:s.live?'seconds ago':'time (s)',empty:s.live?(sourceState()==='none'?'Connect your ball or try sample data':'Waiting for motion…'):'No graph for this trial'});
  });
 }

 // ---------- Compare trials: averages, spread and error bars ----------
 function metricFor(kind){const e=EXPERIMENTS[kind],keys=Object.keys(e.metrics||{});const k=prefs.metric[kind];return keys.includes(k)?k:keys[0];}
 function groupsFor(kind,metric){const m=EXPERIMENTS[kind].metrics[metric];return C.groupTrials(trials[kind],t=>{const v=m[2](t);return Number.isFinite(v)?v:NaN;}).map(g=>({...g,values:g.trials.map(t=>m[2](t)).filter(Number.isFinite)}));}
 function referenceFor(kind,metric){
  if(metric==='gravity')return [G,'Earth’s gravity 9.81'];
  if(kind==='swing'&&metric==='period'){const L=prefs.swingLengthCm/100;return [2*Math.PI*Math.sqrt(L/G),'Predicted for '+prefs.swingLengthCm+' cm'];}
  return [null,''];
 }
 function metricSelect(kind){const e=EXPERIMENTS[kind],metric=metricFor(kind);return `<select data-sci-metric>${Object.entries(e.metrics).map(([k,v])=>`<option value="${k}" ${k===metric?'selected':''}>${v[0]}</option>`).join('')}</select>`;}
 function compareHTML(){
  if(tab==='explore'||trials[tab].length<2)return '';
  const e=EXPERIMENTS[tab],metric=metricFor(tab),m=e.metrics[metric],groups=groupsFor(tab,metric);
  const rows=groups.map(g=>`<tr><td class="sci-run">${esc(g.name)}</td><td>${g.n}</td><td>${fix(g.mean,m[3])}</td><td>${g.n>1?'± '+fix(g.sd,m[3]):'–'}</td><td>${g.n>1&&Number.isFinite(g.spreadPct)?fix(g.spreadPct,1)+'%':'–'}</td></tr>`).join('');
  return `<div class="sci-card-head"><h3>Compare trials</h3><label class="sci-inline">Measure ${metricSelect(tab)}</label></div>
   <div class="sci-compare-body"><canvas data-sci-bars role="img" aria-label="Average ${esc(m[0])} for each run, with error bars"></canvas>
   <table class="sci-table sci-stats"><thead><tr><th>Run</th><th>Trials</th><th>Average <small>${m[1]}</small></th><th>Spread <small>SD</small></th><th>Spread <small>%</small></th></tr></thead><tbody>${rows}</tbody></table></div>
   <p class="sci-help">Bars show the average. The error bars show ± one standard deviation, and each dot is one trial. Give each run a name in “This run” to group them.</p>`;
 }
 function drawBars(){
  const c=$('[data-sci-bars]');if(!c)return;
  const metric=metricFor(tab),m=EXPERIMENTS[tab].metrics[metric],[ref,refLabel]=referenceFor(tab,metric);
  Graph.renderBars(c,{groups:groupsFor(tab,metric),unit:m[0]+(m[1]?' ('+m[1]+')':''),reference:ref,referenceLabel:refLabel});
 }

 // ---------- Side panel ----------
 function conditionField(){
  const hint={drop:'like 50 cm or 1 m',bounce:'like carpet or wood floor',throw:'like small toss',spin:'like table or floor',swing:'like 40 cm string'}[tab]||'';
  return `<label class="sci-field"><span>This run <small>· what are you testing?</small></span><span class="sci-input"><input type="text" maxlength="30" placeholder="${hint}" value="${esc(prefs.condition[tab]||'')}" data-sci-condition></span></label>`;
 }
 function settingsHTML(){
  if(tab==='drop')return `<h3>Set up</h3>${conditionField()}<label class="sci-field"><span>Drop height you measured</span><span class="sci-input"><input type="number" inputmode="decimal" min="5" max="500" step="1" placeholder="optional" value="${prefs.dropHeightCm}" data-sci-height><b>cm</b></span></label><p class="sci-help">Measure from the bottom of the ball to the pillow. The lab then works out gravity from your drop.</p>`;
  if(tab==='bounce')return `<h3>Set up</h3>${conditionField()}<p class="sci-help">Drop from the same height each time and only change the floor. That makes it a fair test.</p>`;
  if(tab==='throw')return `<h3>Set up</h3>${conditionField()}<p class="sci-help">Catch the ball at the height you let go. A low catch makes the throw look higher than it was.</p>`;
  if(tab==='swing')return `<h3>Set up</h3>${conditionField()}<label class="sci-field"><span>Pivot to the ball’s centre</span><span class="sci-input"><input type="number" inputmode="decimal" min="10" max="300" step="1" value="${prefs.swingLengthCm}" data-sci-length><b>cm</b></span></label><p class="sci-help">Measure from where the string is held to the middle of the ball. Small swings give the best gravity answer.</p>`;
  if(tab==='spin')return `<h3>Set up</h3>${conditionField()}<p class="sci-help">A trial starts above 30 RPM and ends when the ball stops. The sensor reads up to about 750 RPM.</p>`;
  return `<h3>Pick your data</h3><div class="sci-chips">${GROUPS.map(g=>`<div class="sci-chip-group"><span>${g.name}</span>${g.ids.map(id=>`<button type="button" class="sci-chip" aria-pressed="${prefs.explore.includes(id)}" data-sci-channel="${id}" style="--c:${CH[id].color}" title="${NOTES[id]||CH[id].unit}">${CH[id].label} <small>${CH[id].unit}</small></button>`).join('')}</div>`).join('')}</div><div class="sci-chip-actions"><button type="button" class="sci-link" data-sci-all>Show all</button><button type="button" class="sci-link" data-sci-none>Clear</button></div><label class="sci-field"><span>Recording detail</span><select data-sci-rate>${[50,100,200,400,800].map(r=>`<option value="${r}" ${+prefs.rate===r?'selected':''}>${r} readings a second</option>`).join('')}</select></label>`;
 }
 function trialsHTML(){
  if(tab==='explore'){
   const rec=captured.explore;
   const ev=events.slice(0,8).map(e=>`<li><b>${e.type==='flight'?'Hangtime':'Impact'}</b> ${e.type==='flight'?fix(e.airtime,2)+' s · '+fix(e.height*100,0)+' cm high':fix(e.peakG,1)+' g'}</li>`).join('');
   return `<h3>Recording</h3>${rec?`<p class="sci-help">${fix(rec.rows.length/rec.rate,1)} s at ${rec.rate} readings a second, ${rec.rows.length.toLocaleString()} rows, ${rec.events.length} events${rec.source==='sample'?' · sample data':''}.</p>`:'<p class="sci-help">Press Record, move the ball, then press Stop. Every channel is saved, even ones you are not showing.</p>'}<h3 class="sci-sub">Events</h3>${ev?`<ul class="sci-events">${ev}</ul>`:'<p class="sci-help">Tosses and bumps show up here.</p>'}`;
  }
  const list=trials[tab],e=EXPERIMENTS[tab],cols=e.cols.map(k=>[k,...e.metrics[k]]);
  if(!list.length)return `<h3>Trials</h3><p class="sci-help">Each ${e.name.toLowerCase()} is saved as a trial. Scientists repeat a test at least 3 times, then use the average.</p>`;
  const stats=cols.map(c=>C.summarize(list.map(c[3])));
  const anyCompare=compare[tab].size>0;
  return `<div class="sci-card-head"><h3>Trials</h3><button type="button" class="sci-link" data-sci-clear>Clear</button></div>
   <div class="sci-table-wrap"><table class="sci-table"><thead><tr><th title="Draw on the graphs together">⧉</th><th>#</th><th>Run</th>${cols.map(([,n,u])=>`<th>${n}${u?` <small>${u}</small>`:''}</th>`).join('')}</tr></thead>
   <tbody>${list.map(t=>`<tr data-sci-pick="${t.n}" class="${captured[tab]===t&&!anyCompare?'is-current':''}" tabindex="0" title="Show this trial"><td><input type="checkbox" data-sci-overlay="${t.n}" ${compare[tab].has(t.n)?'checked':''} ${t.trace?'':'disabled'} aria-label="Draw trial ${t.n} on the graphs"></td><td>${t.n}${t.source==='sample'?'<sup title="Sample data">s</sup>':''}</td><td class="sci-run">${esc(t.label||'–')}</td>${cols.map(c=>`<td>${fix(c[3](t),c[4])}</td>`).join('')}</tr>`).join('')}</tbody>
   ${list.length>1?`<tfoot><tr><td></td><td colspan="2">Average</td>${stats.map((s,i)=>`<td>${fix(s.mean,cols[i][4])}</td>`).join('')}</tr><tr class="sci-sd"><td></td><td colspan="2">± spread</td>${stats.map((s,i)=>`<td>${s.n>1?fix(s.sd,cols[i][4]):'–'}</td>`).join('')}</tr></tfoot>`:''}</table></div>
   <p class="sci-help">${anyCompare?'Ticked trials are drawn on the graphs together. ':'Tick ⧉ on two or more trials to draw them on one graph. '}${list.some(t=>t.source==='sample')?'<sup>s</sup> means sample data, not your ball.':''}</p>`;
 }
 function badgesHTML(){
  const e=EXPERIMENTS[tab];
  const all=TABS.flatMap(k=>EXPERIMENTS[k].challenges.map(c=>c.id)),got=all.filter(id=>prefs.badges[id]==='ball').length;
  return `<div class="sci-card-head"><h3>Challenges</h3><span class="sci-count">${got} of ${all.length} badges</span></div><ul class="sci-badge-list">${e.challenges.map(c=>{const s=prefs.badges[c.id];return `<li class="${s==='ball'?'is-earned':s==='sample'?'is-practice':''}"><i aria-hidden="true">${s?'★':'☆'}</i><div><strong>${esc(c.name)}</strong><small>${esc(c.goal)}${s==='sample'?' · practised with sample data':''}</small></div></li>`;}).join('')}</ul>`;
 }

 // ---------- Status line ----------
 function statusText(){
  if(flash&&performance.now()<flashUntil)return flash;
  const s=sourceState();
  if(s==='none')return captured[tab]?'Connect your ball to measure your own.':'Connect your ball, or press Try sample data.';
  if(tab==='drop'){const d=handlers.drop;return d.falling?'Falling!':d.still?'Ready. Let go when you like.':'Hold the ball still to get ready.';}
  if(tab==='bounce'){const b=handlers.bounce;return b.bouncing?'Bouncing… '+many(b.count,'bounce')+' so far':'Ready. Hold it still, then let go.';}
  if(tab==='throw')return handlers.throw.flying?'In the air!':'Ready. Toss it straight up and catch it.';
  if(tab==='spin')return handlers.spin.spinning?'Spinning… the trial ends when it stops.':'Ready. Give it a spin.';
  if(tab==='swing')return handlers.swing.swinging?'Swinging… press Finish swing when you are done.':'Ready. Start the swing.';
  if(recording)return 'Recording '+fix(handlers.explore.recordedSeconds,1)+' s';
  return 'Showing '+prefs.explore.length+' of '+C.CHANNELS.length+' channels.';
 }

 // ---------- Render ----------
 let dirty=true,tilesAt=0,settingsKey='',trialsKey='',compareKey='',badgeKey='';
 function refreshSide(){
  const t=captured[tab],k=tab+'|'+(trials[tab]||[]).map(x=>x.n+':'+x.label).join()+'|'+(t?.n??t?.at??'')+'|'+events.length+'|'+(recording?1:0)+'|'+[...(compare[tab]||[])].join();
  if(k!==trialsKey){trialsKey=k;$('[data-sci-trials]').innerHTML=trialsHTML();}
  const ck=k+'|'+metricFor(tab)+'|'+prefs.swingLengthCm;
  if(ck!==compareKey){compareKey=ck;const box=$('[data-sci-compare]'),html=compareHTML();box.hidden=!html;box.innerHTML=html;drawBars();}
  const bk=tab+JSON.stringify(prefs.badges);if(bk!==badgeKey){badgeKey=bk;$('[data-sci-badges]').innerHTML=badgesHTML();}
 }
 function renderAll(){
  const e=EXPERIMENTS[tab];
  $$('[data-sci-tab]').forEach(b=>{const on=b.dataset.sciTab===tab;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;});
  section.dataset.sciTab=tab;section.style.setProperty('--sci-tab',e.color);
  $('[data-sci-title]').textContent=e.title;$('[data-sci-how]').textContent=e.how;$('[data-sci-safety]').textContent=e.safety;
  $('[data-sci-science]').textContent=e.science;
  $('[data-sci-formula]').replaceChildren(...e.formula.map(f=>el('li','',f)));
  $('[data-sci-fact]').textContent=e.facts[factIndex%e.facts.length];
  const sKey=tab+'|'+prefs.explore.join()+'|'+prefs.rate;
  if(sKey!==settingsKey){settingsKey=sKey;$('[data-sci-settings]').innerHTML=settingsHTML();}
  const hasTrial=!!captured[tab];if(!hasTrial)view='live';
  refreshSide();
  $$('[data-sci-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.sciView===view)));
  $$('[data-sci-slow]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.sciSlow===prefs.slow)));
  const tb=$('[data-sci-trial-label]');tb.disabled=!hasTrial;tb.textContent=tab==='explore'?'Recording':overlayTrials(tab)?'Compare '+overlayTrials(tab).length:captured[tab]?.n?'Trial '+captured[tab].n:'Last trial';
  $('[data-sci-hint]').textContent=view==='trial'&&captured[tab]?.source==='sample'?'Sample data':'';
  $('[data-sci-finish]').hidden=tab!=='swing'||!handlers.swing.swinging;
  $('[data-sci-replay]').disabled=!stageTrial();
  const rec=$('[data-sci-record]');rec.hidden=tab!=='explore';rec.dataset.on=String(!!recording);rec.querySelector('span').textContent=recording?'Stop':'Record';
  const sb=$('[data-sci-sample]');sb.textContent=sample?'■ Stop sample':'▶ Try sample data';sb.setAttribute('aria-pressed',String(!!sample));
  graphKey='';dirty=true;paint(true);
 }
 function paint(force=false){
  const now=performance.now();
  paintSource();
  if(force||now-tilesAt>120){tilesAt=now;$('[data-sci-tiles]').innerHTML=tilesHTML();const st=statusText();const se=$('[data-sci-status]');if(se.textContent!==st)se.textContent=st;
   $('[data-sci-finish]').hidden=tab!=='swing'||!handlers.swing.swinging;
   refreshSide();
  }
  drawGraphs();paintMoveCard();dirty=false;
 }

 // ---------- Loop ----------
 let raf=0,active=false,lastFrame=0;
 function frame(now){
  raf=0;if(!active)return;
  const dt=Math.min(.1,(now-(lastFrame||now))/1000);lastFrame=now;
  if(sample){
   sampleClock+=dt;const want=Math.round(sampleClock*C.HZ);
   for(const p of sample.stream.next(want-sample.fed)){feed(p.a,p.g,1/C.HZ);}sample.fed=want;
   if(sample.stream.done)stopSample(true);
   dirty=true;
  }
  if(dirty||now-tilesAt>120)paint();
  if($('[data-sci-report-view]').hidden)stage.draw(now);
  raf=requestAnimationFrame(frame);
 }
 function start(){if(active)return;active=true;lastFrame=0;raf=requestAnimationFrame(frame);}
 function stop(){active=false;if(raf)cancelAnimationFrame(raf);raf=0;paintMoveCard();}

 // ---------- Sample data ----------
 function startSample(){
  for(const h of Object.values(handlers))h.reset();handlers.swing.setLength(prefs.swingLengthCm/100);
  const seed=(Date.now()%9973)+1,jit=(k,s)=>1+((seed*s)%97/96-.5)*k;
  const h=parseFloat(prefs.dropHeightCm),base=h>0?h/100:1;
  // A little natural variation, so repeated sample trials have a real spread.
  const opts={height:tab==='throw'?.45*jit(.25,7):base*jit(.03,3),length:prefs.swingLengthCm/100,seed,e:.72*jit(.08,11)};
  sample={kind:tab,fed:0,stream:C.sampleStream(tab,opts)};
  sampleClock=0;view='live';syncStage();
  if(tab==='explore'){events.length=0;startRecording();}
  say('Sample data: '+{drop:'a '+Math.round(base*100)+' cm drop onto a pillow',bounce:'a '+Math.round(base*100)+' cm drop onto a hard floor',throw:'a gentle toss',spin:'a spin on a table',swing:'a pendulum swing',explore:'a toss, a spin, a roll and a shake'}[tab],4000);
  renderAll();
 }
 function stopSample(finished=false){
  if(!sample)return;const kind=sample.kind;
  // Let the trial close as if the ball had come to rest.
  if(finished){if(kind==='spin')handlers.spin.end();if(kind==='swing')handlers.swing.end();if(kind==='bounce')handlers.bounce.end();if(kind==='explore')stopRecording();}
  else if(kind==='explore'&&recording)stopRecording();
  sample=null;for(const h of Object.values(handlers))h.reset();renderAll();
 }

 // ---------- Explore recording ----------
 function startRecording(){handlers.explore.start({rate:+prefs.rate||100});recording={source:sample?'sample':'ball'};renderAll();}
 function stopRecording(){
  const r=handlers.explore.stop(),src=recording?.source;recording=null;
  if(r&&r.rows.length>2){captured.explore={...r,source:src,at:Date.now()};view='trial';say('Recording saved');chime('trial');checkBadges('explore',captured.explore);}
  renderAll();
 }

 // ---------- Data download ----------
 function download(name,blob){const a=el('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);}
 const stamp=()=>new Date().toISOString().slice(0,16).replace(/[:T]/g,'-');
 function csvFor(kind){
  if(kind==='explore'){
   const rec=captured.explore;
   if(!rec)return null;
   const labels={time:'time (s)'};for(const c of C.CHANNELS)labels[c.id]=c.label+' ('+c.unit+')';
   return C.toCSV(rec.columns,rec.rows,labels);
  }
  const t=captured[kind],list=trials[kind];
  if(!list.length)return null;
  const sum={drop:['trial','run','source','fall time (s)','drop height (m)','landing speed (m/s)','measured landing speed (m/s)','mean g while falling','landing peak (g)','your measured height (cm)','gravity (m/s²)'],
   bounce:['trial','run','source','fall time (s)','drop height (m)','bounces','average energy kept','average bounciness e'],
   throw:['trial','run','source','hang time (s)','height (m)','launch speed (m/s)','launch peak (g)','catch peak (g)','spin in the air (RPM)'],
   spin:['trial','run','source','top spin (RPM)','average spin (RPM)','turns','spin time (s)','over sensor limit'],
   swing:['trial','run','source','swing length (m)','top speed (m/s)','top g-force (g)','swings','swing time (s)','gravity (m/s²)']}[kind];
  const row={drop:x=>[x.n,x.label,x.source,x.fallTime,x.height,x.landingSpeed,x.measuredLandingSpeed,x.meanFallG,x.landingPeakG,x.measuredHeightCm,x.gravity],
   bounce:x=>[x.n,x.label,x.source,x.fallTime,x.dropHeight,x.count,x.meanKept,x.meanE],
   throw:x=>[x.n,x.label,x.source,x.hangtime,x.height,x.launchSpeed,x.launchG,x.catchG,x.meanRPM],
   spin:x=>[x.n,x.label,x.source,x.peakRPM,x.averageRPM,x.turns,x.duration,x.saturated?'yes':'no'],
   swing:x=>[x.n,x.label,x.source,x.length,x.peakSpeed,x.peakG,x.swings,x.period,x.gravity]}[kind];
  const cell=v=>typeof v==='number'?(Number.isFinite(v)?C.round(v,4):''):String(v??'').replace(/[\r\n,"]/g,' ');
  let out=C.toCSV(sum,list.map(x=>row(x).map(cell)));
  if(kind==='bounce'&&t?.bounces?.length)out+='\nTrial '+t.n+' bounces\n'+C.toCSV(['bounce','air time (s)','height (m)','energy kept','energy lost','bounciness e','impact peak (g)'],t.bounces.map(b=>[b.n,b.airtime,b.height,b.kept,b.energyLost,b.e,b.impactG].map(cell)));
  if(t?.trace){
   const tr=t.trace,cols=Object.keys(tr).filter(k=>k!=='time'&&k!=='fall'),names={accel:kind==='swing'?'g-force (g)':'acceleration (g)',speed:'speed (m/s)',rpm:'spin (RPM)',turns:'turns',height:'height (m, calculated)',velocity:'up/down speed (m/s, calculated)',omega:'swing rate (rad/s)'};
   out+='\nTrial '+t.n+' graph data\n'+C.toCSV(['time (s)',...cols.map(c=>names[c]||c)],tr.time.map((x,i)=>[x,...cols.map(c=>cell(tr[c][i]))]));
  }
  return out;
 }
 function downloadCSV(kind=tab){
  const csv=csvFor(kind);
  if(!csv){say(kind==='explore'?'Record something first':'Do a trial first');return;}
  download('ballz-science-'+kind+'-'+stamp()+'.csv',new Blob([csv],{type:'text/csv'}));
 }

 // ---------- Lab report ----------
 function reportFacts(kind=tab){
  const t=captured[kind];
  if(kind==='drop'&&t)return {facts:[['Fall time',fix(t.fallTime,3)+' s'],['Drop height (calculated)',fix(t.height*100,0)+' cm · '+fix(inches(t.height*100),0)+' in'],['Landing speed',fix(t.landingSpeed,2)+' m/s · '+fix(mph(t.landingSpeed),1)+' mph'],['G-force while falling',fix(t.meanFallG,2)+' g'],...(t.gravity?[['Gravity from my drop',fix(t.gravity,2)+' m/s²']]:[])],
   story:`The ball fell for ${fix(t.fallTime,3)} seconds. While it fell, the sensor read only ${fix(t.meanFallG,2)} g, so the ball was almost weightless. From the fall time, the drop height works out to ${fix(t.height*100,0)} cm and the landing speed to ${fix(t.landingSpeed,2)} m/s.`+(t.gravity?` I measured the drop as ${t.measuredHeightCm} cm, which gives gravity of ${fix(t.gravity,2)} m/s². Earth’s gravity is 9.81 m/s², so my answer is ${fix(Math.abs(t.gravity-9.81)/9.81*100,0)}% away.`:'')};
  if(kind==='bounce'&&t)return {facts:[['Drop height',fix(t.dropHeight*100,0)+' cm'],['Bounces',String(t.count)],['Energy kept per bounce',pct(t.meanKept)],['Bounciness e',fix(t.meanE,2)],...(t.bounces[0]?[['First bounce',fix(t.bounces[0].height*100,0)+' cm']]:[])],
   table:{head:['Bounce','Air time (s)','Height (cm)','Energy kept','Bounciness e'],rows:t.bounces.map(b=>[b.n,fix(b.airtime,3),fix(b.height*100,1),pct(b.kept),fix(b.e,2)])},
   story:`The ball fell from ${fix(t.dropHeight*100,0)} cm and bounced ${many(t.count,'time')}.`+(t.count?` On average each bounce kept ${pct(t.meanKept)} of the height, so about ${pct(1-t.meanKept)} of the energy was lost every time it hit the floor, turning into sound, heat and squish. Its bounciness (e) was ${fix(t.meanE,2)}.`:'')};
  if(kind==='throw'&&t)return {facts:[['Hang time',fix(t.hangtime,2)+' s'],['Height (calculated)',fix(t.height*100,0)+' cm'],['Launch speed',fix(t.launchSpeed,2)+' m/s · '+fix(mph(t.launchSpeed),1)+' mph'],['Spin in the air',fix(t.meanRPM,0)+' RPM']],
   story:`The ball was in the air for ${fix(t.hangtime,2)} seconds. It took ${fix(t.hangtime/2,2)} s to go up and the same to come down, so it rose about ${fix(t.height*100,0)} cm and left my hand at ${fix(t.launchSpeed,2)} m/s. These assume I caught it at the height I let it go.`};
  if(kind==='spin'&&t)return {facts:[['Top spin',fix(t.peakRPM,0)+' RPM'],['Average spin',fix(t.averageRPM,0)+' RPM'],['Turns',fix(t.turns,1)],['Spin time',fix(t.duration,1)+' s']],
   story:`The ball reached ${fix(t.peakRPM,0)} RPM, which is ${fix(t.peakRPM/60,1)} turns every second. It spun for ${fix(t.duration,1)} seconds and made ${fix(t.turns,1)} turns in all. The graph slopes down because friction slowly takes the spin away.`+(t.saturated?' Part of this spin was faster than the sensor can measure, so the top value may be low.':'')};
  if(kind==='swing'&&t)return {facts:[['Swing length',fix(t.length*100,0)+' cm'],['Top speed',fix(t.peakSpeed,2)+' m/s · '+fix(mph(t.peakSpeed),1)+' mph'],['Top g-force',fix(t.peakG,2)+' g'],['Swings',String(t.swings)],...(t.period?[['Time for one swing',fix(t.period,2)+' s']]:[]),...(t.gravity?[['Gravity from the pendulum',fix(t.gravity,2)+' m/s²']]:[])],
   story:`With a ${fix(t.length*100,0)} cm swing, the ball’s top speed was ${fix(t.peakSpeed,2)} m/s. G-force peaked at ${fix(t.peakG,2)} g at the bottom of the swing, where the string pulls hardest.`+(t.period?` Each full swing took ${fix(t.period,2)} seconds.`:'')+(t.gravity?` Using the pendulum formula, that gives gravity of ${fix(t.gravity,2)} m/s² (Earth: 9.81 m/s²).`:'')};
  if(kind==='explore'&&t){
   const chosen=prefs.explore.length?prefs.explore:['gforce'],col=id=>t.rows.map(r=>r[t.columns.indexOf(id)]);
   const flights=t.events.filter(e=>e.type==='flight'),hits=t.events.filter(e=>e.type==='impact');
   return {facts:[['Recording',fix(t.rows.length/t.rate,1)+' s'],['Top g-force',fix(C.stats(col('gforce')).max,2)+' g'],['Top spin',fix(C.stats(col('rpm')).max,0)+' RPM'],['Hangtimes',String(flights.length)],['Impacts',String(hits.length)]],
    table:{head:['Channel','Unit','Lowest','Highest','Average'],rows:chosen.map(id=>{const s=C.stats(col(id));return [CH[id].label,CH[id].unit,fix(s.min,2),fix(s.max,2),fix(s.mean,2)];})},
    story:`I recorded ${fix(t.rows.length/t.rate,1)} seconds of motion at ${t.rate} readings a second. The ball noticed ${many(flights.length,'hangtime')} and ${many(hits.length,'impact')}.`+(flights.length?` The longest hangtime was ${fix(Math.max(...flights.map(e=>e.airtime)),2)} s, which means the ball rose about ${fix(Math.max(...flights.map(e=>e.height))*100,0)} cm.`:'')};
  }
  return null;
 }
 function reportGraphs(){const keep=view;view='trial';const specs=graphSpecs();view=keep;return specs;}
 function tableHTML(t){return `<table class="sci-table"><thead><tr>${t.head.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;}
 function trialsTable(kind){
  const e=EXPERIMENTS[kind],cols=e.cols.map(k=>e.metrics[k]),list=trials[kind];
  return tableHTML({head:['Trial','Run',...cols.map(c=>c[0]+(c[1]?' ('+c[1]+')':''))],rows:list.map(t=>[t.n+(t.source==='sample'?' (sample)':''),t.label||'–',...cols.map(c=>fix(c[2](t),c[3]))])});
 }
 function openPaper(html,after){
  const paper=$('[data-sci-paper]');paper.innerHTML=html;paper.dataset.mode=paperMode;
  $('[data-sci-png]').hidden=paperMode!=='report';
  $('[data-sci-report-view]').hidden=false;document.body.classList.add('sci-printing');
  requestAnimationFrame(()=>after?.());
  $('[data-sci-report-close]').focus();
 }
 function openReport(){
  const facts=reportFacts();
  if(!facts){say(tab==='explore'?'Record something first':'Do a trial first, or try sample data');return;}
  paperMode='report';
  const e=EXPERIMENTS[tab],t=captured[tab];
  const date=new Date(t.at||Date.now()).toLocaleDateString(undefined,{year:'numeric',month:'long',day:'numeric'});
  const list=tab==='explore'?[]:trials[tab];
  openPaper(`<header><p>BallZ Science Lab report</p><h1>${e.title}</h1><div class="sci-meta"><label>Scientist <input type="text" placeholder="Your name" maxlength="40" value="${esc(prefs.fair.name||'')}" data-sci-name></label><span>${date}</span><span>${t.source==='sample'?'Sample data':'Measured with Ball2'}</span></div></header>
   <section><h2>What I did</h2><p>${e.how}</p></section>
   <section><h2>Results${t.n?' · trial '+t.n:''}${t.label?' · '+esc(t.label):''}</h2><dl class="sci-facts">${facts.facts.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></section>
   <section class="sci-paper-graphs">${reportGraphs().map((s,i)=>`<figure><figcaption>${s.title}</figcaption><canvas data-sci-report-graph="${i}"></canvas></figure>`).join('')}</section>
   ${facts.table?`<section><h2>${tab==='bounce'?'Every bounce':'Every channel'}</h2>${tableHTML(facts.table)}</section>`:''}
   ${list.length>1?`<section><h2>All trials</h2>${trialsTable(tab)}<figure class="sci-paper-bars"><figcaption>Average ${esc(EXPERIMENTS[tab].metrics[metricFor(tab)][0].toLowerCase())} for each run, with error bars</figcaption><canvas data-sci-paper-bars></canvas></figure></section>`:''}
   <section><h2>What it means</h2><p>${facts.story}</p><p class="sci-paper-science">${e.science}</p></section>
   <section><h2>The maths</h2><ul class="sci-formula">${e.formula.map(f=>`<li>${f}</li>`).join('')}</ul></section>`,drawPaperGraphs);
 }
 function drawPaperGraphs(){
  const specs=reportGraphs();
  $$('[data-sci-report-graph]').forEach((c,i)=>{const s=specs[i];if(s)Graph.render(c,{series:s.series,unit:s.unit,include:s.include,shade:s.shade||[],markers:s.markers||[],theme:'light',empty:'No data'});});
  const b=$('[data-sci-paper-bars]');
  if(b){const metric=metricFor(tab),m=EXPERIMENTS[tab].metrics[metric],[ref,refLabel]=referenceFor(tab,metric);Graph.renderBars(b,{groups:groupsFor(tab,metric),unit:m[0]+(m[1]?' ('+m[1]+')':''),theme:'light',reference:ref,referenceLabel:refLabel});}
 }
 function closeReport(){$('[data-sci-report-view]').hidden=true;document.body.classList.remove('sci-printing');$(paperMode==='fair'?'[data-sci-fair]':'[data-sci-report]')?.focus();}

 // ---------- Science fair project ----------
 function fairData(){const f=prefs.fair;if(!KINDS.includes(f.kind))f.kind=tab!=='explore'?tab:'bounce';f.entries=obj(f.entries);return f;}
 function fairEntry(kind){const f=fairData();return f.entries[kind]=obj(f.entries[kind]);}
 // A starting point built only from the trials; the student edits it.
 function fairDraft(kind){
  const e=EXPERIMENTS[kind],metric=metricFor(kind),m=e.metrics[metric],groups=groupsFor(kind,metric).filter(g=>g.values.length),d=fairEntry(kind);
  if(!groups.length)return 'Do some trials first, then I can help you start this.';
  const unit=m[1]?' '+m[1]:'',name=m[0].toLowerCase(),parts=[];
  const sorted=[...groups].sort((a,b)=>b.mean-a.mean);
  if(groups.length===1){const g=groups[0];parts.push(`Over ${many(g.n,'trial')}, the average ${name} was ${fix(g.mean,m[3])}${unit}${g.n>1?` (spread ± ${fix(g.sd,m[3])}${unit})`:''}.`);}
  else{
   const a=sorted[0],b=sorted.at(-1);
   parts.push(`The ${name} was highest for “${a.name}” (average ${fix(a.mean,m[3])}${unit}) and lowest for “${b.name}” (average ${fix(b.mean,m[3])}${unit}).`);
   parts.push(a.n>1&&b.n>1?(a.mean-b.mean>(a.sd||0)+(b.sd||0)?'The difference is bigger than the spread between my repeats, so it is probably a real difference.':'The difference is smaller than the spread between my repeats, so I would need more trials to be sure.'):'I should repeat each test at least 3 times to be sure.');
  }
  if(metric==='gravity'){const g=groups[0];parts.push(`Earth’s gravity is 9.81 m/s², so my answer was ${fix(Math.abs(g.mean-G)/G*100,0)}% away.`);}
  if(d.hypothesis?.trim())parts.push('My guess was: “'+d.hypothesis.trim().replace(/\s+/g,' ').slice(0,160)+'”. Was it right?');
  return parts.join(' ');
 }
 function fairHTML(){
  const f=fairData(),kind=f.kind,e=EXPERIMENTS[kind],d=fairEntry(kind);
  const metric=metricFor(kind),m=e.metrics[metric],groups=groupsFor(kind,metric),list=trials[kind];
  const field=(key,label,hint,rows=2)=>`<div class="sci-fair-field"><label for="sci-fair-${key}">${label}</label><textarea id="sci-fair-${key}" rows="${rows}" data-sci-fair-field="${key}" placeholder="${esc(hint)}">${esc(d[key]||'')}</textarea></div>`;
  return `<header><p>BallZ Science Lab · Science fair project</p>
   <h1><textarea class="sci-fair-title" rows="1" maxlength="80" data-sci-fair-field="title" aria-label="Project title">${esc(d.title||e.questions[0])}</textarea></h1>
   <div class="sci-meta"><label>Scientist <input type="text" placeholder="Your name" maxlength="40" value="${esc(f.name||'')}" data-sci-name></label><span>${new Date().toLocaleDateString(undefined,{year:'numeric',month:'long',day:'numeric'})}</span>
   <label class="sci-fair-kind sci-noprint">Experiment <select data-sci-fair-kind>${KINDS.map(k=>`<option value="${k}" ${k===kind?'selected':''}>${EXPERIMENTS[k].title}</option>`).join('')}</select></label></div></header>
   <ol class="sci-fair-steps">
   <li><h2>Question</h2><div class="sci-fair-chips sci-noprint">${e.questions.map(q=>`<button type="button" class="sci-chip" data-sci-fair-question="${esc(q)}">${esc(q)}</button>`).join('')}</div>${field('question','What do you want to find out?','Pick one above or write your own.',2)}</li>
   <li><h2>My guess (hypothesis)</h2>${field('hypothesis','What do you think will happen, and why?','I think … because …',3)}</li>
   <li><h2>What I changed and kept the same</h2>${field('variable','What did you change?','For example: the floor. Name each run with it in “This run”.',1)}${field('controls','What did you keep the same to make it fair?','For example: the drop height and the same ball.',2)}</li>
   <li><h2>Method</h2><p>${e.how} ${e.safety} I repeated each test and named each run after what I changed. The Ball2 sensor measured the motion 800 times a second.</p></li>
   <li><h2>Results</h2>${list.length?`${trialsTable(kind)}<figure class="sci-paper-bars"><figcaption>Average ${esc(m[0].toLowerCase())} for each run, with error bars (± 1 standard deviation)</figcaption><canvas data-sci-fair-bars></canvas></figure>${tableHTML({head:['Run','Trials','Average'+(m[1]?' ('+m[1]+')':''),'Spread (SD)'],rows:groups.map(g=>[g.name,g.n,fix(g.mean,m[3]),g.n>1?'± '+fix(g.sd,m[3]):'–'])})}<label class="sci-inline sci-noprint">Measure ${metricSelect(kind)}</label>`:`<p class="sci-fair-empty">No ${e.name.toLowerCase()} trials yet. Go back to the lab, name your run, and do at least 3 trials for each thing you change.</p>`}</li>
   <li><h2>Conclusion</h2>${field('conclusion','What did you find out? Was your guess right?','The results show that …',4)}<button type="button" class="sci-quiet sci-noprint" data-sci-fair-draft>Help me start it</button></li>
   <li><h2>The science</h2><p>${e.science}</p><ul class="sci-formula">${e.formula.map(x=>`<li>${x}</li>`).join('')}</ul></li>
   </ol>`;
 }
 function openFair(){paperMode='fair';openPaper(fairHTML(),drawFairBars);}
 function drawFairBars(){
  $$('[data-sci-fair-field]').forEach(fit);
  const c=$('[data-sci-fair-bars]');if(!c)return;const kind=fairData().kind,metric=metricFor(kind),m=EXPERIMENTS[kind].metrics[metric],[ref,refLabel]=referenceFor(kind,metric);
  Graph.renderBars(c,{groups:groupsFor(kind,metric),unit:m[0]+(m[1]?' ('+m[1]+')':''),theme:'light',reference:ref,referenceLabel:refLabel});
 }
 function fit(t){if(t.tagName==='TEXTAREA'){t.style.height='auto';t.style.height=Math.max(t.scrollHeight,44)+'px';}}
 function saveFair(t){fairEntry(fairData().kind)[t.dataset.sciFairField]=t.value.slice(0,1500);persist();}

 // A single picture of the report for slides or posters.
 function savePicture(){
  const facts=reportFacts();if(!facts)return;
  const e=EXPERIMENTS[tab],t=captured[tab],specs=reportGraphs(),W=1600,gH=360,H=330+specs.length*(gH+40)+140;
  const c=el('canvas');c.width=W;c.height=H;const x=c.getContext('2d'),font='system-ui, -apple-system, Segoe UI, sans-serif';
  x.fillStyle='#ffffff';x.fillRect(0,0,W,H);x.fillStyle='#b9fa66';x.fillRect(0,0,W,14);
  x.fillStyle='#2f7d32';x.font='800 26px '+font;x.fillText('BALLZ SCIENCE LAB',70,82);
  x.fillStyle='#0f1c18';x.font='900 64px '+font;x.fillText(e.title,70,152);
  const name=$('[data-sci-name]')?.value?.trim();
  x.fillStyle='#4c5b55';x.font='600 26px '+font;x.fillText([name,new Date(t.at||Date.now()).toLocaleDateString(),t.label,t.source==='sample'?'Sample data':'Measured with Ball2'].filter(Boolean).join('  ·  '),70,198);
  const per=Math.min(4,facts.facts.length),tw=(W-140-(per-1)*20)/per;
  facts.facts.slice(0,4).forEach(([k,v],i)=>{const tx=70+i*(tw+20);x.fillStyle='#f1f6ef';x.beginPath();if(x.roundRect){x.roundRect(tx,228,tw,86,16);x.fill();}else x.fillRect(tx,228,tw,86);x.fillStyle='#4c5b55';x.font='700 19px '+font;x.fillText(k,tx+20,260);x.fillStyle='#0f1c18';x.font='850 30px '+font;x.fillText(v.split(' · ')[0],tx+20,298);});
  specs.forEach((s,i)=>{const y=340+i*(gH+40);x.fillStyle='#0f1c18';x.font='800 24px '+font;x.fillText(s.title,70,y+6);Graph.draw(x,{x:60,y:y+18,w:W-120,h:gH},{series:s.series.map(q=>({...q,width:3})),unit:s.unit,include:s.include,shade:s.shade||[],markers:s.markers||[],theme:'light',font});});
  x.fillStyle='#24332d';x.font='500 24px '+font;let line='',y=H-110;
  for(const word of facts.story.split(' ')){const test=line?line+' '+word:word;if(x.measureText(test).width>W-140){x.fillText(line,70,y);y+=34;line=word;if(y>H-20)break;}else line=test;}
  if(line&&y<=H-20)x.fillText(line,70,y);
  c.toBlob(b=>b&&download('ballz-science-'+tab+'-'+stamp()+'.png',b),'image/png');
 }

 // ---------- Events ----------
 section.addEventListener('click',ev=>{
  if(ev.target.matches?.('[data-sci-overlay]')){ev.stopPropagation();return;} // handled on change
  const b=ev.target.closest('button,[data-sci-pick]');if(!b||!section.contains(b))return;
  const d=b.dataset;
  if('sciHome' in d){if(typeof showPage==='function')showPage('home');return;}
  if(d.sciTab){selectTab(d.sciTab);return;}
  if(d.sciView){if(d.sciView==='trial'&&!captured[tab])return;view=d.sciView;syncStage();if(view==='trial')stage.replay();renderAll();return;}
  if(d.sciSlow){prefs.slow=+d.sciSlow;stage.slow=prefs.slow;persist();if(stageTrial())stage.replay();renderAll();return;}
  if('sciReplay' in d){stage.replay();return;}
  if('sciSample' in d){sample?stopSample():startSample();return;}
  if('sciFinish' in d){handlers.swing.end();renderAll();return;}
  if('sciRecord' in d){if(recording){if(sample)stopSample();else stopRecording();}else{events.length=0;handlers.explore.reset();startRecording();}return;}
  if('sciCsv' in d){downloadCSV();return;}
  if('sciReportCsv' in d){downloadCSV(paperMode==='fair'?fairData().kind:tab);return;}
  if('sciReport' in d){openReport();return;}
  if('sciFair' in d){openFair();return;}
  if('sciReportClose' in d){closeReport();return;}
  if('sciPrint' in d){window.print();return;}
  if('sciPng' in d){savePicture();return;}
  if('sciNextFact' in d){factIndex++;$('[data-sci-fact]').textContent=EXPERIMENTS[tab].facts[factIndex%EXPERIMENTS[tab].facts.length];return;}
  if('sciClear' in d){trials[tab]=[];captured[tab]=null;compare[tab].clear();view='live';syncStage();persist();renderAll();return;}
  if(d.sciFairQuestion){const t=$('[data-sci-fair-field="question"]');if(t){t.value=d.sciFairQuestion;saveFair(t);fit(t);}const title=$('[data-sci-fair-field="title"]');if(title){title.value=d.sciFairQuestion;saveFair(title);fit(title);}return;}
  if('sciFairDraft' in d){const t=$('[data-sci-fair-field="conclusion"]');if(t){t.value=(t.value.trim()?t.value.trim()+'\n\n':'')+fairDraft(fairData().kind);saveFair(t);fit(t);t.focus();}return;}
  if(d.sciPick){const t=trials[tab].find(x=>String(x.n)===d.sciPick);if(t){captured[tab]=t;compare[tab].clear();view='trial';if(!t.trace)say('Graphs are kept for trials from this visit only');syncStage();if(stageTrial())stage.replay();renderAll();}return;}
  if(d.sciChannel){const id=d.sciChannel,set=new Set(prefs.explore);set.has(id)?set.delete(id):set.add(id);prefs.explore=C.CHANNELS.map(c=>c.id).filter(x=>set.has(x));persist();checkBadges('explore',captured.explore);renderAll();$('[data-sci-channel="'+id+'"]')?.focus();return;}
  if('sciAll' in d){prefs.explore=C.CHANNELS.map(c=>c.id);persist();checkBadges('explore',captured.explore);renderAll();return;}
  if('sciNone' in d){prefs.explore=[];persist();renderAll();return;}
 });
 section.addEventListener('keydown',ev=>{
  const tabBtn=ev.target.closest?.('[data-sci-tab]');
  if(tabBtn&&['ArrowLeft','ArrowRight','Home','End'].includes(ev.key)){
   const i=TABS.indexOf(tabBtn.dataset.sciTab);
   const next=ev.key==='Home'?0:ev.key==='End'?TABS.length-1:(i+(ev.key==='ArrowRight'?1:-1)+TABS.length)%TABS.length;
   selectTab(TABS[next]);$('[data-sci-tab="'+TABS[next]+'"]').focus();ev.preventDefault();return;
  }
  if(ev.key==='Enter'&&ev.target.dataset?.sciPick){ev.target.click();return;}
  if(ev.key==='Escape'&&!$('[data-sci-report-view]').hidden){closeReport();ev.preventDefault();ev.stopPropagation();}
 });
 section.addEventListener('input',ev=>{
  const t=ev.target;
  if(t.matches('[data-sci-fair-field]')){if(t.dataset.sciFairField==='title'&&/\n/.test(t.value))t.value=t.value.replace(/\s*\n\s*/g,' ');saveFair(t);fit(t);}
  if(t.matches('[data-sci-name]')){prefs.fair.name=t.value.slice(0,40);persist();}
  if(t.matches('[data-sci-condition]')){prefs.condition[tab]=t.value.slice(0,30);persist();}
 });
 section.addEventListener('change',ev=>{
  const t=ev.target,paperOpen=!$('[data-sci-report-view]').hidden;
  if(t.matches('[data-sci-height]')){const v=parseFloat(t.value);prefs.dropHeightCm=v>0&&v<=500?String(Math.round(v)):'';persist();}
  if(t.matches('[data-sci-length]')){const v=parseFloat(t.value);if(v>=10&&v<=300){prefs.swingLengthCm=Math.round(v);handlers.swing.setLength(v/100);persist();renderAll();}else t.value=prefs.swingLengthCm;}
  if(t.matches('[data-sci-rate]')){prefs.rate=+t.value||100;persist();}
  if(t.matches('[data-sci-overlay]')){const n=+t.dataset.sciOverlay,set=compare[tab];t.checked?set.add(n):set.delete(n);if(set.size)view='trial';syncStage();renderAll();}
  if(t.matches('[data-sci-metric]')){const k=paperOpen&&paperMode==='fair'?fairData().kind:tab;prefs.metric[k]=t.value;persist();renderAll();if(paperOpen){if(paperMode==='fair')openFair();else drawPaperGraphs();}}
  if(t.matches('[data-sci-fair-kind]')){fairData().kind=t.value;persist();openFair();}
 });
 function selectTab(id){
  if(!EXPERIMENTS[id]||id===tab)return;
  if(sample)stopSample();if(recording)stopRecording();
  tab=id;view=captured[id]?'trial':'live';factIndex=Math.floor(Math.random()*3);
  for(const h of Object.values(handlers))h.reset();syncStage();if(stageTrial())stage.replay();renderAll();
 }
 window.addEventListener('afterprint',()=>{if($('[data-sci-report-view]').hidden)document.body.classList.remove('sci-printing');});
 window.addEventListener('resize',()=>{dirty=true;compareKey='';if(!$('[data-sci-report-view]').hidden){if(paperMode==='fair')drawFairBars();else drawPaperGraphs();}});

 // ---------- Platform hookup ----------
 const adapter={
  enter(){start();syncStage();renderAll();},
  leave(){if(sample)stopSample();if(recording)stopRecording();if(!$('[data-sci-report-view]').hidden)closeReport();stop();},
  suspend(){if(recording&&!sample)stopRecording();},
  phase(){dirty=true;},
  sample(a,g,dt){
   lastBallAt=performance.now();
   if(sample)return; // sample data owns the graphs until it stops
   feed(a,g,dt||1/C.HZ);dirty=true;
  }
 };
 window.BallZPlatform?.register('science',adapter);
 window.BallZScienceLab={adapter,get tab(){return tab;},select:selectTab,startSample,stopSample,trials,captured,csvFor,compare,openFair,fairDraft};
 syncStage();renderAll();
 // Opening #science directly runs before the router knows this route.
 if(!section.hidden)adapter.enter();
})();

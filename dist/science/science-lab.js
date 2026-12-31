/* BallZ Science Lab: a simple lab bench. Kids pick any of nine experiments,
   move the ball and watch one big live number and its graph. Every number is
   either read straight from Ball2's sensor (times on its 800-a-second clock,
   spin, hits) or worked out from those with stated textbook physics; nothing
   guesses position, distance or direction. Each run is saved in a lab
   notebook to look back on and compare. Guessing first is a small optional
   extra. Ryan narrates through the shared BallZ voice host, a looping
   show-me picture explains each experiment without reading, and practice runs
   use pretend data that goes through the same measuring code. Live data
   comes from the calibrated samples games receive through BallZPlatform;
   nothing here changes Bluetooth, calibration, scoring or other games. */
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
 const many=(n,word)=>n+' '+word+(n===1?'':'s');
 const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
 const storeKey='ballz-science-lab-v3';
 let saved={};try{saved=JSON.parse(localStorage.getItem(storeKey))||{};}catch{}
 let older={};if(!saved.v){try{older=JSON.parse(localStorage.getItem('ballz-science-lab-v1'))||{};}catch{}}

 // ---------- Ryan: the shared BallZ narrator ----------
 // Each line is an exact recorded cue. If a clip is missing the voice host
 // stays quiet and the picture still shows what to do.
 const LINES={
  guess:'Make a guess. Then test it!',
  bullseye:'Bullseye! What a guess!',close:'So close! Great guess.',try:'Nice try! Now you know.',
  record:'New record!',measured:"Here's what your ball measured!",pretend:'This is pretend data, just for practice.',
  quiet:'Shh! Hold still while I measure the quiet.',monster:'Monster spotted!',
  star1:'You got a star!',star2:'Two stars!',star3:'Three stars! You did it!',next:'Next player!'
 };
 // ---------- Lab challenges: one goal per experiment, three stars ----------
 // Every star is a real measured number; practice data shows the stars a run
 // would earn but only a run with the ball keeps them.
 const GOALS={
  drop:{say:'Drop it from up high!',value:t=>t.fallTime,steps:[.3,.4,.5],better:'high',unit:'s',digits:2},
  bounce:{say:'Make it bounce lots of times!',value:t=>t.count,steps:[3,5,8],better:'high',unit:'bounces',digits:0},
  toss:{say:'Keep it in the air!',value:t=>t.hangtime,steps:[.5,.7,.9],better:'high',unit:'s',digits:1},
  spin:{say:'Spin it super fast!',value:t=>t.peakRPM,steps:[100,200,300],better:'high',unit:'RPM',digits:0},
  swing:{say:'Keep it swinging!',value:t=>t.swings,steps:[3,6,10],better:'high',unit:'swings',digits:0},
  shake:{say:'Shake it super fast!',value:t=>t.rate,steps:[3,5,7],better:'high',unit:'a second',digits:0},
  catch:{say:'Save the egg! Catch it softly.',value:t=>t.catchG,steps:[3,2.5,2],better:'low',unit:'g',digits:1},
  quake:{say:'Find the monsters!',value:t=>t.count,steps:[2,4,6],better:'high',unit:'monsters',digits:0}
 };
 function starsFor(kind,t){
  const g=GOALS[kind];if(!g||!t)return 0;const v=g.value(t);if(!Number.isFinite(v))return 0;
  return g.steps.filter(x=>g.better==='low'?v<=x+1e-9:v>=x-1e-9).length;
 }
 const STAR='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"/></svg>';
 const starRow=(n,max=3)=>`<span class="sci-stars" aria-label="${n} of ${max} stars">${Array.from({length:max},(_,i)=>`<i class="${i<n?'on':''}">${STAR}</i>`).join('')}</span>`;
 // Family play: pass the ball, each player's best number for this experiment.
 const family={n:1,turn:0,best:{}};
 function speak(words,priority=2){
  if(!words||window.BallZMasterSound?.muted)return false;
  try{return !!window.BallZVoice?.speak(words,{channel:'science',priority,replace:true,maxAge:3500,valid:()=>!section.hidden});}catch{return false;}
 }
 function hush(){try{window.BallZVoice?.stop('science');}catch{}}

 // ---------- Planets: the same physics with a different gravity ----------
 const PLANETS=[['🌙','Moon',1.62],['🔴','Mars',3.71],['🪐','Jupiter',24.79]];
 const tag=(kind,why)=>({kind,why});
 const M=why=>tag('measured',why),W=why=>tag('worked',why);

 // ---------- Experiments on the bench ----------
 const STATIONS={
  drop:{name:'Drop',emoji:'🍎',color:'#ffc93c',handler:'drop',stage:'drop',voice:'Hold the ball still over a pillow. Then let it go.',
   steps:[['✋','Hold still'],['👐','Let go'],['🛏️','Soft landing']],
   science:'Let go and only gravity pulls. The sensor reads almost 0 g: the ball feels weightless while it falls.',
   formula:['height = ½ × g × time²','g = 2 × height ÷ time²'],
   guess:{icon:'⏱️',ask:'How long to fall?',unit:'s',options:[.2,.3,.45,.6],digits:2,value:t=>t.fallTime},
   results:t=>[
    {label:'Fall time',value:fix(t.fallTime,3),unit:'s',...M('Counted 800 times a second while the ball was weightless.')},
    {label:'Drop height',value:fix(t.height*100,0),unit:'cm',...W('Worked out from the fall time: ½ × g × time².')},
    {label:'Landing hit',value:(t.landingClipped?'≥ ':'')+fix(t.landingPeakG,1),unit:'g',...M(t.landingClipped?'Hit the sensor’s top (about 31 g), so it was at least this.':'The biggest reading when it landed.')},
    ...(t.gravity?[{label:'Your gravity',value:fix(t.gravity,2),unit:'m/s²',...W('From the height you measured and the fall time. Earth: 9.81.')}]:[])],
   fun:t=>PLANETS.map(([icon,name,g])=>({icon,text:`On ${name==='Moon'?'the Moon':name}: ${fix(t.fallTime*Math.sqrt(G/g),2)} s to fall`})),
   records:[{id:'drop-time',label:'Longest fall',unit:'s',digits:3,value:t=>t.fallTime,better:'high'}],
   metrics:{fallTime:['Fall time','s',t=>t.fallTime,3],height:['Drop height','cm',t=>t.height*100,0],hit:['Landing hit','g',t=>t.landingPeakG,1],gravity:['Gravity','m/s²',t=>t.gravity,2]},
   cols:['fallTime','height','hit'],
   questions:['Does a higher drop take longer to fall?','Can I measure gravity with a falling ball?','Does a softer landing make a smaller hit?'],
   story:t=>`The ball fell for ${fix(t.fallTime,3)} seconds, so it dropped ${fix(t.height*100,0)} cm. It landed with a hit of ${t.landingClipped?'at least ':''}${fix(t.landingPeakG,1)} g.`+(t.gravity?` With the height I measured, gravity works out to ${fix(t.gravity,2)} m/s² (Earth: 9.81).`:'')},
  bounce:{name:'Bounce',emoji:'🏀',color:'#ff7a45',handler:'bounce',stage:'bounce',voice:'Hold the ball up high. Let it drop and bounce.',
   steps:[['✋','Hold up high'],['👐','Let go'],['🏀','Bounce!']],
   science:'Every hit turns some energy into sound, heat and squish, so each bounce is lower.',
   formula:['bounce height = g × air time² ÷ 8','energy kept = new height ÷ old height','bounciness = air time ÷ last air time'],
   guess:{icon:'🏀',ask:'How many bounces?',unit:'',options:[3,5,8,12],digits:0,value:t=>t.count},
   results:t=>[
    {label:'Bounces',value:String(t.count),unit:'',...M('Each time the ball left the floor again.')},
    {label:'First bounce',value:t.bounces[0]?fix(t.bounces[0].height*100,0):'–',unit:'cm',...W('From its time in the air: g × time² ÷ 8.')},
    {label:'Energy kept',value:fix(t.meanKept*100,0),unit:'%',...W('Each bounce height ÷ the one before.')},
    {label:'Floor touch',value:t.meanContact?fix(t.meanContact*1000,0):'–',unit:'ms',...M('Time between landing and leaving the floor, timed to about 1 ms.')},
    {label:'First hit',value:(t.firstHitClipped?'≥ ':'')+fix(t.firstHitG,1),unit:'g',...M(t.firstHitClipped?'Hit the sensor’s top, so at least this.':'The biggest reading on the first bounce.')}],
   fun:t=>[{icon:'🔥',text:`Each bounce lost ${fix((1-t.meanKept)*100,0)}% of its energy`},...(t.meanContact?[{icon:'👁️',text:`Touching the floor: ${fix(t.meanContact*1000,0)} ms. A blink is about 100 to 400 ms!`}]:[]),{icon:'🦘',text:`Bounciness: ${fix(t.meanE,2)} (0 = splat, 1 = forever)`}],
   records:[{id:'bounce-count',label:'Most bounces',unit:'',digits:0,value:t=>t.count,better:'high'},{id:'bounce-e',label:'Bounciest',unit:'',digits:2,value:t=>t.meanE,better:'high'}],
   metrics:{meanKept:['Energy kept','%',t=>t.meanKept*100,0],count:['Bounces','',t=>t.count,0],first:['First bounce','cm',t=>t.bounces?.[0]?.height*100,0],contact:['Floor touch','ms',t=>t.meanContact*1000,1],meanE:['Bounciness','',t=>t.meanE,2]},
   cols:['count','meanKept','contact'],
   questions:['Does the floor change how much a ball bounces?','Does every bounce lose the same share of energy?','Does a higher drop change the bounciness?'],
   story:t=>`The ball bounced ${many(t.count,'time')}.`+(t.count?` Each bounce kept about ${fix(t.meanKept*100,0)}% of its height, so ${fix((1-t.meanKept)*100,0)}% of the energy became sound, heat and squish. It touched the floor for about ${fix((t.meanContact||0)*1000,0)} ms each time.`:'')},
  toss:{name:'Toss',emoji:'🚀',color:'#2ed1a2',handler:'throw',stage:'throw',voice:'Toss the ball straight up, then catch it.',
   steps:[['🤲','Hold'],['⬆️','Toss up'],['🤲','Catch']],
   science:'Up takes exactly as long as down, so the time in the air tells how high the ball went.',
   formula:['height = g × hang time² ÷ 8','time up = time down'],
   guess:{icon:'⏱️',ask:'How long in the air?',unit:'s',options:[.3,.5,.7,1],digits:1,value:t=>t.hangtime},
   results:t=>[
    {label:'Hang time',value:fix(t.hangtime,3),unit:'s',...M('Counted 800 times a second while the ball was in the air.')},
    {label:'Height',value:fix(t.height*100,0),unit:'cm',...W('From hang time: g × time² ÷ 8. Exact if you catch it where you let go.')},
    {label:'Spin in the air',value:fix(t.meanRPM,0),unit:'RPM',...M('The gyro inside the ball.')},
    {label:'Turns in the air',value:fix(t.airTurns,1),unit:'',...M('Counted by the gyro while it flew.')}],
   fun:t=>PLANETS.map(([icon,name,g])=>{const k=G/g;return {icon,text:`On ${name==='Moon'?'the Moon':name}: ${fix(t.hangtime*k,1)} s up, ${fix(t.height*k*100,0)} cm high`};}),
   records:[{id:'toss-hang',label:'Longest hang time',unit:'s',digits:3,value:t=>t.hangtime,better:'high'}],
   metrics:{hangtime:['Hang time','s',t=>t.hangtime,3],height:['Height','cm',t=>t.height*100,0],spin:['Spin in the air','RPM',t=>t.meanRPM,0]},
   cols:['hangtime','height','spin'],
   questions:['Does a higher toss stay in the air longer?','Is the time going up the same as coming down?','Can I toss it the same height every time?'],
   story:t=>`The ball was in the air for ${fix(t.hangtime,3)} seconds: ${fix(t.hangtime/2,3)} s up and the same back down. That means it rose about ${fix(t.height*100,0)} cm, as long as I caught it where I let go.`},
  spin:{name:'Spin',emoji:'🌀',color:'#9b7bff',handler:'spin',stage:'spin',voice:'Spin the ball like a top on a table.',
   steps:[['🫳','On a table'],['👆','Twist'],['🌀','Spin!']],
   science:'The gyroscope inside the ball measures how fast it turns. Friction slowly steals the spin.',
   formula:['RPM = turns every minute','turns a second = RPM ÷ 60'],
   guess:{icon:'🌀',ask:'How fast? (RPM)',unit:'RPM',options:[60,150,300,500],digits:0,value:t=>t.peakRPM},
   results:t=>[
    {label:'Top spin',value:(t.saturated?'≥ ':'')+fix(t.peakRPM,0),unit:'RPM',...M(t.saturated?'Faster than the sensor can count (about 755 RPM), so at least this.':'Read from the gyro.')},
    {label:'Turns',value:fix(t.turns,1),unit:'',...M('Counted by the gyro.')},
    {label:'Spin time',value:fix(t.duration,1),unit:'s',...M('From start until it stopped.')},
    {label:'Average',value:fix(t.averageRPM,0),unit:'RPM',...M('Average of the gyro readings.')}],
   fun:t=>[{icon:'⚡',text:`${fix(t.peakRPM/60,1)} turns every second`},{icon:'💿',text:`${fix(t.peakRPM/(100/3),1)}× a record player (33⅓ RPM)`},{icon:'🌍',text:`Earth turns once a day. Your ball turned ${fix(t.turns,0)} times in ${fix(t.duration,0)} s!`}],
   records:[{id:'spin-rpm',label:'Fastest spin',unit:'RPM',digits:0,value:t=>t.peakRPM,better:'high'},{id:'spin-turns',label:'Most turns',unit:'',digits:1,value:t=>t.turns,better:'high'}],
   metrics:{peakRPM:['Top spin','RPM',t=>t.peakRPM,0],turns:['Turns','',t=>t.turns,1],duration:['Spin time','s',t=>t.duration,1],averageRPM:['Average spin','RPM',t=>t.averageRPM,0]},
   cols:['peakRPM','turns','duration'],
   questions:['Does a ball spin longer on a smooth table?','Does a faster start mean a longer spin?','How fast can I spin the ball?'],
   story:t=>`The ball reached ${t.saturated?'at least ':''}${fix(t.peakRPM,0)} RPM, which is ${fix(t.peakRPM/60,1)} turns every second. It spun for ${fix(t.duration,1)} seconds and turned ${fix(t.turns,1)} times before friction stopped it.`},
  swing:{name:'Swing',emoji:'🕰️',color:'#3bb5ff',handler:'swing',stage:'swing',voice:'Put the ball in a sock and let it swing.',
   steps:[['🧦','Ball in a sock'],['🧵','Hold the string'],['↔️','Swing']],
   science:'A pendulum’s swing time depends only on its length and gravity, not on how heavy it is.',
   formula:['swing time = 2π × √(length ÷ g)','g = 4π² × length ÷ swing time²'],
   guess:{icon:'⏱️',ask:'One swing takes…',unit:'s',options:[.8,1.2,1.6,2],digits:1,value:t=>t.period},
   results:t=>[
    {label:'One swing',value:fix(t.period,2),unit:'s',...M('Timed from the swing turning around, there and back.')},
    {label:'Swings',value:String(t.swings),unit:'',...M('Counted there and back.')},
    ...(t.gravity?[{label:'Your gravity',value:fix(t.gravity,2),unit:'m/s²',...W('From your string length and the swing time. Earth: 9.81.')}]:[])],
   fun:t=>[{icon:'📏',text:`For ${fix(t.length*100,0)} cm, physics says ${fix(2*Math.PI*Math.sqrt(t.length/G),2)} s`},{icon:'🕰️',text:'A pendulum about 1 m long takes 2 s. Big clocks use that to keep time!'}],
   records:[{id:'swing-count',label:'Most swings',unit:'',digits:0,value:t=>t.swings,better:'high'}],
   metrics:{period:['One swing','s',t=>t.period,2],swings:['Swings','',t=>t.swings,0],gravity:['Gravity','m/s²',t=>t.gravity,2],length:['Length','cm',t=>t.length*100,0]},
   cols:['period','swings','gravity'],
   questions:['Does a longer string swing more slowly?','Can a pendulum measure gravity?','Does a bigger swing take longer?'],
   story:t=>`With a ${fix(t.length*100,0)} cm string, each swing there and back took ${fix(t.period,2)} seconds, over ${many(t.swings,'swing')}.`+(t.gravity?` That works out to gravity of ${fix(t.gravity,2)} m/s² (Earth: 9.81).`:'')},
  shake:{name:'Shake',emoji:'🎵',color:'#ff5fa2',handler:'shake',stage:'shake',voice:'Shake the ball back and forth, super fast!',
   steps:[['✊','Hold tight'],['↔️','Shake shake'],['✋','Stop']],
   science:'Each shake pushes the ball one way, then pulls it back. The ball times every turnaround.',
   formula:['shakes a second = shakes ÷ time','shakes a minute = shakes a second × 60'],
   guess:{icon:'🎵',ask:'Shakes every second?',unit:'',options:[2,4,6,8],digits:0,value:t=>t.rate},
   results:t=>[
    {label:'Shakes a second',value:fix(t.rate,1),unit:'',...M('Timed from every turnaround of the shake.')},
    {label:'Shakes',value:String(t.shakes),unit:'',...M('Back and forth counts as one.')},
    {label:'A minute',value:fix(t.perMinute,0),unit:'',...W('Shakes a second × 60.')},
    {label:'Steady beat',value:fix(t.steadiness*100,0),unit:'%',...M('How even your shakes were. 100% = a perfect drummer.')},
    {label:'Top push',value:(t.peakClipped?'≥ ':'')+fix(t.peakG,1),unit:'g',...M('The biggest reading while you shook.')}],
   fun:t=>[{icon:'🥁',text:`${fix(t.perMinute,0)} shakes a minute. Most pop songs are about 100 to 130 beats a minute.`},{icon:'💪',text:`Top push: ${fix(t.peakG,1)} times the pull of gravity`}],
   records:[{id:'shake-rate',label:'Fastest shake',unit:'per s',digits:1,value:t=>t.rate,better:'high'},{id:'shake-steady',label:'Steadiest beat',unit:'%',digits:0,value:t=>t.steadiness*100,better:'high'}],
   metrics:{rate:['Shakes a second','',t=>t.rate,2],shakes:['Shakes','',t=>t.shakes,0],steady:['Steady beat','%',t=>t.steadiness*100,0],peak:['Top push','g',t=>t.peakG,1]},
   cols:['rate','shakes','steady'],
   questions:['Can I shake faster with practice?','Is my left hand as fast as my right?','Does shaking faster make a harder push?'],
   story:t=>`I shook the ball ${many(t.shakes,'time')} in ${fix(t.duration,1)} seconds: ${fix(t.rate,1)} shakes every second, or ${fix(t.perMinute,0)} a minute. My beat was ${fix(t.steadiness*100,0)}% steady.`},
  catch:{name:'Soft catch',emoji:'🥚',color:'#8bd450',handler:'throw',stage:'throw',voice:'Toss it up and catch it softly, like an egg.',
   steps:[['⬆️','Toss'],['🤲','Catch'],['🥚','Gently!']],
   science:'Catching slowly, with your hands moving down, spreads the stop over more time, so the hit is smaller.',
   formula:['1 g = standing still','smaller g = softer catch'],
   guess:{icon:'🥚',ask:'How hard will you catch? (g)',unit:'g',options:[1.5,2,3,5],digits:1,value:t=>t.catchG},
   results:t=>[
    {label:'Catch hit',value:(t.catchClipped?'≥ ':'')+fix(t.catchG,2),unit:'g',...M('The biggest reading as you caught it.')},
    {label:'Egg safe?',value:t.catchG<=2?'Yes!':'Splat',unit:'',...M('Soft-hands goal: under 2 g.')},
    {label:'Hang time',value:fix(t.hangtime,3),unit:'s',...M('Counted 800 times a second.')},
    {label:'Height',value:fix(t.height*100,0),unit:'cm',...W('From hang time: g × time² ÷ 8.')}],
   fun:t=>[{icon:'🧍',text:'1 g is what you feel standing still'},{icon:'🚀',text:`Astronauts feel about 3 g at liftoff. Your catch: ${fix(t.catchG,1)} g`}],
   records:[{id:'catch-soft',label:'Softest catch',unit:'g',digits:2,value:t=>t.catchG,better:'low'}],
   metrics:{catchG:['Catch hit','g',t=>t.catchG,2],hangtime:['Hang time','s',t=>t.hangtime,3],height:['Height','cm',t=>t.height*100,0]},
   cols:['catchG','hangtime','height'],
   questions:['Do soft hands make a smaller hit?','Is a higher toss harder to catch softly?','Who in my family has the softest hands?'],
   story:t=>`I tossed the ball ${fix(t.height*100,0)} cm up and caught it with a hit of ${fix(t.catchG,2)} g. ${t.catchG<=2?'Soft enough to save an egg!':'Not soft enough to save an egg yet.'}`},
  quake:{name:'Quake',emoji:'🦖',color:'#ff4d4d',handler:'quake',stage:'quake',voice:'Set the ball on a table. Then tap and stomp!',
   steps:[['🫳','Ball on a table'],['🤫','Quiet first'],['🦶','Tap and stomp']],
   science:'The resting ball is a seismograph. It feels tiny shakes of the table, in thousandths of a g (mg).',
   formula:['1000 mg = 1 g','quake size = how far the reading wobbles'],
   guess:{icon:'🦖',ask:'How many monsters?',unit:'',options:[2,4,6,8],digits:0,value:t=>t.count},
   results:t=>[
    {label:'Monsters',value:String(t.count),unit:'',...M('Each wobble above the quake line.')},
    {label:'Biggest quake',value:fix(t.biggest,0),unit:'mg',...M('The biggest wobble in the reading.')},
    {label:'Quiet table',value:fix(t.noise,1),unit:'mg',...M('How still the table was before you started.')}],
   fun:t=>{const list=TIERS.map(([min,id,icon,name])=>[icon,name,t.monsters.filter(m=>m.tier===id).length]).filter(x=>x[2]);return [...list.map(([icon,name,n])=>({icon,text:`${n} × ${name}`})),{icon:'🌍',text:'1000 mg is the whole pull of the Earth'}];},
   records:[{id:'quake-big',label:'Biggest quake',unit:'mg',digits:0,value:t=>t.biggest,better:'high'},{id:'quake-count',label:'Most monsters',unit:'',digits:0,value:t=>t.count,better:'high'}],
   metrics:{count:['Monsters','',t=>t.count,0],biggest:['Biggest quake','mg',t=>t.biggest,0],noise:['Quiet table','mg',t=>t.noise,1]},
   cols:['count','biggest','noise'],
   questions:['Which is bigger: a tap or a stomp?','Does a quake get smaller farther from the ball?','Which table in my house is quietest?'],
   story:t=>`The table was quiet at ${fix(t.noise,1)} mg. In ${fix(t.duration,0)} seconds the ball found ${many(t.count,'quake')}; the biggest was ${fix(t.biggest,0)} mg.`},
  explore:{name:'Sensors',emoji:'🔬',color:'#5a6bff',handler:'explore',stage:null,voice:'Move the ball any way you like.',
   steps:[['🤚','Move it'],['📈','Watch the lines'],['⏺️','Record']],
   science:'The ball measures push on three sides (X, Y, Z) and turning on three sides, 800 times a second.',
   formula:['g-force = √(X² + Y² + Z²) ÷ 9.81','RPM = turning in °/s ÷ 6']}
 };
 const TIERS=[[600,'trex','🦖','T. rex'],[200,'elephant','🐘','Elephant'],[60,'dog','🐶','Dog'],[20,'mouse','🐭','Mouse'],[0,'bug','🐛','Bug']];
 const ORDER=Object.keys(STATIONS),KINDS=ORDER.filter(k=>k!=='explore');
  const CH=Object.fromEntries(C.CHANNELS.map(c=>[c.id,c]));
 const GROUPS=[{id:'accel',name:'Push',ids:['ax','ay','az']},{id:'gforce',name:'G-force',ids:['gforce']},{id:'gyro',name:'Turning',ids:['gx','gy','gz']},{id:'rpm',name:'Spin',ids:['rpm']},{id:'turns',name:'Turns',ids:['turns']}];
 const OVERLAY=['#bafb45','#67d9ff','#ffd166','#c792ff','#ff9f5a','#ff6fae'];

 // ---------- Saved notebook ----------
 const prefs={v:4,dropHeightCm:saved.dropHeightCm??older.dropHeightCm??'',swingLengthCm:saved.swingLengthCm||older.swingLengthCm||60,
  explore:Array.isArray(saved.explore)?saved.explore.filter(id=>CH[id]):['gforce','rpm'],rate:saved.rate||100,slow:[.25,.5,1].includes(saved.slow)?saved.slow:.5,
  condition:obj(saved.condition),metric:obj(saved.metric),fair:obj(saved.fair??older.fair),records:obj(saved.records),stars:obj(saved.stars)};
 const trials=Object.fromEntries(KINDS.map(k=>[k,Array.isArray(saved.trials?.[k])?saved.trials[k].slice(-24):[]]));
 function persist(){
  const lite={};for(const k of KINDS)lite[k]=trials[k].map(({trace,crosses,guess,...rest})=>rest);
  try{localStorage.setItem(storeKey,JSON.stringify({...prefs,trials:lite}));}catch{}
 }

 // ---------- State ----------
 // phase: 'test' while waiting or moving, 'result' after a run until the
 // ball moves again. A guess is optional and never blocks a test.
 let screen='drop',phase='test',guess=null,guessOpen=false,lastBallAt=-1e9,lastMotionAt=0,liveG=1,sample=null,sampleClock=0,recording=null,paperMode='report',notebookOpen=false;
 const captured=Object.fromEntries(ORDER.map(k=>[k,null]));
 const compare=Object.fromEntries(KINDS.map(k=>[k,new Set()]));
 const events=[];
 const handlers={
  drop:C.createDrop({onResult:r=>addTrial('drop',r)}),
  bounce:C.createBounce({onResult:r=>addTrial('bounce',r)}),
  throw:C.createThrow({onResult:r=>addTrial(screen==='catch'?'catch':'toss',r)}),
  spin:C.createSpin({onResult:r=>addTrial('spin',r)}),
  swing:C.createSwing({onResult:r=>addTrial('swing',r),length:prefs.swingLengthCm/100}),
  shake:C.createShake({onResult:r=>addTrial('shake',r)}),
  quake:C.createQuake({onResult:r=>addTrial('quake',r)}),
  explore:C.createExplorer({onEvent:e=>{events.unshift({...e,source:sample?'sample':'ball'});if(events.length>30)events.pop();dirty=true;}})
 };
 const st=()=>STATIONS[screen];
 const handlerOf=()=>handlers[st().handler];
 function moving(){
  const h=handlerOf();
  return !!(h&&(h.falling||h.bouncing||h.flying||h.spinning||h.shaking||h.swinging||(screen==='quake'&&h.running)))||!!recording;
 }
 function feed(a,g,dt){
  liveG=C.mag(a)/G;
  const rpm=C.rpmOf(g);if(Math.abs(liveG-1)>.15||rpm>20)lastMotionAt=performance.now();
  const h=handlerOf();if(!h)return;
  const kind=st().handler;
  if(kind==='drop'||kind==='bounce'||kind==='shake')h.push(a,dt);
  else if(kind==='spin')h.push(g,dt);
  else h.push(a,g,dt);
  if(phase==='result'&&moving()){phase='test';view='live';dirty=true;structure=true;}
 }

 // ---------- Runs, guesses and records ----------
 function scoreGuess(kind,t){
  const gs=STATIONS[kind].guess;if(!gs||guess==null)return null;
  const actual=gs.value(t);if(!Number.isFinite(actual))return null;
  const off=Math.abs(actual-guess)/Math.max(Math.abs(actual),1e-6);
  return {guess,actual,grade:off<=.13?'bullseye':off<=.3?'close':'try'};
 }
 function addTrial(kind,r){
  const list=trials[kind];if(!list)return;
  const n=(list.at(-1)?.n||0)+1,src=sample?'sample':'ball';
  const trial={...r,n,source:src,at:Date.now(),label:(prefs.condition[kind]||'').trim().slice(0,30)};
  if(kind==='drop'){const h=parseFloat(prefs.dropHeightCm);trial.measuredHeightCm=h>0?h:null;trial.gravity=h>0?C.gravityFromDrop(h/100,r.fallTime):null;}
  const g=kind===screen?scoreGuess(kind,trial):null;trial.guess=g;if(kind===screen)guess=null;
  trial.stars=starsFor(kind,trial);
  if(src==='ball'&&trial.stars>(prefs.stars[kind]||0))prefs.stars[kind]=trial.stars;
  if(kind===screen&&family.n>1&&GOALS[kind]){const G=GOALS[kind],v=G.value(trial),b=(family.best[kind]??={}),p=family.turn;
   if(Number.isFinite(v)&&(b[p]==null||(G.better==='low'?v<b[p]:v>b[p])))b[p]=v;trial.player=p+1;family.turn=(p+1)%family.n;}
  list.push(trial);if(list.length>24)list.shift();
  captured[kind]=trial;compare[kind].clear();if(src==='ball')learnedMoves.add(kind);
  if(kind!==screen){persist();return;}
  phase='result';view='trial';guessOpen=false;syncStage();stage.replay();
  const newRecords=checkRecords(kind,trial);
  celebrate(g,newRecords,src);
  persist();renderAll();
 }
 function checkRecords(kind,trial){
  const out=[];
  for(const r of STATIONS[kind].records||[]){
   const v=r.value(trial);if(!Number.isFinite(v)||v<=0&&r.better==='high')continue;
   const cur=prefs.records[r.id],src=trial.source;
   // A record with the real ball always beats practice data.
   const better=!cur||(src==='ball'&&cur.source!=='ball')||(src===cur.source&&(r.better==='high'?v>cur.value:v<cur.value));
   if(better&&!(src==='sample'&&cur?.source==='ball')){prefs.records[r.id]={value:v,source:src,at:Date.now()};out.push({...r,v,src});}
  }
  return out;
 }
 function celebrate(g,newRecords,src){
  let line=g?LINES[g.grade]:LINES.measured;
  if(newRecords.length&&src==='ball')line=LINES.record;
  const t=captured[screen],n=t?.stars||0;
  speak(line,3);const say={1:()=>speak(LINES.star1,2),2:()=>speak(LINES.star2,2),3:()=>speak(LINES.star3,2)}[n];if(say)setTimeout(say,2300);
  if(family.n>1)setTimeout(()=>speak(LINES.next,2),n?4200:2300);
  chime(g?.grade==='bullseye'?'star':'trial');
  newRecords.forEach((r,i)=>setTimeout(()=>toast(r.src==='sample'?'Practice best':'New best',r.label+': '+fix(r.v,r.digits)+(r.unit?' '+r.unit:'')),500+i*2700));
 }

 // ---------- Sound effects: tiny synthesized cues, silent when muted ----------
 let audio=null;
 function chime(kind){
  if(window.BallZMasterSound?.muted||document.hidden)return;
  try{
   const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
   if(!navigator.userActivation?.hasBeenActive&&!audio)return;
   audio=audio||new AC();if(audio.state==='suspended')audio.resume().catch(()=>{});
   const notes={trial:[[784,0],[1175,.08]],star:[[659,0],[880,.09],[1319,.18],[1760,.27]],tick:[[1400,0]],land:[[220,0]],pop:[[520,0],[780,.05]]}[kind]||[[880,0]];
   const t0=audio.currentTime;
   for(const [f,d] of notes){const o=audio.createOscillator(),gn=audio.createGain();o.type=kind==='land'?'triangle':'sine';o.frequency.value=f;
    const len=kind==='tick'?.05:kind==='star'?.22:.16,lvl=kind==='tick'?.04:.08;
    gn.gain.setValueAtTime(0,t0+d);gn.gain.linearRampToValueAtTime(lvl,t0+d+.01);gn.gain.exponentialRampToValueAtTime(.0001,t0+d+len);
    o.connect(gn).connect(audio.destination);o.start(t0+d);o.stop(t0+d+len+.02);}
  }catch{}
 }
 // Notes take turns so two never cover each other.
 let toastQueue=[],toastBusy=false;
 function toast(title,text){toastQueue.push([title,text]);if(!toastBusy)nextToast();}
 function nextToast(){
  const item=toastQueue.shift();if(!item){toastBusy=false;return;}
  toastBusy=true;const [title,text]=item,shell=$('.sci-shell');
  if(!shell){toastQueue=[];toastBusy=false;return;}
  const t=el('div','sci-toast');t.setAttribute('role','status');
  t.innerHTML=`<small>${esc(title)}</small><strong>${esc(text)}</strong>`;
  shell.append(t);
  setTimeout(()=>t.classList.add('is-out'),2200);setTimeout(()=>{t.remove();nextToast();},2600);
 }

 // ---------- Markup ----------
 section.innerHTML=`<div class="sci-shell">
  <header class="sci-top">
   <button type="button" class="sci-btn" data-sci-home><span aria-hidden="true">‹</span> Home<small class="sci-ball-hint" data-sci-ball-hint hidden aria-hidden="true"></small></button>
   <button type="button" class="sci-btn sci-back-pick" data-sci-experiments><span aria-hidden="true">‹</span> Experiments</button>
   <h1 class="sci-brand">Science <b>Lab</b></h1>
   <div class="sci-top-right">
    <button type="button" class="sci-btn sci-players" data-sci-players aria-label="Players"><span data-sci-players-n>1 player</span></button>
    <button type="button" class="sci-chip sci-source" data-sci-source-btn><i aria-hidden="true"></i><span data-sci-source>No ball</span></button>
    <button type="button" class="sci-btn" data-sci-notebook-open aria-label="Lab notebook"><span aria-hidden="true">📓</span> <span class="sci-hide-sm">Notebook</span> <b class="sci-count" data-sci-count>0</b></button>
   </div>
  </header>
  <h2 class="sci-pick-title">Pick an experiment</h2>
  <nav class="sci-bench" aria-label="Experiments">${ORDER.map(id=>{const s=STATIONS[id];return `<button type="button" class="sci-tool" data-sci-go="${id}" aria-pressed="false"><img class="sci-tool-art" src="science/art/${id}.webp?v=1" alt="" loading="lazy" decoding="async"><span class="sci-tool-name">${esc(s.name)}</span><span class="sci-tool-stars" data-sci-card-stars="${id}"></span></button>`;}).join('')}</nav>
  <div class="sci-bench-main">
   <section class="sci-panel sci-readout" aria-live="polite">
    <div class="sci-goal" data-sci-goal></div>
    <div class="sci-family" data-sci-family hidden></div>
    <div class="sci-read-head"><span class="sci-read-label" data-sci-read-label></span><span class="sci-tag" data-sci-read-tag hidden></span><span class="sci-pretend" data-sci-pretend hidden>Pretend data</span><span class="sci-myguess" data-sci-myguess hidden></span></div>
    <div class="sci-read-num"><strong data-sci-read-value>–</strong><small data-sci-read-unit></small></div>
    <p class="sci-status" data-sci-status></p>
    <div class="sci-result" data-sci-result hidden></div>
    <div class="sci-graphs" data-sci-graphs></div>
   </section>
   <section class="sci-side">
    <figure class="sci-panel sci-screen" data-sci-screen><canvas data-sci-stage role="img" aria-label="Picture of the experiment"></canvas>
     <div class="sci-screen-bar"><button type="button" class="sci-mini" data-sci-replay aria-label="Replay">↺</button><div class="sci-seg" role="group" aria-label="Replay speed">${[[.25,'¼×'],[.5,'½×'],[1,'1×']].map(([v,l])=>`<button type="button" class="sci-mini" data-sci-slow="${v}" aria-label="${v===1?'Normal speed':v===.5?'Half speed':'Quarter speed'}">${l}</button>`).join('')}</div></div>
    </figure>
    <div class="sci-panel sci-channels" data-sci-channels hidden></div>
    <div class="sci-actions">
     <button type="button" class="sci-btn sci-go" data-sci-sample>▶ Practice</button>
     <button type="button" class="sci-btn sci-go" data-sci-quake-start hidden>Start</button>
     <button type="button" class="sci-btn sci-go" data-sci-record hidden>⏺ Record</button>
     <button type="button" class="sci-btn" data-sci-finish hidden>✋ Done</button>
     <button type="button" class="sci-btn sci-icon" data-sci-guess-open aria-label="Guess first" title="Guess first">🎯</button>
     <button type="button" class="sci-btn sci-icon" data-sci-hear aria-label="Hear what to do" title="Hear what to do">🔊</button>
    </div>
    <div class="sci-panel sci-guess" data-sci-guess hidden></div>
    <details class="sci-setup" data-sci-setup><summary>⚙ Set up</summary><div data-sci-settings></div></details>
   </section>
  </div>
  <div class="sci-notebook" data-sci-notebook hidden role="dialog" aria-modal="true" aria-label="Lab notebook">
   <div class="sci-notebook-card">
    <header class="sci-nb-head"><h2>📓 Lab notebook</h2><button type="button" class="sci-btn" data-sci-notebook-close>Close</button></header>
    <nav class="sci-nb-tabs" aria-label="Experiment">${ORDER.map(id=>`<button type="button" class="sci-chip" data-sci-go="${id}" aria-pressed="false"><span aria-hidden="true">${STATIONS[id].emoji}</span> ${esc(STATIONS[id].name)}</button>`).join('')}</nav>
    <div class="sci-nb-body">
     <div class="sci-nb-graphs" data-sci-nb-graphs></div>
     <div data-sci-trials></div>
     <section class="sci-compare" data-sci-compare hidden></section>
     <div class="sci-nb-grid">
      <section class="sci-nb-box" data-sci-best></section>
      <section class="sci-nb-box"><h3>How it works</h3><p data-sci-science></p><ul class="sci-formula" data-sci-formula></ul></section>
     </div>
     <div class="sci-nb-actions"><button type="button" class="sci-btn" data-sci-csv>⬇ Download data</button><button type="button" class="sci-btn" data-sci-report>📄 Lab report</button><button type="button" class="sci-btn" data-sci-fair>📋 Science fair</button></div>
    </div>
   </div>
  </div>
  <p class="sci-ball-keys" data-sci-ball-keys hidden aria-hidden="true"></p>
  <div class="sci-keybar" data-sci-keybar aria-hidden="true"></div>
  <div class="sci-report" data-sci-report-view hidden role="dialog" aria-modal="true" aria-label="Lab report">
   <div class="sci-report-bar"><button type="button" class="sci-btn" data-sci-report-close>‹ Back</button><span class="sci-spacer"></span><button type="button" class="sci-btn" data-sci-report-csv>⬇ Data</button><button type="button" class="sci-btn" data-sci-print>🖨 Print or save PDF</button></div>
   <article class="sci-paper" data-sci-paper></article>
  </div>
 </div>`;

 // ---------- Stage ----------
 const stage=Stage.create($('[data-sci-stage]'));stage.slow=prefs.slow;
 stage.onTick=key=>{if(key==='land'||key==='catch')chime('land');else if(key[0]==='q')chime('pop');else chime('tick');};
 let fallAt=0,view='live';
 stage.setLive(()=>{
  const s=st();if(!s)return {};
  const now=performance.now(),demo=!sample&&phase!=='result'&&now-lastMotionAt>1500&&!(s.handler==='quake'&&handlers.quake.running);
  const k=s.handler;
  if(k==='drop'){const d=handlers.drop;if(d.falling&&!fallAt)fallAt=now;if(!d.falling)fallAt=0;return {demo:demo&&!d.falling,falling:d.falling,fallFor:fallAt?(now-fallAt)/1000:0,label:d.falling?'Falling':d.still?'Ready':'Hold still'};}
  if(k==='bounce'){const b=handlers.bounce;return {demo:demo&&!b.bouncing,label:b.bouncing?many(b.count,'bounce'):'Ready'};}
  if(k==='throw')return {demo:demo&&!handlers.throw.flying,label:handlers.throw.flying?'In the air':'Ready'};
  if(k==='spin')return {demo:demo&&!handlers.spin.spinning,rpm:handlers.spin.live.rpm.v.at(-1)||0,label:handlers.spin.spinning?'Spinning':'Ready'};
  if(k==='swing')return {demo:demo&&!handlers.swing.swinging,omega:handlers.swing.signedRate,length:handlers.swing.length};
  if(k==='shake'){const sh=handlers.shake;return {demo:demo&&!sh.shaking,p:sh.live.shake.v.at(-1)||0,count:sh.count,rate:sh.live.rate,label:sh.shaking?'Shaking':'Ready'};}
  if(k==='quake'){const q=handlers.quake,snap=q.live.mg.snapshot();return {demo:demo&&!q.running,time:snap.t,mg:snap.v,events:q.events,threshold:q.threshold,timeLeft:q.hunting?Math.max(0,q.seconds-q.elapsed):null,label:q.calming?'Measuring the quiet':q.hunting?many(q.found,'monster'):'Ready'};}
  return {};
 });
 function stageTrial(){
  const t=captured[screen];if(view!=='trial'||!t)return null;
  return t.trace||t.hangtime||t.fallTime?t:null;
 }
 function syncStage(){
  const s=st(),scr=$('[data-sci-screen]');
  if(!s.stage){scr.hidden=true;return;}
  scr.hidden=false;stage.show(s.stage,stageTrial(),{replay:false});
 }

 // ---------- Move card ----------
 // With Ball2 connected, an experiment's move shows on a big card over the
 // picture until the first real run of this visit, then as a small chip.
 // It steps aside while the ball moves, so the experiment can be watched.
 const MOVES={drop:{verb:'Drop',line:'Hold still, then let go',gesture:'drop'},bounce:{verb:'Drop',line:'Let it bounce',gesture:'bounce'},
  toss:{verb:'Toss',line:'Straight up, then catch',gesture:'toss-plain',tone:'spin'},catch:{verb:'Toss',line:'Catch it softly',gesture:'toss-plain',tone:'spin'},
  spin:{verb:'Spin',line:'Like a top',gesture:'twist-only',tone:'spin'},shake:{verb:'Shake',line:'Back and forth',gesture:'shake',tone:'shake'}};
 const learnedMoves=new Set();let moveCard=null;
 function paintMoveCard(){
  const screenEl=$('[data-sci-screen]'),canvas=$('[data-sci-stage]');
  if(!moveCard&&window.BallZMoveCard?.create&&screenEl)moveCard=window.BallZMoveCard.create({host:screenEl});
  const c=moveCard,move=MOVES[screen];if(!c)return;
  const show=active&&!picking&&!section.hidden&&!sample&&!notebookOpen&&!!move&&phase==='test'&&['ball','idle'].includes(sourceState())&&!moving();
  if(!show){c.hide();canvas.dataset.bzLearning='false';return}
  const big=!learnedMoves.has(screen);
  c.show({verb:move.verb,line:big?move.line:'',gesture:move.gesture,size:big?'big':'chip',tone:move.tone||'go'});
  canvas.dataset.bzLearning=String(big);
 }

 // ---------- Ball or practice data ----------
 function ballReady(){try{return typeof calDone!=='undefined'&&!!calDone;}catch{return false;}}
 function sourceState(){
  if(sample)return 'sample';
  if(performance.now()-lastBallAt<1200)return 'ball';
  return ballReady()?'idle':'none';
 }
 function paintSource(){
  const s=sourceState(),pill=$('.sci-source');if(pill.dataset.state===s)return;pill.dataset.state=s;
  $('[data-sci-source]').textContent={sample:'Practice',ball:'Ball live',idle:'Ball ready',none:'Connect ball'}[s];
 }

 // ---------- The big reading ----------
 // While waiting or moving: the live value. After a run: the run's main
 // result, marked measured or worked out.
 function liveRead(){
  const k=st().handler,h=handlerOf(),gRead={label:'Pull on the ball',value:fix(liveG,2),unit:'g'};
  if(sourceState()==='none'&&!sample)return {label:{spin:'Spin',quake:'Wobble'}[k]||(screen==='explore'?'G-force':'Pull on the ball'),value:'–',unit:''};
  if(screen==='explore'){const v=handlers.explore.live.gforce?.v?.at(-1);return {label:'G-force',value:fix(Number.isFinite(v)?v:liveG,2),unit:'g'};}
  if(k==='bounce'&&h.bouncing)return {label:'Bounces',value:String(h.count),unit:''};
  if(k==='spin')return {label:'Spin',value:fix(h.live.rpm.v.at(-1)||0,0),unit:'RPM'};
  if(k==='swing'&&h.swinging)return {label:'Swings',value:String(h.swingCount),unit:''};
  if(k==='shake'&&h.shaking)return {label:'Shakes a second',value:fix(h.live.rate||0,1),unit:''};
  if(k==='quake'){const v=h.live.mg.v.at(-1);return {label:h.hunting?many(h.found,'monster')+' found':'Wobble',value:fix(Number.isFinite(v)?v:0,1),unit:'mg'};}
  return gRead;
 }
 function resultRead(){
  const t=captured[screen],s=st();if(phase!=='result'||!t||!s.results)return null;
  const list=s.results(t);return {hero:list[0],rest:list.slice(1,4),t};
 }
 const tagText=r=>r.kind==='measured'?'Measured':'Worked out';
 function resultHTML(r){
  const s=st(),t=r.t,g=t.guess,gs=s.guess;
  const verdict=g&&gs?`<p class="sci-verdict" data-grade="${g.grade}">${{bullseye:'🎯 Bullseye!',close:'So close!',try:'Nice try!'}[g.grade]} <span>You guessed ${fix(g.guess,gs.digits)}${gs.unit?' '+esc(gs.unit):''}</span></p>`:'';
  const fun=(s.fun?s.fun(t):[]).slice(0,family.n>1?1:s.handler==='quake'?2:3);
  const won=GOALS[screen]?`<div class="sci-won" data-stars="${t.stars||0}">${starRow(t.stars||0)}<span>${t.source==='sample'?'Practice run: real stars need your ball':(t.stars||0)===3?'Goal done!':'Try again for more stars'}</span></div>`:'';
  return `${won}${verdict}<div class="sci-facts">${r.rest.map(x=>`<div class="sci-fact" title="${esc(x.why)}"><span>${esc(x.label)}</span><strong>${x.value}<small>${esc(x.unit)}</small></strong><em>${tagText(x)}</em></div>`).join('')}</div>
   ${screen==='quake'&&t.monsters.length?`<div class="sci-monsters">${t.monsters.map(m=>`<span title="${fix(m.peak,0)} mg">${(TIERS.find(x=>x[1]===m.tier)||TIERS[4])[2]}<small>${fix(m.peak,0)}</small></span>`).join('')}</div>`:''}
   ${fun.length?`<ul class="sci-fun">${fun.map(f=>`<li><span aria-hidden="true">${f.icon}</span>${esc(f.text)}</li>`).join('')}</ul>`:''}`;
 }

 // ---------- Status line ----------
 function statusText(){
  const s=sourceState();
  if(phase==='result')return 'Saved in your notebook. Go again any time.';
  if(s==='none'&&!sample&&screen!=='quake')return 'Connect your ball, or press Practice.';
  const k=st().handler;
  if(k==='drop'){const d=handlers.drop;return d.falling?'Falling…':d.still?'Ready. Let go!':'Hold it still.';}
  if(k==='bounce'){const b=handlers.bounce;return b.bouncing?'Bouncing…':'Ready. Let go!';}
  if(k==='throw')return handlers.throw.flying?'In the air…':'Ready. Toss it up!';
  if(k==='spin')return handlers.spin.spinning?'Spinning…':'Ready. Spin it!';
  if(k==='swing')return handlers.swing.swinging?'Swinging…':'Ready. Let it swing!';
  if(k==='shake')return handlers.shake.shaking?'Shaking…':'Ready. Shake it!';
  if(k==='quake'){const q=handlers.quake;return q.calming?'Shh… measuring the quiet.':q.hunting?Math.ceil(q.seconds-q.elapsed)+' s left. Tap and stomp!':s==='none'&&!sample?'Connect your ball, or press Practice.':'Set the ball on a table, then press Start.';}
  if(recording)return 'Recording '+fix(handlers.explore.recordedSeconds,1)+' s';
  return 'Move the ball any way you like.';
 }

 // What the 🔊 button says: always one of the recorded lines.
 function bubbleLine(){return guessOpen?LINES.guess:screen==='quake'&&handlers.quake.calming?LINES.quiet:st().voice;}

 // ---------- Guess (optional) ----------
 function guessHTML(){
  const gs=st().guess;if(!gs)return '';
  return `<div class="sci-guess-head"><strong>${esc(gs.ask)}</strong><button type="button" class="sci-mini" data-sci-guess-close aria-label="Close">✕</button></div>
   <div class="sci-guess-options">${gs.options.map(v=>`<button type="button" class="sci-opt" data-sci-guess="${v}" aria-pressed="${guess===v}">${fix(v,gs.digits)}<small>${esc(gs.unit)}</small></button>`).join('')}</div>`;
 }

 // ---------- Graphs ----------
 function trialTag(t){return 'Run '+t.n+(t.label?' · '+t.label:'');}
 function overlayTrials(kind){
  const ids=compare[kind];if(!ids?.size)return null;
  const list=trials[kind].filter(t=>ids.has(t.n)&&t.trace);return list.length?list:null;
 }
 function trialSpecs(kind,list){
  const one=list.length===1,t=list[0],colorOf=(i,c)=>one?c:OVERLAY[i%OVERLAY.length];
  const series=(key,c)=>list.map((x,i)=>({t:x.trace.time,v:x.trace[key],color:colorOf(i,c),label:trialTag(x)}));
  const legend=one?null:list.map((x,i)=>({label:trialTag(x),color:colorOf(i)}));
  if(kind==='drop')return [{title:'What the ball felt',unit:'g',series:series('accel','#bafb45'),include:[0,1.2],legend,shade:one?[[0,t.fallTime]]:[],markers:one?[{t:0,label:'Let go'},{t:t.fallTime,label:'Landed'}]:[]}];
  if(kind==='bounce')return [
   {title:'Height, worked out from the air times',unit:'m',series:series('height','#ff9f5a'),include:[0],legend,markers:one?t.bounces.slice(0,6).map(b=>({t:b.start+b.airtime/2,label:Math.round(b.height*100)+' cm'})):[]},
   {title:'What the ball felt',unit:'g',series:series('accel','#bafb45'),include:[0,1.2],legend,shade:one?[[0,t.fallTime],...t.bounces.map(b=>[b.start,b.start+b.airtime])]:[]}];
  if(kind==='toss'||kind==='catch')return [
   {title:'What the ball felt',unit:'g',series:series('accel','#bafb45'),include:[0,1.2],legend,shade:one?[[0,t.hangtime]]:[],markers:one?[{t:0,label:'Let go'},{t:t.hangtime,label:'Caught'}]:[]},
   {title:'Height, worked out from hang time',unit:'m',series:series('height','#67d9ff'),include:[0],legend,shade:one?[[0,t.hangtime]]:[],markers:one?[{t:t.hangtime/2,label:'Top'}]:[]}];
  if(kind==='spin')return [{title:'Spin speed',unit:'RPM',series:series('rpm','#c792ff'),include:[0],legend},{title:'Turns counted',unit:'turns',series:series('turns','#bafb45'),include:[0],legend}];
  if(kind==='swing')return [{title:'Turning rate',unit:'rad/s',series:series('omega','#67d9ff'),include:[-1,1],legend},{title:'What the ball felt',unit:'g',series:series('accel','#bafb45'),include:[.9,1.2],legend}];
  if(kind==='shake')return [{title:'The shake',unit:'g',series:series('shake','#ff6fae'),include:[-1,1],legend,markers:one&&t.crosses?t.crosses.slice(0,40).map((c,i)=>({t:c,label:i%5===0?String(i):''})):[]}];
  if(kind==='quake')return [{title:'Seismograph',unit:'mg',series:series('mg','#ff6b6b'),include:[0,t.threshold*2],legend,markers:one?t.monsters.map(m=>({t:m.t,label:Math.round(m.peak)+' mg'})):[]}];
  return [];
 }
 function exploreSpecs(trialView){
  const chosen=new Set(prefs.explore),rec=captured.explore;
  return GROUPS.filter(g=>g.ids.some(id=>chosen.has(id))).map(g=>{
   const ids=g.ids.filter(id=>chosen.has(id)),include={accel:[-2,10],gforce:[0,1.2],gyro:[-30,30],rpm:[0,60],turns:[0,1]}[g.id]||[];
   const legend=ids.length>1?ids.map(id=>({label:CH[id].label,color:CH[id].color})):null;
   if(trialView&&rec&&!recording){const ti=rec.rows.map(r=>r[0]);return {title:g.name,unit:CH[ids[0]].unit,legend,include,
    series:ids.map(id=>{const c=rec.columns.indexOf(id);return {t:ti,v:rec.rows.map(r=>r[c]),color:CH[id].color,label:CH[id].label};}),
    markers:rec.events.map(e=>({t:e.time,label:e.type==='flight'?'Air '+fix(e.airtime,2)+' s':'Hit '+(e.clipped?'≥':'')+fix(e.peakG,1)+' g',color:e.type==='flight'?'#bafb45':'#ff6fae'}))};}
   return {title:g.name,unit:CH[ids[0]].unit,legend,include,live:true,series:ids.map(id=>({...handlers.explore.live[id].snapshot(),color:CH[id].color,label:CH[id].label}))};
  });
 }
 function liveSpecs(){
  const k=st().handler,h=handlerOf(),snap=s=>s.snapshot();
  if(screen==='explore')return exploreSpecs(false);
  if(k==='drop'||k==='bounce'||k==='throw')return [{title:'What the ball feels',unit:'g',series:[{...snap(h.live.accel),color:'#bafb45'}],include:[0,1.2],live:true}];
  if(k==='spin')return [{title:'Spin speed',unit:'RPM',series:[{...snap(h.live.rpm),color:'#c792ff'}],include:[0,60],live:true}];
  if(k==='swing')return [{title:'What the ball feels',unit:'g',series:[{...snap(h.live.accel),color:'#bafb45'}],include:[.9,1.2],live:true}];
  if(k==='shake')return [{title:'The shake',unit:'g',series:[{...snap(h.live.shake),color:'#ff6fae'}],include:[-1,1],live:true}];
  if(k==='quake')return [{title:'Seismograph',unit:'mg',series:[{...snap(h.live.mg),color:'#ff6b6b'}],include:[0,20],live:true}];
  return [];
 }
 // The bench shows one graph: live while waiting or moving, the run after.
 function mainSpecs(){
  if(screen==='explore')return exploreSpecs(!recording&&!!captured.explore&&phase==='result').slice(0,2);
  if(phase==='result'&&captured[screen]?.trace)return trialSpecs(screen,[captured[screen]]).slice(0,1);
  return liveSpecs().slice(0,1);
 }
 function notebookSpecs(){
  if(screen==='explore')return captured.explore?exploreSpecs(true):[];
  const list=overlayTrials(screen)||(captured[screen]?.trace?[captured[screen]]:null);
  return list?trialSpecs(screen,list):[];
 }
 function layoutGraphs(box,specs){
  const key=screen+specs.map(s=>s.title+(s.live?'L':'T')+(s.legend||[]).map(l=>l.label).join()).join('|');
  if(key===box.dataset.key)return;box.dataset.key=key;
  box.replaceChildren();box.dataset.count=String(specs.length);
  for(const s of specs){
   const card=el('figure','sci-graph'),cap=el('figcaption'),title=el('span','',s.title);cap.append(title);
   if(s.legend){const lg=el('span','sci-legend');for(const l of s.legend){const k=el('em','',l.label);k.style.setProperty('--c',l.color);lg.append(k);}cap.append(lg);}
   const canvas=el('canvas');canvas.setAttribute('role','img');canvas.setAttribute('aria-label',s.title+' graph, '+s.unit);
   card.append(cap,canvas);box.append(card);
  }
 }
 function renderGraphs(box,specs){
  layoutGraphs(box,specs);
  const canvases=[...box.querySelectorAll('canvas')];
  specs.forEach((s,i)=>{
   const c=canvases[i];if(!c)return;
   const last=s.series.reduce((m,x)=>Math.max(m,x.t.at(-1)??0),0),span=['spin','explore','quake'].includes(screen)?10:screen==='swing'?8:6;
   Graph.render(c,{series:s.series,unit:s.unit,include:s.include,shade:s.shade||[],markers:s.markers||[],theme:'dark',
    range:s.live?[last-span,last]:null,xOffset:s.live?-last:0,
    xLabel:s.live?'seconds ago':'time (s)',empty:s.live?(sourceState()==='none'?'Connect your ball or press Practice':'Waiting for motion…'):'No graph for this run'});
  });
 }
 function drawGraphs(){
  renderGraphs($('[data-sci-graphs]'),mainSpecs());
  if(notebookOpen&&nbDirty){nbDirty=false;renderGraphs($('[data-sci-nb-graphs]'),notebookSpecs());}
 }

 // ---------- Compare runs: averages, spread and error bars ----------
 function metricFor(kind){const keys=Object.keys(STATIONS[kind].metrics||{});const k=prefs.metric[kind];return keys.includes(k)?k:keys[0];}
 function groupsFor(kind,metric){const m=STATIONS[kind].metrics[metric];return C.groupTrials(trials[kind],t=>{const v=m[2](t);return Number.isFinite(v)?v:NaN;}).map(g=>({...g,values:g.trials.map(t=>m[2](t)).filter(Number.isFinite)}));}
 function referenceFor(kind,metric){
  if(metric==='gravity')return [G,'Earth’s gravity 9.81'];
  if(kind==='swing'&&metric==='period'){const L=prefs.swingLengthCm/100;return [2*Math.PI*Math.sqrt(L/G),'Physics says, for '+prefs.swingLengthCm+' cm'];}
  if(kind==='catch'&&metric==='catchG')return [2,'Egg-safe line'];
  return [null,''];
 }
 function metricSelect(kind){const metric=metricFor(kind);return `<select data-sci-metric aria-label="Measure">${Object.entries(STATIONS[kind].metrics).map(([k,v])=>`<option value="${k}" ${k===metric?'selected':''}>${v[0]}</option>`).join('')}</select>`;}
 function compareHTML(){
  if(!trials[screen]||trials[screen].length<2)return '';
  const s=st(),metric=metricFor(screen),m=s.metrics[metric],groups=groupsFor(screen,metric);
  const rows=groups.map(g=>`<tr><td class="sci-run">${esc(g.name)}</td><td>${g.n}</td><td>${fix(g.mean,m[3])}</td><td>${g.n>1?'± '+fix(g.sd,m[3]):'–'}</td></tr>`).join('');
  return `<div class="sci-nb-row"><h3>Compare runs</h3><label class="sci-inline">${metricSelect(screen)}</label></div>
   <div class="sci-compare-body"><canvas data-sci-bars role="img" aria-label="Average ${esc(m[0])} for each run name, with error bars"></canvas>
   <table class="sci-table sci-stats"><thead><tr><th>Name</th><th>Runs</th><th>Average <small>${m[1]}</small></th><th>Spread</th></tr></thead><tbody>${rows}</tbody></table></div>
   <p class="sci-help">Bars are averages. Lines show the spread (± 1 standard deviation). Each dot is one run.</p>`;
 }
 function drawBars(){
  const c=$('[data-sci-bars]');if(!c)return;
  const metric=metricFor(screen),m=st().metrics[metric],[ref,refLabel]=referenceFor(screen,metric);
  Graph.renderBars(c,{groups:groupsFor(screen,metric),unit:m[0]+(m[1]?' ('+m[1]+')':''),reference:ref,referenceLabel:refLabel,theme:'dark'});
 }

 // ---------- Set up ----------
 function settingsHTML(){
  const field=`<label class="sci-field"><span>Name this run <small>like “carpet”</small></span><input type="text" maxlength="30" value="${esc(prefs.condition[screen]||'')}" data-sci-condition aria-label="Name this run"></label>`;
  if(screen==='drop')return `<label class="sci-field"><span>Drop height <small>optional, for gravity</small></span><span class="sci-input"><input type="number" inputmode="decimal" min="5" max="500" step="1" value="${esc(prefs.dropHeightCm)}" data-sci-height aria-label="Drop height in centimetres"><b>cm</b></span></label>${field}`;
  if(screen==='swing')return `<label class="sci-field"><span>String length <small>hand to ball middle</small></span><span class="sci-input"><input type="number" inputmode="decimal" min="10" max="300" step="1" value="${prefs.swingLengthCm}" data-sci-length aria-label="String length in centimetres"><b>cm</b></span></label>${field}`;
  if(screen==='explore')return `<label class="sci-field"><span>Readings a second</span><select data-sci-rate aria-label="Readings a second">${[50,100,200,400,800].map(r=>`<option value="${r}" ${+prefs.rate===r?'selected':''}>${r}</option>`).join('')}</select></label>`;
  return field;
 }
 function channelsHTML(){
  return `<p class="sci-help">Pick the lines to draw</p><div class="sci-chips">${GROUPS.map(g=>`<div class="sci-chip-group"><span>${g.name}</span>${g.ids.map(id=>`<button type="button" class="sci-chip" aria-pressed="${prefs.explore.includes(id)}" data-sci-channel="${id}" style="--c:${CH[id].color}">${CH[id].label}</button>`).join('')}</div>`).join('')}</div>`;
 }

 // ---------- Notebook ----------
 function trialsHTML(){
  if(screen==='explore'){
   const rec=captured.explore;
   const ev=events.slice(0,8).map(e=>`<li><b>${e.type==='flight'?'Air':'Hit'}</b> ${e.type==='flight'?fix(e.airtime,3)+' s':(e.clipped?'≥ ':'')+fix(e.peakG,1)+' g'}</li>`).join('');
   return `<h3>Recording</h3>${rec?`<p class="sci-help">${fix(rec.rows.length/rec.rate,1)} s · ${rec.rows.length.toLocaleString()} rows${rec.source==='sample'?' · pretend data':''}</p>`:'<p class="sci-help">Press Record, move the ball, then press Stop.</p>'}${ev?`<ul class="sci-events">${ev}</ul>`:''}`;
  }
  const list=trials[screen],s=st(),cols=s.cols.map(k=>[k,...s.metrics[k]]);
  if(!list.length)return `<p class="sci-empty">No ${esc(s.name.toLowerCase())} runs yet. Scientists test 3 times, then use the average.</p>`;
  const stats=cols.map(c=>C.summarize(list.map(c[3])));
  const anyCompare=compare[screen].size>0;
  return `<div class="sci-nb-row"><h3>Runs</h3><button type="button" class="sci-link" data-sci-clear>Clear</button></div>
   <div class="sci-table-wrap"><table class="sci-table"><thead><tr><th title="Draw on the graph together">⧉</th><th>#</th><th>Name</th>${cols.map(([,n,u])=>`<th>${n}${u?` <small>${u}</small>`:''}</th>`).join('')}</tr></thead>
   <tbody>${[...list].reverse().map(t=>`<tr data-sci-pick="${t.n}" class="${captured[screen]===t&&!anyCompare?'is-current':''}" tabindex="0"><td><input type="checkbox" data-sci-overlay="${t.n}" ${compare[screen].has(t.n)?'checked':''} ${t.trace?'':'disabled'} aria-label="Draw run ${t.n} on the graph"></td><td>${t.n}${t.source==='sample'?'<sup title="Pretend data">P</sup>':''}</td><td class="sci-run">${esc(t.label||'–')}</td>${cols.map(c=>`<td>${fix(c[3](t),c[4])}</td>`).join('')}</tr>`).join('')}</tbody>
   ${list.length>1?`<tfoot><tr><td></td><td colspan="2">Average</td>${stats.map((v,i)=>`<td>${fix(v.mean,cols[i][4])}</td>`).join('')}</tr><tr class="sci-sd"><td></td><td colspan="2">± spread</td>${stats.map((v,i)=>`<td>${v.n>1?fix(v.sd,cols[i][4]):'–'}</td>`).join('')}</tr></tfoot>`:''}</table></div>
   <p class="sci-help">${anyCompare?'Ticked runs share one graph.':'Tick ⧉ to draw runs together.'}${list.some(t=>t.source==='sample')?' P = pretend data.':''}</p>`;
 }
 function bestHTML(){
  const recs=STATIONS[screen].records||[];
  if(!recs.length)return '<h3>Best</h3><p class="sci-help">Record a run to save it here.</p>';
  return `<h3>Best</h3><div class="sci-best">${recs.map(r=>{const v=prefs.records[r.id];return `<div><span>${esc(r.label)}</span><strong>${v?fix(v.value,r.digits):'–'}<small>${esc(r.unit)}</small></strong><em>${v?v.source==='sample'?'practice':'your ball':'not yet'}</em></div>`;}).join('')}</div>`;
 }
 let nbDirty=true,nbKey='',compareKey='';
 function renderNotebook(){
  if(!notebookOpen)return;
  const s=st();
  $$('.sci-nb-tabs [data-sci-go]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.sciGo===screen)));
  const t=captured[screen],k=screen+'|'+(trials[screen]||[]).map(x=>x.n+':'+x.label).join()+'|'+(t?.n??t?.at??'')+'|'+events.length+'|'+(recording?1:0)+'|'+[...(compare[screen]||[])].join();
  if(k!==nbKey){nbKey=k;nbDirty=true;$('[data-sci-trials]').innerHTML=trialsHTML();$('[data-sci-best]').innerHTML=bestHTML();}
  $('[data-sci-science]').textContent=s.science;
  $('[data-sci-formula]').replaceChildren(...s.formula.map(f=>el('li','',f)));
  const ck=k+'|'+(trials[screen]?metricFor(screen):'')+'|'+prefs.swingLengthCm;
  if(ck!==compareKey){compareKey=ck;const box=$('[data-sci-compare]'),html=screen==='explore'?'':compareHTML();box.hidden=!html;box.innerHTML=html;if(html)drawBars();}
  $('[data-sci-nb-graphs]').hidden=!notebookSpecs().length;
 }
 function openNotebook(){notebookOpen=true;$('[data-sci-notebook]').hidden=false;nbKey='';compareKey='';nbDirty=true;$('[data-sci-nb-graphs]').dataset.key='';renderNotebook();paint(true);$('[data-sci-notebook-close]').focus();}
 function closeNotebook(){notebookOpen=false;$('[data-sci-notebook]').hidden=true;paint(true);}
 const runCount=()=>KINDS.reduce((n,k)=>n+trials[k].length,0);

 // ---------- Render ----------
 let dirty=true,structure=true,tilesAt=0,sideKey='',picking=true;
 function renderAll(){structure=true;dirty=true;paint(true);if(typeof ballNav!=='undefined')paintNavFocus();paintBallHint();}
 function renderStructure(){
  structure=false;
  const s=st(),explore=screen==='explore';
  section.dataset.sciScreen=screen;section.style.setProperty('--sci-tab',s.color);
  section.dataset.sciView=picking?'pick':'bench';
  section.style.setProperty('--sci-art',`url("${new URL(`science/art/${picking?'bg':screen}.webp?v=1`,document.baseURI).href}")`);
  $$('.sci-bench [data-sci-go]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.sciGo===screen)));
  $('[data-sci-count]').textContent=String(runCount());
  paintChallenge();
  const sk=screen+'|'+prefs.rate;
  if(sk!==sideKey){sideKey=sk;$('[data-sci-settings]').innerHTML=settingsHTML();}
  const ch=$('[data-sci-channels]');ch.hidden=!explore;if(explore)ch.innerHTML=channelsHTML();
  const gb=$('[data-sci-guess-open]');gb.hidden=!s.guess;gb.setAttribute('aria-pressed',String(guessOpen||guess!=null));
  const ge=$('[data-sci-guess]');ge.hidden=!guessOpen||!s.guess;if(!ge.hidden)ge.innerHTML=guessHTML();
  const r=resultRead(),re=$('[data-sci-result]');re.hidden=!r;re.innerHTML=r?resultHTML(r):'';
  $('[data-sci-read-tag]').hidden=!r;if(r){$('[data-sci-read-tag]').textContent=tagText(r.hero);$('[data-sci-read-tag]').dataset.kind=r.hero.kind;$('[data-sci-read-tag]').title=r.hero.why;}
  $('[data-sci-pretend]').hidden=!(r?r.t.source==='sample':!!sample);
  section.dataset.sciPhase=r?'result':'test';
  const mg=$('[data-sci-myguess]'),gs=s.guess;mg.hidden=!(gs&&guess!=null&&!r);if(!mg.hidden)mg.textContent='🎯 Your guess: '+fix(guess,gs.digits)+(gs.unit?' '+gs.unit:'');
  const sb=$('[data-sci-sample]');sb.textContent=sample?'■ Stop':'▶ Practice';sb.setAttribute('aria-pressed',String(!!sample));
  $$('[data-sci-slow]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.sciSlow===prefs.slow)));
  $('.sci-screen-bar').hidden=!stageTrial();
  renderNotebook();
 }
 function paintChallenge(){
  $$('[data-sci-card-stars]').forEach(el=>{const k=el.dataset.sciCardStars;el.innerHTML=GOALS[k]?starRow(prefs.stars[k]||0):'';});
  const G=GOALS[screen],ge=$('[data-sci-goal]');
  if(!G)ge.innerHTML='';else{
   const f=x=>fix(x,G.digits)+' '+G.unit,have=prefs.stars[screen]||0;
   ge.innerHTML=`<strong>${esc(G.say)}</strong><ol class="sci-steps">${G.steps.map((x,i)=>`<li class="${i<have?'on':''}">${STAR}<span>${G.better==='low'?'under ':''}${esc(f(x))}</span></li>`).join('')}</ol>`;
  }
  $('[data-sci-players-n]').textContent=family.n+(family.n>1?' players':' player');
  const fe=$('[data-sci-family]');fe.hidden=family.n<2||!G;
  if(!fe.hidden){const b=family.best[screen]||{};
   fe.innerHTML=Array.from({length:family.n},(_,i)=>`<span class="sci-player${i===family.turn?' now':''}" style="--pc:${['#67d9ff','#ff8a95','#bafb45','#ffd24a'][i]}"><b>Player ${i+1}</b><em>${b[i]!=null?esc(fix(b[i],G.digits)+' '+G.unit):i===family.turn?'Your turn':'–'}</em></span>`).join('');}
 }
 function paint(force=false){
  const now=performance.now();paintSource();paintMoveCard();
  if(structure)renderStructure();
  if(force||now-tilesAt>140){tilesAt=now;
   const r=resultRead(),read=r?{label:r.hero.label,value:r.hero.value,unit:r.hero.unit}:liveRead();
   const lv=$('[data-sci-read-label]'),vv=$('[data-sci-read-value]'),uv=$('[data-sci-read-unit]'),se=$('[data-sci-status]');
   if(lv.textContent!==read.label)lv.textContent=read.label;if(vv.textContent!==read.value)vv.textContent=read.value;vv.classList.toggle('is-empty',read.value==='–');if(uv.textContent!==read.unit)uv.textContent=read.unit;
   const txt=statusText();if(se.textContent!==txt)se.textContent=txt;
   $('[data-sci-finish]').hidden=screen!=='swing'||!handlers.swing.swinging;
   $('[data-sci-quake-start]').hidden=screen!=='quake'||handlers.quake.running||!!sample||sourceState()==='none';
   const rec=$('[data-sci-record]');rec.hidden=screen!=='explore'||(!recording&&sourceState()==='none');rec.textContent=recording?'⏹ Stop · '+fix(handlers.explore.recordedSeconds,0)+' s':'⏺ Record';
   if(notebookOpen)renderNotebook();
  }
  drawGraphs();dirty=false;
 }

 // ---------- Loop ----------
 let raf=0,active=false,lastFrame=0,quakeSeen=0;
 function frame(now){
  raf=0;if(!active)return;
  const dt=Math.min(.1,(now-(lastFrame||now))/1000);lastFrame=now;
  if(sample){
   sampleClock+=dt;const want=Math.round(sampleClock*C.HZ);
   for(const p of sample.stream.next(want-sample.fed))feed(p.a,p.g,1/C.HZ);
   sample.fed=want;if(sample.stream.done)stopSample(true);
   dirty=true;
  }
  if(screen==='quake'&&handlers.quake.found>quakeSeen){quakeSeen=handlers.quake.found;speak(LINES.monster,1);}
  if(dirty||structure||now-tilesAt>140)paint();
  if($('[data-sci-report-view]').hidden&&st().stage)stage.draw(now);
  raf=requestAnimationFrame(frame);
 }
 function start(){if(active)return;active=true;lastFrame=0;raf=requestAnimationFrame(frame);}
 function stop(){active=false;if(raf)cancelAnimationFrame(raf);raf=0;paintMoveCard();}

 // ---------- Moving around ----------
 function resetHandlers(){for(const h of Object.values(handlers))h.reset();handlers.swing.setLength(prefs.swingLengthCm/100);quakeSeen=0;}
 function openStation(id,{quiet=false}={}){
  if(!STATIONS[id])return;
  if(sample)stopSample();if(recording)stopRecording();
  screen=id;guess=null;guessOpen=false;phase='test';view='live';
  resetHandlers();lastMotionAt=0;syncStage();renderAll();
  if(!quiet)speak(st().voice,2);
 }
 // Guess, try, see: a run starts with a guess (Practice and the guess's close button skip it).
 function guessFirst(){if(!st().guess||guess!=null)return;guessOpen=true;renderAll();setTimeout(()=>speak(LINES.guess,2),1600);}
 function showPicker(){
  if(sample)stopSample();if(recording)stopRecording();
  picking=true;guessOpen=false;resetHandlers();renderAll();section.scrollTo?.({top:0});
 }
 function startQuake(){resetHandlers();handlers.quake.start();phase='test';view='live';lastMotionAt=performance.now();speak(LINES.quiet,2);syncStage();renderAll();}

 // ---------- Practice (pretend) data ----------
 function startSample(){
  phase='test';guessOpen=false;
  resetHandlers();
  const seed=(Date.now()%9973)+1,jit=(k,s)=>1+((seed*s)%97/96-.5)*k;
  const h=parseFloat(prefs.dropHeightCm),base=h>0?h/100:1;
  const kind={toss:'throw'}[screen]||screen;
  const opts={height:screen==='toss'||screen==='catch'?.45*jit(.25,7):base*jit(.03,3),length:prefs.swingLengthCm/100,seed,e:.72*jit(.08,11),rate:4.6*jit(.3,5),catchG:1.75*jit(.5,13),
   quakes:[[2.5,18*jit(.4,3)],[6,85*jit(.4,5)],[10,24*jit(.4,7)],[13.5,260*jit(.4,9)],[17,48*jit(.4,11)]]};
  sample={kind:screen,fed:0,stream:C.sampleStream(kind,opts)};
  sampleClock=0;view='live';syncStage();
  if(screen==='explore'){events.length=0;startRecording();}
  if(screen==='quake')handlers.quake.start();
  speak(LINES.pretend,2);renderAll();
 }
 function stopSample(finished=false){
  if(!sample)return;const kind=sample.kind;
  // Close the run as if the ball had come to rest.
  if(finished){if(kind==='spin')handlers.spin.end();if(kind==='swing')handlers.swing.end();if(kind==='bounce')handlers.bounce.end();if(kind==='shake')handlers.shake.end();if(kind==='quake')handlers.quake.end();if(kind==='explore')stopRecording();}
  else if(kind==='explore'&&recording)stopRecording();
  sample=null;
  if(!finished)resetHandlers();
  renderAll();
 }

 // ---------- Sensor recording ----------
 function startRecording(){handlers.explore.start({rate:+prefs.rate||100});recording={source:sample?'sample':'ball'};phase='test';view='live';renderAll();}
 function stopRecording(){
  const r=handlers.explore.stop(),src=recording?.source;recording=null;
  if(r&&r.rows.length>2){captured.explore={...r,source:src,at:Date.now()};phase='result';view='trial';chime('trial');persist();}
  renderAll();
 }

 // ---------- Data download ----------
 function download(name,blob){const a=el('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);}
 const stamp=()=>new Date().toISOString().slice(0,16).replace(/[:T]/g,'-');
 const cell=v=>typeof v==='number'?(Number.isFinite(v)?C.round(v,4):''):String(v??'').replace(/[\r\n,"]/g,' ');
 function csvFor(kind){
  if(kind==='explore'){
   const rec=captured.explore;if(!rec)return null;
   const labels={time:'time (s)'};for(const c of C.CHANNELS)labels[c.id]=c.label+' ('+c.unit+')';
   return C.toCSV(rec.columns,rec.rows,labels);
  }
  const s=STATIONS[kind],t=captured[kind],list=trials[kind];if(!list?.length)return null;
  const keys=Object.keys(s.metrics);
  let out=C.toCSV(['run','name','data',...keys.map(k=>s.metrics[k][0]+(s.metrics[k][1]?' ('+s.metrics[k][1]+')':''))],list.map(x=>[x.n,cell(x.label),x.source==='sample'?'pretend':'ball',...keys.map(k=>cell(s.metrics[k][2](x)))]));
  if(kind==='bounce'&&t?.bounces?.length)out+='\nRun '+t.n+' bounces\n'+C.toCSV(['bounce','air time (s)','height (m worked out)','energy kept','bounciness','floor touch (s)','hit (g)'],t.bounces.map(b=>[b.n,b.airtime,b.height,b.kept,b.e,b.contact,b.impactG].map(cell)));
  if(kind==='quake'&&t?.monsters?.length)out+='\nRun '+t.n+' quakes\n'+C.toCSV(['time (s)','size (mg)','monster'],t.monsters.map(m=>[m.t,m.peak,m.tier].map(cell)));
  if(t?.trace){
   const tr=t.trace,cols=Object.keys(tr).filter(k=>!['time','fall','speed','velocity'].includes(k)),names={accel:'g-force (g)',rpm:'spin (RPM)',turns:'turns',height:'height (m worked out)',omega:'turning rate (rad/s)',shake:'shake (g)',mg:'wobble (mg)'};
   out+='\nRun '+t.n+' graph data\n'+C.toCSV(['time (s)',...cols.map(c=>names[c]||c)],tr.time.map((x,i)=>[x,...cols.map(c=>cell(tr[c][i]))]));
  }
  return out;
 }
 function downloadCSV(kind=screen){
  const csv=csvFor(kind);if(!csv){toast('Nothing yet','Do a run first');return;}
  download('ballz-science-'+kind+'-'+stamp()+'.csv',new Blob([csv],{type:'text/csv'}));
 }

 // ---------- Lab report and science fair ----------
 function tableHTML(t){return `<table class="sci-table"><thead><tr>${t.head.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;}
 function trialsTable(kind){
  const s=STATIONS[kind],cols=s.cols.map(k=>s.metrics[k]),list=trials[kind];
  return tableHTML({head:['Run','Name',...cols.map(c=>c[0]+(c[1]?' ('+c[1]+')':''))],rows:list.map(t=>[t.n+(t.source==='sample'?' (pretend)':''),t.label||'–',...cols.map(c=>fix(c[2](t),c[3]))])});
 }
 function reportGraphs(kind){const t=captured[kind];return t?.trace?trialSpecs(kind,[t]):[];}
 function openPaper(html,after){
  const paper=$('[data-sci-paper]');paper.innerHTML=html;paper.dataset.mode=paperMode;
  $('[data-sci-report-view]').hidden=false;document.body.classList.add('sci-printing');
  requestAnimationFrame(()=>after?.());
  $('[data-sci-report-close]').focus();
 }
 function openReport(){
  const s=st(),t=captured[screen];
  if(!s.results||!t){toast('Nothing yet','Do a run first');return;}
  paperMode='report';
  const date=new Date(t.at||Date.now()).toLocaleDateString(undefined,{year:'numeric',month:'long',day:'numeric'}),list=trials[screen];
  openPaper(`<header><p>BallZ Science Lab report</p><h1>${s.emoji} ${esc(s.name)}</h1><div class="sci-meta"><label>Scientist <input type="text" placeholder="Your name" maxlength="40" value="${esc(prefs.fair.name||'')}" data-sci-name></label><span>${date}</span><span>${t.source==='sample'?'Pretend data':'Measured with Ball2'}</span></div></header>
   <section><h2>Results${t.label?' · '+esc(t.label):''}</h2><dl class="sci-paper-facts">${s.results(t).map(r=>`<div><dt>${esc(r.label)} <small>${r.kind==='measured'?'measured':'worked out'}</small></dt><dd>${r.value} ${esc(r.unit)}</dd></div>`).join('')}</dl></section>
   <section class="sci-paper-graphs">${reportGraphs(screen).map((g,i)=>`<figure><figcaption>${g.title}</figcaption><canvas data-sci-report-graph="${i}"></canvas></figure>`).join('')}</section>
   ${list.length>1?`<section><h2>All runs</h2>${trialsTable(screen)}<figure class="sci-paper-bars"><figcaption>Averages with spread</figcaption><canvas data-sci-paper-bars></canvas></figure></section>`:''}
   <section><h2>What it means</h2><p>${esc(s.story(t))}</p><p class="sci-paper-science">${esc(s.science)}</p></section>
   <section><h2>The maths</h2><ul class="sci-formula">${s.formula.map(f=>`<li>${esc(f)}</li>`).join('')}</ul></section>`,()=>drawPaperGraphs(screen));
 }
 function drawPaperGraphs(kind){
  const specs=reportGraphs(kind);
  $$('[data-sci-report-graph]').forEach((c,i)=>{const g=specs[i];if(g)Graph.render(c,{series:g.series,unit:g.unit,include:g.include,shade:g.shade||[],markers:g.markers||[],theme:'light',empty:'No data'});});
  const b=$('[data-sci-paper-bars]');
  if(b){const metric=metricFor(kind),m=STATIONS[kind].metrics[metric],[ref,refLabel]=referenceFor(kind,metric);Graph.renderBars(b,{groups:groupsFor(kind,metric),unit:m[0]+(m[1]?' ('+m[1]+')':''),theme:'light',reference:ref,referenceLabel:refLabel});}
 }
 function closeReport(){$('[data-sci-report-view]').hidden=true;document.body.classList.remove('sci-printing');}
 function fairData(){const f=prefs.fair;if(!KINDS.includes(f.kind))f.kind=KINDS.includes(screen)?screen:'bounce';f.entries=obj(f.entries);return f;}
 function fairEntry(kind){const f=fairData();return f.entries[kind]=obj(f.entries[kind]);}
 function fairDraft(kind){
  const s=STATIONS[kind],metric=metricFor(kind),m=s.metrics[metric],groups=groupsFor(kind,metric).filter(g=>g.values.length),d=fairEntry(kind);
  if(!groups.length)return 'Do some runs first, then I can help you start this.';
  const unit=m[1]?' '+m[1]:'',name=m[0].toLowerCase(),parts=[],sorted=[...groups].sort((a,b)=>b.mean-a.mean);
  if(groups.length===1){const g=groups[0];parts.push(`Over ${many(g.n,'run')}, the average ${name} was ${fix(g.mean,m[3])}${unit}${g.n>1?` (spread ± ${fix(g.sd,m[3])}${unit})`:''}.`);}
  else{
   const a=sorted[0],b=sorted.at(-1);
   parts.push(`The ${name} was highest for “${a.name}” (average ${fix(a.mean,m[3])}${unit}) and lowest for “${b.name}” (average ${fix(b.mean,m[3])}${unit}).`);
   parts.push(a.n>1&&b.n>1?(a.mean-b.mean>(a.sd||0)+(b.sd||0)?'The difference is bigger than the spread between my repeats, so it is probably real.':'The difference is smaller than the spread between my repeats, so I need more runs to be sure.'):'I should repeat each test at least 3 times to be sure.');
  }
  if(metric==='gravity'){const g=groups[0];parts.push(`Earth’s gravity is 9.81 m/s², so my answer was ${fix(Math.abs(g.mean-G)/G*100,0)}% away.`);}
  if(d.hypothesis?.trim())parts.push('My guess was: “'+d.hypothesis.trim().replace(/\s+/g,' ').slice(0,160)+'”. Was it right?');
  return parts.join(' ');
 }
 function fairHTML(){
  const f=fairData(),kind=f.kind,s=STATIONS[kind],d=fairEntry(kind),metric=metricFor(kind),m=s.metrics[metric],groups=groupsFor(kind,metric),list=trials[kind];
  const field=(key,label,hint,rows=2)=>`<div class="sci-fair-field"><label for="sci-fair-${key}">${label}</label><textarea id="sci-fair-${key}" rows="${rows}" data-sci-fair-field="${key}" placeholder="${esc(hint)}">${esc(d[key]||'')}</textarea></div>`;
  const how=s.steps.map(x=>x[1]).join(', then ').toLowerCase();
  return `<header><p>BallZ Science Lab · Science fair project</p>
   <h1><textarea class="sci-fair-title" rows="1" maxlength="80" data-sci-fair-field="title" aria-label="Project title">${esc(d.title||s.questions[0])}</textarea></h1>
   <div class="sci-meta"><label>Scientist <input type="text" placeholder="Your name" maxlength="40" value="${esc(f.name||'')}" data-sci-name></label><span>${new Date().toLocaleDateString(undefined,{year:'numeric',month:'long',day:'numeric'})}</span>
   <label class="sci-fair-kind sci-noprint">Experiment <select data-sci-fair-kind>${KINDS.map(k=>`<option value="${k}" ${k===kind?'selected':''}>${STATIONS[k].emoji} ${STATIONS[k].name}</option>`).join('')}</select></label></div></header>
   <ol class="sci-fair-steps">
   <li><h2>Question</h2><div class="sci-fair-chips sci-noprint">${s.questions.map(q=>`<button type="button" class="sci-chip" data-sci-fair-question="${esc(q)}">${esc(q)}</button>`).join('')}</div>${field('question','What do you want to find out?','Pick one above or write your own.',2)}</li>
   <li><h2>My guess</h2>${field('hypothesis','What do you think will happen, and why?','I think … because …',3)}</li>
   <li><h2>What I changed</h2>${field('variable','What did you change?','Name each run with it in Set up.',1)}${field('controls','What did you keep the same?','The same ball, the same height…',2)}</li>
   <li><h2>Method</h2><p>${esc(s.name)}: ${esc(how)}. I repeated each test and named each run. The Ball2 sensor measured the motion 800 times a second.</p></li>
   <li><h2>Results</h2>${list.length?`${trialsTable(kind)}<figure class="sci-paper-bars"><figcaption>Average ${esc(m[0].toLowerCase())} for each run name, with spread (± 1 standard deviation)</figcaption><canvas data-sci-fair-bars></canvas></figure>${tableHTML({head:['Name','Runs','Average'+(m[1]?' ('+m[1]+')':''),'Spread'],rows:groups.map(g=>[g.name,g.n,fix(g.mean,m[3]),g.n>1?'± '+fix(g.sd,m[3]):'–'])})}<label class="sci-inline sci-noprint">Measure ${metricSelect(kind)}</label>`:`<p class="sci-fair-empty">No ${esc(s.name.toLowerCase())} runs yet. Do at least 3 for each thing you change.</p>`}</li>
   <li><h2>Conclusion</h2>${field('conclusion','What did you find out? Was your guess right?','The results show that …',4)}<button type="button" class="sci-btn sci-noprint" data-sci-fair-draft>Help me start it</button></li>
   <li><h2>The science</h2><p>${esc(s.science)}</p><ul class="sci-formula">${s.formula.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></li>
   </ol>`;
 }
 function openFair(){paperMode='fair';openPaper(fairHTML(),drawFairBars);}
 function drawFairBars(){
  $$('[data-sci-fair-field]').forEach(fit);
  const c=$('[data-sci-fair-bars]');if(!c)return;const kind=fairData().kind,metric=metricFor(kind),m=STATIONS[kind].metrics[metric],[ref,refLabel]=referenceFor(kind,metric);
  Graph.renderBars(c,{groups:groupsFor(kind,metric),unit:m[0]+(m[1]?' ('+m[1]+')':''),theme:'light',reference:ref,referenceLabel:refLabel});
 }
 function fit(t){if(t.tagName==='TEXTAREA'){t.style.height='auto';t.style.height=Math.max(t.scrollHeight,44)+'px';}}
 function saveFair(t){fairEntry(fairData().kind)[t.dataset.sciFairField]=t.value.slice(0,1500);persist();}

 // ---------- Events ----------
 section.addEventListener('click',ev=>{
  if(ev.target.matches?.('[data-sci-overlay]')){ev.stopPropagation();return;}
  if(ev.target===$('[data-sci-notebook]')){closeNotebook();return;}
  const b=ev.target.closest('button,[data-sci-pick]');if(!b||!section.contains(b))return;
  const d=b.dataset;
  if('sciHome' in d){if(typeof showPage==='function')showPage('home');return;}
  if(d.sciGo){const fromPick=picking&&!notebookOpen&&!!b.closest('.sci-bench');if(fromPick){picking=false;if(d.sciGo===screen){renderAll();speak(st().voice,2);}}if(d.sciGo!==screen)openStation(d.sciGo,{quiet:notebookOpen});if(fromPick)guessFirst();return;}
  if('sciExperiments' in d){showPicker();return;}
  if('sciPlayers' in d){family.n=family.n%4+1;family.turn=0;family.best={};chime('tick');renderAll();return;}
  if('sciSourceBtn' in d){if(sourceState()==='none'){const c=document.getElementById('connect');if(c&&!c.disabled)c.click();}return;}
  if('sciHear' in d){speak(bubbleLine(),3);return;}
  if('sciGuessOpen' in d){guessOpen=!guessOpen;if(guessOpen)speak(LINES.guess,2);renderAll();return;}
  if('sciGuessClose' in d){guessOpen=false;renderAll();return;}
  if(d.sciGuess){guess=+d.sciGuess;guessOpen=false;chime('pop');phase='test';view='live';syncStage();renderAll();return;}
  if(d.sciSlow){prefs.slow=+d.sciSlow;stage.slow=prefs.slow;persist();if(stageTrial())stage.replay();renderAll();return;}
  if('sciReplay' in d){stage.replay();return;}
  if('sciSample' in d){sample?stopSample():startSample();return;}
  if('sciFinish' in d){handlers.swing.end();renderAll();return;}
  if('sciQuakeStart' in d){startQuake();return;}
  if('sciRecord' in d){if(recording){if(sample)stopSample();else stopRecording();}else{events.length=0;handlers.explore.reset();startRecording();}return;}
  if('sciNotebookOpen' in d){openNotebook();return;}
  if('sciNotebookClose' in d){closeNotebook();return;}
  if('sciCsv' in d){downloadCSV();return;}
  if('sciReportCsv' in d){downloadCSV(paperMode==='fair'?fairData().kind:screen);return;}
  if('sciReport' in d){openReport();return;}
  if('sciFair' in d){openFair();return;}
  if('sciReportClose' in d){closeReport();return;}
  if('sciPrint' in d){window.print();return;}
  if('sciClear' in d){trials[screen]=[];captured[screen]=null;compare[screen].clear();view='live';phase='test';syncStage();persist();renderAll();return;}
  if(d.sciFairQuestion){const t=$('[data-sci-fair-field="question"]');if(t){t.value=d.sciFairQuestion;saveFair(t);fit(t);}const title=$('[data-sci-fair-field="title"]');if(title){title.value=d.sciFairQuestion;saveFair(title);fit(title);}return;}
  if('sciFairDraft' in d){const t=$('[data-sci-fair-field="conclusion"]');if(t){t.value=(t.value.trim()?t.value.trim()+'\n\n':'')+fairDraft(fairData().kind);saveFair(t);fit(t);t.focus();}return;}
  if(d.sciPick){const t=trials[screen].find(x=>String(x.n)===d.sciPick);if(t){captured[screen]=t;compare[screen].clear();view='trial';phase='result';syncStage();if(stageTrial())stage.replay();renderAll();}return;}
  if(d.sciChannel){const id=d.sciChannel,set=new Set(prefs.explore);set.has(id)?set.delete(id):set.add(id);prefs.explore=C.CHANNELS.map(c=>c.id).filter(x=>set.has(x));persist();renderAll();$('[data-sci-channel="'+id+'"]')?.focus();return;}
 });
 section.addEventListener('keydown',ev=>{
  if(ev.key==='Enter'&&ev.target.dataset?.sciPick){ev.target.click();return;}
  if(ev.key==='Escape'){
   if(!$('[data-sci-report-view]').hidden){closeReport();ev.preventDefault();ev.stopPropagation();return;}
   if(notebookOpen){closeNotebook();ev.preventDefault();ev.stopPropagation();}
  }
 });
 section.addEventListener('input',ev=>{
  const t=ev.target;
  if(t.matches('[data-sci-fair-field]')){if(t.dataset.sciFairField==='title'&&/\n/.test(t.value))t.value=t.value.replace(/\s*\n\s*/g,' ');saveFair(t);fit(t);}
  if(t.matches('[data-sci-name]')){prefs.fair.name=t.value.slice(0,40);persist();}
  if(t.matches('[data-sci-condition]')){prefs.condition[screen]=t.value.slice(0,30);persist();}
 });
 section.addEventListener('change',ev=>{
  const t=ev.target,paperOpen=!$('[data-sci-report-view]').hidden;
  if(t.matches('[data-sci-height]')){const v=parseFloat(t.value);prefs.dropHeightCm=v>0&&v<=500?String(Math.round(v)):'';persist();}
  if(t.matches('[data-sci-length]')){const v=parseFloat(t.value);if(v>=10&&v<=300){prefs.swingLengthCm=Math.round(v);handlers.swing.setLength(v/100);persist();renderAll();}else t.value=prefs.swingLengthCm;}
  if(t.matches('[data-sci-rate]')){prefs.rate=+t.value||100;persist();}
  if(t.matches('[data-sci-overlay]')){const n=+t.dataset.sciOverlay,set=compare[screen];t.checked?set.add(n):set.delete(n);nbKey='';renderAll();}
  if(t.matches('[data-sci-metric]')){const k=paperOpen&&paperMode==='fair'?fairData().kind:screen;prefs.metric[k]=t.value;persist();compareKey='';renderAll();if(paperOpen){if(paperMode==='fair')openFair();else drawPaperGraphs(screen);}}
  if(t.matches('[data-sci-fair-kind]')){fairData().kind=t.value;persist();openFair();}
 });
 window.addEventListener('afterprint',()=>{if($('[data-sci-report-view]').hidden)document.body.classList.remove('sci-printing');});
 window.addEventListener('resize',()=>{dirty=true;nbDirty=true;compareKey='';if(!$('[data-sci-report-view]').hidden){if(paperMode==='fair')drawFairBars();else if(paperMode==='report')drawPaperGraphs(screen);}});

 // ---------- Platform hookup ----------

 // ---------- Ball2 buttons ----------
 // Red/blue move a green ring along the bench (each experiment, then its
 // Start/Record/Done button, Guess, Notebook and Home); green presses the
 // ringed one. The ball's motion is the experiment, so a tap only counts
 // when the ball was resting just before it, and a toss is never Back on the
 // bench (it is the Toss experiment); a toss closes the guess, notebook or report.
 const Menu=window.BallZMenuMotion,Net=window.BallZInternet;
 const ballNav=Menu?.ButtonNavigation&&Net?.MotionInput&&typeof ImpactDetector!=='undefined'&&typeof ShakeDetector!=='undefined'?new Menu.ButtonNavigation(new Net.MotionInput({Impact:ImpactDetector,Shake:ShakeDetector}),ShakeDetector,{tossChoice:true}):null;
 let navOn=false,navClock=0,navJolt=-9,navMoving=0,navStill=0,navFocus=-1,navKey='',navScreen='',navPaintAt=0;const navCalm=[];
 const shown=el=>!!el&&!el.hidden&&!el.closest('[hidden]');
 const reportOpen=()=>!$('[data-sci-report-view]').hidden;
 function navTargets(){
  if(reportOpen())return [$('[data-sci-report-close]')];
  if(notebookOpen)return [$('[data-sci-notebook-close]')];
  if(guessOpen&&shown($('[data-sci-guess]')))return [...$$('[data-sci-guess] [data-sci-guess]'),$('[data-sci-guess-close]')].filter(shown);
  if(picking)return [...$$('.sci-bench [data-sci-go]'),$('[data-sci-players]'),$('[data-sci-notebook-open]'),$('[data-sci-home]')].filter(shown);
  return [$('[data-sci-experiments]'),$('[data-sci-quake-start]'),$('[data-sci-record]'),$('[data-sci-finish]'),$('[data-sci-guess-open]'),$('[data-sci-hear]'),$('[data-sci-replay]'),...$$('[data-sci-slow]'),...$$('[data-sci-channels] [data-sci-channel]'),$('[data-sci-players]'),$('[data-sci-notebook-open]'),$('[data-sci-home]')].filter(shown);
 }
 function paintNavFocus(){
  const list=navTargets(),key=reportOpen()?'report':notebookOpen?'notebook':guessOpen?'guess':picking?'pick':'bench';
  if(key!==navKey||key==='pick'&&screen!==navScreen){navKey=key;navScreen=screen;navFocus=key==='pick'?Math.max(0,list.findIndex(b=>b.dataset.sciGo===screen)):key==='bench'?Math.max(0,list.findIndex(b=>!b.hidden&&b.matches('.sci-go'))):0;}
  $$('.sci-ball-focus').forEach(el=>el.classList.remove('sci-ball-focus'));
  const keys=$('[data-sci-ball-keys]'),live=sourceState()==='ball';
  const words=key==='report'||key==='notebook'?'Tap red or blue to scroll · Tap green to close':'Tap red or blue to move · Tap green to choose';
  keys.hidden=true;if(keys.textContent!==words)keys.textContent=words;paintKeybar(key);
  if(!list.length||!live)return list;
  navFocus=(navFocus+list.length)%list.length;
  const el=list[navFocus];el.classList.add('sci-ball-focus');el.scrollIntoView?.({block:'nearest',inline:'nearest',behavior:'smooth'});
  return list;
 }
 // The home ball key, as on the lobby: blue, red, green and the way out.
 const KEY_PART={blue:'<circle cx="31" cy="50" r="11" fill="#fff"/>',red:'<circle cx="69" cy="50" r="11" fill="#fff"/>',green:'<rect x="43" y="10" width="14" height="80" rx="7" fill="#fff"/>',shake:'<path d="M2 34q-6 16 0 32M98 34q6 16 0 32" stroke="#ffd24a" stroke-width="6" fill="none" stroke-linecap="round"/>',toss:'<path d="M88 6v30M78 16l10-10 10 10" stroke="#d6b4ff" stroke-width="6" fill="none" stroke-linecap="round"/>'};
 const keyItem=(part,what,how,c)=>`<span class="sci-key"><svg viewBox="-6 -6 112 112"><clipPath id="scik-${part}"><circle cx="50" cy="50" r="40"/></clipPath><g clip-path="url(#scik-${part})"><rect width="50" height="100" fill="#2f8fff"/><rect x="50" width="50" height="100" fill="#ff4458"/><rect x="45" width="10" height="100" fill="#46f07a"/></g>${KEY_PART[part]}<circle cx="50" cy="50" r="40" fill="none" stroke="#0006" stroke-width="3"/></svg><span><b>${what}</b><em class="sci-c-${c}">${how}</em></span></span>`;
 let keybarKey='';
 function paintKeybar(key){
  const bar=$('[data-sci-keybar]');if(!bar)return;
  const out=exitMoves()[0],read=key==='report'||key==='notebook';
  const k=key+'|'+(out||'')+'|'+screen;if(k===keybarKey)return;keybarKey=k;
  bar.innerHTML=read?keyItem('blue','Up','Tap blue','blue')+keyItem('red','Down','Tap red','red')+keyItem('green','Close','Tap green','green')
   :keyItem('blue','Left','Tap blue','blue')+keyItem('red','Right','Tap red','red')+keyItem('green','Choose','Tap green','green')+(key==='guess'?keyItem('toss','Close','Toss','toss'):out==='back'?keyItem('toss','Home','Toss','toss'):out==='menu'?keyItem('shake','Home','Shake','shake'):'');
 }
 function navAction(action){
  const list=paintNavFocus();
  if(action==='back'){if(reportOpen())closeReport();else if(notebookOpen)closeNotebook();else if(guessOpen){guessOpen=false;renderAll();}else return;chime('tick');setTimeout(paintNavFocus,0);return;}
  const pane=reportOpen()?$('[data-sci-report-view]'):notebookOpen?$('[data-sci-notebook]'):null;
  if(pane&&(action==='left'||action==='right')){
   const dir=action==='right'?1:-1;
   for(const el of [pane,...pane.querySelectorAll('*')])if(el.scrollHeight>el.clientHeight+4&&/(auto|scroll)/.test(getComputedStyle(el).overflowY)){el.scrollBy?.({top:dir*el.clientHeight*.7,behavior:'smooth'});break;}
   return;
  }
  if(!list.length)return;
  if(action==='left'||action==='right'){navFocus+=action==='right'?1:-1;chime('tick');paintNavFocus();}
  else if(action==='select'){const b=list[navFocus];if(b)b.click();paintNavFocus();setTimeout(paintNavFocus,0);}
 }
 // The way Home by gesture: the big move this experiment does not measure,
 // shake (toss at the Shake station). Explore records every motion, so it
 // keeps the ringed Home button only.
 function exitMoves(){
  if(picking)return ['menu'];
  if(screen==='explore')return [];
  return screen==='shake'?['back']:['menu'];
 }
 function paintBallHint(){
  const h=$('[data-sci-ball-hint]');if(!h)return;
  const moves=exitMoves(),ball=performance.now()-lastBallAt<4000;
  const t=!moves.length?'':moves[0]==='back'?'Toss':'Shake';
  h.hidden=!ball||!t;if(h.textContent!==t)h.textContent=t;
 }
 function ballButtons(a,g,dt){
  if(!ballNav||!active||section.hidden)return;
  navClock+=dt;
  // Sustained motion only: a tap's own short spike is not "moving".
  if(Math.abs(C.mag(a)/G-1)>.15||C.rpmOf(g)>20){navMoving+=dt;navStill=0;}else if((navStill+=dt)>.03)navMoving=0;
  if(navMoving>.06)navJolt=navClock;
  // Show the ring as soon as the ball is live, not only after the first tap.
  if(navClock-navPaintAt>.25){navPaintAt=navClock;if(!$('.sci-ball-focus'))paintNavFocus();}
  navCalm.push([navClock,navClock-navJolt>.8]);while(navCalm.length&&navClock-navCalm[0][0]>.4)navCalm.shift();
  // The quake hunt listens for tiny taps (it ends by itself): no buttons then.
  if(screen==="quake"&&handlers.quake.running){if(navOn){navOn=false;ballNav.stop();}return;}
  if(!navOn){navOn=true;ballNav.setGameplayPause?.(false);ballNav.start();}
  let up=[0,1,0];try{if(typeof invRotate==='function')up=invRotate([0,1,0]);}catch{}
  ballNav.push(a,g,dt,up);
  const {action}=ballNav.frame();if(!action)return;
  if(action==='fault'){ballNav.start();return;}
  if(!reportOpen()&&!notebookOpen&&!guessOpen&&exitMoves().includes(action)){ballNav.start();if(typeof showPage==='function')showPage('home');return;}
  if(action==='menu'||!(navCalm[0]?.[1]))return;
  navAction(action);
 }
 const adapter={
  enter(){picking=!sample&&!recording;start();syncStage();renderAll();},
  leave(){ballNav?.stop();navOn=false;if(sample)stopSample();if(recording)stopRecording();if(!$('[data-sci-report-view]').hidden)closeReport();if(notebookOpen)closeNotebook();hush();stop();},
  suspend(){if(recording&&!sample)stopRecording();},
  phase(){dirty=true;},
  sample(a,g,dt){
   const fresh=performance.now()-lastBallAt>4000;
   lastBallAt=performance.now();if(fresh)paintBallHint();
   if(sample)return; // practice data owns the screen until it stops
   if(picking){ballButtons(a,g,dt||1/C.HZ);return;} // choosing an experiment: the ball only moves the ring
   feed(a,g,dt||1/C.HZ);dirty=true;
   ballButtons(a,g,dt||1/C.HZ);
  }
 };
 window.BallZPlatform?.register('science',adapter);
 window.BallZScienceLab={adapter,get screen(){return screen;},get phase(){return phase;},open:openStation,openNotebook,closeNotebook,startSample,stopSample,trials,captured,csvFor,compare,openFair,fairDraft,STATIONS,LINES};
 syncStage();renderAll();
 // Opening #science directly runs before the router knows this route.
 if(!section.hidden)adapter.enter();
})();

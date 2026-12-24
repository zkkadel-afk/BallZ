/* BallZ Science Lab: one kid-first lab of nine missions. Every number shown
   is either read straight from Ball2's sensor (times on its 800-a-second
   clock, spin, hits) or worked out from those with stated textbook physics;
   nothing guesses position, distance or direction. Kids guess first, test,
   earn stars, set records and see what their result would be on other
   planets. Ryan narrates through the shared BallZ voice host, a looping
   show-me picture explains each mission without reading, and practice runs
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
  welcome:'Welcome to the Science Lab! Pick a mission.',guess:'Make a guess. Then test it!',
  bullseye:'Bullseye! What a guess!',close:'So close! Great guess.',try:'Nice try! Now you know.',
  record:'New record!',star:'You earned a star!',measured:"Here's what your ball measured!",pretend:'This is pretend data, just for practice.',
  quiet:'Shh! Hold still while I measure the quiet.',monster:'Monster spotted!'
 };
 function speak(words,priority=2){
  if(!words||window.BallZMasterSound?.muted)return false;
  try{return !!window.BallZVoice?.speak(words,{channel:'science',priority,replace:true,maxAge:3500,valid:()=>!section.hidden});}catch{return false;}
 }
 function hush(){try{window.BallZVoice?.stop('science');}catch{}}

 // ---------- Planets: the same physics with a different gravity ----------
 const PLANETS=[['🌙','Moon',1.62],['🔴','Mars',3.71],['🪐','Jupiter',24.79]];
 const tag=(kind,why)=>({kind,why});
 const M=why=>tag('measured',why),W=why=>tag('worked',why);

 // ---------- Missions ----------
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
   missions:[{id:'drop-1',icon:'🍎',goal:'Drop it once',test:t=>!!t},{id:'drop-long',icon:'⏱️',goal:'Fall for 0.4 s',test:t=>t?.fallTime>=.4},{id:'drop-guess',icon:'🎯',goal:'Bullseye guess',test:(t,l,g)=>g==='bullseye'}],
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
   missions:[{id:'bounce-1',icon:'🏀',goal:'Bounce it once',test:t=>t?.count>=1},{id:'bounce-5',icon:'5️⃣',goal:'5 bounces',test:t=>t?.count>=5},{id:'bounce-guess',icon:'🎯',goal:'Bullseye guess',test:(t,l,g)=>g==='bullseye'}],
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
   missions:[{id:'toss-1',icon:'🚀',goal:'Toss and catch',test:t=>!!t},{id:'toss-hang',icon:'⏱️',goal:'0.5 s in the air',test:t=>t?.hangtime>=.5},{id:'toss-guess',icon:'🎯',goal:'Bullseye guess',test:(t,l,g)=>g==='bullseye'}],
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
   missions:[{id:'spin-1',icon:'🌀',goal:'Spin it once',test:t=>!!t},{id:'spin-300',icon:'🌪️',goal:'Reach 300 RPM',test:t=>t?.peakRPM>=300},{id:'spin-guess',icon:'🎯',goal:'Bullseye guess',test:(t,l,g)=>g==='bullseye'}],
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
   missions:[{id:'swing-3',icon:'🕰️',goal:'Swing 3 times',test:t=>t?.swings>=3},{id:'swing-10',icon:'🔟',goal:'10 swings',test:t=>t?.swings>=10},{id:'swing-guess',icon:'🎯',goal:'Bullseye guess',test:(t,l,g)=>g==='bullseye'}],
   records:[{id:'swing-count',label:'Most swings',unit:'',digits:0,value:t=>t.swings,better:'high'}],
   metrics:{period:['One swing','s',t=>t.period,2],swings:['Swings','',t=>t.swings,0],gravity:['Gravity','m/s²',t=>t.gravity,2],length:['Length','cm',t=>t.length*100,0]},
   cols:['period','swings','gravity'],
   questions:['Does a longer string swing more slowly?','Can a pendulum measure gravity?','Does a bigger swing take longer?'],
   story:t=>`With a ${fix(t.length*100,0)} cm string, each swing there and back took ${fix(t.period,2)} seconds, over ${many(t.swings,'swing')}.`+(t.gravity?` That works out to gravity of ${fix(t.gravity,2)} m/s² (Earth: 9.81).`:'')},
  shake:{name:'Shake',emoji:'🎵',color:'#ff5fa2',handler:'shake',stage:'shake',isNew:true,voice:'Shake the ball back and forth, super fast!',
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
   missions:[{id:'shake-1',icon:'🎵',goal:'Shake it',test:t=>!!t},{id:'shake-5',icon:'⚡',goal:'5 shakes a second',test:t=>t?.rate>=5},{id:'shake-guess',icon:'🎯',goal:'Bullseye guess',test:(t,l,g)=>g==='bullseye'}],
   records:[{id:'shake-rate',label:'Fastest shake',unit:'per s',digits:1,value:t=>t.rate,better:'high'},{id:'shake-steady',label:'Steadiest beat',unit:'%',digits:0,value:t=>t.steadiness*100,better:'high'}],
   metrics:{rate:['Shakes a second','',t=>t.rate,2],shakes:['Shakes','',t=>t.shakes,0],steady:['Steady beat','%',t=>t.steadiness*100,0],peak:['Top push','g',t=>t.peakG,1]},
   cols:['rate','shakes','steady'],
   questions:['Can I shake faster with practice?','Is my left hand as fast as my right?','Does shaking faster make a harder push?'],
   story:t=>`I shook the ball ${many(t.shakes,'time')} in ${fix(t.duration,1)} seconds: ${fix(t.rate,1)} shakes every second, or ${fix(t.perMinute,0)} a minute. My beat was ${fix(t.steadiness*100,0)}% steady.`},
  catch:{name:'Soft catch',emoji:'🥚',color:'#8bd450',handler:'throw',stage:'throw',isNew:true,voice:'Toss it up and catch it softly, like an egg.',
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
   missions:[{id:'catch-1',icon:'🥚',goal:'Catch it once',test:t=>!!t},{id:'catch-soft',icon:'🐣',goal:'Egg safe: under 2 g',test:t=>t&&t.catchG<=2},{id:'catch-guess',icon:'🎯',goal:'Bullseye guess',test:(t,l,g)=>g==='bullseye'}],
   records:[{id:'catch-soft',label:'Softest catch',unit:'g',digits:2,value:t=>t.catchG,better:'low'}],
   metrics:{catchG:['Catch hit','g',t=>t.catchG,2],hangtime:['Hang time','s',t=>t.hangtime,3],height:['Height','cm',t=>t.height*100,0]},
   cols:['catchG','hangtime','height'],
   questions:['Do soft hands make a smaller hit?','Is a higher toss harder to catch softly?','Who in my family has the softest hands?'],
   story:t=>`I tossed the ball ${fix(t.height*100,0)} cm up and caught it with a hit of ${fix(t.catchG,2)} g. ${t.catchG<=2?'Soft enough to save an egg!':'Not soft enough to save an egg yet.'}`},
  quake:{name:'Quake hunt',emoji:'🦖',color:'#ff4d4d',handler:'quake',stage:'quake',isNew:true,voice:'Set the ball on a table. Then tap and stomp!',
   steps:[['🫳','Ball on a table'],['🤫','Quiet first'],['🦶','Tap and stomp']],
   science:'The resting ball is a seismograph. It feels tiny shakes of the table, in thousandths of a g (mg).',
   formula:['1000 mg = 1 g','quake size = how far the reading wobbles'],
   guess:{icon:'🦖',ask:'How many monsters?',unit:'',options:[2,4,6,8],digits:0,value:t=>t.count},
   results:t=>[
    {label:'Monsters',value:String(t.count),unit:'',...M('Each wobble above the quake line.')},
    {label:'Biggest quake',value:fix(t.biggest,0),unit:'mg',...M('The biggest wobble in the reading.')},
    {label:'Quiet table',value:fix(t.noise,1),unit:'mg',...M('How still the table was before you started.')}],
   fun:t=>{const list=TIERS.map(([min,id,icon,name])=>[icon,name,t.monsters.filter(m=>m.tier===id).length]).filter(x=>x[2]);return [...list.map(([icon,name,n])=>({icon,text:`${n} × ${name}`})),{icon:'🌍',text:'1000 mg is the whole pull of the Earth'}];},
   missions:[{id:'quake-1',icon:'🐛',goal:'Find a monster',test:t=>t?.count>=1},{id:'quake-big',icon:'🐘',goal:'Find an elephant (200 mg)',test:t=>t?.biggest>=200},{id:'quake-guess',icon:'🎯',goal:'Bullseye guess',test:(t,l,g)=>g==='bullseye'}],
   records:[{id:'quake-big',label:'Biggest quake',unit:'mg',digits:0,value:t=>t.biggest,better:'high'},{id:'quake-count',label:'Most monsters',unit:'',digits:0,value:t=>t.count,better:'high'}],
   metrics:{count:['Monsters','',t=>t.count,0],biggest:['Biggest quake','mg',t=>t.biggest,0],noise:['Quiet table','mg',t=>t.noise,1]},
   cols:['count','biggest','noise'],
   questions:['Which is bigger: a tap or a stomp?','Does a quake get smaller farther from the ball?','Which table in my house is quietest?'],
   story:t=>`The table was quiet at ${fix(t.noise,1)} mg. In ${fix(t.duration,0)} seconds the ball found ${many(t.count,'quake')}; the biggest was ${fix(t.biggest,0)} mg.`},
  explore:{name:'Sensor explorer',emoji:'🔬',color:'#5a6bff',handler:'explore',stage:null,voice:'Move the ball any way you like.',
   steps:[['🤚','Move it'],['📈','Watch the lines'],['⏺️','Record']],
   science:'The ball measures push on three sides (X, Y, Z) and turning on three sides, 800 times a second.',
   formula:['g-force = √(X² + Y² + Z²) ÷ 9.81','RPM = turning in °/s ÷ 6'],
   missions:[{id:'explore-rec',icon:'⏺️',goal:'Record 10 s',test:t=>!!t?.rows&&t.rows.length/t.rate>=10},{id:'explore-air',icon:'🚀',goal:'Catch a hang time',test:t=>!!t?.events?.some(e=>e.type==='flight')},{id:'explore-hit',icon:'💥',goal:'A hit over 3 g',test:t=>!!t?.events?.some(e=>e.type==='impact')}]}
 };
 const TIERS=[[600,'trex','🦖','T. rex'],[200,'elephant','🐘','Elephant'],[60,'dog','🐶','Dog'],[20,'mouse','🐭','Mouse'],[0,'bug','🐛','Bug']];
 const ORDER=Object.keys(STATIONS),KINDS=ORDER.filter(k=>k!=='explore');
 const totalStars=ORDER.reduce((n,k)=>n+STATIONS[k].missions.length,0);
 const CH=Object.fromEntries(C.CHANNELS.map(c=>[c.id,c]));
 const GROUPS=[{id:'accel',name:'Push (acceleration)',ids:['ax','ay','az']},{id:'gforce',name:'G-force',ids:['gforce']},{id:'gyro',name:'Turning',ids:['gx','gy','gz']},{id:'rpm',name:'Spin',ids:['rpm']},{id:'turns',name:'Turns',ids:['turns']}];
 const OVERLAY=['#f59e0b','#3b82f6','#ec4899','#22c55e','#8b5cf6','#ef4444'];

 // ---------- Saved progress ----------
 const prefs={v:3,dropHeightCm:saved.dropHeightCm??older.dropHeightCm??'',swingLengthCm:saved.swingLengthCm||older.swingLengthCm||60,
  explore:Array.isArray(saved.explore)?saved.explore.filter(id=>CH[id]):['gforce','rpm'],rate:saved.rate||100,slow:[.25,.5,1].includes(saved.slow)?saved.slow:.5,
  guessFirst:saved.guessFirst!==false,condition:obj(saved.condition),metric:obj(saved.metric),fair:obj(saved.fair??older.fair),stars:obj(saved.stars),records:obj(saved.records),welcomed:!!saved.welcomed};
 const trials=Object.fromEntries(KINDS.map(k=>[k,Array.isArray(saved.trials?.[k])?saved.trials[k].slice(-24):[]]));
 function persist(){
  const lite={};for(const k of KINDS)lite[k]=trials[k].map(({trace,crosses,...rest})=>rest);
  try{localStorage.setItem(storeKey,JSON.stringify({...prefs,trials:lite}));}catch{}
 }

 // ---------- State ----------
 let screen='map',phase='guess',guess=null,view='live',lastBallAt=0,lastMotionAt=0,sample=null,sampleClock=0,recording=null,paperMode='report',mood='happy',bubble='';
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
 const handlerOf=()=>st()?handlers[st().handler]:null;
 function feed(a,g,dt){
  if(screen==='map'||phase==='guess')return;
  const gs=C.mag(a)/G,rpm=C.rpmOf(g);if(Math.abs(gs-1)>.15||rpm>20)lastMotionAt=performance.now();
  const h=handlerOf();if(!h)return;
  const kind=st().handler;
  if(kind==='drop'||kind==='bounce'||kind==='shake')h.push(a,dt);
  else if(kind==='spin')h.push(g,dt);
  else h.push(a,g,dt);
 }

 // ---------- Trials, stars and records ----------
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
  const g=scoreGuess(kind,trial);trial.guess=g;guess=null;
  list.push(trial);if(list.length>24)list.shift();
  captured[kind]=trial;compare[kind].clear();if(src==='ball')learnedMoves.add(kind);
  if(kind!==screen){persist();return;}
  phase='result';view='trial';syncStage();stage.replay();
  const newStars=checkStars(kind,trial,g?.grade),newRecords=checkRecords(kind,trial);
  celebrate(g,newStars,newRecords,src);
  persist();renderAll();
  requestAnimationFrame(()=>$('[data-sci-result]')?.scrollIntoView({block:'nearest',behavior:'smooth'}));
 }
 function checkStars(kind,trial,grade){
  const out=[],list=trials[kind]||[];
  for(const m of STATIONS[kind].missions){
   const was=prefs.stars[m.id],src=trial?.source||(sample?'sample':'ball');
   if(was==='ball'||(was==='sample'&&src==='sample'))continue;
   let ok=false;try{ok=!!m.test(trial,list,grade);}catch{}
   if(ok){prefs.stars[m.id]=src;out.push({...m,src});}
  }
  return out;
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
 function celebrate(g,newStars,newRecords,src){
  let line=g?LINES[g.grade]:LINES.measured;mood=g?.grade==='try'?'think':'wow';
  if(newRecords.length&&src==='ball')line=LINES.record;
  bubble=g?{bullseye:'🎯 Bullseye!',close:'😮 So close!',try:'🤔 Nice try!'}[g.grade]:'📏 Measured!';
  speak(line,3);
  chime(g?.grade==='bullseye'||newStars.length?'star':'trial');
  newStars.forEach((m,i)=>setTimeout(()=>toast('⭐',m.src==='sample'?'Practice star':'Star!',m.goal,m.src),600+i*900));
  newRecords.forEach((r,i)=>setTimeout(()=>toast('🏆',r.src==='sample'?'Practice record':'New record!',r.label+': '+fix(r.v,r.digits)+(r.unit?' '+r.unit:''),r.src),600+(newStars.length+i)*900));
  if(newStars.length&&!g)setTimeout(()=>speak(LINES.star,2),1400);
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
 // Toasts take turns so two records never cover each other.
 let toastQueue=[],toastBusy=false;
 function toast(icon,title,text,src){toastQueue.push([icon,title,text,src]);if(!toastBusy)nextToast();}
 function nextToast(){
  const item=toastQueue.shift();if(!item){toastBusy=false;return;}
  toastBusy=true;const [icon,title,text,src]=item,shell=$('.sci-shell');
  if(!shell){toastQueue=[];toastBusy=false;return;}
  const t=el('div','sci-toast');t.setAttribute('role','status');t.dataset.kind=src;
  t.innerHTML=`<i aria-hidden="true">${icon}</i><div><small>${esc(title)}</small><strong>${esc(text)}</strong></div>`;
  shell.append(t);chime('star');
  setTimeout(()=>t.classList.add('is-out'),2200);setTimeout(()=>{t.remove();nextToast();},2700);
 }

 // ---------- Dot, the lab's mascot ----------
 let dotN=0;
 function dotSVG(m='happy'){
  const id='sciDotClip'+(++dotN);
  const mouth={happy:'<path d="M41 62 Q50 71 59 62" fill="none" stroke="#1d2142" stroke-width="4" stroke-linecap="round"/>',wow:'<ellipse cx="50" cy="65" rx="7" ry="8" fill="#1d2142"/>',think:'<path d="M42 65 Q50 61 58 66" fill="none" stroke="#1d2142" stroke-width="4" stroke-linecap="round"/>'}[m]||'';
  return `<svg viewBox="0 0 100 110" aria-hidden="true" class="sci-dot-svg" data-mood="${m}"><ellipse cx="50" cy="104" rx="26" ry="5" fill="#1d214222"/><clipPath id="${id}"><circle cx="50" cy="52" r="42"/></clipPath><g clip-path="url(#${id})"><rect x="0" y="0" width="100" height="52" fill="#f2475a"/><rect x="0" y="52" width="100" height="60" fill="#3f6cff"/><rect x="0" y="45" width="100" height="14" fill="#b9fa66"/></g><circle cx="50" cy="52" r="42" fill="none" stroke="#1d2142" stroke-width="4"/><ellipse cx="36" cy="38" rx="9" ry="11" fill="#fff" stroke="#1d2142" stroke-width="3"/><ellipse cx="64" cy="38" rx="9" ry="11" fill="#fff" stroke="#1d2142" stroke-width="3"/><circle class="sci-pupil" cx="38" cy="40" r="4.5" fill="#1d2142"/><circle class="sci-pupil" cx="66" cy="40" r="4.5" fill="#1d2142"/><circle cx="26" cy="28" r="6" fill="#fff" opacity=".45"/>${mouth}</svg>`;
 }

 // ---------- Markup ----------
 section.innerHTML=`<div class="sci-shell">
  <header class="sci-header">
   <button type="button" class="sci-btn sci-back" data-sci-home aria-label="Back to BallZ home">🏠</button>
   <button type="button" class="sci-btn sci-back" data-sci-map hidden aria-label="All missions">🗺️ <span>Missions</span></button>
   <span class="sci-ball-hint" data-sci-ball-hint hidden aria-hidden="true"></span>
   <div class="sci-heading"><h1><span class="sci-flask" aria-hidden="true">🧪</span> Science <em>Lab</em></h1></div>
   <div class="sci-head-right">
    <span class="sci-star-total" title="Stars earned"><b aria-hidden="true">⭐</b><span data-sci-star-total>0</span><small>/${totalStars}</small></span>
    <button type="button" class="sci-btn sci-icon-btn" data-sci-records aria-label="Record book" title="Record book">🏆</button>
    <button type="button" class="sci-btn sci-icon-btn" data-sci-fair aria-label="Science fair project" title="Science fair project">📋</button>
    <span class="sci-source" role="status"><i aria-hidden="true"></i><span data-sci-source>No ball</span></span>
   </div>
  </header>
  <section class="sci-map" data-sci-map-view>
   <div class="sci-hello"><div class="sci-dot" data-sci-dot></div><div class="sci-bubble"><p data-sci-bubble></p><button type="button" class="sci-hear" data-sci-hear aria-label="Hear it">🔊</button></div></div>
   <div class="sci-grid" role="list">${ORDER.map(id=>{const s=STATIONS[id];return `<button type="button" role="listitem" class="sci-station" data-sci-go="${id}" style="--c:${s.color}" aria-label="${esc(s.name)}"><span class="sci-station-art" aria-hidden="true">${s.emoji}</span><strong>${esc(s.name)}</strong><span class="sci-station-stars" data-sci-stars="${id}"></span>${s.isNew?'<em class="sci-new">NEW</em>':''}</button>`;}).join('')}</div>
   <p class="sci-truth">📏 Every number is really measured by your ball. 🧮 = worked out with real physics.</p>
  </section>
  <section class="sci-station-view" data-sci-station-view hidden>
   <div class="sci-station-head"><span class="sci-station-badge" data-sci-badge aria-hidden="true"></span><h2 data-sci-title></h2><div class="sci-mission-stars" data-sci-mission-stars></div></div>
   <div class="sci-play">
    <div class="sci-left">
     <div class="sci-steps" data-sci-steps></div>
     <figure class="sci-screen" data-sci-screen><canvas data-sci-stage role="img" aria-label="Picture of the experiment"></canvas>
      <div class="sci-screen-bar"><button type="button" class="sci-chip-btn" data-sci-replay aria-label="Replay">↺</button><div class="sci-seg" role="group" aria-label="Replay speed">${[[.25,'🐢'],[.5,'½'],[1,'🐇']].map(([v,l])=>`<button type="button" data-sci-slow="${v}" aria-label="${v===1?'Normal speed':v===.5?'Half speed':'Quarter speed'}">${l}</button>`).join('')}</div></div>
     </figure>
     <div class="sci-explore" data-sci-explore hidden><div class="sci-graphs" data-sci-explore-graphs></div></div>
     <div class="sci-card sci-guess" data-sci-guess></div>
     <div class="sci-card sci-go" data-sci-go-card><p class="sci-status" data-sci-status aria-live="polite"></p><div class="sci-go-actions"><button type="button" class="sci-btn sci-practice" data-sci-sample>▶ Practice <small>pretend data</small></button><button type="button" class="sci-btn sci-quiet-btn" data-sci-finish hidden>✋ Done swinging</button><button type="button" class="sci-btn sci-primary" data-sci-quake-start hidden>🦖 Start hunt</button><button type="button" class="sci-btn sci-primary" data-sci-record hidden>⏺ Record</button></div></div>
     <div class="sci-card sci-result" data-sci-result hidden></div>
     <details class="sci-card sci-notebook" data-sci-notebook>
      <summary>📓 Scientist notebook <small>graphs, trials and data</small></summary>
      <div class="sci-viewbar"><div class="sci-seg" role="group" aria-label="Graph view"><button type="button" data-sci-view="live">Live</button><button type="button" data-sci-view="trial" data-sci-trial-label>Last trial</button></div><span class="sci-hint" data-sci-hint></span></div>
      <div class="sci-graphs" data-sci-graphs></div>
      <div data-sci-trials></div>
      <section class="sci-compare" data-sci-compare hidden></section>
      <div class="sci-actions"><button type="button" class="sci-btn sci-quiet-btn" data-sci-csv>⬇ Download data</button><button type="button" class="sci-btn sci-quiet-btn" data-sci-report>📄 Lab report</button></div>
     </details>
    </div>
    <aside class="sci-side">
     <div class="sci-hello sci-hello-side"><div class="sci-dot" data-sci-dot-side></div><div class="sci-bubble"><p data-sci-bubble-side></p><button type="button" class="sci-hear" data-sci-hear aria-label="Hear it">🔊</button></div></div>
     <section class="sci-card" data-sci-settings></section>
     <section class="sci-card sci-missions" data-sci-missions></section>
     <section class="sci-card sci-science"><h3>🧠 The science</h3><p data-sci-science></p><ul class="sci-formula" data-sci-formula></ul></section>
    </aside>
   </div>
  </section>
  <div class="sci-report" data-sci-report-view hidden role="dialog" aria-modal="true" aria-label="Lab report">
   <div class="sci-report-bar"><button type="button" class="sci-btn sci-quiet-btn" data-sci-report-close>‹ Back to lab</button><span class="sci-spacer"></span><button type="button" class="sci-btn sci-quiet-btn" data-sci-report-csv>⬇ Data</button><button type="button" class="sci-btn sci-quiet-btn" data-sci-print>🖨 Print or save PDF</button></div>
   <article class="sci-paper" data-sci-paper></article>
  </div>
 </div>`;

 // ---------- Stage ----------
 const stage=Stage.create($('[data-sci-stage]'));stage.slow=prefs.slow;
 stage.onTick=key=>{if(key==='land'||key==='catch')chime('land');else if(key[0]==='q')chime('pop');else chime('tick');};
 let fallAt=0;
 stage.setLive(()=>{
  const s=st();if(!s)return {};
  const now=performance.now(),demo=!sample&&phase!=='result'&&now-lastMotionAt>1500&&!(s.handler==='quake'&&handlers.quake.running);
  const k=s.handler;
  if(k==='drop'){const d=handlers.drop;if(d.falling&&!fallAt)fallAt=now;if(!d.falling)fallAt=0;return {demo:demo&&!d.falling,falling:d.falling,fallFor:fallAt?(now-fallAt)/1000:0,label:d.falling?'Falling!':d.still?'Ready!':'Hold still'};}
  if(k==='bounce'){const b=handlers.bounce;return {demo:demo&&!b.bouncing,label:b.bouncing?many(b.count,'bounce'):'Ready!'};}
  if(k==='throw')return {demo:demo&&!handlers.throw.flying,label:handlers.throw.flying?'In the air!':'Ready!'};
  if(k==='spin')return {demo:demo&&!handlers.spin.spinning,rpm:handlers.spin.live.rpm.v.at(-1)||0,label:handlers.spin.spinning?'Spinning!':'Ready!'};
  if(k==='swing')return {demo:demo&&!handlers.swing.swinging,omega:handlers.swing.signedRate,length:handlers.swing.length};
  if(k==='shake'){const sh=handlers.shake;return {demo:demo&&!sh.shaking,p:sh.live.shake.v.at(-1)||0,count:sh.count,rate:sh.live.rate,label:sh.shaking?'Shake!':'Ready!'};}
  if(k==='quake'){const q=handlers.quake,snap=q.live.mg.snapshot();return {demo:demo&&!q.running,time:snap.t,mg:snap.v,events:q.events,threshold:q.threshold,timeLeft:q.hunting?Math.max(0,q.seconds-q.elapsed):null,label:q.calming?'🤫 Measuring the quiet':q.hunting?many(q.found,'monster'):'Ready!'};}
  return {};
 });
 function stageTrial(){
  const t=captured[screen];if(view!=='trial'||!t||overlayTrials(screen))return null;
  return t.trace||t.hangtime||t.fallTime?t:null;
 }
 function syncStage(){
  const s=st(),scr=$('[data-sci-screen]');
  if(!s||!s.stage){scr.hidden=true;return;}
  scr.hidden=false;stage.show(s.stage,stageTrial(),{replay:false});
 }

 // ---------- Ball or practice data ----------
 // ---------- Move card ----------
 // With Ball2 connected, a mission's move shows on a big card over a grey
 // screen until the first real trial of this visit, then as a small chip.
 // It steps aside while the ball moves, so the experiment can be watched.
 const MOVES={drop:{verb:'Drop',line:'Hold still, then let go',gesture:'drop'},bounce:{verb:'Drop',line:'Let it bounce',gesture:'bounce'},
  toss:{verb:'Toss',line:'Straight up, then catch',gesture:'toss-plain',tone:'spin'},catch:{verb:'Toss',line:'Catch it softly',gesture:'toss-plain',tone:'spin'},
  spin:{verb:'Spin',line:'Like a top',gesture:'twist-only',tone:'spin'},shake:{verb:'Shake',line:'Back and forth',gesture:'shake',tone:'shake'}};
 const learnedMoves=new Set();let moveCard=null;
 function paintMoveCard(){
  const screenEl=$('[data-sci-screen]'),canvas=$('[data-sci-stage]');
  if(!moveCard&&window.BallZMoveCard?.create&&screenEl)moveCard=window.BallZMoveCard.create({host:screenEl});
  const c=moveCard,move=MOVES[screen];if(!c)return;
  const h=handlers[STATIONS[screen]?.handler],moving=!!(h&&(h.falling||h.bouncing||h.flying||h.spinning||h.shaking));
  const show=active&&!section.hidden&&!sample&&!!move&&phase==='test'&&['ball','idle'].includes(sourceState())&&!moving;
  if(!show){c.hide();canvas.dataset.bzLearning='false';return}
  const big=!learnedMoves.has(screen);
  c.show({verb:move.verb,line:big?move.line:'',gesture:move.gesture,size:big?'big':'chip',tone:move.tone||'go'});
  canvas.dataset.bzLearning=String(big);
 }
 function ballReady(){try{return typeof calDone!=='undefined'&&!!calDone;}catch{return false;}}
 function sourceState(){
  if(sample)return 'sample';
  if(performance.now()-lastBallAt<1200)return 'ball';
  return ballReady()?'idle':'none';
 }
 function paintSource(){
  const s=sourceState(),pill=$('.sci-source');pill.dataset.state=s;
  $('[data-sci-source]').textContent={sample:'Practice',ball:'Ball live',idle:'Ball ready',none:'No ball'}[s];
 }

 // ---------- Guess ----------
 function guessHTML(){
  const s=st(),gs=s?.guess;
  if(!gs||phase!=='guess')return '';
  const max=Math.max(...gs.options);
  return `<div class="sci-guess-head"><span class="sci-guess-icon" aria-hidden="true">${gs.icon}</span><h3>${esc(gs.ask)}</h3></div>
   <div class="sci-guess-options">${gs.options.map(v=>`<button type="button" class="sci-guess-opt" data-sci-guess="${v}" style="--w:${Math.max(18,v/max*100)}%"><span class="sci-guess-bar" aria-hidden="true"></span><strong>${fix(v,gs.digits)}</strong><small>${esc(gs.unit)}</small></button>`).join('')}</div>
   <button type="button" class="sci-link" data-sci-skip>Skip ⏭</button>`;
 }

 // ---------- Result ----------
 function resultHTML(){
  const s=st(),t=captured[screen];
  if(!s||!t||phase!=='result'||!s.results)return '';
  const list=s.results(t),hero=list[0],rest=list.slice(1),g=t.guess;
  const tagChip=r=>`<span class="sci-tag" data-kind="${r.kind}" title="${esc(r.why)}">${r.kind==='measured'?'📏 measured':'🧮 worked out'}</span>`;
  const actualDigits=s.guess?(s.guess.unit==='s'?3:Math.max(1,s.guess.digits)):0;
  const verdict=g?`<div class="sci-verdict" data-grade="${g.grade}"><span aria-hidden="true">${{bullseye:'🎯',close:'😮',try:'🤔'}[g.grade]}</span><div><small>You guessed</small><b>${fix(g.guess,s.guess.digits)} ${esc(s.guess.unit)}</b></div><div><small>It was</small><b>${fix(g.actual,s.guess.digits===0&&Number.isInteger(g.actual)?0:actualDigits)} ${esc(s.guess.unit)}</b></div><strong>${{bullseye:'Bullseye!',close:'So close!',try:'Now you know!'}[g.grade]}</strong></div>`:'';
  return `${t.source==='sample'?'<p class="sci-pretend">🧸 Pretend data, just for practice</p>':''}${verdict}
   <div class="sci-hero-num"><span>${esc(hero.label)}</span><strong>${hero.value}<small>${esc(hero.unit)}</small></strong>${tagChip(hero)}<p>${esc(hero.why)}</p></div>
   <div class="sci-tiles">${rest.map(r=>`<div class="sci-tile"><span>${esc(r.label)}</span><strong>${r.value}<small>${esc(r.unit)}</small></strong>${tagChip(r)}</div>`).join('')}</div>
   ${screen==='quake'&&t.monsters.length?`<div class="sci-monsters">${t.monsters.map(m=>`<span title="${fix(m.peak,0)} mg">${(TIERS.find(x=>x[1]===m.tier)||TIERS[4])[2]}<small>${fix(m.peak,0)}</small></span>`).join('')}</div>`:''}
   <div class="sci-fun">${s.fun(t).map(f=>`<div><span aria-hidden="true">${f.icon}</span><p>${esc(f.text)}</p></div>`).join('')}</div>
   <div class="sci-result-actions"><button type="button" class="sci-btn sci-primary sci-big" data-sci-again>🔁 Again!</button></div>`;
 }

 // ---------- Steps (show-me strip) ----------
 function stepsHTML(){const s=st();return s.steps.map(([icon,word],i)=>`<div class="sci-step"><span class="sci-step-n">${i+1}</span><span class="sci-step-icon" aria-hidden="true">${icon}</span><span class="sci-step-word">${esc(word)}</span></div>`).join('<span class="sci-step-arrow" aria-hidden="true">➜</span>');}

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
  if(kind==='drop')return [{title:'What the ball felt',unit:'g (1 g = resting)',series:series('accel','#f59e0b'),include:[0,1.2],legend,shade:one?[[0,t.fallTime]]:[],markers:one?[{t:0,label:'Let go'},{t:t.fallTime,label:'Landed'}]:[]}];
  if(kind==='bounce')return [
   {title:'Height (worked out from the air times)',unit:'m',series:series('height','#ff7a45'),include:[0],legend,markers:one?t.bounces.slice(0,6).map(b=>({t:b.start+b.airtime/2,label:Math.round(b.height*100)+' cm'})):[]},
   {title:'What the ball felt',unit:'g',series:series('accel','#f59e0b'),include:[0,1.2],legend,shade:one?[[0,t.fallTime],...t.bounces.map(b=>[b.start,b.start+b.airtime])]:[]}];
  if(kind==='toss'||kind==='catch')return [
   {title:'Height (worked out from hang time)',unit:'m',series:series('height','#2ed1a2'),include:[0],legend,shade:one?[[0,t.hangtime]]:[],markers:one?[{t:0,label:'Let go'},{t:t.hangtime/2,label:'Top'},{t:t.hangtime,label:'Caught'}]:[]},
   {title:'What the ball felt',unit:'g (1 g = resting)',series:series('accel','#f59e0b'),include:[0,1.2],legend,shade:one?[[0,t.hangtime]]:[]}];
  if(kind==='spin')return [{title:'Spin speed',unit:'RPM',series:series('rpm','#8b5cf6'),include:[0],legend},{title:'Turns counted',unit:'turns',series:series('turns','#22c55e'),include:[0],legend}];
  if(kind==='swing')return [{title:'Turning rate',unit:'rad/s',series:series('omega','#3b82f6'),include:[-1,1],legend},{title:'What the ball felt',unit:'g',series:series('accel','#f59e0b'),include:[.9,1.2],legend}];
  if(kind==='shake')return [{title:'The shake',unit:'g',series:series('shake','#ff5fa2'),include:[-1,1],legend,markers:one&&t.crosses?t.crosses.slice(0,40).map((c,i)=>({t:c,label:i%5===0?String(i):''})):[]}];
  if(kind==='quake')return [{title:'Seismograph',unit:'mg',series:series('mg','#ef4444'),include:[0,t.threshold*2],legend,markers:one?t.monsters.map(m=>({t:m.t,label:Math.round(m.peak)+' mg'})):[]}];
  return [];
 }
 function liveSpecs(){
  const k=st().handler,h=handlerOf(),snap=s=>s.snapshot();
  if(k==='drop'||k==='bounce')return [{title:'What the ball feels',unit:'g (1 g = resting)',series:[{...snap(h.live.accel),color:'#f59e0b'}],include:[0,1.2],live:true}];
  if(k==='throw')return [{title:'What the ball feels',unit:'g (1 g = resting)',series:[{...snap(h.live.accel),color:'#f59e0b'}],include:[0,1.2],live:true},{title:'Spin',unit:'RPM',series:[{...snap(h.live.rpm),color:'#8b5cf6'}],include:[0,60],live:true}];
  if(k==='spin')return [{title:'Spin speed',unit:'RPM',series:[{...snap(h.live.rpm),color:'#8b5cf6'}],include:[0,60],live:true},{title:'Turns counted',unit:'turns',series:[{...snap(h.live.turns),color:'#22c55e'}],include:[0],live:true}];
  if(k==='swing')return [{title:'What the ball feels',unit:'g',series:[{...snap(h.live.accel),color:'#f59e0b'}],include:[.9,1.2],live:true}];
  if(k==='shake')return [{title:'The shake',unit:'g',series:[{...snap(h.live.shake),color:'#ff5fa2'}],include:[-1,1],live:true}];
  if(k==='quake')return [{title:'Seismograph',unit:'mg',series:[{...snap(h.live.mg),color:'#ef4444'}],include:[0,20],live:true}];
  const chosen=new Set(prefs.explore),rec=captured.explore;
  return GROUPS.filter(g=>g.ids.some(id=>chosen.has(id))).map(g=>{
   const ids=g.ids.filter(id=>chosen.has(id)),include={accel:[-2,10],gforce:[0,1.2],gyro:[-30,30],rpm:[0,60],turns:[0,1]}[g.id]||[];
   const legend=ids.length>1?ids.map(id=>({label:CH[id].label,color:CH[id].color})):null;
   if(view==='trial'&&rec&&!recording){const ti=rec.rows.map(r=>r[0]);return {title:g.name,unit:CH[ids[0]].unit,legend,include,
    series:ids.map(id=>{const c=rec.columns.indexOf(id);return {t:ti,v:rec.rows.map(r=>r[c]),color:CH[id].color,label:CH[id].label};}),
    markers:rec.events.map(e=>({t:e.time,label:e.type==='flight'?'Air '+fix(e.airtime,2)+' s':'Hit '+(e.clipped?'≥':'')+fix(e.peakG,1)+' g',color:e.type==='flight'?'#22c55e':'#ec4899'}))};}
   return {title:g.name,unit:CH[ids[0]].unit,legend,include,live:true,series:ids.map(id=>({...handlers.explore.live[id].snapshot(),color:CH[id].color,label:CH[id].label}))};
  });
 }
 function graphSpecs(){
  if(screen==='explore')return liveSpecs();
  if(view==='trial'){const list=overlayTrials(screen)||(captured[screen]?.trace?[captured[screen]]:null);if(list)return trialSpecs(screen,list);}
  return liveSpecs();
 }
 function layoutGraphs(box,specs){
  const key=screen+view+specs.map(s=>s.title+(s.legend||[]).map(l=>l.label).join()).join('|');
  if(key===box.dataset.key)return;box.dataset.key=key;
  box.replaceChildren();box.dataset.count=String(specs.length);
  for(const s of specs){
   const card=el('figure','sci-graph'),cap=el('figcaption'),title=el('strong','',s.title);cap.append(title);
   if(s.legend){const lg=el('span','sci-legend');for(const l of s.legend){const k=el('em','',l.label);k.style.setProperty('--c',l.color);lg.append(k);}cap.append(lg);}
   const canvas=el('canvas');canvas.setAttribute('role','img');canvas.setAttribute('aria-label',s.title+' graph, '+s.unit);
   card.append(cap,canvas);box.append(card);
  }
 }
 function drawGraphs(){
  const explore=screen==='explore',box=explore?$('[data-sci-explore-graphs]'):$('[data-sci-graphs]');
  if(!box||(!explore&&!$('[data-sci-notebook]').open))return;
  const specs=graphSpecs();layoutGraphs(box,specs);
  const canvases=[...box.querySelectorAll('canvas')];
  specs.forEach((s,i)=>{
   const c=canvases[i];if(!c)return;
   const last=s.series.reduce((m,x)=>Math.max(m,x.t.at(-1)??0),0),span=['spin','explore','quake'].includes(screen)?10:screen==='swing'?8:6;
   Graph.render(c,{series:s.series,unit:s.unit,include:s.include,shade:s.shade||[],markers:s.markers||[],theme:'light',
    range:s.live?[last-span,last]:null,xOffset:s.live?-last:0,
    xLabel:s.live?'seconds ago':'time (s)',empty:s.live?(sourceState()==='none'?'Connect your ball or press Practice':'Waiting for motion…'):'No graph for this trial'});
  });
 }

 // ---------- Compare trials: averages, spread and error bars ----------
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
  return `<div class="sci-card-head"><h3>📊 Compare trials</h3><label class="sci-inline">${metricSelect(screen)}</label></div>
   <div class="sci-compare-body"><canvas data-sci-bars role="img" aria-label="Average ${esc(m[0])} for each run, with error bars"></canvas>
   <table class="sci-table sci-stats"><thead><tr><th>Run</th><th>Trials</th><th>Average <small>${m[1]}</small></th><th>Spread</th></tr></thead><tbody>${rows}</tbody></table></div>
   <p class="sci-help">Bars are averages. Lines show the spread (± 1 standard deviation). Each dot is one trial.</p>`;
 }
 function drawBars(){
  const c=$('[data-sci-bars]');if(!c)return;
  const metric=metricFor(screen),m=st().metrics[metric],[ref,refLabel]=referenceFor(screen,metric);
  Graph.renderBars(c,{groups:groupsFor(screen,metric),unit:m[0]+(m[1]?' ('+m[1]+')':''),reference:ref,referenceLabel:refLabel,theme:'light'});
 }

 // ---------- Side panel ----------
 function settingsHTML(){
  const field=`<label class="sci-field"><span>🏷️ Name this run <small>(like “carpet”)</small></span><span class="sci-input"><input type="text" maxlength="30" value="${esc(prefs.condition[screen]||'')}" data-sci-condition aria-label="Name this run"></span></label>`;
  const guessToggle=st().guess?`<label class="sci-switch"><input type="checkbox" data-sci-guess-first ${prefs.guessFirst?'checked':''}><span>🎯 Guess first</span></label>`:'';
  if(screen==='drop')return `<h3>🛠️ Set up</h3>${guessToggle}<label class="sci-field"><span>📏 Drop height <small>(optional)</small></span><span class="sci-input"><input type="number" inputmode="decimal" min="5" max="500" step="1" value="${esc(prefs.dropHeightCm)}" data-sci-height aria-label="Drop height in centimetres"><b>cm</b></span></label>${field}`;
  if(screen==='swing')return `<h3>🛠️ Set up</h3>${guessToggle}<label class="sci-field"><span>📏 String length <small>(hand to ball middle)</small></span><span class="sci-input"><input type="number" inputmode="decimal" min="10" max="300" step="1" value="${prefs.swingLengthCm}" data-sci-length aria-label="String length in centimetres"><b>cm</b></span></label>${field}`;
  if(screen==='explore')return `<h3>📈 Pick your lines</h3><div class="sci-chips">${GROUPS.map(g=>`<div class="sci-chip-group"><span>${g.name}</span>${g.ids.map(id=>`<button type="button" class="sci-chip" aria-pressed="${prefs.explore.includes(id)}" data-sci-channel="${id}" style="--c:${CH[id].color}">${CH[id].label} <small>${CH[id].unit}</small></button>`).join('')}</div>`).join('')}</div><label class="sci-field"><span>Readings a second</span><select data-sci-rate aria-label="Readings a second">${[50,100,200,400,800].map(r=>`<option value="${r}" ${+prefs.rate===r?'selected':''}>${r}</option>`).join('')}</select></label>`;
  return `<h3>🛠️ Set up</h3>${guessToggle}${field}`;
 }
 function missionsHTML(){
  const s=st();
  return `<h3>⭐ Missions</h3><ul class="sci-mission-list">${s.missions.map(m=>{const v=prefs.stars[m.id];return `<li class="${v==='ball'?'is-gold':v==='sample'?'is-practice':''}"><i aria-hidden="true">${v?'⭐':'☆'}</i><span aria-hidden="true">${m.icon}</span><strong>${esc(m.goal)}</strong>${v==='sample'?'<small>practice</small>':''}</li>`;}).join('')}</ul>`;
 }
 function trialsHTML(){
  if(screen==='explore'){
   const rec=captured.explore;
   const ev=events.slice(0,8).map(e=>`<li><b>${e.type==='flight'?'🚀 Air':'💥 Hit'}</b> ${e.type==='flight'?fix(e.airtime,3)+' s':(e.clipped?'≥ ':'')+fix(e.peakG,1)+' g'}</li>`).join('');
   return `<h3>⏺ Recording</h3>${rec?`<p class="sci-help">${fix(rec.rows.length/rec.rate,1)} s · ${rec.rows.length.toLocaleString()} rows${rec.source==='sample'?' · pretend data':''}</p>`:'<p class="sci-help">Press Record, move the ball, then press Stop.</p>'}${ev?`<ul class="sci-events">${ev}</ul>`:''}`;
  }
  const list=trials[screen],s=st(),cols=s.cols.map(k=>[k,...s.metrics[k]]);
  if(!list.length)return `<h3>🧪 Trials</h3><p class="sci-help">Scientists test 3 times, then use the average.</p>`;
  const stats=cols.map(c=>C.summarize(list.map(c[3])));
  const anyCompare=compare[screen].size>0;
  return `<div class="sci-card-head"><h3>🧪 Trials</h3><button type="button" class="sci-link" data-sci-clear>Clear</button></div>
   <div class="sci-table-wrap"><table class="sci-table"><thead><tr><th title="Draw on the graphs together">⧉</th><th>#</th><th>Run</th>${cols.map(([,n,u])=>`<th>${n}${u?` <small>${u}</small>`:''}</th>`).join('')}</tr></thead>
   <tbody>${list.map(t=>`<tr data-sci-pick="${t.n}" class="${captured[screen]===t&&!anyCompare?'is-current':''}" tabindex="0"><td><input type="checkbox" data-sci-overlay="${t.n}" ${compare[screen].has(t.n)?'checked':''} ${t.trace?'':'disabled'} aria-label="Draw trial ${t.n} on the graphs"></td><td>${t.n}${t.source==='sample'?'<sup title="Pretend data">🧸</sup>':''}</td><td class="sci-run">${esc(t.label||'–')}</td>${cols.map(c=>`<td>${fix(c[3](t),c[4])}</td>`).join('')}</tr>`).join('')}</tbody>
   ${list.length>1?`<tfoot><tr><td></td><td colspan="2">Average</td>${stats.map((v,i)=>`<td>${fix(v.mean,cols[i][4])}</td>`).join('')}</tr><tr class="sci-sd"><td></td><td colspan="2">± spread</td>${stats.map((v,i)=>`<td>${v.n>1?fix(v.sd,cols[i][4]):'–'}</td>`).join('')}</tr></tfoot>`:''}</table></div>
   <p class="sci-help">${anyCompare?'Ticked trials share one graph.':'Tick ⧉ to draw trials together.'}${list.some(t=>t.source==='sample')?' 🧸 = pretend data.':''}</p>`;
 }

 // ---------- Status line ----------
 function statusText(){
  const s=sourceState();
  if(phase==='guess')return '🎯 Guess first!';
  if(s==='none'&&!sample&&screen!=='quake')return '🔵 Connect your ball, or press Practice';
  const k=st().handler;
  if(k==='drop'){const d=handlers.drop;return d.falling?'⬇️ Falling!':d.still?'✅ Ready! Let go!':'✋ Hold it still…';}
  if(k==='bounce'){const b=handlers.bounce;return b.bouncing?'🏀 '+many(b.count,'bounce')+'…':'✅ Ready! Let go!';}
  if(k==='throw')return handlers.throw.flying?'🚀 In the air!':'✅ Ready! Toss!';
  if(k==='spin')return handlers.spin.spinning?'🌀 Spinning…':'✅ Ready! Spin!';
  if(k==='swing')return handlers.swing.swinging?'🕰️ Swinging… '+handlers.swing.swingCount:'✅ Ready! Swing!';
  if(k==='shake')return handlers.shake.shaking?'🎵 '+handlers.shake.count+' shakes…':'✅ Ready! Shake!';
  if(k==='quake'){const q=handlers.quake;return q.calming?'🤫 Shh… measuring the quiet':q.hunting?'🦖 '+many(q.found,'monster')+' · '+Math.ceil(q.seconds-q.elapsed)+' s left':s==='none'&&!sample?'🔵 Connect your ball, or press Practice':'▶ Press Start hunt';}
  if(recording)return '⏺ Recording '+fix(handlers.explore.recordedSeconds,1)+' s';
  return '🤚 Move the ball!';
 }

 // ---------- Dot's bubble ----------
 function countStars(){return Object.values(prefs.stars).filter(Boolean).length;}
 function bubbleText(){
  if(screen==='map'){const got=countStars();return got?`⭐ ${got} stars! Pick a mission.`:'👋 Hi! Pick a mission.';}
  if(phase==='guess')return '🎯 Guess first!';
  if(phase==='result'&&bubble)return bubble;
  return st().steps.map(x=>x[0]).join(' ➜ ');
 }
 function bubbleLine(){
  if(screen==='map')return LINES.welcome;
  if(phase==='guess')return LINES.guess;
  if(screen==='quake'&&handlers.quake.calming)return LINES.quiet;
  return st().voice;
 }

 // ---------- Render ----------
 let dirty=true,tilesAt=0,sideKey='',trialsKey='',compareKey='';
 function renderMap(){
  $$('[data-sci-stars]').forEach(n=>{const s=STATIONS[n.dataset.sciStars];n.innerHTML=s.missions.map(m=>`<i class="${prefs.stars[m.id]==='ball'?'is-gold':prefs.stars[m.id]?'is-practice':''}">★</i>`).join('');});
  $('[data-sci-dot]').innerHTML=dotSVG('happy');
  $('[data-sci-bubble]').textContent=bubbleText();
 }
 function renderStation(){
  const s=st();
  section.style.setProperty('--sci-tab',s.color);
  $('[data-sci-badge]').textContent=s.emoji;$('[data-sci-title]').textContent=s.name;
  $('[data-sci-mission-stars]').innerHTML=s.missions.map(m=>`<i class="${prefs.stars[m.id]==='ball'?'is-gold':prefs.stars[m.id]?'is-practice':''}" title="${esc(m.goal)}">★</i>`).join('');
  $('[data-sci-steps]').innerHTML=stepsHTML();
  $('[data-sci-science]').textContent=s.science;
  $('[data-sci-formula]').replaceChildren(...s.formula.map(f=>el('li','',f)));
  const sk=screen+'|'+prefs.explore.join()+'|'+prefs.rate+'|'+prefs.guessFirst;
  if(sk!==sideKey){sideKey=sk;$('[data-sci-settings]').innerHTML=settingsHTML();}
  $('[data-sci-missions]').innerHTML=missionsHTML();
  const ge=$('[data-sci-guess]'),gh=guessHTML();ge.hidden=!gh;ge.innerHTML=gh;
  const re=$('[data-sci-result]'),rh=resultHTML();re.hidden=!rh;re.innerHTML=rh;
  $('[data-sci-go-card]').hidden=phase==='guess';
  const explore=screen==='explore';
  $('[data-sci-explore]').hidden=!explore;
  $('.sci-notebook .sci-viewbar').hidden=explore;$('[data-sci-graphs]').hidden=explore;
  if(!captured[screen])view='live';
  refreshNotebook();
  $$('[data-sci-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.sciView===view)));
  $$('[data-sci-slow]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.sciSlow===prefs.slow)));
  const tb=$('[data-sci-trial-label]');tb.disabled=!captured[screen];tb.textContent=overlayTrials(screen)?'Compare '+overlayTrials(screen).length:captured[screen]?.n?'Trial '+captured[screen].n:'Last trial';
  $('[data-sci-hint]').textContent=view==='trial'&&captured[screen]?.source==='sample'?'🧸 Pretend data':'';
  $('[data-sci-replay]').disabled=!stageTrial();
  $('[data-sci-finish]').hidden=screen!=='swing'||!handlers.swing.swinging;
  $('[data-sci-quake-start]').hidden=screen!=='quake'||handlers.quake.running||!!sample||sourceState()==='none';
  const rec=$('[data-sci-record]');rec.hidden=!explore;rec.textContent=recording?'⏹ Stop':'⏺ Record';
  const sb=$('[data-sci-sample]');sb.innerHTML=sample?'■ Stop':'▶ Practice <small>pretend data</small>';sb.setAttribute('aria-pressed',String(!!sample));
  $('[data-sci-dot-side]').innerHTML=dotSVG(phase==='result'?mood:'happy');
  $('[data-sci-bubble-side]').textContent=bubbleText();
 }
 function refreshNotebook(){
  const t=captured[screen],k=screen+'|'+(trials[screen]||[]).map(x=>x.n+':'+x.label).join()+'|'+(t?.n??t?.at??'')+'|'+events.length+'|'+(recording?1:0)+'|'+[...(compare[screen]||[])].join();
  if(k!==trialsKey){trialsKey=k;$('[data-sci-trials]').innerHTML=trialsHTML();}
  const ck=k+'|'+(trials[screen]?metricFor(screen):'')+'|'+prefs.swingLengthCm;
  if(ck!==compareKey){compareKey=ck;const box=$('[data-sci-compare]'),html=screen==='explore'?'':compareHTML();box.hidden=!html;box.innerHTML=html;if(html)drawBars();}
 }
 function renderAll(){
  paintSource();
  const map=screen==='map';
  section.dataset.sciScreen=screen;
  $('[data-sci-map-view]').hidden=!map;$('[data-sci-station-view]').hidden=map;
  $('[data-sci-home]').hidden=!map;$('[data-sci-map]').hidden=map;paintBallHint();
  $('[data-sci-star-total]').textContent=String(countStars());
  if(map)renderMap();else renderStation();
  dirty=true;paint(true);
 }
 function paint(force=false){
  const now=performance.now();paintSource();paintMoveCard();
  if(screen==='map')return;
  if(force||now-tilesAt>150){tilesAt=now;const se=$('[data-sci-status]'),txt=statusText();if(se.textContent!==txt)se.textContent=txt;
   $('[data-sci-finish]').hidden=screen!=='swing'||!handlers.swing.swinging;
   $('[data-sci-quake-start]').hidden=screen!=='quake'||handlers.quake.running||!!sample||sourceState()==='none';
   if(screen==='explore'){const r=$('[data-sci-record]');r.textContent=recording?'⏹ Stop · '+fix(handlers.explore.recordedSeconds,0)+' s':'⏺ Record';}
   refreshNotebook();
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
  if(screen!=='map'){if(dirty||now-tilesAt>150)paint();if($('[data-sci-report-view]').hidden&&st().stage)stage.draw(now);}
  raf=requestAnimationFrame(frame);
 }
 function start(){if(active)return;active=true;lastFrame=0;raf=requestAnimationFrame(frame);}
 function stop(){active=false;if(raf)cancelAnimationFrame(raf);raf=0;paintMoveCard();}

 // ---------- Moving around ----------
 function resetHandlers(){for(const h of Object.values(handlers))h.reset();handlers.swing.setLength(prefs.swingLengthCm/100);quakeSeen=0;}
 function openStation(id){
  if(!STATIONS[id])return;
  if(sample)stopSample();if(recording)stopRecording();
  screen=id;guess=null;bubble='';mood='happy';
  phase=STATIONS[id].guess&&prefs.guessFirst?'guess':'test';
  view=captured[id]?'trial':'live';
  resetHandlers();lastMotionAt=0;syncStage();renderAll();
  speak(phase==='guess'?LINES.guess:STATIONS[id].voice,2);
  const top=section.getBoundingClientRect().top+window.scrollY-70;if(window.scrollY>top)window.scrollTo?.({top:Math.max(0,top),behavior:'smooth'});
 }
 function openMap(){
  if(sample)stopSample();if(recording)stopRecording();
  screen='map';phase='guess';hush();resetHandlers();renderAll();
 }
 function beginTest(){
  phase='test';view='live';bubble='';
  resetHandlers();lastMotionAt=0;syncStage();renderAll();speak(st().voice,2);
 }
 function startQuake(){resetHandlers();handlers.quake.start();phase='test';view='live';lastMotionAt=performance.now();speak(LINES.quiet,2);syncStage();renderAll();}

 // ---------- Practice (pretend) data ----------
 function startSample(){
  if(phase==='guess'||phase==='result')phase='test';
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
  // Close the trial as if the ball had come to rest.
  if(finished){if(kind==='spin')handlers.spin.end();if(kind==='swing')handlers.swing.end();if(kind==='bounce')handlers.bounce.end();if(kind==='shake')handlers.shake.end();if(kind==='quake')handlers.quake.end();if(kind==='explore')stopRecording();}
  else if(kind==='explore'&&recording)stopRecording();
  sample=null;
  if(!finished)resetHandlers();
  renderAll();
 }

 // ---------- Sensor explorer recording ----------
 function startRecording(){handlers.explore.start({rate:+prefs.rate||100});recording={source:sample?'sample':'ball'};view='live';renderAll();}
 function stopRecording(){
  const r=handlers.explore.stop(),src=recording?.source;recording=null;
  if(r&&r.rows.length>2){captured.explore={...r,source:src,at:Date.now()};view='trial';chime('trial');
   const ns=checkStars('explore',captured.explore);ns.forEach((m,i)=>setTimeout(()=>toast('⭐',m.src==='sample'?'Practice star':'Star!',m.goal,m.src),300+i*900));persist();}
  renderAll();
 }

 // ---------- Record book ----------
 function recordsHTML(){
  const rows=KINDS.flatMap(k=>(STATIONS[k].records||[]).map(r=>({...r,kind:k,rec:prefs.records[r.id]})));
  return `<header><p>BallZ Science Lab</p><h1>🏆 Record book</h1></header>
   <div class="sci-record-grid">${rows.map(r=>`<div class="sci-record" style="--c:${STATIONS[r.kind].color}"><span aria-hidden="true">${STATIONS[r.kind].emoji}</span><small>${esc(r.label)}</small><strong>${r.rec?fix(r.rec.value,r.digits):'–'}<em>${esc(r.unit)}</em></strong>${r.rec?.source==='sample'?'<i>🧸 practice</i>':r.rec?'<i>📏 your ball</i>':'<i>Not yet!</i>'}</div>`).join('')}</div>
   <p class="sci-help">Records with your ball always beat practice records.</p>`;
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
  let out=C.toCSV(['trial','run','data',...keys.map(k=>s.metrics[k][0]+(s.metrics[k][1]?' ('+s.metrics[k][1]+')':''))],list.map(x=>[x.n,cell(x.label),x.source==='sample'?'pretend':'ball',...keys.map(k=>cell(s.metrics[k][2](x)))]));
  if(kind==='bounce'&&t?.bounces?.length)out+='\nTrial '+t.n+' bounces\n'+C.toCSV(['bounce','air time (s)','height (m worked out)','energy kept','bounciness','floor touch (s)','hit (g)'],t.bounces.map(b=>[b.n,b.airtime,b.height,b.kept,b.e,b.contact,b.impactG].map(cell)));
  if(kind==='quake'&&t?.monsters?.length)out+='\nTrial '+t.n+' quakes\n'+C.toCSV(['time (s)','size (mg)','monster'],t.monsters.map(m=>[m.t,m.peak,m.tier].map(cell)));
  if(t?.trace){
   const tr=t.trace,cols=Object.keys(tr).filter(k=>!['time','fall','speed','velocity'].includes(k)),names={accel:'g-force (g)',rpm:'spin (RPM)',turns:'turns',height:'height (m worked out)',omega:'turning rate (rad/s)',shake:'shake (g)',mg:'wobble (mg)'};
   out+='\nTrial '+t.n+' graph data\n'+C.toCSV(['time (s)',...cols.map(c=>names[c]||c)],tr.time.map((x,i)=>[x,...cols.map(c=>cell(tr[c][i]))]));
  }
  return out;
 }
 function downloadCSV(kind=screen){
  const csv=csvFor(kind);if(!csv){toast('📄','Nothing yet','Do a test first','sample');return;}
  download('ballz-science-'+kind+'-'+stamp()+'.csv',new Blob([csv],{type:'text/csv'}));
 }

 // ---------- Lab report and science fair ----------
 function tableHTML(t){return `<table class="sci-table"><thead><tr>${t.head.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;}
 function trialsTable(kind){
  const s=STATIONS[kind],cols=s.cols.map(k=>s.metrics[k]),list=trials[kind];
  return tableHTML({head:['Trial','Run',...cols.map(c=>c[0]+(c[1]?' ('+c[1]+')':''))],rows:list.map(t=>[t.n+(t.source==='sample'?' (pretend)':''),t.label||'–',...cols.map(c=>fix(c[2](t),c[3]))])});
 }
 function reportGraphs(kind){const t=captured[kind];return t?.trace?trialSpecs(kind,[t]):[];}
 function openPaper(html,after){
  const paper=$('[data-sci-paper]');paper.innerHTML=html;paper.dataset.mode=paperMode;
  $('[data-sci-report-csv]').hidden=paperMode==='records';
  $('[data-sci-report-view]').hidden=false;document.body.classList.add('sci-printing');
  requestAnimationFrame(()=>after?.());
  $('[data-sci-report-close]').focus();
 }
 function openReport(){
  const s=st(),t=captured[screen];
  if(!s||!t||!s.results){toast('📄','Nothing yet','Do a test first','sample');return;}
  paperMode='report';
  const date=new Date(t.at||Date.now()).toLocaleDateString(undefined,{year:'numeric',month:'long',day:'numeric'}),list=trials[screen];
  openPaper(`<header><p>BallZ Science Lab report</p><h1>${s.emoji} ${esc(s.name)}</h1><div class="sci-meta"><label>Scientist <input type="text" placeholder="Your name" maxlength="40" value="${esc(prefs.fair.name||'')}" data-sci-name></label><span>${date}</span><span>${t.source==='sample'?'Pretend data':'Measured with Ball2'}</span></div></header>
   <section><h2>Results${t.label?' · '+esc(t.label):''}</h2><dl class="sci-facts">${s.results(t).map(r=>`<div><dt>${esc(r.label)} <small>${r.kind==='measured'?'measured':'worked out'}</small></dt><dd>${r.value} ${esc(r.unit)}</dd></div>`).join('')}</dl></section>
   <section class="sci-paper-graphs">${reportGraphs(screen).map((g,i)=>`<figure><figcaption>${g.title}</figcaption><canvas data-sci-report-graph="${i}"></canvas></figure>`).join('')}</section>
   ${list.length>1?`<section><h2>All trials</h2>${trialsTable(screen)}<figure class="sci-paper-bars"><figcaption>Averages with spread</figcaption><canvas data-sci-paper-bars></canvas></figure></section>`:''}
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
  if(!groups.length)return 'Do some tests first, then I can help you start this.';
  const unit=m[1]?' '+m[1]:'',name=m[0].toLowerCase(),parts=[],sorted=[...groups].sort((a,b)=>b.mean-a.mean);
  if(groups.length===1){const g=groups[0];parts.push(`Over ${many(g.n,'trial')}, the average ${name} was ${fix(g.mean,m[3])}${unit}${g.n>1?` (spread ± ${fix(g.sd,m[3])}${unit})`:''}.`);}
  else{
   const a=sorted[0],b=sorted.at(-1);
   parts.push(`The ${name} was highest for “${a.name}” (average ${fix(a.mean,m[3])}${unit}) and lowest for “${b.name}” (average ${fix(b.mean,m[3])}${unit}).`);
   parts.push(a.n>1&&b.n>1?(a.mean-b.mean>(a.sd||0)+(b.sd||0)?'The difference is bigger than the spread between my repeats, so it is probably real.':'The difference is smaller than the spread between my repeats, so I need more trials to be sure.'):'I should repeat each test at least 3 times to be sure.');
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
   <label class="sci-fair-kind sci-noprint">Mission <select data-sci-fair-kind>${KINDS.map(k=>`<option value="${k}" ${k===kind?'selected':''}>${STATIONS[k].emoji} ${STATIONS[k].name}</option>`).join('')}</select></label></div></header>
   <ol class="sci-fair-steps">
   <li><h2>❓ Question</h2><div class="sci-fair-chips sci-noprint">${s.questions.map(q=>`<button type="button" class="sci-chip" data-sci-fair-question="${esc(q)}">${esc(q)}</button>`).join('')}</div>${field('question','What do you want to find out?','Pick one above or write your own.',2)}</li>
   <li><h2>🤔 My guess</h2>${field('hypothesis','What do you think will happen, and why?','I think … because …',3)}</li>
   <li><h2>🔀 What I changed</h2>${field('variable','What did you change?','Name each run with it in “Name this run”.',1)}${field('controls','What did you keep the same?','The same ball, the same height…',2)}</li>
   <li><h2>🛠️ Method</h2><p>${esc(s.name)}: ${esc(how)}. I repeated each test and named each run. The Ball2 sensor measured the motion 800 times a second.</p></li>
   <li><h2>📊 Results</h2>${list.length?`${trialsTable(kind)}<figure class="sci-paper-bars"><figcaption>Average ${esc(m[0].toLowerCase())} for each run, with spread (± 1 standard deviation)</figcaption><canvas data-sci-fair-bars></canvas></figure>${tableHTML({head:['Run','Trials','Average'+(m[1]?' ('+m[1]+')':''),'Spread'],rows:groups.map(g=>[g.name,g.n,fix(g.mean,m[3]),g.n>1?'± '+fix(g.sd,m[3]):'–'])})}<label class="sci-inline sci-noprint">Measure ${metricSelect(kind)}</label>`:`<p class="sci-fair-empty">No ${esc(s.name.toLowerCase())} tests yet. Do at least 3 for each thing you change.</p>`}</li>
   <li><h2>💡 Conclusion</h2>${field('conclusion','What did you find out? Was your guess right?','The results show that …',4)}<button type="button" class="sci-btn sci-quiet-btn sci-noprint" data-sci-fair-draft>✨ Help me start it</button></li>
   <li><h2>🧠 The science</h2><p>${esc(s.science)}</p><ul class="sci-formula">${s.formula.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></li>
   </ol>`;
 }
 function openFair(){paperMode='fair';openPaper(fairHTML(),drawFairBars);}
 function openRecords(){paperMode='records';openPaper(recordsHTML());}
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
  const b=ev.target.closest('button,[data-sci-pick]');if(!b||!section.contains(b))return;
  const d=b.dataset;
  if('sciHome' in d){if(typeof showPage==='function')showPage('home');return;}
  if('sciMap' in d){openMap();return;}
  if(d.sciGo){openStation(d.sciGo);return;}
  if('sciHear' in d){speak(bubbleLine(),3);return;}
  if(d.sciGuess){guess=+d.sciGuess;chime('pop');beginTest();return;}
  if('sciSkip' in d){guess=null;beginTest();return;}
  if('sciAgain' in d){guess=null;if(st().guess&&prefs.guessFirst){phase='guess';view='live';renderAll();speak(LINES.guess,2);}else beginTest();return;}
  if(d.sciView){if(d.sciView==='trial'&&!captured[screen])return;view=d.sciView;syncStage();if(view==='trial')stage.replay();renderAll();return;}
  if(d.sciSlow){prefs.slow=+d.sciSlow;stage.slow=prefs.slow;persist();if(stageTrial())stage.replay();renderAll();return;}
  if('sciReplay' in d){stage.replay();return;}
  if('sciSample' in d){sample?stopSample():startSample();return;}
  if('sciFinish' in d){handlers.swing.end();renderAll();return;}
  if('sciQuakeStart' in d){startQuake();return;}
  if('sciRecord' in d){if(recording){if(sample)stopSample();else stopRecording();}else{events.length=0;handlers.explore.reset();startRecording();}return;}
  if('sciCsv' in d){downloadCSV();return;}
  if('sciReportCsv' in d){downloadCSV(paperMode==='fair'?fairData().kind:screen);return;}
  if('sciReport' in d){openReport();return;}
  if('sciFair' in d){openFair();return;}
  if('sciRecords' in d){openRecords();return;}
  if('sciReportClose' in d){closeReport();return;}
  if('sciPrint' in d){window.print();return;}
  if('sciClear' in d){trials[screen]=[];captured[screen]=null;compare[screen].clear();view='live';if(phase==='result')phase='test';syncStage();persist();renderAll();return;}
  if(d.sciFairQuestion){const t=$('[data-sci-fair-field="question"]');if(t){t.value=d.sciFairQuestion;saveFair(t);fit(t);}const title=$('[data-sci-fair-field="title"]');if(title){title.value=d.sciFairQuestion;saveFair(title);fit(title);}return;}
  if('sciFairDraft' in d){const t=$('[data-sci-fair-field="conclusion"]');if(t){t.value=(t.value.trim()?t.value.trim()+'\n\n':'')+fairDraft(fairData().kind);saveFair(t);fit(t);t.focus();}return;}
  if(d.sciPick){const t=trials[screen].find(x=>String(x.n)===d.sciPick);if(t){captured[screen]=t;compare[screen].clear();view='trial';phase='result';syncStage();if(stageTrial())stage.replay();renderAll();}return;}
  if(d.sciChannel){const id=d.sciChannel,set=new Set(prefs.explore);set.has(id)?set.delete(id):set.add(id);prefs.explore=C.CHANNELS.map(c=>c.id).filter(x=>set.has(x));persist();sideKey='';renderAll();$('[data-sci-channel="'+id+'"]')?.focus();return;}
 });
 section.addEventListener('keydown',ev=>{
  if(ev.key==='Enter'&&ev.target.dataset?.sciPick){ev.target.click();return;}
  if(ev.key==='Escape'&&!$('[data-sci-report-view]').hidden){closeReport();ev.preventDefault();ev.stopPropagation();}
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
  if(t.matches('[data-sci-guess-first]')){prefs.guessFirst=t.checked;persist();sideKey='';if(!t.checked&&phase==='guess')beginTest();else renderAll();}
  if(t.matches('[data-sci-overlay]')){const n=+t.dataset.sciOverlay,set=compare[screen];t.checked?set.add(n):set.delete(n);if(set.size)view='trial';syncStage();renderAll();}
  if(t.matches('[data-sci-metric]')){const k=paperOpen&&paperMode==='fair'?fairData().kind:screen;prefs.metric[k]=t.value;persist();compareKey='';renderAll();if(paperOpen){if(paperMode==='fair')openFair();else drawPaperGraphs(screen);}}
  if(t.matches('[data-sci-fair-kind]')){fairData().kind=t.value;persist();openFair();}
 });
 section.addEventListener('toggle',ev=>{if(ev.target.matches?.('[data-sci-notebook]')){$('[data-sci-graphs]').dataset.key='';compareKey='';dirty=true;}},true);
 window.addEventListener('afterprint',()=>{if($('[data-sci-report-view]').hidden)document.body.classList.remove('sci-printing');});
 window.addEventListener('resize',()=>{dirty=true;compareKey='';if(!$('[data-sci-report-view]').hidden){if(paperMode==='fair')drawFairBars();else if(paperMode==='report')drawPaperGraphs(screen);}});

 // ---------- Ball2 way out ----------
 // Every experiment move is a measurement, so the way out is the big gesture
 // the station does not measure: shake (toss at the Shake station). On the map
 // and while guessing, either one works. Explore records everything, so it
 // keeps the on-screen Missions button.
 const SM=window.BallZMenuMotion,SI=window.BallZInternet;
 const exitNav=SM?.ButtonNavigation&&SI?.MotionInput&&typeof ImpactDetector!=='undefined'&&typeof ShakeDetector!=='undefined'?new SM.ButtonNavigation(new SI.MotionInput({Impact:ImpactDetector,Shake:ShakeDetector}),ShakeDetector,{tossChoice:true}):null;
 function exitMoves(){
  if(screen==='map'||phase==='guess')return ['menu','back'];
  if(screen==='explore')return [];
  return screen==='shake'?['back']:['menu'];
 }
 function paintBallHint(){
  const h=$('[data-sci-ball-hint]');if(!h)return;
  const moves=exitMoves(),ball=performance.now()-lastBallAt<4000;
  const t=!moves.length?'':(moves[0]==='back'?'Toss':'Shake')+(screen==='map'?' for Home':' for missions');
  h.hidden=!ball||!t;if(h.textContent!==t)h.textContent=t;
 }
 function ballExit(a,g,dt){
  if(!exitNav||!$('[data-sci-report-view]').hidden)return false;
  let up=[0,1,0];try{if(typeof invRotate==='function')up=invRotate([0,1,0]);}catch{}
  if(!exitNav.active){exitNav.setGameplayPause?.(false);exitNav.start();}
  exitNav.push(a,g,dt,up);
  const {action}=exitNav.frame();
  if(action==='fault'){exitNav.start();return false;}
  if(!action||!exitMoves().includes(action))return false;
  exitNav.start();
  if(screen==='map'){if(typeof showPage==='function')showPage('home');}
  else openMap();
  return true;
 }

 // ---------- Platform hookup ----------
 const adapter={
  enter(){start();renderAll();if(screen==='map')setTimeout(()=>{if(!section.hidden&&screen==='map')speak(LINES.welcome,2);},500);},
  leave(){exitNav?.stop();if(sample)stopSample();if(recording)stopRecording();if(!$('[data-sci-report-view]').hidden)closeReport();hush();stop();},
  suspend(){if(recording&&!sample)stopRecording();},
  phase(){dirty=true;},
  sample(a,g,dt){
   const fresh=performance.now()-lastBallAt>4000;
   lastBallAt=performance.now();if(fresh)paintBallHint();
   if(sample)return; // practice data owns the screen until it stops
   if(ballExit(a,g,dt||1/C.HZ))return;
   feed(a,g,dt||1/C.HZ);dirty=true;
  }
 };
 window.BallZPlatform?.register('science',adapter);
 window.BallZScienceLab={adapter,get screen(){return screen;},get phase(){return phase;},open:openStation,map:openMap,startSample,stopSample,trials,captured,csvFor,compare,openFair,openRecords,fairDraft,STATIONS,LINES};
 renderAll();
 // Opening #science directly runs before the router knows this route.
 if(!section.hidden)adapter.enter();
})();

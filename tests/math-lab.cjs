/* Math Lab: problems for every age are right, answer choices are fair, rounds
   and scorecards add up, celebrations fit the age and score, the Ball2 shake,
   toss and spin readers count real motion, and the lab and the Labs tile are
   wired into the page. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dist=path.join(__dirname,'..','dist'),read=f=>fs.readFileSync(path.join(dist,f),'utf8');
const C=require(path.join(dist,'math/math-core.js'));

// 1. Ages 4..11 and the top choice reads exactly "12+".
assert.deepEqual(C.AGES,[4,5,6,7,8,9,10,11,12]);
assert.equal(C.ageLabel(12),'12+');assert.equal(C.ageLabel(7),'7');
assert.equal(C.band(4),'little');assert.equal(C.band(6),'little');assert.equal(C.band(7),'middle');assert.equal(C.band(9),'middle');assert.equal(C.band(10),'big');assert.equal(C.band(12),'big');
assert.equal(C.normAge(30),12);assert.equal(C.normAge(1),4);

// 2. Exact number labels.
assert.equal(C.frac(5,4),'1 1/4');assert.equal(C.frac(2,4),'1/2');assert.equal(C.frac(8,4),'2');assert.equal(C.frac(-3,2),'\u22121 1/2');assert.equal(C.frac(7,3),'2 1/3');
assert.equal(C.tenths(7),'0.7');assert.equal(C.tenths(12),'1.2');assert.equal(C.tenths(20),'2');assert.equal(C.halves(5),'2.5');assert.equal(C.neg(-4),'\u22124');
assert.equal(C.numberCue(0),'zero');assert.equal(C.numberCue(20),'twenty');assert.equal(C.numberCue(70),'seventy');assert.equal(C.numberCue(100),'one hundred');assert.equal(C.numberCue(21),null);assert.equal(C.numberCue(2.5),null);

// 3. Every problem for every game and age: the answer is one of the options and
//    plain arithmetic questions are checked by evaluating them independently.
const plain=q=>q.replace(/\u2212/g,'-').replace(/\u00d7/g,'*').replace(/\u00f7/g,'/');
function valueOf(p){
 if(p.mode==='dial'||p.mode==='hop')return p.answer;
 return p.choices[p.answer].value;
}
let checked=0;
for(const game of ['shake','toss','hop','dice','quiz'])for(const age of C.AGES){
 const r=C.rng(1000+age*17+game.length*3);
 for(let i=0;i<600;i++){
  const p=C.makeProblem(game,age,r);
  assert.equal(p.game,game);assert(p.q&&typeof p.q==='string');
  if(p.mode==='dial'){
   assert(Number.isInteger(p.answer)&&p.answer>=p.min&&p.answer<=p.max,game+age+' dial '+p.q);
   assert(age<=7,'only young ages dial');
  }else if(p.mode==='choice'){
   assert(p.answer>=0&&p.answer<p.choices.length,game+age+' '+p.q);
   const labels=p.choices.map(c=>c.label);assert.equal(new Set(labels).size,labels.length,'no repeated choices '+labels);
   if(p.layout==='side')assert.equal(p.choices.length,2);
   else{
    assert(p.choices.length===(age<=6?3:4),'3 choices for little kids, 4 for older');
    if(typeof p.choices[0].value==='number'){const v=p.choices.map(c=>c.value);assert.deepEqual(v,[...v].sort((a,b)=>a-b),'choices go smallest to biggest');}
   }
  }else if(p.mode==='hop'){
   assert(p.answer>=p.lo&&p.answer<=p.hi&&p.start>=p.lo&&p.start<=p.hi,'hop stays on the line '+p.q);
   assert(p.hi-p.lo<=20,'short number lines');
   assert(Math.abs(p.answer-p.start)<=10||age===4,'at most 10 hops '+p.q);
  }else assert.fail('mode '+p.mode);
  const q=plain(p.q);
  if(/^[\d\s+\-*/.]+$/.test(q)&&!/\d\/\d/.test(p.q.replace(/\u00f7/g,''))){
   const want=Function('return ('+q+')')();
   const got=game==='hop'&&p.step>1?valueOf(p)*p.step:game==='hop'&&p.unit===C.tenths?valueOf(p)/10:valueOf(p);
   assert(Math.abs(want-got)<1e-9,game+' age '+age+': '+p.q+' should be '+want+', got '+got);checked++;
  }
 }
}
assert(checked>3000,'checked many arithmetic answers independently: '+checked);
// spot checks of the trickier kinds
{
 const r=C.rng(7);
 for(let i=0;i<400;i++){
  const p=C.hopProblem(12,r);const toNum=s=>{const m=s.replace('\u2212','-').match(/^(-?)(?:(\d+) )?(\d+)(?:\/(\d+))?$/);if(!m)return NaN;const sign=m[1]?-1:1;if(!m[4])return sign*+m[3];return sign*((+m[2]||0)+(+m[3])/(+m[4]));};
  const [a,op,b]=p.q.split(' ').reduce((acc,t)=>{if(t==='+'||t==='\u2212'){acc.push(t);acc.push('');}else acc[acc.length-1]=(acc[acc.length-1]?acc[acc.length-1]+' ':'')+t;return acc;},['']);
  const want=op==='+'?toNum(a)+toNum(b):toNum(a)-toNum(b);
  assert(Math.abs(want-p.answer/4)<1e-9,'fraction hop '+p.q+' '+p.answer);
 }
 for(let i=0;i<300;i++){const d=C.rollDice(11,r),p=C.diceProblem(11,d,r);assert.equal(p.choices[p.answer].value,d[0]+d[1]+d[2],'average kept in thirds');assert.equal(p.choices[p.answer].label,C.frac(d[0]+d[1]+d[2],3));}
 for(let i=0;i<300;i++){const d=C.rollDice(12,r);assert.equal(d.length,4);assert.notEqual(d[0]*d[3],d[2]*d[1],'fractions never tie');const p=C.diceProblem(12,d,r);assert.equal(p.choices[p.answer].value,d[0]/d[1]>d[2]/d[3]?'left':'right');}
 for(let i=0;i<300;i++){const d=C.rollDice(10,r),p=C.diceProblem(10,d,r),n=d[0]*10+d[1];assert.equal(p.choices[p.answer].value,Math.round(n/10)*10);}
 assert.equal(C.diceProblem(10,[4,5],C.rng(1)).choices.find(c=>c.value===50)?.value,50,'45 rounds up to 50');
 for(let i=0;i<300;i++){const p=C.QUIZ[10][0](r),[a,b]=p.visual.left,[c,d]=p.visual.right;assert.equal(p.choices[p.answer].value,a/b>c/d?'left':'right');}
 for(let i=0;i<300;i++){const p=C.QUIZ[12][1](r),m=p.q.match(/^x \+ (\d+) = (\d+)$/),n=p.q.match(/^(\d+)x = (\d+)$/),x=p.choices[p.answer].value;
  if(m)assert.equal(x+ +m[1],+m[2]);else{assert(n);assert.equal(+n[1]*x,+n[2]);}}
 for(let i=0;i<300;i++){const p=C.quizProblem(9,r);if(p.kind==='clock'){const [h,m]=p.choices[p.answer].label.split(':').map(Number);assert.equal(h,p.visual.h);assert.equal(m,p.visual.m);}}
 for(let i=0;i<300;i++){const p=C.tossProblem(12,r),t=p.terms,step=t[1]-t[0],ratio=t[1]/t[0];
  const v=p.choices[p.answer].value;assert(v===t[2]+step||v===t[2]*ratio,'next term '+p.q);}
 for(let i=0;i<300;i++){const p=C.shakeProblem(10,r),[T,s]=p.q.split(' \u00f7 ').map(Number);assert.equal(C.shakeValue(p,C.shakesNeeded(p)),0,'every group shaken away');assert.equal(p.choices[p.answer].value,T/s);}
 for(let i=0;i<300;i++){const p=C.shakeProblem(12,r);assert.equal(C.shakeValue(p,C.shakesNeeded(p)),p.choices[p.answer].value,'doubling ends on the answer');}
 for(let i=0;i<300;i++){const p=C.shakeProblem(6,r);assert.equal(C.shakeValue(p,C.shakesNeeded(p)),p.answer,'shakes add up to the answer');}
}

// 4. Rounds: 10 problems, two tries each, a homework-style scorecard.
{
 const round=new C.Round('quiz',8,{seed:42});
 assert.equal(round.total,10);
 let i=0;
 while(!round.done){
  const p=round.next();assert(p);
  const right=p.answer,wrong=(right+1)%p.choices.length;
  if(i%3===0){assert.deepEqual(round.submit(wrong),{ok:false,final:false,retry:true});const r2=round.submit(right);assert(r2.ok&&r2.final);assert.equal(r2.row.tries,2);assert.equal(r2.row.given,p.choices[wrong].label,'scorecard keeps the first answer');}
  else if(i%3===1){const r1=round.submit(wrong);assert(!r1.final);const r2=round.submit(wrong);assert(!r2.ok&&r2.final);assert.equal(r2.row.answer,p.choices[right].label);}
  else{const r1=round.submit(right);assert(r1.ok&&r1.final);}
  i++;
 }
 assert.equal(round.results.length,10);assert.equal(round.correct,round.results.filter(r=>r.ok).length);
 assert.equal(round.correct,7);assert.equal(round.next(),null);
 assert(round.results.every((r,k)=>r.n===k+1&&r.q&&r.answer!==undefined));
}

// 5. Celebrations: big for everyone, kinder words for a low score, sillier titles for a great one, different by age.
assert.equal(C.tierOf(3),'finish');assert.equal(C.tierOf(5),'good');assert.equal(C.tierOf(8),'great');assert.equal(C.tierOf(10),'perfect');
for(const age of C.AGES)for(const n of [0,4,6,9,10]){const c=C.celebration(age,n,10,()=>0);assert(c.title&&c.cheer);assert(c.stars>=1);}
assert.match(C.celebration(5,2,10,()=>0).title,/finished|did it/i,'a low score still finishes with a cheer');
assert.match(C.celebration(12,2,10,()=>0).title,/finished/i);
assert.notEqual(C.celebration(5,10).band,C.celebration(12,10).band);
assert(C.TITLES.big.great.some(t=>/lawyer/i.test(t)),'the math lawyer lives');

// 6. Ball2 readers, in real units (m/s², rad/s) at 800 Hz.
const dt=1/800,still=n=>Array.from({length:n},()=>[0,9.81,0]);
function shakeSignal(cycles,hz=3,amp=20){const n=Math.round(cycles/hz*800);return Array.from({length:n},(_,i)=>{const s=Math.sin(i/800*2*Math.PI*hz);return [s*amp,9.81+s*amp*.2,0];});}
{
 for(const cycles of [1,3,5,8]){const s=new C.ShakeCounter();let n=0;for(const a of [...still(800),...shakeSignal(cycles),...still(800)])n+=s.push(a,dt);assert.equal(n,cycles,'shake '+cycles+' times reads '+cycles);}
 const s=new C.ShakeCounter();let n=0;for(const a of still(8000))n+=s.push(a,dt);assert.equal(n,0,'a resting ball never counts');
 const s2=new C.ShakeCounter();n=0;for(const a of shakeSignal(4,3,2.5))n+=s2.push(a,dt);assert.equal(n,0,'a gentle wobble is not a shake');
 assert.equal(s.push([NaN,0,0],dt),0);assert.equal(s.push([0,9.8,0],-1),0);
}
{
 const flight=(air)=>[...still(400),...Array.from({length:60},()=>[0,22,0]),...Array.from({length:Math.round(air*800)},()=>[0,.5,0]),...Array.from({length:30},()=>[0,30,0]),...still(400)];
 const t=new C.TossCatcher();let tosses=[];for(const a of [...flight(.35),...flight(.5),...flight(.25)]){const e=t.push(a,dt);if(e)tosses.push(e.air);}
 assert.equal(tosses.length,3,'three tosses');assert(Math.abs(tosses[1]-.5)<.01,'air time measured');
 const t2=new C.TossCatcher();let n=0;for(const a of [...still(800),...Array.from({length:40},()=>[0,.5,0]),...still(800)])n+=t2.push(a,dt)?1:0;assert.equal(n,0,'a tiny bump is not a toss');
 const t3=new C.TossCatcher();n=0;for(const a of [...still(400),...shakeSignal(5)])n+=t3.push(a,dt)?1:0;assert.equal(n,0,'shaking is not tossing');
}
{
 const sp=new C.SpinRoller();let rolls=0;
 for(let i=0;i<800;i++)rolls+=sp.push([0,12,0],dt)?1:0; // 12 rad/s for 1 s = 1.9 turns
 assert.equal(rolls,1,'one spin, one roll');
 for(let i=0;i<800;i++)rolls+=sp.push([0,0,0],dt)?1:0;
 for(let i=0;i<800;i++)rolls+=sp.push([0,-12,0],dt)?1:0;
 assert.equal(rolls,2,'spin again after stopping, either way');
 const sh=new C.SpinRoller();let n=0;for(let i=0;i<4000;i++)n+=sh.push([0,14*Math.sin(i/800*2*Math.PI*4),0],dt)?1:0;assert.equal(n,0,'shaking back and forth never rolls');
}

// 7. Wiring: route, lazy files, sections, Labs tile and Labs hub.
const html=read('index.html');
assert.equal(html,read('putt-club.html'),'both entry pages match');
assert(html.includes('<section id="math" class="page" aria-label="Math Lab" hidden></section>'));
assert(/<template data-bz-game="math"><link rel="stylesheet" href="math\/math\.css\?v=\d+"><script src="math\/math-core\.js\?v=\d+" defer><\/script><script src="math\/math-lab\.js\?v=\d+" defer><\/script><\/template>/.test(html));
assert(html.includes('console-shell/math-lab-route.js'));
assert(html.includes("'math','science'")&&html.includes("math:'Math Lab'"));
assert(/data-page="math" data-art="math-lab"/.test(html),'Math Lab card for the console');
const shelf=html.match(/<div class="bz-shelf"[\s\S]*?<\/div>/)[0];
const order=[...shelf.matchAll(/data-game="([^"]+)"/g)].map(m=>m[1]);
assert.deepEqual(order,['golf','racing','court-games','bowling','more-games'],'Labs lives inside More Games, not on the shelf');
assert(read('console-shell/console.js').includes("extras.filter(e=>!['pet','candy-olympics','trivia','price'].includes(e.id)),labsHub]"),'Labs is the last cover in More Games');
for(const f of ['console-shell/art/math-lab.webp','console-shell/art/mobile/math-lab.webp','console-shell/art/thumb/math-lab.webp'])assert(fs.statSync(path.join(dist,f)).size>4000,f);
const con=read('console-shell/console.js');
assert(con.includes("id:'labs',title:'Labs'")&&con.includes("labIds=['science','math'"));
assert(con.includes("labIds=['science','math','music']")&&!/Music Lab[^}]*coming:true/.test(con),'Music Lab is playable in Labs');
assert(!/desc:'Play[^']*Science Lab/.test(con),'More Games no longer lists Science Lab');
assert(read('console-shell/game-loader.js').includes("math:'Math Lab'"));
// route stub forwards lifecycle calls once the lab loads
{
 const calls=[];let reg=null;
 const win={BallZPlatform:{has:()=>false,register:(id,a)=>{reg={id,a};}}};
 new Function('window',read('console-shell/math-lab-route.js'))(win);
 assert.equal(reg.id,'math');
 win.BallZMathLab={enter:()=>calls.push('enter'),phase:v=>calls.push('phase:'+v),sample:()=>calls.push('sample'),leave:()=>calls.push('leave')};
 reg.a.phase(true);reg.a.enter('home');reg.a.sample([0,9.8,0],[0,0,0],1/800);reg.a.leave('home');
 assert.deepEqual(calls,['phase:true','phase:true','enter','sample','leave']);
}
// no saved progress: Math Lab never touches storage
const lab=read('math/math-lab.js');
assert(!/localStorage|createStore|sessionStorage/.test(lab),'nothing saved between visits');
new Function(lab);new Function(read('math/math-core.js'));
// Ryan says every line the lab asks for (or it is skipped quietly)
const cues=new Set([...lab.matchAll(/say\('((?:[^'\\]|\\.)+)'/g)].map(m=>m[1].replace(/\\'/g,"'")));
for(const g of ['shake','toss','hop','dice'])for(const age of C.AGES){const r=C.rng(age);for(let i=0;i<40;i++){const p=C.makeProblem(g,age,r);if(p.cue)cues.add(p.cue);for(const ph of p.phases||[])cues.add(ph.cue);}}
for(const age of C.AGES)for(const n of [0,6,9,10])cues.add(C.celebration(age,n).cheer);
const pack=read('console-shell/voice-pack.js');
const missing=[...cues].filter(c=>!pack.toLowerCase().includes('"'+c.replace(/[.!?]+$/,'').toLowerCase()+'"'));
assert.deepEqual(missing,[],'every Math Lab line has a Ryan recording');
console.log('Math Lab: problems, rounds, celebrations, motion readers and wiring all pass ('+checked+' answers checked).');

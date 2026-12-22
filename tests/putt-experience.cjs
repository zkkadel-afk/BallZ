/* DOM doubles for the experience module, with real shot physics and practice retries. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const G=require('../dist/golf-game'),T=require('../dist/golf-tour'),course=T.hole(0,0,'club');
class Node{
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.style={setProperty(){}};this.listeners={};this.isConnected=true;this.value='9'}
 append(...children){this.children.push(...children)}
 prepend(...children){this.children.unshift(...children)}
 before(n){this.prev=n}
 replaceChildren(){this.children=[]}
 closest(){return this.form??=new Node('div')}
 querySelector(s){return (this.refs??={})[s]??=new Node(s)}
 querySelectorAll(s){return s===':scope > div'?this.children:[]}
 setAttribute(k,v){this[k]=v}
 addEventListener(k,f){this.listeners[k]=f}
 dispatchEvent(e){this.listeners[e.type]?.(e)}
 click(){this.listeners.click?.()}
 focus(){}
 showModal(){this.open=true}
 close(){this.open=false;this.listeners.close?.()}
 get lastChild(){return this.children.at(-1)}
 get lastElementChild(){return this.lastChild}
 get childElementCount(){return this.children.length}
}
const nodes={},id=k=>nodes[k]??=new Node(k);
let raf,frames=0,started=false,ticks=0;
const ball=G.newBall(course),angle=Math.atan2(course.cup.y-ball.y,course.cup.x-ball.x),power=83;
const ctx={G:{...G,tick(...args){ticks++;return G.tick(...args)}},document:{getElementById:id,createElement:t=>new Node(t),addEventListener(){},activeElement:new Node('button')},
 window:{addEventListener(){}},Event:class{constructor(type){this.type=type}},matchMedia:()=>({matches:true}),page:'golf',performance:{now:()=>1},
 requestAnimationFrame:f=>{raf=f;return 1},cancelAnimationFrame(){},Set,console,
 golfCourse:course,golfState:'rolling',golfShots:1,golfResults:[{name:course.name,par:course.par,strokes:1}],
 golfBall:ball,golfPrev:{...ball},golfPower:power,golfAim:angle,golfFoley(){},golfCooldown:0,golfTapReadyAt:0,
 golfPause:false,golfMenuMode:'',golfRoute:'9',golfLength:9,golfOffset:0,golfAllowed:()=>true,golfReplay:()=>started=true,golfPhysical:false,golfConnected:false,golfReading:false,golfStart:()=>started=true,golfRequestStart:()=>started=true,
 BallZGolfWorld:{World:class{draw(c,b){frames++;assert.notEqual(b,ctx.golfBall);assert(Number.isFinite(b.x));return true}}}};
vm.runInNewContext(fs.readFileSync('dist/putt-experience.js','utf8'),ctx);
const show=ctx.PuttExperience;show.start();G.putt(ball,angle,power);show.launch();
let result;
for(let i=0;i<500;i++){result=G.tick(ball,course,1/60);show.sample(i*1000/60,result,1/60);if(result==='hole')break}
assert.equal(result,'hole');ctx.golfState='hole';show.holed();assert.equal(id('golfHoleResult').dataset.medal,'ace');
const before=JSON.stringify([ctx.golfResults,ball]),then=ticks;
const resultButtons=id('golfHoleResult').children;
const retry=resultButtons.find(b=>b.textContent==='Try again');
assert(retry.hidden);assert.equal(resultButtons.length,1);
assert(!id('golf').children.some(b=>b.tag==='dialog'));
assert(!('replaying' in show)&&!('closeReplay' in show));
assert.equal(JSON.stringify([ctx.golfResults,ball]),before);assert.equal(ticks,then);
const row=new Node('div');row.append(new Node('strong'));id('golfScorecard').append(row);ctx.golfState='finished';
show.finish(false,-1);const summary=id('golfScorecard').prev;
assert.equal(row.dataset.score,'ace');
assert.equal(summary.lastChild.children.length,1);assert.equal(summary.lastChild.children[0].textContent,'Play back 9');
summary.lastChild.children[0].click();assert(started&&id('golfLength').value==='back');
show.reset();assert.equal(summary.childElementCount,0);
ctx.golfLength=1;ctx.golfOffset=0;ctx.golfRoute='1';ctx.golfState='hole';started=false;show.newHole();show.holed();assert(!retry.hidden);retry.click();assert(started);
ctx.golfState='finished';started=false;show.finish(false,-1);summary.lastChild.children.at(-1).click();assert(started&&id('golfPractice').value==='1'&&id('golfLength').value==='1');
console.log('Captured real ace; results and scorecard have no replay controls; back nine and reset passed.');

// Practice shot comparison uses the captured trace; no rerun or phantom portal segment.
require('../dist/putt-camera.js');ctx.PuttCamera=global.PuttCamera;
ctx.golfRegion=0;ctx.golfLength=1;ctx.golfState='rolling';ctx.golfCourse=course;ctx.golfShots=1;
ctx.golfBall=G.newBall(course);ctx.golfPrev={...ctx.golfBall};ctx.golfResults=[];ctx.golfAim=angle;ctx.golfPower=power;
ctx.golfPracticeRestore=record=>{ctx.golfBall={...record.origin};ctx.golfShots=record.before;ctx.golfState='aim';return true};
show.start();G.putt(ctx.golfBall,angle,power);show.launch();
for(let i=0;i<500;i++){result=G.tick(ctx.golfBall,course,1/60);show.sample(i*1000/60,result,1/60);if(result==='hole')break;}
assert.equal(result,'hole');ctx.golfState='hole';show.holed();assert.equal(retry.textContent,'Retry this shot');
retry.click();assert(show.comparing);assert.equal(ctx.golfShots,0);assert.equal(ctx.golfBall.x,course.tee.x);const dots=show.ghostView();assert(dots.length>4);assert(dots.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
ctx.golfState='rolling';assert(!show.comparing);assert.equal(show.ghostView(),undefined);
show.newHole();assert(!show.comparing);
console.log('V47: static practice retry guide, no playback during roll, ghost reset.');

// A full Clover round presents two actual nine-hole totals.
ctx.golfState='finished';ctx.golfRoute='18';ctx.golfLength=18;ctx.golfOffset=0;ctx.golfPhysical=true;
ctx.golfResults=Array.from({length:18},(_,i)=>{const c=T.hole(0,i,'club');return {name:c.name,par:c.par,strokes:i%3+1}});
const resultsBefore=JSON.stringify(ctx.golfResults);
const diff=ctx.golfResults.reduce((d,r)=>d+r.strokes-r.par,0);
id('golfScorecard').replaceChildren();show.finish(false,diff);
assert.equal(id('golfScorecard').dataset.clubcard,'true');
assert.equal(id('golfScorecard').children.length,2);
for(let group=0;group<2;group++){
 const section=id('golfScorecard').children[group],table=section.children[1],rows=table.children[1].children,subtotal=table.children[2].children[0].children;
 assert.equal(rows.length,9);const source=ctx.golfResults.slice(group*9,group*9+9);
 assert.equal(subtotal[1].textContent,String(source.reduce((sum,h)=>sum+h.par,0)));
 assert.equal(subtotal[2].textContent,String(source.reduce((sum,h)=>sum+h.strokes,0)));
 for(let i=0;i<9;i++)assert.equal(rows[i].children[0].children[1].textContent,source[i].name);
}
assert.equal(JSON.stringify(ctx.golfResults),resultsBefore);
assert.equal(id('golfFinishTitle').textContent,'Clover Hills complete!');assert.equal(id('golfReplay').textContent,'Play again · blue tap');assert.equal(id('golfSetupBtn').textContent,'Game setup · red tap');
ctx.golfResults=ctx.golfResults.slice(0,11);id('golfScorecard').replaceChildren();show.finish(true,0);
assert.equal(id('golfScorecard').children[1].children[1].children[1].children.length,2,'no unplayed holes counted');
ctx.golfResults=[];show.finish(true,0);assert.equal(id('golfScorecard').dataset.clubcard,'false');
console.log('Full 18 and partial Clover scorecards: real scores and pars, front/back totals, no phantom holes or score mutation.');

// Back 9 uses real course numbering, and even an early finish only shows completed holes.
ctx.golfOffset=9;ctx.golfLength=9;ctx.golfRoute='back';ctx.golfState='finished';
ctx.golfResults=Array.from({length:3},(_,i)=>{const c=T.hole(0,i+9,'club');return {name:c.name,par:c.par,strokes:i+2}});
id('golfScorecard').replaceChildren();show.finish(true,ctx.golfResults.reduce((v,h)=>v+h.strokes-h.par,0));
assert.equal(id('golfScorecard').children.length,1);
const nine=id('golfScorecard').children[0],rows=nine.children[1].children[1].children;
assert.equal(nine.children[0].textContent,'Back nine · 3/9');
assert.deepEqual(rows.map(row=>row.children[0].children[0].textContent),['10','11','12']);
assert.equal(id('golfReplay').textContent,'Play again · blue tap');
assert.equal(id('golfSetupBtn').textContent,'Game setup · red tap');
console.log('Back-nine scorecard: correct hole numbering, incomplete totals, and ball actions.');
ctx.golfState='finished';ctx.golfRoute='9';ctx.golfLength=9;ctx.golfOffset=0;ctx.golfPhysical=true;ctx.golfConnected=true;started=false;
show.finish(false,-1);assert.equal(summary.lastChild.children[0].textContent,'Play back 9 · green groove');assert(show.continueRound());assert(started&&id('golfLength').value==='back');
ctx.golfState='finished';ctx.golfRoute='1';ctx.golfLength=1;ctx.golfOffset=4;started=false;
show.finish(false,-1);assert.equal(summary.lastChild.children[0].textContent,'Practice next hole · green groove');assert(show.continueRound());assert(started&&id('golfPractice').value==='5');
show.reset();assert.equal(show.continueRound(),undefined);
console.log('Physical continuation routes are available without altering the existing red/blue actions.');

// Existing folded passport can be inspected with a minimal DOM double.
const passport=id('golfLength').form.children.find(e=>e.className==='putt-passport');
assert(passport);passport.open=true;ctx.golfState='lobby';ctx.golfConnected=true;ctx.golfRegion=0;ctx.BallZTour=T;
ctx.BallZInternet={safeGet:()=>({'hole:0':2,'hole:1':3})};ctx.golfHoleKey=i=>'hole:'+i;ctx.golfBestLabel=()=>show.lobby();
id('golfDifficulty').value='club';id('golfPractice').options=Array.from({length:18},(_,i)=>({textContent:'Hole '+(i+1)}));
ctx.BallZPuttProfile={progress:()=>({scope:'My Ball',total:1,played:1,next:1,holes:Array.from({length:18},(_,i)=>({played:i===0,aced:false,best:i===0?4:null}))})};
show.lobby();assert.match(passport.children[0].textContent,/1\/18/);assert.match(passport.children[1].textContent,/1\/90.*hole 2/);
const grid=passport.children[2];assert.equal(grid.children.length,18);assert.equal(grid.children[0].children[0].textContent,'4');assert.equal(grid.children[1].children[0].textContent,'Device 3');assert.equal(grid.children[1].dataset.score,'new');assert.equal(grid.children[1].dataset.suggested,'true');
assert.match(grid.children[1]['aria-label'],/not a personal record/);
id('golfResumeRound').hidden=false;started=false;grid.children[1].click();assert(!started,'selecting a practice hole must not overwrite saved round');assert.equal(id('golfLength').value,'1');assert.equal(id('golfPractice').value,'1');assert(!passport.open);
id('golfResumeRound').hidden=true;passport.open=true;show.lobby();grid.children[2].click();assert(started,'ordinary quick practice is unchanged');
console.log('Existing passport displays personal and explicitly labeled device scores; an unfinished round cannot be erased by a hole selection.');

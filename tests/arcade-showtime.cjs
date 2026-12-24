/* Showtime scoring, moments and rendering. Synthetic rounds, not a physical Ball2 test. */
const assert=require('node:assert/strict'),fs=require('node:fs');
const M=require('../dist/court-games/model.js'),A=require('../dist/court-games/arcade-scene.js'),S=require('../dist/court-games/arcade-show.js');
const wait=(r,s)=>{while(s>1e-9){const d=Math.min(s,1/60);r.tick(d);s-=d}},shot=(r,t=1)=>{assert(r.shoot(t));const s=r.shots.at(-1);while(!s.resolved)r.tick(1/60);return r.last};
{ // Basket 1, perfect 2, fire doubles from the sixth in a row, a miss ends it.
 const r=new M.ArcadeRound();assert.equal(shot(r,.8).points,1);for(let i=0;i<4;i++)assert.equal(shot(r).points,2);
 assert(r.onFire);assert.equal(r.moment.kind,'fire');assert.equal(shot(r,.8).points,2);assert.equal(shot(r).points,4);assert.equal(r.score,15);
 assert.equal(shot(r,.2).lost,7);assert(!r.onFire);assert.equal(shot(r).points,2);assert.equal(r.makes,8);assert.equal(r.perfects,6);
}
{ // The final ten seconds double shots released inside them only.
 const r=new M.ArcadeRound();shot(r);wait(r,r.remaining-10.3);assert(r.shoot(1));wait(r,.7);assert.equal(r.last.points,2,'released before the finale');assert.equal(r.moment.kind,'show');
 assert.equal(shot(r).points,4);wait(r,r.remaining-.2);assert(r.shoot(1));wait(r,.7);assert(r.last.buzzer);assert.equal(r.moment.kind,'buzzer');assert.equal(r.last.points,4);
}
{ // Before the first shot no clock, finale or lights run.
 const r=new M.ArcadeRound();wait(r,40);assert.equal(r.remaining,30);assert(!S.showing(r));
}
// Every state renders finite geometry with balanced canvas state, with and without motion.
let depth=0,texts=[];
function canvas(w,h){let c;const el={width:w,height:h,getBoundingClientRect:()=>({width:w,height:h}),getContext:()=>c},grad={addColorStop(p,v){assert(p>=0&&p<=1);assert.match(v,/^#[0-9a-f]{6}([0-9a-f]{2})?$/i)}};
 c=new Proxy({canvas:el,globalAlpha:1,save(){depth++},restore(){depth--;assert(depth>=0)},createLinearGradient:()=>grad,createRadialGradient:()=>grad,fillText(v){texts.push(v)}},{get:(t,k)=>k in t?t[k]:(...a)=>{for(const x of a)if(typeof x==='number')assert(Number.isFinite(x),String(k)+' finite')},set:(t,k,v)=>{if(k==='globalAlpha')assert(v>=0&&v<=1,'alpha '+v);t[k]=v;return true}});return el}
for(const still of [false,true])for(const challenge of ['classic','moving'])for(const [w,h] of [[1280,720],[390,760],[800,280]]){
 global.matchMedia=()=>({matches:still});global.document={createElement:()=>canvas(1,1),querySelector:()=>null};
 const scene=new A.Scene(canvas(w,h)),r=new M.ArcadeRound({challenge});let n=0;texts=[];
 while(!r.done&&n<4000){if(n%50===0)r.shoot(n%600===550?.2:challenge==='moving'?1+r.hoopAt(r.elapsed+.68)/88*.24:1);r.tick(1/60);if(n%4===0){scene.draw({round:r,gate:{phase:'ready'}});assert.equal(depth,0,'balanced canvas state')}n++}
 for(const word of ['ON FIRE!','DOUBLE POINTS!','BUZZER BEATER!'])assert(texts.includes(word),word);
 S.confetti(canvas(w,h).getContext('2d'),w,h,2);assert.equal(depth,0);
}
const game=fs.readFileSync('dist/court-games/game.js','utf8');
assert(!/Try again!'|One smooth spin|One full spin/.test(game.replace(/\^\(Ready[^/]*/,'')),'a toss registers or it does not; never prompt to throw again');
assert(!game.includes('shotGate.lastAttempt&&'));
for(const f of ['index.html','putt-club.html']){const h=fs.readFileSync('dist/'+f,'utf8'),at=x=>h.indexOf('court-games/'+x+'.js');assert(at('arcade-show')>0&&at('arcade-show')<at('arcade-scene')&&at('arcade-scene')<at('game'))}
console.log('Showtime: 1/2 points, fire and finale doubling, buzzer beater, no pre-start clock, finite balanced rendering, reduced motion, no throw-again prompts.');

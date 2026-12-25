/* Move cards: hands-free coach art, the shared card, and Arcade's shot words. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {draw,gestures}=require('../dist/console-controls/live-coach.js');
const {create}=require('../dist/console-controls/move-card.js');
for(const g of ['shoot','shoot-three','toss-three','red-floor','tap-red'])assert(gestures.has(g),g);
// Every move draws finite geometry; the shot moves the ball along its arc.
const seen=[];const ctx=new Proxy({},{get(o,k){if(k.startsWith('create'))return()=>({addColorStop(){}});if(k in o)return o[k];return(...a)=>{for(const n of a)if(typeof n==='number')assert(Number.isFinite(n),String(k));if(k==='arc'&&a[2]>8&&a[2]<30)seen.push([a[0],a[1],a[2]])}},set(o,k,v){o[k]=v;return true}});
for(const g of gestures)for(const t of [0,400,900,1500,2100])for(const r of [false,true])draw(ctx,g,t,r,false);
const src=fs.readFileSync('dist/console-controls/live-coach.js','utf8');
assert(!/function hand\(|skin|sleeve/.test(src),'no hands are drawn on any card');
// Shared card: big while new, a chip once learned, hidden on request.
const el=()=>({dataset:{},hidden:false,textContent:'',children:[],append(...n){this.children.push(...n)},setAttribute(){},getContext(){return ctx},get offsetWidth(){return 1}});
const host=el(),doc={createElement:el,querySelector:()=>null};let raf=0;
const card=create({document:doc,host,coach:{draw},env:{performance:{now:()=>0},requestAnimationFrame:()=>++raf,cancelAnimationFrame(){},matchMedia:()=>({matches:false})}});
assert.equal(host.children.length,1);assert(card.el.hidden);
card.show({verb:'Shoot',line:'With one spin',gesture:'shoot',size:'big',tone:'shot'});
assert(!card.el.hidden);assert.equal(card.size,'big');assert.equal(card.el.children[0].textContent,'Shoot');
card.hint('Too many spins','tip');assert.equal(card.el.children[3].textContent,'Too many spins');
card.show({verb:'Shoot',line:'1 spin',gesture:'shoot',size:'chip',tone:'shot'});assert.equal(card.size,'chip');
card.hide();assert(card.el.hidden);assert.equal(card.size,'');
// In the browser the page gets the live coach instance, not the module:
// the card must still paint the ball from it (the empty-card bug).
{const live=require('../dist/console-controls/live-coach.js').create({document:{createElement:el,querySelector:()=>null},performance:{now:()=>0},requestAnimationFrame:()=>1,cancelAnimationFrame(){},matchMedia:()=>({matches:false})});
 assert.equal(typeof live.draw,'function','the page instance shares the drawing');
 let painted=0;const counting=new Proxy({},{get(o,k){if(k.startsWith('create'))return()=>({addColorStop(){}});if(k in o)return o[k];return(...a)=>{if(k==='arc'||k==='fillRect')painted++}},set(o,k,v){o[k]=v;return true}});
 const paintEl=()=>({...el(),getContext:()=>counting});const pdoc={createElement:paintEl,querySelector:()=>null};
 const env={performance:{now:()=>0},requestAnimationFrame:()=>0,cancelAnimationFrame(){},matchMedia:()=>({matches:false})};
 const viaInstance=create({document:pdoc,host:el(),coach:live,env});viaInstance.show({verb:'Shoot',gesture:'shoot',size:'big'});assert(painted>5,'card paints the ball from the page instance');
 painted=0;global.BallZLiveCoach=live;const viaGlobal=create({document:pdoc,host:el(),coach:undefined,env});viaGlobal.show({verb:'Shoot',gesture:'shoot',size:'big'});assert(painted>5,'card paints the ball from the global coach');delete global.BallZLiveCoach;}
// Learning flow: big on a grey game the first time, colour back on the move,
// a chip once the game moves on, and the card grows back after a stall.
{const lessonHost=el(),grey={dataset:{}};let clock=0;const {lesson}=require('../dist/console-controls/move-card.js');
 const L=lesson({document:doc,host:lessonHost,grey,coach:{draw},env:{performance:{now:()=>clock},requestAnimationFrame:()=>1,cancelAnimationFrame(){},matchMedia:()=>({matches:false})}});
 assert.equal(L.step('blue',{verb:'Hold blue up',gesture:'blue'}),'big');assert.equal(grey.dataset.bzLearning,'true','new move: game waits in grey');
 assert.equal(L.step('twist',{verb:'Twist to aim',gesture:'twist'}),'big');assert(L.learned('blue'),'moving on counts as learned');
 L.step('twist',{verb:'Twist to aim',gesture:'twist',moving:true});assert.equal(grey.dataset.bzLearning,'false','the move brings the colour back');
 L.hide();assert(!L.learned('twist'),'a pause is not progress');assert.equal(grey.dataset.bzLearning,'false');
 assert.equal(L.step('blue',{verb:'Hold blue up',gesture:'blue'}),'chip');assert.equal(grey.dataset.bzLearning,'false','learned move: colour stays');
 clock+=5200;assert.equal(L.step('blue',{verb:'Hold blue up',gesture:'blue'}),'big','stalled: the card grows back');assert.equal(grey.dataset.bzLearning,'false');
 L.step('steer',{verb:'Aim & roll',gesture:'steer',grey:false});assert.equal(grey.dataset.bzLearning,'false','games can keep the view in colour');
 assert.equal(L.step(null),'hidden');assert(L.learned('steer'));assert.equal(L.card.size,'');}
// A move the game cannot start without returns big, but only if still needed.
{let clock=0,wake=null;const grey={dataset:{}},{lesson}=require('../dist/console-controls/move-card.js');
 const L=lesson({document:doc,host:el(),grey,coach:{draw},env:{performance:{now:()=>clock},requestAnimationFrame:()=>1,cancelAnimationFrame(){},matchMedia:()=>({matches:false}),setTimeout:f=>{wake=f;return 1},clearTimeout(){wake=null}}});
 const o={verb:'Blue on top',gesture:'blue',big:true};
 assert.equal(L.step('blue',o),'big');L.step('twist',{gesture:'twist'});
 assert.equal(L.step('blue',o),'chip');assert(wake);clock+=450;wake();assert.equal(L.card.size,'big');assert.equal(grey.dataset.bzLearning,'true');
 L.step('twist',{gesture:'twist'});L.step('blue',o);L.step('twist',{gesture:'twist'});assert.equal(wake,null,'a ball already in place never brings it back');}
// The still picture and reduced motion both show blue on top.
for(const file of ['game','duo'])assert.equal((fs.readFileSync('dist/bowling/'+file+'.js','utf8').match(/Twist like a lid\. Tap green to lock\./g)||[]).length,2,file);
for(const [time,reduced] of [[1100,false],[0,true]]){let turn=null;const c=new Proxy({},{get(o,k){if(k.startsWith('create'))return()=>({addColorStop(){}});if(k==='rotate')return a=>{turn??=a};return k in o?o[k]:()=>{}},set(o,k,v){o[k]=v;return true}});
 draw(c,'blue',time,reduced);assert(Math.abs(turn-Math.PI/2)<.01,'blue is on top');}
for(const [file,hook] of [['dist/bowling/game.js','bowlCard()'],['dist/racing/game.js','raceCard()'],['dist/release/worldtour-1/golf-ui.js','golfCard()']])assert(fs.readFileSync(file,'utf8').includes(hook),file+' uses the move card');
assert(fs.readFileSync('dist/racing/game.js','utf8').includes("verb:gesture==='left'?'Turn left':'Turn right'"),'racing says turn left / turn right');
// Basketball always says shoot or shot, never toss, in what the player reads or hears.
const game=fs.readFileSync('dist/court-games/game.js','utf8');
for(const words of ['Gentle toss','Toss · 1 spin','Toss + spin','Toss in progress','Toss gently','One smooth spin'])assert(!game.includes(words),words);
for(const words of ['Shoot · 1 clean spin','1 clean spin!','Too many, or not a full spin, is a miss!','Miss! Too many spins','Miss! Not a full spin','3 clean spins!'])assert(game.includes(words),words);
const pack=(()=>{const c={window:{}};vm.runInNewContext(fs.readFileSync('dist/console-shell/voice-pack.js','utf8'),c);return c.window.BallZVoicePack})();
for(const words of ['One clean spin! Too many spins, or not a full spin, is a miss.','One clean spin.','Miss! Too many spins.','Miss! Not a full spin.','Nice! Keep shooting.'])assert(pack[words.toLowerCase().replace(/[.!?]+$/,'')],'recorded Ryan cue '+words);
for(const f of ['index.html','putt-club.html']){const h=fs.readFileSync('dist/'+f,'utf8'),at=x=>h.indexOf(x);
 assert(at('console-controls/live-coach.js')<at('console-controls/move-card.js')&&at('console-controls/move-card.js')<at('court-games/game.js'));assert(at('console-controls/move-card.css')>0)}
// 8 Ballz, Spin the World and Science Lab teach their moves on the same card.
for(const [file,words] of [['dist/eight-ballz/game.js',["verb:'Shake'","Ask a question, then shake."]],['dist/world/world-game.js',["verb:'Spin'","verb:'Look around'","Spin your ball like a top.","Twist the ball to look around."]],['dist/science/science-lab.js',["verb:'Drop'","verb:'Toss'","verb:'Spin'","verb:'Shake'","gesture:'drop'","gesture:'bounce'"]]]){
 const src=fs.readFileSync(file,'utf8');assert(src.includes('BallZMoveCard'),file+' uses the move card');for(const w of words)assert(src.includes(w),file+' '+w);}
for(const words of ['Ask a question, then shake.','Spin your ball like a top.','Twist the ball to look around.','Hold Ball2 in both hands. Toss to skip.','Lean forward to go faster.','Lean backward to slow down.'])assert(pack[words.toLowerCase().replace(/[.!?]+$/,'')],'recorded Ryan cue '+words);
// Racing practice and How to drive use the hands-free art, not the hands photos.
{const r=fs.readFileSync('dist/racing/game.js','utf8');assert(!/lessonVisual|race-photo-demo/.test(r),'no hands photos in Racing move lessons');assert(!/grip-front/.test(r),'the hold screen is drawn, not a photo');assert.equal((r.match(/class="race-hold-wheel"/g)||[]).length,1,'one drawn steering-wheel hold picture');}
const css=fs.readFileSync('dist/console-controls/arcade-shootout.css','utf8');assert(/data-arcade-teach=true\] #cgCanvas\{filter:grayscale\(1\)/.test(css),'grey court before the first shot');
console.log('Move cards: hands-free art for every move, shared big/chip card and grey-until-you-move learning in Bowling, Racing, Putt Club, 8 Ballz, Spin the World and Science Lab, Arcade says shoot with recorded Ryan lines, grey court until the first shot.');

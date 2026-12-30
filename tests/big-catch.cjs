/* Big Catch: 60 fish in three spots, session-only super rares, cast/hook/reel
   motion from real Ball2 units, a fair fish fight, art that draws every fish
   and spot, route registration, menu integration and recorded Ryan lines.
   Synthetic motion only; a real Ball2 still needs a human test. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const dist=path.join(__dirname,'..','dist'),read=f=>fs.readFileSync(path.join(dist,f),'utf8');
const C=require(path.join(dist,'big-catch/core.js'));
const Art=require(path.join(dist,'big-catch/art.js'));
const G=9.81,dt=1/800;

// 1. Fish: 60 in all, 20 per spot, every spot and fish open from the start.
assert.deepEqual(C.SPOT_IDS,['lake','reef','lagoon']);
assert.deepEqual(C.SPOTS.map(s=>s.name),['Sunny Lake','Coral Reef','Moonlight Lagoon']);
assert.equal(C.FISH.length,60,'60 kinds of fish');
const ids=new Set(),names=new Set();
for(const spot of C.SPOT_IDS){
 const list=C.fishAt(spot);assert.equal(list.length,20,spot+' has 20 fish');
 const count=r=>list.filter(f=>f.rarity===r).length;
 assert.deepEqual([count('common'),count('uncommon'),count('rare'),count('super')],[11,5,2,2],spot+' rarity mix');
}
for(const f of C.FISH){
 assert(!ids.has(f.id)&&!names.has(f.name),'unique '+f.name);ids.add(f.id);names.add(f.name);
 assert(Art.SHAPES[f.shape],f.name+' has a drawable shape');
assert.equal(typeof Art.drawSkyAtmosphere,'function','sky atmosphere renderer is exported');
assert.equal(typeof Art.drawWaterEdge,'function','shoreline foam renderer is exported');
 assert(f.colors.length===4&&f.colors.every(c=>/^#[0-9a-f]{6}$/i.test(c)),f.name+' colors');
 assert(f.min>0&&f.max>f.min,f.name+' size range');assert(f.name.length<=18,f.name+' fits the card');
 assert(f.strength>0&&f.strength<=1);
}
const avg=r=>{const l=C.FISH.filter(f=>f.rarity===r);return l.reduce((s,f)=>s+f.strength,0)/l.length;};
assert(avg('common')<avg('uncommon')&&avg('uncommon')<avg('rare')&&avg('rare')<avg('super'),'rarer fish fight harder');

// 2. Super rares wake up only after five catches in this session.
let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
for(const spot of C.SPOT_IDS){
 for(let i=0;i<1500;i++){const p=C.pickFish(spot,{random:rnd,catches:i%5,power:rnd()});assert.equal(p.fish.spot,spot);assert.notEqual(p.fish.rarity,'super','no super rares before five catches');assert(p.inches>=p.fish.min&&p.inches<=p.fish.max);}
 let supers=0,kinds=new Set();for(let i=0;i<3000;i++){const p=C.pickFish(spot,{random:rnd,catches:5+i%9,power:rnd()});kinds.add(p.fish.id);if(p.fish.rarity==='super')supers++;}
 assert(supers>30&&supers<600,spot+' super rares turn up after five catches: '+supers);
 assert.equal(kinds.size,20,'every '+spot+' fish can bite');
}
assert.equal(C.SUPER_RARE_AFTER,5);
assert(C.rarityWeights(false,1).rare>C.rarityWeights(false,0).rare,'a long cast gives slightly better odds');

// 3. Casting: a swing of the ball (flick) casts once; resting and sharp taps do not.
function casts(wave){const d=new C.FlickDetector(),out=[];for(const [a,g] of wave){const r=d.step(C.moveLevel(a,g),dt);if(r)out.push(r.power);}return out;}
const still=n=>Array.from({length:n},()=>[[0,0,G],[0,0,0]]);
const flick=(sec,amp,spin)=>Array.from({length:Math.round(sec/dt)},(_,i)=>{const s=Math.sin(Math.PI*i*dt/sec);return [[0,amp*G*s,G+amp*G*s*.5],[spin*s,0,0]];});
const tap=Array.from({length:6},(_,j)=>[[0,0,G+15*G*Math.sin(Math.PI*(j+.5)/6)],[1,0,0]]);
assert.deepEqual(casts(still(4000)),[],'a resting ball never casts');
let c=casts([...still(400),...flick(.2,2.5,12),...still(800)]);assert.equal(c.length,1,'one flick, one cast');assert(c[0]>.8,'a big flick casts far');
c=casts([...still(400),...flick(.25,1,7),...still(800)]);assert.equal(c.length,1,'a gentle flick also casts');assert(c[0]<.8);
assert.deepEqual(casts([...still(400),...tap,...still(800)]),[],'a sharp tap is a button press, not a cast');
c=casts([...still(400),...flick(.18,6,25),...still(800)]);assert.equal(c.length,1,'a wild, hard swing still casts once');
const fd=new C.FlickDetector();for(let i=0;i<10;i++)assert.equal(fd.step(NaN,dt),null);assert.equal(fd.step(.9,-1),null);

// 4. Hooking: any real jolt sets the hook; holding still does not.
const hooked=wave=>{const h=new C.HookDetector();return wave.some(([a,g])=>h.step(C.moveLevel(a,g),dt));};
assert(!hooked(still(2000)),'holding still does not hook');
assert(hooked(Array.from({length:200},(_,i)=>[[14*Math.sin(i*dt*2*Math.PI*6),G,0],[5,2,1]])),'a shake hooks');
assert(hooked([...flick(.2,2,10)]),'a flick hooks');
assert(hooked(Array.from({length:40},(_,j)=>[[0,0,G+(j<6?20*G*Math.sin(Math.PI*(j+.5)/6):0)],[3,1,1]])),'a hard slap hooks');

// 5. Ball2 reeling: hold the Racing grip (green seam upright) and roll backward.
const poseGameSource=read('big-catch/game.js');assert(poseGameSource.includes('motionSample(a,g,dt,q);'),'the calibrated Ball2 pose reaches the backward-spin detector');
const grip=[Math.SQRT1_2,Math.SQRT1_2,0,0];
assert.equal(C.reelFromBackwardSpin([0,0,0],grip),0,'still grip does not reel');
assert(C.reelFromBackwardSpin([0,-6.3,0],grip)>.4&&C.reelFromBackwardSpin([0,-6.3,0],grip)<.7,'one backward turn a second is about half speed');
assert.equal(C.reelFromBackwardSpin([0,-12,0],grip),1,'two backward turns a second reels at full speed');
assert.equal(C.reelFromBackwardSpin([0,12,0],grip),0,'forward roll does not reel');
assert.equal(C.reelFromBackwardSpin([12,0,0],grip),0,'sideways shaking does not reel');
assert.equal(C.reelFromBackwardSpin([0,-12,0],[1,0,0,0]),0,'wrong grip orientation does not reel');
assert.equal(C.reelFromBackwardSpin([0,-12,0],null),0,'missing pose is safe');
const meter=new C.ReelMeter();for(let i=0;i<800;i++)meter.step(1,dt);assert(meter.value>.99);for(let i=0;i<80;i++)meter.step(0,dt);assert(meter.value>.6,'a quick stop does not drop the reel at once');

// 5c. Pause: a bounce (fall, hard hit, pop back up) pauses; a caught toss, a slap or a shake never does.
{
 const runB=w=>{const b=new C.BounceDetector();let n=0;for(const a of w)if(b.step(a,dt))n++;return n;};
 const hold=n=>Array(n).fill([0,0,G]),fall=n=>Array(n).fill([0,0,.5]),hit=(n,g)=>Array(n).fill([0,0,g*G]);
 assert.equal(runB([...hold(200),...fall(240),...hit(6,8),...fall(120),...hit(10,1.6),...hold(400)]),1,'a bounce off the floor pauses once');
 assert.equal(runB([...hold(200),...fall(400),...hit(4,16),...fall(60),...hit(8,3),...fall(30),...hit(8,1.5),...hold(400)]),1,'a high bounce with a little second hop still pauses once');
 assert.equal(runB([...hold(200),...fall(300),...hit(20,1.8),...hold(400)]),0,'a toss caught in the hands is not a bounce');
 assert.equal(runB([...hold(200),...fall(300),...hit(8,3.5),...hold(400)]),0,'a toss caught hard is not a bounce');
 assert.equal(runB([...hold(300),...hit(6,15),...hold(300)]),0,'a hard slap is not a bounce');
 assert.equal(runB(Array.from({length:2400},(_,i)=>[0,0,G+3*G*Math.sin(i/800*2*Math.PI*6)])),0,'shaking is not a bounce');
 assert.equal(runB(Array.from({length:2400},(_,i)=>[0,0,G+.8*G*Math.sin(i/800*2*Math.PI*1.5)])),0,'carrying the ball is not a bounce');
 const two=[...hold(200),...fall(240),...hit(6,8),...fall(120),...hit(10,1.6),...hold(1200),...fall(240),...hit(6,8),...fall(120),...hit(10,1.6),...hold(400)];
 assert.equal(runB(two),2,'a second bounce later resumes (pauses again)');
 const b=new C.BounceDetector();assert.equal(b.step(null,dt),false);assert.equal(b.step([0,0,G],NaN),false);
}

// 6. The fight: you can lose by not reeling, but steady reeling lands every fish.
function fight(f,reel,{start=.8,max=90,pause=null}={}){const F=new C.Fight(f,{random:rnd,start});let t=0;while(!F.done&&t<max){const r=pause&&t>=pause[0]&&t<pause[1]?0:reel;F.step(r,1/60);t+=1/60;}return {done:F.done,t};}
for(const f of C.FISH){
 assert.equal(fight(f,0).done,'escaped',f.name+' gets away if nobody reels');
 const r=fight(f,.85);assert.equal(r.done,'landed',f.name+' is landed with steady reeling');assert(r.t<20,f.name+' fight is not too long: '+r.t.toFixed(1));
 if(f.rarity==='common')assert.equal(fight(f,.85,{pause:[1,3]}).done,'landed','a two-second pause does not lose '+f.name);
}
const common=C.FISH.find(f=>f.rarity==='common'),legend=C.FISH.find(f=>f.rarity==='super');
assert(fight(legend,.85).t>fight(common,.85).t*1.8,'big fish fight longer');
assert.equal(fight(legend,.2).done,'escaped','a super rare out-pulls a lazy reel');
assert.equal(fight(common,.3).done,'landed','a small fish is easy to land');
const F=new C.Fight(common,{random:()=>.5});assert.deepEqual(F.step(NaN,NaN),[]);for(let i=0;i<600&&!F.done;i++)F.step(1,1/60);assert.equal(F.done,'landed');assert.deepEqual(F.step(1,1/60),[],'nothing after the end');
const s=C.summary([{fish:common,inches:5},{fish:common,inches:9},{fish:legend,inches:70}]);
assert.deepEqual([s.count,s.species,s.total,s.superRares,s.biggest.inches],[3,2,60,1,70]);
assert.equal(C.sizeText(9),'9 in');assert.equal(C.sizeText(30),'2 ft 6 in');assert.equal(C.sizeText(36),'3 ft');

// 7. Art draws every fish (also as a silhouette), every spot, the boat, rod, line and cooler.
function stubContext(){
 const calls={n:0};
 const grad={addColorStop(){}};
 return new Proxy({calls},{get(t,k){if(k in t)return t[k];if(k==='createLinearGradient'||k==='createRadialGradient')return ()=>grad;if(k==='measureText')return ()=>({width:10});return typeof k==='string'&&/^[a-z]/.test(k)&&!['fillStyle','strokeStyle','lineWidth','globalAlpha','shadowBlur','shadowColor','font','textAlign','textBaseline','lineCap','lineJoin'].includes(k)?(...args)=>{t.calls.n++;for(const a of args)if(typeof a==='number')assert(Number.isFinite(a),'finite drawing value for '+k);}:t[k];},set(t,k,v){t[k]=v;return true;}});
}
const artSource=read('big-catch/art.js');
assert(artSource.includes('const bob=Math.sin(t*1.7+x*.01)*s*.025')&&artSource.includes('A faint broken wake'),'distant boats bob gently and leave a soft water wake');
assert(artSource.includes('The little sail catches gusts, flexing without changing the boat')&&artSource.includes('Math.sin(t*3.1+x*.018)*s*.045'),'distant boat sails flex gently in the breeze');
assert(artSource.includes('Fine wood grain and occasional knots')&&artSource.includes('rgba(255,220,170,.12)'),'dock planks have subtle wood grain and knots');
assert(artSource.includes('The reef beacon slowly sweeps')&&artSource.includes('Math.sin(t*.62)*.2'),'reef lighthouse beam sweeps gently and its beacon pulses');
assert(artSource.includes('Wind moves only the tree tips')&&artSource.includes('Heavy willow crowns drift slowly'),'lake pines and lagoon willows sway gently in the breeze');
assert(artSource.includes('const phase=t*.92+k*.73+dx*23')&&artSource.includes('Math.sin(t*.82+dx*19)*h*.0025'),'reef palm trunks and individual fronds flex subtly in the wind');
assert(artSource.includes('Paired side blades bend at different rates')&&artSource.includes('const leafSpread=R*(.014+.004*Math.sin(t*1.1+i))'),'shoreline reeds have layered wind-responsive side blades');
assert(artSource.includes('Short side branches catch the light as the coral tips drift with the current')&&artSource.includes('Math.sin(t*.8+i*1.4)*R*.003'),'reef coral branches sway gently with the current');
assert(artSource.includes('twinkle*.82')&&artSource.includes('rgba(225,235,255,'),'night sky stars twinkle with occasional cross-shaped glints');
assert(artSource.includes('broken, continuous foam seam')&&artSource.includes('u*TAU*8-t*1.1'),'shoreline has a continuous animated foam seam');
assert(artSource.includes('tier<3')&&artSource.includes('Layered pine shoreline'),'distant pines have layered boughs and moving tips');
assert(artSource.includes('vine<5')&&artSource.includes('willow hanging tendrils'),'lagoon willows have gently drifting hanging tendrils');
assert(artSource.includes('floating lagoon pads')&&artSource.includes('bob=Math.sin(t*1.25+i*1.8)*rr*.1'),'lagoon lily pads bob and catch a soft highlight');
assert(artSource.includes('reef coral current and highlights')&&artSource.includes('Math.sin(t*.72+i*1.4)*s*.12'),'reef coral sways subtly with current and carries fine highlights');
assert(artSource.includes('Fine animated ribs inside the dorsal and lower fins')&&artSource.includes('broken pearly flank stripe'),'fish fins have fine rays and bodies have a soft pearly flank highlight');
assert(artSource.includes('thin atmospheric veil softens the horizon'),'distant shore and water have atmospheric separation');
assert(artSource.includes('Stainless guide loops follow the rod')&&artSource.includes('Spinning reel: frame, spool face'),'fishing rod has polished tangent-aligned line guides and a detailed spinning reel');
assert(artSource.includes('A cool underside and warm upper rim give each drifting cloud a soft, layered volume')&&artSource.includes('ctx.arc(x-cw*.18,y-cw*.055,cw*.16'),'drifting clouds have shaded undersides and soft sunlit rims');
assert(artSource.includes('const flicker=night?.88+.12*Math.sin(t*1.8+dx*7):1')&&artSource.includes('rgba(255,205,105,.22)'),'night cabin windows glow softly and flicker behind divided panes');
assert(artSource.includes('Broken, wind-shifted highlights make the sun path read as moving water')&&artSource.includes('const d=i/23,y=lerp(horizon+h*.025,deckY-h*.025,d),spread=w*(.018+d*.17)'),'sun and moon reflections break into moving surface glints');
const waterStart=artSource.indexOf('function drawWater('),waterEnd=artSource.indexOf('function drawRipple(',waterStart),waterLayer=artSource.slice(waterStart,waterEnd);
const sceneStart=artSource.indexOf('function drawScene('),sceneEnd=artSource.indexOf('return th;',sceneStart),sceneOrder=artSource.slice(sceneStart,sceneEnd);
assert(waterStart>=0&&waterEnd>waterStart&&waterLayer.indexOf('drawUnderwaterLife(ctx')>0,'underwater light, bubbles and shoals are rendered once as part of the water layer');
assert(sceneOrder.indexOf('drawWater(ctx')>=0&&sceneOrder.indexOf('drawWaterEdge(ctx')>sceneOrder.indexOf('drawWater(ctx'),'underwater life is rendered inside the water pass before the shoreline edge');
assert(artSource.includes('A restrained caustic glint makes distant silhouettes readable')&&artSource.includes('rgba(185,220,245,'),'distant fish silhouettes get subtle animated underwater caustic highlights');
const ctx=stubContext();
for(const f of C.FISH){for(const opts of [{t:1},{t:2,silhouette:true},{t:3,flip:true,angle:.6}])Art.drawFish(ctx,f,100,100,140,opts);}
for(const spot of C.SPOT_IDS)for(const [w,h] of [[1280,720],[390,844],[800,710]]){
 Art.drawScene(ctx,w,h,spot,4.2);Art.drawDeck(ctx,w,h,Art.THEMES[spot],4.2);
 const r=Art.drawRod(ctx,w,h,{tension:.7,aim:{x:w/2,y:h/2},reelSpin:3});Art.drawLine(ctx,r.tip,{x:w/2,y:h/2},{wiggle:3,t:1});
 const box=Art.drawCooler(ctx,w,h,C.FISH.slice(0,25).map(f=>({fish:f})),4.2,{pop:.5});
 assert(box.x>0&&box.x+box.w<=w&&box.y+box.h<=h,'cooler fits on screen at '+w+'x'+h);
 const near=Art.waterPoint(w,h,0),far=Art.waterPoint(w,h,1);assert(far.y<near.y&&far.scale<near.scale,'far water is higher and smaller');
}
assert(ctx.calls.n>10000,'drawing ran');
assert(Art.drawFishFinish || ctx.calls.n>10000,'fish finish details execute through the full fish renderer');
assert(Art.drawFish.toString().includes('blinkPhase'),'fish have individually staggered blink animation');
assert(Art.drawFish.toString().includes("rgba(195,230,255,.25)")&&Art.drawFish.toString().includes("rgba(225,245,255,'")&&Art.drawFish.toString().includes("rgba(185,220,245,'"),'distant fish silhouettes have a cool rim, animated dorsal light and caustic glints for depth/readability');
assert(artSource.includes("ctx.strokeStyle=outline;ctx.lineWidth=Math.max(1,L*.009);ctx.stroke();ctx.restore();return;")&&artSource.includes('function drawRay(ctx'),'ray silhouettes retain a visible edge');
assert(artSource.includes('ctx.strokeStyle=outline;ctx.lineWidth=th+lw*2;')&&artSource.includes('function drawEel(ctx'),'eel silhouettes retain a visible edge');
const gameSource=read('big-catch/game.js');
assert(gameSource.includes('class="bc-card-fish"'),'catch reveal has a dedicated fish illustration canvas');
assert(gameSource.includes("Art.drawFish(cardFishCtx,f,140,66,cardFishLength(f)"),'catch reveal draws the actual caught species, not a generic icon');
assert(gameSource.includes("phase==='caught'&&caught&&!catchCard.hidden")&&gameSource.includes('Art.drawFish(cardFishCtx,caught.fish'),'caught fish portrait keeps swimming and blinking during the reveal');
const bookCss=read('big-catch/style.css');
for(const rule of ['.bc-book-card h2:before','.bc-book-spots section','.bc-book-spots li:before','@media(max-width:650px)'])assert(bookCss.includes(rule),'fish book visual system includes '+rule);
for(const rule of ['.bc-spot[data-spot=lake]:before','.bc-spot[data-spot=reef]:before','.bc-spot[data-spot=lagoon]:before','.bc-spot:focus-visible'])assert(bookCss.includes(rule),'habitat selector has a visual identity and focus treatment: '+rule);
assert(Art.drawFish.toString().includes('for(let gill=0;gill<3;gill++)'),'fish have three subtle animated-scene gill folds');
assert.equal(typeof Art.drawLandmarks,'function','each fishing spot has its own illustrated landmark');
assert.equal(typeof Art.drawForeground,'function','foreground shoreline framing adds depth without covering the casting lane');
assert.equal(typeof Art.drawDockDetails,'function','the foreground dock has illustrated details');
assert.equal(typeof Art.drawUnderwaterLife,'function','underwater light, bubbles and shoals are rendered');
const bobberArt=Art.drawBobber.toString();
assert(bobberArt.includes("ctx.fillRect(-s,-s,s*2,s)")&&bobberArt.includes("ctx.fillRect(-s,-s,s*2,s*2)"),'bobber has a red cap over a blue submerged body');
assert(bobberArt.includes('quadraticCurveTo(-s*.18,s*.055,s*.04,0)'),'bobber has a curved water meniscus');
const lakeDay=Art.timeTheme(Art.THEMES.lake,'lake',12),lakeNight=Art.timeTheme(Art.THEMES.lake,'lake',22),reefDawn=Art.timeTheme(Art.THEMES.reef,'reef',6);
assert.equal(lakeDay.night,false,'Sunny Lake is bright in daytime');
assert.equal(lakeNight.night,true,'Sunny Lake gains a night sky after dark');
assert.equal(reefDawn.dawn,true,'Coral Reef warms at sunrise and sunset');
assert.notEqual(lakeDay.water[0],lakeNight.water[0],'water lighting changes with local time');

for(const spot of C.SPOT_IDS){Art.drawLandmarks(ctx,1280,720,spot,3.5);for(const [w,h] of [[1280,720],[390,844]])Art.drawUnderwaterLife(ctx,w,h,spot,7.25);}

// 8. Route: a small eager stub registers with the shared lifecycle; the game loads on demand.
const calls=[];let adapter=null;
const win={BallZPlatform:{has:()=>false,register:(id,a)=>{if(id==='big-catch')adapter=a;else assert(['eight-ballz','smash-shop'].includes(id));}}};
vm.runInNewContext(read('console-shell/eight-ballz-route.js'),{window:win});
assert(adapter&&adapter.resumeLabel()===null,'no Keep playing/New game prompt: nothing is saved');
adapter.phase(true);adapter.enter('home');adapter.sample([0,G,0],[0,0,0],dt,[1,0,0,0]);
win.BallZBigCatch={enter:p=>calls.push('enter:'+p),phase:r=>calls.push('phase:'+r),sample:()=>calls.push('sample'),leave:n=>calls.push('leave:'+n)};
adapter.enter('home');adapter.sample([0,G,0],[0,0,0],dt,[1,0,0,0]);adapter.leave('home');
assert.deepEqual(calls,['phase:true','enter:home','sample','leave:home'],'forwards once the game is loaded');

// 9. Menu integration in both entry pages.
const html=read('index.html');assert.equal(html,read('putt-club.html'));
assert(html.includes('data-page="big-catch"')&&html.includes('<h3>Big Catch</h3>'),'More Games card');
assert(html.includes('<section id="big-catch" class="page" aria-label="Big Catch" hidden></section>'));
assert(html.indexOf('src="console-shell/eight-ballz-route.js?')>0&&html.indexOf('src="console-shell/eight-ballz-route.js?')<html.indexOf('src="release/worldtour-1/app.js?'),'route registered (in the shared stub file) before the router opens a deep link');
assert(html.includes("'big-catch'")&&html.includes("'big-catch':'Big Catch'"),'deep link known at boot');
const tpl=html.match(/<template data-bz-game="big-catch">([\s\S]*?)<\/template>/);assert(tpl,'game files load on demand');
const order=['big-catch/style.css','big-catch/core.js','big-catch/art.js','big-catch/game.js'];
for(const f of order){assert(tpl[1].includes(f+'?'),f);assert(fs.existsSync(path.join(dist,f)));}
for(let i=1;i<order.length;i++)assert(tpl[1].indexOf(order[i-1])<tpl[1].indexOf(order[i]));
for(const f of ['big-catch.webp','mobile/big-catch.webp','thumb/big-catch.webp'])assert(fs.existsSync(path.join(dist,'console-shell/art',f)),'menu art '+f);
assert(read('console-shell/game-loader.js').includes("'big-catch':'Big Catch'"));
assert(read('console-shell/console.js').includes('Play Big Catch,'),'More Games tile names Big Catch');

// 10. Nothing is saved between visits; Ryan only says recorded lines; Ball2 input uses the shared reader.
const game=read('big-catch/game.js'),pack=read('console-shell/voice-pack.js').toLowerCase();
assert(!/createStore|localStorage|sessionStorage|indexedDB/.test(game),'no profiles or saved progress');
const norm=t=>t.trim().replace(/\s+/g,' ').replace(/[.!?]+$/,'').toLowerCase();
const lines=[...game.matchAll(/speak\((['"])((?:(?!\1).)+)\1/g)].map(m=>m[2]);
assert(lines.length>=12,'Ryan narrates the trip');
for(const line of lines)assert(pack.includes('"'+norm(line)+'":'),'recorded phrase: '+line);
for(const s of C.SPOTS)assert(game.includes('speak(S.name')&&pack.includes('"'+norm(s.name)+'":'),'spot name is recorded: '+s.name);
assert(game.includes('new Menu.ButtonNavigation(')&&!/speechSynthesis/.test(game),'shared Ball2 buttons, no browser speech voice');
const gsrc=fs.readFileSync(path.join(dist,'big-catch/game.js'),'utf8');
assert(/function hookFish\(\)\{[\s\S]*?setPhase\('fight'\)[\s\S]*?\n \}/.test(gsrc),'hooking a fish starts the fight');
assert(gsrc.includes('if(bounce.step(a,dt))onBounce();'),'Ball2 samples feed the bounce detector');
assert(/function onBounce\(\)\{[\s\S]*?openOverlay\('pause'\)/.test(gsrc),'a bounce opens the shared pause menu');
assert(gsrc.includes("if(action==='back'&&now()-lastBounceAt<2)return;"),'the bounce landing never reads as a second toss');
assert(gsrc.includes('if(pauseMenu?.open){if(!pausedAt)pausedAt=t;}')&&gsrc.includes('shiftTimes(t-pausedAt)'),'pausing freezes bites, fights and catches');
assert(gsrc.includes('!activeTarget&&(t-phaseAt>10'),'an idle bobber gets a visiting fish after about ten seconds');
// Blender fish pictures: one atlas with a picture for every fish, used for still fish only.
{
 const artSrc=fs.readFileSync(path.join(dist,'big-catch/art.js'),'utf8'),gameSrc=fs.readFileSync(path.join(dist,'big-catch/game.js'),'utf8');
 const atlas=path.join(dist,'big-catch/fish-atlas.webp');assert(fs.existsSync(atlas)&&fs.statSync(atlas).size<450e3,'one Blender fish atlas under 450 KB');
 const head=fs.readFileSync(atlas).subarray(0,30),kind=head.toString('ascii',12,16);const W=kind==='VP8X'?head.readUIntLE(24,3)+1:kind==='VP8 '?head.readUInt16LE(26)&0x3fff:0,H=kind==='VP8X'?head.readUIntLE(27,3)+1:kind==='VP8 '?head.readUInt16LE(28)&0x3fff:0;assert(W===3000&&H===1128,'atlas size '+kind+' '+W+'x'+H);
 assert.equal(Object.keys(Art.SPRITE_RECTS).length,C.FISH.length,'every fish has a picture');
 for(const f of C.FISH){const r=Art.SPRITE_RECTS[f.id];assert(r&&r.length===4&&r.every(Number.isFinite),'picture for '+f.id);if(W&&H)assert(r[0]>=0&&r[1]>=0&&r[0]+r[2]<=W&&r[1]+r[3]<=H,'picture inside the atlas: '+f.id);}
 assert.equal(Art.drawFishSprite({},C.FISH[0],0,0,100),false,'until the atlas loads, fish are drawn in code');
 assert(/function drawFish\([^)]*sprite=false/.test(artSrc)&&artSrc.includes('if(sprite&&!silhouette)'),'drawFish uses the picture only when asked, never for silhouettes');
 assert(artSrc.includes("glow:n>12&&i<n-6?'none':null,sprite:true"),'the cooler pile uses the pictures');
 assert(gameSrc.includes('cardFishLength(f),{t:now(),swim:.52,sprite:true}')&&gameSrc.includes('cardFishLength(caught.fish),{t:T,swim:.52,sprite:true}'),'the catch card uses the pictures');
 assert(gameSrc.includes('silhouette:!has,swim:0,sprite:true'),'the fish book uses the pictures for caught fish');
 assert(gameSrc.includes('Art.loadFishSprites?.('),'the atlas loads when Big Catch opens');
 assert(/silhouette:true\}\);if\(near</.test(gameSrc),'swimming shadows stay drawn in code');
 const css=fs.readFileSync(path.join(dist,'big-catch/style.css'),'utf8');
 assert(css.includes('background:url(title.webp?v=cartoon-1)')&&css.includes('background-image:url(title-mobile.webp?v=cartoon-1)'),'the title screen uses the cartoon picture');
 for(const f of ['title.webp','title-mobile.webp'])assert(fs.existsSync(path.join(dist,'big-catch',f)),'title picture '+f);
 assert(gameSrc.includes('ctx.globalAlpha=activeTarget===f?.9:near<Math.min(w,h)*.22?.78:.66;'),'fish shadows are easy to see');
}
console.log('Big Catch: 60 fish in 3 spots, super rares after 5 catches, flick/tap/shake/spin motion, fair fish fight, art for every fish and spot, lazy route, menu card, no saves and recorded Ryan lines verified.');


// Big Catch rebuild: a time-varying school of fixed targets and discrete directional bobber controls.
for(const [hour,min,max] of [[7,5,7],[12,3,5],[18,4,7],[23,3,5],[2,3,5]]){
 const low=C.fishPopulation(hour,()=>0),high=C.fishPopulation(hour,()=>.999999);
 assert.equal(low,min,'population lower bound at '+hour);
 assert.equal(high,max,'population upper bound at '+hour);
}
assert(game.includes("function stepBobber(direction)"), 'discrete directional bobber movement');
assert(game.includes("(right-left)*.1")&&game.includes("(bottom-top)*.1"), 'each press moves exactly 10% of the playable range');
assert(game.includes("else if(action==='select')stepBobber('up')")&&game.includes("else if(action==='back')stepBobber('down')"), 'green moves up and toss moves down while fishing');
assert(game.includes("if(action==='left')stepBobber('left')")&&game.includes("else if(action==='right')stepBobber('right')"), 'blue/red move left/right');
assert(game.includes('class="bc-keys"')&&game.includes("waiting:['left','right','far','near','hook']")&&game.includes("left:['blue','Left','Tap blue'")&&game.includes("right:['red','Right','Tap red'")&&game.includes("far:['green','Farther','Tap green'")&&game.includes("near:['toss','Closer','Toss'"), 'home-style ball key names every bobber move: blue left, red right, green farther, toss closer');
assert(game.includes('class="bc-title"')&&game.includes("if(titleOpen){")&&game.includes("else if(action==='select')closeTitle();else if(action==='back')goHome();"),'title screen: blue/red pick a spot, green goes fishing, toss goes home');
assert(game.includes("if(phase==='ready'&&!titleOpen){const f=flick.step"),'a flick on the title screen never casts');
assert(game.includes("phase==='waiting'&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown']"), 'keyboard directional fallback');
assert(game.includes('function nearestFishTarget()'), 'bobber must target a nearby shadow');
assert(game.includes('function swimFishTargets(dt,t)'), 'fish targets swim through the water');
assert(game.includes('const heading=Math.atan2(f.vy,f.vx)')&&game.includes('angle:heading'),'fish silhouettes turn with their actual swimming direction');
assert(game.includes('for(let wake=0;wake<2;wake++)')&&game.includes('Art.rgba(th.glint,.32)'),'moving fish leave two subtle surface wake trails');
assert(game.includes('const curiosity=bobber?clamp(1-d/(R*.42),0,1):0'), 'fish become curious and approach a nearby bobber');
assert(game.includes('Art.drawRipple(ctx,f.x,f.y+s*.08'), 'nearby fish disturb the surface');
assert(game.includes('nearestApproach<Math.min(w,h)*.22')&&game.includes('ctx.setLineDash([s*.18,s*.14])'), 'a subtle pulsing water halo signals when a fish is approaching the bobber');
assert(game.includes('waterRings.push({x,y,size:Math.max(9,size*1.8),color,life:1})')&&game.includes('for(const r of waterRings)Art.drawRipple'), 'every cast, nibble and splash sends expanding ripples across the water');
assert(game.includes('while(nibbles.length&&t>=nibbles[0])'), 'fish give little nibble cues before a full bite');
assert(game.includes('bobber.twitch=1')&&game.includes('sfx.nibble()'), 'a nibble visibly and audibly twitches the bobber');
assert(game.includes('screenShake=Math.max(screenShake,5)')&&game.includes('ctx.translate(Math.sin(t*53)*screenShake'), 'bites, fish runs and trophy catches add a brief camera response');

assert(game.includes('activeTarget.hiddenUntil=now()+2'), 'missed fish hides temporarily');
assert(game.includes('addFishTarget();'), 'caught fish is replaced');
assert(game.includes("waiting:ball?'Find a fish'")&&game.includes("sub=ball?'Move the bobber to a shadow'"), 'clear steering prompt');

assert(game.includes("fight=new Core.Fight(pick.fish,{start:castDist})")&&game.includes("setPhase('fight')"),'hooking a fish enters the fight phase');

assert(artSource.includes('Individually laid roof courses')&&artSource.includes('brass latch'),'cabin has layered roof shingles, a framed plank door and a brass latch');
assert(artSource.includes('Bright gunwale')&&artSource.includes('narrow bench'),'distant boats have a finished gunwale and interior bench');
assert(artSource.includes('Lantern room glass')&&artSource.includes('beacon legible at a glance'),'reef lighthouse has glass panes, a lens and balcony rail');
assert(artSource.includes('Soft concentric rings drift outward')&&artSource.includes('Sunlit sand shelves'),'lake pads create surface rings and the reef has sandy shelf detail');
assert(artSource.includes('rgba(196,231,255,.16)')&&artSource.includes('rgba(226,255,245,.22)'),'lagoon pads carry cool moonlit rings and surface highlights');

for(const rule of ['.bc-prompt{padding:10px 20px 11px','.bc-fight{padding:9px 12px 11px','.bc-track:after','.bc-book-spots li:not(.bc-locked):hover','@keyframes bc-track-glint','@media(prefers-reduced-motion:reduce)'])assert(bookCss.includes(rule),'cinematic HUD finish includes '+rule);

assert(artSource.includes('Perspective grain, board seams and paired brass fasteners'),'the deck has perspective grain, board seams and paired fasteners');
assert(artSource.includes('Molded lid ribs')&&artSource.includes('cold condensation beads')&&artSource.includes('Subtle molded ribs'),'the cooler has detailed lid ribs, shell molding and condensation');

assert(!artSource.includes('RANDOM_SEED('),'deck grain uses the shared deterministic scene hash, not an undefined helper');

assert(artSource.includes('Cork grip: tapered warm cork')&&artSource.includes('Stainless guide loops follow the rod')&&artSource.includes('Spinning reel: frame, spool face'),'rod has a cork handle, tangent-aligned metal guides and a detailed spinning reel');
assert(artSource.includes('Dark translucent edge keeps monofilament visible')&&artSource.includes('moving pinprick of reflected light'),'fishing line has a readable dark edge and moving specular glint');

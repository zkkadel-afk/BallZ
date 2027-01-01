/* Spin & Sing: the party song list (titles and artists only), the wheel
   deck, the wheel's path, the spin trigger (synthetic gyro, not live
   hardware), the route stub, page, card and cover art. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dist=path.join(__dirname,'..','dist'),read=f=>fs.readFileSync(path.join(dist,f),'utf8');
const C=require(path.join(dist,'spin-sing/core.js'));

// 1. A big party list: title, artist and decade only, no duplicates, no links or lyrics.
assert(C.HITS.length>=200,'a big list of party songs: '+C.HITS.length);
const keys=new Set();
for(const h of C.HITS){assert.deepEqual(Object.keys(h).sort(),['artist','decade','id','title']);assert(h.title&&h.artist);assert(/^\d0s$/.test(h.decade),h.title);
 const k=(h.title+'|'+h.artist).toLowerCase();assert(!keys.has(k),'duplicate '+k);keys.add(k);}
assert(new Set(C.HITS.map(h=>h.decade)).size>=6,'songs from many decades');
const game=read('spin-sing/game.js');
assert(!/youtube|https?:\/\//i.test(game+read('spin-sing/core.js')),'no links');

// 2. The wheel: twelve songs, no repeats until the whole list has played.
let seed=1;const rand=()=>(seed=(seed*16807)%2147483647)/2147483647;
const w=C.makeWheel(rand);assert.equal(w.slices.length,C.SLICES);assert.equal(new Set(w.slices.map(s=>s.id)).size,C.SLICES);
const seen=new Set(w.slices.map(s=>s.id));
for(let i=0;i<C.HITS.length-C.SLICES;i++){const s=C.replace(w,C.pick(w,rand));assert(!seen.has(s.id),'no repeat before the list runs out');seen.add(s.id);}
assert.equal(seen.size,C.HITS.length);
for(let i=0;i<300;i++){C.replace(w,C.pick(w,rand));assert.equal(new Set(w.slices.map(s=>s.id)).size,C.SLICES,'never the same song twice on the wheel');}

// 3. The wheel's path ends exactly where it aims; a harder spin rides longer.
assert.equal(C.ease(0),0);assert.equal(C.ease(1),1);
let prev=0;for(let u=0;u<=.94;u+=.01){const e=C.ease(u);assert(e>=prev-1e-9);prev=e;}
assert(C.ease(.95)>1,'a tiny overshoot before it settles');
const p=C.spinPlan(1),q=C.spinPlan(0);assert(p.ms>q.ms&&p.turns>q.turns);

// 4. Spin trigger: a real spin fires with power; still or a wobble does not.
const dt=1/800,t=C.createSpinTrigger();let fired=null;
for(let i=0;i<800&&!fired;i++)fired=t.push([0,0,i<400?0:25],dt);assert(fired&&fired.power>.5,'a hard spin fires');
const t2=C.createSpinTrigger();let f2=null;for(let i=0;i<1600;i++)f2=f2||t2.push([0,0,0],dt);assert(!f2,'still never spins');
const t3=C.createSpinTrigger();let f3=null;for(let i=0;i<40;i++)f3=f3||t3.push([0,0,10],dt);for(let i=0;i<200;i++)f3=f3||t3.push([0,0,0],dt);assert(!f3,'a quick wobble is not a spin');

// 5. Route, page, card, cover.
const stub=read('console-shell/eight-ballz-route.js');let adapter=null;
new Function('window',stub)({BallZPlatform:{has:()=>false,register:(id,a)=>{if(id==='spin-sing')adapter=a;}}});
assert(adapter&&typeof adapter.sample==='function'&&adapter.resumeLabel()===null,'lazy route stub');
for(const f of ['index.html','putt-club.html']){const html=read(f);
 assert(html.includes("'spin-sing'")&&html.includes("'spin-sing':'Spin & Sing'"),f+': deep link #spin-sing');
 assert(html.includes('<section id="spin-sing" class="page"'),f+': page');
 assert(/<template data-bz-game="spin-sing">[^<]*<link[^>]*spin-sing\/style\.css[^]*?spin-sing\/game\.js[^]*?<\/template>/.test(html),f+': loads on demand');
 assert(html.includes('data-page="spin-sing" data-art="spin-sing"'),f+': More Games card');}
for(const d of ['','mobile/','thumb/'])assert(fs.existsSync(path.join(dist,'console-shell/art/'+d+'spin-sing.webp')),'cover '+d);
assert(/BallZPauseMenu\?\.create\(\{owner:'spin-sing'/.test(game),'shared pause menu');
const vctx={window:{}};new Function('window',read('console-shell/voice-pack.js'))(vctx.window);
const norm=x=>String(x).trim().replace(/\s+/g,' ').replace(/[.!?]+$/,'').toLowerCase().replace(/[’‘]/g,"'");
const said=[...game.matchAll(/say\((['"])((?:(?!\1).)+)\1/g)].map(m=>m[2]).concat(['Give it a big spin!','Spin it!']);
for(const x of ['Give it a big spin!','Spin it!'])assert(game.includes("'"+x+"'"));
assert(said.length>=4);for(const x of said)assert(vctx.window.BallZVoicePack[norm(x)],'Ryan has a recording for: '+x);
console.log('Spin & Sing: '+C.HITS.length+' party songs, wheel, spin and route ok');

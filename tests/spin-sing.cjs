/* Spin & Sing: song list (public-domain words only), wheel deck, spin
   trigger (synthetic gyro, not live hardware), lyric timing, the route stub,
   page, card and cover art. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dist=path.join(__dirname,'..','dist'),read=f=>fs.readFileSync(path.join(dist,f),'utf8');
const C=require(path.join(dist,'spin-sing/core.js')),S=require(path.join(dist,'music/rhythm-songs.js'));

// 1. Sing-alongs use Rhythm Rescue's public-domain melodies; every line fits the tune.
assert(C.SINGALONGS.length>=10);
for(const e of C.SINGALONGS){
 const tune=C.tuneFor(e,S);assert(tune,e.id+' has a tune');assert(/\d{4}|traditional/i.test(e.by),e.id+' says where it comes from');
 const arr=S.arrange(tune),bars=Math.round((arr.length-arr.lead)/tune.beats);
 let prev=-1;for(const [bar,words] of e.lines){assert(bar>prev&&bar<bars,e.id+' line at bar '+bar);assert(words.length>3);prev=bar;}
}
// 2. Party hits show title and artist only; no lyrics field anywhere.
assert(C.HITS.length>=30);for(const h of C.HITS){assert(h.title&&h.artist);assert.deepEqual(Object.keys(h).sort(),['artist','id','title']);}
assert.equal(C.videoURL({title:"Don't Stop",artist:'A & B'}),'https://www.youtube.com/results?search_query='+encodeURIComponent("Don't Stop A & B karaoke"));

// 3. The wheel: ten songs, no repeats until the mix runs out, mixes filter.
let seed=1;const rand=()=>(seed=(seed*16807)%2147483647)/2147483647;
let w=C.makeWheel('all',rand);assert.equal(w.slices.length,C.SLICES);assert.equal(new Set(w.slices.map(s=>s.key)).size,C.SLICES);
const total=C.entries('all').length,seen=new Set(w.slices.map(s=>s.key));
for(let i=0;i<total-C.SLICES;i++){const s=C.replace(w,C.pick(w,rand));assert(!seen.has(s.key),'no repeat before the deck runs out');seen.add(s.key);}
assert.equal(seen.size,total);for(let i=0;i<50;i++)C.replace(w,C.pick(w,rand));assert.equal(w.slices.length,C.SLICES);
assert(C.makeWheel('sing',rand).slices.every(s=>s.kind==='sing'));assert(C.makeWheel('hits',rand).slices.every(s=>s.kind==='hit'));

// 4. Spin trigger: a real spin fires with power, holding still or a wobble does not.
const dt=1/800,t=C.createSpinTrigger();let fired=null;
for(let i=0;i<800&&!fired;i++)fired=t.push([0,0,i<400?0:25],dt);assert(fired&&fired.power>.5,'a hard spin fires');
const t2=C.createSpinTrigger();let f2=null;for(let i=0;i<1600;i++)f2=f2||t2.push([0,0,0],dt);assert(!f2,'still never spins');
const t3=C.createSpinTrigger();let f3=null;for(let i=0;i<40;i++)f3=f3||t3.push([0,0,10],dt);for(let i=0;i<200;i++)f3=f3||t3.push([0,0,0],dt);assert(!f3,'a quick wobble is not a spin');
const p=C.spinPlan(1),q=C.spinPlan(0);assert(p.ms>q.ms&&p.turns>q.turns,'harder spin, longer wheel');

// 5. Lyric timing: lines light up in order with the tune, and sweep from 0 to 1.
const auld=C.SINGALONGS.find(e=>e.id==='auld'),tune=C.tuneFor(auld,S),map=S.timeMap(tune),len=map.arrangement.length;
assert.equal(C.lineAt(auld,tune,0),0,'the pickup lights the first line');
let last=-1;for(let b=0;b<len;b+=.25){const k=C.lineAt(auld,tune,b);assert(k>=last);last=k;const pr=C.lineProgress(auld,tune,b,k,len);assert(pr>=0&&pr<=1);}
assert.equal(last,auld.lines.length-1,'every line is reached');
assert(Math.abs(C.beatAt(map,map.at(17))-17)<1e-6,'time to beat round trip');

// 6. Route, page, card, cover.
const stub=read('console-shell/eight-ballz-route.js');let adapter=null;
new Function('window',stub)({BallZPlatform:{has:()=>false,register:(id,a)=>{if(id==='spin-sing')adapter=a;}}});
assert(adapter&&typeof adapter.sample==='function'&&adapter.resumeLabel()===null,'lazy route stub');
for(const f of ['index.html','putt-club.html']){const html=read(f);
 assert(html.includes("'spin-sing'")&&html.includes("'spin-sing':'Spin & Sing'"),f+': deep link #spin-sing');
 assert(html.includes('<section id="spin-sing" class="page"'),f+': page');
 assert(/<template data-bz-game="spin-sing">[^]*music\/rhythm-songs\.js[^]*spin-sing\/game\.js/.test(html),f+': loads on demand with the tunes');
 assert(html.includes('data-page="spin-sing" data-art="spin-sing"'),f+': More Games card');}
for(const d of ['','mobile/','thumb/'])assert(fs.existsSync(path.join(dist,'console-shell/art/'+d+'spin-sing.webp')),'cover '+d);
const game=read('spin-sing/game.js');
assert(/BallZPauseMenu\?\.create\(\{owner:'spin-sing'/.test(game),'shared pause menu');
assert(/target="_blank" rel="noopener noreferrer"/.test(game),'video opens in a new tab');
const vctx={window:{}};new Function('window',read('console-shell/voice-pack.js'))(vctx.window);
const norm=x=>String(x).trim().replace(/\s+/g,' ').replace(/[.!?]+$/,'').toLowerCase().replace(/[’‘]/g,"'");
const said=[...game.matchAll(/say\((['"])((?:(?!\1).)+)\1/g)].map(m=>m[2]).concat(['Give it a big spin!','Spin it!']);assert(said.length>=5);for(const x of ['Give it a big spin!','Spin it!'])assert(game.includes("'"+x+"'"));
for(const x of said)assert(vctx.window.BallZVoicePack[norm(x)],'Ryan has a recording for: '+x);
console.log('Spin & Sing: songs, wheel, spin, lyrics and route ok');

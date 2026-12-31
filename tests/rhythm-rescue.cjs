/* Music Lab: Rhythm Rescue. Songs, charts, timing rules, inputs and wiring.
   Synthetic checks only; real Ball2 play still needs the hardware. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dist=path.join(__dirname,'..','dist'),read=f=>fs.readFileSync(path.join(dist,f),'utf8');
const Songs=require('../dist/music/rhythm-songs.js'),Core=require('../dist/music/rhythm-core.js');
const {ImpactDetector}=require('../dist/motion-events.js');
const G=9.81,dt=1/800;

// Every song is public domain: composed before 1929 or traditional, with a source.
assert(Songs.SONGS.length>=15,'a full jukebox');
const ids=new Set();
for(const s of Songs.SONGS){
 assert(!ids.has(s.id),'unique id '+s.id);ids.add(s.id);
 assert(s.title&&s.voice&&s.source,'title, narrator cue and source for '+s.id);
 const years=(s.source.match(/\b1[0-9]{3}\b/g)||[]).map(Number);
 assert(/Traditional/i.test(s.source)||years.length&&Math.max(...years)<1929,s.id+' is public domain by its source');
 assert(/^#[0-9a-f]{6}$/i.test(s.color),s.id+' color');
 // Every bar adds up to the meter, so the beat never drifts.
 const m=Songs.parseMelody(s.melody);
 m.bars.forEach((b,i)=>assert(Math.abs(b-(i===0&&s.pickup?s.pickup:s.beats))<1e-9,s.id+' bar '+(i+1)+' adds up'));
 assert.equal(s.chords.split('|').length,m.bars.length,s.id+' has a chord for every bar');
 for(const n of m.notes)assert(n.midi>=45&&n.midi<=88,s.id+' notes stay in a friendly range');
 const total=Songs.timeMap(s).total;assert(total>15&&total<60,s.id+' plays for '+total.toFixed(1)+' s');
}
// Songs still under copyright stay out (for example Happy Birthday's words and Wheels on the Bus).
assert(!Songs.SONGS.some(s=>/birthday|wheels on the bus/i.test(s.title)));
assert.equal(Songs.midi('A4'),69);assert.equal(Songs.midi('C4'),60);assert.equal(Songs.midi('F#4'),66);assert.equal(Songs.midi('Bb3'),58);
assert.deepEqual(Songs.chordTones('Am').tones,[9,0,4]);assert.equal(Songs.chordTones('-'),null);
// A repeat's pickup sits inside the last bar, so bars stay on the beat grid.
{const e=Songs.byId.elise,a=Songs.arrange(e);assert.equal(a.sections[1].beat,24);assert.equal(a.length,49);}
// Hall of the Mountain King speeds up each time round.
{const map=Songs.timeMap(Songs.byId.mountain),s=map.spans;assert(s[3].spb<s[0].spb*.65);}

// Charts: Hard has the most notes and the fastest highway; Easy the fewest.
for(const s of Songs.SONGS){
 const charts=Core.LEVEL_ORDER.map(l=>Core.buildChart(Songs,s,l));
 assert(charts[0].notes.length<=charts[1].notes.length&&charts[1].notes.length<=charts[2].notes.length,s.id+' more notes as it gets harder');
 assert(charts[0].travel>charts[1].travel&&charts[1].travel>charts[2].travel,s.id+' notes fly faster as it gets harder');
 for(const c of charts){
  assert(c.notes.length>=12,s.id+' '+c.level+' has a real chart');
  for(let i=1;i<c.notes.length;i++)assert(c.notes[i].t-c.notes[i-1].t>=Core.LEVELS[c.level].minGap-1e-6,s.id+' '+c.level+' notes leave time for a hand');
  assert(c.notes[c.notes.length-1].gold,s.id+' ends on a gold shake note');
  // Every note asks for one move: tap blue, green or red.
  const colors=new Set(c.notes.map(n=>n.color));
  for(const n of c.notes)assert(Core.COLORS.includes(n.color),s.id+' '+c.level+' every note has a move color');
  if(c.level==='easy')assert(!colors.has('green')&&colors.has('blue')&&colors.has('red'),s.id+' Easy uses blue and red only');
  else assert(colors.size>=2,s.id+' '+c.level+' mixes the colors');
  // Low notes go to the left lane, high notes to the right.
  const avg=k=>{const m=c.notes.filter(n=>n.color===k).map(n=>n.midi);return m.reduce((a,b)=>a+b,0)/m.length;};
  if(colors.has('blue')&&colors.has('red'))assert(avg('blue')<avg('red'),s.id+' '+c.level+' blue notes are lower than red');
 }
}
{
 let mixed=0,all=0;for(const s of Songs.SONGS)for(const l of ['medium','hard']){all++;if(new Set(Core.buildChart(Songs,s,l).notes.map(n=>n.color)).size===3)mixed++;}
 assert(mixed>=all*.9,'Medium and Hard use all three colors in nearly every song');
}
const totals=lvl=>Songs.SONGS.reduce((n,s)=>n+Core.buildChart(Songs,s,lvl).notes.length,0);
assert(totals('hard')>totals('easy')*1.6,'Hard has many more notes than Easy overall');

// Judge: only the right color at the right time scores. Accidents never hurt.
{
 const chart=Core.buildChart(Songs,Songs.byId.twinkle,'medium'),j=new Core.Judge(chart),n=chart.notes;
 const other=c=>Core.COLORS.find(x=>x!==c);
 assert.equal(j.hit(n[0].t+.01,n[0].color).grade,'perfect');
 const before={...j.counts},score=j.score,combo=j.combo;
 for(const t of [n[0].t+.3,n[0].t+.31,n[1].t-.4])assert.equal(j.hit(t,n[1].color),null,'a hit between notes matches nothing');
 assert.deepEqual(j.counts,before);assert.equal(j.score,score);assert.equal(j.combo,combo,'extra hits never cost combo or points');
 assert.equal(j.extra,3);
 // The wrong color on time is ignored: no points, no combo lost, and the
 // note can still be played with its own color.
 for(const c of Core.COLORS.filter(c=>c!==n[1].color)){const w=j.hit(n[1].t,c);assert(w&&w.wrong&&w.want===n[1].color,'a wrong color says which color the note wants');}
 assert.deepEqual(j.counts,before);assert.equal(j.score,score);assert.equal(j.combo,combo,'a wrong color never costs combo or points');
 assert.equal(j.hit(n[1].t+.12,n[1].color).grade,'great','the note is still live after a wrong color');assert.equal(j.hit(n[2].t-.2,n[2].color).grade,'good');
 assert.equal(j.hit(n[n.length-1].t+.6,n[n.length-1].color),null,'too late is no hit, and no penalty');
 assert.equal(j.combo,3);
 j.update(n[3].t+.3);assert.equal(j.counts.miss,1);assert.equal(j.combo,0,'a missed note only resets the combo');
 assert.equal(j.score,score+80+50,'scores never go down');
 // One slap can only ever claim one note.
 const k=new Core.Judge(chart);k.hit(n[0].t,n[0].color);assert.equal(k.hit(n[0].t,n[0].color),null);
 // Finishing always rescues the song: at least one star, even with every note missed.
 const lazy=new Core.Judge(chart);lazy.update(chart.length+5);assert.equal(lazy.stars(),1);assert(lazy.done(chart.length+5));
 const pro=new Core.Judge(chart);for(const x of n)pro.hit(x.t,x.color);pro.update(chart.length+1);assert.equal(pro.stars(),3);assert.equal(pro.multiplier(),4);
 // Shaking on a gold note only ever adds.
 const gold=n.find(x=>x.gold),sb=pro.score;assert(pro.shakeBonus(gold.t+.1,1,.1)>0);assert(pro.score>sb);assert.equal(pro.shakeBonus(gold.t+.1,0,.1),0);
}
// Two notes close together in different lanes: each color claims its own.
{
 const chart={notes:[{id:0,t:1,color:'blue'},{id:1,t:1.1,color:'red'}],windows:Core.LEVELS.hard.windows,length:2},j=new Core.Judge(chart);
 assert.equal(j.hit(1.06,'red').note.id,1,'red claims the red note even when the blue one is closer');
 assert.equal(j.hit(1.06,'blue').note.id,0);
}
// Input lag learning is bounded.
{const l=new Core.LagTracker();for(let i=0;i<200;i++)l.learn('ball',.19);assert(l.get('ball')<=.045+.09+1e-9);l.learn('ball',5);assert(Number.isFinite(l.get('ball')));}

// Shake meter: a steady shake fills it, one slap or a still ball never does.
{
 const s=new Core.ShakeMeter({need:.5});let fired=0;
 for(let i=0;i<400;i++)if(s.push([0,0,G],dt))fired++;
 for(let j=0;j<6;j++)if(s.push([0,0,G+25*G*Math.sin(Math.PI*(j+.5)/6)],dt))fired++;
 for(let i=0;i<400;i++)if(s.push([0,0,G],dt))fired++;
 assert.equal(fired,0,'a slap is not a shake');
 for(let i=0;i<800;i++)if(s.push([4*G*Math.sin(2*Math.PI*6*i*dt),0,G],dt))fired++;
 assert.equal(fired,1,'one shake chooses once');
 const m=new Core.ShakeMeter();let f2=0;for(let i=0;i<40;i++)if(m.feed(1,.016))f2++;assert.equal(f2,1,'mouse wiggle shakes too');
}
// Steering tilt: red down goes left, blue down goes right, pole up does nothing.
{
 const run=(a,sec,t=new Core.SteerTilt())=>{let out=[];for(let i=0;i<sec/dt;i++){const d=t.push(a,dt);if(d)out.push(d);}return out;};
 const level=[0,0,G],t=new Core.SteerTilt();run(level,.3,t);
 assert.deepEqual(run([0,-G*.6,G*.8],.3,t),[-1],'tip red down: one step left');
 run(level,.3,t);assert.deepEqual(run([0,G*.6,G*.8],.3,t),[1],'tip blue down: one step right');
 assert(run([0,G*.7,G*.7],1.2,t).length>=3,'hold the tip to keep spinning');
 const up=new Core.SteerTilt();run(level,.3,up);assert.deepEqual(run([0,-G,0],2,up),[],'holding a pole straight up is not a steering tip');
}
// Ball hits for the song: a big swing-and-slap counts once, with its real age.
{
 const h=new Core.BallHits(ImpactDetector),seen=[];
 const push=a=>{const r=h.push(a,[2,2,2]);if(r)seen.push(r);};
 for(let k=0;k<5;k++){
  for(let i=0;i<220;i++)push([0,0,G]);
  for(let j=0;j<40;j++)push([0,0,G-3*G*Math.sin(Math.PI*j/40)]);
  for(let j=0;j<6;j++)push([0,0,G+22*G*Math.sin(Math.PI*(j+.5)/6)]);
  for(let j=0;j<60;j++)push([0,0,G-2*G*Math.exp(-j/20)*Math.sin(j/3)]);
 }
 assert.equal(seen.length,5,'five big slaps, five hits');
 for(const r of seen)assert(r.age>.01&&r.age<.05,'hit age covers the detector window');
 for(const r of seen)assert(Core.COLORS.includes(r.color),'every ball hit says which part was hit');
 assert.equal(new Core.BallHits(null).push([0,0,G],[0,0,0]),null);
}
// Saved data is only best stars.
assert(Core.validSave({best:{'twinkle:easy':3}}));assert(!Core.validSave({best:{'twinkle:easy':7}}));assert(!Core.validSave(null));

// Wiring: Music Lab fills the Labs spot and loads on demand.
for(const f of ['index.html','putt-club.html']){
 const html=read(f);
 assert(html.includes("'music']")||html.includes("'music',"),f+' knows the music route');assert(html.includes("music:'Music Lab'"),f+' route name');
 assert(/<section id="music" class="page" aria-label="Music Lab" hidden><\/section>/.test(html),f+' page');
 assert(/<template data-bz-game="music">[^]*?music\/rhythm-songs\.js[^]*?music\/rhythm-core\.js[^]*?music\/rhythm-audio\.js[^]*?music\/rhythm-game\.js[^]*?<\/template>/.test(html),f+' loads the game on demand in order');
 assert(html.includes('console-shell/math-lab-route.js?v=music-1'),f+' Labs route stubs, refreshed');
}
assert(/data-page="music" data-art="ball-beats"/.test(read('index.html')),'Music Lab card uses the approved Music Lab art');
const con=read('console-shell/console.js');
assert(con.includes("labIds=['science','math','music']"),'Labs holds Science, Math and Music Lab');
assert(!/upcoming-music-lab/.test(con),'Music Lab is no longer coming soon');
assert(con.includes("entry.id!=='music'"),'Music Lab opens without a ball');
assert(read('console-shell/game-loader.js').includes("music:'Music Lab'"));
{
 const calls=[],regs={};const win={BallZPlatform:{has:id=>id in regs,register:(id,a)=>{regs[id]=a;}}};
 new Function('window',read('console-shell/math-lab-route.js'))(win);assert.deepEqual(Object.keys(regs).sort(),['math','music'],'one stub file registers both labs');
 const reg={a:regs.music};
 win.BallZMusicLab={enter:()=>calls.push('enter'),phase:v=>calls.push('phase:'+v),sample:()=>calls.push('sample'),leave:()=>calls.push('leave')};
 reg.a.phase(true);reg.a.enter('home');reg.a.sample([0,G,0],[0,0,0],dt);reg.a.leave('home');
 assert.deepEqual(calls,['phase:true','phase:true','enter','sample','leave']);
}
// The three moves are always on screen during a song, each with its
// picture, word and keys, and each pad plays its own color.
{
 const game=read('music/rhythm-game.js'),css=read('music/rhythm.css');
 for(const c of ['blue','green','red'])assert(game.includes("{color:'"+c+"'"),c+' pad');
 assert(/class="rr-pads"[^]*rr-pad-ball[^]*Tap \$\{p\.color\}[^]*<kbd>/.test(game),'pads show the ball, the move and the keys');
 assert(!/rr-pads"[^\n]*\shidden[\s>]/.test(game)&&game.includes("$('.rr-hud').hidden=next!=='play'"),'pads show for the whole song');
 assert(/ArrowLeft:'blue'[^]*ArrowDown:'green'[^]*ArrowRight:'red'/.test(game),'keyboard keeps one key per color');
 assert(game.includes("onHit('ball',hit.age,hit.force,hit.color)"),'the ball passes the part that was hit');
 assert(game.includes("onHit('pointer',0,1,b.dataset.pad)"),'tapping a pad plays its color');
 assert(/\.rr-pad\[data-pad=red\] \.rr-part-red/.test(css),'each pad lights only its part of the ball');
}
// Ryan narrates with recorded lines only; every cue the game speaks is a real clip.
{
 const pack=read('console-shell/voice-pack.js'),game=read('music/rhythm-game.js');
 const spoken=[...game.matchAll(/speak\('([^']+)'/g)].map(m=>m[1]).filter(x=>x!=='Tap ');
 for(const c of ['red','blue','green'])assert(pack.includes('"tap '+c+'"'),'recorded line for: Tap '+c);
 const norm=t=>t.trim().replace(/\s+/g,' ').replace(/[.!?]+$/,'').toLowerCase();
 for(const cue of spoken)assert(pack.includes('"'+norm(cue)+'"'),'recorded line for: '+cue);
 for(const s of Songs.SONGS)assert(pack.includes('"'+norm(s.voice)+'"'),'Ryan says the title of '+s.title);
}
{const g=read('music/rhythm-game.js'),c=read('music/rhythm.css');
 assert(/\.rr-arrow\.rr-left\{color:var\(--blue\)/.test(c)&&/\.rr-arrow\.rr-right\{color:var\(--red\)/.test(c),'song arrows follow the lobby: blue left, red right');
 assert(g.includes("if(tap.color==='green')choose();")&&g.includes("else step(tap.color==='blue'?-1:1);"),'menus pick with taps like the lobby: blue left, red right, green choose');
 assert(g.includes("keyItem('green',done?'Play again':'Choose','Tap green','g')"),'the ball key names the green tap');}
// Ryan stays quiet in Rhythm Rescue, the pause menu's 3, 2, 1 included; other games keep him.
{const g=read('music/rhythm-game.js'),d=read('console-controls/direct-menu.js');
 assert(!/BallZVoice/.test(g),'Rhythm Rescue never calls Ryan');
 assert(/function speak\(words,priority=2\)\{\}/.test(g),'speak cues are silent');
 assert(g.includes("owner:'music',game:'Rhythm Rescue',host:stage,voice:false,"),'its pause menu counts down without Ryan');
 assert(d.includes("voice=true}={}){")&&d.includes('BallZCountdown.run({host:el,voice,'),'other games still hear the countdown');}
console.log('Rhythm Rescue: '+Songs.SONGS.length+' public-domain songs with bars checked, charts per difficulty, color moves, no-penalty judge, shake, steering tilt, big slaps, saves, Labs wiring and Ryan lines verified.');

/* Ball Pet: motion moves (tilt, shake, toss, drop, rock, hold still), room
   physics, each pet's moods, the discovery tracker, the mouse/keyboard
   puppet, and the route, lazy files, menu card and Ryan lines. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const dist=path.join(__dirname,'..','dist'),read=f=>fs.readFileSync(path.join(dist,f),'utf8');
const C=require('../dist/pet/pet-core.js');

// Run the puppet (the same samples a ball sends) through motion, room and brain.
function run(acts,secs,pet='jelly',hz=800){
 const P=new C.Puppet(),M=new C.Motion(),R=new C.Room(C.PETS[pet]),B=new C.Brain(C.PETS[pet]);
 const events=[],states=[],bumps=[];let acc=0,t=0;const dt=1/hz,todo=[...acts];
 while(t<secs){
  while(todo.length&&todo[0][0]<=t){const [,k,arg]=todo.shift();if(k==='turn')P.turn(...arg);else P.act(k);}
  const s=P.sample(dt);M.push(s.a,s.g,dt,s.q);t+=dt;acc+=dt;
  if(acc>=1/60){const {events:ev}=M.take();events.push(...ev.map(e=>e.type));const b=R.step(M.felt,M.omega,acc).filter(x=>x.type==='bump');bumps.push(...b);
   const out=B.update({dt:acc,speed:R.speed,contact:R.contact,events:ev,bumps:b,stillTime:M.stillTime,rocking:M.rockingNow,airborne:M.airborne,motionLevel:M.shakeLevel});
   states.push(...out.filter(o=>o.type==='state').map(o=>o.state));acc=0;}
 }
 return {events,states,bumps,room:R,motion:M,brain:B};
}
const has=(list,x)=>list.includes(x);

// 1. Resting: the pet settles at the bottom of the room, then naps.
{const r=run([],9);assert(r.room.p[1]<-.7,'pet rests on the floor');assert(r.room.p[2]<C.ROOM.glass,'pet stays behind the glass');
 assert(has(r.events,'still'));assert(has(r.states,'yawn')&&has(r.states,'asleep'),'holding still makes it nap');
 assert(!has(r.events,'shake')&&!has(r.events,'toss')&&!has(r.events,'rock'),'no moves from a still ball');}
// 2. Shake: one shake, the pet bonks the walls, no false tilt or toss.
{const r=run([[1,'shake']],4);assert.equal(r.events.filter(e=>e==='shake').length,1,'one shake');
 assert(!has(r.events,'tilt')&&!has(r.events,'toss')&&!has(r.events,'drop'),'shake is only a shake');
 assert(r.bumps.length>=2,'the pet bonks the walls');assert(has(r.states,'ouch'));}
// 3. Toss: weightless in the air, a giggle, and a toss on the catch.
{const r=run([[1,'toss']],3);assert(has(r.events,'float')&&has(r.events,'toss')&&!has(r.events,'drop'));assert(has(r.states,'giggle'));assert(!has(r.states,'dizzy'),'a toss is fun, not dizzy');}
// 4. Drop: no push before the fall and a hard landing make it dizzy.
{const r=run([[1,'drop']],3);assert(has(r.events,'drop'));assert(has(r.states,'dizzy'));}
// 5. Rock: gentle swings, then love, then sleep.
{const r=run([[1,'rock']],8);assert(has(r.events,'rock'));assert(has(r.states,'love'));assert(has(r.states,'yawn'));}
// 6. Tilt: turning the ball counts once and the room carries the pet.
{const r=run([[1,'turn',[0,0,1]]],3);assert.equal(r.events.filter(e=>e==='tilt').length,1,'one tilt');}
// 7. Turning the ball over turns the room; the pet ends up on the new floor.
{const r=run([[1,'flip']],4);const up=C.qRotate(r.motion.q,[0,1,0]);assert(up[1]<-.9,'blue pole now points down');assert(r.room.p[1]<-.7,'pet back on the floor');}
// 7b. Flip: red side up is noticed once, the pet says whoa; turning back is a relief.
{const r=run([[1,'flip']],4,'dragon');assert.equal(r.events.filter(e=>e==='upside').length,1,'one upside down');assert(has(r.states,'whoa'),'whoa, upside down');assert(!has(r.events,'spin'),'a flip is not a spin');
 const b=run([[1,'flip'],[3,'flip']],5.5);assert(has(b.events,'rightside'));assert(has(b.states,'giggle'),'back home is a relief');}
// 7c. Spin: two whole turns twirl the pet until it's dizzy; shakes, rocks and tilts never count as a spin.
{const r=run([[1,'spin']],4);assert.equal(r.events.filter(e=>e==='spin').length,1,'one spin');assert(has(r.states,'dizzy'));assert(!has(r.events,'upside'),'two whole turns end the right way up');
 for(const k of ['shake','rock','toss'])assert(!has(run([[1,k]],k==='rock'?7:3).events,'spin'),k+' is not a spin');
 assert(!has(run([[1,'turn',[0,0,1]]],3).events,'spin'),'a tilt is not a spin');}
// 7d. Knock: a tap on the blue or red side makes the pet wave; a sleeping hamster just grumbles.
{const b=new C.Brain(C.PETS.dragon);const out=b.knock('red');assert.equal(b.state,'wave');assert(out.some(o=>o.type==='knock'&&o.side==='red'));assert.equal(b.face,'giggle');
 const h=new C.Brain(C.PETS.hamster);h.set('asleep');h.out=[];const ho=h.knock('blue');assert.equal(h.state,'asleep');assert(ho.some(o=>o.type==='grumble'));}
// 8. Each pet's own reactions.
{const d=run([[1,'shake']],3,'dragon');assert(has(d.states,'sneeze'),'dragon sneezes sparks');
 const ro=run([[1,'shake']],3,'robot');assert(has(ro.states,'glitch'),'robot glitches');
 const h=run([[1,'turn',[0,0,.8]],[6,'shake']],9,'hamster');const iSleep=h.states.indexOf('asleep'),iWake=h.states.indexOf('wake');
 assert(iSleep>=0&&iSleep<iWake,'hamster naps fast and only a shake wakes it');
 assert(C.PETS.hamster.napAfter<C.PETS.puppy.napAfter);
 assert(C.PETS.jelly.bounce>C.PETS.robot.bounce,'jelly bounces most, robot least');}
// 9. Too many bonks make a pet dizzy; the hamster sleeps through little bumps.
{const b=new C.Brain(C.PETS.puppy);let s=[];for(let i=0;i<6;i++)s.push(...b.update({dt:.1,speed:1,bumps:[{speed:1.6,normal:[1,0,0]}],events:[]}).filter(o=>o.type==='state').map(o=>o.state));assert(s.includes('dizzy'));
 const h=new C.Brain(C.PETS.hamster);h.set('asleep');h.update({dt:.1,speed:.5,bumps:[{speed:1.5,normal:[1,0,0]}],events:[]});assert.equal(h.state,'asleep');}
// 10. Discovery: five moves, any order, each once.
{const d=new C.Discovery();assert.equal(d.next,'tilt');assert(d.mark('shake'));assert(!d.mark('shake'));assert(!d.mark('jump'));for(const m of C.MOVES)d.mark(m);assert(d.done&&d.next===null);
 assert.deepEqual([...C.MOVES],['tilt','shake','toss','rock','still','flip','spin','knock']);assert.equal(C.MOVE_OF.drop,'toss');
 assert.equal(C.MOVE_OF.upside,'flip');assert.equal(C.MOVE_OF.spin,'spin');assert.equal(C.MOVE_OF.knock,'knock');}
// 11. Five original pets, no saving.
{assert.deepEqual([...C.PET_ORDER],['jelly','dragon','hamster','robot','puppy']);
 assert.deepEqual(C.PET_ORDER.map(id=>C.PETS[id].name),['Jelly Blob','Baby Dragon','Sleepy Hamster','Little Robot','Space Puppy']);
 const game=read('pet/pet-game.js');assert(!/localStorage|createStore|sessionStorage|indexedDB/.test(game),'every visit starts fresh');
 assert(!/input[^>]*type="text"|contenteditable/.test(game),'no naming the pet');}
// 12. Bad samples are ignored, the room never lets the pet escape.
{const M=new C.Motion();M.push([NaN,0,0],[0,0,0],.01,null);M.push([0,9.81,0],[0,0,0],0,null);assert.equal(M.q,null);
 const R=new C.Room(C.PETS.jelly);for(let i=0;i<600;i++)R.step([Math.sin(i)*60,Math.cos(i*1.3)*60,Math.sin(i*.7)*60],[3,-2,1],1/60);
 assert(Math.hypot(...R.p)<=R.inner+1e-6&&R.p[2]<=C.ROOM.glass,'pet stays inside');}
// 13. Route, lazy files, menu card, Ryan.
{const html=read('index.html');assert.equal(html,read('putt-club.html'));
 assert(/valid=\[[^\]]*'pet'/.test(html)&&html.includes("pet:'Ball Pet'"),'deep link #pet is a known route');
 assert(/data-page="pet" data-art="ball-pet"/.test(html)&&html.includes('<h3>Ball Pet</h3>'),'Ball Pet card for the console');
 assert(html.includes('<section id="pet" class="page" aria-label="Ball Pet" hidden></section>'));
 const tpl=html.match(/<template data-bz-game="pet">([\s\S]*?)<\/template>/)[1];
 assert(/roomMap:ROOMS,petLook:LOOK/.test(read('pet/pet-game.js')),'each pet gets its Blender room and Blender-lit surfaces');
 for(const id of C.PET_ORDER){const f=path.join(dist,'pet/room-'+id+'.jpg');assert(fs.existsSync(f)&&fs.statSync(f).size>80000&&fs.statSync(f).size<600000,id+' has its own small Blender room picture');}
 for(const k of ['clay','fur','gloss','metal','jelly']){const f=path.join(dist,'pet/matcap-'+k+'.jpg');assert(fs.existsSync(f)&&fs.statSync(f).size<40000,k+' matcap is there and tiny');}
 assert(/applyLook\(pet\.group,\[pet\.face\.mesh\]/.test(read('pet/pet-scene.js'))&&/setPet\(id,\{room:false\}\)/.test(read('pet/pet-scene.js')),'pet shading skips the face, and portraits never load rooms');
 assert(fs.statSync(path.join(dist,'pet/room-blender.jpg')).size>100000&&fs.statSync(path.join(dist,'pet/room-blender.jpg')).size<700000,'Blender room picture is there and small');
 assert(/swingOnly:!!roomMap/.test(read('pet/pet-scene.js')),'with the picture, only the swing is built in 3D');
 for(const f of ['pet/pet.css','pet/vendor/three.js','pet/pet-core.js','pet/pet-scene.js','pet/pet-game.js'])assert(tpl.includes(f+'?v='),f);
 assert(tpl.indexOf('vendor/three.js')<tpl.indexOf('pet-scene.js')&&tpl.indexOf('pet-core.js')<tpl.indexOf('pet-game.js'));
 assert(html.indexOf('console-shell/bowling-duo-route.js?')>0,'Ball Pet route stub loads with 2-Ball Bowling');
 for(const f of ['console-shell/art/ball-pet.webp','console-shell/art/mobile/ball-pet.webp','console-shell/art/thumb/ball-pet.webp'])assert(fs.statSync(path.join(dist,f)).size>4000,f);
 assert(read('console-shell/game-loader.js').includes("pet:'Ball Pet'"));
 const shell=read('console-shell/console.js');assert(shell.includes("['pet','trivia','price']")&&shell.includes(' Ball Pet,'),'More Games shows Ball Pet first');
 let adapter;const win={BallZPlatform:{has:()=>false,register:(id,a)=>{if(id==='pet')adapter=a;}}};
 vm.runInNewContext(read('console-shell/bowling-duo-route.js'),{window:win});assert(adapter&&typeof adapter.sample==='function'&&adapter.resumeLabel()===null);
 const ctx={window:{}};vm.runInNewContext(read('console-shell/voice-pack.js'),ctx);const pack=ctx.window.BallZVoicePack;
 const game=read('pet/pet-game.js');
 const said=[...game.matchAll(/say\((['"])([^'"]+)\1/g)].map(m=>m[2]);
 for(const id of C.PET_ORDER)said.push(C.PETS[id].cue);
 for(const m of ['tilt your ball to roll it around','give it a shake','toss it up','rock it gently, like a baby','hold still for a nap','spin your ball like a top','flip it over','knock knock','whoa, upside down'])said.push(m);
 assert(game.includes("const RYAN={upside:'whoa, upside down'}"),'Ryan says whoa when the ball goes upside down');
 for(const w of said)assert(pack[w],'Ryan line recorded: '+w);
 for(const w of said)assert(!/\b(red|blue|green)\b/.test(w),'Ryan uses move words, not colours: '+w);}

// Ball2: a green tap opens the menu while playing. Calm is judged from before the
// tap, not from the tap's own spike, which used to switch the reader off.
{const g=fs.readFileSync(path.join(__dirname,'..','dist','pet/pet-game.js'),'utf8'),f=g.slice(g.indexOf('function ballTaps'),g.indexOf('// ---------- the frame loop'));
 assert(/calmHist/.test(f)&&!/tapNav\.stop\(\)/.test(f),'the tap reader keeps running in play');
 assert(/action!=='select'\|\|!calmBefore/.test(f),'only a green tap made while calm opens the menu in play');
 assert(g.includes('Tap green for a new pet or Home'),'the play screen says how to reach New pet and Home');
 assert(/action==='left'\|\|action==='right'\)\)\{if\(calmBefore\)knock\(action==='left'\?'blue':'red'\)/.test(f),'blue and red taps knock on that side while playing');
 assert(g.includes('Tap blue or red to knock'),'the play screen says how to knock');}
// The cozy room: furniture fixed to the walls, a swing that hangs toward real down, and every move on the strip.
{const sc=read('pet/pet-scene.js'),g=read('pet/pet-game.js');
 for(const w of ['function furnish','cushion nook','a shelf with a book','the swing','function stepSwing','function knock','function wallSide','clippingPlanes:clip'])assert(sc.includes(w),'room has: '+w);
 assert(!/planets|moons/.test(sc.slice(sc.indexOf('function roomTexture'),sc.indexOf('function radialTex'))),'the space wallpaper is gone');
 for(const m of C.MOVES)assert(new RegExp('\\b'+m+':\\{word:').test(g),'move strip has '+m);
 for(const id of C.PET_ORDER){const line=g.split('\n').find(l=>l.startsWith('  '+id+':{bump:'));assert(line&&/upside:\[/.test(line)&&/home:\[/.test(line)&&/hi:\[/.test(line),id+' has its own whoa, phew and hi words');}
 assert(/scene\?\.knock\(o\.side\)/.test(g)&&/scene\?\.wallSide/.test(g),'knocks ripple on the wall; a click on a wall knocks');}
console.log('Ball Pet: tilt, shake, toss, drop, rock, hold-still, flip, spin and knock moves; cozy room with furniture and swing; room physics and glass; flip; five pets with their own reactions; dizzy, naps and love; discovery; no saving or naming; route, lazy files, menu card and Ryan lines verified.');

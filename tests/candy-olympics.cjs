/* Candy Cane Olympics: rules, medals and the five motion readers. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const M=require('../dist/candy-olympics/model.js');
const G=9.81,dt=1/800;

// Teams, turn order and medals.
{
 const players=M.makePlayers(10);
 assert.equal(players.length,10);
 assert.deepEqual(players.slice(0,4).map(p=>p.name),['Peppermint 1','Gingerbread 1','Peppermint 2','Gingerbread 2'],'turns alternate teams so the ball crosses the room');
 assert.equal(players.filter(p=>p.team==='peppermint').length,5);
 assert.equal(M.makePlayers(7).length,10,'unsupported counts fall back to ten players');
 const o=new M.Olympics({players:4});
 assert.equal(o.event.id,'jingle');assert.equal(o.player.name,'Peppermint 1');
 for(const v of [40,30,35,20])o.recordScore(v);
 assert(o.eventDone);assert.equal(o.teamTotal('jingle','peppermint'),75);assert.equal(o.winner('jingle'),'peppermint');
 assert.equal(o.best('jingle').player.name,'Peppermint 1');
 assert(o.nextEvent());assert.equal(o.event.id,'sleigh');assert.equal(o.turnIndex,0);
 for(const v of [5,5,4,4])o.recordScore(v);assert.equal(o.winner('sleigh'),'tie','equal totals tie');
 assert.equal(o.golds('peppermint'),2);assert.equal(o.golds('gingerbread'),1,'a tie gives both teams the gold');
 o.nextEvent();for(const v of [2.04,3.1,2.96,1.5])o.recordScore(v);o.nextEvent();
 for(const v of [3,4,5,3])o.recordScore(v);o.nextEvent();
 // Present Unwrap: lower time wins, and a missing finish counts as the cap.
 for(const v of [5.2,6,99,4])o.recordScore(v);
 assert.equal(o.scores.unwrap['peppermint-2'],12,'unwrap time is capped at the event length');
 assert.equal(o.winner('unwrap'),'gingerbread','lowest total unwrap time wins');
 assert.equal(o.nextEvent(),false);assert(o.finished);assert.equal(o.player,null);
 assert.equal(o.champion(),'peppermint');
 const copy=M.Olympics.fromJSON(JSON.parse(JSON.stringify(o.toJSON())));
 assert(copy&&copy.finished&&copy.champion()==='peppermint','a saved game restores');
 assert.equal(M.Olympics.fromJSON({v:1,players:3,eventIndex:0,turnIndex:0,scores:{}}),null,'invalid saves are refused');
 assert.equal(M.formatScore(M.EVENTS[2],3.04),'3.0 ft');assert.equal(M.formatScore(M.EVENTS[4],6.06),'6.1 s');
}

// Jingle Shake: two rings per back-and-forth shake, none while held.
{
 const j=new M.JingleCounter();let rings=0;
 for(let i=0;i<800;i++)rings+=j.push([0,0,G],dt);
 assert.equal(rings,0,'a held ball never rings');
 for(let i=0;i<1600;i++){const t=i*dt;rings+=j.push([2.2*G*Math.sin(2*Math.PI*4*t),0,G],dt)}
 assert(rings>=12&&rings<=18,'4 shakes a second for 2 seconds rings about 16 times, got '+rings);
 const soft=new M.JingleCounter();let n=0;
 for(let i=0;i<1600;i++){const t=i*dt;n+=soft.push([.5*G*Math.sin(2*Math.PI*2*t),0,G],dt)}
 assert.equal(n,0,'gentle rocking does not ring');
 assert.equal(soft.push([NaN,0,G],dt),0,'invalid samples are ignored');
}

// Snowball Shot Put: tosses, feet and bounce rejection.
{
 const t=new M.TossTracker(),events=[];
 const feed=(s,a)=>{for(let i=0;i<Math.round(s/dt);i++){const e=t.push(a,dt);if(e)events.push(e)}};
 feed(.5,[0,0,G]);assert.equal(events.at(-1).type,'armed');
 feed(.6,[0,0,.05*G]);feed(.05,[0,0,3*G]);
 const toss=events.find(e=>e.type==='toss');
 assert(events.some(e=>e.type==='launch'),'free fall launches the snowball');
 assert(Math.abs(toss.airtime-.6)<.01);
 assert(Math.abs(toss.feet-M.feetFor(.6))<1e-9);
 assert(Math.abs(M.feetFor(.6)-1.448)<.01,'0.6 s in the air is about 1.4 feet high');
 // A bounce right after landing is not a second toss.
 feed(.04,[0,0,G]);feed(.2,[0,0,.05*G]);feed(.05,[0,0,2*G]);
 assert.equal(events.filter(e=>e.type==='toss').length,1,'a bounce without a steady hold never counts');
 feed(.5,[0,0,G]);feed(.8,[0,0,.05*G]);feed(.05,[0,0,3*G]);
 assert.equal(t.tosses.length,2);assert(Math.abs(t.totalFeet-(M.feetFor(.6)+M.feetFor(.8)))<1e-9,'feet add up across tosses');
 const drop=new M.TossTracker();for(let i=0;i<400;i++)drop.push([0,0,.05*G],dt);
 assert.equal(drop.tosses.length,0,'a toss before the ball was held steady does not count');
}

// Present Unwrap: spins add up like Spin Vault.
{
 const s=new M.TwistCounter();
 for(let i=0;i<800;i++)s.push([0,4*Math.PI,0],dt);
 assert(Math.abs(s.turns-2)<1e-6,'two turns a second for one second is two spins');
 for(let i=0;i<800;i++)s.push([0,1,0],dt);
 assert(Math.abs(s.turns-2)<1e-6,'slow wobbles do not count');
}

// Sleigh Steer: same wheel maths as Racing.
{
 const steer=new M.TiltSteer(),a=[0,0,G],g=[0,0,0];
 // Held level: body up (blue) points straight up the world... use the
 // red-facing wheel grip, where body +Y lies horizontal.
 const qFor=roll=>{const h=Math.PI/4,base=[Math.cos(h),Math.sin(h),0,0];const r=[Math.cos(roll/2),0,Math.sin(roll/2),0];
  const [w1,x1,y1,z1]=base,[w2,x2,y2,z2]=r;return [w1*w2-x1*x2-y1*y2-z1*z2,w1*x2+x1*w2+y1*z2-z1*y2,w1*y2-x1*z2+y1*w2+z1*x2,w1*z2+x1*y2-y1*x2+z1*w2]};
 for(let i=0;i<400;i++)steer.push(a,g,qFor(0),dt);
 assert(steer.ready,'holding still captures level');
 for(let i=0;i<800;i++)steer.push(a,g,qFor(.5),dt);
 const right=steer.steer;
 for(let i=0;i<800;i++)steer.push(a,g,qFor(-.5),dt);
 assert(Math.abs(right)>.9&&Math.abs(steer.steer)>.9&&Math.sign(right)!==Math.sign(steer.steer),'tilting each way steers fully each way');
 for(let i=0;i<800;i++)steer.push(a,g,qFor(.02),dt);
 assert(Math.abs(steer.steer)<.05,'small wobbles inside the dead zone keep the sleigh straight');
 assert.equal(M.steeringFor(22*Math.PI/180),1);
}

// Elf Says: patterns grow and a wrong tap ends the turn.
{
 const e=new M.ElfPattern({seed:7,start:3,max:5});
 assert.equal(e.length,3);
 for(let i=0;i<20;i++){const s=new M.ElfPattern({seed:i,start:3,max:12});while(s.length<12)s.add();
  for(let k=2;k<s.sequence.length;k++)assert(!(s.sequence[k]===s.sequence[k-1]&&s.sequence[k]===s.sequence[k-2]),'never three of one color in a row');}
 for(const c of [...e.sequence].slice(0,2))assert.equal(e.tap(c).result,'right');
 const r=e.tap(e.expected);assert.equal(r.result,'round');assert.equal(e.length,4);assert.equal(e.best,3);
 for(const c of [...e.sequence])e.tap(c);assert.equal(e.best,4);
 const wrong=e.expected==='red'?'blue':'red';assert.equal(e.tap(wrong).result,'wrong');assert(e.over);
 assert.equal(e.tap('red').result,'ignored');
 assert.deepEqual(new M.ElfPattern({seed:9}).sequence,new M.ElfPattern({seed:9}).sequence,'patterns are seeded');
}

// Presents fall at a fair pace and stay inside the lanes.
{
 const s=M.presentSchedule(3,20);
 assert(s.length>=14&&s.length<=26,'about one present a second, got '+s.length);
 assert(s.every(p=>p.x>=-1&&p.x<=1&&p.t>0&&p.t<20));
 for(let i=1;i<s.length;i++)assert(s[i].t>s[i-1].t);
}

// The page registers the game the same way as the other lazy games.
{
 const root=path.join(__dirname,'..','dist'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 assert(html.includes('<section id="candy-olympics" class="page"'),'the page has a route section');
 assert(html.includes('data-page="candy-olympics"'),'More Games lists the game');
 assert.match(html,/<template data-bz-game="candy-olympics"><script src="candy-olympics\/vendor\/three-candy\.js[^"]*" defer><\/script><script src="candy-olympics\/model\.js[^"]*" defer><\/script><script src="candy-olympics\/scene\.js[^"]*" defer><\/script><script src="candy-olympics\/game\.js[^"]*" defer><\/script><\/template>/);
 for(const f of ['release/worldtour-1/app.js','app.js']){const app=fs.readFileSync(path.join(root,f),'utf8');
  for(const hook of ["window.BallZCandyOlympics?.enter()","window.BallZCandyOlympics?.leave()","window.BallZCandyOlympics?.sample(accel,gyro,dt,q)","'court-games','candy-olympics'].includes(p)"])assert(app.includes(hook),f+' wires '+hook);}
 for(const f of ['model.js','scene.js','game.js','style.css','vendor/three-candy.js','fonts/fredoka-latin.woff2'])assert(fs.existsSync(path.join(root,'candy-olympics',f)),f);
 assert(!fs.existsSync(path.join(root,'candy-olympics','_preview.html')),'no preview harness ships');
}
console.log('Candy Cane Olympics checks passed.');

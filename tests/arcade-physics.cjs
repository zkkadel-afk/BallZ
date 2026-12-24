/* Every arcade launch is replayed against the solid hoop. Synthetic, not a physical Ball2 test. */
const assert=require('node:assert/strict'),P=require('../dist/court-games/arcade-physics.js'),{Net}=require('../dist/court-games/arcade-net.js'),M=require('../dist/court-games/model.js'),A=require('../dist/court-games/arcade-scene.js');
let launches=0;
for(const [name,list] of Object.entries(P.TABLE)){assert(list.length>=5,name);for(const [x,z] of list){
 const r=P.simulate(x,z),make=/^(perfect|swish|bank)/.test(name);launches++;
 assert.equal(r.made,make,name+' '+x+','+z);assert(r.score>=.67&&r.score<=1.75);assert(r.end<2.9);
 for(const [a,b,c,turn] of r.frames){assert([a,b,c,turn].every(Number.isFinite));
  // Never inside the iron, the glass or the lane.
  const flat=Math.hypot(a,c);if(flat>1e-6){const d=Math.hypot(a-a/flat,b,c-c/flat);assert(d>P.BALL+P.TUBE-.06,'solid rim '+name)}
  assert(c>-1.55+P.BALL-.05,'solid glass');if(c<P.LIP)assert(b>P.floor(c)+P.BALL-.05,'solid lane')}
 if(name==='perfect')assert(!r.hits.some(h=>h.kind!=='floor'&&h.t<r.score),'perfect touches nothing but net');
 if(/^(bank|rim-out|long)/.test(name))assert(r.hits.some(h=>h.kind==='rim'||h.kind==='board'),name+' really hits the hoop');
}}
// The measured spin still decides every result.
for(let id=1;id<=24;id++)for(const side of [1,-1])for(const [turns,make] of [[1,true],[.8,true],[1.2,true],[.62,true],[1.4,true],[.5,false],[1.6,false],[.2,false],[1.9,false]]){
 const r=new M.ArcadeRound();r.attempts=id;r.shoot(turns);const s=r.shots[0];assert.equal(s.make,make);assert.equal(s.flight.made,make,'ball does what the score says: '+turns+' #'+id);let contacts=0;for(let i=0;i<400&&r.shots.length;i++){r.tick(1/60);contacts+=r.contacts.length}assert.equal(contacts,s.flight.hits.filter(h=>h.t<=s.age).length,'each contact sounds once');assert.equal(r.score>0,make)}
// The net stretches around the ball, stays attached and settles again.
const net=new Net(),swish=P.plan({kind:'swish',perfect:true,id:1});let most=0;
for(let t=0;t<4;t+=1/60){net.step(1/60,back=>[P.pose(swish,Math.max(0,t-back))]);net.at.forEach((p,i)=>{assert(p.every(Number.isFinite));const d=Math.hypot(...p.map((v,k)=>v-net.rest[i][k]));most=Math.max(most,d);if(i<12)assert.equal(d,0,'hung from the rim');assert(d<.7)});if(t>swish.end)net.step(1/60,()=>[])}
assert(most>.08,'net visibly moves');assert(net.calm,'net comes to rest');
// Depth: a dropping ball is inside the hoop, a front miss stays in front.
const g=A.photoGeom(1280,720),inside=A.shotPose(g,{flight:swish,age:.76,id:1,side:1,hoop:0});assert.equal(inside.layer,1);assert(inside.y>g.rim[1]);
console.log(launches+' launches replayed: results match scores, solid rim/glass/lane, net attached and settling, contacts sound once, correct depth.');

const assert=require('node:assert/strict');
const {RollLabInput,pose,powerFor,wrap}=require('../dist/roll-lab-core.js');
const G=require('../dist/golf-game.js');
const dt=1/800,rad=d=>d*Math.PI/180,near=(a,b,t=.01)=>assert.ok(Math.abs(wrap(a-b))<t,`${a} != ${b}`);
function mul([a,b,c,d],[w,x,y,z]){return[a*w-b*x-c*y-d*z,a*x+b*w+c*z-d*y,a*y-b*z+c*w+d*x,a*z+b*y-c*x+d*w]}
function rot(axis,angle){let a=[Math.cos(angle/2),0,0,0];a[axis+1]=Math.sin(angle/2);return a}
const base=rot(2,Math.PI/2);
function orient(heading=0,tilt=0,roll=0){return mul(mul(mul(rot(1,-heading),rot(2,tilt)),base),rot(1,roll))}
function gravity(q){const inv=[q[0],-q[1],-q[2],-q[3]],v=mul(mul(inv,[0,0,9.81,0]),q);return v.slice(1)}
function feed(lab,seconds,g=[0,0,0],p=base,a=null){
 for(let i=0;i<Math.ceil(seconds/dt);i++){const q=typeof p==='function'?p(i*dt):p;lab.push(a||gravity(q),typeof g==='function'?g(i*dt):g,q,dt)}
}
function establish(lab){lab.startReference();feed(lab,.3);assert.equal(lab.state,'reference');feed(lab,.4);assert.equal(lab.state,'ready');near(lab.reference,0)}
function shot(speed,heading=0,tilt=0){
 const lab=new RollLabInput();establish(lab);const p=orient(heading,tilt);
 feed(lab,.18,[0,0,2],p);feed(lab,.45,[0,0,0],p);assert.equal(lab.state,'ready');near(lab.angle,-Math.PI/2+heading);
 feed(lab,.26,[0,speed,0],t=>orient(heading,tilt,t*speed));assert.equal(lab.state,'spent');near(lab.result.angle,-Math.PI/2+heading);assert.equal(lab.result.power,powerFor(speed));assert.ok(lab.result.windowMs<=242);
 return lab
}
near(pose(base).heading,0);near(pose(orient(rad(30))).heading,rad(30));near(pose(orient(rad(-30))).heading,rad(-30));near(pose(orient(rad(179))).heading,rad(179));near(pose(orient(rad(-179))).heading,rad(-179));
const low=shot(.9), medium=shot(8,rad(30)), firm=shot(18,rad(-25),rad(22));assert.ok(low.result.power<medium.result.power&&medium.result.power<firm.result.power);
let first=medium.result;feed(medium,1,[0,15,0]);assert.equal(medium.result,first,'one launch per arm');
medium.arm('screen',rad(18));feed(medium,.4);feed(medium,.28,[0,6,0],t=>orient(rad(80),0,t*6));near(medium.result.angle,rad(18));assert.equal(medium.state,'spent');
let x=new RollLabInput();establish(x);feed(x,.3,[0,-9,0],t=>orient(0,0,-9*t));assert.notEqual(x.state,'spent','reverse is not a putt');
x=new RollLabInput();establish(x);feed(x,.1,[0,0,0],base,[0,0,0]);assert.equal(x.state,'rejected','free fall cancels');
x=new RollLabInput();establish(x);feed(x,.002,[0,3,0],base,[0,40,0]);assert.equal(x.state,'rejected','impact cancels');
x=new RollLabInput();establish(x);feed(x,.45,[0,3,0],orient(0,rad(50)));assert.notEqual(x.state,'spent','large tilt is not a stroke');
x=new RollLabInput();establish(x);feed(x,.025,[0,9,0]);feed(x,.13,[0,0,0]);assert.notEqual(x.state,'spent','brief impact/placement is not a stroke');
x=new RollLabInput();establish(x);feed(x,.08,[0,6,0]);feed(x,.07,[7,1,0]);assert.equal(x.state,'rejected','off-groove motion cancels');
x=new RollLabInput();establish(x);feed(x,.12,[0,1.6,0]);feed(x,.065,[0,0,0]);assert.equal(x.state,'spent','short, slow roll can commit without waiting for physical stop');
x=new RollLabInput();establish(x);x.pause();feed(x,.4,[0,8,0]);assert.equal(x.state,'idle');
x=new RollLabInput();establish(x);x.push([NaN,0,0],[0,1,0],base,dt);assert.equal(x.state,'rejected');
for(const l of [low,medium,firm]){const c={...G.courseAt(0,0,'club'),tee:{x:320,y:300},cup:{x:320,y:100}},b=G.newBall(c);G.putt(b,l.result.angle,l.result.power);for(let i=0;i<600;i++){const r=G.tick(b,c,1/60);if(r==='stop'||r==='hole')break}assert.ok(Number.isFinite(b.x)&&Number.isFinite(b.y));}
console.log('Roll lab: relative groove heading/sign and tilt, soft/medium/firm mapping, short rolls, screen aim, one launch per arm, invalid/impact/flight/reverse/off-axis safeguards and existing physics passed.');

// New relative lean-and-roll is isolated from the legacy screen-locked
// mode. Side aiming alone cannot count as a shot. At onset the aim freezes.
for(const scale of [12.5,21]){
 const lab=new RollLabInput(scale),start=rad(12);lab.arm('tilt',start);feed(lab,.4);
 assert.equal(lab.state,'ready');near(lab.angle,start);
 const right=orient(0,rad(-12));feed(lab,.32,[0,0,0],right);
 assert.equal(lab.state,'ready');assert.ok(lab.angle>start+.2,'red down steers right');
 const left=orient(0,rad(12));feed(lab,.32,[0,0,0],left);
 assert.equal(lab.state,'ready');assert.ok(lab.angle<start-.2,'blue down steers left');
 const target=lab.angle;feed(lab,.26,[0,6,0],t=>orient(rad(20),rad(12),t*6));
 assert.equal(lab.state,'spent');near(lab.result.angle,target,.002);assert.equal(lab.result.power,powerFor(6,scale));
 feed(lab,.5,[0,8,0]);assert.equal(lab.state,'spent');
}
const {RetrieveGate}=require('../dist/roll-lab-core.js');
const gate=new RetrieveGate();
function gateFeed(sec,p=base,g=[0,0,0],a=null){for(let i=0;i<Math.ceil(sec/dt);i++){const q=typeof p==='function'?p(i*dt):p;gate.push(a||gravity(q),g,q,dt)}}
gateFeed(.5,base,[0,6,0]);assert.equal(gate.state,'stop');
gateFeed(1);assert.equal(gate.state,'collect','settling alone never arms next shot');
gateFeed(.4,base,[0,-5,0]);gateFeed(.7);assert.equal(gate.state,'collect','rolling backwards/retrieval without pickup never arms');
gateFeed(.02,orient(0,rad(55)),[0,0,5],[0,40,0]);gateFeed(.7);assert.equal(gate.state,'collect','impact and park do not re-arm');
gateFeed(.3,orient(0,rad(55)),[0,0,1]);assert.equal(gate.state,'place');
gateFeed(.35,orient(0,rad(55)));assert.equal(gate.canContinueHole,true,'after deliberate handling the player can select next hole in hand');
gateFeed(.3);assert.equal(gate.state,'place','placement not steady for long enough');
gateFeed(.2);assert.equal(gate.state,'ready');
gateFeed(.02,base,[0,3,0]);assert.notEqual(gate.state,'ready','if moving while virtual shot finishes, rearm readiness revoked');
console.log('Tilt-and-roll: live signed lean in both spaces, automatic pre-roll aim freeze, power range and pickup/replacement interlock passed.');
for(const mode of ['tilt','screen']){
 for(const direction of [-1,1]){
  const lab=new RollLabInput();lab.arm(mode,0);feed(lab,.45);
  feed(lab,.25,[.45,direction*1.35,.32],t=>orient(0,rad(25),direction*1.35*t));
  assert.equal(lab.state,'spent',mode+' accepts a gentle diagonal roll both sensor signs');
  assert.equal(lab.result.spinDirection,direction);
 }
 const lab=new RollLabInput();lab.arm(mode,0);feed(lab,.45);
 feed(lab,.35,[2,.2,1.5],orient(0,rad(40)));assert.notEqual(lab.state,'spent','pickup/side tilt cannot launch');
}
console.log('Floor styles: backward sensor sign, gentle diagonal stroke, pickup exclusion passed.');

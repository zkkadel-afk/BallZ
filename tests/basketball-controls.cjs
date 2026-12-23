const assert=require('node:assert/strict'),B=require('../dist/basketball/controls.js');
const G=9.81,dt=1/800,zero=[0,0,0],deg=Math.PI/180;
const qFor=t=>{const a=-Math.PI/2-t;return [Math.cos(a/2),0,0,Math.sin(a/2)]};
const grav=([w,x,y,z])=>[2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x)].map(v=>v*G);
function setup(mode='aim'){
 let now=0;const actions=[],aims=[],faults=[],ready=[],c=B.create({onAction:a=>actions.push(a),onAim:a=>aims.push(a),onFault:r=>faults.push(r),onReady:r=>ready.push(r)},{now:()=>now});
 c.setReady(true).activate(mode);
 function feed(s,theta=0,a=null,g=zero){for(let i=0;i<Math.round(s/dt);i++){const q=qFor(theta),acc=typeof a==='function'?a(i*dt,q):a||grav(q);now+=dt*1000;c.sample(acc,g,dt,q);}}
 function tap(color,theta=0){const q=qFor(theta),a=grav(q);if(color==='red')a[1]+=4*G;else if(color==='blue')a[1]-=4*G;else a[2]+=4*G;feed(.008,theta,a);feed(.62,theta)}
 function doubleBlue(theta=0){const a=grav(qFor(theta));a[1]-=4*G;feed(.008,theta,a);feed(.13,theta);feed(.008,theta,a);feed(.55,theta);}
 function shake(){feed(.55,0,(t,q)=>{const a=grav(q);a[2]+=.8*G*Math.sin(t*2*Math.PI*5);return a});feed(.5)}
 return {c,actions,aims,faults,ready,feed,tap,shake,doubleBlue,jump:ms=>{now+=ms;c.tick()}};
}
{
 const t=setup();t.feed(.15);assert.equal(t.c.state,'settling');t.feed(.1);assert.equal(t.c.state,'ready');
 t.feed(.42,18*deg);assert(t.c.aim>.4&&t.c.aim<.8);
 t.feed(.4,-18*deg);assert(t.c.aim<-.4);assert.equal(t.actions.length,0);
 t.tap('red',-18*deg);t.tap('blue',-18*deg);assert.deepEqual(t.actions,[]);
 t.tap('green',-18*deg);assert.deepEqual(t.actions,['select'],'green locks exactly once');
 t.c.activate('power');t.feed(.36);assert.equal(t.c.state,'ready');t.tap('blue');assert.equal(t.actions.length,1);
 t.tap('green');assert.deepEqual(t.actions,['select','select'],'second explicit green shoots');
 t.c.activate('flight');t.feed(.32);t.tap('green');assert.equal(t.actions.length,2,'flight cannot double shoot');
 t.shake();assert.deepEqual(t.actions,['select','select'],'shake does not pause');t.doubleBlue();assert.deepEqual(t.actions,['select','select','menu'],'double blue pause available during flight');
}
{
 const t=setup();t.feed(.35,70*deg);assert.equal(t.c.neutral,null);t.tap('green',70*deg);assert.deepEqual(t.actions,[],'unacquired grip cannot lock');
 t.feed(.35);t.doubleBlue();assert(t.actions.includes('menu'),'double tap available after steady grip');
}
{
 const t=setup('menu');t.feed(.35);t.tap('red');t.tap('blue');t.tap('green');assert.deepEqual(t.actions,['right','left','select']);
 t.c.activate('off');t.tap('green');assert.equal(t.actions.length,3,'route exit disables detectors');
}
{
 const t=setup();t.feed(.25);t.jump(900);assert.deepEqual(t.faults,[]);assert(t.c.snapshot().recovering);t.jump(1400);assert.deepEqual(t.faults,['stale']);assert.equal(t.c.state,'waiting');t.jump(900);assert.equal(t.faults.length,1);
 t.feed(.25);assert.equal(t.c.state,'ready');t.c.setReady(false);assert.deepEqual(t.faults,['stale','connection']);t.tap('green');assert.equal(t.actions.length,0);
}
{
 const t=setup();t.feed(.25);t.feed(.15,0,[0,0,0]);t.feed(.01,0,[0,0,45]);t.feed(.35);
 assert(!t.actions.includes('select'),'drop/catch cannot release a shot');assert.deepEqual(t.faults,['flight']);
}
console.log('Hoop Club controls: shared color taps, settled analog aim, explicit lock/shoot separation, pause, no toss release, stale/connection protection and route shutdown.');

{
 const t=setup('power');t.feed(.4);t.tap('red');assert.deepEqual(t.actions,['reaim'],'red can safely return to aim without firing the shot');
 t.tap('blue');assert.deepEqual(t.actions,['reaim']);t.tap('green');assert.deepEqual(t.actions,['reaim','select']);
}

// A steering/aiming reversal can carry strong alternating acceleration,
// but cannot trigger pause until the ball has returned to a steady grip.
{
 const t=setup();t.feed(.35);
 t.feed(.65,0,(x,q)=>{const a=grav(q);a[2]+=.8*G*Math.sin(x*2*Math.PI*5);return a},[0,0,3]);
 t.feed(.5);assert.deepEqual(t.actions,[],'rotation plus shake-like acceleration is not pause');
 t.shake();assert.deepEqual(t.actions,[],'shake cannot pause');t.doubleBlue();assert.deepEqual(t.actions,['menu'],'double-blue pauses');
}

// Actual adapter: a bad packet freezes input but cannot pause or release.
{
 const t=setup();t.feed(.35);t.feed(.4,18*deg);const neutral=t.c.neutral,aim=t.c.aim;
 t.c.sample([NaN,0,0],zero,dt,qFor(18*deg));assert(t.c.snapshot().recovering);assert.deepEqual(t.faults,[]);
 t.tap('green',18*deg);assert.deepEqual(t.actions,[]);assert.equal(t.c.neutral,neutral);
 assert(!t.c.snapshot().recovering);assert(Math.abs(t.c.aim-aim)<.04);
 t.jump(420);assert(t.c.snapshot().recovering);t.feed(.30,18*deg);assert(!t.c.snapshot().recovering);
 t.doubleBlue(18*deg);assert.deepEqual(t.actions,['menu']);
}
{
 const t=setup('power');t.feed(.4);t.jump(300);const q=qFor(0);
 for(let i=0;i<400;i++)t.c.sample(grav(q),zero,dt,q);
 assert(t.c.snapshot().recovering,'batched packets cannot count as fresh wall time');
 t.feed(.3);assert(!t.c.snapshot().recovering);assert.deepEqual(t.actions,[]);
 t.jump(250);t.feed(.15,0,[0,0,0]);assert.deepEqual(t.faults,['flight'],'true free flight still faults during recovery');
}
console.log('Hoop Club transient gap/invalid recovery, tilted neutral preservation, batched input, deliberate double-blue and real flight passed.');

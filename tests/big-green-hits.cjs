/* Synthetic regression built on recorded green hits, scaled up. A kid smacks
   green while moving the ball, off-centre, and it jolts, spins and is caught.
   Not live hardware testing and not advice to strike the ball hard. */
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib'),path=require('node:path');
const {ImpactDetector:Impact,ShakeDetector:Shake}=require('../dist/motion-events.js');
const Menu=require('../dist/console-controls/motion-menu-core.js');globalThis.BallZMenuMotion=Menu;
const {MotionInput}=require('../dist/internet-engine.js'),Controls=require('../dist/bowling/controls.js');
const G=9.81,dt=1/800,up=[1,0,0];
const rows=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'fixtures/prototype-round3-replay.json.gz')))).captures.find(c=>c.id==='groove').rows;
const onsets=[.62,1.56,2.50,3.38,4.29].map(s=>Math.round(s*800));
function smack({k=2,lat=0,float=0,spin=0,grab=0,move=0,lead=.5}={},which=0){
 const o=onsets[which%5],out=[],fl=Math.round(float/dt),L=lat*Math.PI/180,w=2*Math.PI*1.6;
 for(let i=-Math.round(lead/dt);i<880;i++){
  let a=[G,0,0],g=[.05,.02,.03];
  if(move){a=a.map((v,j)=>v+move*G*.25*Math.sin(w*i*dt+j));g=[move*1.5*Math.sin(w*i*dt),move,move*.8*Math.cos(w*i*dt)];}
  if(i>=-8&&i<60){const v=[0,1,2].map(j=>(rows[o+i][j]-rows[o-40][j])*k),flat=Math.hypot(v[0],v[2]);a=[a[0]+v[0]*Math.cos(L),a[1]+v[1]+flat*Math.sin(L),a[2]+v[2]*Math.cos(L)];}
  if(fl&&i>=12&&i<12+fl)a[0]-=G*.93*(i<18?(i-12)/6:1);
  if(spin&&i>=2){const s=spin*Math.exp(-Math.max(0,i-12-fl)*dt/.12);g=[s*.6,s*.3,s*.74];}
  if(grab&&i>=12+fl&&i<22+fl){const s=Math.sin(Math.PI*(i-12-fl+.5)/10);a[0]+=grab*G*s;a[1]+=grab*G*.4*s;}
  out.push([a.map(v=>Math.max(-32*G,Math.min(32*G,v))),g]);
 }
 return out;
}
function menu(pause,wave){const nav=new Menu.ButtonNavigation(new MotionInput({Impact,Shake}),Shake);nav.setGameplayPause(pause);nav.start();const seen=[];for(const [a,g] of wave){nav.push(a,g,dt,up);const r=nav.frame();if(r.action)seen.push(r.action);}return seen;}
function game(wave){const input=new MotionInput({Impact,Shake,gameplayPause:true});input.start();const seen=[];for(const [a,g] of wave){input.push(a,g,dt,'pole');for(const e of input.drain().events)seen.push(e.color||e.type);}return seen;}
const cases={
 'big hit':{},'huge hit':{k:4},'no pause first':{lead:.12},'while moving':{move:1},'15 degrees off green':{lat:15},'15 degrees off the other way':{lat:-15},
 'jolt':{float:.06,spin:10},'pops out and is caught':{float:.15,spin:15,grab:8},'long pop':{float:.22,spin:15,grab:8},'spins away':{spin:20},
 'everything at once':{move:1.6,float:.09,spin:14,grab:6,lat:20}
};
for(const [name,options] of Object.entries(cases))for(let n=0;n<5;n++){
 const wave=smack(options,n);
 assert.deepEqual(menu(false,wave),['select'],'menu: '+name);
 assert.deepEqual(menu(true,wave),['select'],'in-game screens: '+name);
 assert.deepEqual(game(wave),['groove'],'games: '+name);
}
// Hard hits on the poles are still red and blue.
for(const [lat,color] of [[60,'red'],[-60,'blue'],[75,'red'],[-75,'blue']])for(let n=0;n<5;n++)assert.equal(game(smack({k:2,lat},n))[0],color,lat+' degrees is '+color);
// Moving, waving or dropping the ball is still not a green hit.
const quiet=(sec,f)=>Array.from({length:Math.round(sec/dt)},(_,i)=>f(i*dt));
for(const f of [t=>[[G,0,0].map((v,j)=>v+.5*G*Math.sin(10*t+j)),[2,1,2]],t=>[t>1&&t<1.25?[0,0,0]:[G,0,0],[1,0,0]]])for(const pause of [false,true])assert(!menu(pause,quiet(3,f)).includes('select'));
// Bowling locks Move, then Aim, on big hits with blue on top, and the rattle
// never reads as a shake that flips the bumpers.
for(let n=0;n<5;n++){
 const seen=[],on=new Proxy({},{get:(_,k)=>v=>{if(k==='onLock')seen.push(v);if(k==='onShake')seen.push('shake');},has:()=>true}),c=new Controls(on);
 let now=1000;c.clock=()=>now;assert(c.configure('sport')!==false);c.startShot();
 // Recorded frame has green facing up; turn it so blue is up.
 for(let hit=0;hit<2;hit++)for(const [a,g] of smack({k:2,spin:3,lead:.6},n+hit)){now+=dt*1000;c.sample([a[0]-G,a[1]+G,a[2]],g,[1,0,0,0],dt);}
 assert.deepEqual(seen,['move','aim'],'bowling big hit '+n);
}
console.log('Big green hits: scaled real hits count once in menus, in-game screens and games while moving, off-centre, jolted, popped, spun and caught; poles stay red and blue; handling and drops are not hits.');

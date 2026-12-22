const assert=require('node:assert/strict'),M=require('../dist/court-games/model.js'),C=require('../dist/court-games/full-court-camera.js'),fs=require('node:fs');
const axis=[.2,.9,.38];
for(const [w,h] of [[1300,700],[650,240],[340,500],[300,320],[1920,970]])for(const lane of [-1,0,1]){
 const x=lane*C.LX;
 for(const v of [.82,.73,.50,.25]){
  const z=(1-v)*C.L,g=C.cameraGeometry(w,h,x,z);
  const athlete=g.point(x,0,z),head=g.point(x,1.87,z),rim=g.point(0,C.RIM_Y,C.RIM_Z);
  for(const p of [athlete,head,rim])assert(p.x>0&&p.x<w&&p.y>0&&p.y<h, `visible at ${w}x${h}, lane ${lane}, v ${v}: ${JSON.stringify(p)}`);
  assert(head.y<athlete.y,'upright athlete behind-player projection');
  assert(rim.s<athlete.s,'rim is farther away than athlete');
  for(const target of [-.66,0,.66]){
   const d=C.cameraGeometry(w,h,x,(1-.73)*C.L,{guideX:target*C.LX}),p=d.point(target*C.LX,0,(1-.73)*C.L),u=d.point(x,1,(1-.73)*C.L);
   assert(p.x>0&&p.x<w&&p.y>0&&p.y<h,'green defensive zone center remains visible');
   assert(u.x>0&&u.x<w&&u.y>0&&u.y<h,'player remains visible with defensive camera');
  }
 }
}
const origin={x:1.2,y:1.98,z:12};assert.deepEqual(C.shotPosition(origin,0),origin);
const middle=C.shotPosition(origin,.5),rim=C.shotPosition(origin,1);
assert(middle.y>C.RIM_Y,'real arc rises above rim');assert(Math.abs(rim.y-C.RIM_Y)<1e-8&&Math.abs(rim.z-C.RIM_Z)<1e-8&&Math.abs(rim.x)<1e-8,'shot reaches rim precisely');
function context(){let c,canvas={getContext(){return c}};const gradient={addColorStop(){}};c=new Proxy({canvas,createLinearGradient(){return gradient},createRadialGradient(){return gradient}}, {get(t,k){if(k in t)return t[k];return (...a)=>{for(const v of a)if(typeof v==='number')assert(Number.isFinite(v),'finite '+k)}},set(t,k,v){t[k]=v;return true}});return c}
let balls=0,off=0;global.document={createElement(){off++;return context().canvas}};
global.BallZLivingBall={draw(c,x,y,r,p){assert.strictEqual(p,axis,'raw live pose passed to renderer');assert(r>0);balls++}};
const scene=new C.CameraScene(),ctx=context(),m=new M.Match({junior:true,motionPlay:true});
const draw=(feedback=0,dribbles=m.dribbles,noMotion=false)=>scene.draw(ctx,900,540,1,m,{t:700,dt:.016,feedback,dribbles,pulse:.5,axis,physical:true,liveOffset:.3,shotStage:'ready',noMotion});
const g0=draw();const initial=off;draw();assert.equal(off,initial,'arena cached across frames');
m.dribble();const g1=draw(0,1,true);assert(g1.cz>g0.cz+5,'camera follows drive downcourt');m.shoot();draw(.32);draw(.78);draw(1.4);m.next();m.steer(m.target);m.tick(1.4);draw(.2);m.next();draw(0,0,true);
assert.equal(scene.side,1,'switch sides between rounds');
m.dribble();m.dribble();draw();m.shoot();draw(.78);m.next();m.steer(1);m.tick(14.2);assert.equal(m.phase,'opponent');draw(.3);assert.equal(scene.flip,true,'only non-interactive rival basket gets reverse cut');draw(.78);m.next();draw();assert.equal(scene.flip,false,'return to forward camera for active control');assert(balls>=12);
const active=new M.Match({junior:true,motionPlay:true,skillShots:true,liveCourt:true}),court=new C.CameraScene();
assert.equal(M.COURT.length,C.L);assert.equal(M.COURT.laneScale,C.LX);assert(Math.abs(M.COURT.rimInset-(C.L-C.RIM_Z))<1e-8);
let opts={t:700,dt:.016,feedback:0,dribbles:0,pulse:.5,axis,physical:true,liveOffset:.3,shotStage:'ready',noMotion:false};
const render=()=>court.draw(ctx,900,540,1,active,{...opts,dribbles:active.dribbles});
render();active.crossover(-1);active.tick(.29);render();assert(court.ux<0,'crossing moves virtual athlete');
active.dribble();active.aimShot(active.aimTarget);render();active.shoot(3);opts.feedback=.4;render();active.next();active.tick(4.8);active.steer(active.target);active.contest();render();
const raised=C.poseAthlete({action:'contest'}),left=C.poseAthlete({action:'dribble',handSide:-1,handX:-.48,ballY:.35});
assert(raised.hands.every(h=>h[1]>raised.shoulderY),'contest raises both arms');
assert(left.hands[0][0]<-.4,'crossover animates the opposite dribbling hand');
const h=fs.readFileSync('dist/index.html','utf8');assert.equal(h,fs.readFileSync('dist/putt-club.html','utf8'));assert(h.indexOf('court-games/full-court-camera.js')<h.indexOf('court-games/full-court-scene.js'));
console.log('Courtside: perspective rim/player framing in five aspect ratios, both extreme lanes, defense zone visibility, exact arc endpoint, cached arena, side switch, reverse rival shot only, unchanged live pose.');

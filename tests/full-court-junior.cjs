const assert=require('node:assert/strict'),M=require('../dist/court-games/model.js'),Renderer=require('../dist/court-games/full-court-scene.js'),fs=require('node:fs');
const m=new M.Match({junior:true});
for(let i=0;i<3;i++){
 assert.equal(m.possession,i);assert.equal(m.driveGoal,i+1);assert.equal(m.shoot(),false);
 for(let j=0;j<i+1;j++){assert(m.dribble());assert.equal(m.phase,j===i?'shoot':'drive')}
 assert(!m.dribble(),'no extra dribbles in shoot phase');
 m.steer(m.target>=0?-1:1);assert(!m.shoot(),'far-off-lane tap is not a basket');
 m.steer(m.target);assert(m.canShoot());assert(m.shoot());assert(!m.shoot(),'one basket only');
 const lane=m.lane;m.steer(-lane||1);assert.equal(m.lane,lane,'feedback phase locks launch lane');
 m.next();assert.equal(m.phase,'defend');m.steer(m.target>=0?-1:1);
 if(i===0){m.tick(150);assert.equal(m.phase,'defend','first defense never expires');assert.equal(m.opponent,0)}
 m.steer(m.target);m.tick(.18);assert(m.defenseProgress>0&&m.defenseProgress<1);
 m.tick(.22);assert.equal(m.phase,'stop');assert.equal(m.stops,i+1);m.next();
}
assert.equal(m.phase,'finish');assert.equal(m.score,6);assert.equal(m.stops,3);assert.equal(m.opponent,0);
const missed=new M.Match({junior:true});missed.dribble();missed.shoot();missed.next();missed.steer(missed.target);missed.tick(.4);missed.next();missed.dribble();missed.dribble();missed.steer(missed.target);missed.shoot();missed.next();missed.steer(1);missed.tick(14.1);assert.equal(missed.phase,'opponent');assert.equal(missed.opponent,2);assert(missed.next());assert.equal(missed.possession,2);
const old=new M.Match();assert.equal(old.driveGoal,3);assert.equal(old.defenseLimit,9);
for(const [w,h] of [[1000,600],[350,550],[700,260],[1920,970]]){const g=Renderer.courtGeometry(w,h);for(const side of [-1.23,1.23])for(const end of [0,1]){const [x,y]=g.point(side,end);assert(x>=0&&x<=w&&y>=0&&y<=h, 'court fits viewport')}}
let alloc=0,calls=0,ballDraws=0;const axis=[.2,.9,.38],GRIPS=new Set(['1,0,0','0,1,0','0.83,0.55,0','0.83,-0.55,0']);
function fakeCanvas(w,h){let ctx;const canvas={clientWidth:w,clientHeight:h,width:w,height:h,getContext(){return ctx}};
 const gradient={addColorStop(){}};ctx=new Proxy({canvas,createLinearGradient(){return gradient},createRadialGradient(){return gradient},measureText(){return {width:50}}},{get(t,k){if(k in t)return t[k];return (...args)=>{calls++;for(const a of args)if(typeof a==='number')assert(Number.isFinite(a),k+' finite geometry')}},set(t,k,v){t[k]=v;return true}});return canvas}
global.document={createElement(){alloc++;return fakeCanvas(1,1)},querySelector(){return null}};
global.BallZLivingBall={draw(c,x,y,r,a){ballDraws++;assert([x,y,r].every(Number.isFinite));assert(r>0);assert(a===axis||GRIPS.has(a.join()),'live pose or a fixed coach grip')}};
global.devicePixelRatio=1.5;
for(const [w,h] of [[900,560],[330,480],[650,240]]){
 const scene=new Renderer.Scene(fakeCanvas(w,h),fakeCanvas(190,150)),mod=new M.Match({junior:true});
 const options={dt:.016,t:700,feedback:.8,dribbles:1,pulse:.5,axis,physical:true,gesture:'dribble'};
 scene.draw(mod,options);const allocated=alloc;scene.draw(mod,options);assert.equal(alloc,allocated,'cached stationary court');
 mod.dribble();scene.draw(mod,{...options,gesture:'tap'});mod.shoot();scene.draw(mod,{...options,gesture:'success'});mod.next();scene.draw(mod,{...options,gesture:'left'});mod.steer(mod.target);mod.tick(.4);scene.draw(mod,{...options,gesture:'success'});mod.next();
}
assert(calls>1000&&ballDraws>=36);
const html=fs.readFileSync('dist/index.html','utf8');assert.equal(html,fs.readFileSync('dist/putt-club.html','utf8'));assert(html.indexOf('court-games/full-court-scene.js')<html.indexOf('court-games/game.js'));
console.log('Junior Full Court: 1/2/3 dribbles, untimed first defense, later timeout, valid-lane scoring, locked flight, 3 viewport geometries, cached arena and identical live Ball2 pose verified.');

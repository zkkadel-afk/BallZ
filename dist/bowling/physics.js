/* BallZ Bowling — deterministic lane physics and standard ten-pin score rules.
 * Simulation coordinates are metres; +z points toward the pins and +x right.
 * The fixed 240 Hz clock is independent of rendering and controller samples.
 */
(function(root){
'use strict';
const WIDTH=1.0668, HALF=WIDTH/2, HEAD=18.288, SPACING=.3048, ROW=SPACING*Math.sqrt(3)/2;
const BALL_R=.108, PIN_R=.061, BALL_M=6.343, PIN_M=1.547, H=1/240;
// Contact tuning. A toppling pin sweeps a wider footprint than its belly, which
// is what lets pins take out neighbours the ball itself never touches.
const BALL_E=.652, PIN_E=.363, GRIP=.074, TOPPLE=.50;
const FALL_REACH=.100, FALL_ALIGN=.024, FALL_SPREAD=.119;
const STAND_DRAG=5.192, AIR_DRAG=2, DECK_DRAG=1.741;
// Sideways curvature per metre at full hook; growing along the lane gives one
// smooth arc whose shape does not depend on ball speed.
const HOOK_CURVE=.0030, HOOK_POWER=1.05;
const RAIL=HALF-BALL_R, RAIL_E=.72, RAIL_GAP=.12;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const finite=(n,fallback=0)=>Number.isFinite(n)?n:fallback;
const spots=[];
for(let row=0;row<4;row++)for(let col=0;col<=row;col++)spots.push({x:(col-row/2)*SPACING,z:HEAD+row*ROW});
const hypot=(x,z)=>Math.sqrt(x*x+z*z); // exactly rounded, so identical on every engine
const impactStrength=impulse=>clamp(impulse/13,0,1);
class Lane{
 constructor(){this.rack()}
 rack(mask=Array(10).fill(true)){
  this.pins=spots.map(({x,z},id)=>({id,x,z,standing:!!mask[id],fall:0,fallAngle:0,visible:!!mask[id],vx:0,vz:0,fallAge:0,fallDuration:.33,yaw:0,yawRate:0,tumble:0}));
  this.initial=this.pins.map(p=>p.standing);this.ball={x:0,z:0,visible:true,spin:0,radius:BALL_R,vx:0,vz:0};
  this.active=false;this.done=false;this.result=null;this.time=0;this.accumulator=0;this.gutter=false;this.deckTime=0;this.events=[];this.knocked=0;this.impacts=new Map();
  this.hook=0;this.bumpers=false;this.bumped=false;this.bumperTime=-1;
  return this;
 }
 launch({x=0,angle=0,power=50,hook=0,bumpers=false}={}){
  if(this.active||this.done||!this.initial.some(Boolean))return false;
  const p=clamp(finite(power,50),0,100)/100;
  // Gentle deliveries still reach the rack; stronger rolls have more pin carry.
  const speed=2.8+5.4*Math.pow(p,.76),a=clamp(finite(angle),-.24,.24);
  Object.assign(this.ball,{x:clamp(finite(x),-HALF+BALL_R+.006,HALF-BALL_R-.006),z:0,
   vx:Math.sin(a)*speed,vz:Math.cos(a)*speed,visible:true,spin:0});
  this.hook=clamp(finite(hook),-1,1);this.bumpers=bumpers===true;this.active=true;
  return true;
 }
 // Refine the curve while the real ball is still rolling. Hook is a sideways
 // acceleration, so changing it bends the path without any jump.
 steer(hook){
  if(!this.active||this.gutter||this.bumped||!Number.isFinite(hook)||this.ball.z>HEAD-.65)return false;
  this.hook=clamp(hook,-1,1);
  return true;
 }
 drainEvents(){return this.events.splice(0)}
 step(dt){
  if(!this.active||!Number.isFinite(dt)||dt<=0)return this;
  this.accumulator+=Math.min(dt,.25);
  while(this.accumulator>=H&&this.active){
   this.accumulator-=H;this.tick(H);
  }
  return this;
 }
 // A topple is confirmed only by contact-driven motion or leaving the deck.
 // Record once per pin at the instant it becomes unavailable for this delivery.
 knock(pin,vx,vz,force=false){
  if(!pin.standing)return false;
  const speed=hypot(vx,vz);
  if(!force&&speed<TOPPLE)return false; // a light brush does not automatically count
  pin.standing=false;
  pin.fallAngle=Math.atan2(vx,vz);pin.fallAge=0;
  // Firm hits tip promptly; the lightest successful contacts wobble longer.
  pin.fallDuration=clamp(.44-.032*speed,.235,.418);
  this.knocked++;
  this.events.push({type:'pinfall',id:pin.id,knocked:this.knocked,standing:this.pins.map(p=>p.standing),
   strength:clamp(speed/6,0,1),x:pin.x,z:pin.z,time:this.time});
  return true;
 }
 impact(key,impulse,source,x,z,pinIds){
  // Only audible/meaningful impacts; suppress iterative solver repeats for a
  // single pair, not the separate simultaneous pin-to-pin contacts.
  const previous=this.impacts.get(key)??-1;
  if(impulse<.75||this.time-previous<.045)return;
  this.impacts.set(key,this.time);
  this.events.push({type:'impact',source,impulse,strength:impactStrength(impulse),x,z,time:this.time,pinIds});
 }
 contact(a,b,ra,rb,ma,mb,restitution){
  const dx=b.x-a.x,dz=b.z-a.z,dist2=dx*dx+dz*dz,rs=ra+rb;
  if(dist2>=rs*rs)return 0;
  const dist=Math.sqrt(dist2),nx=dist>.00001?dx/dist:1,nz=dist>.00001?dz/dist:0;
  const rvx=b.vx-a.vx,rvz=b.vz-a.vz,approach=rvx*nx+rvz*nz;
  const push=Math.max(0,rs-dist-.00015)*.64,ai=1/ma,bi=1/mb;
  a.x-=nx*push*ai/(ai+bi);a.z-=nz*push*ai/(ai+bi);
  b.x+=nx*push*bi/(ai+bi);b.z+=nz*push*bi/(ai+bi);
  if(approach>=0)return 0;
  const impulse=-(1+restitution)*approach/(ai+bi);
  // Tangential contact friction is bounded by the normal impulse. It creates
  // a little pin spin without adding energy or inventing a knockdown.
  const tangentX=-nz,tangentZ=nx,tangent=rvx*tangentX+rvz*tangentZ;
  const slip=clamp(-tangent/(ai+bi),-GRIP*impulse,GRIP*impulse);
  const ix=impulse*nx+slip*tangentX,iz=impulse*nz+slip*tangentZ;
  a.vx-=ix*ai;a.vz-=iz*ai;
  b.vx+=ix*bi;b.vz+=iz*bi;
  const ids=[a.id,b.id].filter(id=>id!==undefined);
  this.impact(ids.length===1?'ball:'+ids[0]:ids.join(':'),impulse,ids.length===1?'ball':'pin',
   (a.x*rb+b.x*ra)/(ra+rb),(a.z*rb+b.z*ra)/(ra+rb),ids);
  // Off-centre/sliding contacts spin the receiving pin around its vertical
  // axis. This is cosmetic angular momentum; it never awards extra pins.
  if(a.id!==undefined){this.knock(a,a.vx,a.vz);a.yawRate=clamp(a.yawRate+slip*5,-7,7);}
  if(b.id!==undefined){this.knock(b,b.vx,b.vz);b.yawRate=clamp(b.yawRate+slip*5,-7,7);}
  return impulse;
 }
 pinRadius(p,other){
  if(p.standing)return PIN_R;
  const progress=clamp(p.fallAge/FALL_SPREAD,0,1);
  // A crosswise fallen pin presents a narrower profile than the same pin
  // sliding lengthwise. Keep the calibrated mean reach of the fallen body.
  const dx=other.x-p.x,dz=other.z-p.z,d=hypot(dx,dz)||1;
  const alignment=Math.abs((Math.sin(p.fallAngle)*dx+Math.cos(p.fallAngle)*dz)/d);
  return PIN_R+(FALL_REACH+FALL_ALIGN*alignment)*progress;
 }
 // Rail rebound. The hook is spent on contact so the ball leaves the rail
 // instead of grinding along it all the way down the lane.
 bounce(b){
  const side=Math.sign(b.x),speed=b.vx*side;
  b.x=side*RAIL;
  if(speed<=0)return;
  b.vx*=-RAIL_E;
  if(this.hook*side>0)this.hook*=.2;
  this.bumped=true;
  if(this.bumperTime>=0&&this.time-this.bumperTime<RAIL_GAP)return;
  this.bumperTime=this.time;
  this.events.push({type:'bumper',side,x:side*HALF,z:b.z,strength:clamp(.15+speed/1.2,0,1),time:this.time});
 }
 tick(dt){
  this.time+=dt;const b=this.ball;
  if(b.visible){
   if(!this.gutter){
    // Bends from the first metres and tightens toward the pins; never auto-aims.
    const bend=Math.sign(this.hook)*Math.pow(Math.abs(this.hook),HOOK_POWER);
    b.vx+=bend*HOOK_CURVE*(.7+.9*clamp(b.z/HEAD,0,1))*b.vz*b.vz*dt;
    const resistance=.029; b.vx*=Math.exp(-resistance*dt);b.vz*=Math.exp(-resistance*dt);
   }else{b.vx=0;b.vz=Math.max(2.15,b.vz*Math.exp(-.075*dt));}
   b.x+=b.vx*dt;b.z+=b.vz*dt;b.spin+=hypot(b.vx,b.vz)*dt/BALL_R;
   if(this.bumpers&&b.z<HEAD&&Math.abs(b.x)>=RAIL)this.bounce(b);
   // A ball whose centre passes the lane edge drops into the gutter.
   if(!this.gutter&&b.z<HEAD-.19&&Math.abs(b.x)>HALF-.008){
    this.gutter=true;b.x=Math.sign(b.x)*(HALF+.10);b.vx=0;
    this.events.push({type:'gutter',x:b.x,z:b.z});
   }
   if(!this.gutter&&b.z>HEAD-.65){
    for(const p of this.pins)if(p.visible)this.contact(b,p,BALL_R,this.pinRadius(p,b),BALL_M,PIN_M,BALL_E);
   }
   if(b.z>20.65||b.z<-.4||this.time>12||(!this.gutter&&b.z>HEAD-.7&&hypot(b.vx,b.vz)<.2)){
    b.visible=false;this.deckTime=this.time;
   }
  }
  // Nothing on the deck can move until the ball arrives.
  if(b.visible&&b.z<=HEAD-.65)return;
  for(const p of this.pins){
   if(!p.visible)continue;
   if(p.standing&&hypot(p.vx,p.vz)>TOPPLE)this.knock(p,p.vx,p.vz);
   if(!p.standing){
    p.fallAge+=dt;
    const u=clamp(p.fallAge/p.fallDuration,0,1);
    // An accelerating fall, eased into the lane rather than snapping flat.
    p.fall=u*u*(2.65-1.65*u);
    p.yawRate*=Math.exp(-(1.6+2.6*p.fall)*dt);
    p.yaw+=p.yawRate*dt;
    const lateral=p.vx*Math.cos(p.fallAngle)-p.vz*Math.sin(p.fallAngle);
    p.tumble+=clamp(lateral*3.25,-9,9)*p.fall*dt;
   }
   // Friction between pin and deck dissipates movement once the pin is lying down.
   const friction=p.standing?STAND_DRAG:AIR_DRAG+DECK_DRAG*clamp(p.fallAge/.33,0,1);
   const drag=Math.exp(-friction*dt);
   p.vx*=drag;p.vz*=drag;p.x+=p.vx*dt;p.z+=p.vz*dt;
   // Deck side kickbacks keep good pocket shots lively; displaced pins lose energy.
   if(!p.standing&&Math.abs(p.x)>.77){
    p.x=Math.sign(p.x)*.77;const wallImpulse=Math.abs(p.vx)*PIN_M*1.48;
    this.impact('wall:'+p.id,wallImpulse,'wall',p.x,p.z,[p.id]);p.vx*=-.48;
   }
   if(p.z>20.75||p.z<HEAD-1.25){this.knock(p,p.vx,p.vz,true);p.visible=false;p.vx=p.vz=0;}
   if(hypot(p.vx,p.vz)<.018)p.vx=p.vz=0;
  }
  // Solve twice per fixed step to avoid overlaps when several pins collect.
  for(let pass=0;pass<2;pass++)for(let i=0;i<10;i++)for(let j=i+1;j<10;j++){
   const p=this.pins[i],q=this.pins[j];if(!p.visible||!q.visible)continue;
   const reach=2*(PIN_R+FALL_REACH+FALL_ALIGN),dx=q.x-p.x,dz=q.z-p.z;
   if(dx*dx+dz*dz>=reach*reach)continue;
   if(!p.vx&&!p.vz&&!q.vx&&!q.vz&&p.standing&&q.standing)continue;
   this.contact(p,q,this.pinRadius(p,q),this.pinRadius(q,p),PIN_M,PIN_M,PIN_E);
  }
  if(!b.visible&&this.time-this.deckTime>.58){
   const still=this.pins.every(p=>!p.visible||(hypot(p.vx,p.vz)<.12&&(p.standing||p.fall>=1)));
   if(still||this.time-this.deckTime>2.2||this.time>15)this.finish();
  }
 }
 finish(){
  if(this.done)return;
  this.active=false;this.done=true;this.ball.visible=false;
  const standing=this.pins.map(p=>p.standing);
  const knocked=this.initial.reduce((n,v,i)=>n+(v&&!standing[i]?1:0),0);
  this.result={knocked,standing,gutter:this.gutter,bumped:this.bumped};
  this.events.push({type:'finish',...this.result,standing:[...standing]});
 }
}

function cumulative(frames,i){
 let sum=0;
 for(let f=0;f<=i;f++){
  const r=frames[f]||[];
  if(!r.length)return null;
  if(f===frames.length-1){
   if(r.length<2||((r[0]===10||r[0]+r[1]===10)&&r.length<3))return null;
   sum+=r.reduce((a,b)=>a+b,0);
  }else{
   const next=frames.slice(f+1).flat();
   if(r[0]===10){if(next.length<2)return null;sum+=10+next[0]+next[1]}
   else if(r.length<2)return null;
   else if(r[0]+r[1]===10){if(!next.length)return null;sum+=10+next[0]}
   else sum+=r[0]+r[1];
  }
 }
 return sum;
}
class Match{
 constructor(players=1,frames=10){
  const names=Array.isArray(players)?players.slice(0,4):Array.from({length:clamp(Math.floor(finite(players,1)),1,4)},(_,i)=>'Player '+(i+1));
  if(!names.length)names.push('Player 1');
  this.frameCount=clamp(Math.floor(finite(frames,10)),1,10);
  this.players=names.map((name,i)=>({name:String(name?.name||name||('Player '+(i+1))),frames:Array.from({length:this.frameCount},()=>[]),total:0}));
  this.playerIndex=0;this.frameIndex=0;this.rollIndex=0;this.finished=false;
 }
 scoreFrame(playerIndex,frameIndex){
  if(!this.players[playerIndex]||frameIndex<0||frameIndex>=this.frameCount)return null;
  return cumulative(this.players[playerIndex].frames,frameIndex);
 }
 get currentMax(){
  if(this.finished)return 0;
  const r=this.players[this.playerIndex].frames[this.frameIndex];
  if(!r.length)return 10;
  if(this.rollIndex===1)return r[0]===10?10:10-r[0];
  // The only third delivery is a bonus in the final frame.
  return r[0]!==10||r[1]===10?10:10-r[1];
 }
 record(pins){
  if(this.finished)throw new Error('Match already complete');
  if(!Number.isInteger(pins)||pins<0||pins>this.currentMax)throw new RangeError('Invalid pin count for this delivery');
  const player=this.players[this.playerIndex],r=player.frames[this.frameIndex],ri=this.rollIndex;
  const last=this.frameIndex===this.frameCount-1,max=this.currentMax;
  const strike=pins===10&&(ri===0||(last&&ri===1&&r[0]===10)||(last&&ri===2&&(r[0]!==10||r[1]===10)));
  const spare=(ri===1&&r[0]!==10&&r[0]+pins===10)||(last&&ri===2&&r[0]===10&&r[1]!==10&&r[1]+pins===10);
  r.push(pins);
  let end=false,rerack=false;
  if(!last)end=r[0]===10||r.length>=2;
  else if(r.length===1)rerack=r[0]===10;
  else if(r.length===2){
   const bonus=r[0]===10||r[0]+r[1]===10;
   end=!bonus;
   rerack=bonus&&(r[0]!==10||r[1]===10);
  } else end=true;
  if(end){
   this.rollIndex=0;this.playerIndex++;
   if(this.playerIndex>=this.players.length){this.playerIndex=0;this.frameIndex++;}
   if(this.frameIndex>=this.frameCount){this.finished=true;this.frameIndex=this.frameCount-1;this.playerIndex=this.players.length-1;}
   rerack=!this.finished;
  }else this.rollIndex++;
  for(let p=0;p<this.players.length;p++){
   let total=0;for(let f=0;f<this.frameCount;f++){const s=this.scoreFrame(p,f);if(s===null)break;total=s;}
   this.players[p].total=total;
  }
  return {playerIndex:this.playerIndex,frameIndex:this.frameIndex,rollIndex:this.rollIndex,finished:this.finished,
   rerack,turnChanged:end,strike,spare,pins,playerTotal:player.total,max};
 }
}
const api={Lane,Match,WIDTH,HEAD,SPACING,BALL_R,PIN_R,spots:spots.map(p=>({...p}))};
root.BallZBowlingPhysics=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);

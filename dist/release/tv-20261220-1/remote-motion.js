/* BallZ Remote: sample-clock controls, relative to a fresh steady grip.
   No OS mouse events; outputs are intended for an opt-in web UI. */
const RImpact=typeof module!=='undefined'?require('./motion-events.js').ImpactDetector:ImpactDetector;
const RShake=typeof module!=='undefined'?require('./motion-events.js').ShakeDetector:ShakeDetector;
const rDot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),rNorm=a=>Math.hypot(...a),rUnit=a=>a.map(x=>x/(rNorm(a)||1)),rCross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],rClamp=(v,a,b)=>Math.max(a,Math.min(b,v));
class RemoteMotion{
 constructor(hz=800){this.hz=hz;this.mode='nav';this.reverseX=false;this.reverseY=false;this.reverseScroll=false;this.stop();}
 stop(){this.state='off';this.basis=null;this.events=[];this.scroll=0;this.vx=0;this.vy=0;this.pending=null;this.neutralCount=0;this.neutralSum=[0,0,0];this.gravity=null;this.tilt=0;this.tiltCount=0;this.tiltLocked=false;this.scrollRecent=0;this.lastCommand=-Infinity;this.n=0;this.low=0;this.shake=new RShake();this.tap=new RImpact('sensitive');}
 arm(){this.stop();this.state='align';}
 setMode(m){this.mode=m==='mouse'?'mouse':'nav';this.arm();}
 emit(kind){this.events.push(kind);if(this.events.length>8)this.events.shift();this.lastCommand=this.n;}
 drain(){const o={events:this.events.splice(0),scroll:rClamp(this.scroll,-180,180),vx:this.vx,vy:this.vy};this.scroll=0;return o;}
 push(a,g){
  if(this.state==='off')return;
  if(!a.every(Number.isFinite)||!g.every(Number.isFinite)){this.stop();this.events.push('invalid');return;}
  const n=++this.n,h=this.hz,sp=rNorm(g),an=rNorm(a),stable=an>8.5&&an<11.1&&sp<.45;
  if(this.state==='align'){
   const u=rUnit(a); // red (-Y) should face user, not ceiling or floor
   if(!stable||Math.abs(u[1])>.68||(this.neutralCount&&rDot(u,rUnit(this.neutralSum))<.997)){this.neutralCount=0;this.neutralSum=[0,0,0];return;}
   this.neutralCount++;this.neutralSum=this.neutralSum.map((v,k)=>v+u[k]);
   if(this.neutralCount>=.65*h){
    const up=rUnit(this.neutralSum),red=[0,-1,0],front=rUnit(red.map((v,k)=>v-rDot(red,up)*up[k])),right=rUnit(rCross(up,front));
    this.basis={up,front,right};this.gravity=up;this.state='ready';this.tap.reset(a);this.emit('aligned');
   }return;
  }
  if(an<.35*9.81){if(++this.low>=.125*h){this.stop();this.events.push('flight');return;}}else this.low=0;
  this.shake.push(a);
  if(this.shake.episodes.length){this.shake.episodes.pop();this.pending=null;this.scroll=0;this.vx=this.vy=0;this.tiltLocked=true;if(n-this.lastCommand>.45*h)this.emit('home');return;}
  const t=this.tap.push(a,g);
  if(t&&sp<5&&n-this.lastCommand>.20*h){this.pending={kind:t.color==='blue'?'select':t.color==='red'?'back':'shortcut',at:n};this.vx=this.vy=0;this.tiltLocked=true;this.tiltCount=0;this.scroll=0;}
  if(this.pending&&n-this.pending.at>.36*h){const k=this.pending.kind;this.pending=null;if(n-this.lastCommand>.35*h){this.emit(k);this.tiltLocked=true;}}
  // Keep the cursor/scroll still while the tap or shake candidate resolves.
  if(this.pending||n-this.lastCommand<.22*h||an<7.3||an>12.4){this.vx=this.vy=0;return;}
  if(sp<3.5){const u=rUnit(a),alpha=1-Math.exp(-1/(h*.09));this.gravity=rUnit(this.gravity.map((v,k)=>v+alpha*(u[k]-v)));}
  const b=this.basis,axis=rDot(g,b.right);
  const x=-rDot(this.gravity,b.right)*(this.reverseX?-1:1),y=-rDot(this.gravity,b.front)*(this.reverseY?-1:1),upright=rDot(this.gravity,b.up);
  if(this.mode==='mouse'){
   this.scroll=0;if(upright<.4){this.vx=this.vy=0;return;}
   const vel=v=>Math.sign(v)*Math.min(700,Math.max(0,Math.abs(v)-.105)*1200);
   this.vx=vel(x);this.vy=vel(y);return;
  }
  this.vx=this.vy=0;
  // A held side tilt changes tabs once; level grip re-arms it.
  if(Math.abs(axis)>.35&&Math.abs(axis)/Math.max(sp,.001)>.76){
   this.scroll+=(-axis)*(this.reverseScroll?-1:1)*240/h;this.scrollRecent=n;this.tiltCount=0;return;
  }
  if(Math.abs(x)<.12&&upright>.65){this.tiltLocked=false;this.tiltCount=0;return;}
  if(upright<.55||Math.abs(y)>.45||sp>.65||n-this.scrollRecent<.28*h||this.tiltLocked||Math.abs(x)<.26){this.tiltCount=0;return;}
  const direction=Math.sign(x);if(this.tilt!==direction){this.tilt=direction;this.tiltCount=0;}
  if(++this.tiltCount>=.32*h&&n-this.lastCommand>.6*h){this.tiltLocked=true;this.tiltCount=0;this.emit(direction>0?'right':'left');}
 }
}
if(typeof module!=='undefined')module.exports={RemoteMotion};

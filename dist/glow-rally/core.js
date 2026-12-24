/* Glow Rally: the rules and the ball-to-paddle link, with no page or canvas.
   Two paddles, one glowing ball. Every paddle hit makes the ball a little
   faster (no power shots); a point puts the speed back to the start. Whoever
   falls two points behind gets a bigger paddle until they catch up.
   Ball2 is held like a steering wheel (the Racing grip): tilt forward, away
   from you, and the paddle goes up; tilt back and it goes down. The tilt comes
   from the same steady pose filter the lobby's living ball uses, then a gentle
   smoothing step, so a resting hand never makes the paddle shiver. */
(function(root,factory){
 const api=factory(root);
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BallZGlowRallyCore=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const DEG=Math.PI/180;

// Court units: 16 wide by 9 tall, paddles near each end.
const RULES=Object.freeze({
 width:16,height:9,paddleX:.95,paddleWidth:.34,paddleHalf:1.3,helperHalf:1.75,ballRadius:.27,
 startSpeed:6.6,speedUp:1.07,maxSpeed:13.2,serveAngle:22*DEG,bounceAngle:55*DEG,
 paddleRate:22,serveWait:1.1,pointWait:1.5,helperGap:2,step:1/240
});
// Speed bands for the ball's glow and the speed meter: 0 calm, 3 top speed.
const HEAT=[1,1.22,1.5,1.9];
function heatFor(speed,rules=RULES){const r=speed/rules.startSpeed;let h=0;for(let i=1;i<HEAT.length;i++)if(r>=HEAT[i]-1e-9)h=i;return speed>=rules.maxSpeed-1e-6?3:h;}

class Rally{
 constructor({target=5,rules=RULES,random=Math.random}={}){
  this.rules={...RULES,...rules};this.random=random;this.events=[];this.newMatch(target);
 }
 newMatch(target=this.target){
  const R=this.rules;
  this.target=clamp(Math.round(Number(target)||5),1,21);
  this.score=[0,0];this.winner=-1;this.hits=0;this.longest=0;this.topHeat=0;this.topSpeed=R.startSpeed;
  this.paddles=[0,1].map(i=>({x:i?R.width-R.paddleX:R.paddleX,y:R.height/2,target:R.height/2,half:R.paddleHalf,helper:false,flash:0}));
  this.ball={x:R.width/2,y:R.height/2,vx:0,vy:0,speed:R.startSpeed};
  this.state='ready';this.wait=0;this.serveTo=this.random()<.5?0:1;this.heat=0;this.lastScorer=-1;this.clock=0;
  this.events.length=0;
  return this;
 }
 emit(type,data={}){this.events.push({type,...data});}
 drain(){const out=this.events.slice();this.events.length=0;return out;}
 // Paddle target from -1 (bottom) to 1 (top).
 setTarget(i,value){
  const p=this.paddles[i];if(!p)return;
  const R=this.rules,v=clamp(Number(value)||0,-1,1),span=R.height/2-p.half;
  p.target=R.height/2-v*span;
 }
 nudge(i,dir,dt){
  const p=this.paddles[i];if(!p)return;
  p.target=clamp(p.target-dir*this.rules.paddleRate*.62*dt,p.half,this.rules.height-p.half);
 }
 // Where the paddle is, from -1 bottom to 1 top (for the live paddle guides).
 level(i){const p=this.paddles[i],span=this.rules.height/2-p.half;return span>0?clamp((this.rules.height/2-p.y)/span,-1,1):0;}
 // Ready: ball waits at the centre, then serves toward serveTo.
 begin(){if(this.state!=='ready'&&this.state!=='point')return;this.state='serve';this.wait=this.rules.serveWait;this.placeBall();this.emit('ready',{to:this.serveTo});}
 placeBall(){const R=this.rules,b=this.ball;b.x=R.width/2;b.y=R.height/2;b.vx=b.vy=0;b.speed=R.startSpeed;this.hits=0;this.setHeat(0,true);}
 serve(){
  const R=this.rules,b=this.ball,dir=this.serveTo===0?-1:1,angle=(this.random()*2-1)*R.serveAngle;
  b.speed=R.startSpeed;b.vx=dir*Math.cos(angle)*b.speed;b.vy=Math.sin(angle)*b.speed;
  this.state='play';this.emit('serve',{to:this.serveTo});
 }
 setHeat(h,quiet=false){if(h===this.heat)return;const up=h>this.heat;this.heat=h;this.topHeat=Math.max(this.topHeat,h);if(!quiet&&up)this.emit('heat',{heat:h});}
 helpers(){
  const R=this.rules;
  for(let i=0;i<2;i++){
   const p=this.paddles[i],behind=this.score[1-i]-this.score[i]>=R.helperGap;
   if(behind===p.helper)continue;
   p.helper=behind;p.half=behind?R.helperHalf:R.paddleHalf;p.target=clamp(p.target,p.half,R.height-p.half);
   this.emit('helper',{player:i,on:behind});
  }
 }
 step(dt){
  dt=clamp(Number(dt)||0,0,.1);this.clock+=dt;
  const R=this.rules;
  for(const p of this.paddles){
   const max=R.paddleRate*dt,d=clamp(p.target-p.y,-max,max);p.y=clamp(p.y+d,p.half,R.height-p.half);p.flash=Math.max(0,p.flash-dt);
  }
  if(this.state==='serve'){this.wait-=dt;if(this.wait<=0)this.serve();return;}
  if(this.state==='point'){this.wait-=dt;if(this.wait<=0){if(this.winner>=0){this.state='done';this.emit('win',{player:this.winner});}else this.begin();}return;}
  if(this.state!=='play')return;
  let left=dt;
  while(left>1e-9&&this.state==='play'){const h=Math.min(R.step,left);left-=h;this.move(h);}
 }
 move(h){
  const R=this.rules,b=this.ball,r=R.ballRadius;
  b.x+=b.vx*h;b.y+=b.vy*h;
  if(b.y<r){b.y=r+(r-b.y);b.vy=Math.abs(b.vy);this.emit('wall',{x:b.x,y:0});}
  else if(b.y>R.height-r){b.y=R.height-r-(b.y-(R.height-r));b.vy=-Math.abs(b.vy);this.emit('wall',{x:b.x,y:R.height});}
  for(let i=0;i<2;i++){
   const p=this.paddles[i],toward=i===0?b.vx<0:b.vx>0;if(!toward)continue;
   const face=i===0?p.x+R.paddleWidth/2:p.x-R.paddleWidth/2;
   const reached=i===0?b.x-r<=face&&b.x>p.x-R.paddleWidth:b.x+r>=face&&b.x<p.x+R.paddleWidth;
   if(!reached||Math.abs(b.y-p.y)>p.half+r)continue;
   // Where it lands on the paddle sets the new angle: the middle sends it
   // straight back, the ends send it off at a slant.
   const off=clamp((b.y-p.y)/(p.half+r),-1,1),angle=off*R.bounceAngle;
   b.speed=Math.min(R.maxSpeed,b.speed*R.speedUp);
   const dir=i===0?1:-1;b.vx=dir*Math.cos(angle)*b.speed;b.vy=Math.sin(angle)*b.speed;
   b.x=face+dir*r;p.flash=.22;this.hits++;this.longest=Math.max(this.longest,this.hits);this.topSpeed=Math.max(this.topSpeed,b.speed);
   this.emit('hit',{player:i,speed:b.speed,hits:this.hits,offset:off,x:b.x,y:b.y});
   if(this.hits%10===0)this.emit('rally',{hits:this.hits});
   this.setHeat(heatFor(b.speed,R));
  }
  if(b.x<-r*2||b.x>R.width+r*2)this.point(b.x<0?1:0);
 }
 point(scorer){
  if(this.state!=='play')return;
  this.score[scorer]++;this.lastScorer=scorer;this.state='point';this.wait=this.rules.pointWait;
  // The next serve goes to the player who just missed.
  this.serveTo=1-scorer;
  if(this.score[scorer]>=this.target)this.winner=scorer;
  this.emit('point',{player:scorer,score:this.score.slice(),hits:this.hits,y:this.ball.y,win:this.winner>=0});
  this.helpers();
 }
 get speedRatio(){return this.ball.speed/this.rules.startSpeed;}
}

/* Steady tilt: one per ball. */
const TILT=Object.freeze({range:24*DEG,deadband:1.2*DEG,maxNeutral:22*DEG,minCutoff:1.1,beta:.9,dCutoff:1.2,staleMs:700,wrongGrip:62*DEG});
// The ball's own colour axis (blue +Y) in the room, as the living ball draws it.
function colorAxis(q){const [w,x,y,z]=q;return [2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x)];}
function pitchOf(axis){return Array.isArray(axis)&&axis.every(Number.isFinite)?-Math.asin(clamp(axis[1],-1,1)):null;}
const valid=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
const alpha=(cut,dt)=>{const tau=1/(2*Math.PI*cut);return 1/(1+tau/dt);};
class TiltPaddle{
 constructor({tuning={},pose=null,now}={}){
  this.tuning={...TILT,...tuning};this.makePose=pose||(()=>root.BallZLivingBall?.createPreviewPose?.()||null);
  this.clock=typeof now==='function'?now:()=>root.performance?.now?.()??Date.now();
  this.reset();
 }
 // A fresh pose keeps the player's own level, so a pause or a rematch keeps it.
 reset(){this.pose=this.makePose();this.count=0;this.pitch=null;this.raw=0;this.value=0;this.dv=0;this.at=-Infinity;this.neutral??=0;this.calm=null;this.grip='unknown';return this;}
 forgetNeutral(){this.neutral=0;this.calm=null;return this;}
 // Hold-still capture of the player's own "level".
 startNeutral(){this.calm={sum:0,n:0};}
 finishNeutral(){
  const c=this.calm;this.calm=null;
  if(c&&c.n>=12)this.neutral=clamp(c.sum/c.n,-this.tuning.maxNeutral,this.tuning.maxNeutral);
  return this.neutral;
 }
 push(a,g,q,dt,now=this.clock()){
  if(!valid(q,4)||!Number.isFinite(dt)||dt<=0||dt>.1)return null;
  const n=Math.hypot(...q);if(n<.5||n>1.5)return null;
  const quat=q.map(v=>v/n);
  let axis=null;
  if(this.pose)axis=this.pose.sample({quaternion:quat,acceleration:valid(a,3)?a:null,gyro:valid(g,3)?g:null,sampleCount:++this.count,lastSampleAt:now,now});
  if(!axis)axis=colorAxis(quat);
  const pitch=pitchOf(axis);if(pitch===null)return null;
  this.pitch=pitch;this.at=now;
  this.grip=Math.abs(pitch)>this.tuning.wrongGrip?'wrong':'ok';
  if(this.calm&&valid(g,3)&&Math.hypot(...g)<.7){this.calm.sum+=pitch;this.calm.n++;}
  const T=this.tuning,rel=pitch-this.neutral,mag=Math.max(0,Math.abs(rel)-T.deadband);
  this.raw=clamp(Math.sign(rel)*mag/(T.range-T.deadband),-1,1);
  // One-euro smoothing: very calm when the hand rests, quick when it moves.
  const d=(this.raw-this.value)/dt;this.dv+=alpha(T.dCutoff,dt)*(d-this.dv);
  const cut=T.minCutoff+T.beta*Math.abs(this.dv);this.value+=alpha(cut,dt)*(this.raw-this.value);
  return this.value;
 }
 fresh(now=this.clock()){return now-this.at<this.tuning.staleMs;}
}

/* One ball's controls: menus (taps), pause (blue twice) and the paddle tilt. */
function deps(){
 let Impact=root.ImpactDetector,Shake=root.ShakeDetector,Internet=root.BallZInternet,Menu=root.BallZMenuMotion;
 if(typeof module==='object'&&module.exports&&typeof require==='function'){
  try{const e=require('../motion-events.js');Impact=Impact||e.ImpactDetector;Shake=Shake||e.ShakeDetector;}catch{}
  try{Internet=Internet||require('../internet-engine.js');}catch{}
  try{Menu=Menu||require('../console-controls/motion-menu-core.js');}catch{}
 }
 return {Impact,Shake,Internet,Menu};
}
function bodyUp(q){const [w,x,y,z]=q;return [2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x)];}
class PaddleControls{
 constructor(callbacks={},{tilt}={}){
  this.callbacks=callbacks;this.state='off';this.navStarted=false;
  const {Impact,Shake,Internet,Menu}=deps();
  this.nav=Impact&&Shake&&Internet?.MotionInput&&Menu?.ButtonNavigation?new Menu.ButtonNavigation(new Internet.MotionInput({Impact,Shake}),Shake):null;
  this.pause=Impact&&Menu?.BluePauseGesture?new Menu.BluePauseGesture(Impact,{maxGap:.68,quiet:.045,quietWindow:.35}):null;
  this.tilt=tilt||new TiltPaddle();
 }
 emit(name,...v){const fn=this.callbacks[name];if(typeof fn==='function')fn(...v);}
 stop(){this.nav?.stop();this.navStarted=false;this.pause?.reset();this.state='off';return this;}
 navigation(){if(this.state==='navigation')return this;this.stop();this.state='navigation';return this;}
 play(){if(this.state==='play')return this;this.stop();this.tilt.reset();this.state='play';return this;}
 sample(a,g,q,dt){
  if(this.state==='off'||!valid(q,4))return;
  if(this.state==='navigation'){
   if(!this.nav)return;
   if(!this.navStarted){this.nav.start();this.navStarted=true;}
   this.nav.push(a,g,dt,bodyUp(q));const ev=this.nav.frame();
   if(ev.action==='fault'){this.navStarted=false;return;}
   if(ev.action==='menu')this.emit('onMenu');else if(ev.action)this.emit('onAction',ev.action);
   return;
  }
  if(this.pause?.push(a,g,dt)?.pause){this.emit('onMenu');return;}
  const v=this.tilt.push(a,g,q,dt);
  if(v!==null)this.emit('onTilt',v,this.tilt);
 }
}

// Who leads, in plain words.
function winnerText(score,names=['Player 1','Player 2']){return score[0]===score[1]?'Tied':names[score[0]>score[1]?0:1]+' leads';}
// Keys without balls: player 1 W/S, player 2 the up and down arrows.
const KEYS=[{up:['w','W'],down:['s','S']},{up:['ArrowUp'],down:['ArrowDown']}];
function keyFor(key){for(let i=0;i<KEYS.length;i++){if(KEYS[i].up.includes(key))return {player:i,dir:1};if(KEYS[i].down.includes(key))return {player:i,dir:-1};}return null;}

return {RULES,HEAT,TILT,heatFor,Rally,TiltPaddle,PaddleControls,colorAxis,pitchOf,bodyUp,winnerText,KEYS,keyFor};
});

/* Hoop Club is an original, deterministic arcade free throw challenge.
 * The trajectory is ballistic through the hoop height. Assistance enlarges
 * the scoring window for little hands while preserving a visible aim and
 * timing challenge. No sensor values or controller throws are fabricated.
 */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZBasketballPhysics=api})(globalThis,function(){
'use strict';
const G=9.81,RIM_Y=3.05,START_Y=1.64,ANG=52*Math.PI/180,MAX_YAW=.15,RADIUS=.31;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,Number.isFinite(x)?x:a));
const SHOT_SPOTS=Object.freeze([[4.2,0],[4.5,.56],[4.8,-.58],[5.4,.65],[5.8,-.73]].map(([distance,targetX])=>Object.freeze({distance,targetX})));
const DISTANCES=Object.freeze([4.2,4.5,4.8,5.0,5.4,5.8,4.8,6.0]);
function idealPower(distance){return clamp(.59+(distance-4.2)*.065,.56,.76)}
function idealSpeed(d){return Math.sqrt(G*d*d/(2*Math.cos(ANG)**2*(d*Math.tan(ANG)-(RIM_Y-START_Y))))}
function distance(n){return DISTANCES[Math.max(0,n|0)%DISTANCES.length]}
// The target moves relative to the shooter as they take shots from different court spots.
function idealAim(d,targetX=0){return clamp(Math.atan2(targetX,d)/MAX_YAW,-1,1)}
// Green means a useful power window, not merely a mathematical rim graze.
function aimBand(d,targetX=0,kind='club'){
 const ideal=idealAim(d,targetX),allowance=kind==='precision'?.235:.28,span=2*Math.asin(Math.min(1,allowance/(2*Math.hypot(d,targetX))))/MAX_YAW;
 return {ideal,min:Math.max(-1,ideal-span),max:Math.min(1,ideal+span)};
}
function shot(aim,power,d,kind='club',targetX=0){
 d=clamp(d,3.8,6.5);aim=clamp(aim,-1,1);power=clamp(power,0,1);
 targetX=clamp(targetX,-.9,.9);
 const yaw=aim*MAX_YAW;
 const speed=idealSpeed(Math.hypot(d,targetX))*(1+.174*(power-idealPower(d)));
 const horizontal=speed*Math.cos(ANG),vx=Math.sin(yaw)*horizontal,vz=Math.cos(yaw)*horizontal,vy=speed*Math.sin(ANG);
 const disc=Math.max(0,vy*vy-2*G*(RIM_Y-START_Y)),rimTime=(vy+Math.sqrt(disc))/G;
 const hit={x:vx*rimTime,y:RIM_Y,z:vz*rimTime};
 const error=Math.hypot(hit.x-targetX,hit.z-d);
 const allowance=kind==='precision'?.235:.36;
 const make=error<=allowance,swish=error<=.19;
 const points=make?(d>=5.65?3:2):0;
 const result=make?(swish?'Swish!':'Nice basket!'):
  Math.abs(hit.x-targetX)>.28?'Aim a little '+(hit.x>targetX?'left':'right'):hit.z<d?'A little more power':'A little less power';
 return Object.freeze({aim,power,d,targetX,yaw,vx,vy,vz,rimTime,hit,error,make,swish,points,result,allowance,duration:rimTime+.73});
}
// The target center and scoring band for a centered shot. A subtle rim
// assist can guide near misses inward; a wide miss always remains a miss.
function powerBand(d,kind='club',aim=0,targetX=0){
 const ideal=idealPower(d),n=160;
 let lo=Infinity,hi=-Infinity;
 // Include the exact ideal value (sampled points alone can miss a very narrow band).
 if(shot(aim,ideal,d,kind,targetX).make)lo=hi=ideal;
 for(let i=0;i<=n;i++){const p=i/n;if(shot(aim,p,d,kind,targetX).make){lo=Math.min(lo,p);hi=Math.max(hi,p)}}
 if(lo===Infinity)return {ideal,min:ideal,max:ideal,possible:false};
 return {ideal,min:lo,max:hi,possible:true};
}
function ballAt(s,t){
 t=clamp(t,0,s.duration);
 let x=s.vx*t,y=START_Y+s.vy*t-G*t*t/2,z=s.vz*t;
 // Show a near-rim made ball tracking toward the actual net opening.
 // Purely visual easing marks friendly assistance; the score is fixed at
 // launch and never changes during the animation.
 if(s.make){
  const blend=clamp((t-(s.rimTime-.19))/.19,0,1);
  const eased=blend*blend*(3-2*blend);
  const target=s.targetX||0;
  x-=(s.hit.x-target)*eased;z-=(s.hit.z-s.d)*eased;
  if(t>s.rimTime){const after=t-s.rimTime;x=target+(x-target)*Math.exp(-after*6);z=s.d+(z-s.d)*Math.exp(-after*6)}
 }else if(t>s.rimTime&&s.error<.58){
  const after=t-s.rimTime;x=s.hit.x+(Math.sign(s.hit.x-(s.targetX||0))||1)*after*.9;
  z=s.hit.z-after*.85;y=RIM_Y+.9*after-G*after*after/2;
 }
 y=Math.max(.12,y);return {x,y,z};
}
function meter(elapsed){
 // A readable 2.65 second triangle wave. The player has ample opportunity
 // to choose without twitch aiming or real-world throwing.
 const phase=((Math.max(0,elapsed)%2.65)/2.65);
 return .15+.84*(phase<.5?phase*2:(1-phase)*2);
}
function scoreRound(shots){
 let score=0,made=0,streak=0,bestStreak=0,swishes=0;
 for(const s of shots){score+=s.points;if(s.make){made++;streak++;bestStreak=Math.max(streak,bestStreak);if(s.swish)swishes++;}else streak=0}
 return {score,made,streak,bestStreak,swishes,attempts:shots.length};
}
return {G,RIM_Y,START_Y,MAX_YAW,RADIUS,DISTANCES,SHOT_SPOTS,idealPower,idealSpeed,idealAim,aimBand,distance,shot,powerBand,ballAt,meter,scoreRound};
});

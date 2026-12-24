/* Spin the World motion model. Pure math: no DOM, map or Bluetooth.
   The ball's twist around "up" pushes the globe like a hand pushing a desk
   globe; the globe keeps spinning and slows down by itself. Tilting the red
   pole toward the sky moves the view north, the blue pole moves it south.
   No hold-still steps: every gesture is a movement. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BallZWorldMotion=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const DEG=180/Math.PI;
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 const wrap=lng=>((lng+180)%360+360)%360-180;
 const finite=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 // World "up" seen from the ball (same math as the engine's invRotate([0,1,0])).
 function upFromQuat(q){
  if(!Array.isArray(q)||q.length!==4||!q.every(Number.isFinite))return null;
  const [w,x,y,z]=q,p=[-x,-y,-z],v=[0,1,0],t=cross(p,v).map(n=>n*2),c=cross(p,t);
  const u=v.map((a,i)=>a+w*t[i]+c[i]),n=Math.hypot(...u);
  return n>.5?u.map(a=>a/n):null;
 }
 // Twist speed around the vertical, in rad/s. Positive is counter-clockwise from above.
 function yawRate(g,up){return finite(g)&&finite(up)?g[0]*up[0]+g[1]*up[1]+g[2]*up[2]:0;}
 // Ball2's blue pole is +Y and its red pole is -Y. +1 means red points at the sky.
 function redPoleUp(up){return finite(up)?clamp(-up[1],-1,1):0;}

 const SPIN_DEFAULTS={
  gain:.75,          // globe degrees per degree of ball twist
  deadzone:.35,      // rad/s of twist ignored as hand wobble
  follow:.05,        // seconds for the globe to catch a pushing hand
  coast:1.6,         // seconds of glide at speed (heavy globe)
  settle:.6,         // seconds of glide when slow, so it comes to rest
  slow:120,          // deg/s where the globe starts to settle
  maxSpeed:900,      // deg/s
  flingSpeed:220,    // deg/s that counts as a real spin
  landSpeed:20,      // deg/s where a spin lands
  latScale:.62,      // red straight up shows about 56°N
  latFollow:.45,     // seconds to follow the tilt
  moving:.4,         // rad/s: only a moving ball changes latitude
  tickEvery:24,      // degrees between prize-wheel clicks while slowing
  tickBelow:260,     // deg/s below which clicks play
  twistSpeed:4.5,    // rad/s that counts as a deliberate twist
  twistAngle:1.1,    // radians of fast twist needed (about 63°)
  idleDrift:3,       // deg/s of gentle turning while waiting
  idleAfter:2.5      // seconds before the idle drift starts
 };

 class Spinner{
  constructor(options={}){this.config={...SPIN_DEFAULTS,...options};this.lng=wrap(options.lng??-30);this.lat=options.lat??20;this.reset();}
  reset(){this.v=0;this.peak=0;this.armed=false;this.travel=0;this.idle=0;this.input=0;this.inputAge=Infinity;this.latTarget=this.lat;this.twist=0;this.twistReady=false;}
  // Feed every ball sample. Keeps the strongest push since the last frame so
  // a short, sharp twist between two frames is never lost.
  push(g,up,dt){
   if(!finite(g)||!finite(up)||!Number.isFinite(dt)||dt<=0||dt>.1)return;
   const c=this.config,yaw=yawRate(g,up),speed=Math.hypot(...g);
   if(this.inputAge>0||Math.abs(yaw)>Math.abs(this.input))this.input=yaw;
   this.inputAge=0;
   if(speed>c.moving)this.latTarget=clamp(Math.asin(redPoleUp(up))*DEG*c.latScale,-62,62);
   // A deliberate twist: fast rotation around the vertical for long enough.
   if(Math.abs(yaw)>=c.twistSpeed)this.twist+=Math.abs(yaw)*dt;else this.twist=Math.max(0,this.twist-dt*4);
   if(this.twist>=c.twistAngle){this.twist=0;this.twistReady=true;}
  }
  takeTwist(){const t=this.twistReady;this.twistReady=false;return t;}
  // A mouse or keyboard spin (demo, or no ball connected).
  fling(direction=1,strength=1){
   const c=this.config,s=clamp(strength,.2,1.4)*(480+Math.random()*260);
   this.v=clamp(-Math.sign(direction||1)*s,-c.maxSpeed,c.maxSpeed);this.peak=Math.abs(this.v);this.armed=true;this.travel=0;this.idle=0;
  }
  // Advance one animation frame. Returns events for the game to react to.
  step(dt){
   const c=this.config,events=[];
   if(!Number.isFinite(dt)||dt<=0)return events;
   dt=Math.min(dt,.1);
   this.inputAge+=dt;
   const yaw=this.inputAge<.12?this.input:0;if(this.inputAge>0)this.input=0;
   const target=Math.abs(yaw)>c.deadzone?clamp(-yaw*DEG*c.gain,-c.maxSpeed,c.maxSpeed):0;
   const pushing=target!==0&&(Math.sign(target)!==Math.sign(this.v)||Math.abs(target)>Math.abs(this.v));
   if(pushing){this.v+=(target-this.v)*(1-Math.exp(-dt/c.follow));this.idle=0;}
   else{const tau=Math.abs(this.v)>c.slow?c.coast:c.settle;this.v*=Math.exp(-dt/tau);if(Math.abs(this.v)<.5)this.v=0;}
   const speed=Math.abs(this.v);
   if(speed>=c.flingSpeed&&!this.armed){this.armed=true;this.travel=0;events.push({type:'spin'});}
   if(this.armed)this.peak=Math.max(this.peak,speed);
   if(speed===0&&!pushing)this.idle+=dt;
   const drift=!this.armed&&this.idle>c.idleAfter?c.idleDrift*Math.min(1,(this.idle-c.idleAfter)/2):0;
   this.lng=wrap(this.lng+(this.v+drift)*dt);
   this.lat+=(this.latTarget-this.lat)*(1-Math.exp(-dt/c.latFollow));
   if(this.armed&&speed<c.tickBelow){this.travel+=speed*dt;while(this.travel>=c.tickEvery){this.travel-=c.tickEvery;events.push({type:'tick'});}}
   if(this.armed&&speed<c.landSpeed&&!pushing){
    // Land where the glide would have stopped.
    const lng=wrap(this.lng+this.v*c.settle),lat=this.lat,peak=this.peak;
    this.armed=false;this.peak=0;this.v=0;this.idle=0;
    events.push({type:'land',lat,lng,peak});
   }
   return events;
  }
  get speed(){return Math.abs(this.v);}
  get spinning(){return this.armed;}
  // Start again from a place, keeping the twist that started it.
  resume(lat,lng){this.lat=clamp(lat,-80,80);this.latTarget=clamp(lat,-62,62);this.lng=wrap(lng);this.v=0;this.peak=0;this.armed=false;this.travel=0;this.idle=0;this.twist=0;this.twistReady=false;}
 }

 // Zoomed-in Earth view: twist the ball to turn and look around. When the
 // hands are quiet the camera slowly circles, like a flyover.
 const LOOK_DEFAULTS={gain:1,deadzone:.25,orbit:4,orbitAfter:2.2,follow:.08};
 class Looker{
  constructor(options={}){this.config={...LOOK_DEFAULTS,...options};this.reset();}
  reset(){this.input=0;this.inputAge=Infinity;this.idle=0;this.rate=0;}
  push(g,up,dt){
   if(!finite(g)||!finite(up)||!Number.isFinite(dt)||dt<=0||dt>.1)return;
   this.input=yawRate(g,up);this.inputAge=0;
  }
  // Returns how many degrees the camera bearing should turn this frame.
  step(dt){
   const c=this.config;if(!Number.isFinite(dt)||dt<=0)return 0;dt=Math.min(dt,.1);
   this.inputAge+=dt;
   const yaw=this.inputAge<.12?this.input:0;
   // Twisting the ball clockwise (seen from above) turns the view clockwise.
   const target=Math.abs(yaw)>c.deadzone?-yaw*DEG*c.gain:0;
   if(target)this.idle=0;else this.idle+=dt;
   const orbit=this.idle>c.orbitAfter?c.orbit*Math.min(1,(this.idle-c.orbitAfter)/1.5):0;
   this.rate+=((target||orbit)-this.rate)*(1-Math.exp(-dt/c.follow));
   return this.rate*dt;
  }
 }

 // Google Earth on the web, opened at the same spot and camera angle.
 function googleEarthUrl(place){
  const v=place.view||{},zoom=v.zoom??15,pitch=clamp(v.pitch??60,0,80),bearing=((v.bearing??0)%360+360)%360;
  const range=Math.round(clamp(40000000/Math.pow(2,zoom),250,400000));
  const f=n=>Number(n).toFixed(5).replace(/0+$/,'').replace(/\.$/,'');
  return 'https://earth.google.com/web/@'+f(place.lat)+','+f(place.lng)+',0a,'+range+'d,35y,'+Math.round(bearing)+'h,'+Math.round(pitch)+'t,0r';
 }
 // Map zoom that makes the whole globe fill about 70% of the shorter side.
 function globeZoom(width,height){
  const m=Math.max(200,Math.min(width||800,height||600));
  return clamp(Math.log2(2*Math.PI*m*.36/512),.4,3);
 }
 // Open-Meteo weather codes, in kid words.
 function weatherWords(code,isDay=true){
  const c=Number(code);
  if(c===0)return isDay?['☀️','Sunny']:['🌙','Clear night'];
  if(c===1||c===2)return isDay?['⛅','Partly cloudy']:['☁️','Some clouds'];
  if(c===3)return ['☁️','Cloudy'];
  if(c===45||c===48)return ['🌫️','Foggy'];
  if(c>=51&&c<=57)return ['🌦️','Drizzle'];
  if(c>=61&&c<=67)return ['🌧️','Rainy'];
  if(c>=71&&c<=77)return ['❄️','Snowy'];
  if(c>=80&&c<=82)return ['🌦️','Showers'];
  if(c===85||c===86)return ['🌨️','Snow showers'];
  if(c>=95&&c<=99)return ['⛈️','Thunderstorm'];
  return ['🌍','Weather'];
 }
 return {Spinner,Looker,SPIN_DEFAULTS,LOOK_DEFAULTS,upFromQuat,yawRate,redPoleUp,wrap,googleEarthUrl,globeZoom,weatherWords};
});

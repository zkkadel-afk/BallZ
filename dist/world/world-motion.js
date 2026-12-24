/* Spin the World motion model. Pure math: no DOM, map or Bluetooth.
   Lean the ball to fly over the world, spin it like a top to turn. The view
   goes exactly where the hands send it: nothing coasts, lands or is random.
   No hold-still steps: every gesture is a movement. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BallZWorldMotion=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const DEG=180/Math.PI,RAD=Math.PI/180;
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
 // World direction of a body-fixed vector: q turns ball space into room space.
 function toRoom(q,v){
  const [w,x,y,z]=q,p=[x,y,z],t=cross(p,v).map(n=>n*2),c=cross(p,t);
  return v.map((a,i)=>a+w*t[i]+c[i]);
 }

 const FLY_DEFAULTS={
  deadzone:8,        // degrees of lean that still count as level
  full:38,           // degrees of lean for full speed
  spanPerSecond:.3,  // screen widths per second at full lean
  maxSpeed:42,       // never faster than this many degrees per second
  follow:.18,        // seconds for the flight to follow a lean
  stop:.11,          // levelling out stops sooner than leaning starts
  regrip:68,         // leaning past this is a new grip, not a direction
  calm:1.2,          // rad/s: calm enough to read a grip
  gripSeconds:.18,   // a short calm moment, never a hold-still step
  restRate:.035,     // rad/s: quieter than any hand, so the ball was put down
  restSeconds:1.3,
  turnDeadzone:.3,   // rad/s of twist ignored as hand wobble
  turnShare:.62,     // a motion is a spin when this much of it is around "up"
  busy:1.6,          // rad/s of twist that pauses flying: the hands are spinning
  maxLat:82
 };

 /* Free flight. Lean the ball and the view flies that way; level out and it
    stops exactly there. Spinning the ball like a top turns the view as far as
    the hands turned, with no coasting and no landing. From space the turn
    rolls the globe; closer in it looks around, all the way to 360 degrees.
    Directions are read in the room, from the grip the menus use (blue left,
    red right), so they stay right after the ball has been spun around. */
 class Flyer{
  constructor(options={}){this.config={...FLY_DEFAULTS,...options};this.lat=options.lat??20;this.lng=wrap(options.lng??-40);this.bearing=options.bearing??0;this.reset();}
  // Forget the hands (a new grip is read from the next calm moment). The view stays.
  reset(){this.level=null;this.forward=null;this.calm=0;this.rest=0;this.regripping=false;this.leanX=0;this.leanY=0;this.turn=0;this.vx=0;this.vy=0;this.sampleAge=Infinity;this.twistAge=Infinity;this.manual=null;this.manualTurn=0;this.travel=0;this.still=0;this.moved=false;this.rate=0;}
  get ready(){return !!this.level&&!!this.forward;}
  get speed(){return Math.hypot(this.vx,this.vy);}
  // Blue points left, so forward is a quarter turn clockwise from it.
  readForward(q){const b=toRoom(q,[0,1,0]),n=Math.hypot(b[0],b[2]);return Math.abs(b[1])<.55&&n>.5?[-b[2]/n,b[0]/n]:null;}
  push(g,q,dt){
   const up=upFromQuat(q);
   if(!finite(g)||!up||!Number.isFinite(dt)||dt<=0||dt>.1)return;
   const c=this.config,speed=Math.hypot(...g),yaw=yawRate(g,up);
   this.sampleAge=0;
   const spinning=Math.abs(yaw)>c.turnDeadzone&&Math.abs(yaw)>c.turnShare*speed;
   if(spinning)this.turn-=yaw*DEG*dt;
   if(spinning&&Math.abs(yaw)>c.busy)this.twistAge=0;else this.twistAge+=dt;
   this.calm=speed<c.calm?this.calm+dt:0;
   this.rest=speed<c.restRate?this.rest+dt:0;
   if(!this.level||!this.forward||this.regripping){
    this.leanX=this.leanY=0;
    if(this.calm>=c.gripSeconds){
     const f=this.readForward(q);
     if(f||this.forward){this.level=up;this.forward=f||this.forward;this.regripping=false;}
    }
    return;
   }
   const n=toRoom(q,this.level),angle=Math.acos(clamp(n[1],-1,1))*DEG;
   if(angle>c.regrip){this.regripping=true;this.calm=0;this.leanX=this.leanY=0;return;}
   // A ball that was put down is level by definition; a nearly level hand drifts into level.
   if(this.rest>c.restSeconds)this.ease(up,dt,.35);else if(angle<c.deadzone&&this.twistAge>.5)this.ease(up,dt,4);
   // Slow gyro heading drift: follow the grip while it still points about the same way.
   if(this.twistAge>1&&!spinning){const f=this.readForward(q);if(f&&f[0]*this.forward[0]+f[1]*this.forward[1]>.87){const k=1-Math.exp(-dt/7),x=this.forward[0]+(f[0]-this.forward[0])*k,z=this.forward[1]+(f[1]-this.forward[1])*k,m=Math.hypot(x,z);this.forward=[x/m,z/m];}}
   const m=Math.hypot(n[0],n[2]),u=clamp((angle-c.deadzone)/(c.full-c.deadzone),0,1),s=.3*u+.7*u*u;
   if(!s||m<1e-6){this.leanX=this.leanY=0;return;}
   const [fx,fz]=this.forward;
   this.leanX=(n[0]*-fz+n[2]*fx)/m*s;this.leanY=(n[0]*fx+n[2]*fz)/m*s;
  }
  ease(up,dt,tau){const k=1-Math.exp(-dt/tau),v=this.level.map((a,i)=>a+(up[i]-a)*k),m=Math.hypot(...v);this.level=v.map(a=>a/m);}
  // Keyboard flying: a direction (-1..1) and a turn rate in degrees per second.
  steer(x=0,y=0,turn=0){const m=Math.max(1,Math.hypot(x,y));this.manual=x||y?[x/m,y/m]:null;this.manualTurn=turn;}
  place(lat,lng,bearing=this.bearing){this.lat=clamp(lat,-85,85);this.lng=wrap(lng);this.bearing=wrap(bearing);this.vx=this.vy=0;this.turn=0;this.travel=0;this.moved=false;this.still=0;}
  // One animation frame. `span`: degrees across the screen. `space`: the whole
  // globe is in view. Returns 'stopped' once, when a real journey comes to rest.
  step(dt,span=360,space=true){
   const c=this.config;if(!Number.isFinite(dt)||dt<=0)return '';dt=Math.min(dt,.1);
   this.sampleAge+=dt;
   const live=this.sampleAge<.2&&this.twistAge>.25,tx=this.manual?this.manual[0]*.75:live?this.leanX:0,ty=this.manual?this.manual[1]*.75:live?this.leanY:0;
   const k=1-Math.exp(-dt/(Math.hypot(tx,ty)<this.speed?c.stop:c.follow));
   this.vx+=(tx-this.vx)*k;this.vy+=(ty-this.vy)*k;
   if(!tx&&!ty&&this.speed<.012)this.vx=this.vy=0;
   const turned=this.turn+this.manualTurn*dt;this.turn=0;this.rate=turned/dt;
   if(space)this.lng=wrap(this.lng+turned);else this.bearing=wrap(this.bearing+turned);
   const deg=Math.min(c.maxSpeed,span*c.spanPerSecond)*dt,b=space?0:this.bearing*RAD;
   const east=(this.vx*Math.cos(b)+this.vy*Math.sin(b))*deg,north=(-this.vx*Math.sin(b)+this.vy*Math.cos(b))*deg;
   this.lat=clamp(this.lat+north,-c.maxLat,c.maxLat);
   this.lng=wrap(this.lng+east/Math.max(.2,Math.cos(this.lat*RAD)));
   const moving=this.speed>.02||space&&Math.abs(this.rate)>12;
   this.travel+=Math.hypot(east,north)+(space?Math.abs(turned):0);
   if(moving){this.still=0;if(this.travel>Math.min(3,span*.03))this.moved=true;}else this.still+=dt;
   if(this.moved&&this.still>.4){this.moved=false;this.travel=0;return 'stopped';}
   return '';
  }
 }

 // Google Earth on the web, opened at the same spot and camera angle.
 function googleEarthUrl(place){
  const v=place.view||{},zoom=v.zoom??15,pitch=clamp(v.pitch??60,0,80),bearing=((v.bearing??0)%360+360)%360;
  const range=Math.round(clamp(40000000/Math.pow(2,zoom),250,400000));
  const f=n=>Number(n).toFixed(5).replace(/0+$/,'').replace(/\.$/,'');
  return 'https://earth.google.com/web/@'+f(place.lat)+','+f(place.lng)+',0a,'+range+'d,35y,'+Math.round(bearing)+'h,'+Math.round(pitch)+'t,0r';
 }
 // Degrees of longitude across the screen at the equator for a map zoom.
 function viewSpan(zoom,width){return 360*Math.max(200,width||800)/(512*Math.pow(2,zoom));}
 // A famous place can be visited when the middle of the view is about this
 // close to its pin: a few percent of the view, at most 8 degrees from space.
 function pinRadius(zoom,width){return clamp(viewSpan(zoom,width)*.07,.002,8);}
 // Zoom steps for the ball: tap red = closer, tap blue = farther.
 const ZOOM={step:2,max:17.5};
 function nextZoom(zoom,dir,base){return clamp((Number.isFinite(zoom)?zoom:base)+Math.sign(dir)*ZOOM.step,base,ZOOM.max);}
 // Kid words for how close you are.
 function zoomLevel(zoom,base){const d=zoom-base;return d<1.5?'space':d<5?'country':d<9.5?'city':'street';}
 // Map zoom that makes the whole globe fill about 80% of the shorter side.
 function globeZoom(width,height){
  const m=Math.max(200,Math.min(width||800,height||600));
  return clamp(Math.log2(2*Math.PI*m*.41/512),.4,3);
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
 return {Flyer,FLY_DEFAULTS,ZOOM,upFromQuat,yawRate,wrap,googleEarthUrl,globeZoom,weatherWords,viewSpan,pinRadius,nextZoom,zoomLevel};
});

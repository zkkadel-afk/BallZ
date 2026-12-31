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
  idleDrift:0,       // deg/s of turning by itself while waiting (off: the spot you stopped on stays put)
  idleAfter:2.5,     // seconds before any idle drift would start
  absoluteScale:.35, // zoom scale below which the view counts as zoomed in
  glideRate:0,       // degrees/s of north-south glide at full tilt (times the zoom scale); off: green tap and toss step north/south instead
  nudgeTime:.28,     // seconds a north/south step takes to glide into place
  glideDeadzone:.25, // tilt (red-pole height) ignored as a natural grip
  glideHold:.6,      // seconds a tilt keeps gliding after the last tilting motion
  tiltMin:.15,       // seconds of steady tilting before it glides, so a tap never slides the view
  tiltShare:.6       // a motion counts as tilting (not twisting) below this share of twist
 };

 class Spinner{
  constructor(options={}){this.config={...SPIN_DEFAULTS,...options};this.lng=wrap(options.lng??-30);this.lat=options.lat??20;this.scale=1;this.reset();}
  reset(){this.v=0;this.peak=0;this.armed=false;this.travel=0;this.idle=0;this.input=0;this.inputAge=Infinity;this.latTarget=this.lat;this.twist=0;this.twistReady=false;this.tilt=0;this.tiltAge=Infinity;this.pushAge=Infinity;this.latGoal=null;}
  // How far the globe moves for the same spin. 1 = whole globe (space view);
  // the game halves it for every zoom level, so up close a spin is a street.
  setScale(scale){this.scale=Number.isFinite(scale)?clamp(scale,1e-7,1):1;}
  get zoomedIn(){return this.scale<this.config.absoluteScale;}
  // Longitude degrees shrink toward the poles; up close, keep a spin the same length on the ground.
  stretch(){return 1+(1/Math.max(.2,Math.cos(this.lat*RAD))-1)*(1-this.scale);}
  // Feed every ball sample. Keeps the strongest push since the last frame so
  // a short, sharp twist between two frames is never lost.
  push(g,up,dt){
   if(!finite(g)||!finite(up)||!Number.isFinite(dt)||dt<=0||dt>.1)return;
   const c=this.config,yaw=yawRate(g,up),speed=Math.hypot(...g);
   if(this.inputAge>0||Math.abs(yaw)>Math.abs(this.input))this.input=yaw;
   this.inputAge=0;
   this.tilt=redPoleUp(up);
   // A sustained twist (not the jolt of a tap) marks the hands as busy spinning.
   if(Math.abs(yaw)>1.5){this.twistRun=(this.twistRun||0)+dt;if(this.twistRun>.06)this.pushAge=0;}else this.twistRun=0;
   // Tilting the ball for a moment glides north/south; a tap is too short to count,
   // and a twist (spinning like a top) stops any glide.
   if(speed>c.moving&&Math.abs(yaw)<c.tiltShare*speed){this.tiltRun=(this.tiltRun||0)+dt;if(this.tiltRun>=c.tiltMin)this.tiltAge=0;}
   else{this.tiltRun=0;if(speed>c.moving)this.tiltAge=Infinity;}
   // A deliberate twist: fast rotation around the vertical for long enough.
   if(Math.abs(yaw)>=c.twistSpeed)this.twist+=Math.abs(yaw)*dt;else this.twist=Math.max(0,this.twist-dt*4);
   if(this.twist>=c.twistAngle){this.twist=0;this.twistReady=true;}
  }
  // One step north (+) or south (-) in degrees: green tap and toss. The view glides there.
  nudge(deg){if(!Number.isFinite(deg)||!deg)return;this.latGoal=clamp((this.latGoal??this.lat)+deg,-85,85);this.latSnap=Math.abs(this.latGoal-this.lat)*.002;}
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
   this.inputAge+=dt;this.tiltAge+=dt;this.pushAge+=dt;
   const yaw=this.inputAge<.12?this.input:0;if(this.inputAge>0)this.input=0;
   const target=Math.abs(yaw)>c.deadzone?clamp(-yaw*DEG*c.gain,-c.maxSpeed,c.maxSpeed):0;
   const pushing=target!==0&&(Math.sign(target)!==Math.sign(this.v)||Math.abs(target)>Math.abs(this.v));
   if(pushing){this.v+=(target-this.v)*(1-Math.exp(-dt/c.follow));this.idle=0;}
   else{const tau=Math.abs(this.v)>c.slow?c.coast:c.settle;this.v*=Math.exp(-dt/tau);if(Math.abs(this.v)<.5)this.v=0;}
   const speed=Math.abs(this.v);
   if(speed>=c.flingSpeed&&!this.armed){this.armed=true;this.travel=0;events.push({type:'spin'});}
   if(this.armed)this.peak=Math.max(this.peak,speed);
   if(speed===0&&!pushing)this.idle+=dt;
   const drift=!this.armed&&!this.zoomedIn&&this.idle>c.idleAfter?c.idleDrift*Math.min(1,(this.idle-c.idleAfter)/2):0;
   this.lng=wrap(this.lng+(this.v+drift)*dt*this.scale*this.stretch());
   {
    // Tilting glides north (red up) or south (blue up), smaller the closer you are.
    const t=Math.abs(this.tilt);
    if(this.tiltAge<c.glideHold&&t>c.glideDeadzone)this.lat=clamp(this.lat+Math.sign(this.tilt)*(t-c.glideDeadzone)/(1-c.glideDeadzone)*c.glideRate*this.scale*dt,-85,85);
    if(this.latGoal!=null){
     const d=this.latGoal-this.lat;
     if(Math.abs(d)<=Math.max(1e-9,this.latSnap||0)){this.lat=this.latGoal;this.latGoal=null;}else this.lat+=d*(1-Math.exp(-dt/c.nudgeTime));
    }
    this.latTarget=clamp(this.lat,-62,62);
   }
   if(this.armed&&speed<c.tickBelow){this.travel+=speed*dt;while(this.travel>=c.tickEvery){this.travel-=c.tickEvery;events.push({type:'tick'});}}
   if(this.armed&&speed<c.landSpeed&&!pushing){
    // Land exactly where the view stops (the spot under the middle of the screen).
    const lng=this.lng,lat=this.lat,peak=this.peak;
    this.armed=false;this.peak=0;this.v=0;this.idle=0;
    events.push({type:'land',lat,lng,peak});
   }
   return events;
  }
  // Where a spin will come to rest if nobody touches the ball again, so the
  // game can fetch that spot's photos before it gets there.
  predictStop(){
   const c=this.config,s=Math.abs(this.v);
   if(!this.armed||s<c.landSpeed)return {lat:this.lat,lng:this.lng};
   const deg=(s>c.slow?c.coast*(s-c.slow)+c.settle*(c.slow-c.landSpeed):c.settle*(s-c.landSpeed))*Math.sign(this.v);
   return {lat:this.lat,lng:wrap(this.lng+deg*this.scale*this.stretch())};
  }
  get speed(){return Math.abs(this.v);}
  // Seconds since the hand last twisted the ball (gates taps and shakes while spinning).
  get handQuietFor(){return this.pushAge;}
  get spinning(){return this.armed;}
  // Start again from a place, keeping the twist that started it.
  resume(lat,lng){this.lat=clamp(lat,-85,85);this.latTarget=clamp(lat,-62,62);this.lng=wrap(lng);this.v=0;this.peak=0;this.armed=false;this.travel=0;this.idle=0;this.twist=0;this.twistReady=false;this.tiltAge=Infinity;this.latGoal=null;}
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
 // Spin scale for a map zoom: 1 at the space view, half for every level closer.
 function spinScale(zoom,base){return Number.isFinite(zoom)&&Number.isFinite(base)?Math.pow(2,-Math.max(0,zoom-base)):1;}
 // Degrees of longitude across the screen at the equator for a map zoom.
 function viewSpan(zoom,width){return 360*Math.max(200,width||800)/(512*Math.pow(2,zoom));}
 // A famous place counts as "landed on" only when it is right under the pin:
 // about 18 screen pixels, at most 2.5° from space and about 90 m up close.
 function landmarkRadius(zoom){return clamp(18*360/(512*Math.pow(2,zoom)),.0008,2.5);}
 // Zoom steps for the ball: tap red = closer, tap blue = farther.
 const ZOOM={step:2,max:17.5};
 function nextZoom(zoom,dir,base){return clamp((Number.isFinite(zoom)?zoom:base)+Math.sign(dir)*ZOOM.step,base,ZOOM.max);}
 // Web-map tiles (z/x/y) covering cols x rows around a spot, nearest first.
 function tilesAround(lat,lng,z,cols,rows){
  z=Math.max(0,Math.round(z));const n=1<<z,out=[];
  const la=clamp(lat,-85.05,85.05)*RAD,fx=(wrap(lng)+180)/360*n,fy=(1-Math.log(Math.tan(la)+1/Math.cos(la))/Math.PI)/2*n;
  const cx=Math.floor(fx),cy=Math.floor(fy),hx=Math.floor(Math.min(cols,n)/2),hy=Math.floor(Math.min(rows,n)/2);
  for(let dy=-hy;dy<=hy;dy++){const y=cy+dy;if(y<0||y>=n)continue;
   for(let dx=-hx;dx<=hx;dx++)out.push({z,x:((cx+dx)%n+n)%n,y,d:dx*dx+dy*dy});}
  const seen=new Set();
  return out.sort((a,b)=>a.d-b.d).filter(t=>{const k=t.x+'/'+t.y;if(seen.has(k))return false;seen.add(k);return true;}).map(({z,x,y})=>({z,x,y}));
 }
 // Esri has no close-up photo for some places (jungles, deserts, remote hills):
 // it answers 404 there. Try the tile itself, then its parents (zoomed out one
 // level at a time) and stretch the part of the parent that covers this tile.
 // `missing` holds tiles already known to be missing, so their children skip
 // straight past them (a missing tile's children are missing too).
 const tileKey=(z,x,y)=>z+'/'+x+'/'+y;
 function tileFallback(z,x,y,missing,back=8){
  let start=0;
  for(let d=1;d<=back&&z-d>=0;d++)if(missing?.has(tileKey(z-d,x>>d,y>>d)))start=d+1;
  const out=[];for(let d=start;d<=back&&z-d>=0;d++)out.push({z:z-d,x:x>>d,y:y>>d,d});
  return out;
 }
 // The square of a parent tile (`d` levels up) that covers tile x,y, in pixels.
 function tileCrop(x,y,d,size=256){
  const s=Math.max(1,size/(1<<d)),m=(1<<d)-1;
  return {sx:(x&m)*s,sy:(y&m)*s,s};
 }
 // Room the camera should keep above the ground, in metres: about 200 screen
 // pixels at this zoom (MapLibre's world is 512 pixels wide at zoom 0).
 function cameraRoom(zoom,lat){return 200*40075016.7*Math.cos(clamp(lat||0,-85,85)*RAD)/(512*Math.pow(2,zoom||0));}
 // Metres along the ground between two nearby points.
 function groundMetres(lat1,lng1,lat2,lng2){const k=111320,dx=(lng2-lng1)*k*Math.cos((lat1+lat2)/2*RAD),dy=(lat2-lat1)*k;return Math.hypot(dx,dy);}
 // Camera height above sea level: it sits `metres` back from the middle of the
 // screen, tilted `pitch` degrees, above a middle point at height `base`.
 function cameraAltitude(base,metres,pitch){const p=clamp(pitch,0,89)*RAD;return p<.05?Infinity:base+metres/Math.tan(p);}
 // How many degrees less to tilt: grows fast while the camera is too close to
 // (or inside) a hill, shrinks slowly once it has twice the room it needs.
 function nextLift(lift,clear,room,dt,max=50){
  if(!(room>0)||!Number.isFinite(clear))return lift;
  if(clear<room)return Math.min(max,lift+clamp((room-clear)/room,.25,2)*90*dt);
  if(clear>room*2)return Math.max(0,lift-12*dt);
  return lift;
 }
 // Kid words for how close you are.
 function zoomLevel(zoom,base){const d=zoom-base;return d<1.5?'space':d<5?'country':d<9.5?'city':'street';}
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
 return {Spinner,Looker,SPIN_DEFAULTS,LOOK_DEFAULTS,ZOOM,upFromQuat,yawRate,redPoleUp,wrap,googleEarthUrl,globeZoom,weatherWords,spinScale,viewSpan,landmarkRadius,nextZoom,zoomLevel,tilesAround,tileKey,tileFallback,tileCrop,cameraRoom,nextLift,groundMetres,cameraAltitude};
});

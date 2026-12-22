/* BallZ Putt Club: deterministic rolling and shot previews. */
(function(root){
 const W=640,H=420,R=8,EDGE=30,FRICTION=170,MAX_SPEED=480,CUP=14;
 const limit=(n,a,b)=>Math.max(a,Math.min(b,n)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const rect=(x,y,w,h)=>({x,y,w,h});
 const courses=[
 {name:'First Tee',theme:'meadow',par:2,tee:[108,210],cup:[510,210],walls:[],sand:[],water:[]},
 {name:'The Bunker',theme:'desert',par:3,tee:[95,300],cup:[545,112],walls:[],sand:[rect(275,142,150,115)],water:[]},
 {name:'Bank Shot',theme:'meadow',par:3,tee:[100,210],cup:[540,210],walls:[rect(292,100,50,220)],sand:[],water:[]},
 {name:'Lily Lagoon',theme:'lagoon',par:3,tee:[105,302],cup:[540,105],walls:[],sand:[],water:[rect(258,135,155,142)]},
 {name:'Dogleg',theme:'sunset',par:3,tee:[116,105],cup:[525,312],walls:[rect(264,30,50,240)],sand:[],water:[]},
 {name:'The Gates',theme:'meadow',par:3,tee:[100,210],cup:[540,210],walls:[rect(242,30,34,140),rect(242,258,34,132),rect(398,30,34,140),rect(398,258,34,132)],sand:[rect(290,175,94,70)],water:[]},
 {name:'Island Run',theme:'lagoon',par:4,tee:[100,208],cup:[536,209],walls:[],sand:[],water:[rect(210,30,238,138),rect(210,252,238,138)]},
 {name:'Golden Hour',theme:'desert',par:4,tee:[105,330],cup:[535,87],walls:[rect(170,100,36,136),rect(375,185,42,205)],sand:[rect(265,90,112,86)],water:[]},
 {name:'The Finish',theme:'sunset',par:4,tee:[95,210],cup:[545,210],walls:[rect(245,30,36,230),rect(405,160,36,230)],sand:[rect(300,175,85,70)],water:[]},
 {name:'Canyon Cut',theme:'desert',par:3,tee:[95,100],cup:[542,320],walls:[rect(250,75,33,222),rect(386,145,33,245)],sand:[rect(320,50,70,80)],water:[]},
 {name:'Palm Passage',theme:'lagoon',par:4,tee:[102,318],cup:[540,91],walls:[rect(180,30,30,200),rect(430,180,30,210)],sand:[rect(268,290,94,70)],water:[rect(297,120,90,135)]},
 {name:'Night Shift',theme:'night',par:4,tee:[105,210],cup:[535,210],walls:[rect(208,30,32,140),rect(208,245,32,145),rect(400,30,32,140),rect(400,245,32,145)],sand:[],water:[rect(290,205,65,185)]}
 ];
 function courseAt(index,variant=0,difficulty='relaxed'){const c=courses[index%courses.length];const flipX=variant%2===1,flipY=Math.floor(variant/2)%2===1;
  const point=p=>({x:flipX?W-p[0]:p[0],y:flipY?H-p[1]:p[1]});
  const obstacle=o=>({...o,x:flipX?W-o.x-o.w:o.x,y:flipY?H-o.y-o.h:o.y});
  return {...c,cupRadius:difficulty==='expert'?10:difficulty==='club'?12:CUP,cupSpeed:difficulty==='expert'?100:difficulty==='club'?135:165,tee:point(c.tee),cup:point(c.cup),walls:c.walls.map(obstacle),sand:c.sand.map(obstacle),water:c.water.map(obstacle)};
 }
 const contains=(r,b)=>b.x>=r.x&&b.x<=r.x+r.w&&b.y>=r.y&&b.y<=r.y+r.h;
 function suggestedPower(d){return limit(Math.sqrt(Math.max(d,1)*2*FRICTION)/MAX_SPEED*100,10,100)}
 function newBall(c){return {...c.tee,vx:0,vy:0}}
 function resetShot(ball){
  Object.assign(ball,{_time:0,_closePace:null,_ride:null,routeFeature:null,mechanism:null,_lip:null,_passed:false,_pads:new Set(),rim:false,lipOut:false,banks:0,looped:false,boosted:false,loopT:null,h:ball.upper||ball.station!=null?ball.h:undefined});
 }
 function putt(ball,angle,power){resetShot(ball);const v=MAX_SPEED*limit(power,4,100)/100;ball.vx=Math.cos(angle)*v;ball.vy=Math.sin(angle)*v}
 function wallCollision(b,w){
  const cx=limit(b.x,w.x,w.x+w.w),cy=limit(b.y,w.y,w.y+w.h),dx=b.x-cx,dy=b.y-cy,len=Math.hypot(dx,dy);
  if(len>=R)return false;let nx,ny,offset;
  if(len>1e-6){nx=dx/len;ny=dy/len;offset=R-len;}
  else {const q=[[b.x-w.x,-1,0],[w.x+w.w-b.x,1,0],[b.y-w.y,0,-1],[w.y+w.h-b.y,0,1]].sort((a,b)=>a[0]-b[0])[0];nx=q[1];ny=q[2];offset=q[0]+R;}
  b.x+=nx*(offset+.01);b.y+=ny*(offset+.01);const dot=b.vx*nx+b.vy*ny;if(dot<0){b.vx-=1.74*dot*nx;b.vy-=1.74*dot*ny}return true;
 }
 // Tour and its guide share an integer number of fixed simulation steps.
 const STEP=1/180,rails=new WeakMap();
 function railSamples(c){
  if(!rails.has(c))rails.set(c,Array.from({length:281},(_,i)=>c.lane(40+i*2)));
  return rails.get(c);
 }
 function reflect(b,nx,ny,depth,elasticity){
  b.x+=nx*(depth+.001);b.y+=ny*(depth+.001);
  const v=b.vx*nx+b.vy*ny;
  if(v>=0)return;
  b.vx-=(1+elasticity)*v*nx;b.vy-=(1+elasticity)*v*ny;
  if(v < -12)b.banks++;
 }
 function banks(b,c){
  if(b.x<40+R)reflect(b,1,0,40+R-b.x,.78);
  if(b.x>600-R)reflect(b,-1,0,b.x-600+R,.78);
  // Closest contact on either curved rail, including round inside corners.
  const samples=railSamples(c),index=Math.floor((b.x-40)/2);
  for(const side of ['lo','hi']){
   let best=R*R,nx,ny;
   for(let i=Math.max(0,index-4);i<=Math.min(index+4,279);i++){
    const y=samples[i][side],dy=samples[i+1][side]-y;
    const dx0=b.x-40-i*2,dy0=b.y-y,t=limit((2*dx0+dy*dy0)/(4+dy*dy),0,1);
    const dx=dx0-2*t,delta=dy0-dy*t,q=dx*dx+delta*delta;
    if(q<best){best=q;nx=dx;ny=delta;}
   }
   if(best<R*R&&best>0){
    const d=Math.sqrt(best);
    reflect(b,nx/d,ny/d,R-d,.81);
   }
  }
  for(const p of c.bumpers){
   const d=dist(b,p);
   if(d<p.r+R&&d>0)reflect(b,(b.x-p.x)/d,(b.y-p.y)/d,p.r+R-d,.94);
  }
 }
 function inside(b,p){return ((b.x-p.x)/p.rx)**2+((b.y-p.y)/p.ry)**2<=1}
 function cupContact(b,c,speed){
  const r=c.cupRadius||CUP,d=dist(b,c.cup);
  if(d>r+2)b._passed=false;
  if(d>r||b._passed)return;
  const dx=b.x-c.cup.x,dy=b.y-c.cup.y;
  // Fraction of the cup radius missed by the projected shot line.
  const cross=dx*b.vy-dy*b.vx,offset=limit(Math.abs(cross)/(r*Math.max(speed,.001)),0,1);
  // Short putts must enter the cup at a soft pace. A firm tap can run
  // across the hole rather than dropping simply because it started close.
  // Stored at launch so neither a long approach nor preview changes mid-shot.
  const threshold=(c.cupSpeed||165)*(1-.65*offset**2)*(b._closePace??1);
  if(speed<=threshold){
   b.x=c.cup.x;b.y=c.cup.y;b.vx=b.vy=0;return 'hole';
  }
  b._passed=true;
  if(offset<.25||speed>threshold+175)return; // A hot, straight shot skips over.
  const sign=Math.sign(cross),sweep=sign*(1.05+2.2*(1-offset)+.6*threshold/speed);
  b._lip={a:Math.atan2(dy,dx),sweep,duration:Math.abs(sweep)*r/(speed*.63),time:0,speed:speed*.46};
 }
 function rimStep(b,c){
  const l=b._lip,t=Math.min(1,(l.time+=STEP)/l.duration),a=l.a+l.sweep*t;
  const x=Math.cos(a),y=Math.sin(a),r=(c.cupRadius||CUP)-1.5*Math.sin(Math.PI*t);
  b.x=c.cup.x+r*x;b.y=c.cup.y+r*y;
  const v=l.speed*Math.sign(l.sweep);
  b.vx=-y*v;b.vy=x*v;
  if(t===1){
   b.vx+=x*l.speed*.23;b.vy+=y*l.speed*.23;
   b.rim=b.lipOut=true;b._lip=null;
  }
 }
 function loopStep(b,c){
  // Run slower at the crown. The guide carries a soft shot through the loop.
  const t=b.loopT,rate=(1-.32*Math.sin(Math.PI*t)**2)/b._duration;
  b.loopT=Math.min(1,t+STEP*rate);
  const p=c.loopPoint(b.loopT),oldX=b.x,oldY=b.y;
  b.x=p.x;b.y=p.y+b._offset*Math.max(0,1-3*b.loopT)**2;b.h=p.h;
  b.vx=(b.x-oldX)/STEP;b.vy=(b.y-oldY)/STEP;
  if(b.loopT===1){
   b.h=undefined;b.loopT=null;b.looped=true;
   b.vx=b._exitSpeed;b.vy=0;
  }
 }
 function deckStep(b,c){
  const d=c.deck;
  if(b.fall){
   const a=b.fall,t=Math.min(1,(a.elapsed+=STEP)/a.duration);
   b.x=a.x+a.dx*t;b.y=a.y+a.dy*t;
   b.h=d.h+(c.height(b.x)-d.h)*t*t;
   if(t===1){
     b.h=undefined;b.fall=null;b.upper=false;b.routeFeature='Upper green drop';
     b.vx=a.vx;b.vy=a.vy;
     // Resolve contact with the lower course on the next fixed step.
   }
   return;
  }
  const speed=Math.hypot(b.vx,b.vy),k=Math.max(0,speed-FRICTION*STEP)/(speed||1);
  b.x+=b.vx*(1+k)*STEP*.5;b.y+=b.vy*(1+k)*STEP*.5;
  b.vx*=k;b.vy*=k;
  if(b.x<48)reflect(b,1,0,48-b.x,.78);
  const center=d.center(b.x),w=d.half(b.x)-R;
  for(const side of [-1,1]){
    const depth=(b.y-center)*side-w;
    if(depth<=0)continue;
    const slope=(d.center(b.x+1)-d.center(b.x-1)+side*(d.half(b.x+1)-d.half(b.x-1)))/2;
    const len=Math.hypot(1,slope);
    reflect(b,side*slope/len,-side/len,depth/len,.79);
  }
  const drop=Math.hypot(b.x-d.slot,b.y-d.y)<=d.r;
  if(drop||b.x>=d.end){
    const duration=Math.sqrt(2*(d.h-c.height(b.x))/980);
    const dx=drop?0:Math.min(64,b.vx*duration*.58);
    const l=c.lane(b.x+dx);
    const destY=limit(b.y+(drop?0:b.vy*duration*.47),l.lo+11,l.hi-11);
    b.fall={elapsed:0,x:b.x,y:b.y,duration,dx,dy:destY-b.y,
      vx:b.vx*(drop?.48:.77),vy:b.vy*(drop?.48:.68)};
    b.vx=b.vy=0;
    return;
  }
  if(speed<1){b.vx=b.vy=0;return 'stop'}
 }
 function tourStep(b,c){
  if(c.clover||c.surface)b.clock=(b.clock||0)+STEP;
  if(c.surface){
    if(b._lip){const result=rimStep(b,c),p=c.surface.locate(b.x,b.y,c.surface.idx(b));if(p){b.station=p.s;b.h=p.h}return result}
    const result=c.surface.advance(b,STEP,FRICTION,cupContact,reflect);
    if(result==='hole'){b.station=c.surface.pin;b.h=c.surface.point(c.surface.pin,0).h}
    return result;
  }
  if(b.upper&&c.deck)return deckStep(b,c);
  if(c.ride&&c.ride(b,STEP))return;
  if(b.loopT!=null)return loopStep(b,c);
  if(b._lip)return rimStep(b,c);
  const x=b.x,y=b.y;
  const sand=c.sand.some(p=>inside(b,p)),drag=FRICTION*(sand?2.2:1);
  const slope=(c.height(x+1)-c.height(x-1))*.5;
  // Rolling sphere on a grade. The static drag threshold prevents creeping.
  b.vx-=340*slope/(1+slope*slope)*STEP;
  // Slight bowl around the cup helps soft approaches. Never pull a lip-out
  // back into the hole or change the line of an overpowered shot.
  if(!b._passed&&c.difficulty!=='expert'){
   const d=dist(b,c.cup),r=c.cupRadius||CUP;
   if(d>r&&d<r+18){
    const force=(c.difficulty==='relaxed'?110:54)*(1-(d-r)/18)*(b._closePace==null?1:limit((b._closePace-.44)/.56,.18,1))*
     limit(1-(Math.hypot(b.vx,b.vy)-48)/82,0,1);
    b.vx+=(c.cup.x-x)*force*STEP/d;b.vy+=(c.cup.y-y)*force*STEP/d;
   }
  }
  const speed=Math.hypot(b.vx,b.vy),next=Math.max(0,speed-drag*STEP);
  const k=next/Math.max(speed,.001);
  b.x+=b.vx*(1+k)*STEP*.5;b.y+=b.vy*(1+k)*STEP*.5;
  b.vx*=k;b.vy*=k;
  if(c.loop&&!b.looped&&x<=c.loop.x-36&&b.x>c.loop.x-36&&Math.abs(b.y-c.loop.y)<=15){
   b._offset=b.y-c.loop.y;b._duration=360/limit(next,315,450);
   b._exitSpeed=limit(next*.81,275,360);b.loopT=0;
   return loopStep(b,c);
  }
  if(c.deflect)c.deflect(b,STEP);
  banks(b,c);
  if(c.water.some(p=>inside(b,p))){
   const bridge=c.bridge,across=bridge&&b.x>=bridge.x1&&b.x<=bridge.x2&&Math.abs(b.y-(bridge.y+(b.x-bridge.x)*bridge.slope))<=bridge.half;
   if(!across){b.vx=b.vy=0;return 'water'}
  }
  const hit=cupContact(b,c,Math.hypot(b.vx,b.vy));
  if(hit||b._lip)return hit;
  for(const p of c.boosts){
   if(!b._pads.has(p)&&dist(b,p)<=p.r&&b.vx>=0){
    b._pads.add(p);b.boosted=true;b.vx=limit(b.vx+118,245,MAX_SPEED);b.vy*=.75;
   }
  }
  if(Math.hypot(b.vx,b.vy)<1){
   // A nearly stationary ball whose center is just beyond the cut lip
   // settles in under gravity. Explicit lip-outs and hot misses still stop.
   // Limit capture to the tiny support-loss margin, not the whole ball.
   const radius=c.cupRadius||CUP,d=dist(b,c.cup);
   if(!b._passed&&!b.lipOut&&!b.rim&&d<=radius+2.2){b.x=c.cup.x;b.y=c.cup.y;b.vx=b.vy=0;return 'hole'}
   b.vx=b.vy=0;return 'stop'
  }
 }
 function tourTick(b,c,dt){
  if(b._closePace==null){
   const distance=c.surface?.distance(b)??dist(b,c.cup);
   // Blend back into the untouched approach/drive model across the short
   // putt band, with the greatest speed sensitivity at the lip.
   b._closePace=b.upper?1:limit(.44+.56*(distance-14)/78,.44,1);
  }
  const previous=b.banks;
  b._time+=limit(dt,0,.09);
  while(b._time+1e-12>=STEP){
   b._time-=STEP;
   const result=tourStep(b,c);
   if(result)return result;
  }
  return b.banks!==previous?'bounce':'roll';
 }
 function tick(b,c,dt){
  if(c.tour){if(b._time==null)resetShot(b);return tourTick(b,c,dt)}
  const speed=Math.hypot(b.vx,b.vy);if(speed<1){b.vx=b.vy=0;return dist(b,c.cup)<(c.cupRadius||CUP)?'hole':'stop';}
  dt=Math.min(.09,Math.max(0,dt));const step=1/180;let bounced=false;
  for(let t=0;t<dt;){const d=Math.min(step,dt-t);t+=d;b.x+=b.vx*d;b.y+=b.vy*d;
   if(dist(b,c.cup)<(c.cupRadius||CUP)&&Math.hypot(b.vx,b.vy)<(c.cupSpeed||165)){b.x=c.cup.x;b.y=c.cup.y;b.vx=b.vy=0;return 'hole'}
   if(c.water.some(w=>contains(w,b))){b.vx=b.vy=0;return 'water'}
   if(b.x<EDGE+R||b.x>W-EDGE-R){b.x=limit(b.x,EDGE+R,W-EDGE-R);b.vx*=-.78;bounced=true}
   if(b.y<EDGE+R||b.y>H-EDGE-R){b.y=limit(b.y,EDGE+R,H-EDGE-R);b.vy*=-.78;bounced=true}
   for(const w of c.walls)if(wallCollision(b,w))bounced=true;
   const s=Math.hypot(b.vx,b.vy),f=c.sand.some(w=>contains(w,b))?FRICTION*2.35:FRICTION,k=Math.max(0,s-f*d)/Math.max(s,.001);b.vx*=k;b.vy*=k;
   if(Math.hypot(b.vx,b.vy)<1){b.vx=b.vy=0;if(dist(b,c.cup)<(c.cupRadius||CUP)){b.x=c.cup.x;b.y=c.cup.y;return 'hole'}return 'stop'}
  }
  return bounced?'bounce':'roll';
 }
 function preview(b,c,angle,power){const p={...b,vx:0,vy:0},points=[{x:p.x,y:p.y,h:p.h}];putt(p,angle,power);let result='roll';for(let i=0;i<(c.tour?480:210);i++){result=tick(p,c,1/48);if(i%5===0||['hole','stop','water'].includes(result))points.push(p.h==null?{x:p.x,y:p.y}:{x:p.x,y:p.y,h:p.h});if(['hole','stop','water'].includes(result))break;}return points}
 function rank(strokes,par){const delta=strokes-par;return strokes===1?'Hole in one!':delta<=-2?'Eagle!':delta===-1?'Birdie!':delta===0?'Par':delta===1?'Bogey':delta===2?'Double bogey':'Hole complete'}
 function courseIndex(hole,length,variant,difficulty){if(difficulty==='relaxed')return (hole+(length===3?3*(variant%4):0))%courses.length;return (1+hole+(length===3?3*(variant%4):0))%courses.length;}
 const api={W,H,R,EDGE,CUP,courses,courseAt,courseIndex,newBall,putt,tick,preview,suggestedPower,rank,dist,limit};root.BallZGolf=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);

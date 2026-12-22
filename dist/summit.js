// A ribbon of connected triangular faces. Each station has a local right vector.
// Only adjacent faces can accept a moving ball, even at a grade-separated crossing.
(function(root){
'use strict';
const pi=Math.PI,cos=Math.cos,sin=Math.sin,hyp=Math.hypot,clamp=(x,l,r)=>Math.min(r,Math.max(l,x));
function ease(a,b,s){const t=clamp((s-a)/(b-a),0,1);return t*t*(3-2*t)}
function build(c,n){
 const hair=n===5,oak=n===11,bridge=n===13;
 const road=[];let x=40,y=hair?95:oak?210:205,heading=0,length=0;
 function add(l,r=0){
   const dx=cos(heading),dy=sin(heading),a=heading;
   const u=x,v=y;
   road.push({end:length+l,start:length,sample(d){
     const t=r?d/r:0;
     const f=r?r*sin(t):d,k=r?r*(1-cos(t)):0;
     return {x:u+dx*f-dy*k,y:v+dy*f+dx*k,tx:cos(a+t),ty:sin(a+t)};
   }});
   const q=road.at(-1).sample(l);x=q.x;y=q.y;heading+=r?l/r:0;length+=l;
 }
 if(hair){add(420);add(pi*115,115);add(420)}
 if(oak)add(560);
 if(bridge){add(405);add(pi*80,80);add(56);add(pi*85/2,85);add(244)}
 function frame(s){
   s=clamp(s,0,length);
   const seg=road.find(p=>p.end>=s)||road.at(-1),a=seg.sample(s-seg.start);
   a.w=hair?48+12*cos(s*.013)**2:oak?65+80*sin(pi*s/length)**2:36+8*cos(.014*s)**2;
   return a;
 }
 const pin=length-(hair?67:oak?76:49);
 function point(s,u){
   const a=frame(s),v=u*a.w;
   let z;
   if(hair){
     const bank=ease(310,486,s)*(1-ease(712,905,s));
     z=158*(1-ease(45,1025,s))+bank*18*(1-u)**2/4;
   }else if(oak){
     const amp=ease(15,170,s)*(1-ease(340,449,s));
     z=29*(1-ease(55,443,s))+amp*(33*u*u+11*u*sin(s/57)+13*Math.exp(-((s-250)**2)/5100-u*u*4));
   }else{
     const bank=ease(360,443,s)*(1-ease(788,855,s));
     z=162*(1-ease(310,872,s))+bank*13*(1-u)**2/4;
   }
   return {x:a.x-a.ty*v,y:a.y+a.tx*v,h:z,s,u};
 }
 const steps=Math.ceil(length/6),ds=length/steps,cols=oak?16:8;
 const rows=Array.from({length:steps+1},(_,i)=>Array.from({length:cols+1},(_,j)=>point(i*ds,2*j/cols-1)));
 const strips=[],rails=[];
 function triangle(a,b,d,i){
   const x=b.x-a.x,y=b.y-a.y,z=d.x-a.x,w=d.y-a.y,det=x*w-y*z;
   if(!(det>0))throw Error('Folded face at '+i);
   const ux=w/det,uy=-z/det,vx=-y/det,vy=x/det;
   return {a,b,d,i,ux,uy,vx,vy,gx:ux*(b.h-a.h)+vx*(d.h-a.h),gy:uy*(b.h-a.h)+vy*(d.h-a.h)};
 }
 for(let i=0;i<steps;i++){
   const row=rows[i],next=rows[i+1],strip=[];
   for(let j=0;j<cols;j++){
     strip.push(triangle(row[j],next[j],next[j+1],i),triangle(row[j],next[j+1],row[j+1],i));
   }
   strips.push(strip);rails.push([[row[0],next[0]],[next[cols],row[cols]]]);
 }
 rails[0].push([rows[0][cols],rows[0][0]]);
 rails.at(-1).push([rows.at(-1)[0],rows.at(-1)[cols]]);
 function locate(x,y,i){
   for(const shift of [0,1,-1,2,-2,3,-3,4,-4,5,-5]){
     const strip=strips[i+shift];if(!strip)continue;
     for(const f of strip){
       const dx=x-f.a.x,dy=y-f.a.y;
       const u=dx*f.ux+dy*f.uy,v=dx*f.vx+dy*f.vy;
       if(u>=-1e-6&&v>=-1e-6&&u+v<=1.000001){
         return {face:f,s:f.a.s+(f.b.s-f.a.s)*u+(f.d.s-f.a.s)*v,h:f.a.h+f.gx*dx+f.gy*dy};
       }
     }
   }
 }
 const start=point(40,0),initial=locate(start.x,start.y,Math.floor(40/ds));
 const tee={x:start.x,y:start.y,h:initial.h,station:initial.s},cup=point(pin,0);
 const island=oak?{x:300,y:210,r:39}:null;
 const idx=b=>clamp(Math.floor((b.station??40)/ds),0,steps-1);
 function distance(b){return Math.max(Math.abs(pin-(b.station??40)),hyp(cup.x-b.x,cup.y-b.y))}
 function target(b){
   const s=b.station??40;
   if(s>pin-134||oak&&s>294)return cup;
   return point(Math.min(s+110,pin),0);
 }
 function advance(b,dt,friction,hit,reflect){
   const i=idx(b),now=locate(b.x,b.y,i);
   if(!now)throw Error('Ball outside its surface '+n+' '+b.x+','+b.y);
   const {gx,gy}=now.face;
   // Tangent projection of gravity and dry rolling resistance in surface units.
   const slope=1+gx*gx+gy*gy,gravity=340/slope;
   const speed=hyp(b.vx,b.vy,gx*b.vx+gy*b.vy);
   b.vx-=gx*gravity*dt;b.vy-=gy*gravity*dt;
   const v=hyp(b.vx,b.vy,gx*b.vx+gy*b.vy);
   const loss=(bridge&&now.s<370?friction*.81:friction)*dt/Math.sqrt(slope);
   const k=Math.max(0,1-loss/(v||1));
   const lastX=b.x,lastY=b.y;
   b.x+=b.vx*(1+k)*dt*.5;b.y+=b.vy*(1+k)*dt*.5;b.vx*=k;b.vy*=k;
   for(let j=Math.max(0,i-5);j<=Math.min(steps-1,i+5);j++)for(const [a,d] of rails[j]){
     const dx=d.x-a.x,dy=d.y-a.y;
     const u=clamp(((b.x-a.x)*dx+(b.y-a.y)*dy)/(dx*dx+dy*dy),0,1);
     const rx=b.x-a.x-u*dx,ry=b.y-a.y-u*dy,q=hyp(rx,ry);
     if(q<8&&q>0)reflect(b,rx/q,ry/q,8-q,hair?.88:.81);
   }
   if(island){
     const dx=b.x-island.x,dy=b.y-island.y,d=hyp(dx,dy);
     if(d<island.r+8)reflect(b,dx/d,dy/d,island.r+8-d,.74);
   }
   const next=locate(b.x,b.y,i);
   if(!next){b.x=lastX;b.y=lastY;b.vx=b.vy=0;return 'stop'}
   b.station=next.s;b.h=next.h;
   // Preserve speed across seams without granting energy on transitions.
   const nv=hyp(b.vx,b.vy,next.face.gx*b.vx+next.face.gy*b.vy);
   const cap=Math.min(v*k,speed+340*dt);
   if(nv>0){const factor=Math.min(1,cap/nv);b.vx*=factor;b.vy*=factor}
   if(Math.abs(pin-next.s)<c.cupRadius+6){
     const result=hit(b,c,hyp(b.vx,b.vy));
     if(result||b._lip)return result;
   }else b._passed=false;
   if(hyp(b.vx,b.vy)<1){b.vx=b.vy=0;return 'stop'}
 }
 Object.assign(c,{showcase:n,tee,cup:{x:cup.x,y:cup.y},par:oak?3:4,
   name:hair?'Alpine Switchback':oak?'The Heartwood':'Crown Crossing',
   pipes:[],water:[],boosts:[],bumpers:[],sand:[],loop:null,deck:null,device:null,ride:null,deflect:null,
   height:()=>0,lane:()=>({lo:26,hi:394}),
   surface:{frame,point,rows,strips,locate,rails,length,pin,ds,idx,advance,target,distance,island}});
 return c;
}
root.SummitCourse=build;
if(typeof module!=='undefined')module.exports=build;
})(globalThis);

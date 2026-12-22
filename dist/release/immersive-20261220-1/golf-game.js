/* BallZ Putt Club: original, deterministic top-down putting physics. */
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
 function putt(ball,angle,power){const v=MAX_SPEED*limit(power,4,100)/100;ball.vx=Math.cos(angle)*v;ball.vy=Math.sin(angle)*v}
 function wallCollision(b,w){
  const cx=limit(b.x,w.x,w.x+w.w),cy=limit(b.y,w.y,w.y+w.h),dx=b.x-cx,dy=b.y-cy,len=Math.hypot(dx,dy);
  if(len>=R)return false;let nx,ny,offset;
  if(len>1e-6){nx=dx/len;ny=dy/len;offset=R-len;}
  else {const q=[[b.x-w.x,-1,0],[w.x+w.w-b.x,1,0],[b.y-w.y,0,-1],[w.y+w.h-b.y,0,1]].sort((a,b)=>a[0]-b[0])[0];nx=q[1];ny=q[2];offset=q[0]+R;}
  b.x+=nx*(offset+.01);b.y+=ny*(offset+.01);const dot=b.vx*nx+b.vy*ny;if(dot<0){b.vx-=1.74*dot*nx;b.vy-=1.74*dot*ny}return true;
 }
 function tick(b,c,dt){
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
 function preview(b,c,angle,power){const p={...b,vx:0,vy:0},points=[{x:p.x,y:p.y}];putt(p,angle,power);let result='roll';for(let i=0;i<210;i++){result=tick(p,c,1/48);if(i%5===0||['hole','stop','water'].includes(result))points.push({x:p.x,y:p.y});if(['hole','stop','water'].includes(result))break;}return points}
 function rank(strokes,par){const delta=strokes-par;return strokes===1?'Hole in one!':delta<=-2?'Eagle!':delta===-1?'Birdie!':delta===0?'Par':delta===1?'Bogey':delta===2?'Double bogey':'Hole complete'}
 function courseIndex(hole,length,variant,difficulty){if(difficulty==='relaxed')return (hole+(length===3?3*(variant%4):0))%courses.length;return (1+hole+(length===3?3*(variant%4):0))%courses.length;}
 const api={W,H,R,EDGE,CUP,courses,courseAt,courseIndex,newBall,putt,tick,preview,suggestedPower,rank,dist,limit};root.BallZGolf=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);

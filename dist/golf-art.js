/* An original rendered mini-golf world: projected play surface, raised terrain,
   ambient scenery and accurate inverse pointer coordinates. No network assets. */
(function(root){
 const W=900,H=540,P={a:1.01,b:0,c:.31,d:.84,tx:121-65.1,ty:89};
 const project=(x,y)=>({x:P.a*x+P.c*y+P.tx,y:P.d*y+P.ty});
 const inverse=(x,y)=>({x:(x-P.tx-P.c*(y-P.ty)/P.d)/P.a,y:(y-P.ty)/P.d});
 const palettes={
 meadow:{sky:'#091e20',glow:'#487d63',base:'#263e2d',grass:['#98c78a','#528b59','#295b42'],rail:['#f0e6ac','#b19f68','#635c43'],wall:['#c4d7a6','#78906c','#415743'],sand:['#ffe2a5','#b9965f'],water:['#48b9ca','#155a76'],tree:['#75ce83','#245c41','#14372f']},
 desert:{sky:'#291f2d',glow:'#bf6e42',base:'#835739',grass:['#d2d591','#90974f','#5c6940'],rail:['#ffe9be','#d19e5e','#8a5138'],wall:['#eed1a0','#ba9167','#7b4f3e'],sand:['#fff0bc','#d2a365'],water:['#61cad3','#206b82'],tree:['#c1d175','#6e8450','#38563c']},
 lagoon:{sky:'#0a2037',glow:'#2b829e',base:'#145c72',grass:['#8fdbc0','#49a58e','#236e68'],rail:['#c2e9d8','#83bfac','#407e81'],wall:['#b6d9d1','#73a69e','#3a6468'],sand:['#fff0cf','#c9b48e'],water:['#54c6eb','#0a547e'],tree:['#84e2b5','#278e65','#135b50']},
 sunset:{sky:'#2b1834',glow:'#bc6f70',base:'#704f60',grass:['#c5c79c','#819e72','#466f5d'],rail:['#ffe5be','#c69c7b','#7e5f64'],wall:['#f1c3b4','#b6888f','#724d66'],sand:['#ffdfbe','#c29792'],water:['#80abd5','#41649d'],tree:['#d8ac8c','#937a82','#5b506b']},
 night:{sky:'#0b1131',glow:'#4a50a8',base:'#1e2847',grass:['#78c2aa','#3d8f90','#235b77'],rail:['#b0f5ff','#70a3c0','#405e8b'],wall:['#97bad5','#53739f','#394b7b'],sand:['#e0b9db','#a47aa5'],water:['#6396f2','#263a8b'],tree:['#83c8db','#396d9c','#2c4278']}
 };
 function path(ctx,x,y,w,h,r=0){r=Math.min(r,w/2,h/2);ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
 function ellipse(ctx,x,y,rx,ry,fill){ctx.fillStyle=fill;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill();}
 function polygon(ctx,points,fill){ctx.fillStyle=fill;ctx.beginPath();for(const [i,p] of points.entries())i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y);ctx.closePath();ctx.fill();}
 function world(ctx){ctx.transform(P.a,P.b,P.c,P.d,P.tx,P.ty)}
 function shadow(ctx,x,y,rx,ry,alpha=.25){const grd=ctx.createRadialGradient(x,y,1,x,y,rx);grd.addColorStop(0,'rgba(0,0,0,'+alpha+')');grd.addColorStop(1,'rgba(0,0,0,0)');ctx.save();ctx.translate(x,y);ctx.scale(1,ry/rx);ellipse(ctx,0,0,rx,rx,grd);ctx.restore()}
 function raised(ctx,x,y,w,h,z,colors){const a=project(x,y),b=project(x+w,y),c=project(x+w,y+h),d=project(x,y+h);const up=p=>({x:p.x,y:p.y-z});
  polygon(ctx,[up(d),up(c),c,d],colors[1]);polygon(ctx,[up(b),up(c),c,b],colors[2]);polygon(ctx,[up(a),up(b),up(c),up(d)],colors[0]);
  ctx.strokeStyle='#ffffff55';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(up(d).x,up(d).y);ctx.lineTo(up(a).x,up(a).y);ctx.lineTo(up(b).x,up(b).y);ctx.stroke();
 }
 function tree(ctx,x,y,s,p,kind=0){
  shadow(ctx,x+11*s,y+5*s,37*s,10*s,.36);ctx.fillStyle=p.base;ctx.fillRect(x-2.3*s,y-24*s,4.6*s,26*s);
  if(kind===2){ // warm canyon cactus, lit from the upper left
   const g=ctx.createLinearGradient(x-11*s,0,x+12*s,0);g.addColorStop(0,p.tree[0]);g.addColorStop(.55,p.tree[1]);g.addColorStop(1,p.tree[2]);ctx.lineWidth=7*s;ctx.lineCap='round';ctx.strokeStyle=g;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y-40*s);ctx.moveTo(x,y-16*s);ctx.quadraticCurveTo(x-15*s,y-16*s,x-15*s,y-31*s);ctx.moveTo(x,y-25*s);ctx.quadraticCurveTo(x+14*s,y-25*s,x+14*s,y-36*s);ctx.stroke();ctx.lineWidth=1*s;ctx.strokeStyle='#ffffff4c';ctx.beginPath();ctx.moveTo(x-2*s,y-1*s);ctx.lineTo(x-2*s,y-37*s);ctx.stroke();ellipse(ctx,x+14*s,y-40*s,3*s,2.5*s,'#ffce90');
  }else if(kind===3){ // fan palms, visible silhouette in the coastal scene
   ctx.strokeStyle='#b0a178';ctx.lineWidth=5*s;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x-2*s,y-26*s,x+5*s,y-43*s);ctx.stroke();
   for(let i=0;i<7;i++){const a=i*Math.PI*2/7,ex=x+5*s+Math.cos(a)*26*s,ey=y-43*s+Math.sin(a)*12*s;const tip={x:ex,y:ey};ctx.fillStyle=i%2?p.tree[0]:p.tree[1];ctx.beginPath();ctx.moveTo(x+5*s,y-43*s);ctx.quadraticCurveTo(x+5*s+Math.cos(a-.6)*18*s,y-48*s+Math.sin(a-.6)*14*s,tip.x,tip.y+5*s);ctx.quadraticCurveTo(x+5*s+Math.cos(a+.55)*14*s,y-41*s+Math.sin(a+.55)*6*s,x+5*s,y-43*s);ctx.fill();}
   ellipse(ctx,x+5*s,y-43*s,4*s,3*s,p.tree[2]);
  }else if(kind===1){for(let i=0;i<3;i++){const top=y-(54-i*13)*s,base=y-(20-i*6)*s,wide=(12+i*4)*s;polygon(ctx,[{x,y:top},{x:x+wide,y:base},{x,y:base+4*s},{x:x-wide,y:base}],p.tree[i?1:0]);polygon(ctx,[{x,y:top},{x:x+wide,y:base},{x,y:base+4*s}],p.tree[2]+'99');}}
  else{const blobs=[[-12,-24,14],[10,-27,16],[0,-42,16],[-9,-43,11],[12,-40,10],[0,-23,18]];for(let i=0;i<blobs.length;i++){const [dx,dy,r]=blobs[i];const g=ctx.createRadialGradient(x+(dx-4)*s,y+(dy-6)*s,1,x+dx*s,y+dy*s,r*s);g.addColorStop(0,p.tree[0]);g.addColorStop(.67,p.tree[1]);g.addColorStop(1,p.tree[2]);ellipse(ctx,x+dx*s,y+dy*s,r*s,r*s*.9,g);}}
 }
 function rock(ctx,x,y,r,p){shadow(ctx,x+3,y+3,r*1.5,r*.5,.25);polygon(ctx,[{x:x-r,y:y+3},{x:x-r*.7,y:y-r*.7},{x:x+r*.2,y:y-r},{x:x+r,y:y-2},{x:x+r*.65,y:y+4}],p.rail[1]);polygon(ctx,[{x:x-r*.7,y:y-r*.7},{x:x+r*.2,y:y-r},{x:x+r*.5,y:y-r*.2},{x:x-r*.2,y:y+1}],p.rail[0]);}
 function scenery(ctx,p,c,front=false){let rand=137+c.name.length*19;const rng=()=>{rand=(rand*1664525+1013904223)>>>0;return rand/4294967296};
  const spots=front?[[84,432],[123,458],[177,477],[753,471],[805,445],[857,419]]:[[75,115],[121,97],[179,84],[716,95],[760,105],[814,125],[80,215],[837,247]];
  for(const [x,y] of spots){if(rng()<.18)rock(ctx,x,y,10+rng()*8,p);else tree(ctx,x,y,.62+rng()*.37,p,c.theme==='desert'?2:c.theme==='lagoon'?3:c.theme==='night'||c.theme==='meadow'?1:0)}
  for(let i=0;i<21;i++){const x=front?70+rng()*800:42+rng()*820,y=front?450+rng()*45:66+rng()*32;rock(ctx,x,y,2+rng()*6,p)}
 }
 function base(c){const canvas=document.createElement('canvas');canvas.width=W*2;canvas.height=H*2;const ctx=canvas.getContext('2d');ctx.scale(2,2);const p=palettes[c.theme]||palettes.meadow;
  const bg=ctx.createRadialGradient(430,225,20,455,220,550);bg.addColorStop(0,p.glow);bg.addColorStop(.7,p.sky);bg.addColorStop(1,'#080f1e');ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
  // Atmospheric graduated horizon and floating geometric landscape.
  ctx.globalAlpha=.22;for(let i=0;i<6;i++){const y=30+i*11;ctx.strokeStyle='#c1eed2';ctx.lineWidth=.6;ctx.beginPath();ctx.moveTo(45,y);ctx.quadraticCurveTo(430,y+60,855,y-14);ctx.stroke();}ctx.globalAlpha=1;
  if(c.theme==='night'){for(let i=0;i<50;i++){const x=(i*107.3+9)%900,y=(i*47.7+13)%540;ellipse(ctx,x,y,i%9===0?1.5:.7,i%9===0?1.5:.7,i%9===0?'#c5deffb0':'#c5deff55');}}
  if(c.theme==='lagoon'){for(let i=0;i<12;i++){ctx.strokeStyle='#b1f9f533';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(448,293,350+i*12,114+i*7,0,.1,Math.PI-.1);ctx.stroke();}}
  shadow(ctx,450,377,415,104,.65);scenery(ctx,p,c,false);
  // The raised island has a beveled front fascia. The playable plane stays exact.
  raised(ctx,17,17,606,386,1,[p.base,p.base,'#132530']);
  ctx.save();world(ctx);path(ctx,17,17,606,386,11);ctx.fillStyle='#0003';ctx.fill();ctx.restore();
  const A=project(17,403),B=project(623,403),C=project(623,17);
  polygon(ctx,[A,B,{x:B.x,y:B.y+25},{x:A.x,y:A.y+25}],p.rail[2]);polygon(ctx,[C,B,{x:B.x,y:B.y+25},{x:C.x,y:C.y+25}],'#101d29');
  ctx.strokeStyle=p.rail[1];ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(A.x,A.y+4);ctx.lineTo(B.x,B.y+4);ctx.stroke();
  ctx.save();world(ctx);path(ctx,18,18,604,384,10);ctx.fillStyle=p.rail[1];ctx.fill();path(ctx,23,23,594,374,7);ctx.fillStyle=p.rail[0];ctx.fill();
  path(ctx,30,30,580,360,5);ctx.clip();const turf=ctx.createLinearGradient(30,30,610,390);turf.addColorStop(0,p.grass[0]);turf.addColorStop(.5,p.grass[1]);turf.addColorStop(1,p.grass[2]);ctx.fillStyle=turf;ctx.fillRect(30,30,580,360);
  for(let i=0;i<10;i++){ctx.fillStyle=i%2?'#fff0cc0a':'#053e3414';ctx.fillRect(30+i*58,30,58,360)}
  let seed=327;const rng=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
  for(let i=0;i<2900;i++){ctx.fillStyle=i%3===0?'#ebffcc23':'#143e3521';const x=31+rng()*578,y=31+rng()*358;ctx.fillRect(x,y,.65+rng()*2,.55+rng()*.8)}
  // A subtle inset edge shadow and putting target rings.
  ctx.strokeStyle='#09282070';ctx.lineWidth=9;ctx.strokeRect(30,30,580,360);
  for(const s of c.sand){path(ctx,s.x,s.y,s.w,s.h,5);ctx.fillStyle='#48684c';ctx.fill();path(ctx,s.x+1,s.y+1,s.w-2,s.h-2,5);const sand=ctx.createLinearGradient(s.x,s.y,s.x+s.w,s.y+s.h);sand.addColorStop(0,p.sand[0]);sand.addColorStop(1,p.sand[1]);ctx.fillStyle=sand;ctx.fill();ctx.save();ctx.clip();ctx.strokeStyle='#92755228';ctx.lineWidth=1;for(let k=0;k<10;k++){ctx.beginPath();ctx.moveTo(s.x-5,s.y+k*s.h/9);ctx.bezierCurveTo(s.x+s.w*.3,s.y+k*s.h/9+7,s.x+s.w*.65,s.y+k*s.h/9-7,s.x+s.w+4,s.y+k*s.h/9);ctx.stroke()}ctx.restore();}
  for(const w of c.water){path(ctx,w.x,w.y,w.w,w.h,4);ctx.fillStyle='#184951';ctx.fill();path(ctx,w.x+1,w.y+1,w.w-2,w.h-2,4);const sea=ctx.createLinearGradient(w.x,w.y,w.x+w.w,w.y+w.h);sea.addColorStop(0,p.water[0]);sea.addColorStop(1,p.water[1]);ctx.fillStyle=sea;ctx.fill();ctx.strokeStyle='#cffaff75';ctx.lineWidth=1;ctx.stroke();ctx.save();ctx.clip();for(let k=0;k<25;k++){const x=w.x+rng()*w.w,y=w.y+rng()*w.h;ctx.strokeStyle=k%2?'#dffaff3e':'#f3f9e51e';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+7,y-2,x+21+rng()*14,y);ctx.stroke()}ctx.restore();}
  ctx.strokeStyle='#eff4db63';ctx.lineWidth=1;ctx.beginPath();ctx.arc(c.tee.x,c.tee.y,13,0,Math.PI*2);ctx.stroke();ctx.setLineDash([2,3]);ctx.beginPath();ctx.arc(c.tee.x,c.tee.y,18,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
  ctx.fillStyle='#102c2a';ctx.beginPath();ctx.arc(c.cup.x,c.cup.y,c.cupRadius||14,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#eaffd6a5';ctx.lineWidth=1.6;ctx.stroke();ctx.fillStyle='#06191d';ctx.beginPath();ctx.arc(c.cup.x+1,c.cup.y+1,(c.cupRadius||14)*.78,0,Math.PI*2);ctx.fill();ctx.restore();
  // Obstacles are raised blocks casting dimensional, directional shadows.
  for(const w of c.walls){const a=project(w.x,w.y),b=project(w.x+w.w,w.y),d=project(w.x,w.y+w.h),e=project(w.x+w.w,w.y+w.h);polygon(ctx,[a,b,{x:b.x+13,y:b.y+9},{x:e.x+13,y:e.y+9},{x:d.x+13,y:d.y+9},d],'#193c344d');raised(ctx,w.x,w.y,w.w,w.h,12,p.wall);const start=project(w.x+4,w.y+4),end=project(w.x+w.w-4,w.y+4);ctx.strokeStyle='#ffffff4a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(start.x,start.y-12);ctx.lineTo(end.x,end.y-12);ctx.stroke();}
  scenery(ctx,p,c,true);
  // HUD associated with actual hazards, outside the playable area.
  ctx.font='600 12px system-ui';ctx.textAlign='left';ctx.fillStyle='#ffffff95';ctx.fillText(c.theme==='night'?'NIGHT COURSE':c.theme==='desert'?'DESERT CLUB':c.theme==='lagoon'?'COASTAL CLUB':c.theme==='sunset'?'SUNSET CLUB':'HIGHLAND CLUB',45,42);
  ctx.textAlign='right';ctx.fillStyle='#ffffff90';ctx.fillText('PAR '+c.par,855,42);
  return canvas;
 }
 function draw(canvas,c,b,background,options={}){
  const ctx=canvas.getContext('2d'),scale=canvas.width/W;ctx.setTransform(scale,0,0,canvas.height/H,0,0);ctx.drawImage(background,0,0,W,H);
  const pos=project(b.x,b.y),cup=project(c.cup.x,c.cup.y);
  // Flag casts a long shadow and billows, while the hole remains visible.
  ctx.strokeStyle='#15362b66';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(cup.x,cup.y);ctx.lineTo(cup.x+36,cup.y+14);ctx.stroke();
  ctx.strokeStyle='#f7f7dc';ctx.lineWidth=2.2;ctx.beginPath();ctx.moveTo(cup.x,cup.y);ctx.lineTo(cup.x,cup.y-58);ctx.stroke();
  const flag=ctx.createLinearGradient(cup.x,cup.y-56,cup.x+39,cup.y-37);flag.addColorStop(0,'#ffb49b');flag.addColorStop(.35,'#ff7065');flag.addColorStop(1,'#d83d67');
  ctx.fillStyle=flag;ctx.beginPath();ctx.moveTo(cup.x+1,cup.y-58);ctx.bezierCurveTo(cup.x+15,cup.y-65,cup.x+27,cup.y-42,cup.x+43,cup.y-50);ctx.lineTo(cup.x+43,cup.y-30);ctx.bezierCurveTo(cup.x+23,cup.y-24,cup.x+19,cup.y-46,cup.x+1,cup.y-39);ctx.closePath();ctx.fill();
  if(options.aim){const pts=options.points||[],angle=options.angle,close=43;
   ctx.save();ctx.shadowColor='#dfffa2';ctx.shadowBlur=7;ctx.strokeStyle='#f5ffda';ctx.lineWidth=2.1;ctx.setLineDash([3,7]);ctx.lineCap='round';ctx.beginPath();if(pts.length>1){pts.forEach((p,i)=>{const v=project(p.x,p.y);i?ctx.lineTo(v.x,v.y):ctx.moveTo(v.x,v.y)})}else{const end=project(b.x+Math.cos(angle)*options.guide,b.y+Math.sin(angle)*options.guide);ctx.moveTo(pos.x,pos.y);ctx.lineTo(end.x,end.y)}ctx.stroke();ctx.restore();
   const tip=project(b.x+Math.cos(angle)*close,b.y+Math.sin(angle)*close),a=Math.atan2(tip.y-pos.y,tip.x-pos.x);
   ctx.fillStyle='#eaffad';ctx.beginPath();ctx.moveTo(tip.x+Math.cos(a)*7,tip.y+Math.sin(a)*7);ctx.lineTo(tip.x+Math.cos(a+2.5)*6,tip.y+Math.sin(a+2.5)*6);ctx.lineTo(tip.x+Math.cos(a-2.5)*6,tip.y+Math.sin(a-2.5)*6);ctx.closePath();ctx.fill();
   if(options.showEnd&&pts.length>1){const end=project(pts.at(-1).x,pts.at(-1).y);ctx.strokeStyle='#f5ffceaa';ctx.lineWidth=1.3;ctx.beginPath();ctx.ellipse(end.x,end.y,11,9,0,0,Math.PI*2);ctx.stroke()}
  }
  const trail=options.trail||[];for(let i=0;i<trail.length;i++){const p=project(trail[i].x,trail[i].y);ellipse(ctx,p.x,p.y,1.7+i/trail.length,1.5,'rgba(230,255,195,'+(i/trail.length*.26)+')')}
  if(!options.holed){shadow(ctx,pos.x+6,pos.y+6,14,5,.66);const ball=ctx.createRadialGradient(pos.x-3,pos.y-6,1,pos.x,pos.y-2,11);ball.addColorStop(0,'#ffffff');ball.addColorStop(.57,'#f8fff5');ball.addColorStop(.85,'#d0e1dc');ball.addColorStop(1,'#688e8e');ellipse(ctx,pos.x,pos.y-3,9.4,9.4,ball);ctx.fillStyle='#adc8c357';for(const [x,y] of [[0,3],[-4,1],[3,-3],[5,1],[-1,-4]])ellipse(ctx,pos.x+x,pos.y-3+y,1.15,.9,'#6d9f9e35');ellipse(ctx,pos.x-3,pos.y-7,2.5,1.4,'#ffffffbe')}
 }
 root.GolfArt={W,H,project,inverse,base,draw};
})(typeof globalThis!=='undefined'?globalThis:this);

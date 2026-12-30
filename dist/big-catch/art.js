/* Big Catch art: every fish, the three fishing spots, the boat, the rod and
   the cooler, drawn in code on a 2D canvas so all 60 fish share one bright,
   friendly look and nothing needs downloading. No game rules live here. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BallZBigCatchArt=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const TAU=Math.PI*2;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const lerp=(a,b,t)=>a+(b-a)*t;
 // Small deterministic random for stable decorations.
 const hash=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
 function shade(hex,amt){
  const n=parseInt(hex.slice(1),16);let r=n>>16&255,g=n>>8&255,b=n&255;
  if(amt<0){r*=1+amt;g*=1+amt;b*=1+amt;}else{r+=(255-r)*amt;g+=(255-g)*amt;b+=(255-b)*amt;}
  return 'rgb('+Math.round(r)+','+Math.round(g)+','+Math.round(b)+')';
 }
 function rgba(hex,a){const n=parseInt(hex.slice(1),16);return 'rgba('+(n>>16&255)+','+(n>>8&255)+','+(n&255)+','+a+')';}

 // ---------- fish ----------
 const SHAPES={
  classic:{h:.42,tail:.24,dorsal:.5,belly:1},round:{h:.7,tail:.2,dorsal:.6,belly:1.05},
  tall:{h:.86,tail:.2,dorsal:.7,belly:1.1},long:{h:.2,tail:.18,dorsal:.25,belly:.9},
  torpedo:{h:.32,tail:.26,dorsal:.55,belly:1},cat:{h:.3,tail:.22,dorsal:.35,belly:1.05},
  koi:{h:.36,tail:.32,dorsal:.55,belly:1},sword:{h:.26,tail:.26,dorsal:1.1,belly:.95},
  angler:{h:.62,tail:.2,dorsal:.3,belly:1.15},puffer:{h:.9,tail:.16,dorsal:.3,belly:1},
  eel:{h:.11,tail:0,dorsal:.2,belly:1},ray:{h:.9,tail:0,dorsal:0,belly:1}
 };
 function bodyPath(ctx,L,H,shape){
  const s=SHAPES[shape]||SHAPES.classic,nose=L*.5,stem=-L*.5+L*s.tail,hh=H/2;
  ctx.beginPath();
  if(shape==='puffer'){ctx.ellipse(L*.04,0,L*.4,hh,0,0,TAU);return;}
  const headY=shape==='cat'?hh*.15:0;
  ctx.moveTo(nose,headY);
  ctx.bezierCurveTo(nose-L*.05,-hh*(shape==='tall'?1.05:.85),nose-L*.38,-hh*1.08,-L*.05,-hh);
  ctx.bezierCurveTo(stem+L*.16,-hh*.85,stem+L*.06,-hh*.32,stem,-hh*.18);
  ctx.lineTo(stem,hh*.18);
  ctx.bezierCurveTo(stem+L*.06,hh*.32,stem+L*.16,hh*.85*s.belly,-L*.05,hh*s.belly);
  ctx.bezierCurveTo(nose-L*.38,hh*1.08*s.belly,nose-L*.05,hh*.85,nose,headY+hh*.05);
  ctx.closePath();
 }
 function tailPath(ctx,L,H,shape,wag){
  const s=SHAPES[shape]||SHAPES.classic,stem=-L*.5+L*s.tail,end=-L*.5,hh=H/2,spread=Math.max(hh*1.1,L*.13)*(shape==='koi'?1.5:1),w=wag*L*.04;
  ctx.beginPath();
  ctx.moveTo(stem+L*.02,-hh*.15);
  if(shape==='koi'){ctx.bezierCurveTo(end+L*.02,-spread*.6,end-L*.12,-spread*1.1+w,end-L*.1,-spread+w);ctx.bezierCurveTo(end-L*.02,-spread*.2,end-L*.02,spread*.2,end-L*.1,spread+w);ctx.bezierCurveTo(end-L*.12,spread*1.1+w,end+L*.02,spread*.6,stem+L*.02,hh*.15);}
  else{ctx.quadraticCurveTo(end+L*.04,-spread*.55,end-L*.02,-spread+w);ctx.quadraticCurveTo(end+L*.08,w*.5,end-L*.02,spread+w);ctx.quadraticCurveTo(end+L*.04,spread*.55,stem+L*.02,hh*.15);}
  ctx.closePath();
 }
 function finTop(ctx,L,H,shape){
  const s=SHAPES[shape]||SHAPES.classic,hh=H/2,h=Math.max(L*.08,hh*s.dorsal);
  ctx.beginPath();
  if(shape==='sword'){ctx.moveTo(L*.2,-hh*.8);ctx.quadraticCurveTo(L*.05,-hh-h*1.4,-L*.12,-hh-h*.2);ctx.quadraticCurveTo(-L*.2,-hh*.6,-L*.25,-hh*.7);}
  else if(shape==='long'){ctx.moveTo(-L*.18,-hh*.9);ctx.quadraticCurveTo(-L*.24,-hh-h*1.6,-L*.32,-hh*.6);}
  else{ctx.moveTo(L*.16,-hh*.9);ctx.quadraticCurveTo(L*.02,-hh-h*1.1,-L*.22,-hh-h*.15);ctx.quadraticCurveTo(-L*.26,-hh*.6,-L*.28,-hh*.55);}
  ctx.closePath();
 }
 function finBottom(ctx,L,H,shape){
  const hh=H/2,h=Math.max(L*.05,hh*.38);
  ctx.beginPath();ctx.moveTo(-L*.08,hh*.88);ctx.quadraticCurveTo(-L*.18,hh+h,-L*.27,hh*.5);ctx.closePath();
 }
 function pattern(ctx,f,L,H,t){
  const [body,belly,fin,acc]=f.colors,hh=H/2,p=f.pattern;
  // belly light, back darker: soft 3D
  const g=ctx.createLinearGradient(0,-hh,0,hh);
  g.addColorStop(0,shade(body,-.28));g.addColorStop(.42,body);g.addColorStop(.78,belly);g.addColorStop(1,shade(belly,-.06));
  ctx.fillStyle=g;ctx.fillRect(-L,-H,L*2,H*2);
  ctx.save();
  if(p==='bands'||p==='bars'){ctx.fillStyle=rgba(acc,p==='bars'?.55:.42);const n=p==='bars'?9:6;for(let i=0;i<n;i++){const x=L*.28-i*L*.68/(n-1);ctx.beginPath();ctx.ellipse(x,-hh*.15,L*(p==='bars'?.018:.03),hh*.85,0,0,TAU);ctx.fill();}}
  else if(p==='stripe'||p==='neon'){
   if(p==='neon'){ctx.fillStyle=belly;ctx.fillRect(-L,hh*.05,L*1.2,hh);}
   ctx.fillStyle=p==='neon'?acc:rgba(acc,.7);if(p==='neon'){ctx.shadowColor=acc;ctx.shadowBlur=L*.08;}
   ctx.beginPath();ctx.moveTo(L*.36,-hh*.05);ctx.quadraticCurveTo(0,-hh*.28,-L*.42,-hh*.02);ctx.lineTo(-L*.42,hh*(p==='neon'?.2:.12));ctx.quadraticCurveTo(0,-hh*(p==='neon'?.0:.12),L*.36,hh*.1);ctx.fill();
  }
  else if(p==='spots'||p==='stars'||p==='plates'){
   for(let i=0;i<(p==='plates'?9:22);i++){
    const x=p==='plates'?L*.3-i*L*.08:lerp(-L*.4,L*.32,hash(i+f.index*7)),y=p==='plates'?-hh*.4:lerp(-hh*.75,hh*.45,hash(i*3.1+f.index)),r=L*(p==='stars'?.012:p==='plates'?.028:.016+hash(i*1.7)*.018);
    ctx.fillStyle=p==='stars'?'rgba(255,255,255,'+(.55+.45*Math.sin(t*3+i))+')':p==='plates'?shade(body,.35):rgba(acc,.55);
    if(p==='plates'){ctx.beginPath();ctx.moveTo(x,y-r);ctx.lineTo(x+r,y);ctx.lineTo(x,y+r);ctx.lineTo(x-r,y);ctx.fill();}
    else{ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();}
   }
  }
  else if(p==='trout'){
   ctx.fillStyle=rgba(acc,.6);ctx.beginPath();ctx.moveTo(L*.38,0);ctx.quadraticCurveTo(0,-hh*.35,-L*.42,-hh*.05);ctx.lineTo(-L*.42,hh*.2);ctx.quadraticCurveTo(0,hh*.05,L*.38,hh*.12);ctx.fill();
   ctx.fillStyle='rgba(30,40,20,.45)';for(let i=0;i<26;i++){ctx.beginPath();ctx.arc(lerp(-L*.4,L*.3,hash(i+1.3)),lerp(-hh*.85,hh*.1,hash(i*2.7)),L*.011,0,TAU);ctx.fill();}
  }
  else if(p==='scales'){ctx.strokeStyle=rgba(shade(body,-.4).replace('rgb','#')[0]==='#'?'#000000':'#000000',.12);ctx.lineWidth=Math.max(.6,L*.006);const r=L*.045;for(let y=-hh;y<hh;y+=r*1.1)for(let x=-L*.45+((Math.round(y/r))%2)*r;x<L*.35;x+=r*1.6){ctx.beginPath();ctx.arc(x,y,r,-.9,.9);ctx.stroke();}}
  else if(p==='clown'){for(const [x,w] of [[L*.22,.07],[-L*.04,.08],[-L*.3,.05]]){ctx.fillStyle='#1b1b1b';ctx.fillRect(x-L*w-L*.012,-H,L*w*2+L*.024,H*2);ctx.fillStyle='#ffffff';ctx.fillRect(x-L*w,-H,L*w*2,H*2);}}
  else if(p==='tang'){ctx.fillStyle='rgba(10,20,60,.85)';ctx.beginPath();ctx.moveTo(L*.25,-hh*.5);ctx.quadraticCurveTo(-L*.05,-hh*.2,-L*.3,-hh*.55);ctx.quadraticCurveTo(-L*.2,hh*.1,-L*.38,hh*.3);ctx.quadraticCurveTo(0,hh*.1,L*.25,-hh*.5);ctx.fill();}
  else if(p==='eyespot'){ctx.fillStyle='rgba(20,20,20,.85)';ctx.fillRect(L*.24,-H,L*.06,H*2);ctx.fillStyle=acc;ctx.beginPath();ctx.arc(-L*.22,-hh*.2,L*.07,0,TAU);ctx.fill();ctx.fillStyle=fin;ctx.fillRect(-L,hh*.3,L*2,H);}
  else if(p==='tri'){ctx.fillStyle=rgba(acc,.7);ctx.beginPath();ctx.moveTo(L*.3,hh*.1);ctx.lineTo(-L*.1,-hh*.7);ctx.lineTo(-L*.2,-hh*.4);ctx.closePath();ctx.fill();ctx.fillStyle=rgba(belly,.9);ctx.fillRect(-L,hh*.25,L*2,H);}
  else if(p==='lion'){for(let i=0;i<9;i++){ctx.fillStyle=i%2?'#ffffff':shade(body,-.15);ctx.beginPath();ctx.ellipse(L*.32-i*L*.085,0,L*.028,hh*1.1,.25,0,TAU);ctx.fill();}}
  else if(p==='rainbow'){const cols=['#ff5a5a','#ffb03a','#ffe14d','#4ad66a','#3aa8ff','#a06aff'];cols.forEach((c,i)=>{ctx.fillStyle=rgba(c,.75);ctx.fillRect(-L,-hh+i*H/cols.length,L*2,H/cols.length+1);});}
  else if(p==='lantern'){ctx.shadowColor=acc;ctx.shadowBlur=L*.06;ctx.fillStyle=acc;for(let i=0;i<8;i++){ctx.beginPath();ctx.arc(L*.28-i*L*.085,hh*.55,L*.016*(.8+.3*Math.sin(t*4+i)),0,TAU);ctx.fill();}}
  else if(p==='zap'){ctx.strokeStyle=acc;ctx.lineWidth=Math.max(1,L*.012);ctx.shadowColor=acc;ctx.shadowBlur=L*.05;ctx.beginPath();for(let i=0;i<=12;i++){const x=L*.4-i*L*.07,y=(i%2?-1:1)*hh*.35;i?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();}
  else if(p==='aurora'){const a=ctx.createLinearGradient(-L*.5,0,L*.5,0);a.addColorStop(0,rgba(fin,.8));a.addColorStop(.5,rgba(acc,.5));a.addColorStop(1,rgba(body,0));ctx.fillStyle=a;ctx.fillRect(-L,-hh*.2,L*2,hh*.6);}
  else if(p==='comet'){ctx.fillStyle=fin;for(const [x,y,r] of [[L*.18,-hh*.4,.1],[-L*.12,-hh*.2,.13],[-L*.32,hh*.15,.07]]){ctx.beginPath();ctx.ellipse(x,y,L*r,hh*.5,.3,0,TAU);ctx.fill();}ctx.fillStyle=acc;ctx.beginPath();ctx.ellipse(L*.02,hh*.2,L*.06,hh*.3,0,0,TAU);ctx.fill();}
  else if(p==='galaxy'){const gx=ctx.createRadialGradient(-L*.05,-hh*.1,0,-L*.05,-hh*.1,L*.45);gx.addColorStop(0,rgba(fin,.75));gx.addColorStop(.6,rgba(belly,.35));gx.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=gx;ctx.fillRect(-L,-H,L*2,H*2);for(let i=0;i<24;i++){ctx.fillStyle='rgba(255,255,255,'+(.4+.6*hash(i+t*.5|0))+')';ctx.beginPath();ctx.arc(lerp(-L*.42,L*.35,hash(i*1.9)),lerp(-hh,hh,hash(i*4.3)),L*.008*(1+hash(i)),0,TAU);ctx.fill();}}
  else if(p==='shine'||p==='glow'){}
  // glossy highlight on the back
  const hl=ctx.createLinearGradient(0,-hh,0,0);hl.addColorStop(0,'rgba(255,255,255,'+(p==='shine'?.55:.32)+')');hl.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=hl;ctx.beginPath();ctx.ellipse(L*.06,-hh*.48,L*.3,hh*.32,-.05,0,TAU);ctx.fill();
  if(p==='shine'){const sx=((t*.35)%1.6-.3)*L;const sg=ctx.createLinearGradient(sx-L*.12,0,sx+L*.12,0);sg.addColorStop(0,'rgba(255,255,255,0)');sg.addColorStop(.5,'rgba(255,255,255,.6)');sg.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=sg;ctx.fillRect(-L,-H,L*2,H*2);}
  ctx.restore();
 }
 function eye(ctx,x,y,r,dark){
  ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();
  ctx.strokeStyle='rgba(0,0,0,.35)';ctx.lineWidth=Math.max(.6,r*.14);ctx.stroke();
  ctx.fillStyle=dark?'#1a0f2e':'#14181f';ctx.beginPath();ctx.arc(x+r*.18,y+r*.05,r*.62,0,TAU);ctx.fill();
  ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(x+r*.36,y-r*.22,r*.24,0,TAU);ctx.fill();ctx.beginPath();ctx.arc(x+r*.02,y+r*.28,r*.11,0,TAU);ctx.fill();
 }
 // Draws a fish facing right, centred on (x,y), L pixels long.
 function drawFishFinish(ctx,f,L,H,t,wag){
  const belly=f.colors[1],fin=f.colors[2],accent=f.colors[3],s=SHAPES[f.shape]||SHAPES.classic;
  // Fine rays inside the tail make the swimming motion readable at game scale.
  ctx.save();tailPath(ctx,L,H,f.shape,wag);ctx.clip();
  ctx.strokeStyle=rgba(fin,.48);ctx.lineWidth=Math.max(.65,L*.006);
  const root=-L*.5+L*s.tail,end=-L*.5,spread=Math.max(H*.5*1.1,L*.13)*(f.shape==='koi'?1.5:1);
  for(let i=0;i<7;i++){const v=(i-3)/3;ctx.beginPath();ctx.moveTo(root+L*.015,v*H*.035);ctx.quadraticCurveTo(lerp(root,end,.55),v*spread*.48,end-L*.015,v*spread*.82+wag*L*.025);ctx.stroke();}
  ctx.restore();
  // A few translucent scale crescents catch the light on the shoulder.
  bodyPath(ctx,L,H,f.shape);ctx.save();ctx.clip();
  ctx.strokeStyle=rgba(accent,.24);ctx.lineWidth=Math.max(.65,L*.004);
  const rows=f.shape==='tall'||f.shape==='round'?3:2;
  for(let row=0;row<rows;row++)for(let col=0;col<5;col++){
   const x=L*(.19-col*.105),y=H*((row-(rows-1)/2)*.17);
   ctx.beginPath();ctx.arc(x,y,L*.028,.18,Math.PI-.18);ctx.stroke();
  }
  // A soft dorsal sheen gives the body a more dimensional finish.
  ctx.strokeStyle='rgba(255,255,255,.22)';ctx.lineWidth=Math.max(1,L*.012);ctx.beginPath();
  ctx.moveTo(L*.27,-H*.43);ctx.quadraticCurveTo(-L*.02,-H*.62,-L*.31,-H*.34);ctx.stroke();
  ctx.restore();
  // Fine animated ribs inside the dorsal and lower fins catch the light as fish turn.
  for(const [finPath,upper] of [[finTop,true],[finBottom,false]]){
   ctx.save();finPath(ctx,L,H,f.shape);ctx.clip();
   ctx.strokeStyle=rgba(accent,.32);ctx.lineWidth=Math.max(.6,L*.0045);
   for(let ray=0;ray<6;ray++){const u=(ray+1)/7,x=L*(.34-u*.62),y=upper?-H*.39:H*.39,spread=L*(.035+u*.025);ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x-spread*.35,y+(upper?-spread:spread)*.55,x-spread,y+(upper?-spread:spread));ctx.stroke();}
   ctx.restore();
  }
  // A broken pearly flank stripe separates the belly from the upper body at small sizes.
  ctx.save();bodyPath(ctx,L,H,f.shape);ctx.clip();ctx.strokeStyle=rgba(belly,.2);ctx.lineWidth=Math.max(.8,L*.009);ctx.beginPath();ctx.moveTo(L*.28,H*.2);ctx.quadraticCurveTo(-L*.02,H*.34,-L*.34,H*.2);ctx.stroke();ctx.restore();
 }
 function drawFish(ctx,f,x,y,L,{angle=0,flip=false,t=0,alpha=1,silhouette=false,glow=null,swim=1,sprite=false}={}){
  if(!f||!(L>1))return;
  if(sprite&&!silhouette){const gc=glow==='none'?null:glow||(f.pattern==='glow'||f.spot==='lagoon'||f.rarity==='super'?f.colors[3]:null);if(drawFishSprite(ctx,f,x,y,L,{angle,flip,alpha,glow:gc}))return;}
  const s=SHAPES[f.shape]||SHAPES.classic,H=L*s.h,[body,belly,fin,acc]=f.colors;
  const wag=Math.sin(t*(7+3*swim))*swim;
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);if(flip)ctx.scale(-1,1);ctx.globalAlpha*=alpha;
  const outline=silhouette?'rgba(195,230,255,.25)':shade(body,-.55),lw=Math.max(1,L*.018);
  const glowCol=glow==='none'?null:glow||(f.pattern==='glow'||f.pattern==='shine'||f.spot==='lagoon'||f.rarity==='super'?acc:null);
  if(glowCol&&!silhouette){ctx.shadowColor=glowCol;ctx.shadowBlur=L*(f.rarity==='super'?.22:.12);}
  const fill=c=>silhouette?'rgba(10,20,40,.55)':c;
  ctx.lineJoin='round';ctx.lineCap='round';
  if(f.shape==='ray'){drawRay(ctx,f,L,t,silhouette,fill,outline,lw);ctx.restore();return;}
  if(f.shape==='eel'){drawEel(ctx,f,L,t,silhouette,fill,outline,lw);ctx.restore();return;}
  // fins behind the body
  ctx.fillStyle=fill(rgba(fin,.92));ctx.strokeStyle=outline;ctx.lineWidth=lw;
  tailPath(ctx,L,H,f.shape,wag);ctx.fill();ctx.stroke();
  if(!silhouette)drawFishFinish(ctx,f,L,H,t,wag);
  if(f.shape!=='puffer'){finTop(ctx,L,H,f.shape);ctx.fill();ctx.stroke();finBottom(ctx,L,H,f.shape);ctx.fill();ctx.stroke();}
  if(f.pattern==='lion'&&!silhouette){ctx.strokeStyle=rgba(fin,.9);ctx.lineWidth=Math.max(1,L*.012);for(let i=0;i<9;i++){const bx=L*.2-i*L*.06;ctx.beginPath();ctx.moveTo(bx,-H*.4);ctx.lineTo(bx-L*.05,-H*.4-L*(.16+.06*Math.sin(i)));ctx.stroke();ctx.beginPath();ctx.moveTo(bx,H*.4);ctx.lineTo(bx-L*.06,H*.4+L*.12);ctx.stroke();}}
  if(f.shape==='puffer'&&!silhouette){ctx.fillStyle=shade(body,-.25);for(let i=0;i<18;i++){const a=i/18*TAU,rx=L*.4,ry=H/2;const px=L*.04+Math.cos(a)*rx,py=Math.sin(a)*ry;ctx.beginPath();ctx.moveTo(px+Math.cos(a+.25)*L*.02,py+Math.sin(a+.25)*L*.02);ctx.lineTo(px+Math.cos(a)*L*.08,py+Math.sin(a)*L*.08);ctx.lineTo(px+Math.cos(a-.25)*L*.02,py+Math.sin(a-.25)*L*.02);ctx.fill();}}
  if(f.shape==='sword'){ctx.fillStyle=fill(shade(body,-.1));ctx.beginPath();ctx.moveTo(L*.44,-H*.08);ctx.lineTo(L*.86,-H*.01);ctx.lineTo(L*.44,H*.06);ctx.closePath();ctx.fill();if(!silhouette){ctx.strokeStyle=outline;ctx.stroke();}}
  // body
  ctx.shadowBlur=glowCol&&!silhouette?L*.08:0;
  bodyPath(ctx,L,H,f.shape);
  if(silhouette){ctx.fillStyle=fill('');ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=Math.max(1,L*.009);ctx.stroke();ctx.save();ctx.clip();
   // A restrained caustic glint makes distant silhouettes readable without turning them into fully lit fish.
   const shimmer=.5+.5*Math.sin(t*1.7+(f.index||0)*.37),wash=ctx.createLinearGradient(0,-H*.55,0,H*.12);
   wash.addColorStop(0,'rgba(190,225,255,'+(.11+.07*shimmer)+')');wash.addColorStop(1,'rgba(190,225,255,0)');ctx.fillStyle=wash;ctx.fillRect(-L,-H,L*2,H*2);
   ctx.strokeStyle='rgba(225,245,255,'+(.12+.08*shimmer)+')';ctx.lineWidth=Math.max(.8,L*.006);ctx.beginPath();ctx.moveTo(L*.27,-H*.36);ctx.quadraticCurveTo(-L*.02,-H*.57,-L*.31,-H*.29);ctx.stroke();
   ctx.strokeStyle='rgba(185,220,245,'+(.07+.05*shimmer)+')';ctx.lineWidth=Math.max(.65,L*.004);ctx.beginPath();ctx.moveTo(L*.18,H*.08);ctx.quadraticCurveTo(-L*.04,H*.24,-L*.28,H*.12);ctx.stroke();
   ctx.restore();ctx.restore();return;}
  ctx.save();ctx.clip();ctx.shadowBlur=0;pattern(ctx,f,L,H,t);ctx.restore();
  ctx.shadowBlur=0;bodyPath(ctx,L,H,f.shape);ctx.strokeStyle=outline;ctx.lineWidth=lw*1.15;ctx.stroke();
  // Three fine gill folds add a little life without cluttering small fish.
  ctx.save();bodyPath(ctx,L,H,f.shape);ctx.clip();ctx.strokeStyle=rgba('#000000',.15);ctx.lineWidth=Math.max(.7,lw*.72);
  for(let gill=0;gill<3;gill++){const gx=L*(.19+gill*.035);ctx.beginPath();ctx.moveTo(gx,-H*.28);ctx.quadraticCurveTo(gx-L*.045,0,gx,H*.28);ctx.stroke();}
  ctx.restore();
  if(f.shape!=='puffer'){const fx=L*.12,fy=H*.12;ctx.fillStyle=rgba(fin,.85);ctx.beginPath();ctx.moveTo(fx,fy);ctx.quadraticCurveTo(fx-L*.1,fy+H*.14+wag*L*.015,fx-L*.12,fy+H*.02);ctx.quadraticCurveTo(fx-L*.05,fy-H*.02,fx,fy);ctx.fill();ctx.strokeStyle=rgba('#000000',.25);ctx.lineWidth=lw*.8;ctx.stroke();}
  // face
  const er=Math.max(1.4,Math.min(L*.065,H*.24))*(f.shape==='angler'?.7:1);
  const ex=f.shape==='puffer'?L*.26:L*.33,ey=-H*(f.shape==='round'||f.shape==='tall'?.14:.1);
  if(f.shape==='cat'){ctx.strokeStyle=shade(body,-.45);ctx.lineWidth=Math.max(1,L*.012);for(const [dy,len] of [[.02,.26],[.08,.2],[-.02,.18]]){ctx.beginPath();ctx.moveTo(L*.47,H*dy);ctx.quadraticCurveTo(L*.56,H*(dy+.25)+wag*2,L*(.47+len*.5),H*(dy+.55));ctx.stroke();}}
  if(f.shape==='angler'){
   ctx.strokeStyle=shade(body,-.3);ctx.lineWidth=Math.max(1,L*.015);ctx.beginPath();ctx.moveTo(L*.2,-H*.42);ctx.quadraticCurveTo(L*.45,-H*.95,L*.62,-H*.5);ctx.stroke();
   ctx.fillStyle=acc;ctx.shadowColor=acc;ctx.shadowBlur=L*.25;ctx.beginPath();ctx.arc(L*.62,-H*.48,L*.05*(1+.12*Math.sin(t*5)),0,TAU);ctx.fill();ctx.shadowBlur=0;
   ctx.fillStyle='#1a1026';ctx.beginPath();ctx.moveTo(L*.5,H*.02);ctx.quadraticCurveTo(L*.32,H*.32,L*.12,H*.18);ctx.quadraticCurveTo(L*.32,H*.12,L*.5,H*.02);ctx.fill();
   ctx.fillStyle='#ffffff';for(let i=0;i<5;i++){const tx=L*(.44-i*.065);ctx.beginPath();ctx.moveTo(tx,H*.06);ctx.lineTo(tx-L*.012,H*.15);ctx.lineTo(tx-L*.025,H*.07);ctx.fill();}
  }
  eye(ctx,ex,ey,er,f.spot==='lagoon');
  // Each fish blinks on its own gentle cycle; the stagger keeps a school from blinking in sync.
  const blinkPhase=(t+(f.index||0)*.31)%4.1;
  const blink=blinkPhase<.16?Math.sin(blinkPhase/.16*Math.PI):0;
  if(blink>.04){
   ctx.fillStyle=body;ctx.beginPath();ctx.ellipse(ex,ey,er*1.08,Math.max(.35,er*(1-blink*.96)),0,0,TAU);ctx.fill();
   ctx.strokeStyle=shade(body,-.32);ctx.lineWidth=Math.max(.8,L*.009);ctx.beginPath();ctx.moveTo(ex-er,ey);ctx.quadraticCurveTo(ex,ey+er*.12,ex+er,ey);ctx.stroke();
  }
  // little smile
  if(f.shape!=='angler'){ctx.strokeStyle=shade(body,-.5);ctx.lineWidth=Math.max(.8,L*.011);ctx.beginPath();ctx.arc(L*(f.shape==='puffer'?.4:.44),H*(f.shape==='cat'?.16:.06),L*.03,.3,1.6);ctx.stroke();}
  if(f.shape==='puffer'){ctx.fillStyle='rgba(255,120,150,.45)';ctx.beginPath();ctx.arc(L*.3,H*.12,L*.045,0,TAU);ctx.fill();}
  ctx.restore();
 }
 function drawEel(ctx,f,L,t,silhouette,fill,outline,lw){
  const [body,belly,fin,acc]=f.colors,th=L*.1,n=22,pts=[];
  for(let i=0;i<=n;i++){const u=i/n,x=L*.5-u*L,y=Math.sin(u*TAU*1.2-t*6)*L*.05*u;pts.push([x,y]);}
  ctx.lineCap='round';
  if(!silhouette){ctx.strokeStyle=rgba(fin,.85);ctx.lineWidth=th*1.5;ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y-th*.25):ctx.moveTo(x,y-th*.25));ctx.stroke();}
  ctx.strokeStyle=outline;ctx.lineWidth=th+lw*2;ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();
  if(silhouette)return;
  ctx.strokeStyle=body;ctx.lineWidth=th;ctx.stroke();
  ctx.strokeStyle=belly;ctx.lineWidth=th*.35;ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y+th*.22):ctx.moveTo(x,y+th*.22));ctx.stroke();
  if(f.pattern==='zap'){ctx.strokeStyle=acc;ctx.shadowColor=acc;ctx.shadowBlur=L*.05;ctx.lineWidth=Math.max(1,th*.18);ctx.beginPath();pts.forEach(([x,y],i)=>{const yy=y+(i%2?-1:1)*th*.25;i?ctx.lineTo(x,yy):ctx.moveTo(x,yy);});ctx.stroke();ctx.shadowBlur=0;}
  else{ctx.fillStyle=rgba(acc,.6);for(let i=2;i<n;i+=2){const [x,y]=pts[i];ctx.beginPath();ctx.arc(x,y-th*.1,th*.12,0,TAU);ctx.fill();}}
  ctx.fillStyle=body;ctx.beginPath();ctx.ellipse(L*.5,0,th*.85,th*.65,0,0,TAU);ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=lw;ctx.stroke();
  eye(ctx,L*.53,-th*.18,Math.max(1.2,th*.32),f.spot==='lagoon');
 }
 function drawRay(ctx,f,L,t,silhouette,fill,outline,lw){
  const [body,belly,fin,acc]=f.colors,W=L*.95,flap=Math.sin(t*2.4)*.12;
  ctx.save();
  // tail
  ctx.strokeStyle=silhouette?fill(''):shade(body,-.2);ctx.lineWidth=Math.max(1,L*.015);ctx.beginPath();ctx.moveTo(-L*.2,0);ctx.quadraticCurveTo(-L*.55,Math.sin(t*3)*L*.05,-L*.75,Math.sin(t*3+1)*L*.08);ctx.stroke();
  ctx.beginPath();ctx.moveTo(L*.38,0);
  ctx.bezierCurveTo(L*.3,-W*.18,L*.05,-W*(.5+flap),-L*.05,-W*(.52+flap));
  ctx.bezierCurveTo(-L*.08,-W*.3,-L*.2,-W*.1,-L*.24,0);
  ctx.bezierCurveTo(-L*.2,W*.1,-L*.08,W*.3,-L*.05,W*(.52-flap));
  ctx.bezierCurveTo(L*.05,W*(.5-flap),L*.3,W*.18,L*.38,0);ctx.closePath();
  if(silhouette){ctx.fillStyle=fill('');ctx.fill();ctx.strokeStyle=outline;ctx.lineWidth=Math.max(1,L*.009);ctx.stroke();ctx.restore();return;}
  const g=ctx.createRadialGradient(L*.1,0,0,0,0,W*.6);g.addColorStop(0,shade(body,.25));g.addColorStop(1,body);ctx.fillStyle=g;ctx.fill();
  ctx.save();ctx.clip();
  if(f.pattern==='galaxy'){for(let i=0;i<30;i++){ctx.fillStyle='rgba(255,255,255,'+(.4+.5*hash(i))+')';ctx.beginPath();ctx.arc(lerp(-L*.2,L*.3,hash(i*2.1)),lerp(-W*.45,W*.45,hash(i*3.7)),L*.007*(1+hash(i)),0,TAU);ctx.fill();}ctx.fillStyle=rgba(acc,.25);ctx.beginPath();ctx.ellipse(L*.05,0,L*.18,W*.2,0,0,TAU);ctx.fill();}
  else{ctx.fillStyle=rgba(belly,.5);ctx.beginPath();ctx.ellipse(L*.2,-W*.18,L*.08,W*.08,.4,0,TAU);ctx.fill();ctx.beginPath();ctx.ellipse(L*.2,W*.18,L*.08,W*.08,-.4,0,TAU);ctx.fill();}
  ctx.restore();ctx.strokeStyle=outline;ctx.lineWidth=lw*1.1;ctx.stroke();
  eye(ctx,L*.3,-W*.07,Math.max(1.2,L*.035),true);eye(ctx,L*.3,W*.07,Math.max(1.2,L*.035),true);
  ctx.restore();
 }

 // ---------- scenes ----------
 const THEMES={
  lake:{sky:['#58b8ff','#a8dcff','#e8f7ff'],water:['#5fc4ec','#2f93cf','#1a5f9c'],sun:'#fff3b0',hill:['#7fcf6a','#5aa94e','#3e8240'],glint:'#ffffff',deck:'#c98a4b'},
  reef:{sky:['#ff7a6a','#ffa36a','#ffe0a0'],water:['#3fe0d6','#18b0c8','#0c6f9c'],sun:'#fff0a0',hill:['#2a6a6a','#1e5458','#173f45'],glint:'#fff6d0',deck:'#d8a25e'},
  lagoon:{sky:['#120c3c','#2a1f6e','#5a3d9a'],water:['#3a3f9a','#232a6e','#101540'],sun:'#f2f4ff',hill:['#2a2058','#1d1645','#140f33'],glint:'#9ff4ff',deck:'#8a6a52'}
 };
 function layout(w,h){
  const portrait=h>w*1.1;
  const horizon=h*(portrait?.33:.4),deckY=h*(portrait?.8:.82);
  return {portrait,horizon,deckY};
 }
 // Where on the water a point d (0 near the boat .. 1 far) sits on screen.
 function waterPoint(w,h,d,side=0){
  const {horizon,deckY,portrait}=layout(w,h);
  const near=deckY+h*.01,far=horizon+h*.07,e=Math.pow(clamp(d,0,1.2),.85);
  const y=lerp(near,far,e),x=w*(portrait?.56:.58)+side*w*.2*(1-e*.6)+w*.05*e;
  return {x,y,scale:lerp(1,.38,e)};
 }
 function blend(hex,other,amount){
  const a=parseInt(hex.slice(1),16),b=parseInt(other.slice(1),16),mix=(x,y)=>Math.round(x+(y-x)*amount);
  return 'rgb('+mix(a>>16&255,b>>16&255)+','+mix(a>>8&255,b>>8&255)+','+mix(a&255,b&255)+')';
 }
 function timeTheme(theme,spot,hour){
  const night=spot==='lagoon'||hour<5||hour>=20,dawn=!night&&(hour<8||hour>=17);
  return {...theme,sky:theme.sky.map(c=>night?shade(c,-.38):dawn?blend(c,'#ffb17d',.3):c),
   water:theme.water.map(c=>night?shade(c,-.28):dawn?blend(c,'#ffbd8a',.12):c),
   sun:night?'#e4eaff':dawn?'#ffd2a0':theme.sun,night,dawn};
 }
 function drawSky(ctx,w,h,th,spot,t){
  const {horizon}=layout(w,h);
  const g=ctx.createLinearGradient(0,0,0,horizon);g.addColorStop(0,th.sky[0]);g.addColorStop(.6,th.sky[1]);g.addColorStop(1,th.sky[2]);
  ctx.fillStyle=g;ctx.fillRect(0,0,w,horizon+2);
  const R=Math.min(w,h);
  if(th.night&&spot!=='lagoon'){
   for(let i=0;i<65;i++){const x=hash(i*1.3)*w,y=hash(i*3.3)*horizon*.9,twinkle=.28+.72*Math.pow(Math.abs(Math.sin(t*.7+i*1.37)),1.6),r=R*.0018*(1+hash(i*9)*1.4);ctx.fillStyle='rgba(255,255,255,'+twinkle*.82+')';ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();if(i%11===0){ctx.strokeStyle='rgba(225,235,255,'+twinkle*.38+')';ctx.lineWidth=Math.max(.7,R*.0012);ctx.beginPath();ctx.moveTo(x-r*2.8,y);ctx.lineTo(x+r*2.8,y);ctx.moveTo(x,y-r*2.8);ctx.lineTo(x,y+r*2.8);ctx.stroke();}}
  }
  if(spot==='lagoon'){
   for(let i=0;i<90;i++){const x=hash(i)*w,y=hash(i*3.3)*horizon*.95,tw=.32+.68*Math.pow(Math.abs(Math.sin(t*(.6+hash(i*7))*2+i)),1.45),r=R*.0018*(1+hash(i*9)*1.4);ctx.fillStyle='rgba(255,255,255,'+tw*.86+')';ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();if(i%15===0){ctx.strokeStyle='rgba(220,230,255,'+tw*.34+')';ctx.lineWidth=Math.max(.7,R*.0012);ctx.beginPath();ctx.moveTo(x-r*3,y);ctx.lineTo(x+r*3,y);ctx.moveTo(x,y-r*3);ctx.lineTo(x,y+r*3);ctx.stroke();}}
   const mx=w*.78,my=horizon*.36,mr=R*.075;
   const halo=ctx.createRadialGradient(mx,my,mr*.6,mx,my,mr*4);halo.addColorStop(0,'rgba(220,230,255,.45)');halo.addColorStop(1,'rgba(220,230,255,0)');ctx.fillStyle=halo;ctx.fillRect(0,0,w,horizon);
   ctx.fillStyle='#f4f6ff';ctx.beginPath();ctx.arc(mx,my,mr,0,TAU);ctx.fill();
   ctx.fillStyle='rgba(180,190,230,.5)';for(const [dx,dy,r] of [[-.3,-.2,.18],[.25,.15,.22],[-.05,.35,.12]]){ctx.beginPath();ctx.arc(mx+dx*mr,my+dy*mr,r*mr,0,TAU);ctx.fill();}
  }else{
   const sx=spot==='reef'?w*.68:w*.82,sy=spot==='reef'?horizon*.82:horizon*.28,sr=R*(spot==='reef'?.11:.07);
   const glow=ctx.createRadialGradient(sx,sy,sr*.5,sx,sy,sr*5);glow.addColorStop(0,rgba(th.sun,.7));glow.addColorStop(1,rgba(th.sun,0));ctx.fillStyle=glow;ctx.fillRect(0,0,w,horizon);
   ctx.fillStyle=th.sun;ctx.beginPath();ctx.arc(sx,sy,sr,0,TAU);ctx.fill();
   // drifting clouds
   for(let i=0;i<5;i++){
    const cw=R*(.16+hash(i*5)*.14),x=((hash(i)*1.4*w+t*w*.006*(1+hash(i*2)))%(w+cw*2))-cw,y=horizon*(.12+hash(i*3)*.42);
    // A cool underside and warm upper rim give each drifting cloud a soft, layered volume.
    ctx.fillStyle=spot==='reef'?'rgba(185,139,145,.2)':'rgba(91,119,145,.13)';
    ctx.beginPath();ctx.ellipse(x,y+cw*.045,cw*.48,cw*.105,0,0,TAU);ctx.fill();
    ctx.fillStyle=spot==='reef'?'rgba(255,214,200,.75)':'rgba(255,255,255,.92)';
    ctx.beginPath();ctx.ellipse(x,y,cw*.5,cw*.16,0,0,TAU);ctx.ellipse(x-cw*.2,y-cw*.08,cw*.22,cw*.16,0,0,TAU);ctx.ellipse(x+cw*.12,y-cw*.12,cw*.25,cw*.19,0,0,TAU);ctx.fill();
    ctx.strokeStyle=spot==='reef'?'rgba(255,244,229,.48)':'rgba(255,255,255,.58)';ctx.lineWidth=Math.max(1,R*.0025);
    ctx.beginPath();ctx.arc(x-cw*.18,y-cw*.055,cw*.16,Math.PI*1.08,Math.PI*1.72);ctx.stroke();
    ctx.beginPath();ctx.arc(x+cw*.12,y-cw*.095,cw*.18,Math.PI*1.12,Math.PI*1.72);ctx.stroke();
   }
  }
 }
 // Atmospheric skyline: distant birds, high cloud ribbons and an occasional meteor.
 function drawSkyAtmosphere(ctx,w,h,th,spot,t){
  const {horizon}=layout(w,h),R=Math.min(w,h);ctx.save();ctx.beginPath();ctx.rect(0,0,w,horizon);ctx.clip();
  for(let i=0;i<4;i++){const y=horizon*(.18+i*.13),x=((hash(i*8.1)*w+t*w*(.002+i*.0005))%(w+R*.5))-R*.25,len=R*(.24+hash(i*3.7)*.2);
   ctx.strokeStyle=th.night?'rgba(190,205,255,.09)':spot==='reef'?'rgba(255,239,220,.2)':'rgba(255,255,255,.22)';ctx.lineWidth=Math.max(1,R*.012);ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+len*.28,y-R*.018,x+len*.68,y+R*.012,x+len,y-R*.006);ctx.stroke();}
  // A thin atmospheric veil softens the horizon and separates distant land from water.
  const haze=ctx.createLinearGradient(0,horizon-R*.055,0,horizon+R*.025);
  haze.addColorStop(0,'rgba(255,255,255,0)');haze.addColorStop(.72,th.night?'rgba(178,194,255,.07)':spot==='reef'?'rgba(255,220,183,.17)':'rgba(224,246,255,.16)');haze.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=haze;ctx.fillRect(0,horizon-R*.055,w,R*.08);
  if(!th.night){for(let flock=0;flock<2;flock++){const x=((hash(flock*12+4)*w+t*w*(.012+flock*.004))%(w+R*.2))-R*.1,y=horizon*(.24+flock*.2)+Math.sin(t*.7+flock)*R*.008;
    ctx.strokeStyle=spot==='reef'?'rgba(91,73,72,.58)':'rgba(35,65,78,.55)';ctx.lineWidth=Math.max(1,R*.003);ctx.lineCap='round';
    for(let bird=0;bird<3;bird++){const bx=x+bird*R*.025,by=y+Math.abs(bird-1)*R*.009,wing=R*(.012+.003*Math.sin(t*3+bird));ctx.beginPath();ctx.moveTo(bx-wing,by+wing*.25);ctx.quadraticCurveTo(bx,by-wing*.45,bx+wing,by+wing*.25);ctx.stroke();}}}
  else if(spot!=='lagoon'){const cycle=(t%17)/17;if(cycle<.12){const p=cycle/.12,x=lerp(w*.18,w*.48,p),y=lerp(horizon*.16,horizon*.42,p),a=1-p,grad=ctx.createLinearGradient(x-R*.12,y-R*.05,x,y);grad.addColorStop(0,'rgba(210,225,255,0)');grad.addColorStop(1,'rgba(235,242,255,'+a*.9+')');ctx.strokeStyle=grad;ctx.lineWidth=Math.max(1,R*.004);ctx.beginPath();ctx.moveTo(x-R*.12,y-R*.05);ctx.lineTo(x,y);ctx.stroke();}}
  ctx.restore();
 }
 // Fine foam glints along the near edges frame the water without blocking casts.
 function drawWaterEdge(ctx,w,h,th,spot,t){
  const {horizon,deckY}=layout(w,h),R=Math.min(w,h);ctx.save();ctx.beginPath();ctx.rect(0,horizon,w,deckY-horizon);ctx.clip();
  // A broken, continuous foam seam ties the small shoreline glints together.
  ctx.strokeStyle=spot==='lagoon'?'rgba(204,220,255,.2)':spot==='reef'?'rgba(255,246,220,.3)':'rgba(239,255,255,.25)';
  ctx.lineWidth=Math.max(1,R*.003);ctx.beginPath();
  for(let x=0;x<=w;x+=R*.035){const u=x/w,y=deckY-R*(.025+.009*Math.sin(u*TAU*3+t*.8)+.004*Math.sin(u*TAU*8-t*1.1));if(x===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}
  ctx.stroke();
  for(let side=0;side<2;side++){const sign=side?-1:1;for(let i=0;i<9;i++){const u=i/8,x=side?w-u*R*.2:u*R*.2,y=deckY-R*(.035+u*.018)+Math.sin(t*1.4+i*.8)*R*.003,width=R*(.018+hash(i+side*9)*.018);
   ctx.strokeStyle=spot==='lagoon'?'rgba(190,218,255,.24)':spot==='reef'?'rgba(255,244,213,.34)':'rgba(236,255,255,.32)';ctx.lineWidth=Math.max(1,R*.004);ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+sign*width*.5,y-R*.004,x+sign*width,y);ctx.stroke();
   if(i%2===0){ctx.fillStyle=spot==='lagoon'?'rgba(195,225,255,.22)':'rgba(255,255,255,.28)';ctx.beginPath();ctx.arc(x+sign*width*.55,y-R*.003,R*.0035,0,TAU);ctx.fill();}}}
  ctx.restore();
 }
 function drawShore(ctx,w,h,th,spot,t){
  const {horizon}=layout(w,h);
  for(let layer=0;layer<3;layer++){
   ctx.fillStyle=th.hill[layer];ctx.beginPath();ctx.moveTo(0,horizon);
   const amp=h*(.05-layer*.012),base=horizon-h*(.005+layer*.0);
   for(let x=0;x<=w;x+=w/40){const k=x/w;const y=base-amp*(.55+.45*Math.sin(k*(4+layer*2.3)+layer*1.7))*(spot==='reef'?Math.max(0,1-Math.abs(k-(.22+layer*.25))*3.2):1);ctx.lineTo(x,y);}
   ctx.lineTo(w,horizon+1);ctx.closePath();ctx.fill();
  }
  if(spot==='lake'){ // pines on the far shore
   // Layered pine shoreline: three overlapping bough tiers keep the distant tree line soft.
   // Wind moves only the tree tips, preserving a calm, distant skyline; inner boughs sway with them.
   for(let i=0;i<26;i++){const x=hash(i*2.2)*w,s=h*(.02+hash(i*5.1)*.025),y=horizon-h*.012,sway=Math.sin(t*.7+i*.8)*s*.07;ctx.fillStyle='#244f35';ctx.fillRect(x-s*.035,y-s*.35,s*.07,s*.4);for(let tier=0;tier<3;tier++){const ty=y-s*(.55+tier*.52),spread=s*(.62-tier*.12),lean=sway*(.35+tier*.22);ctx.fillStyle=(i+tier)%2?'#347b43':'#286b3b';ctx.beginPath();ctx.moveTo(x+lean,ty-s*.9);ctx.quadraticCurveTo(x+spread*.9+lean*.3,ty-s*.25,x+spread,ty);ctx.lineTo(x-spread,ty);ctx.quadraticCurveTo(x-spread*.9+lean*.3,ty-s*.25,x+lean,ty-s*.9);ctx.fill();ctx.strokeStyle='rgba(183,226,156,.16)';ctx.lineWidth=Math.max(.7,s*.035);ctx.beginPath();ctx.moveTo(x+lean,ty-s*.72);ctx.lineTo(x+lean,ty-s*.12);ctx.stroke();}}
  }else if(spot==='reef'){ // palm island
   const ix=w*.22,iy=horizon-h*.004;ctx.fillStyle='#f2d49a';ctx.beginPath();ctx.ellipse(ix,iy,w*.09,h*.012,0,Math.PI,TAU);ctx.fill();
   for(const [dx,hh,lean] of [[-.02,.1,-.25],[.02,.08,.2]]){
    const bx=ix+dx*w,wind=Math.sin(t*.82+dx*19)*h*.0025,topX=bx+lean*h*.08+wind,top=iy-h*hh;
    ctx.strokeStyle='#6b4a2a';ctx.lineWidth=Math.max(2,h*.006);ctx.beginPath();ctx.moveTo(bx,iy);ctx.quadraticCurveTo(bx+lean*h*.05+wind*.35,iy-h*hh*.5,topX,top);ctx.stroke();
    ctx.strokeStyle='#1f6a4a';ctx.lineWidth=Math.max(2,h*.007);
    for(let k=0;k<6;k++){
     const phase=t*.92+k*.73+dx*23,a=-Math.PI/2+(k-2.5)*.55+Math.sin(phase)*.09;
     const rootX=topX,rootY=top,midX=rootX+Math.cos(a)*h*.05,midY=rootY+Math.sin(a)*h*.04-h*.01;
     const tipX=rootX+Math.cos(a)*h*.07+Math.sin(phase)*h*.009,tipY=rootY+Math.sin(a)*h*.03+h*.025;
     ctx.beginPath();ctx.moveTo(rootX,rootY);ctx.quadraticCurveTo(midX,midY,tipX,tipY);ctx.stroke();
     ctx.strokeStyle='rgba(191,235,185,.24)';ctx.lineWidth=Math.max(1,h*.0015);ctx.beginPath();ctx.moveTo(rootX,rootY);ctx.quadraticCurveTo(midX*.55+rootX*.45,midY*.55+rootY*.45,tipX*.82+rootX*.18,tipY*.82+rootY*.18);ctx.stroke();
     ctx.strokeStyle='#1f6a4a';ctx.lineWidth=Math.max(2,h*.007);
    }
   }
  }else{ // willow trees and fireflies
   // Heavy willow crowns drift slowly in the night breeze.
   // willow hanging tendrils trail beneath the crowns in the lagoon breeze.
   for(let i=0;i<7;i++){const x=hash(i*4.4)*w,y=horizon,s=h*(.05+hash(i)*.04),sway=Math.sin(t*.48+i*1.3)*s*.07;ctx.fillStyle='#1a1440';ctx.beginPath();ctx.ellipse(x+sway,y-s,s*.9,s*.75,0,0,TAU);ctx.fill();ctx.strokeStyle='#241b50';ctx.lineWidth=Math.max(1,s*.12);ctx.beginPath();ctx.moveTo(x,y-s*.4);ctx.quadraticCurveTo(x+sway*.45,y-s*.18,x+sway,y);ctx.stroke();for(let vine=0;vine<5;vine++){const vx=x+sway+(vine-2)*s*.25,drop=s*(.42+.12*Math.sin(vine*2+i));ctx.strokeStyle=vine%2?'rgba(92,112,150,.72)':'rgba(128,113,174,.72)';ctx.lineWidth=Math.max(1,s*.035);ctx.beginPath();ctx.moveTo(vx,y-s*.62);ctx.quadraticCurveTo(vx+Math.sin(t*.8+vine+i)*s*.08,y-drop*.55,vx+Math.sin(t*1.1+vine*1.7)*s*.1,y+drop*.55);ctx.stroke();}}
  }
 }
 function drawWater(ctx,w,h,th,spot,t){
  const {horizon,deckY}=layout(w,h),R=Math.min(w,h);
  const g=ctx.createLinearGradient(0,horizon,0,h);g.addColorStop(0,th.water[0]);g.addColorStop(.35,th.water[1]);g.addColorStop(1,th.water[2]);
  ctx.fillStyle=g;ctx.fillRect(0,horizon,w,h-horizon);
  drawUnderwaterLife(ctx,w,h,spot,t,th.night);
  // reflection of the sun or moon
  const sx=spot==='reef'?w*.68:spot==='lagoon'?w*.78:w*.82;
  const rg=ctx.createLinearGradient(0,horizon,0,deckY);rg.addColorStop(0,rgba(th.sun,spot==='reef'?.65:.4));rg.addColorStop(1,rgba(th.sun,0));
  ctx.fillStyle=rg;
  for(let i=0;i<16;i++){const y=lerp(horizon+2,deckY,i/16),ww=w*(.02+i*.006)*(1+.3*Math.sin(t*2+i));ctx.fillRect(sx-ww/2+Math.sin(t*1.3+i*2)*w*.01,y,ww,h*.006);}
  // Broken, wind-shifted highlights make the sun path read as moving water.
  ctx.lineCap='round';
  for(let i=0;i<24;i++){
   const d=i/23,y=lerp(horizon+h*.025,deckY-h*.025,d),spread=w*(.018+d*.17);
   const drift=Math.sin(t*.9+i*1.71)*spread*.34;
   const x=sx+drift+(hash(i*6.7)-.5)*spread;
   const len=w*(.008+d*.025)*(.45+.55*Math.abs(Math.sin(t*1.8+i*2.3)));
   const alpha=(spot==='reef'?.22:.15)*(1-d*.45)*(.45+.55*Math.max(0,Math.sin(t*1.4+i*1.9)));
   ctx.strokeStyle=rgba(th.glint,alpha);ctx.lineWidth=Math.max(1,h*(.0015+d*.0018));
   ctx.beginPath();ctx.moveTo(x-len*.5,y);ctx.quadraticCurveTo(x,y-h*.002*Math.sin(t+i),x+len*.5,y);ctx.stroke();
  }
  // wave lines
  ctx.lineCap='round';
  for(let i=0;i<46;i++){
   const d=hash(i*1.31),y=lerp(horizon+h*.01,deckY,Math.pow(d,1.6)),k=(y-horizon)/(deckY-horizon),len=w*(.015+.05*k),x=((hash(i*7.7)*w+t*w*.01*(1+k))%(w+len))-len;
   ctx.strokeStyle=rgba(th.glint,.18+.25*k);ctx.lineWidth=Math.max(1,h*.002*(1+k*2));
   ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+len/2,y-h*.004*(1+k*2)*(1+Math.sin(t*2+i)),x+len,y);ctx.stroke();
  }
  // sparkles
  for(let i=0;i<24;i++){const a=Math.max(0,Math.sin(t*2.2+i*1.7));if(a<.6)continue;const x=hash(i*9.1)*w,y=lerp(horizon+h*.02,deckY,hash(i*2.9));ctx.fillStyle=rgba(th.glint,(a-.6)*2);const s=h*.004*(1+(y-horizon)/h*3);ctx.beginPath();ctx.moveTo(x-s*2,y);ctx.lineTo(x,y-s*.6);ctx.lineTo(x+s*2,y);ctx.lineTo(x,y+s*.6);ctx.fill();}
  if(spot==='lake'){ // lily pads
   for(const [px,py,r] of [[.08,.72,.05],[.16,.78,.035],[.92,.68,.04],[.85,.75,.03]]){const x=w*px,y=lerp(horizon,deckY,py),rr=Math.min(w,h)*r;
    // Soft concentric rings drift outward from each floating leaf.
    for(let ring=0;ring<2;ring++){const phase=(t*.45+ring*.5+px*4)%1;ctx.strokeStyle='rgba(220,248,255,'+(.18*(1-phase))+')';ctx.lineWidth=Math.max(.7,rr*.018);ctx.beginPath();ctx.ellipse(x,y+rr*.18,rr*(.65+phase*.9),rr*(.13+phase*.1),0,0,TAU);ctx.stroke();}
    ctx.fillStyle='#3e9a4a';ctx.beginPath();ctx.ellipse(x,y,rr,rr*.38,0,.3,TAU-.1);ctx.lineTo(x,y);ctx.fill();ctx.fillStyle='#5cba5c';ctx.beginPath();ctx.ellipse(x-rr*.1,y-rr*.05,rr*.6,rr*.2,0,0,TAU);ctx.fill();ctx.strokeStyle='rgba(220,255,210,.42)';ctx.lineWidth=Math.max(.7,rr*.025);ctx.beginPath();ctx.moveTo(x-rr*.42,y-rr*.03);ctx.lineTo(x+rr*.45,y+rr*.02);ctx.stroke();if(px<.1){ctx.fillStyle='#ffb3d1';ctx.beginPath();ctx.arc(x+rr*.3,y-rr*.12,rr*.18,0,TAU);ctx.fill();}}
  }else if(spot==='reef'){ // coral under the clear water
   // reef coral current and highlights make the shallow garden feel gently alive.
   for(let i=0;i<9;i++){const x=hash(i*3.7)*w,y=lerp(horizon,deckY,.6+hash(i)*.35),s=Math.min(w,h)*(.03+hash(i*2)*.03),current=Math.sin(t*.72+i*1.4)*s*.12;ctx.fillStyle=['rgba(255,110,150,.35)','rgba(255,200,90,.32)','rgba(160,110,255,.3)'][i%3];for(let k=0;k<5;k++){const bend=Math.sin(t*.8+i+k*.7)*s*.1;ctx.beginPath();ctx.ellipse(x+(k-2)*s*.35+current+bend,y-s*.3*Math.abs(Math.sin(k)),s*.18,s*.45,(k-2)*.3+Math.sin(t+i+k)*.04,0,TAU);ctx.fill();ctx.strokeStyle='rgba(255,245,226,.34)';ctx.lineWidth=Math.max(.7,s*.035);ctx.beginPath();ctx.moveTo(x+(k-2)*s*.35+current+bend,y-s*.18);ctx.lineTo(x+(k-2)*s*.35+current+bend+s*.025,y-s*.52);ctx.stroke();}}
   // Sunlit sand shelves and tiny shell fans add a shallow-water foreground beneath the coral.
   for(let shelf=0;shelf<4;shelf++){const x=w*(.12+shelf*.24),y=lerp(horizon,deckY,.91+hash(shelf*2)*.035),rx=R*(.045+hash(shelf*5)*.025);ctx.fillStyle='rgba(246,211,153,.11)';ctx.beginPath();ctx.ellipse(x,y,rx,rx*.2,0,0,TAU);ctx.fill();ctx.strokeStyle='rgba(255,236,193,.3)';ctx.lineWidth=Math.max(.7,R*.0018);for(let rib=0;rib<4;rib++){const a=Math.PI*(.12+rib*.24);ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+Math.cos(a)*rx*.35,y-Math.sin(a)*rx*.1,x+Math.cos(a)*rx*.8,y-Math.sin(a)*rx*.18);ctx.stroke();}}
  }else{ // glowing lily pads and fireflies
   // floating lagoon pads bob independently and catch a cool rim of moonlight.
   for(let i=0;i<5;i++){const x=w*(i<3?.04+i*.07:.84+(i-3)*.08),y=lerp(horizon,deckY,.62+hash(i)*.3),rr=Math.min(w,h)*.035,bob=Math.sin(t*1.25+i*1.8)*rr*.1;
    ctx.strokeStyle='rgba(196,231,255,.16)';ctx.lineWidth=Math.max(.7,rr*.025);ctx.beginPath();ctx.ellipse(x+bob,y+rr*.2,rr*(.8+.12*Math.sin(t+i)),rr*.16,0,0,TAU);ctx.stroke();
    ctx.fillStyle='rgba(80,220,200,.35)';ctx.beginPath();ctx.ellipse(x+bob,y,rr,rr*.35,Math.sin(t+i)*.06,0,TAU);ctx.fill();ctx.strokeStyle='rgba(198,255,233,.28)';ctx.lineWidth=Math.max(1,rr*.045);ctx.beginPath();ctx.arc(x+bob-rr*.12,y-rr*.04,rr*.58,Math.PI*1.12,Math.PI*1.78);ctx.stroke();ctx.strokeStyle='rgba(226,255,245,.22)';ctx.beginPath();ctx.moveTo(x+bob-rr*.35,y);ctx.lineTo(x+bob+rr*.38,y);ctx.stroke();}
   for(let i=0;i<18;i++){const x=(hash(i*5.5)*w+Math.sin(t*.5+i)*w*.03),y=horizon-h*.06+Math.sin(t*.8+i*2)*h*.05+hash(i)*h*.25,a=.4+.6*Math.abs(Math.sin(t*2+i));ctx.fillStyle='rgba(255,250,150,'+a+')';ctx.shadowColor='#fff68a';ctx.shadowBlur=8;ctx.beginPath();ctx.arc(x,y,Math.min(w,h)*.004,0,TAU);ctx.fill();}ctx.shadowBlur=0;
  }
 }
 // Layered underwater light, drifting shoals and rising bubbles give the water
 // a sense of depth without adding assets or touching fishing/gameplay rules.
 function drawUnderwaterLife(ctx,w,h,spot,t,night=false){
  const {horizon,deckY}=layout(w,h),R=Math.min(w,h);
  ctx.save();ctx.beginPath();ctx.rect(0,horizon,w,deckY-horizon);ctx.clip();
  // Sunbeams / moonbeams shift slowly across the water column.
  const beam=ctx.createLinearGradient(0,horizon,0,deckY);
  beam.addColorStop(0,night?'rgba(145,170,255,.09)':spot==='reef'?'rgba(255,255,220,.22)':'rgba(255,255,220,.2)');
  beam.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=beam;
  for(let i=0;i<7;i++){
   const x=w*(.08+i*.15)+Math.sin(t*.18+i*1.7)*w*.025;
   ctx.beginPath();ctx.moveTo(x,horizon);ctx.lineTo(x+w*.09,deckY);ctx.lineTo(x+w*.16,deckY);ctx.lineTo(x+w*.035,horizon);ctx.closePath();ctx.fill();
  }
  // Moving caustic ribbons: brightest in the shallow reef.
  for(let i=0;i<16;i++){
   const y=lerp(horizon+h*.12,deckY-h*.08,hash(i*2.8));
   const x=((hash(i*9.2)*w+t*w*(.008+hash(i)*.008))%(w+w*.18))-w*.09;
   const len=R*(.09+hash(i*3.4)*.16);
   ctx.strokeStyle=night?'rgba(180,205,255,.07)':spot==='reef'?'rgba(200,255,235,.16)':'rgba(220,250,255,.1)';
   ctx.lineWidth=Math.max(1,R*.006);ctx.beginPath();
   ctx.moveTo(x,y);ctx.bezierCurveTo(x+len*.3,y-R*.018,x+len*.7,y+R*.018,x+len,y-R*.004);ctx.stroke();
  }
  // Three little shoals swim at different depths and speeds.
  for(let shoal=0;shoal<3;shoal++){
   const y=lerp(horizon+h*.22,deckY-h*.16,shoal/2);
   const speed=(shoal%2?-.012:.009)*(1+shoal*.35),travel=((t*speed*w+shoal*w*.39)%(w*1.5)+w*1.5)%(w*1.5);
   const x=travel-w*.22,scale=R*(.018+shoal*.009);
   ctx.save();ctx.globalAlpha=.12+shoal*.035;ctx.fillStyle=spot==='lagoon'?'#d4d9ff':spot==='reef'?'#073c55':'#123e5d';
   for(let i=0;i<4;i++){
    const fx=x+i*scale*1.7,fy=y+Math.sin(t*1.2+i+shoal)*scale*.22;
    ctx.save();ctx.translate(fx,fy);if(speed<0)ctx.scale(-1,1);
    ctx.beginPath();ctx.moveTo(scale*.72,0);ctx.quadraticCurveTo(scale*.2,-scale*.48,-scale*.55,-scale*.22);
    ctx.quadraticCurveTo(-scale*.82,0,-scale*.55,scale*.22);ctx.quadraticCurveTo(scale*.2,scale*.48,scale*.72,0);
    ctx.closePath();ctx.fill();
    ctx.beginPath();ctx.moveTo(-scale*.48,0);ctx.lineTo(-scale*.92,-scale*.3);ctx.lineTo(-scale*.86,scale*.3);ctx.closePath();ctx.fill();
    ctx.restore();
   }
   ctx.restore();
  }
  // Bubble columns rise from plants and coral; each bubble catches a glint.
  for(let i=0;i<22;i++){
   const baseX=w*(.06+hash(i*4.1)*.88),phase=(t*(.055+hash(i*2.3)*.045)+hash(i*7.7))%1;
   const x=baseX+Math.sin(t*1.4+i)*R*.012,y=deckY-phase*(deckY-horizon)*.72;
   const r=R*(.0025+hash(i*3.3)*.0035);
   ctx.strokeStyle=spot==='lagoon'?'rgba(190,220,255,.32)':'rgba(235,255,255,.42)';
   ctx.lineWidth=Math.max(.8,R*.0018);ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.stroke();
   ctx.fillStyle='rgba(255,255,255,.3)';ctx.beginPath();ctx.arc(x-r*.3,y-r*.35,r*.22,0,TAU);ctx.fill();
  }
  ctx.restore();
 }
 function drawRipple(ctx,x,y,s,age,col){for(let k=0;k<3;k++){const a=(age*1.2+k*.33)%1;ctx.strokeStyle=rgba(col,(1-a)*.55);ctx.lineWidth=Math.max(1,s*.06);ctx.beginPath();ctx.ellipse(x,y,s*(.4+a*2.2),s*(.12+a*.65),0,0,TAU);ctx.stroke();}}
 // The bobber looks like Ball2: red on top, blue underneath.
 function drawBobber(ctx,x,y,s,{dunk=0,t=0}={}){
  ctx.save();ctx.translate(x,y+dunk*s*.7);
  ctx.fillStyle='rgba(0,0,0,.18)';ctx.beginPath();ctx.ellipse(0,s*.5,s*.9,s*.25,0,0,TAU);ctx.fill();
  ctx.beginPath();ctx.arc(0,0,s*.55,0,TAU);ctx.save();ctx.clip();
  // Red upper cap and blue submerged half stay distinct, like the real Ball2.
  const blue=ctx.createLinearGradient(0,0,0,s*.58);blue.addColorStop(0,'#4d8cff');blue.addColorStop(1,'#1748c4');
  ctx.fillStyle=blue;ctx.fillRect(-s,-s,s*2,s*2);
  const red=ctx.createLinearGradient(0,-s*.58,0,s*.08);red.addColorStop(0,'#ff7880');red.addColorStop(.55,'#ff3b4a');red.addColorStop(1,'#c91f38');
  ctx.fillStyle=red;ctx.fillRect(-s,-s,s*2,s);
  const g=ctx.createRadialGradient(-s*.2,-s*.3,0,-s*.08,-s*.08,s*.68);g.addColorStop(0,'rgba(255,255,255,.72)');g.addColorStop(.42,'rgba(255,255,255,.12)');g.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=g;ctx.fillRect(-s,-s,s*2,s*2);
  ctx.restore();
  // Bright meniscus and a cool reflected band make the float read as sitting in water.
  ctx.strokeStyle='rgba(225,247,255,.95)';ctx.lineWidth=Math.max(1.2,s*.075);ctx.beginPath();ctx.moveTo(-s*.53,0);ctx.quadraticCurveTo(-s*.18,s*.055,s*.04,0);ctx.quadraticCurveTo(s*.3,-s*.045,s*.53,0);ctx.stroke();
  ctx.strokeStyle='rgba(255,255,255,.5)';ctx.lineWidth=Math.max(1,s*.025);ctx.beginPath();ctx.arc(0,0,s*.55,-Math.PI*.88,-Math.PI*.18);ctx.stroke();
  ctx.strokeStyle='rgba(0,0,0,.42)';ctx.lineWidth=Math.max(1,s*.06);ctx.beginPath();ctx.arc(0,0,s*.55,0,TAU);ctx.stroke();
  ctx.fillStyle='#ffffff';ctx.fillRect(-s*.055,-s*.96,s*.11,s*.43);
  ctx.fillStyle='rgba(255,255,255,.9)';ctx.beginPath();ctx.ellipse(-s*.22,-s*.31,s*.12,s*.055,-.45,0,TAU);ctx.fill();
  // water line over the lower half
  ctx.restore();
 }
 function drawDeck(ctx,w,h,th,t){
  const {deckY}=layout(w,h),R=Math.min(w,h),bob=Math.sin(t*1.1)*h*.004;
  const y=deckY+bob;
  // gunwale (boat rim) and deck boards
  const g=ctx.createLinearGradient(0,y,0,h);g.addColorStop(0,shade(th.deck,.12));g.addColorStop(1,shade(th.deck,-.35));
  ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(-10,y+h*.02);ctx.quadraticCurveTo(w*.5,y-h*.03,w+10,y+h*.02);ctx.lineTo(w+10,h+10);ctx.lineTo(-10,h+10);ctx.closePath();ctx.fill();
  ctx.strokeStyle=shade(th.deck,-.45);ctx.lineWidth=Math.max(1,h*.003);
  for(let i=1;i<5;i++){const yy=lerp(y+h*.02,h,i/5);ctx.beginPath();ctx.moveTo(0,yy);ctx.lineTo(w,yy-h*.005);ctx.stroke();}
  // Perspective grain, board seams and paired brass fasteners give the bow deck a tactile finish.
  for(let plank=0;plank<5;plank++){const yy=lerp(y+h*.045,h*.98,(plank+1)/5);for(let grain=0;grain<5;grain++){const gx=w*(.045+grain*.19)+hash(plank*7+grain)*w*.018,len=w*(.045+hash(plank*11+grain*3)*.075);ctx.strokeStyle='rgba(255,231,190,.13)';ctx.lineWidth=Math.max(.7,h*.0014);ctx.beginPath();ctx.moveTo(gx,yy);ctx.quadraticCurveTo(gx+len*.5,yy-h*.003,gx+len,yy-h*.001);ctx.stroke();}for(const nx of [w*.055,w*.945]){ctx.fillStyle='rgba(55,42,33,.5)';ctx.beginPath();ctx.arc(nx,yy,h*.0028,0,TAU);ctx.fill();ctx.fillStyle='rgba(255,236,190,.55)';ctx.beginPath();ctx.arc(nx-h*.0007,yy-h*.0008,h*.0011,0,TAU);ctx.fill();}}
  ctx.fillStyle=shade(th.deck,-.25);ctx.beginPath();ctx.moveTo(-10,y+h*.02);ctx.quadraticCurveTo(w*.5,y-h*.03,w+10,y+h*.02);ctx.lineTo(w+10,y+h*.045);ctx.quadraticCurveTo(w*.5,y-h*.005,-10,y+h*.045);ctx.closePath();ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.25)';ctx.beginPath();ctx.moveTo(-10,y+h*.02);ctx.quadraticCurveTo(w*.5,y-h*.03,w+10,y+h*.02);ctx.lineTo(w+10,y+h*.026);ctx.quadraticCurveTo(w*.5,y-h*.024,-10,y+h*.026);ctx.closePath();ctx.fill();
  drawDockDetails(ctx,w,h,th,t);
  return y;
 }
 function coolerBox(w,h){
  const {deckY,portrait}=layout(w,h),R=Math.min(w,h),cw=R*(portrait?.36:.32),ch=cw*.56;
  return {x:w-cw-R*.05,y:Math.min(deckY+h*.02,h-ch*1.04-R*.025),w:cw,h:ch};
 }
 // The cooler: caught fish pile up inside, newest on top.
 function drawCooler(ctx,w,h,catches,t,{pop=0,incoming=null}={}){
  const b=coolerBox(w,h),{x,y}=b,cw=b.w,ch=b.h,bob=Math.sin(t*1.1)*h*.004;
  ctx.save();ctx.translate(0,bob);
  // lid, open behind
  ctx.fillStyle='#1f8bff';rr(ctx,x+cw*.02,y-ch*.62,cw*.96,ch*.5,cw*.06);ctx.fill();
  ctx.fillStyle='#6fc0ff';rr(ctx,x+cw*.06,y-ch*.58,cw*.88,ch*.4,cw*.05);ctx.fill();
  // Molded lid ribs and bright hinge pins catch a cool highlight.
  ctx.strokeStyle='rgba(235,250,255,.5)';ctx.lineWidth=Math.max(.7,cw*.009);for(let rib=0;rib<5;rib++){const rx=x+cw*(.15+rib*.175);ctx.beginPath();ctx.moveTo(rx,y-ch*.56);ctx.lineTo(rx,y-ch*.22);ctx.stroke();}
  ctx.fillStyle='#d9eaff';for(const hx of [x+cw*.16,x+cw*.84]){ctx.beginPath();ctx.arc(hx,y-ch*.12,cw*.025,0,TAU);ctx.fill();}
  // inside back wall
  ctx.fillStyle='#d9efff';ctx.fillRect(x+cw*.06,y-ch*.12,cw*.88,ch*.2);
  // fish pile, clipped to the open top and spilling over when full
  const n=catches.length,cap=10;
  ctx.save();ctx.beginPath();ctx.rect(x-cw*.1,y-ch*2.2,cw*1.2,ch*2.3);ctx.clip();
  for(let i=0;i<n;i++){
   const c=catches[i],row=Math.floor(i/3),col=i%3,over=Math.max(0,i-cap);
   const L=cw*(.36+hash(i*3.3)*.1);
   const fx=x+cw*(.24+col*.27)+(hash(i)-.5)*cw*.1,fy=y+ch*.05-row*ch*.13-(over?ch*.05:0);
   const ang=(hash(i*2.1)-.5)*.9+(col===1?0:col?-.15:.15);
   const fresh=i===n-1?pop:0;
   drawFish(ctx,c.fish,fx,fy-fresh*ch*.2,L*(1+fresh*.2),{angle:ang,flip:hash(i*5)>.5,t:t+i,swim:i===n-1&&pop?.6:.04,glow:n>12&&i<n-6?'none':null,sprite:true});
  }
  ctx.restore();
  // ice
  ctx.fillStyle='rgba(230,248,255,.85)';for(let i=0;i<9;i++){const ix=x+cw*(.1+hash(i*7)*.8),iy=y+ch*.02+hash(i)*ch*.05,s=cw*.04;ctx.beginPath();ctx.moveTo(ix,iy-s);ctx.lineTo(ix+s,iy);ctx.lineTo(ix,iy+s*.6);ctx.lineTo(ix-s*.8,iy);ctx.closePath();ctx.fill();ctx.strokeStyle='rgba(116,177,220,.34)';ctx.lineWidth=Math.max(.5,s*.08);ctx.beginPath();ctx.moveTo(ix,iy-s);ctx.lineTo(ix,iy+s*.6);ctx.lineTo(ix-s*.8,iy);ctx.stroke();ctx.fillStyle='rgba(255,255,255,.75)';ctx.beginPath();ctx.moveTo(ix,iy-s);ctx.lineTo(ix+s,iy);ctx.lineTo(ix,iy+s*.6);ctx.closePath();ctx.fill();}
  // front of the cooler
  const g=ctx.createLinearGradient(0,y,0,y+ch);g.addColorStop(0,'#ffffff');g.addColorStop(1,'#cfe3f2');
  ctx.fillStyle=g;rr(ctx,x,y+ch*.08,cw,ch*.92,cw*.07);ctx.fill();
  ctx.fillStyle='#1f8bff';rr(ctx,x,y+ch*.08,cw,ch*.2,cw*.07);ctx.fill();
  ctx.fillStyle='#ff3b4a';rr(ctx,x+cw*.36,y+ch*.5,cw*.28,ch*.14,ch*.07);ctx.fill();
  ctx.strokeStyle='rgba(20,60,110,.35)';ctx.lineWidth=Math.max(1,cw*.012);rr(ctx,x,y+ch*.08,cw,ch*.92,cw*.07);ctx.stroke();
  // Subtle molded ribs and cold condensation beads finish the cooler shell.
  ctx.strokeStyle='rgba(85,151,202,.22)';ctx.lineWidth=Math.max(.7,cw*.008);for(let rib=1;rib<=4;rib++){const rx=x+cw*rib/5;ctx.beginPath();ctx.moveTo(rx,y+ch*.31);ctx.lineTo(rx,y+ch*.94);ctx.stroke();}
  for(let bead=0;bead<11;bead++){const bx=x+cw*(.08+hash(bead*4.2)*.84),by=y+ch*(.34+hash(bead*8.1)*.55),br=cw*(.003+hash(bead*3.1)*.003);ctx.fillStyle='rgba(255,255,255,.52)';ctx.beginPath();ctx.arc(bx,by,br,0,TAU);ctx.fill();ctx.fillStyle='rgba(75,143,190,.18)';ctx.beginPath();ctx.arc(bx+br*.5,by+br*.6,br*.65,0,TAU);ctx.fill();}
  // count badge
  if(n){const bx=x+cw*.92,by=y-ch*.05,br=cw*.11*(1+pop*.35);ctx.fillStyle='#ffd23f';ctx.strokeStyle='#8a5a00';ctx.lineWidth=Math.max(1,br*.12);ctx.beginPath();ctx.arc(bx,by,br,0,TAU);ctx.fill();ctx.stroke();ctx.fillStyle='#3a2600';ctx.font='900 '+Math.round(br*1.1)+'px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(n),bx,by+br*.06);}
  ctx.restore();
  return b;
 }
 function rr(ctx,x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
 // Rod from the player's hands, bending toward the line as tension rises.
 function rodGeometry(w,h,{tension=0,cast=0,aim=null}={}){
  const {portrait,deckY}=layout(w,h),R=Math.min(w,h);
  const base={x:w*(portrait?.12:.2),y:h+R*.02};
  const len=R*(portrait?.78:.72);
  let ang=-Math.PI/2+.55-cast*1.25; // cast swings the rod back over the shoulder
  const tip={x:base.x+Math.cos(ang)*len,y:base.y+Math.sin(ang)*len};
  if(aim&&tension>0){const k=tension*.32;tip.x=lerp(tip.x,aim.x,k*.35);tip.y=lerp(tip.y,aim.y,k);}
  const mid={x:lerp(base.x,tip.x,.55)-Math.sin(ang)*0,y:lerp(base.y,tip.y,.55)};
  const ctrl={x:mid.x-(tip.y-base.y)*.0+R*.02*(1-tension),y:mid.y-R*.06*(1-tension*.6)};
  return {base,tip,ctrl,len,deckY};
 }
 function drawRod(ctx,w,h,{tension=0,cast=0,aim=null,reelSpin=0,t=0}={}){
  const r=rodGeometry(w,h,{tension,cast,aim}),R=Math.min(w,h);
  const point=u=>{const v=1-u;return{x:v*v*r.base.x+2*v*u*r.ctrl.x+u*u*r.tip.x,y:v*v*r.base.y+2*v*u*r.ctrl.y+u*u*r.tip.y};};
  const tangent=u=>{const v=1-u;return{x:2*v*(r.ctrl.x-r.base.x)+2*u*(r.tip.x-r.ctrl.x),y:2*v*(r.ctrl.y-r.base.y)+2*u*(r.tip.y-r.ctrl.y)};};
  ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
  // A soft offset shadow separates the rod from the sky and distant scenery.
  ctx.strokeStyle='rgba(0,0,0,.2)';ctx.lineWidth=R*.021;ctx.beginPath();ctx.moveTo(r.base.x+R*.012,r.base.y+R*.012);ctx.quadraticCurveTo(r.ctrl.x+R*.012,r.ctrl.y+R*.012,r.tip.x+R*.012,r.tip.y+R*.012);ctx.stroke();
  // Graphite blank with alternating enamel wraps and a fine continuous highlight.
  const segs=32;let px=r.base.x,py=r.base.y;
  for(let i=1;i<=segs;i++){const u=i/segs,p=point(u);ctx.strokeStyle=u<.29?'#303b4b':(Math.floor(u*14)%3===0?'#f5f8ff':'#d94a50');ctx.lineWidth=lerp(R*.024,R*.0038,u);ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(p.x,p.y);ctx.stroke();px=p.x;py=p.y;}
  ctx.strokeStyle='rgba(255,255,255,.52)';ctx.lineWidth=Math.max(.7,R*.0022);ctx.beginPath();for(let i=0;i<=28;i++){const p=point(i/28);i?ctx.lineTo(p.x-R*.002,p.y-R*.002):ctx.moveTo(p.x-R*.002,p.y-R*.002);}ctx.stroke();
  // Cork grip: tapered warm cork with a dark butt cap and fine wrap rings.
  const grip=point(.075),gripEnd=point(.285),ga=Math.atan2(gripEnd.y-grip.y,gripEnd.x-grip.x);
  ctx.save();ctx.translate(grip.x,grip.y);ctx.rotate(ga);
  const gl=R*.19,gw=R*.012,gg=ctx.createLinearGradient(0,-gw,0,gw);gg.addColorStop(0,'#f4d2a0');gg.addColorStop(.48,'#b77a49');gg.addColorStop(1,'#70472f');
  ctx.fillStyle=gg;ctx.beginPath();ctx.moveTo(-gl*.5,-gw*.7);ctx.quadraticCurveTo(-gl*.3,-gw*1.35,gl*.5,-gw*.65);ctx.lineTo(gl*.5,gw*.65);ctx.quadraticCurveTo(-gl*.3,gw*1.35,-gl*.5,gw*.7);ctx.closePath();ctx.fill();
  ctx.strokeStyle='rgba(255,238,205,.42)';ctx.lineWidth=Math.max(.6,R*.0015);for(let wrap=0;wrap<9;wrap++){const x=-gl*.43+wrap*gl*.105;ctx.beginPath();ctx.moveTo(x,-gw*.78);ctx.lineTo(x,gw*.78);ctx.stroke();}
  ctx.fillStyle='#303b4b';ctx.beginPath();ctx.ellipse(-gl*.53,0,R*.009,gw*.82,0,0,TAU);ctx.fill();ctx.restore();
  // Reel seat and metallic collars.
  for(const u of [.18,.3]){const p=point(u),v=tangent(u),ang=Math.atan2(v.y,v.x);ctx.save();ctx.translate(p.x,p.y);ctx.rotate(ang);ctx.strokeStyle='#d8e2ec';ctx.lineWidth=Math.max(1,R*.004);ctx.beginPath();ctx.moveTo(-R*.012,0);ctx.lineTo(R*.012,0);ctx.stroke();ctx.restore();}
  // Stainless guide loops follow the rod's local tangent; each gets a tiny specular glint.
  for(const u of [.39,.57,.74,.88,.96]){const p=point(u),v=tangent(u),ang=Math.atan2(v.y,v.x)+Math.PI/2,gr=R*(.0068-u*.0028);ctx.save();ctx.translate(p.x,p.y);ctx.rotate(ang);ctx.strokeStyle='rgba(25,43,62,.8)';ctx.lineWidth=Math.max(.9,R*.003);ctx.beginPath();ctx.ellipse(0,0,gr*.72,gr*1.35,0,0,TAU);ctx.stroke();ctx.strokeStyle='rgba(228,244,255,.94)';ctx.lineWidth=Math.max(.65,R*.0017);ctx.beginPath();ctx.ellipse(0,-gr*.12,gr*.58,gr*1.12,0,Math.PI*1.05,Math.PI*1.92);ctx.stroke();ctx.fillStyle='rgba(255,255,255,.75)';ctx.beginPath();ctx.arc(-gr*.2,-gr*.8,Math.max(.45,gr*.17),0,TAU);ctx.fill();ctx.restore();}
  // Spinning reel: frame, spool face, concentric machining rings, bail wire and crank.
  const rp=point(.205),rs=R*.039,rx=rp.x+rs*.78,ry=rp.y+rs*.82;
  ctx.strokeStyle='#25364a';ctx.lineWidth=R*.009;ctx.beginPath();ctx.moveTo(rp.x,rp.y);ctx.quadraticCurveTo(rp.x+rs*.15,rp.y+rs*1.15,rx,ry);ctx.stroke();
  ctx.fillStyle='#687b90';ctx.strokeStyle='#26384d';ctx.lineWidth=R*.004;ctx.beginPath();ctx.ellipse(rx,ry,rs*.9,rs*1.12,-.25,0,TAU);ctx.fill();ctx.stroke();
  ctx.fillStyle='#dce8f2';ctx.beginPath();ctx.ellipse(rx,ry,rs*.68,rs*.88,-.25,0,TAU);ctx.fill();
  ctx.strokeStyle='#8395a8';ctx.lineWidth=Math.max(.7,R*.002);for(let ring=0;ring<3;ring++){ctx.beginPath();ctx.ellipse(rx,ry,rs*(.48-ring*.1),rs*(.64-ring*.13),-.25,0,TAU);ctx.stroke();}
  ctx.fillStyle='#50647a';ctx.beginPath();ctx.arc(rx,ry,rs*.2,0,TAU);ctx.fill();ctx.fillStyle='#f2c75c';ctx.beginPath();ctx.arc(rx,ry,rs*.09,0,TAU);ctx.fill();
  ctx.strokeStyle='rgba(245,251,255,.9)';ctx.lineWidth=Math.max(.8,R*.0024);ctx.beginPath();ctx.arc(rx,ry,rs*1.08,-1.2,1.4);ctx.stroke();
  const ha=reelSpin;const hx=rx+Math.cos(ha)*rs*1.05,hy=ry+Math.sin(ha)*rs*1.05;
  ctx.strokeStyle='#27394d';ctx.lineWidth=R*.008;ctx.beginPath();ctx.moveTo(rx,ry);ctx.lineTo(hx,hy);ctx.stroke();
  ctx.fillStyle='#f5cb58';ctx.strokeStyle='#7d5720';ctx.lineWidth=Math.max(.7,R*.002);ctx.beginPath();ctx.arc(hx,hy,rs*.27,0,TAU);ctx.fill();ctx.stroke();
  ctx.fillStyle='rgba(255,255,255,.7)';ctx.beginPath();ctx.arc(hx-rs*.07,hy-rs*.08,rs*.075,0,TAU);ctx.fill();
  ctx.restore();return r;
 }
 function drawLine(ctx,a,b,{sag=.2,wiggle=0,t=0,color='rgba(255,255,255,.85)',width=1.4}={}){
  const mx=(a.x+b.x)/2,my=(a.y+b.y)/2+Math.abs(b.x-a.x)*sag*.5+Math.max(0,b.y-a.y)*sag*.1;
  const points=[];for(let i=0;i<=28;i++){const u=i/28,v=1-u;let x=v*v*a.x+2*v*u*mx+u*u*b.x,y=v*v*a.y+2*v*u*my+u*u*b.y;const wave=Math.sin(u*Math.PI)*wiggle*Math.sin(t*30+u*12);x+=wave;y+=wave*.5;points.push({x,y,u});}
  // Dark translucent edge keeps monofilament visible over bright sky and water.
  ctx.strokeStyle='rgba(8,25,43,.34)';ctx.lineWidth=width+1.35;ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();
  // A moving pinprick of reflected light travels down the taut line.
  const u=(t*.19)%1,p=points[Math.min(points.length-1,Math.floor(u*(points.length-1)))];
  ctx.fillStyle='rgba(255,255,255,.85)';ctx.beginPath();ctx.arc(p.x,p.y,Math.max(.7,width*.8),0,TAU);ctx.fill();
 }
 function drawSplash(ctx,p){
  for(const d of p.drops){ctx.fillStyle=rgba(p.color||'#ffffff',clamp(d.life,0,1)*.9);ctx.beginPath();ctx.arc(d.x,d.y,d.r,0,TAU);ctx.fill();}
 }
 // A sunburst behind a caught fish.
 function drawBurst(ctx,x,y,R,t,color,alpha=1){
  ctx.save();ctx.translate(x,y);ctx.rotate(t*.25);ctx.globalAlpha*=alpha;
  for(let i=0;i<16;i++){ctx.fillStyle=i%2?rgba(color,.28):rgba('#ffffff',.18);ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,R,i/16*TAU,(i+1)/16*TAU);ctx.closePath();ctx.fill();}
  const g=ctx.createRadialGradient(0,0,0,0,0,R*.7);g.addColorStop(0,rgba('#ffffff',.85));g.addColorStop(1,rgba(color,0));ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,R*.7,0,TAU);ctx.fill();
  ctx.restore();
 }

 // ---------- storybook shoreline landmarks ----------
 function drawCabin(ctx,x,y,s,t,night=false){
  ctx.save();ctx.translate(x,y);ctx.fillStyle=night?'#30284f':'#8a4b36';ctx.strokeStyle=night?'#171b3c':'#593629';ctx.lineWidth=Math.max(1,s*.035);
  ctx.beginPath();ctx.moveTo(-s*.62,0);ctx.lineTo(-s*.62,-s*.58);ctx.lineTo(0,-s*1.02);ctx.lineTo(s*.62,-s*.58);ctx.lineTo(s*.62,0);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.fillStyle=night?'#ffdc83':'#d77a42';ctx.beginPath();ctx.moveTo(-s*.76,-s*.55);ctx.lineTo(0,-s*1.18);ctx.lineTo(s*.76,-s*.55);ctx.lineTo(s*.62,-s*.48);ctx.lineTo(0,-s*.98);ctx.lineTo(-s*.62,-s*.48);ctx.closePath();ctx.fill();ctx.stroke();
  // Individually laid roof courses and a bright ridge make the cabin read as a built structure.
  ctx.save();ctx.beginPath();ctx.moveTo(-s*.76,-s*.55);ctx.lineTo(0,-s*1.18);ctx.lineTo(s*.76,-s*.55);ctx.lineTo(s*.62,-s*.48);ctx.lineTo(0,-s*.98);ctx.lineTo(-s*.62,-s*.48);ctx.closePath();ctx.clip();
  for(let row=0;row<6;row++){const yy=-s*(.61+row*.09),span=s*(.16+row*.095);ctx.strokeStyle=night?'rgba(255,230,175,.2)':'rgba(255,225,170,.32)';ctx.lineWidth=Math.max(.6,s*.012);ctx.beginPath();ctx.moveTo(-span,yy);ctx.quadraticCurveTo(0,yy+s*.012,span,yy);ctx.stroke();for(let col=-2;col<=2;col++){const xx=col*s*.22+(row%2)*s*.11;ctx.strokeStyle=night?'rgba(67,48,75,.36)':'rgba(111,57,39,.24)';ctx.beginPath();ctx.moveTo(xx,yy-s*.035);ctx.lineTo(xx,yy+s*.035);ctx.stroke();}}
  ctx.restore();ctx.strokeStyle=night?'rgba(255,225,170,.5)':'rgba(255,230,190,.6)';ctx.lineWidth=Math.max(1,s*.018);ctx.beginPath();ctx.moveTo(-s*.73,-s*.55);ctx.lineTo(0,-s*1.16);ctx.lineTo(s*.73,-s*.55);ctx.stroke();
  if(night)for(const dx of [-.34,.34]){
   const wx=s*dx,wy=-s*.43,glow=ctx.createRadialGradient(wx,wy,s*.015,wx,wy,s*.29);
   glow.addColorStop(0,'rgba(255,205,105,.22)');glow.addColorStop(1,'rgba(255,205,105,0)');ctx.fillStyle=glow;ctx.fillRect(wx-s*.3,wy-s*.3,s*.6,s*.6);
  }
  for(const dx of [-.34,.34]){
   const flicker=night?.88+.12*Math.sin(t*1.8+dx*7):1;
   ctx.fillStyle=night?'rgba(255,234,160,'+flicker+')':'#ffd77b';ctx.fillRect(s*dx-s*.09,-s*.53,s*.18,s*.2);
   ctx.strokeStyle=night?'rgba(132,94,47,.7)':'rgba(151,91,48,.65)';ctx.lineWidth=Math.max(.7,s*.012);
   ctx.beginPath();ctx.moveTo(s*dx,-s*.53);ctx.lineTo(s*dx,-s*.33);ctx.moveTo(s*dx-s*.09,-s*.43);ctx.lineTo(s*dx+s*.09,-s*.43);ctx.stroke();
  }
  // Framed plank door, brass latch and a shallow stone sill add readable scale.
  ctx.fillStyle='#4a302b';ctx.fillRect(-s*.115,-s*.37,s*.23,s*.37);ctx.strokeStyle=night?'rgba(255,219,157,.36)':'rgba(230,173,112,.62)';ctx.lineWidth=Math.max(.7,s*.012);ctx.strokeRect(-s*.115,-s*.37,s*.23,s*.37);
  ctx.beginPath();ctx.moveTo(-s*.075,-s*.29);ctx.lineTo(-s*.075,-s*.08);ctx.moveTo(s*.075,-s*.29);ctx.lineTo(s*.075,-s*.08);ctx.stroke();
  ctx.fillStyle='#e7bd70';ctx.beginPath();ctx.arc(s*.065,-s*.19,s*.018,0,TAU);ctx.fill();
  ctx.fillStyle=night?'rgba(255,224,163,.26)':'rgba(255,255,255,.22)';ctx.fillRect(-s*.56,-s*.08,s*1.12,s*.05);
  ctx.fillStyle=night?'rgba(35,31,61,.8)':'rgba(101,68,52,.8)';ctx.fillRect(-s*.17,s*.005,s*.34,s*.035);ctx.restore();
 }
 function drawBoat(ctx,x,y,s,t,color='#f7f2e7'){
  ctx.save();const bob=Math.sin(t*1.7+x*.01)*s*.025;ctx.translate(x,y+bob);
  // A faint broken wake and a slow bob keep distant boats from feeling painted on.
  ctx.strokeStyle='rgba(255,255,255,.22)';ctx.lineWidth=Math.max(.7,s*.012);for(let i=0;i<3;i++){const yy=s*(.22+i*.055),len=s*(.42+i*.12);ctx.beginPath();ctx.moveTo(-len*.5,yy);ctx.quadraticCurveTo(0,yy+s*.025*Math.sin(t*1.4+i),len*.5,yy);ctx.stroke();}
  ctx.fillStyle='rgba(0,0,0,.18)';ctx.beginPath();ctx.ellipse(0,s*.16,s*.72,s*.13,0,0,TAU);ctx.fill();
  ctx.fillStyle='#b45d42';ctx.beginPath();ctx.moveTo(-s*.72,0);ctx.quadraticCurveTo(0,s*.3,s*.72,0);ctx.lineTo(s*.55,s*.2);ctx.lineTo(-s*.5,s*.2);ctx.closePath();ctx.fill();
  ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(-s*.64,-s*.04);ctx.lineTo(s*.63,-s*.04);ctx.lineTo(s*.48,s*.08);ctx.lineTo(-s*.5,s*.08);ctx.closePath();ctx.fill();
  // Bright gunwale, a narrow bench and a center rib give the little skiff a finished interior.
  ctx.strokeStyle='rgba(255,248,220,.72)';ctx.lineWidth=Math.max(.7,s*.018);ctx.beginPath();ctx.moveTo(-s*.65,-s*.025);ctx.quadraticCurveTo(0,s*.035,s*.64,-s*.025);ctx.stroke();
  ctx.fillStyle='rgba(112,72,49,.72)';ctx.beginPath();ctx.moveTo(-s*.29,s*.015);ctx.lineTo(s*.28,s*.015);ctx.lineTo(s*.23,s*.07);ctx.lineTo(-s*.24,s*.07);ctx.closePath();ctx.fill();
  ctx.strokeStyle='rgba(255,225,177,.42)';ctx.lineWidth=Math.max(.6,s*.009);ctx.beginPath();ctx.moveTo(0,s*.08);ctx.lineTo(0,s*.17);ctx.stroke();
  ctx.strokeStyle='#5b4335';ctx.lineWidth=Math.max(1,s*.025);ctx.beginPath();ctx.moveTo(-s*.1,-s*.05);ctx.lineTo(-s*.1,-s*.6);ctx.stroke();
  // The little sail catches gusts, flexing without changing the boat's silhouette.
  const flutter=Math.sin(t*3.1+x*.018)*s*.045;
  ctx.fillStyle='#fff0b4';ctx.beginPath();ctx.moveTo(-s*.08,-s*.55);ctx.quadraticCurveTo(s*.12+flutter,-s*.39,s*.38+flutter*.35,-s*.16);ctx.lineTo(-s*.08,-s*.16);ctx.closePath();ctx.fill();
  ctx.strokeStyle='rgba(255,255,255,.42)';ctx.lineWidth=Math.max(.6,s*.012);ctx.beginPath();ctx.moveTo(-s*.055,-s*.49);ctx.quadraticCurveTo(s*.1+flutter,-s*.35,s*.29+flutter*.3,-s*.2);ctx.stroke();ctx.restore();
 }
 function drawLighthouse(ctx,x,y,s,t=0){
  ctx.save();ctx.translate(x,y);
  // The reef beacon slowly sweeps a soft cone across the horizon.
  ctx.save();ctx.rotate(Math.sin(t*.62)*.2);ctx.fillStyle='rgba(255,244,170,.13)';ctx.beginPath();ctx.moveTo(0,-s*.9);ctx.lineTo(-s*1.45,-s*1.38);ctx.lineTo(-s*1.45,-s*.58);ctx.closePath();ctx.fill();ctx.restore();
  ctx.fillStyle='#f2e6cf';ctx.strokeStyle='#a65d4d';ctx.lineWidth=Math.max(1,s*.035);
  ctx.beginPath();ctx.moveTo(-s*.2,0);ctx.lineTo(-s*.13,-s*.85);ctx.lineTo(s*.13,-s*.85);ctx.lineTo(s*.2,0);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.fillStyle='#d85c54';ctx.fillRect(-s*.16,-s*.62,s*.32,s*.13);ctx.fillRect(-s*.18,-s*.28,s*.36,s*.13);
  // Lantern room glass, balcony rail and a bright central lens make the beacon legible at a glance.
  ctx.fillStyle='rgba(106,126,139,.62)';ctx.fillRect(-s*.145,-s*.96,s*.29,s*.19);
  ctx.strokeStyle='rgba(255,246,214,.8)';ctx.lineWidth=Math.max(.7,s*.012);for(const gx of [-.07,0,.07]){ctx.beginPath();ctx.moveTo(s*gx,-s*.95);ctx.lineTo(s*gx,-s*.78);ctx.stroke();}
  ctx.save();ctx.shadowColor='#fff1a8';ctx.shadowBlur=s*(.16+.05*Math.sin(t*2));ctx.fillStyle='#fff3b0';ctx.beginPath();ctx.ellipse(0,-s*.865,s*.045,s*.07,0,0,TAU);ctx.fill();ctx.restore();
  ctx.strokeStyle='#8a493f';ctx.lineWidth=Math.max(1,s*.025);ctx.beginPath();ctx.moveTo(-s*.23,-s*.77);ctx.lineTo(s*.23,-s*.77);ctx.stroke();
  for(let rail=0;rail<5;rail++){const rx=-.19+rail*.095;ctx.beginPath();ctx.moveTo(s*rx,-s*.77);ctx.lineTo(s*rx,-s*.86);ctx.stroke();}
  ctx.fillStyle='#8a493f';ctx.beginPath();ctx.moveTo(-s*.24,-s*.96);ctx.lineTo(0,-s*1.15);ctx.lineTo(s*.24,-s*.96);ctx.closePath();ctx.fill();ctx.restore();
 }
 function drawLandmarks(ctx,w,h,spot,t){
  const {horizon}=layout(w,h),R=Math.min(w,h);
  if(spot==='lake'){
   drawCabin(ctx,w*.78,horizon+h*.015,R*.105,t,false);drawBoat(ctx,w*.25,horizon+h*.055,R*.09,t,'#f8f4e8');
   for(let i=0;i<8;i++){const x=w*(.05+i*.125),y=horizon+h*(.008+(i%3)*.012),s=R*(.035+(i%2)*.012);ctx.fillStyle=i%2?'#397b43':'#28653c';ctx.beginPath();ctx.moveTo(x,y-s*2.2);ctx.lineTo(x+s*.62,y);ctx.lineTo(x-s*.62,y);ctx.closePath();ctx.fill();}
  }else if(spot==='reef'){
   drawLighthouse(ctx,w*.2,horizon+h*.035,R*.15,t);drawBoat(ctx,w*.82,horizon+h*.07,R*.12,t,'#fff0d7');
   ctx.fillStyle='#f0d39a';ctx.beginPath();ctx.ellipse(w*.55,horizon+h*.025,w*.14,h*.022,0,Math.PI,TAU);ctx.fill();
  }else{
   drawCabin(ctx,w*.73,horizon+h*.018,R*.095,t,true);
   ctx.strokeStyle='#57417b';ctx.lineWidth=Math.max(2,R*.012);ctx.beginPath();ctx.moveTo(w*.2,horizon+h*.04);ctx.quadraticCurveTo(w*.42,horizon-h*.11,w*.64,horizon+h*.04);ctx.stroke();
   ctx.strokeStyle='#a6a0df';ctx.lineWidth=Math.max(1,R*.004);for(let i=0;i<7;i++){const x=w*(.23+i*.065);ctx.beginPath();ctx.moveTo(x,horizon+h*.025);ctx.lineTo(x,horizon+h*.06);ctx.stroke();}
   for(let i=0;i<5;i++){const x=w*(.12+i*.18),y=horizon+h*(.015+(i%2)*.025),a=.35+.65*Math.abs(Math.sin(t*2+i));ctx.fillStyle='rgba(255,241,150,'+a+')';ctx.shadowColor='#fff19a';ctx.shadowBlur=R*.025;ctx.beginPath();ctx.arc(x,y,R*.006,0,TAU);ctx.fill();}ctx.shadowBlur=0;
  }
 }
 function drawDockDetails(ctx,w,h,th,t){
  const {deckY}=layout(w,h),R=Math.min(w,h),y=deckY+h*.06;
  for(const x of [w*.035,w*.965]){
   ctx.fillStyle=shade(th.deck,-.32);rr(ctx,x-R*.035,y-R*.16,R*.07,R*.19,R*.018);ctx.fill();
   ctx.fillStyle=shade(th.deck,.22);rr(ctx,x-R*.03,y-R*.16,R*.06,R*.035,R*.012);ctx.fill();
   ctx.fillStyle='rgba(255,255,255,.28)';ctx.fillRect(x-R*.022,y-R*.12,R*.009,R*.1);
   ctx.fillStyle='#6b4935';ctx.beginPath();ctx.arc(x,y-R*.12,R*.009,0,TAU);ctx.fill();
  }
  ctx.strokeStyle=shade(th.deck,-.38);ctx.lineWidth=Math.max(1,R*.006);ctx.beginPath();ctx.moveTo(w*.035,y-R*.1);ctx.quadraticCurveTo(w*.5,y-R*.015,w*.965,y-R*.1);ctx.stroke();
  for(let i=0;i<7;i++){const yy=deckY+h*(.12+i*.115);ctx.strokeStyle='rgba(70,42,25,'+(.12+i*.012)+')';ctx.lineWidth=Math.max(1,R*.002);ctx.beginPath();ctx.moveTo(0,yy);ctx.lineTo(w,yy-h*.004);ctx.stroke();for(const x of [w*.08,w*.92]){ctx.fillStyle='rgba(255,225,165,.55)';ctx.beginPath();ctx.arc(x,yy,R*.003,0,TAU);ctx.fill();}}
  // Fine wood grain and occasional knots make the foreground feel like a real, worn fishing dock.
  for(let plank=0;plank<6;plank++){const yy=deckY+h*(.09+plank*.13);for(let grain=0;grain<4;grain++){const gx=w*(.06+grain*.24)+R*hash(plank*9+grain)*.035,len=w*(.055+hash(plank*7+grain*3)*.045);ctx.strokeStyle='rgba(255,220,170,.12)';ctx.lineWidth=Math.max(.7,R*.0015);ctx.beginPath();ctx.moveTo(gx,yy);ctx.quadraticCurveTo(gx+len*.5,yy-R*.004,gx+len,yy);ctx.stroke();}if(plank%2===0){const kx=w*(.18+(plank%3)*.29);ctx.strokeStyle='rgba(74,43,27,.16)';ctx.lineWidth=Math.max(.7,R*.0015);ctx.beginPath();ctx.ellipse(kx,yy,R*.012,R*.003,0,0,TAU);ctx.stroke();}}
 }

 // Foreground shoreline framing adds a clear sense of place and depth while
 // leaving the central casting lane open for fish, bobber and line.
 function drawForeground(ctx,w,h,spot,t){
  const {horizon,deckY}=layout(w,h),R=Math.min(w,h);
  ctx.save();
  ctx.beginPath();ctx.rect(0,horizon,w,deckY-horizon);ctx.clip();
  // Soft banks and stones anchor the water at both edges.
  for(let side=0;side<2;side++){
   const x=side?w:0,sgn=side?-1:1;
   for(let i=0;i<5;i++){
    const px=x+sgn*R*(.018+i*.022),py=deckY-R*(.09+(i%3)*.045),rw=R*(.025+(i%2)*.014),rh=rw*.36;
    ctx.fillStyle=spot==='lagoon'?'rgba(91,87,145,.55)':spot==='reef'?'rgba(228,194,139,.72)':'rgba(65,105,89,.48)';
    ctx.beginPath();ctx.ellipse(px,py,rw,rh,(i%2?-.18:.16),0,TAU);ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,.18)';ctx.lineWidth=Math.max(1,R*.002);ctx.beginPath();ctx.arc(px-rw*.2,py-rh*.25,rw*.48,Math.PI*1.1,Math.PI*1.8);ctx.stroke();
   }
   // Reeds and grasses sway gently at the waterline.
   for(let i=0;i<8;i++){
    const px=x+sgn*R*(.012+i*.016),base=deckY-R*(.012+(i%3)*.018),height=R*(.07+(i%4)*.025),sway=Math.sin(t*1.5+i*1.7)*R*.012;
    const tipX=px+sway,tipY=base-height;
    ctx.strokeStyle=spot==='lagoon'?'rgba(107,128,189,.9)':spot==='reef'?'rgba(48,139,111,.9)':'rgba(44,111,61,.95)';
    ctx.lineWidth=Math.max(1.5,R*(.004+(i%2)*.001));ctx.lineCap='round';ctx.beginPath();ctx.moveTo(px,base);ctx.quadraticCurveTo(px+sway*.25,base-height*.55,tipX,tipY);ctx.stroke();
    // Paired side blades bend at different rates, giving each reed a layered silhouette.
    const leafSpread=R*(.014+.004*Math.sin(t*1.1+i));
    for(let blade=0;blade<2;blade++){
     const side=blade?1:-1,attachY=base-height*(.3+blade*.2),leafX=px+sway*(.35+blade*.15)+side*leafSpread,leafY=attachY-height*(.2+blade*.035);
     ctx.strokeStyle=spot==='lagoon'?'rgba(175,190,235,.72)':spot==='reef'?'rgba(119,190,145,.78)':'rgba(115,174,91,.82)';
     ctx.lineWidth=Math.max(1,R*.0025);ctx.beginPath();ctx.moveTo(px,attachY);ctx.quadraticCurveTo(px+side*leafSpread*.35+sway*.08,attachY-height*.1,leafX,leafY);ctx.stroke();
     ctx.strokeStyle='rgba(235,255,225,.22)';ctx.lineWidth=Math.max(.7,R*.0012);ctx.beginPath();ctx.moveTo(px,attachY);ctx.quadraticCurveTo(px+side*leafSpread*.35+sway*.08,attachY-height*.1,leafX,leafY);ctx.stroke();
    }
    if(i%3===0){
     ctx.strokeStyle=spot==='lagoon'?'#e9c7ff':spot==='reef'?'#ffcf75':'#8b5a36';ctx.lineWidth=Math.max(2,R*.009);
     ctx.beginPath();ctx.moveTo(tipX,tipY+R*.012);ctx.lineTo(tipX+sway*.12,tipY-R*.018);ctx.stroke();
     ctx.fillStyle=spot==='lagoon'?'#e8caff':spot==='reef'?'#ffd17d':'#9a6841';
     ctx.beginPath();ctx.ellipse(tipX+sway*.12,tipY-R*.019,R*.009,R*.018,-.15,0,TAU);ctx.fill();
    }else{
     ctx.fillStyle=spot==='lagoon'?'rgba(138,226,205,.8)':spot==='reef'?'rgba(109,202,141,.85)':'rgba(105,177,80,.9)';
     ctx.beginPath();ctx.ellipse(tipX,tipY,R*.018,R*.006,-.35,0,TAU);ctx.fill();
    }
   }
  }
  // Small floating leaves and luminous motes sell the surface scale.
  if(spot==='lake'){
   for(let i=0;i<5;i++){const x=w*(.13+i*.17),y=lerp(horizon,deckY,.72+hash(i)*.12),r=R*(.012+hash(i*4)*.008);ctx.fillStyle='#4b9c57';ctx.beginPath();ctx.ellipse(x,y,r,r*.42,Math.sin(t+i)*.08,.25,TAU-.12);ctx.lineTo(x,y);ctx.fill();ctx.fillStyle='rgba(255,255,255,.3)';ctx.beginPath();ctx.arc(x-r*.2,y-r*.12,r*.16,0,TAU);ctx.fill();}
  }else if(spot==='reef'){
   for(let i=0;i<7;i++){
    const x=w*(.16+i*.105),y=lerp(horizon,deckY,.82+hash(i)*.1),r=R*(.012+hash(i*2)*.012),wind=Math.sin(t*.8+i*1.4)*R*.003;
    ctx.strokeStyle=i%2?'#ff9b91':'#f6d17b';ctx.lineWidth=Math.max(2,R*.006);ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,y);
    for(let k=1;k<4;k++){const sway=wind*k*k/5;ctx.lineTo(x+Math.sin(k+i)*r*k*.3+sway,y-r*k*.42);}
    ctx.stroke();
    // Short side branches catch the light as the coral tips drift with the current.
    const tipX=x+Math.sin(3+i)*r*.9+wind*1.8,tipY=y-r*1.26;
    ctx.strokeStyle=i%2?'rgba(255,205,190,.55)':'rgba(255,238,183,.58)';ctx.lineWidth=Math.max(1,R*.0025);ctx.beginPath();ctx.moveTo(tipX-wind*.3,tipY+r*.08);ctx.quadraticCurveTo(tipX+wind*.4,tipY-r*.2,tipX+R*.009+wind,tipY-r*.42);ctx.stroke();
   }
  }else{
   for(let i=0;i<12;i++){const x=w*(.12+hash(i*2.4)*.76),y=lerp(horizon,deckY,.72+hash(i*3)*.22),a=.25+.5*Math.abs(Math.sin(t*2+i));ctx.fillStyle='rgba(183,231,255,'+a+')';ctx.shadowColor='#a9e9ff';ctx.shadowBlur=R*.018;ctx.beginPath();ctx.arc(x,y,R*.0035,0,TAU);ctx.fill();}ctx.shadowBlur=0;
  }
  ctx.restore();
 }
 function drawScene(ctx,w,h,spot,t,hour=new Date().getHours()){
  const th=timeTheme(THEMES[spot]||THEMES.lake,spot,hour);
  drawSky(ctx,w,h,th,spot,t);drawSkyAtmosphere(ctx,w,h,th,spot,t);drawShore(ctx,w,h,th,spot,t);drawLandmarks(ctx,w,h,spot,t);drawWater(ctx,w,h,th,spot,t);drawWaterEdge(ctx,w,h,th,spot,t);drawForeground(ctx,w,h,spot,t);
  return th;
 }

 // ---------- fish pictures made in Blender (scripts/blender/big-catch-fish-60.py) ----------
 // One picture per fish in one atlas. Still fish (the catch card, the cooler, the fish book and
 // the leap into the cooler) use these; swimming, fighting and silhouette fish stay drawn in code.
 const SPRITE_RECTS={'lake-bluegill':[4,5,292,177],'lake-pumpkinseed':[304,5,292,177],'lake-yellow-perch':[604,40,292,108],'lake-crappie':[904,5,292,177],'lake-minnow':[1204,40,292,108],'lake-rainbow-trout':[1504,40,292,108],'lake-largemouth-bass':[1804,40,292,108],'lake-channel-catfish':[2104,45,292,97],'lake-common-carp':[2404,40,292,108],'lake-smallmouth-bass':[2704,40,292,108],'lake-brook-trout':[4,228,292,108],'lake-northern-pike':[304,255,292,54],'lake-walleye':[604,255,292,54],'lake-muskie':[904,255,292,54],'lake-longnose-gar':[1204,255,292,54],'lake-lake-sturgeon':[1504,255,292,54],'lake-golden-trout':[1804,228,292,108],'lake-albino-catfish':[2104,233,292,97],'lake-golden-bass':[2404,228,292,108],'lake-old-whiskers':[2704,233,292,97],'reef-clownfish':[4,416,292,108],'reef-blue-tang':[351,380,198,180],'reef-yellow-tang':[651,380,198,180],'reef-sergeant-major':[904,416,292,108],'reef-butterflyfish':[1251,380,198,180],'reef-damselfish':[1504,416,292,108],'reef-parrotfish':[1804,416,292,108],'reef-triggerfish':[2151,380,198,180],'reef-red-snapper':[2404,416,292,108],'reef-pufferfish':[2727,380,245,180],'reef-rainbow-wrasse':[4,604,292,108],'reef-lionfish':[351,568,198,180],'reef-grouper':[604,604,292,108],'reef-barracuda':[904,631,292,54],'reef-mahi-mahi':[1204,606,292,104],'reef-moray-eel':[1504,637,292,41],'reef-swordfish':[1804,600,292,116],'reef-manta-ray':[2134,568,231,180],'reef-rainbow-marlin':[2404,600,292,116],'reef-treasure-puffer':[2727,568,245,180],'lagoon-glow-minnow':[4,792,292,108],'lagoon-lanternfish':[304,792,292,108],'lagoon-moonfish':[604,757,292,177],'lagoon-firefly-guppy':[904,797,292,97],'lagoon-neon-tetra':[1204,792,292,108],'lagoon-ghost-carp':[1504,792,292,108],'lagoon-starry-catfish':[1804,797,292,97],'lagoon-silver-dart':[2104,819,292,54],'lagoon-twilight-perch':[2404,792,292,108],'lagoon-bubble-betta':[2704,797,292,97],'lagoon-blue-shiner':[4,980,292,108],'lagoon-anglerfish':[304,949,292,170],'lagoon-electric-eel':[604,1013,292,41],'lagoon-crystal-koi':[904,985,292,97],'lagoon-aurora-salmon':[1204,982,292,104],'lagoon-shadow-pike':[1504,1007,292,54],'lagoon-comet-koi':[1804,985,292,97],'lagoon-galaxy-betta':[2104,985,292,97],'lagoon-dragon-koi':[2404,985,292,97],'lagoon-moon-ray':[2734,944,231,180]};
 const SPRITE_BASE=(()=>{try{const src=typeof document!=='undefined'&&document.currentScript&&document.currentScript.src;return src?new URL('.',src).href:'big-catch/';}catch(e){return 'big-catch/';}})();
 let spriteImg=null,spriteReady=false;const spriteWaiters=[];
 function loadFishSprites(onReady){
  if(typeof onReady==='function'){if(spriteReady)onReady();else spriteWaiters.push(onReady);}
  if(spriteImg||typeof Image==='undefined')return spriteReady;
  spriteImg=new Image();try{spriteImg.decoding='async';}catch(e){}
  spriteImg.onload=()=>{spriteReady=true;for(const f of spriteWaiters.splice(0))try{f();}catch(e){}};
  spriteImg.onerror=()=>{spriteReady=false;};
  spriteImg.src=SPRITE_BASE+'fish-atlas.webp?v=blender-60-1';
  return spriteReady;
 }
 function drawFishSprite(ctx,f,x,y,L,{angle=0,flip=false,alpha=1,glow=null}={}){
  const r=f&&SPRITE_RECTS[f.id];if(!r)return false;
  if(!spriteReady){loadFishSprites();return false;}
  const s=L*1.04/r[2],w=r[2]*s,h=r[3]*s;
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);if(flip)ctx.scale(-1,1);ctx.globalAlpha*=alpha;
  if(glow){ctx.shadowColor=glow;ctx.shadowBlur=L*.12;}
  ctx.drawImage(spriteImg,r[0],r[1],r[2],r[3],-w/2,-h/2,w,h);
  ctx.restore();return true;
 }
 return {SPRITE_RECTS,loadFishSprites,drawFishSprite,SHAPES,THEMES,timeTheme,drawFish,drawScene,drawUnderwaterLife,drawSkyAtmosphere,drawWaterEdge,drawLandmarks,drawForeground,drawDockDetails,drawDeck,drawCooler,coolerBox,drawRod,rodGeometry,drawLine,drawBobber,drawRipple,drawSplash,drawBurst,waterPoint,layout,shade,rgba,hash};
});

/* 8 Ballz backdrops: the fortune teller's stage the ball sits on, and the
   six answer worlds it opens into (four styles plus two super rare).
   Canvas 2D only, drawn full screen behind the ball. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BallZEightBallzScenes=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const hex=c=>{const n=parseInt(String(c).replace('#',''),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];};
 const rgba=(c,a)=>{const [r,g,b]=Array.isArray(c)?c:hex(c);return 'rgba('+Math.round(r*255)+','+Math.round(g*255)+','+Math.round(b*255)+','+clamp(a,0,1).toFixed(3)+')';};
 const seeded=seed=>()=>((seed=Math.imul(seed^seed>>>15,1|seed)+0x6d2b79f5|0,((seed^seed>>>13)>>>0)%100000)/100000);
 const list=(n,seed,f)=>{const r=seeded(seed);return Array.from({length:n},()=>f(r));};
 function radial(ctx,x,y,r,stops){const g=ctx.createRadialGradient(x,y,0,x,y,r);stops.forEach(([o,c,a])=>g.addColorStop(o,rgba(c,a)));return g;}
 function fill(ctx,W,H,style){ctx.fillStyle=style;ctx.fillRect(0,0,W,H);}
 function vgrad(ctx,H,stops,y0=0){const g=ctx.createLinearGradient(0,y0,0,H);stops.forEach(([o,c])=>g.addColorStop(o,c));return g;}
 function glow(ctx,x,y,r,c,a){ctx.fillStyle=radial(ctx,x,y,r,[[0,c,a],[1,c,0]]);ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();}
 function star4(ctx,x,y,r){ctx.beginPath();for(let k=0;k<4;k++){const a=k*Math.PI/2;ctx.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);ctx.lineTo(x+Math.cos(a+Math.PI/4)*r*.28,y+Math.sin(a+Math.PI/4)*r*.28);}ctx.closePath();ctx.fill();}

 // ---------- the fortune teller's stage (home) ----------
 const wisps=list(9,77,r=>({x:r(),y:r(),s:.5+r(),w:.18+r()*.2,p:r()*TAU}));
 const symbols=list(14,91,r=>({x:r(),y:r()*.55,s:.5+r()*.8,p:r()*TAU,k:Math.floor(r()*3)}));
 function curtain(ctx,x0,x1,H,flip,t){
  const w=x1-x0,folds=6,g=ctx.createLinearGradient(x0,0,x1,0);
  for(let i=0;i<=folds*2;i++){const o=i/(folds*2);g.addColorStop(o,i%2?'#a8173f':'#3d0618');}
  ctx.save();ctx.beginPath();
  const sway=Math.sin(t*.6)*w*.015;
  if(!flip){ctx.moveTo(x0,0);ctx.lineTo(x1,0);ctx.quadraticCurveTo(x1-w*.25+sway,H*.55,x1-w*.05+sway,H);ctx.lineTo(x0,H);}
  else{ctx.moveTo(x1,0);ctx.lineTo(x0,0);ctx.quadraticCurveTo(x0+w*.25+sway,H*.55,x0+w*.05+sway,H);ctx.lineTo(x1,H);}
  ctx.closePath();ctx.fillStyle=g;ctx.fill();
  // soft shading so the velvet reads as heavy folds
  const sh=ctx.createLinearGradient(x0,0,x1,0);sh.addColorStop(flip?1:0,'rgba(0,0,0,.55)');sh.addColorStop(flip?0:1,'rgba(0,0,0,0)');ctx.fillStyle=sh;ctx.fill();
  ctx.restore();
 }
 function candle(ctx,x,y,h,R,t,seed,energy){
  const w=R*.13;
  const body=ctx.createLinearGradient(x-w/2,0,x+w/2,0);body.addColorStop(0,'#c9b48c');body.addColorStop(.45,'#fff2d6');body.addColorStop(1,'#a88d63');
  ctx.fillStyle=body;ctx.beginPath();ctx.roundRect?ctx.roundRect(x-w/2,y-h,w,h,w*.2):ctx.rect(x-w/2,y-h,w,h);ctx.fill();
  ctx.fillStyle='rgba(255,245,220,.9)';ctx.beginPath();ctx.ellipse(x,y-h,w/2,w*.16,0,0,TAU);ctx.fill();
  const fl=1+.12*Math.sin(t*17+seed)+.08*Math.sin(t*31+seed*2)+energy*.25*Math.sin(t*45+seed);
  const fx=x+Math.sin(t*5+seed)*w*.12*(1+energy*3),fy=y-h-w*.1;
  ctx.save();ctx.globalCompositeOperation='lighter';
  glow(ctx,fx,fy-w*.6,R*(1.1+.08*fl),[1,.62,.25],.32);
  ctx.restore();
  ctx.save();ctx.translate(fx,fy);ctx.scale(1,fl);
  const fg=ctx.createRadialGradient(0,-w*.55,0,0,-w*.5,w*.9);fg.addColorStop(0,'#fffbe6');fg.addColorStop(.35,'#ffd36b');fg.addColorStop(1,'rgba(255,120,30,0)');
  ctx.fillStyle=fg;ctx.beginPath();ctx.moveTo(0,-w*1.5);ctx.bezierCurveTo(w*.42,-w*.7,w*.32,0,0,0);ctx.bezierCurveTo(-w*.32,0,-w*.42,-w*.7,0,-w*1.5);ctx.fill();
  ctx.restore();
 }
 function stage(ctx,W,H,s){
  const {t,cx,cy,R}=s,charge=s.charge||0,level=s.level||0;
  fill(ctx,W,H,radial(ctx,cx,cy,Math.max(W,H)*.75,[[0,[.24,.07,.22],1],[.55,[.1,.03,.1],1],[1,[.03,.01,.04],1]]));
  // faint glowing moons and stars painted on the tent wall
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(const m of symbols){const x=m.x*W,y=m.y*H,a=.1+.08*Math.sin(t*.8+m.p),r=R*.06*m.s;ctx.fillStyle=rgba([1,.82,.45],a);
   if(m.k===0){ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();ctx.globalCompositeOperation='destination-out';ctx.beginPath();ctx.arc(x+r*.45,y-r*.2,r*.85,0,TAU);ctx.fill();ctx.globalCompositeOperation='lighter';}
   else star4(ctx,x,y,r*(m.k===1?1:.6));}
  ctx.restore();
  // hanging lantern glow above
  glow(ctx,cx,-R*.2,R*2.2,[1,.55,.3],.12);
  const cw=Math.max(W*.2,R*.9);
  curtain(ctx,0,cw,H,false,t);curtain(ctx,W-cw,W,H,true,t);
  // scalloped valance with a gold fringe across the top
  const vh=Math.max(26,H*.06),n=Math.max(6,Math.round(W/(R*.55)));
  ctx.fillStyle='#6d0f2c';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(W,0);ctx.lineTo(W,vh*.6);
  for(let i=n;i>=0;i--){const x=i/n*W;ctx.quadraticCurveTo(x+W/n*.5,vh*1.25,x,vh*.6);}
  ctx.closePath();ctx.fill();
  ctx.strokeStyle='#e8b64c';ctx.lineWidth=Math.max(2,vh*.08);ctx.beginPath();ctx.moveTo(W,vh*.6);for(let i=n;i>=0;i--){const x=i/n*W;ctx.quadraticCurveTo(x+W/n*.5,vh*1.25,x,vh*.6);}ctx.stroke();
  // round table with a velvet cloth
  const ty=cy+R*1.02,trx=Math.min(W*.46,R*3.2),try_=R*.34;
  const cloth=ctx.createLinearGradient(0,ty,0,H);cloth.addColorStop(0,'#3b0f4a');cloth.addColorStop(1,'#12041a');
  ctx.fillStyle=cloth;ctx.beginPath();ctx.moveTo(cx-trx,ty);
  for(let i=0;i<=14;i++){const x=cx-trx+i/14*trx*2,y=H+Math.sin(i*1.7+t*.4)*4;ctx.lineTo(x,y);}
  ctx.lineTo(cx+trx,ty);ctx.closePath();ctx.fill();
  const top=ctx.createRadialGradient(cx,ty,0,cx,ty,trx);top.addColorStop(0,'#5d1d73');top.addColorStop(1,'#2a0a36');
  ctx.fillStyle=top;ctx.beginPath();ctx.ellipse(cx,ty,trx,try_,0,0,TAU);ctx.fill();
  ctx.strokeStyle='#d9a441';ctx.lineWidth=Math.max(2,R*.025);ctx.beginPath();ctx.ellipse(cx,ty,trx,try_,0,0,Math.PI);ctx.stroke();
  // candles on the table
  candle(ctx,cx-R*1.85,ty+try_*.15,R*.55,R,t,1,level+charge*.5);
  candle(ctx,cx+R*1.85,ty+try_*.15,R*.75,R,t,4,level+charge*.5);
  // low mist that swirls harder as you shake
  ctx.save();ctx.globalCompositeOperation='lighter';
  const sp=s.mist||0;
  for(const m of wisps){
   const a=m.p+sp*m.s,x=cx+Math.cos(a)*trx*(.5+m.x*.6),y=ty+Math.sin(a)*try_*.9-m.y*R*.25,w=trx*m.w*(1+charge*.6);
   ctx.save();ctx.translate(x,y);ctx.scale(1,.32);ctx.fillStyle=radial(ctx,0,0,w,[[0,[.85,.8,1],.1+charge*.12],[1,[.85,.8,1],0]]);ctx.beginPath();ctx.arc(0,0,w,0,TAU);ctx.fill();ctx.restore();
  }
  ctx.restore();
  // carved brass stand that holds the ball
  const sy=cy+R*.96;
  const brass=ctx.createLinearGradient(cx-R*.6,0,cx+R*.6,0);brass.addColorStop(0,'#6b4512');brass.addColorStop(.35,'#ffd877');brass.addColorStop(.6,'#b8822b');brass.addColorStop(1,'#5a380d');
  ctx.fillStyle=brass;ctx.beginPath();ctx.moveTo(cx-R*.42,sy);ctx.lineTo(cx+R*.42,sy);ctx.lineTo(cx+R*.6,sy+R*.2);ctx.lineTo(cx-R*.6,sy+R*.2);ctx.closePath();ctx.fill();
  ctx.beginPath();ctx.ellipse(cx,sy+R*.2,R*.6,R*.07,0,0,TAU);ctx.fill();
  ctx.strokeStyle=brass;ctx.lineWidth=R*.07;ctx.beginPath();ctx.ellipse(cx,sy,R*.45,R*.09,0,0,TAU);ctx.stroke();
 }

 // ---------- Crystal: a glowing ice cave ----------
 const shards=list(26,13,r=>({x:r(),h:.25+r()*.55,w:.03+r()*.06,lean:(r()-.5)*.5,top:r()<.4,tint:r()}));
 const flakes=list(70,17,r=>({x:r(),y:r(),s:.5+r(),p:r()*TAU}));
 function crystal(ctx,W,H,s){
  const {t,cx,cy,R}=s;
  fill(ctx,W,H,radial(ctx,cx,cy,Math.max(W,H)*.8,[[0,[.35,.85,1],1],[.35,[.05,.42,.62],1],[1,[.01,.08,.18],1]]));
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(let i=0;i<5;i++){const x=W*(.15+i*.18)+Math.sin(t*.3+i)*20;const g=ctx.createLinearGradient(x,0,x+W*.1,H);g.addColorStop(0,'rgba(190,245,255,.16)');g.addColorStop(1,'rgba(190,245,255,0)');ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(x-W*.03,0);ctx.lineTo(x+W*.03,0);ctx.lineTo(x+W*.12,H);ctx.lineTo(x+W*.02,H);ctx.fill();}
  ctx.restore();
  for(const c of shards){
   const x=c.x*W,base=c.top?0:H,len=c.h*H*.6*(c.top?.7:1),w=c.w*W,tip=c.top?len:H-len,lx=x+c.lean*len;
   const g=ctx.createLinearGradient(x-w,0,x+w,0);const k=.6+c.tint*.4;
   g.addColorStop(0,rgba([.55*k,.9*k,1],.55));g.addColorStop(.5,rgba([.92,1,1],.85));g.addColorStop(1,rgba([.2*k,.55*k,.85*k],.6));
   ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(x-w,base);ctx.lineTo(lx,tip);ctx.lineTo(x+w,base);ctx.closePath();ctx.fill();
   ctx.strokeStyle='rgba(230,255,255,.6)';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(x,base);ctx.lineTo(lx,tip);ctx.stroke();
   const tw=.5+.5*Math.sin(t*2+c.x*20);ctx.fillStyle=rgba([1,1,1],.7*tw);star4(ctx,lx,tip+(c.top?-6:6),R*.05*tw);
  }
  ctx.fillStyle='rgba(255,255,255,.85)';
  for(const f of flakes){const y=((f.y+t*.03*f.s)%1)*H,x=f.x*W+Math.sin(t+f.p)*14;ctx.beginPath();ctx.arc(x,y,1.2*f.s,0,TAU);ctx.fill();}
 }

 // ---------- Silly: a confetti carnival ----------
 const confetti=list(90,23,r=>({x:r(),y:r(),s:.6+r(),c:Math.floor(r()*6),p:r()*TAU}));
 const balloons=list(7,29,r=>({x:r()<.5?r()*.22:.78+r()*.22,y:r(),s:.8+r()*.5,c:Math.floor(r()*6),p:r()*TAU}));
 const PARTY=['#ff4f9a','#ffd23f','#3ee0c0','#5aa8ff','#b06bff','#ff8a3d'];
 function silly(ctx,W,H,s){
  const {t,cx,cy,R}=s,rays=24,L=Math.max(W,H)*1.2;
  fill(ctx,W,H,'#4b1bb0');
  ctx.save();ctx.translate(cx,cy);ctx.rotate(t*.12);
  for(let i=0;i<rays;i++){if(i%2)continue;ctx.fillStyle='#7a3cf0';ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,L,i/rays*TAU,(i+1)/rays*TAU);ctx.closePath();ctx.fill();}
  ctx.restore();
  fill(ctx,W,H,radial(ctx,cx,cy,Math.max(W,H)*.7,[[0,[1,.55,.85],.35],[1,[.1,0,.25],.5]]));
  // bunting
  for(let row=0;row<2;row++){
   const y0=H*(.07+row*.07),n=Math.round(W/(R*.32));ctx.strokeStyle='rgba(255,255,255,.7)';ctx.lineWidth=2;ctx.beginPath();
   const yAt=x=>y0+Math.sin(x/W*Math.PI)*H*.05;ctx.moveTo(0,yAt(0));for(let i=1;i<=40;i++)ctx.lineTo(i/40*W,yAt(i/40*W));ctx.stroke();
   for(let i=0;i<n;i++){const x=(i+.5)/n*W,y=yAt(x),sw=Math.sin(t*2+i+row)*.15,fw=W/n*.42;ctx.save();ctx.translate(x,y);ctx.rotate(sw);ctx.fillStyle=PARTY[(i+row*2)%6];ctx.beginPath();ctx.moveTo(-fw,0);ctx.lineTo(fw,0);ctx.lineTo(0,fw*1.6);ctx.closePath();ctx.fill();ctx.restore();}
  }
  for(const b of balloons){
   const y=H*(1.15-((b.y+t*.04*b.s)%1.3)),x=b.x*W+Math.sin(t+b.p)*12,r=R*.2*b.s;
   ctx.strokeStyle='rgba(255,255,255,.5)';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(x,y+r*1.15);ctx.quadraticCurveTo(x+8,y+r*2,x,y+r*3);ctx.stroke();
   ctx.fillStyle=radial(ctx,x-r*.35,y-r*.4,r*1.4,[[0,hex(PARTY[b.c]).map(v=>Math.min(1,v+.35)),1],[.5,PARTY[b.c],1],[1,hex(PARTY[b.c]).map(v=>v*.6),1]]);
   ctx.beginPath();ctx.ellipse(x,y,r*.85,r*1.05,0,0,TAU);ctx.fill();
  }
  for(const c of confetti){
   const y=((c.y+t*.08*c.s)%1.05)*H,x=c.x*W+Math.sin(t*1.5+c.p)*18;ctx.save();ctx.translate(x,y);ctx.rotate(t*3*c.s+c.p);ctx.scale(1,Math.abs(Math.sin(t*4+c.p))+.2);
   ctx.fillStyle=PARTY[c.c];ctx.fillRect(-4*c.s,-2.5*c.s,8*c.s,5*c.s);ctx.restore();
  }
 }

 // ---------- Spooky: Haunted Hill (friendly-creepy, never scary) ----------
 const nstars=list(120,31,r=>({x:r(),y:r()*.6,r:.4+r()*1.2,p:r()*TAU,s:.6+r()*2}));
 const ghosts=list(4,37,r=>({x:r(),y:.2+r()*.4,s:.7+r()*.5,p:r()*TAU,v:.02+r()*.03}));
 const bats=list(9,39,r=>({x:r(),y:.1+r()*.35,s:.6+r()*.6,p:r()*TAU,v:.04+r()*.05}));
 const wisps2=list(16,47,r=>({x:r(),y:.55+r()*.4,p:r()*TAU,s:.5+r()}));
 function ghost(ctx,x,y,r,t,p){
  ctx.save();ctx.translate(x,y);
  ctx.save();ctx.globalCompositeOperation='lighter';glow(ctx,0,0,r*2,[.7,.85,1],.18);ctx.restore();
  ctx.fillStyle='rgba(240,246,255,.88)';ctx.beginPath();ctx.arc(0,-r*.2,r*.7,Math.PI,TAU);ctx.lineTo(r*.7,r*.7);
  for(let k=4;k>=0;k--){const xx=-r*.7+k*r*.35;ctx.quadraticCurveTo(xx+r*.17,r*(.95+.12*Math.sin(t*4+k+p)),xx,r*.7);}
  ctx.closePath();ctx.fill();
  ctx.fillStyle='#1a1430';ctx.beginPath();ctx.ellipse(-r*.24,-r*.25,r*.1,r*.15,0,0,TAU);ctx.ellipse(r*.24,-r*.25,r*.1,r*.15,0,0,TAU);ctx.fill();
  ctx.beginPath();ctx.ellipse(0,r*.05,r*.12,r*.09,0,0,TAU);ctx.fill();
  ctx.restore();
 }
 function haunted(ctx,W,H,s){
  const {t,cx,cy,R}=s;
  fill(ctx,W,H,vgrad(ctx,H,[[0,'#120a2e'],[.55,'#2d1754'],[1,'#0b0618']]));
  for(const st of nstars){ctx.fillStyle=rgba([.9,.9,1],.3+.6*(.5+.5*Math.sin(t*st.s+st.p)));ctx.beginPath();ctx.arc(st.x*W,st.y*H,st.r,0,TAU);ctx.fill();}
  // big full moon with drifting clouds
  const mx=W*.78,my=H*.24,mr=R*.85;
  ctx.save();ctx.globalCompositeOperation='lighter';glow(ctx,mx,my,mr*3,[.75,.85,1],.25);ctx.restore();
  ctx.fillStyle=radial(ctx,mx-mr*.3,my-mr*.3,mr*1.4,[[0,[1,.99,.9],1],[1,[.85,.85,.75],1]]);ctx.beginPath();ctx.arc(mx,my,mr,0,TAU);ctx.fill();
  ctx.fillStyle='rgba(180,170,150,.35)';[[-.3,-.2,.18],[.25,.15,.14],[-.05,.4,.1]].forEach(([dx,dy,k])=>{ctx.beginPath();ctx.arc(mx+dx*mr,my+dy*mr,mr*k,0,TAU);ctx.fill();});
  for(let i=0;i<3;i++){const x=((i*.37+t*.012)%1.4-.2)*W,y=H*(.18+i*.07);ctx.fillStyle='rgba(60,40,100,.55)';ctx.beginPath();ctx.ellipse(x,y,R*1.3,R*.18,0,0,TAU);ctx.fill();}
  // hill with a crooked house and bare trees
  const hy=cy+R*.75;
  ctx.fillStyle='#120a22';ctx.beginPath();ctx.moveTo(0,hy+R*.3);ctx.quadraticCurveTo(W*.25,hy-R*.5,W*.5,hy+R*.1);ctx.quadraticCurveTo(W*.78,hy-R*.6,W,hy);ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.closePath();ctx.fill();
  const hx=W*.14,hb=hy-R*.12,hw=R*.7;
  ctx.fillStyle='#1b1030';ctx.beginPath();ctx.moveTo(hx-hw*.5,hb);ctx.lineTo(hx-hw*.5,hb-hw*.6);ctx.lineTo(hx-hw*.05,hb-hw*1.15);ctx.lineTo(hx+hw*.45,hb-hw*.62);ctx.lineTo(hx+hw*.5,hb);ctx.closePath();ctx.fill();
  ctx.fillRect(hx+hw*.15,hb-hw*1.15,hw*.12,hw*.4);
  const lit=.6+.4*Math.sin(t*2.3);ctx.fillStyle=rgba([1,.8,.3],.75*lit);ctx.fillRect(hx-hw*.3,hb-hw*.5,hw*.18,hw*.16);ctx.fillStyle=rgba([1,.8,.3],.6);ctx.fillRect(hx+hw*.1,hb-hw*.45,hw*.18,hw*.16);
  const tree=(x,y,h,flip)=>{ctx.strokeStyle='#160c26';ctx.lineCap='round';const br=(x0,y0,a,l,w,d)=>{if(d>4||l<4)return;const x1=x0+Math.cos(a)*l,y1=y0+Math.sin(a)*l;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.stroke();br(x1,y1,a-.5*flip,l*.68,w*.65,d+1);br(x1,y1,a+.42*flip,l*.62,w*.6,d+1);};br(x,y,-Math.PI/2+.12*flip,h,h*.12,0);};
  tree(W*.9,hy+R*.05,R*.75,1);tree(W*.32,hy-R*.08,R*.55,-1);
  // friendly ghosts floating about
  for(const g of ghosts){const x=((g.x+t*g.v)%1.3-.15)*W,y=g.y*H+Math.sin(t*1.5+g.p)*R*.12;ghost(ctx,x,y,R*.28*g.s,t,g.p);}
  // bats flapping across the moon
  ctx.fillStyle='#0c0618';
  for(const b of bats){const x=((b.x+t*b.v)%1.2-.1)*W,y=b.y*H+Math.sin(t*3+b.p)*10,w=R*.16*b.s,f=Math.sin(t*14+b.p);
   ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x-w*.5,y-w*.5*f,x-w,y+w*.1*f);ctx.quadraticCurveTo(x-w*.5,y+w*.1,x,y+w*.15);ctx.quadraticCurveTo(x+w*.5,y+w*.1,x+w,y+w*.1*f);ctx.quadraticCurveTo(x+w*.5,y-w*.5*f,x,y);ctx.fill();}
  // purple ground fog and green will-o'-wisps
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(let i=0;i<6;i++){const x=((i/6+t*.02*(i%2?1:-1))%1+1)%1*W,y=H*(.86+.04*Math.sin(t*.5+i));ctx.save();ctx.translate(x,y);ctx.scale(1,.3);glow(ctx,0,0,R*1.6,[.6,.4,.95],.18);ctx.restore();}
  for(const w of wisps2){const x=w.x*W+Math.sin(t*.8+w.p)*20,y=w.y*H+Math.cos(t*.6+w.p)*14,a=.5+.5*Math.sin(t*2*w.s+w.p);glow(ctx,x,y,R*.08*w.s+3,[.5,1,.6],.55*a);}
  ctx.restore();
 }

 // ---------- Dare: game show spotlights ----------
 function dare(ctx,W,H,s){
  const {t,cx,cy,R}=s;
  fill(ctx,W,H,vgrad(ctx,H,[[0,'#170726'],[.7,'#2a0b3d'],[1,'#07020c']]));
  // LED wall panels
  const cols=12,rows=5;
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){const v=.5+.5*Math.sin(t*3+i*.7+j*1.3);ctx.fillStyle=rgba([.35+.3*v,.1,.6+.3*v],.18+.12*v);ctx.fillRect(i/cols*W+3,j/rows*H*.7+3,W/cols-6,H*.7/rows-6);}
  // glossy floor
  const fy=cy+R*1.05;ctx.fillStyle=vgrad(ctx,H,[[0,'#3a1450'],[1,'#0a0310']],fy);ctx.fillRect(0,fy,W,H-fy);
  ctx.save();ctx.translate(cx,fy+R*.15);ctx.scale(1,.2);glow(ctx,0,0,R*2.2,[1,.85,.4],.4);ctx.restore();
  // sweeping spotlights
  ctx.save();ctx.globalCompositeOperation='lighter';
  [[.12,[1,.85,.3]],[.38,[.4,.9,1]],[.62,[1,.4,.8]],[.88,[1,.85,.3]]].forEach(([x,c],i)=>{
   const sx=W*x,a=Math.sin(t*(.7+i*.15)+i*2)*.35,tx=cx+Math.sin(a)*W*.4,ty=fy+R*.2,w=R*.9;
   const g=ctx.createLinearGradient(sx,0,tx,ty);g.addColorStop(0,rgba(c,.5));g.addColorStop(1,rgba(c,.05));
   ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(sx-8,0);ctx.lineTo(sx+8,0);ctx.lineTo(tx+w,ty);ctx.lineTo(tx-w,ty);ctx.closePath();ctx.fill();
   ctx.save();ctx.translate(tx,ty);ctx.scale(1,.22);glow(ctx,0,0,w*1.2,c,.35);ctx.restore();
  });
  ctx.restore();
  // chasing marquee bulbs around the edge
  const step=Math.max(26,R*.22),per=Math.floor((W+H)*2/step);
  for(let i=0;i<per;i++){
   let d=i*step,x,y;
   if(d<W){x=d;y=8;}else if((d-=W)<H){x=W-8;y=d;}else if((d-=H)<W){x=W-d;y=H-8;}else{d-=W;x=8;y=H-d;}
   const on=(i+Math.floor(t*8))%3===0;
   ctx.fillStyle=on?'#ffe27a':'rgba(255,226,122,.25)';ctx.beginPath();ctx.arc(x,y,on?5:4,0,TAU);ctx.fill();
   if(on){ctx.save();ctx.globalCompositeOperation='lighter';glow(ctx,x,y,16,[1,.85,.4],.5);ctx.restore();}
  }
 }

 // ---------- super rare: Rainbow Sky ----------
 const clouds=list(9,41,r=>({x:r(),y:.62+r()*.38,s:.7+r()*.8,v:.01+r()*.02}));
 const sparkles=list(60,43,r=>({x:r(),y:r()*.7,s:.5+r(),p:r()*TAU}));
 function rainbow(ctx,W,H,s){
  const {t,cx,cy,R}=s;
  fill(ctx,W,H,vgrad(ctx,H,[[0,'#6fb7ff'],[.55,'#b8a6ff'],[1,'#ffc4ec']]));
  glow(ctx,cx,cy-R*.2,Math.max(W,H)*.5,[1,1,.9],.45);
  const colors=['#ff4b5c','#ff9a3c','#ffe14d','#5ee36b','#4fb8ff','#6b6bff','#b65cff'];
  ctx.save();ctx.globalAlpha*=.78;ctx.lineCap='butt';
  const rr=R*2.35,band=R*.16;
  colors.forEach((c,i)=>{ctx.strokeStyle=c;ctx.lineWidth=band;ctx.beginPath();ctx.arc(cx,cy+R*1.1,rr-i*band,Math.PI,TAU);ctx.stroke();});
  ctx.restore();
  for(const sp of sparkles){const a=.5+.5*Math.sin(t*3*sp.s+sp.p);ctx.fillStyle=rgba([1,1,1],a);star4(ctx,sp.x*W,sp.y*H,R*.06*sp.s*a+1);}
  for(const c of clouds){
   const x=((c.x+t*c.v)%1.3-.15)*W,y=c.y*H,r=R*.42*c.s;
   ctx.fillStyle='rgba(120,90,170,.18)';[[0,0,1],[.8,.1,.8],[-.8,.12,.75],[.35,-.45,.7],[-.4,-.4,.65]].forEach(([dx,dy,k])=>{ctx.beginPath();ctx.arc(x+dx*r,y+dy*r+r*.12,r*k,0,TAU);ctx.fill();});
   ctx.fillStyle='#ffffff';[[0,0,1],[.8,.1,.8],[-.8,.12,.75],[.35,-.45,.7],[-.4,-.4,.65]].forEach(([dx,dy,k])=>{ctx.beginPath();ctx.arc(x+dx*r,y+dy*r,r*k,0,TAU);ctx.fill();});
  }
 }

 // ---------- super rare: Sunken Treasure ----------
 const jellies=list(5,53,r=>({x:r(),y:r(),s:.6+r()*.7,p:r()*TAU,c:r()<.5?[1,.45,.85]:[.4,.95,1]}));
 const fish=list(8,59,r=>({y:.15+r()*.55,s:.5+r()*.8,v:.03+r()*.05,o:r(),d:r()<.5?1:-1}));
 const coins=list(40,61,r=>({x:r(),y:r(),p:r()*TAU}));
 const seaBubbles=list(40,67,r=>({x:r(),y:r(),s:.5+r(),p:r()*TAU}));
 function ocean(ctx,W,H,s){
  const {t,cx,cy,R}=s;
  fill(ctx,W,H,vgrad(ctx,H,[[0,'#0a8fb5'],[.45,'#04506e'],[1,'#011726']]));
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(let i=0;i<7;i++){const x=W*(i/6)+Math.sin(t*.4+i*1.7)*W*.04,w=W*(.03+.02*Math.sin(t*.7+i));const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'rgba(200,255,255,.22)');g.addColorStop(1,'rgba(200,255,255,0)');ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(x-w,0);ctx.lineTo(x+w,0);ctx.lineTo(x+w*3+W*.08,H);ctx.lineTo(x-w*2+W*.08,H);ctx.fill();}
  ctx.restore();
  for(const f of fish){
   const x=((f.o+t*f.v*f.d)%1+1)%1*W*1.2-W*.1,y=f.y*H+Math.sin(t*2+f.o*9)*8,L=R*.28*f.s;
   ctx.fillStyle='rgba(1,30,45,.65)';ctx.save();ctx.translate(x,y);ctx.scale(f.d,1);
   ctx.beginPath();ctx.ellipse(0,0,L,L*.38,0,0,TAU);ctx.fill();ctx.beginPath();ctx.moveTo(-L*.8,0);ctx.lineTo(-L*1.4,-L*.4);ctx.lineTo(-L*1.4,L*.4);ctx.closePath();ctx.fill();ctx.restore();
  }
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(const j of jellies){
   const x=j.x*W+Math.sin(t*.3+j.p)*30,y=H*(.15+((j.y+t*.02*j.s)%1)*.6),r=R*.25*j.s,pulse=1+.12*Math.sin(t*2.4+j.p);
   glow(ctx,x,y,r*2.2,j.c,.25);
   ctx.fillStyle=radial(ctx,x,y-r*.2,r*1.2,[[0,[1,1,1],.8],[.5,j.c,.6],[1,j.c,.15]]);
   ctx.beginPath();ctx.ellipse(x,y,r*pulse,r*.75/pulse,0,Math.PI,TAU);ctx.closePath();ctx.fill();
   ctx.strokeStyle=rgba(j.c,.5);ctx.lineWidth=1.6;
   for(let k=0;k<5;k++){const sx=x-r*.7+k*r*.35;ctx.beginPath();ctx.moveTo(sx,y);for(let q=1;q<=8;q++)ctx.lineTo(sx+Math.sin(t*3+q*.8+k)*r*.12,y+q*r*.22);ctx.stroke();}
  }
  ctx.restore();
  // sandy floor with a glittering treasure pile
  const sy=cy+R*1.08;
  ctx.fillStyle=vgrad(ctx,H,[[0,'#c9a25a'],[1,'#5b3d17']],sy);ctx.beginPath();ctx.moveTo(0,sy+R*.2);ctx.quadraticCurveTo(W*.5,sy-R*.15,W,sy+R*.25);ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.closePath();ctx.fill();
  for(const c of coins){const x=cx+(c.x-.5)*R*3.4,y=sy+R*.12+c.y*R*.4,tw=.5+.5*Math.sin(t*3+c.p);ctx.fillStyle=rgba([1,.82,.25],.9);ctx.beginPath();ctx.ellipse(x,y,R*.06,R*.025,0,0,TAU);ctx.fill();if(tw>.85){ctx.fillStyle='#fff';star4(ctx,x,y-R*.02,R*.07*tw);}}
  ctx.strokeStyle='rgba(220,250,255,.55)';ctx.lineWidth=1.2;
  for(const b of seaBubbles){const y=H*(1-((b.y+t*.06*b.s)%1)),x=b.x*W+Math.sin(t*2+b.p)*10;ctx.beginPath();ctx.arc(x,y,2.5*b.s,0,TAU);ctx.stroke();}
 }

 const DRAW={stage,crystal,carnival:silly,haunted,gameshow:dare,rainbow,ocean};
 function draw(ctx,id,W,H,s){(DRAW[id]||stage)(ctx,W,H,s);}
 return {draw,ids:Object.keys(DRAW)};
});

/* Gameplay geometry adapters for the supplied Clover Hills layouts.
   The native renderer retains its scenery, lighting, materials and shaders. */
(function(root){
'use strict';
const W=root.BallZGolfWorld,{X,Z}=W.math,S=.037,tau=Math.PI*2,TAU=tau;
const brass='#d8ba77',wood='#6b5139',cream='#f3edda',ivory=cream,dark='#213d35',go='#8eecc1',wait='#ef805a';
const gold=brass,ink='#38453b',pos=(q,l=0)=>[X(q.x),q.h*S+l,Z(q.y)];
const tint=(hex,k)=>[1,3,5].map(i=>Math.min(1,parseInt(hex.slice(i,i+2),16)*k/255)),toolsForMotion={X,Z,S,tint};
const fixed=new WeakMap(),decorations=new WeakMap(),oldTrack=root.BallZTrack,oldMini=W.mini,oldPick=W.World.prototype.pick;
 function deck(c){
   if(fixed.has(c))return fixed.get(c);
   const m=new W.Mesh(),d=c.deck,h=d.h*S;
   const edge=(x,side,up=0,inset=0)=>[X(x),h+up,Z(d.center(x)+side*(d.half(x)-inset))];
   const cut=x=>Math.sqrt(Math.max(0,d.r*d.r-(x-d.slot)**2));
   const face=(a,b,j,k,col,mat=0)=>m.quad(a,b,j,k,col,mat,[0,1,0]);
   const turf=root.CloverArt?.profile(c)?.grass||['#60a567','#82ad45','#589d69','#72ac56'][c.clover%4];
   for(let x=40;x<d.end;){
     const near=x>=d.slot-d.r&&x<d.slot+d.r;
     const b=Math.min(d.end,x+(near?2:6),x<d.slot-d.r?d.slot-d.r:Infinity);
     if(near){
       for(const s of [-1,1]){
         const rim=(xx,lift)=>[X(xx),h+lift,Z(d.y+s*cut(xx))];
         face(edge(x,s),edge(b,s),rim(b,0),rim(x,0),turf,1);
         m.quad(rim(x,0),rim(b,0),rim(b,-.32),rim(x,-.32),dark);
       }
     }else face(edge(x,-1),edge(b,-1),edge(b,1),edge(x,1),turf,1);
     for(const s of [-1,1]){
       const a=edge(x,s),e=edge(b,s);
       m.quad(edge(x,s,-.29),edge(b,s,-.29),edge(b,s,.29),edge(x,s,.29),d.color,50);
       face(edge(x,s,.29),edge(b,s,.29),edge(b,s,.29,3),edge(x,s,.29,3),Math.floor(x/18)%2?cream:brass);
       m.quad(a,e,edge(b,s,.29),edge(x,s,.29),wood,2);
       face(edge(x,s,.013),edge(b,s,.013),edge(b,s,.013,4),edge(x,s,.013,4),'#356542');
     }
     x=b;
   }
   for(const x of [40,d.end]){
     const top=x===40?.34:0;
     m.quad(edge(x,-1,-.3),edge(x,1,-.3),edge(x,1,top),edge(x,-1,top),d.color,50);
     if(x===40){const P=(s,y,inset=0)=>{const v=edge(x,s,y,inset);v[0]-=.012;return v;};
      m.quad(P(-1,-.23,.03),P(1,-.23,.03),P(1,-.13,.03),P(-1,-.13,.03),tint(d.color,.74),47);
      m.quad(P(-1,.22,.03),P(1,.22,.03),P(1,.29,.03),P(-1,.29,.03),cream,49);
     }
   }
   for(const s of [-1,1])for(let x=60;x<d.end;x+=54){
     const [xx,,z]=edge(x,s),bottom=c.height(x)*S-.04;
     m.cyl(xx,bottom,z,.125,.11,h-bottom,wood,2,7);
     m.cyl(xx,h-.4,z,.16,.16,.17,brass,0,8);
     m.beam([xx,h-.93,z],[xx+.69,h-.15,z],.065,wood,2,5);
   }
   m.ring(X(d.slot),h+.024,Z(d.y),d.r*S,(d.r+4)*S,brass,7,32);
   m.ring(X(d.slot),h+.027,Z(d.y),(d.r+4)*S,(d.r+6)*S,dark,0,32);
   for(let j=-1;j<=1;j++)for(const sign of [-1,1]){
     const z=Z(d.center(d.end)+j*13);
     m.beam([X(d.end-10),h+.03,z+.16*sign],[X(d.end-4),h+.03,z],.032,cream,7,5);
   }
   const data=new Float32Array(m.data);fixed.set(c,data);return data;
 }
 function device(m,c,t){
   const q=c.device;if(!q)return;
   const p=c.pose(t),x=X(p.x),z=Z(p.y),h=c.height(p.x)*S;
   const base=(x,y,lift)=>[X(x),c.height(x)*S+lift,Z(y)];
   if(q.gate){
     const light=p.open?go:wait,bar=h+p.lift*S;
     const tone={bell:'#b48530',sluice:'#365664',gate:'#b03c29',signal:'#222d31',finish:'#164936'}[q.type];
     const width=(p.Y-p.y)*S;
     for(const s of [-1,1]){
       const zz=Z(q.y)+s*width*.5;
       m.cyl(x,h-.25,zz,.105,.084,2.21,tone,0,9);
       m.cyl(x,h+1.84,zz,.134,.134,.1,brass,0,9);
       m.sphere(x,h+2.07,zz,.14,.16,.14,light,7,8,4);
     }
     m.box(x,bar,z+width*.5,.23,.38,width,tone);
     for(let i=0;i<10;i++){
       m.box(x-.122,bar+.04,z+(i+.5)*width/10,.028,.28,width/10,i%2?cream:q.type==='finish'?dark:tone);
     }
     m.box(x,bar+.38,z+width*.5,.26,.055,width,light,7);
     if(q.type==='bell'){
       m.cyl(x,bar+.44,Z(q.y),.23,.11,.3,brass,0,10);
       m.sphere(x,bar+.79,Z(q.y),.073,.073,.073,brass,0,6,4);
     }
   }else if(q.rotor){
     m.cyl(x,h-.12,z,.19,.19,.75,dark,0,10);
     m.cyl(x,h+.63,z,.22,.04,.18,brass,0,10);
     for(let i=0;i<8;i++){
       const pt=j=>base(p.x+(p.X-p.x)*j/8,p.y+(p.Y-p.y)*j/8,.26);
       const band=q.type==='tail'?(i>5?cream:'#db5625'):q.type==='wand'?(i%2?'#d2b9fa':'#983a95'):(i%2?brass:dark);
       m.beam(pt(i),pt(i+1),.18,band,0,8);
     }
     m.sphere(...base(p.X,p.Y,.26),.2,.2,.2,cream,7,8,4);
   }else if(q.type==='log'){
     m.beam(base(p.x,p.y,.36),base(p.X,p.Y,.36),.39,wood,2,12);
     for(const u of [p.x,p.X])m.sphere(...base(u,p.y,.36),.055,.33,.33,'#e0b876',0,8,5);
   }else if(q.type==='apple'){
     m.sphere(x,h+.38,z,.41,.4,.41,'#dc2f24',0,12,8,true);
     const a=z*2.45;
     m.beam([x,h+.38,z],[x,h+.38+.54*Math.cos(a),z+.54*Math.sin(a)],.043,wood);
   }else{
     const r=p.r*S;
     m.box(x,h+.08,z,r*1.46,.43,r*1.5,q.type==='honey'?brass:wood,2);
     for(const s of [-1,1])for(const j of [-1,1])m.sphere(x+s*r*.63,h+.13,z+j*r*.5,.087,.15,.15,dark,0,7,4);
     for(let i=-1;i<=1;i++)m.cyl(x+i*.15,h+.5,z,.145,i===0?.09:0,i===0?.42:.29,q.type==='ore'?'#60e3ff':q.type==='carrot'?'#ff8e39':'#f5bf2c',0,6);
   }
 }
function summitTrack(m,c,p,tools){
 const {rails,strips,point,ds,pin,island}=c.surface;
 const stone=c.showcase===13,alpine=c.showcase===5;
 const wall=stone?'#80796b':alpine?'#993f29':'#754525',cap=stone?'#d9ccaa':alpine?'#f8e8ba':'#e1bd75';
 const r=c.cupRadius*.95;
 for(let i=0;i<strips.length;i++){
   const s=i*ds,wood=stone&&s<370;
   const paint=wood?(i%2?'#be9564':'#b58a59'):i%10<5?p.grass:tint(p.grass,.89);
   if(s+ds>pin-r&&s<pin+r){
     // Level finishing apron. Clip to a circular opening in course coordinates.
     const lo=Math.max(s,pin-r),hi=Math.min(s+ds,pin+r),steps=[s,lo,hi,s+ds];
     for(let u=lo+.65;u<hi;u+=.65)steps.push(u);
     steps.sort((a,b)=>a-b);
     const q=(u,side)=>point(u,side*Math.sqrt(Math.max(0,r*r-(u-pin)**2))/c.surface.frame(u).w);
     for(let j=1;j<steps.length;j++){
       const a=steps[j-1],b=steps[j];if(b-a<1e-8)continue;
       for(const k of [-1,1])m.quad(pos(point(a,k)),pos(point(b,k)),pos(q(b,k)),pos(q(a,k)),paint,30,[0,1,0]);
     }
   }else for(const f of strips[i])m.tri(pos(f.a),pos(f.d),pos(f.b),paint,wood?21:30);
   const [a,b]=rails[i][0],[d,e]=rails[i][1];
   // Follow each face on the underside too. A single chord would span the bowl.
   for(const f of strips[i])m.tri(pos(f.a,-.26),pos(f.b,-.26),pos(f.d,-.26),ink,stone?29:2);
   for(const [u,v] of rails[i]){
     const A=pos(u),B=pos(v),len=Math.hypot(B[2]-A[2],B[0]-A[0]),dx=(B[2]-A[2])*.16/len,dz=(A[0]-B[0])*.16/len;
     const out=(p,y)=>[p[0]+dx,p[1]+y,p[2]+dz];
     m.quad(pos(u,-.26),pos(u,.32),pos(v,.32),pos(v,-.26),wall,stone?29:2);
     m.quad(out(A,-.26),out(B,-.26),out(B,.32),out(A,.32),wall,stone?29:2);
     m.quad(pos(u,.32),out(A,.32),out(B,.32),pos(v,.32),i%7?cap:gold,0,[0,1,0]);
     if(i%6===0&&u.h>9&&!stone){
       m.cyl(A[0],-.36,A[2],.14,.1,A[1]+.55,ink,2,8);
       m.cyl(A[0],A[1]+.28,A[2],.14,.13,.1,cap,0,8);
     }
   }
 }
 if(!island){
   // Outer-bank chevrons make the blind bend readable at ball height.
   const signs=stone?[425,474,526,578,630,716,765,814]:[438,502,566,630,694,758];
   for(const s of signs){
     const v=point(s,-1),f=c.surface.frame(s),o=pos(v);
     const loc=(u,h)=>[o[0]+u*f.tx+.74*f.ty,o[1]+h*.76,o[2]+u*f.ty-.74*f.tx];
     m.beam(loc(0,.19),loc(0,1.07),.055,ink,2,6);
     m.quad(loc(-.42,.65),loc(.42,.65),loc(.42,1.29),loc(-.42,1.29),stone?'#17425a':'#b63822');
     for(const k of [-1,1]){
       const a=loc(-.16,.97+.2*k),b=loc(.16,.97);
       for(const p of [a,b]){p[0]-=.046*f.ty;p[2]+=.046*f.tx}
       m.beam(a,b,.047,cream,7,5);
     }
   }
 }
 if(stone){
   // Twin barrel arches straddle the returning green. The middle span stays clear.
   for(const z of [-1.52,1.17]){
     for(const u of [50,144,226,382,451]){
       const a=point(u-40,0),x=X(u),h=a.h*S;
       m.box(x,-.36,z,.76,h+.25,.74,'#948b78',24);
       m.box(x,h-.68,z,.99,.46,.9,'#c8b493',24);
     }
     for(const [l,r] of [[50,144],[144,226],[226,382],[382,451]]){
       const a=(i,v)=>[X(l+(r-l)*i/24),5.73-v*(1.7-1.43*Math.sin(Math.PI*i/24)),z];
       for(let i=0;i<24;i++){
         m.quad(a(i,0),a(i,1),a(i+1,1),a(i+1,0),i%2?'#998874':'#b2a68d',24);
         m.beam(a(i,1),a(i+1,1),.096,cap,0,6);
       }
     }
   }
   for(let i=72;i<154;i+=8){
     const v=point(i*ds,0);if(v.h<11)continue;
     m.cyl(X(v.x),-.35,Z(v.y),.54,.41,v.h*S+.16,'#9c957c',24,9);
   }
 }else if(island){
   const x=X(island.x),z=Z(island.y);
   m.cyl(x,-.34,z,1.44,1.44,1.84,'#765738',2,36);
   m.ring(x,1.52,z,1.27,1.45,'#ab9363',2,40);
   m.disc(x,1.51,z,1.28,'#798844',8);
   for(let i=0;i<25;i++){
      const a=i*TAU/25;
      m.sphere(x+1.18*Math.cos(a),1.56,z+1.18*Math.sin(a),.125,.12,.115,i%3?'#e9aa52':'#fff5d1',0,6,4,true);
   }
 }
 // The new, high tee needs its own marker.
 m.ring(X(c.tee.x),c.tee.h*S+.023,Z(c.tee.y),.4,.45,cream,7,32);

}

function features(m,c){
 if(!c.clover)return;
  for(const p of c.pipes)for(const exit of [false,true]){
    const q=exit?p.ex:p.x,z=exit?p.ey:p.y,r=p.r*S;
    // Conform each brass lip to the local slope, including the quarry outfall.
    const point=(a,d,h)=>[X(q)+d*Math.cos(a),c.height(q+d*Math.cos(a)/S)*S+h,Z(z)+d*Math.sin(a)];
    for(let i=0;i<40;i++){
      const a=tau*i/40,b=tau*(i+1)/40;
      for(const [lo,hi,y,col] of [[0,.82,.028,dark],[.82,.98,.043,p.color],[.98,1.13,.053,i%5?brass:ivory],[1.13,1.19,.033,'#654029']])
       m.quad(point(a,r*lo,y),point(b,r*lo,y),point(b,r*hi,y),point(a,r*hi,y),col,0,[0,1,0]);
    }
    if(exit){
      for(const sign of [-1,1])m.beam(point(p.bearing,.29,.082),point(p.bearing+sign*1.95,.31,.082),.048,p.color,7,5);
    }else{
      for(let k=0;k<3;k++){
        const a=k*tau/3;
        for(let i=0;i<12;i++)m.beam(point(a+i*.14,.53-i*.035,.074),point(a+(i+1)*.14,.495-i*.035,.074),.027,p.color,7,5);
      }
    }
  }
  if(c.jump){
    const {x,y,half}=c.jump;
    for(let i=0;i<6;i++)m.box(X(x-30+5*i),.018+i*.012,Z(y),.18,.024,2*half*S,i%2?'#ffe68e':'#107875');
    for(const sign of [-1,1])m.beam([X(x-13),.13,Z(y+sign*12)],[X(x+1),.13,Z(y)],.046,ivory,7,5);
  }
}
root.BallZTrack=function(m,c,p,tools){
 if(c.surface){summitTrack(m,c,p,tools);root.summitVista?.(m,c,tools);}
 else{oldTrack(m,c,p,tools);features(m,c);
  if(c.clover)(c.clover<=9?root.cloverFront:root.cloverBack)?.(m,c,tools);
 }
};
function paint(m,c,b,opt={}){
 if(!c.clover&&!c.surface)return;
 const append=data=>{for(let i=0;i<data.length;i++)m.data.push(data[i]);};
 if(c.deck&&b.upper&&!b.fall)append(deck(c));
 if(c.device){
  // The camera's occlusion pass has already built this exact live obstacle.
  if(opt.deviceMesh)append(opt.deviceMesh);else device(m,c,b.clock||0);
 }
 if(c.clover){
  const reduced=root.matchMedia?.('(prefers-reduced-motion: reduce)').matches,clock=reduced?0:b.clock||0;
  const effect=c.clover<=9?root.motionFront:root.motionBack;
  if(!effect)return;
  if(opt.eyesUp){
   // Background-only details: 30 Hz with cache reuse between full-speed
   // ball and obstacle frames. Reduced motion builds the same pose once.
   const frame=Math.floor(clock*30+1e-6),old=decorations.get(c);
   if(old?.frame===frame&&old.effect===effect){append(old.data);return;}
   const scenery=new W.Mesh();effect(scenery,c,toolsForMotion,frame/30);
   const data=new Float32Array(scenery.data);decorations.set(c,{frame,effect,data});append(data);
  }else effect(m,c,toolsForMotion,clock);
 }
}
function height(c,b,x,y){
 if(c.surface){const sf=c.surface,base=sf.idx(b),f=[0,5,-5,10,-10,15,-15,20,-20].map(j=>sf.locate(x,y,base+j)).find(p=>p&&Math.abs(p.s-b.station)<140);if(!f||c.surface.island&&Math.hypot(x-c.surface.island.x,y-c.surface.island.y)<c.surface.island.r+3)return null;return f.h;}
 if(b.upper&&c.deck){const d=c.deck;if(x<40||x>d.end||Math.abs(y-d.center(x))>d.half(x)||Math.hypot(x-d.slot,y-d.y)<d.r)return null;return d.h;}
 return null;
}
function mini(canvas,c,b,angle,o={}){
 if(!c.surface){oldMini.call(W,canvas,c,b,angle,o);if(!c.clover)return;}
 const g=canvas.getContext('2d');g.save();g.scale(canvas.width/640,canvas.height/420);
 const disk=(x,y,r,color)=>{g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,tau);g.fill()};
 if(c.surface){
   g.fillStyle='#182f29';g.fillRect(0,0,640,420);
   const rows=c.surface.rows,seq=Array.from({length:rows.length-1},(_,i)=>i);
   if(c.showcase===13&&b.station<600)seq.reverse();
   for(const i of seq){const l=rows[i],r=rows[i+1];g.beginPath();for(const p of [l[0],r[0],r.at(-1),l.at(-1)])g.lineTo(p.x,p.y);g.closePath();
     g.fillStyle='hsl(88,36%,'+(37+l[0].h*.13)+'%)';g.fill();g.lineWidth=1.5;g.strokeStyle=g.fillStyle;g.stroke();
     for(const j of [0,l.length-1]){g.beginPath();g.moveTo(l[j].x,l[j].y);g.lineTo(r[j].x,r[j].y);g.lineWidth=3;g.strokeStyle='#d5d2b5';g.stroke();}
   }
   if(c.surface.island)disk(c.surface.island.x,c.surface.island.y,c.surface.island.r,'#685745');
   root.PuttCamera?.paintGhostMap(g,c,o);
   disk(c.cup.x,c.cup.y,c.cupRadius+3,'#e77d60');disk(c.cup.x,c.cup.y,c.cupRadius-3,ink);g.fillStyle='#ff5448';g.fillRect(c.cup.x,c.cup.y-30,24,15);g.fillStyle='white';g.fillRect(c.cup.x-1.5,c.cup.y-30,3,30);
   W.drawMapGuide(g,c,b,angle,o);
 } else {
   for(const p of c.pipes||[]){g.lineWidth=3;g.strokeStyle=p.color;g.setLineDash([6,8]);g.beginPath();g.moveTo(p.x,p.y);g.lineTo(p.ex,p.ey);g.stroke();g.setLineDash([]);disk(p.x,p.y,p.r,p.color);disk(p.x,p.y,p.r-6,dark);disk(p.ex,p.ey,10,p.color);}
   if(c.jump){g.fillStyle=brass;g.fillRect(c.jump.x-29,c.jump.y-c.jump.half,29,c.jump.half*2);}
   if(b.upper&&c.deck){const d=c.deck;g.beginPath();for(let x=40;x<=d.end;x+=3)g.lineTo(x,d.center(x)-d.half(x));for(let x=d.end;x>=40;x-=3)g.lineTo(x,d.center(x)+d.half(x));g.closePath();g.strokeStyle=cream;g.lineWidth=5;g.stroke();disk(d.slot,d.y,d.r,brass);}
   if(c.device){const p=c.pose(b.clock||0);g.beginPath();g.moveTo(p.x,p.y);g.lineTo(p.X+.01,p.Y);g.strokeStyle=p.open?go:wait;g.lineWidth=Math.max(8,p.r*2);g.stroke();}
 }
 if(!o.holed)W.mapBall(g,b,9);
 g.restore();
}
W.mini=mini;
W.World.prototype.pick=function(x,y){
 const c=this.course,b=this.cloverBall;
 if(!b||(!c?.surface&&!b.upper)||!this.eye)return oldPick.call(this,x,y);
 const rect=this.canvas.getBoundingClientRect(),f=Math.tan(this.fov/2);
 const u=((x-rect.left)/rect.width*2-1)*this.aspect*f,v=(1-(y-rect.top)/rect.height*2)*f;
 const d=this.dir.map((a,i)=>a+this.right[i]*u+this.up[i]*v),e=this.eye;
 if(b.upper&&c.deck&&Math.abs(d[1])>.00001){const t=(c.deck.h*S-e[1])/d[1];if(t<=0)return null;const q={x:(e[0]+d[0]*t)/S+320,y:(e[2]+d[2]*t)/S+210};return height(c,b,q.x,q.y)==null?null:q;}
 if(!c.surface)return oldPick.call(this,x,y);
 let best=null,score=Infinity;
 for(const strip of c.surface.strips)for(const q of strip){
   const base=pos(q.a),den=d[1]-q.gx*d[0]-q.gy*d[2];if(Math.abs(den)<1e-8)continue;
   const t=(base[1]-e[1]+q.gx*(e[0]-base[0])+q.gy*(e[2]-base[2]))/den,s=t+(Math.abs(q.a.s-b.station)>330?100:0);if(t<=0||s>=score)continue;
   const dx=(e[0]+t*d[0]-base[0])/S,dy=(e[2]+t*d[2]-base[2])/S,a=dx*q.ux+dy*q.uy,v=dx*q.vx+dy*q.vy;
   if(a>=0&&v>=0&&a+v<=1){best={x:q.a.x+dx,y:q.a.y+dy};score=s}
 }
 return best;
};
root.CloverCourseView={paint,height,deck,device};
})(globalThis);

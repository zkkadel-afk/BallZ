/* 8 Ballz renderer: a Ball2-styled crystal ball with a liquid answer window.
   Canvas 2D only. The shell is shaded per pixel (blue and red halves, lime
   groove, glossy bezel), the window holds swirling liquid, bubbles and a
   twenty-sided answer die that rises when the shake settles. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BallZEightBallzRender=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
 const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
 const easeOutBack=t=>{t=clamp(t,0,1);const c=1.6;return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2);};
 function hex(c){const n=parseInt(String(c).replace('#',''),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];}
 const rgba=(c,a)=>{const [r,g,b]=Array.isArray(c)?c:hex(c);return 'rgba('+Math.round(r*255)+','+Math.round(g*255)+','+Math.round(b*255)+','+clamp(a,0,1).toFixed(3)+')';};
 const lerpColor=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
 const BLUE=hex('#3975ee'),RED=hex('#eb5369'),LIME=hex('#bafb45'),SEAM=hex('#162237'),BEZEL=hex('#0a1120');
 const MOOD={yes:hex('#bafb45'),maybe:hex('#ffc94a'),no:hex('#ff6b7d'),dare:hex('#63e0ff')};
 const GOLD=hex('#ffd54a');
 // Light from the upper left, in front of the ball. Screen y points down.
 const L=(()=>{const v=[-.48,-.62,.62],n=Math.hypot(...v);return v.map(x=>x/n);})();
 const Hh=(()=>{const v=[L[0],L[1],L[2]+1],n=Math.hypot(...v);return v.map(x=>x/n);})();
 // The answer waits in the dark (hush), then floats up slowly (rise).
 const TIMING=Object.freeze({hush:.55,rise:2.1});
 const easeOutCubic=t=>{t=clamp(t,0,1);return 1-Math.pow(1-t,3);};
 const WIN=.6,COS_WINDOW=Math.cos(WIN),COS_BEZEL=Math.cos(WIN+.075),GROOVE=.118,SEAM_W=.016;

 function rotation(rx,ry,rz){
  const cx=Math.cos(rx),sx=Math.sin(rx),cy=Math.cos(ry),sy=Math.sin(ry),cz=Math.cos(rz),sz=Math.sin(rz);
  // R = Rz * Ry * Rx, row-major
  return [
   cz*cy, cz*sy*sx-sz*cx, cz*sy*cx+sz*sx,
   sz*cy, sz*sy*sx+cz*cx, sz*sy*cx-cz*sx,
   -sy,   cy*sx,          cy*cx];
 }
 const apply=(m,v)=>[m[0]*v[0]+m[1]*v[1]+m[2]*v[2],m[3]*v[0]+m[4]*v[1]+m[5]*v[2],m[6]*v[0]+m[7]*v[1]+m[8]*v[2]];
 const mul=(a,b)=>{const r=new Array(9);for(let i=0;i<3;i++)for(let j=0;j<3;j++)r[i*3+j]=a[i*3]*b[j]+a[i*3+1]*b[3+j]+a[i*3+2]*b[6+j];return r;};

 // Icosahedron with one face toward the viewer, point up, like a real answer die.
 const DIE=(()=>{
  const p=(1+Math.sqrt(5))/2;let v=[[-1,p,0],[1,p,0],[-1,-p,0],[1,-p,0],[0,-1,p],[0,1,p],[0,-1,-p],[0,1,-p],[p,0,-1],[p,0,1],[-p,0,-1],[-p,0,1]];
  const n=Math.hypot(1,p);v=v.map(x=>x.map(c=>c/n));
  const faces=[];const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),edge=d(v[0],v[1]);
  for(let i=0;i<12;i++)for(let j=i+1;j<12;j++)for(let k=j+1;k<12;k++)if(Math.abs(d(v[i],v[j])-edge)<1e-6&&Math.abs(d(v[j],v[k])-edge)<1e-6&&Math.abs(d(v[i],v[k])-edge)<1e-6)faces.push([i,j,k]);
  const cen=f=>{const c=[0,0,0];for(const i of f)for(let k=0;k<3;k++)c[k]+=v[i][k]/3;return c;};
  const f0=faces[0],c0=cen(f0),z=c0.map(x=>x/Math.hypot(...c0));
  let up=v[f0[0]].map((x,k)=>x-c0[k]);const dot=up[0]*z[0]+up[1]*z[1]+up[2]*z[2];up=up.map((x,k)=>x-dot*z[k]);const un=Math.hypot(...up);up=up.map(x=>x/un);
  const y=up.map(x=>-x),x=[y[1]*z[2]-y[2]*z[1],y[2]*z[0]-y[0]*z[2],y[0]*z[1]-y[1]*z[0]];
  const verts=v.map(q=>[q[0]*x[0]+q[1]*x[1]+q[2]*x[2],q[0]*y[0]+q[1]*y[1]+q[2]*y[2],q[0]*z[0]+q[1]*z[1]+q[2]*z[2]]);
  // Orient every face outward, and the answer face apex-first.
  const out=faces.map(f=>{
   const a=verts[f[0]],b=verts[f[1]],c=verts[f[2]];
   const nrm=[(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]),(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]),(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])];
   const cc=[(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3,(a[2]+b[2]+c[2])/3];
   return nrm[0]*cc[0]+nrm[1]*cc[1]+nrm[2]*cc[2]<0?[f[0],f[2],f[1]]:f;
  });
  const top=out[0].slice().sort((i,j)=>verts[i][1]-verts[j][1])[0];
  while(out[0][0]!==top)out[0].push(out[0].shift());
  if(verts[out[0][1]][0]>verts[out[0][2]][0])out[0]=[out[0][0],out[0][2],out[0][1]];
  return {verts,faces:out};
 })();
 // Ball2's grippy panels: the soccer-ball layout is the Voronoi of the
 // icosahedron's 12 vertices and 20 face centres.
 const PANELS=(()=>{
  const p=(1+Math.sqrt(5))/2,n=Math.hypot(1,p),v=[[-1,p,0],[1,p,0],[-1,-p,0],[1,-p,0],[0,-1,p],[0,1,p],[0,-1,-p],[0,1,-p],[p,0,-1],[p,0,1],[-p,0,-1],[-p,0,1]].map(x=>x.map(c=>c/n));
  const out=v.slice();
  for(let i=0;i<12;i++)for(let j=i+1;j<12;j++)for(let k=j+1;k<12;k++){
   const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),e=d(v[0],v[1]);
   if(Math.abs(d(v[i],v[j])-e)<1e-6&&Math.abs(d(v[j],v[k])-e)<1e-6&&Math.abs(d(v[i],v[k])-e)<1e-6){const c=[0,1,2].map(q=>v[i][q]+v[j][q]+v[k][q]),l=Math.hypot(...c);out.push(c.map(q=>q/l));}
  }
  return Float64Array.from(out.flat());
 })();

 function create({makeCanvas}={}){
  const mk=makeCanvas||((w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;});
  let shell=null,shellCtx=null,shellImg=null,shellSize=0;
  const rnd=(()=>{let s=20271224;return()=>((s=Math.imul(s^s>>>15,1|s)+0x6d2b79f5|0,((s^s>>>13)>>>0)%100000)/100000);})();
  const stars=Array.from({length:170},()=>({x:rnd(),y:rnd(),r:.4+rnd()*1.5,p:rnd()*TAU,s:.6+rnd()*2.4,d:.2+rnd()*.8}));
  const bubbles=[],particles=[];
  const die={rx:.9,ry:-.6,rz:.3,vx:1.1,vy:1.7,vz:.6};
  let lastT=null,burstSeen=null,shock=[],bubbleDebt=0,churn=0;

  function ensureShell(size){
   size=Math.max(64,Math.min(640,Math.round(size)));
   if(size===shellSize&&shell)return;
   shellSize=size;shell=mk(size,size);shellCtx=shell.getContext('2d');shellImg=shellCtx.createImageData(size,size);
  }
  // Per-pixel Ball2 shell. Returns the window direction in view space.
  function paintShell(m,s){
   const S=shellSize,data=shellImg.data,glowC=s.glow||BLUE,charge=s.charge||0,level=s.level||0;
   const pulse=.55+.45*Math.sin((s.t||0)*(9+level*10));
   const emis=charge*.75*pulse+(s.groovePop||0);
   const rimK=.32+level*.75+(s.groovePop||0)*.6;
   let o=0;
   for(let j=0;j<S;j++){
    const ny=(j+.5)/S*2-1;
    for(let i=0;i<S;i++,o+=4){
     const nx=(i+.5)/S*2-1,r2=nx*nx+ny*ny;
     if(r2>=1.0){data[o+3]=0;continue;}
     const r=Math.sqrt(r2),cover=clamp((1-r)*S*.5+.5,0,1),nz=Math.sqrt(1-r2);
     // body coordinates: b = R^T n
     const bx=m[0]*nx+m[3]*ny+m[6]*nz,by=m[1]*nx+m[4]*ny+m[7]*nz,bz=m[2]*nx+m[5]*ny+m[8]*nz;
     let alpha=cover,cr,cg,cb,spec1=.5,spec2=.9,shin=40,emR=0,emG=0,emB=0;
     if(bz>COS_BEZEL){
      // glossy black bezel around the answer window
      const hole=clamp((bz-COS_WINDOW)/.007,0,1);
      alpha*=1-hole;if(alpha<=0.002){data[o+3]=0;continue;}
      cr=BEZEL[0];cg=BEZEL[1];cb=BEZEL[2];spec1=.9;spec2=1.6;shin=70;
      const inner=clamp(1-(COS_WINDOW-bz)/.012,0,1),outer=clamp(1-(bz-COS_BEZEL)/.006,0,1);
      const g=inner*(.55+emis*.9);emR=LIME[0]*g;emG=LIME[1]*g;emB=LIME[2]*g;
      cr+=outer*.35;cg+=outer*.4;cb+=outer*.45;
     }else{
      const ax=Math.abs(bx);
      if(ax<GROOVE){cr=LIME[0];cg=LIME[1];cb=LIME[2];const e=emis*.9;emR=LIME[0]*e;emG=LIME[1]*e;emB=LIME[2]*e;shin=26;spec1=.35;}
      else if(ax<GROOVE+SEAM_W){cr=SEAM[0];cg=SEAM[1];cb=SEAM[2];}
      else{
       if(bx<0){cr=BLUE[0];cg=BLUE[1];cb=BLUE[2];}else{cr=RED[0];cg=RED[1];cb=RED[2];}
       // smooth, glossy halves like a real 8 ball (no soccer-style panels)
       shin=60;spec1=.75;spec2=1.3;
      }
     }
     const ndl=nx*L[0]+ny*L[1]+nz*L[2];
     const diff=.16+.95*Math.pow(clamp((ndl+.22)/1.22,0,1),1.25);
     const ndh=clamp(nx*Hh[0]+ny*Hh[1]+nz*Hh[2],0,1);
     const sp=spec1*Math.pow(ndh,shin)+spec2*Math.pow(ndh,shin*7);
     const fr=Math.pow(1-nz,2.4)*rimK;
     const bounce=ny>0?.1*ny*ny:0;
     let R=cr*diff+sp+fr*glowC[0]+emR+bounce*LIME[0]*.4;
     let G=cg*diff+sp+fr*glowC[1]+emG+bounce*LIME[1]*.4;
     let B=cb*diff+sp+fr*glowC[2]+emB+bounce*LIME[2]*.4;
     // soft shoulder so highlights bloom instead of clipping hard
     R=R>.82?.82+(R-.82)/(1+(R-.82)*2.2):R;G=G>.82?.82+(G-.82)/(1+(G-.82)*2.2):G;B=B>.82?.82+(B-.82)/(1+(B-.82)*2.2):B;
     data[o]=clamp(R,0,1)*255;data[o+1]=clamp(G,0,1)*255;data[o+2]=clamp(B,0,1)*255;data[o+3]=alpha*255;
    }
   }
   shellCtx.putImageData(shellImg,0,0);
  }

  function background(ctx,W,H,s,cx,cy,R){
   const t=s.t||0,deck=s.glow||BLUE,mood=s.moodColor;
   const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#05071a');g.addColorStop(.55,'#0a0d2b');g.addColorStop(1,'#03040c');
   ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
   // nebulae
   const neb=[[.22,.3,deck,.9],[.8,.25,MOOD.dare,.55],[.7,.82,mood||deck,.7],[.15,.85,RED,.45]];
   neb.forEach(([x,y,c,k],i)=>{
    const px=W*(x+.03*Math.sin(t*.07+i*2)),py=H*(y+.03*Math.cos(t*.05+i)),rr=Math.max(W,H)*(.42+.05*Math.sin(t*.1+i));
    const ng=ctx.createRadialGradient(px,py,0,px,py,rr);ng.addColorStop(0,rgba(c,.16*k));ng.addColorStop(.5,rgba(c,.05*k));ng.addColorStop(1,rgba(c,0));
    ctx.fillStyle=ng;ctx.fillRect(0,0,W,H);
   });
   // stars with tilt parallax
   const tx=(s.tilt?.y||0)*40,ty=(s.tilt?.x||0)*-40,warp=(s.level||0);
   for(const st of stars){
    const x=((st.x*W+tx*st.d)%W+W)%W,y=((st.y*H+ty*st.d)%H+H)%H;
    const a=.35+.65*(.5+.5*Math.sin(t*st.s+st.p));
    const dx=x-cx,dy=y-cy,dl=Math.hypot(dx,dy)||1,len=warp*st.d*26;
    ctx.strokeStyle=rgba([.85,.9,1],a*(.6+warp*.4));ctx.lineWidth=st.r;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+dx/dl*len+.01,y+dy/dl*len+.01);ctx.stroke();
   }
   // glow behind the ball
   const level=s.level||0,charge=s.charge||0,rev=s.revealGlow||0;
   const ac=mood&&rev>0?lerpColor(deck,mood,clamp(rev,0,1)):deck;
   const ag=ctx.createRadialGradient(cx,cy,R*.5,cx,cy,R*(2.1+level*.6));
   ag.addColorStop(0,rgba(ac,.32+level*.35+rev*.35));ag.addColorStop(.45,rgba(ac,.1+charge*.15+rev*.12));ag.addColorStop(1,rgba(ac,0));
   ctx.fillStyle=ag;ctx.fillRect(0,0,W,H);
   if(s.legendary&&rev>0){
    ctx.save();ctx.translate(cx,cy);ctx.rotate(t*.25);ctx.globalCompositeOperation='lighter';
    const n=18,len=Math.max(W,H);
    for(let i=0;i<n;i++){
     const a0=i/n*TAU,w=.07+.03*Math.sin(t*2+i);
     const rg=ctx.createRadialGradient(0,0,R*.9,0,0,len*.7);rg.addColorStop(0,rgba(GOLD,.2*rev));rg.addColorStop(.35,rgba(GOLD,.06*rev));rg.addColorStop(1,rgba(GOLD,0));
     ctx.fillStyle=rg;ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,len,a0-w,a0+w);ctx.closePath();ctx.fill();
    }
    ctx.restore();
   }
   // floor: soft shadow and a colored pool of light
   const fy=cy+R*1.12;
   ctx.save();ctx.translate(cx-(s.offset?.x||0)*.4,fy);ctx.scale(1,.18);
   const pool=ctx.createRadialGradient(0,0,0,0,0,R*1.9);pool.addColorStop(0,rgba(ac,.32+level*.25));pool.addColorStop(1,rgba(ac,0));
   ctx.fillStyle=pool;ctx.beginPath();ctx.arc(0,0,R*1.9,0,TAU);ctx.fill();
   const sh=ctx.createRadialGradient(0,0,0,0,0,R*.95);sh.addColorStop(0,'rgba(0,0,0,.75)');sh.addColorStop(1,'rgba(0,0,0,0)');
   ctx.fillStyle=sh;ctx.beginPath();ctx.arc(0,0,R*.95,0,TAU);ctx.fill();
   ctx.restore();
  }

  function chargeRing(ctx,cx,cy,R,s){
   const charge=s.charge||0,level=s.level||0,t=s.t||0,show=s.ringAlpha??1;
   if(show<=0)return;
   const rr=R*1.16,n=36,full=charge>=.999;
   ctx.save();ctx.lineCap='round';
   for(let i=0;i<n;i++){
    const a0=-Math.PI/2+i/n*TAU+.025,a1=a0+TAU/n-.05,lit=i/n<charge;
    const c=charge<.5?lerpColor(LIME,MOOD.dare,charge*2):lerpColor(MOOD.dare,GOLD,(charge-.5)*2);
    ctx.strokeStyle=lit?rgba(c,show*(full?.75+.25*Math.sin(t*16+i):.95)):rgba([1,1,1],show*.09);
    ctx.lineWidth=Math.max(3,R*(lit?.05:.035));
    ctx.beginPath();ctx.arc(cx,cy,rr,a0,a1);ctx.stroke();
   }
   if(level>.15||full){
    ctx.globalCompositeOperation='lighter';
    for(let k=0;k<5;k++){
     const a=t*(3+k*.7)+k*1.3,x=cx+Math.cos(a)*rr,y=cy+Math.sin(a)*rr;
     const sg=ctx.createRadialGradient(x,y,0,x,y,R*.09);sg.addColorStop(0,rgba([1,1,1],.85*Math.max(level,full?.8:0)));sg.addColorStop(1,'rgba(255,255,255,0)');
     ctx.fillStyle=sg;ctx.beginPath();ctx.arc(x,y,R*.09,0,TAU);ctx.fill();
    }
   }
   ctx.restore();
  }

  function fitText(ctx,text,maxSize){
   // Lay out up to 3 lines inside a point-up triangle with circumradius 100.
   const words=String(text).split(/\s+/).filter(Boolean);
   for(let size=maxSize;size>=12;size-=2){
    ctx.font='900 '+size+'px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
    const lh=size*1.04;
    for(let n=1;n<=3;n++){
     const res=wrap(ctx,words,n,size,lh);
     if(res)return {size,lines:res.lines,lh};
    }
   }
   ctx.font='900 12px system-ui,sans-serif';return {size:12,lines:[String(text)],lh:12.5};
  }
  function widthAt(y){return Math.max(0,(y+100)/150*173.2*.8);}
  function wrap(ctx,words,n,size,lh){
   const total=n*lh,top=12-total/2; // centred a little below the centroid
   if(top+total>40||top<-62)return null;
   const lines=[];let w=0;
   for(let li=0;li<n;li++){
    const yMid=top+li*lh+lh*.5,limit=Math.min(widthAt(yMid-size*.42),widthAt(yMid+size*.42));
    let line='';
    while(w<words.length){const next=line?line+' '+words[w]:words[w];if(ctx.measureText(next).width<=limit){line=next;w++;}else break;}
    if(!line)return null;lines.push(line);
   }
   return w>=words.length?{lines,top}:null;
  }

  function drawDie(ctx,rw,s,dt){
   const t=s.t||0,level=s.level||0,rev=s.revealT??-1,answer=s.answer;
   // tumble while shaking, settle face-on when the answer rises
   const settling=answer&&rev>=0;
   const H=TIMING.hush,RS=TIMING.rise,up=settling?clamp((rev-H)/RS,0,1):0,calm=settling&&rev>H+RS;
   if(settling){
    // in the dark it slows its tumble; while rising it drifts round to face you
    const k=1-Math.exp(-dt*(rev<H?.7:1.2+up*2.6));
    const norm=a=>{a=(a+Math.PI)%TAU;if(a<0)a+=TAU;return a-Math.PI;};
    die.rx=norm(die.rx);die.ry=norm(die.ry);die.rz=norm(die.rz);
    const sway=(1-up)*.35,bob=calm?Math.sin(t*1.6)*.05:Math.sin(t*1.3)*sway;
    die.rx+=(bob-die.rx)*k;die.ry+=(Math.sin(t*1.1)*(calm?.04:sway)-die.ry)*k;die.rz+=(Math.sin(t*.9)*sway*.6-die.rz)*k;
   }else{
    const sp=.25+level*7+(s.charge||0)*6;
    die.rx+=die.vx*sp*dt;die.ry+=die.vy*sp*dt;die.rz+=die.vz*sp*dt*.6;
   }
   const rise=settling?easeOutCubic(up):0;
   // the harder the shake has charged, the deeper the die has sunk into the dark
   const depth=settling?rise:Math.max(0,.1+level*.08-(s.charge||0)*.1);
   const sc=rw*mix(.36,1.27,depth),yOff=rw*mix(.3,0,depth)+(calm?Math.sin(t*1.6)*rw*.015:Math.sin(t*1.3)*rw*.02*(1-up));
   const m=rotation(die.rx,die.ry,die.rz);
   const V=DIE.verts.map(v=>{const p=apply(m,v);const f=1/(1-p[2]*.18);return [p[0]*sc*f,p[1]*sc*f+yOff,p[2]];});
   const list=DIE.faces.map((f,i)=>{
    const a=V[f[0]],b=V[f[1]],c=V[f[2]];
    const cross=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    const n=apply(m,(()=>{const A=DIE.verts[f[0]],B=DIE.verts[f[1]],C=DIE.verts[f[2]];const x=(A[0]+B[0]+C[0])/3,y=(A[1]+B[1]+C[1])/3,z=(A[2]+B[2]+C[2])/3,l=Math.hypot(x,y,z);return [x/l,y/l,z/l];})());
    return {i,f,a,b,c,z:(a[2]+b[2]+c[2])/3,nz:n[2],cross};
   }).filter(x=>x.cross<0||x.nz>0).sort((p,q)=>p.z-q.z);
   const legendary=answer?.rarity==='legendary',mood=MOOD[answer?.mood]||BLUE;
   const bright=settling?mix(.08,1,Math.pow(rise,1.4)):mix(.25,1,depth)*(1-(s.charge||0)*.6);
   // a ghostly glow swells behind the die as it comes up
   if(settling&&up>0){
    const gc=legendary?GOLD:mood,gr=sc*1.1;
    const hg=ctx.createRadialGradient(0,yOff,0,0,yOff,gr);hg.addColorStop(0,rgba(gc,.38*up*(calm?.7+.3*Math.sin(t*2):1)));hg.addColorStop(1,rgba(gc,0));
    ctx.fillStyle=hg;ctx.beginPath();ctx.arc(0,yOff,gr,0,TAU);ctx.fill();
   }
   for(const F of list){
    if(F.nz<=0)continue;
    const lit=.35+.65*F.nz;
    const main=F.i===0&&settling;
    let base=legendary&&main?GOLD:main?[.13,.26,.95]:[.08,.16,.62];
    const col=base.map(x=>x*lit*bright);
    ctx.beginPath();ctx.moveTo(F.a[0],F.a[1]);ctx.lineTo(F.b[0],F.b[1]);ctx.lineTo(F.c[0],F.c[1]);ctx.closePath();
    const cxF=(F.a[0]+F.b[0]+F.c[0])/3,cyF=(F.a[1]+F.b[1]+F.c[1])/3;
    const fg=ctx.createRadialGradient(cxF,cyF,0,cxF,cyF,sc*.7);
    fg.addColorStop(0,rgba(col.map(x=>Math.min(1,x*1.35)),1));fg.addColorStop(1,rgba(col.map(x=>x*.7),1));
    ctx.fillStyle=fg;ctx.fill();
    ctx.strokeStyle=main?rgba(legendary?[1,.95,.7]:mood,.55+.45*rise):rgba([.55,.68,1],.28*bright);
    ctx.lineWidth=main?Math.max(1.5,sc*.035):Math.max(.8,sc*.012);ctx.lineJoin='round';ctx.stroke();
    if(main&&F.nz>.55){
     const vis=clamp((F.nz-.55)/.3,0,1)*clamp((rev-H-RS*.62)/(RS*.38),0,1);
     if(vis>0)faceText(ctx,F,answer,vis,legendary,mood);
    }
   }
  }
  function faceText(ctx,F,answer,vis,legendary,mood){
   // affine map from canonical triangle (circumradius 100, apex up) to the face
   const u=[[0,-100],[-86.6,50],[86.6,50]],p=[F.a,F.b,F.c];
   const det=(u[1][0]-u[0][0])*(u[2][1]-u[0][1])-(u[2][0]-u[0][0])*(u[1][1]-u[0][1]);
   const solve=k=>{
    const d1=p[1][k]-p[0][k],d2=p[2][k]-p[0][k];
    const A=(d1*(u[2][1]-u[0][1])-d2*(u[1][1]-u[0][1]))/det,B=(d2*(u[1][0]-u[0][0])-d1*(u[2][0]-u[0][0]))/det;
    return [A,B,p[0][k]-A*u[0][0]-B*u[0][1]];
   };
   const X=solve(0),Y=solve(1);
   ctx.save();ctx.transform(X[0],Y[0],X[1],Y[1],X[2],Y[2]);ctx.globalAlpha*=vis;
   const fit=fitText(ctx,answer.text.toUpperCase(),40);
   ctx.textAlign='center';ctx.textBaseline='middle';
   const total=fit.lines.length*fit.lh,top=12-total/2;
   ctx.shadowColor=legendary?'rgba(90,40,0,.9)':rgba(mood,.95);ctx.shadowBlur=8;
   ctx.fillStyle=legendary?'#3a1d00':'#ffffff';
   fit.lines.forEach((line,i)=>ctx.fillText(line,0,top+i*fit.lh+fit.lh*.5));
   ctx.restore();
  }

  function windowContent(ctx,rw,s,dt){
   const t=s.t||0,level=s.level||0,sl=s.slosh||{x:0,y:0},glow=s.glow||BLUE;
   ctx.save();ctx.beginPath();ctx.arc(0,0,rw,0,TAU);ctx.clip();
   const lg=ctx.createRadialGradient(sl.x*rw*.2,sl.y*rw*.2-rw*.1,0,0,0,rw);
   lg.addColorStop(0,rgba(lerpColor([.12,.2,.72],glow,.25),1));lg.addColorStop(.6,'#0a1248');lg.addColorStop(1,'#02030c');
   ctx.fillStyle=lg;ctx.fillRect(-rw,-rw,rw*2,rw*2);
   // swirling murk: it churns faster and harder the longer you shake
   const charge=s.charge||0;
   churn+=dt*(.35+level*3.5+charge*7);
   ctx.globalCompositeOperation='lighter';
   for(let k=0;k<6;k++){
    const a=churn*(k%2?1:-1)*(1+k*.08)+k*1.05,rr=rw*(.28+.07*k)*(1-charge*.25);
    const x=Math.cos(a)*rr+sl.x*rw*.35,y=Math.sin(a)*rr*.8+sl.y*rw*.35;
    const bg=ctx.createRadialGradient(x,y,0,x,y,rw*.55);bg.addColorStop(0,rgba(lerpColor([.3,.45,1],glow,.4),.13+level*.1+charge*.14));bg.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=bg;ctx.fillRect(-rw,-rw,rw*2,rw*2);
   }
   // a whirlpool forms as the charge builds
   if(charge>.05){
    ctx.lineCap='round';
    for(let arm=0;arm<3;arm++){
     ctx.beginPath();
     for(let i=0;i<=40;i++){const f=i/40,a=churn*1.6+arm*TAU/3+f*4.2,r=rw*(.08+f*.85);const x=Math.cos(a)*r+sl.x*rw*.2,y=Math.sin(a)*r*.85+sl.y*rw*.2;i?ctx.lineTo(x,y):ctx.moveTo(x,y);}
     ctx.strokeStyle=rgba(lerpColor([.5,.65,1],glow,.5),charge*.4);ctx.lineWidth=rw*(.025+charge*.045);ctx.stroke();
    }
   }
   ctx.globalCompositeOperation='source-over';
   // idle emblem: the white 8 disc floating in the liquid
   const showEmblem=s.emblem??(!s.answer);
   const em=s.emblemAlpha??(showEmblem?1:0);
   if(em>0){
    const bob=Math.sin(t*1.4)*rw*.03,er=rw*.4*(1-level*.25);
    ctx.save();ctx.globalAlpha=em*(1-level*.7);ctx.translate(sl.x*rw*.25,bob+sl.y*rw*.25);ctx.rotate(Math.sin(t*.7)*.06+level*Math.sin(t*14)*.3);
    const eg=ctx.createRadialGradient(-er*.3,-er*.35,er*.1,0,0,er);eg.addColorStop(0,'#ffffff');eg.addColorStop(1,'#c9d2ea');
    ctx.fillStyle=eg;ctx.beginPath();ctx.arc(0,0,er,0,TAU);ctx.fill();
    ctx.fillStyle='#0b1020';ctx.font='900 '+Math.round(er*1.25)+'px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText('8',0,er*.06);
    ctx.restore();
   }
   // the answer die
   if(!showEmblem||level>.05||s.answer)drawDie(ctx,rw,s,dt);
   // bubbles
   for(const b of bubbles){
    const x=b.x*rw+sl.x*rw*.3*b.k,y=b.y*rw+sl.y*rw*.3*b.k;
    ctx.strokeStyle=rgba([.8,.9,1],.45*b.a);ctx.lineWidth=Math.max(1,rw*.008);
    ctx.beginPath();ctx.arc(x,y,b.r*rw,0,TAU);ctx.stroke();
    ctx.fillStyle=rgba([1,1,1],.5*b.a);ctx.beginPath();ctx.arc(x-b.r*rw*.35,y-b.r*rw*.35,b.r*rw*.28,0,TAU);ctx.fill();
   }
   // the dark: it deepens as you charge, holds for a breath, then the die comes up through it
   const rev=s.revealT??-1,clear=s.answer&&rev>=0?ease(clamp((rev-TIMING.hush*.6)/(TIMING.rise*.95),0,1)):0;
   const dark=s.answer?(rev>=0?.92*(1-clear):0):(.25+level*.12+charge*.3);
   if(dark>0){const dg=ctx.createRadialGradient(0,0,rw*.1,0,0,rw);dg.addColorStop(0,rgba([.01,.015,.06],Math.min(.95,dark*.85)));dg.addColorStop(1,rgba([0,0,.02],Math.min(.98,dark)));ctx.fillStyle=dg;ctx.fillRect(-rw,-rw,rw*2,rw*2);}
   // depth vignette at the glass edge
   const vg=ctx.createRadialGradient(0,0,rw*.62,0,0,rw);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,8,.88)');
   ctx.fillStyle=vg;ctx.fillRect(-rw,-rw,rw*2,rw*2);
   ctx.restore();
  }
  function glass(ctx,rw,s){
   ctx.save();ctx.beginPath();ctx.arc(0,0,rw,0,TAU);ctx.clip();
   const hg=ctx.createRadialGradient(-rw*.38,-rw*.5,0,-rw*.38,-rw*.5,rw*.75);
   hg.addColorStop(0,'rgba(255,255,255,.32)');hg.addColorStop(.5,'rgba(255,255,255,.07)');hg.addColorStop(1,'rgba(255,255,255,0)');
   ctx.fillStyle=hg;ctx.beginPath();ctx.ellipse(-rw*.3,-rw*.45,rw*.72,rw*.42,-.5,0,TAU);ctx.fill();
   ctx.strokeStyle='rgba(255,255,255,.16)';ctx.lineWidth=Math.max(1,rw*.03);ctx.beginPath();ctx.arc(0,0,rw*.9,Math.PI*.62,Math.PI*1.12);ctx.stroke();
   ctx.fillStyle='rgba(255,255,255,.75)';ctx.beginPath();ctx.ellipse(-rw*.48,-rw*.58,rw*.07,rw*.04,-.6,0,TAU);ctx.fill();
   ctx.restore();
  }

  function updateBubbles(dt,s){
   const level=s.level||0;
   const rv=s.revealT??-1;
   bubbleDebt+=dt*(1.6+level*40+(s.charge||0)*70+(rv>=TIMING.hush&&rv<TIMING.hush+TIMING.rise?14:0));
   while(bubbleDebt>1&&bubbles.length<140){bubbleDebt--;bubbles.push({x:(rnd()*2-1)*.8,y:.95,r:.01+rnd()*.03,v:.18+rnd()*.5,k:.4+rnd(),a:1,w:rnd()*TAU});}
   bubbleDebt=Math.min(bubbleDebt,3);
   for(let i=bubbles.length-1;i>=0;i--){const b=bubbles[i];b.y-=b.v*dt*(1+level*2.5);b.x+=Math.sin((s.t||0)*3+b.w)*dt*.12*(1+level*3);if(b.y<-.3)b.a-=dt*2.5;if(b.y<-1.05||b.a<=0)bubbles.splice(i,1);}
  }
  function burst(cx,cy,R,s){
   const mood=MOOD[s.answer?.mood]||BLUE,legendary=s.answer?.rarity==='legendary',rare=s.answer?.rarity==='rare';
   const n=legendary?160:rare?90:55,cols=legendary?[GOLD,[1,1,1],[1,.75,.3]]:[mood,[1,1,1],s.glow||BLUE];
   for(let i=0;i<n;i++){
    const a=rnd()*TAU,sp=R*(1.2+rnd()*(legendary?3.4:2.2));
    particles.push({x:cx+Math.cos(a)*R*.4,y:cy+Math.sin(a)*R*.4,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-R*.6,life:1,decay:.45+rnd()*.6,size:R*(.012+rnd()*.03),c:cols[i%cols.length],spin:rnd()*TAU,shape:i%3});
   }
   shock.push({age:0,c:legendary?GOLD:mood});
   if(legendary)shock.push({age:-.18,c:[1,1,1]});
  }
  function drawParticles(ctx,dt,R){
   ctx.save();ctx.globalCompositeOperation='lighter';
   for(let i=particles.length-1;i>=0;i--){
    const p=particles[i];p.life-=dt*p.decay;if(p.life<=0){particles.splice(i,1);continue;}
    p.vy+=R*1.4*dt;p.vx*=Math.exp(-dt*1.4);p.vy*=Math.exp(-dt*1.1);p.x+=p.vx*dt;p.y+=p.vy*dt;p.spin+=dt*6;
    ctx.fillStyle=rgba(p.c,p.life);
    if(p.shape===0){ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,TAU);ctx.fill();}
    else{ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.spin);if(p.shape===1)ctx.fillRect(-p.size,-p.size*.45,p.size*2,p.size*.9);else{ctx.beginPath();for(let k=0;k<4;k++){const a=k*Math.PI/2;ctx.lineTo(Math.cos(a)*p.size*1.6,Math.sin(a)*p.size*1.6);ctx.lineTo(Math.cos(a+Math.PI/4)*p.size*.45,Math.sin(a+Math.PI/4)*p.size*.45);}ctx.closePath();ctx.fill();}ctx.restore();}
   }
   ctx.restore();
  }
  function drawShock(ctx,dt,cx,cy,R){
   for(let i=shock.length-1;i>=0;i--){
    const w=shock[i];w.age+=dt;if(w.age<0)continue;if(w.age>1){shock.splice(i,1);continue;}
    const e=ease(w.age),r=R*(1.05+e*1.6);
    ctx.strokeStyle=rgba(w.c,(1-w.age)*.8);ctx.lineWidth=R*.06*(1-w.age)+1;
    ctx.beginPath();ctx.arc(cx,cy,r,0,TAU);ctx.stroke();
   }
  }

  // s: {t,w,h,scale,charge,level,tilt:{x,y,z},offset:{x,y},squash,slosh,glow,answer,revealT,legendary,burstId,ringAlpha}
  function draw(ctx,s){
   const W=s.w,H=s.h,t=s.t||0,dt=lastT===null?1/60:clamp(t-lastT,0,.1);lastT=t;
   const R=Math.min(W*.27,H*.3)*(s.ballScale||1);
   const cx=W*(s.cx??.5)+(s.offset?.x||0),cy=H*(s.cy??.47)+(s.offset?.y||0);
   const glow=typeof s.glow==='string'?hex(s.glow):s.glow||BLUE;
   const st={...s,glow,moodColor:s.answer?MOOD[s.answer.mood]:null};
   background(ctx,W,H,st,cx,cy,R);
   if(s.burstId&&s.burstId!==burstSeen){burstSeen=s.burstId;burst(cx,cy,R,st);}
   chargeRing(ctx,cx,cy,R,st);
   const tilt=s.tilt||{x:0,y:0,z:0},m=rotation(tilt.x||0,tilt.y||0,tilt.z||0);
   const sq=s.squash||0;
   // window content in screen space under the cap's projected ellipse
   const d=apply(m,[0,0,1]);
   updateBubbles(dt,st);
   if(d[2]>.05){
    const rw=R*Math.sin(WIN)*1.005,c3=Math.cos(WIN);
    const wx=cx+d[0]*R*c3,wy=cy+d[1]*R*c3,phi=Math.atan2(d[1],d[0]);
    ctx.save();ctx.translate(wx,wy);ctx.rotate(phi);ctx.scale(Math.max(.05,d[2]),1);ctx.rotate(-phi);ctx.scale(1+sq,1-sq);
    windowContent(ctx,rw,st,dt);
    ctx.restore();
   }
   ensureShell(s.shellSize||Math.min(640,R*2*(s.scale||1)*.9));
   paintShell(m,st);
   ctx.save();ctx.imageSmoothingEnabled=true;ctx.translate(cx,cy);ctx.scale(1+sq,1-sq);
   ctx.drawImage(shell,-R,-R,R*2,R*2);ctx.restore();
   if(d[2]>.05){
    const rw=R*Math.sin(WIN),c3=Math.cos(WIN);
    const wx=cx+d[0]*R*c3,wy=cy+d[1]*R*c3,phi=Math.atan2(d[1],d[0]);
    ctx.save();ctx.translate(wx,wy);ctx.rotate(phi);ctx.scale(Math.max(.05,d[2]),1);ctx.rotate(-phi);ctx.globalAlpha=clamp((d[2]-.05)*4,0,1);
    glass(ctx,rw,st);ctx.restore();
   }
   // bloom on the key highlight
   ctx.save();ctx.globalCompositeOperation='lighter';
   const hx=cx-R*.42,hy=cy-R*.52,bl=ctx.createRadialGradient(hx,hy,0,hx,hy,R*.5);
   bl.addColorStop(0,'rgba(255,255,255,.22)');bl.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=bl;ctx.beginPath();ctx.arc(hx,hy,R*.5,0,TAU);ctx.fill();ctx.restore();
   drawShock(ctx,dt,cx,cy,R);
   drawParticles(ctx,dt,R);
   return {cx,cy,R};
  }
  return {draw,get particles(){return particles.length;}};
 }
 return {create,rotation,DIE,hex,TIMING};
});

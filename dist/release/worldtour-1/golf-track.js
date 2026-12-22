/* Build each hole from the same lane, height and loop functions used for play. */
(function(root){
'use strict';
function BallZTrack(m,c,p,{X,Z,S,tint}){
 const night=c.theme==='night';
 // Five distinct architectural palettes, all sharing the very same contact boundary.
 const style=({
  meadow:{rail:['#576b46','#949272','#d5d3ad'],edge:'#839a4c',inlay:'#d4bc78',cap:45,face:29,water:'#428174',bank:'#9b9a71'},
  lagoon:{rail:['#247b83','#66b8b1','#f0e7c6'],edge:'#168f96',inlay:'#ec906c',cap:46,face:46,water:'#1a9f9d',bank:'#dac8a1'},
  desert:{rail:['#8e4935','#c98454','#f0bd83'],edge:'#a94e35',inlay:'#f1b454',cap:45,face:45,water:'#338d92',bank:'#bf8b61'},
  sunset:{rail:['#714735','#b37a48','#e8b775'],edge:'#b9523b',inlay:'#f7d28e',cap:47,face:47,water:'#417f9a',bank:'#b09579'},
  night:{rail:['#263949','#3c5e72','#658da0'],edge:'#4cdedc',inlay:'#c6ef63',cap:39,face:39,water:'#335a8f',bank:'#425e6f'}
 })[c.theme];
 if(p.railSet){style.rail=p.railSet;style.edge=p.edge;style.inlay=p.inlay;}
 const trim=style.rail;
 const accent=({night:'#79f9f1',meadow:'#e44f36',lagoon:'#11a29d',sunset:'#e65945',desert:'#c7492c'})[c.theme] || p.wall;
 const at=(x,y,lift=0)=>[X(x),c.height(x)*S+lift,Z(y)];
 const up=[0,1,0], tau=Math.PI*2;
 // The flagship basin is cut out of both faces of the deck, not painted on top.
 // Mill Pond has one analytic ellipse, shared with the authoritative hazard test.
 const mill=c.name==='Mill Pond'&&c.theme==='meadow',pond=mill?c.water[0]:null;
 const pondY=pond?Math.min(...Array.from({length:57},(_,i)=>c.height(pond.x-pond.rx+2*pond.rx*i/56)*S))-.105:0;

 const strip=(a,b,d,e,col,mat=0,reverse=false)=>{
  if(reverse)m.quad(b,a,d,e,col,mat);
  else m.quad(a,b,e,d,col,mat);
 };

 // Hand-finished coping, a soft beveled edge and a subtle recessed inner seam.
 function rail(A,B,reverse,joint){
  const profile=[[0,-.16],[0,.04],[0,.092],[0,.252],[0,.286],[.016,.323],[.056,.369],[.188,.369],[.24,.313],[.24,.045],[.24,-.16]];
  const bands=[[tint(trim[0],.78),style.face],[style.edge,night?7:46],[trim[1],style.face],[tint(trim[0],.68),style.face],[trim[1],style.cap],[trim[2],style.cap],[trim[2],style.cap],[trim[1],style.cap],[trim[1],style.face],[trim[0],style.face]];
  for(let i=0;i<bands.length;i++){const a=profile[i],b=profile[i+1];strip(A(...a),B(...a),A(...b),B(...b),...bands[i],!reverse);}
  const floor=q=>[q[0],Math.max(-.39,q[1]-.27),q[2]];
  const u=A(.24,-.16),v=B(.24,-.16);strip(u,v,floor(u),floor(v),tint(trim[0],.70),style.face,!reverse);
 }
 // Continuous normals on rolling hills. Use the same authoritative elevation.
 const grassNormal=q=>{const x=q[0]/S+320,d=(c.height(Math.min(600,x+.8))-c.height(Math.max(40,x-.8)))/1.6,h=Math.hypot(d,1);return [-d/h,1/h,0];};
 const top=(a,b,d,e,col,mat)=>{const v=q=>({p:q,n:grassNormal(q)});m.smoothTri(v(a),v(d),v(b),col,mat);m.smoothTri(v(b),v(d),v(e),col,mat);};
 const edge=(x,side)=>{
  const y=side>0?c.lane(x).hi:c.lane(x).lo;
  return (o,h)=>at(x,y+side*o/S,h);
 };
 // Cut every hazard into the actual deck. The cross sections are clipped at
 // the lane edge; never paint a bunker or water above the green or over a rail.
 const cup={x:c.cup.x,y:c.cup.y,rx:c.cupRadius*.95,ry:c.cupRadius*.95,kind:'cup'};
 const openings=[cup,...c.sand.map(h=>({...h,kind:'sand'})),...c.water.map(h=>({...h,kind:'water',level:h===pond?pondY:Math.max(-.275,Math.min(...Array.from({length:45},(_,i)=>c.height(h.x-h.rx+2*h.rx*i/44)*S))-.12),mill:h===pond}))];
 const half=(h,x,r=1)=>h.ry*r*Math.sqrt(Math.max(0,1-((x-h.x)/(h.rx*r))**2));
 const bounds=(h,x,lo,hi,r=1)=>{const d=half(h,x,r);return [Math.max(lo,Math.min(hi,h.y-d)),Math.max(lo,Math.min(hi,h.y+d))];};
 const lane=x=>[c.lane(x).lo,c.lane(x).hi];
 function deck(a,b,active,offset,lift,mat,col,side=0){
  const band=x=>{const [lo,hi]=lane(x);return side===-1?[lo,lo+.34/S]:side===1?[hi-.34/S,hi]:offset===.24?[lo-.24/S,hi+.24/S]:[lo+.34/S,hi-.34/S];};
  const A=band(a),B=band(b),mid=(a+b)/2,M=band(mid),holes=active.filter(h=>{
   if(lift<0&&h.kind==='sand')return false;
   const r=bounds(h,mid,...M);return r[1]-r[0]>1e-7;
  }).sort((h,k)=>h.y-k.y);
  let l=A[0],r=B[0];
  const piece=(u,v)=>{if(u-l>1e-6||v-r>1e-6){const aa=at(a,l,lift),bb=at(b,r,lift),dd=at(a,u,lift),ee=at(b,v,lift);if(mat===1||mat===30)top(aa,bb,dd,ee,col,mat);else strip(aa,bb,dd,ee,col,mat,true);}};
  for(const h of holes){const u=bounds(h,a,...A),v=bounds(h,b,...B);piece(Math.max(l,u[0]),Math.max(r,v[0]));l=Math.max(l,u[1]);r=Math.max(r,v[1]);}
  piece(A[1],B[1]);
 }
 function basinStrip(h,a,b){
  if(h.kind==='cup')return;
  if(h.kind==='sand'){
   // Continuous concave bunker bowl with analytic slope normals. The bowl
   // uses the same radial depression as the rendered ball, eliminating
   // triangular patch seams and giving the lip genuine smooth shading.
   const surface=(x,z)=>{const r=Math.hypot((x-h.x)/h.rx,(z-h.y)/h.ry),t=Math.max(0,Math.min(1,(1-r)/.20));return c.height(x)*S-.118*t*t*(3-2*t);};
   const A=bounds(h,a,...lane(a)),B=bounds(h,b,...lane(b));
   const vertex=(x,z)=>{const e=.20,dx=(surface(x+e,z)-surface(x-e,z))/(2*e*S),dz=(surface(x,z+e)-surface(x,z-e))/(2*e*S),d=Math.hypot(dx,1,dz);
    return {p:[X(x),surface(x,z),Z(z)],n:[-dx/d,1/d,-dz/d]};};
   const n=12;
   for(let j=0;j<n;j++){
    const a0=vertex(a,A[0]+(A[1]-A[0])*j/n),a1=vertex(a,A[0]+(A[1]-A[0])*(j+1)/n),b0=vertex(b,B[0]+(B[1]-B[0])*j/n),b1=vertex(b,B[0]+(B[1]-B[0])*(j+1)/n);
    m.smoothTri(a0,a1,b0,p.sand,3);m.smoothTri(b0,a1,b1,p.sand,3);
   }return;
  }
  const wet=h.kind==='water',r=wet?.865:.80,innerColor=wet?style.water:p.sand;
  const station=(x,laneRange)=>{
   const outer=bounds(h,x,...laneRange),inside=bounds(h,x,...laneRange,r),xc=Math.abs((x-h.x)/h.rx);
   const lower=h.y<laneRange[0]?outer[0]:Math.min(outer[1],Math.max(outer[0],inside[0]));
   const upper=h.y>laneRange[1]?outer[1]:Math.max(outer[0],Math.min(outer[1],inside[1]));
   const q=(z,rad)=>{
    const rr=Math.hypot((x-h.x)/h.rx,(z-h.y)/h.ry),t=Math.max(0,Math.min(1,(1-rr)/(1-r))),e=t*t*(3-2*t),ground=c.height(x)*S;
    return [X(x),wet?ground+(h.level-ground)*e:ground-.118*e,Z(z)];
   };
   if(h.mill)return [at(x,outer[0]),[X(x),h.level,Z(outer[0])],[X(x),h.level,Z(outer[1])],at(x,outer[1])];
   return [q(outer[0]),q(lower),q(upper),q(outer[1])];
  };
  const A=station(a,lane(a)),B=station(b,lane(b)),q=(a+b)/2,center=Math.abs(q-h.x)<=h.rx*r || h.mill;
  strip(A[0],B[0],A[1],B[1],wet?style.bank:tint(p.sand,.89),wet?10:3,true);
  strip(A[1],B[1],A[2],B[2],center?innerColor:wet?style.bank:p.sand,wet?(center?4:10):3,true);
  strip(A[2],B[2],A[3],B[3],wet?tint(style.bank,.86):tint(p.sand,.91),wet?10:3,true);
  // Thin, soft glints at the actual wet edge. The strip is wholly on the
  // recessed surface, never along the fairway or through the bridge.
  if(wet&&center&&A[2][2]-A[1][2]>.09&&B[2][2]-B[1][2]>.09){
   const edge=(row,side,delta)=>{const q=row[side===0?1:2],v=row[side===0?2:1];return [q[0],q[1]+.004,q[2]+Math.sign(v[2]-q[2])*delta];};
   for(const side of [0,1]){
    strip(edge(A,side,.012),edge(B,side,.012),edge(A,side,.038),edge(B,side,.038),style.water,48,true);
   }
  }

 }
 for(let x=40;x<600;x+=4){
  const end=x+4,active=openings.filter(h=>x<h.x+h.rx&&end>h.x-h.rx),breaks=[x,end];
  if(active.length){
   for(let q=x+1;q<end;q++)breaks.push(q);
   for(const h of active)for(const f of [-1,-.865,-.80,.80,.865,1]){const q=h.x+h.rx*f;if(q>x&&q<end)breaks.push(q);}
  }
  breaks.sort((a,b)=>a-b);
  for(let j=0;j<breaks.length-1;j++){const a=breaks[j],b=breaks[j+1];if(b-a<1e-7)continue;
   const mid=(a+b)/2,hits=active.filter(h=>Math.abs(mid-h.x)<h.rx);
   deck(a,b,hits,-.34,0,1,p.grass);
   deck(a,b,hits,.24,-.155,2,trim[0]);
   for(const side of [-1,1])deck(a,b,hits,0,0,30,p.dark,side);
   for(const h of hits)basinStrip(h,a,b);
  }
  for(const side of [-1,1]){
   const a=edge(x,side),b=edge(end,side);
   rail(a,b,side<0,x%56===0);
   // Inset cap joint, nearly flush. No oversized repeating posts.
   if(x%28===0){
    const q=edge(x+.16,side),r=edge(x+.46,side);
    strip(q(.057,.371),r(.057,.371),q(.188,.371),r(.188,.371),tint(trim[0],.78),style.face,true);
   }
   // Flush cap inlays and outside-footing details form a recognizable course
   // motif. No new obstacles, and never inside the virtual lane.
   if(x%56===0){
    const q=edge(x+.65,side),r=edge(x+2.70,side);
    strip(q(.091,.372),r(.091,.372),q(.145,.372),r(.145,.372),style.inlay,night?7:46,true);
    const a=edge(x+1.67,side)(.385,-.10);
    if(night){m.box(a[0],a[1],a[2],.17,.18,.12,'#233b4c',39);m.box(a[0],a[1]+.15,a[2],.13,.028,.10,style.inlay,7);}
    else if(c.theme==='lagoon'){m.sphere(a[0],a[1]-.045,a[2],.09,.085,.09,style.inlay,46,12,6);}
   }
  }
 }
 for(const side of [-1,1]){
  const x=side<0?40:600,{lo,hi}=c.lane(x);
  const end=y=>(o,h)=>[X(x)+o*side,c.height(x)*S+h,Z(y)];
  rail(end(lo-.24/S),end(hi+.24/S),side>0,false);
 }
 // Sparse floating leaves and recessed shoreline detail only where there is
 // room within the playable hazard. All decorative detail uses real basin Y.
 for(const h of openings.filter(h=>h.kind==='water')){
  if(h.mill){
   for(let i=0;i<36;i++){const t=tau*i/36,xx=h.x+Math.cos(t)*h.rx*.97,yy=h.y+Math.sin(t)*h.ry*.97,r=.045+.04*Math.sin(i*3.13)**2;
    m.sphere(X(xx),c.height(xx)*S-.043,Z(yy),r,.050,r*.77,i%3?'#9ca58a':'#d2c7a0',10,8,5,true);}
  }
  if(c.theme==='meadow'||c.theme==='lagoon')for(let i=0;i<(h.mill?7:4);i++){
   const t=1.1+i*2.399,x=h.x+Math.cos(t)*h.rx*.56,y=h.y+Math.sin(t)*h.ry*.56,l=c.lane(x);
   if(y<l.lo+6||y>l.hi-6||c.bridge&&!h.mill)continue;
   const xx=X(x),zz=Z(y),scale=Math.min(.14+(i%3)*.025,h.rx*S*.11,h.ry*S*.11);
   m.disc(xx,h.level+.013,zz,scale,i%2?'#92aa61':'#638750',12,18,.82);
   if(i%3===0){for(let j=0;j<5;j++)m.sphere(xx+scale*.32*Math.cos(tau*j/5),h.level+.038,zz+scale*.32*Math.sin(tau*j/5),scale*.32,.018,scale*.32,'#ffe7eb',0,7,4);m.sphere(xx,h.level+.052,zz,scale*.2,.018,scale*.2,'#f4d869',0,6,4);}
  }
 }
 // A narrow unrailed, turf-covered timber bridge gives skilled players a
 // direct option across the pool. The deck dimensions match c.bridge exactly.
 if(c.bridge){
  const b=c.bridge,center=x=>b.y+(x-b.x)*b.slope;
  for(let x=b.x1;x<b.x2;x+=2){
   const next=Math.min(x+2,b.x2),edge=(xx,side,h)=>at(xx,center(xx)+side*b.half,h),
    A=edge(x,-1,.033),B=edge(next,-1,.033),C=edge(x,1,.033),D=edge(next,1,.033);
   strip(A,B,C,D,p.grass,1,true);
   for(const side of [-1,1]){
    const outer=edge(x,side,.039),outer2=edge(next,side,.039),inner=at(x,center(x)+side*(b.half-2.7),.039),inner2=at(next,center(next)+side*(b.half-2.7),.039);
    strip(outer,outer2,inner,inner2,'#b69a72',2,side>0);
    strip(outer,outer2,edge(x,side,-.13),edge(next,side,-.13),'#7f6248',2,side<0);
    strip(edge(x,side,-.084),edge(next,side,-.084),edge(x,side,-.112),edge(next,side,-.112),'#443f33',2,side<0);
   }
  }
  // Individual timber sleepers and braces are genuinely below the deck;
  // all are inside its physical footprint. Contrasting surface seams sit
  // flush and never create an extra collision obstacle.
  for(let x=b.x1+2;x<b.x2-1;x+=5.8){
   const y=center(x),q=at(x,y,-.142);
   m.box(q[0],q[1],q[2],.12,.105,b.half*2*S,'#70543a',2);
   for(const side of [-1,1]){
    const screw=at(x,y+side*(b.half-1.35),.041);
    m.disc(screw[0],screw[1],screw[2],.012,'#645c4b',25,9);
   }
  }
  for(const x of [b.x1+5,b.x2-5]){
   const q=at(x,center(x),-.30);
   m.box(q[0],q[1],q[2],.27,.19,b.half*1.7*S,'#817665',29);
  }
  // A low centerline of tiny brass inlays helps identify the route without rails.
  for(let x=b.x1+10;x<=b.x2-10;x+=15){const q=at(x,center(x),.045);m.disc(q[0],q[1],q[2],.028,'#dfc98f',7,8);}
 }


 // Sculpt individual weathered boulders and polished obstacles, with
 // smooth angular silhouettes and a round authoritative collision footprint.
 function boulder(x,h,z,r,seed){
  const desert=c.theme==='desert',standing=/Stonehenge|Quarry|Gate|Standing/i.test(c.name)&&!desert;
  const n=42,rows=desert?[[-.14,.86],[.015,.97],[.15,1],[.24,.90],[.31,.94],[.44,.76],[.49,.71],[.50,0]]:standing?[[-.14,.86],[.015,.97],[.13,1],[.42,.91],[.69,.78],[.90,.70],[1.02,.49],[1.04,0]]:[[-.14,.86],[.015,.97],[.15,1],[.34,.94],[.50,.78],[.58,.59],[.625,.28],[.636,0]];
  const at=(i,j)=>{
   const [y,rad]=rows[i],a=tau*j/n,shape=Math.min(1,.94+.053*Math.sin(a*5+seed)+.039*Math.cos(a*3-seed));
   const yy=y+(i>1?.064*Math.sin(a*3+seed)*Math.sin(i*.42):0);
   return [x+Math.cos(a)*r*rad*shape,h+yy,z+Math.sin(a)*r*rad*shape];
  };
  const vert=(i,j)=>{
   const q=at(i,j),prev=at(Math.max(0,i-1),j),next=at(Math.min(rows.length-1,i+1),j),left=at(i,j-1),right=at(i,j+1);
   const A=next.map((v,k)=>v-prev[k]),B=right.map((v,k)=>v-left[k]),N=[A[1]*B[2]-A[2]*B[1],A[2]*B[0]-A[0]*B[2],A[0]*B[1]-A[1]*B[0]],d=Math.hypot(...N)||1;
   const outward=N[0]*(q[0]-x)+N[2]*(q[2]-z)+N[1]*(q[1]-h-.20),sgn=outward<0?-1:1;
   return {p:q,n:i===rows.length-1?[0,1,0]:N.map(v=>sgn*v/d)};
  };
  for(let i=0;i<rows.length-1;i++)for(let j=0;j<n;j++){
   const a=vert(i,j),b=vert(i,j+1),c=vert(i+1,j),d=vert(i+1,j+1);
   const col=mill?'#858b7d':cTheme==='desert'?['#a45c3d','#bf7950','#d09764','#af6645','#cf8553','#e1aa75','#c88a58'][i]:'#9ca28c';
   m.smoothTri(a,b,c,col,36);m.smoothTri(b,d,c,col,36);
  }
  // Small genuine stone veins on the sides, not rings painted on top.
  for(let j=0;j<5;j++){
   const a=seed+j*1.23,rr=r*.90,q=[x+rr*Math.cos(a),h+.30+.055*Math.sin(a*3),z+rr*Math.sin(a)];
   m.sphere(q[0],q[1],q[2],r*.12,.036,r*.11,'#8c8c76',10,8,5,true);
  }
 }
 const cTheme=c.theme;
 for(const b of c.bumpers){
  const [x,h,z]=at(b.x,b.y),r=b.r*S,seed=b.x*.073+b.y*.041;
  if(mill||cTheme==='meadow'||cTheme==='desert'){boulder(x,h,z,r,seed);continue;}
  const main=night?'#394c68':cTheme==='sunset'?'#a86038':'#328d90',face=night?39:cTheme==='sunset'?47:46;
  m.cyl(x,h-.12,z,r*.94,r,.20,style.rail[0],face,48);
  m.cyl(x,h+.08,z,r,r,.085,style.edge,night?7:face,48);
  m.cyl(x,h+.165,z,r,r*.98,.17,main,face,48);
  m.cyl(x,h+.335,z,r*.98,r*.79,.11,style.rail[2],face,48);
  m.cyl(x,h+.445,z,r*.79,r*.65,.035,style.rail[1],face,48);
  m.ring(x,h+.482,z,r*.43,r*.67,style.inlay,night?7:46,48);
  // Three different custom bumper crowns: sea-glass sunburst, brass
  // boardwalk medallion, illuminated circuit hub.
  const spokes=night?4:cTheme==='lagoon'?8:12;
  for(let j=0;j<spokes;j++){
   const a=tau*j/spokes,rr=r*.32,
    q=[x+rr*Math.cos(a),h+.485,z+rr*Math.sin(a)];
   m.disc(q[0],q[1],q[2],r*.065,night?'#a6e9e5':style.inlay,night?7:46,9);
  }
  m.disc(x,h+.486,z,r*.17,style.rail[0],face,28);
 }
 function arrows(x,y,r){
  for(let j=-1;j<=1;j++){
   const q=x+j*r*.5;
   for(const s of [-1,1]){
    const P=(f,l)=>at(q+f*r,y+l*r*s,.049);
    strip(P(-.3,.57),P(0,0),P(-.1,.57),P(.2,0),j===1?'#ffffff':'#ffda53',7,s<0);
   }
  }
 }
 for(const b of c.boosts){
  basinBoost(b);
  arrows(b.x,b.y,b.r);
 }
 function basinBoost({x,y,r}){
  const A=(i,s)=>at(x+r*s*Math.cos(tau*i/40),y+r*s*Math.sin(tau*i/40),.022);
  for(let i=0;i<40;i++){
   strip(A(i,1),A(i+1,1),A(i,.9),A(i+1,.9),'#fffab3',7,true);
   if(i<20)strip(A(i,.9),A(i+1,.9),A(-i,.9),A(-i-1,.9),'#058d84',0,true);
  }
 }
 if(c.loop){
  // Follow the exact stunt spline, including its inverted section. Offset each
  // section in the local normal so the lip stays on the playable side.
  const width=17*S,n=88;
  const section=i=>{
   const q=c.loopPoint(i/n),a=c.loopPoint(Math.max(0,i-1)/n),b=c.loopPoint(Math.min(n,i+1)/n);
   const dx=b.x-a.x,dy=b.h-a.h,d=Math.hypot(dx,dy);
   return (z,h)=>[X(q.x)-dy*h/d,S*q.h+dx*h/d+.013,Z(q.y)+z];
  };
  for(let i=0;i<n;i++){
   const A=section(i),B=section(i+1);
   strip(A(-width,0),B(-width,0),A(width,0),B(width,0),i%8===0?tint(p.dark,1.13):p.grass,1,true);
   strip(A(-width,-.17),B(-width,-.17),A(width,-.17),B(width,-.17),tint(trim[0],.83),39);
   for(const s of [-1,1]){
    const u=s*width,v=s*(width+.083);
    strip(A(u,0),B(u,0),A(u,.102),B(u,.102),tint(trim[0],.81),39,s>0);
    strip(A(u,.102),B(u,.102),A(v,.102),B(v,.102),night?'#78eced':trim[2],night?7:29,s>0);
    strip(A(v,.102),B(v,.102),A(v,-.17),B(v,-.17),trim[1],39,s>0);
    strip(A(u,-.17),B(u,-.17),A(v,-.17),B(v,-.17),trim[0],39,s<0);
    if(i%4===0){m.beam(A(v,.12),section(i+4)(v,.12),.027,night?accent:trim[2],night?7:39,8);m.beam(A(v,-.145),section(i+4)(v,-.145),.025,trim[0],39,6);}
   }
  }
  arrows(c.loop.x-54,c.loop.y,16);
 }
}
root.BallZTrack=BallZTrack;
if(typeof module!=='undefined')module.exports=BallZTrack;
})(typeof globalThis!=='undefined'?globalThis:this);

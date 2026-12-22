/* Clover Hills flagship art direction. Pure presentation: no gameplay state,
   collision, shot, or route changes. Each destination has its own authored
   palette, planting composition and scenic furnishings in the common resort. */
(function(root){
'use strict';
const TAU=Math.PI*2,{sin,cos,sqrt,PI}=Math,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const definitions=[
 // name, lawn, meadow, stone shadow/mid/cap, flowers, sunshine, sky grade, feature
 ['Dawn festival','#76ad50','#7e945b',['#566542','#a79a78','#e9d8ac'],['#ffcb63','#fff1c8','#f38b62'],[-.66,.69,.34],[1.10,1.01,.88],'festival'],
 ['Blossom garden','#69a64e','#79965e',['#647b53','#bf978a','#f5deba'],['#ffc4ce','#f79a9d','#fff0b6'],[-.58,.77,.30],[1.04,1.015,1.02],'blossom'],
 ['Millrace','#6da955','#6c955e',['#547458','#a69d7e','#e0d7b8'],['#fff0af','#a9d2bf','#d4e2e9'],[-.46,.78,.43],[.95,1.03,1.04],'water'],
 ['Sunstone court','#77ab53','#82975d',['#62694c','#a79978','#ded0a3'],['#e8c06a','#eee4bf','#c59dca'],[-.73,.61,.31],[1.07,1.015,.91],'stone'],
 ['Alpine village','#659a55','#73917a',['#515f4c','#b5a899','#ede5cb'],['#f5efcf','#acbee3','#e6c376'],[-.57,.74,.36],[.90,1.00,1.13],'alpine'],
 ['Harvest orchard','#75a94f','#81965a',['#5f7043','#a29068','#e4cda0'],['#efa351','#ffdd78','#ee7c5a'],[-.66,.69,.32],[1.10,1.03,.89],'orchard'],
 ['Wishing garden','#6ca45d','#6e925f',['#526f59','#a19d86','#e2d6b7'],['#d2b5ef','#ffdf91','#edebd5'],[-.52,.76,.45],[.97,1.01,1.07],'well'],
 ['Clover park','#64a450','#709254',['#426748','#9a9d75','#dbe3a7'],['#b8df70','#ffdb81','#fcf5cd'],[-.63,.72,.30],[1.02,1.06,.94],'topiary'],
 ['Fox woodland','#6fa151','#668355',['#5a6847','#9f9270','#e2cf9e'],['#f29c58','#dfc77a','#d6a3a0'],[-.73,.64,.22],[1.08,.99,.86],'woodland'],
 ['Honey meadow','#78ad4e','#8b9c57',['#677747','#c6aa70','#f3dda1'],['#ffd059','#f9bd47','#fff4c7'],[-.64,.70,.33],[1.12,1.04,.88],'apiary'],
 ['Heartwood grove','#60934d','#628255',['#456545','#9c875f','#d9c499'],['#c4d48b','#c49a64','#e4e6b9'],[-.49,.67,.50],[.91,1.02,1.02],'forest'],
 ['Pebble stream','#70ab59','#73976f',['#4f725f','#a3aea0','#e0e4d1'],['#b5d9ef','#f0e6bb','#b1d3ac'],[-.58,.72,.39],[.93,1.035,1.11],'brook'],
 ['Royal terrace','#77a653','#799359',['#596957','#a69e7d','#e8d9b2'],['#d8b2d1','#f6d682','#fff0cb'],[-.66,.68,.30],[1.06,1.015,.92],'royal'],
 ['Rabbit cottage','#75aa58','#83a06c',['#5e7956','#b2aa83','#eee2be'],['#f3b9ac','#f5d8a0','#d3a9e9'],[-.54,.74,.45],[1.04,1.04,1.00],'cottage'],
 ['Mineral quarry','#73a15b','#8a956b',['#646b61','#a49a8d','#e0d4b4'],['#9bdfd5','#caaf8b','#f4dca1'],[-.74,.61,.28],[1.05,1.00,.94],'quarry'],
 ['Spring harbour','#6ba65d','#749b74',['#4b6d65','#9fadaa','#e5e2cd'],['#b9dcef','#fff4d1','#f6a89e'],[-.53,.78,.32],[.91,1.025,1.13],'harbour'],
 ['Fairy glade','#629654','#6c8b65',['#536f5b','#a49d9d','#e4d8c7'],['#d6b2ff','#ffb3cc','#b7e7d5'],[-.64,.64,.43],[.98,.91,1.14],'fairy'],
 ['Champions garden','#78ad4d','#829653',['#5d724b','#b2a174','#ecd7a1'],['#ffe29a','#fff3d3','#e69c68'],[-.73,.64,.27],[1.12,1.00,.86],'champion']
];
const profiles=definitions.map((d,i)=>Object.freeze({number:i+1,title:d[0],grass:d[1],land:d[2],rail:d[3],flowers:d[4],sun:d[5],skyTint:d[6],feature:d[7],accent:d[4][0]}));
const profile=c=>c?.theme==='meadow'&&profiles[(c.clover||c.showcase||0)-1]||null;
function palette(c,p){
 const a=profile(c);if(!a)return p;
 const warm=a.feature==='festival'||a.feature==='orchard'||a.feature==='champion'||a.feature==='apiary'||a.feature==='stone';
 return {...p,grass:a.grass,land:a.land,dark:'#406b3e',railSet:a.rail,edge:a.rail[0],inlay:a.accent,sun:a.sun,
  sky:warm?'#bbd8e3':a.feature==='fairy'?'#b7c8e7':'#a6d4ea',
  fog:warm?'#c9d2bc':a.feature==='fairy'?'#b8bdd5':a.feature==='alpine'?'#b4cbd0':'#b4ceb9',
  lightTint:warm?[1.12,1.02,.86]:a.feature==='fairy'?[1.05,.94,1.13]:[1.035,1.04,.99],
  skyTint:a.skyTint,art:1,atmos:[.81,.17,0,.44,-.12,.57,.15,.21,.53,.71,-.05,0,.43,.18,.46,-.08,-.87,.94][a.number-1]};
}
function scenery(m,c,p,{X,Z,S,tint,height,rock}){
 const a=profile(c);if(!a)return;
 const no=a.number,seed=no*19.3,rand=(i,j=0)=>{const r=sin(i*73.13+j*24.1+seed)*43758.5453;return r-Math.floor(r);};
 const themes=a.feature;
 const xy=(q,s,o)=>{const l=c.lane(clamp(q,40,600));return [X(q),Z(s<0?l.lo:l.hi)+s*o];};
 // Full footprint checks for elevated routes and ordinary lane banks. The
 // decorated area never intersects a playable track or moves any boundary.
 const safe=(x,z,r=.15)=>{
  if(c.surface){
   const rows=c.surface.rows;
   for(let i=0;i<rows.length;i+=3){const row=rows[i],v=row[0],w=row.at(-1),A=X(v.x),B=Z(v.y),dx=X(w.x)-A,dz=Z(w.y)-B,t=clamp(((x-A)*dx+(z-B)*dz)/Math.max(.0001,dx*dx+dz*dz),0,1);
    if(Math.hypot(x-A-t*dx,z-B-t*dz)<r+.75)return false;}
   return true;
  }
  const q=x/S+320,v=z/S+210;
  if(q<40-r/S-15||q>600+r/S+15)return true;
  for(const u of [q-r/S,q,q+r/S]){const b=c.lane(clamp(u,40,600));if(v+r/S+14>b.lo&&v-r/S-14<b.hi)return false;}
  return true;
 };
 const y=(x,z)=>height(x,z),soil='#605642',wood='#70523d',metal='#a8864d',stone=a.rail[1],stoneCap=a.rail[2];
 const vtx=(x,z,lift=.018)=>[x,y(x,z)+lift,z];
 function patch(x,z,rx,rz,col,mat=8,seed=0){
  const points=36,at=(i,r)=>{const t=i/points*TAU,rr=r*(1+.09*sin(t*3+seed)+.055*cos(t*5));return vtx(x+rx*rr*cos(t),z+rz*rr*sin(t),.025);};
  for(let i=0;i<points;i++){const k=at(i,1),l=at(i+1,1),u=at(i,.52),v=at(i+1,.52);m.tri(vtx(x,z,.027),v,u,col,mat,[0,1,0]);m.quad(u,v,l,k,col,mat,[0,1,0]);}
 }
 // Shaped petals, pointed leaves and tapering stems share the same style as
 // the handcrafted hero scenery. They read as coherent masses from the tee.
 function bloom(x,z,s,index,type='round'){
  const g=y(x,z)+.025,angle=rand(index,2)*TAU,H=s*(.58+rand(index,3)*.5),col=a.flowers[index%3],tip=[x+cos(angle)*s*.12,g+H,z+sin(angle)*s*.12];
  const base=[x,g,z],middle=[x,g+H*.47,z];m.beam(base,tip,s*.031,'#526f3d',12,4);
  for(let k=0;k<2;k++){const u=angle+k*PI;const A=[x,g+H*.27,z],B=[x+s*.39*cos(u),g+H*.53,z+s*.39*sin(u)],C=[x+s*.19*cos(u+.6),g+H*.38,z+s*.19*sin(u+.6)];m.tri(A,B,C,'#557b40',12);m.tri(A,C,B,'#557b40',12);}
  const petals=type==='spike'?5:6,r=s*(type==='spike'?.16:.24);
  for(let j=0;j<petals;j++){
   const t=j*TAU/petals+angle,pt=(d,u,h)=>[tip[0]+r*d*cos(t+u),tip[1]+r*h,tip[2]+r*d*sin(t+u)],P=tip,Q=pt(.72,-.47,.14),R=pt(1.2,0,.32),U=pt(.72,.47,.14);
   m.tri(P,Q,R,col,51);m.tri(P,R,U,col,51);
  }
  m.disc(tip[0],tip[1]+.018,tip[2],r*.34,'#dfad4e',49,8);
 }
 function tuft(x,z,s,index){
  if(!safe(x,z,s*.4))return;
  for(let k=0;k<5;k++){
   const t=rand(index,k+4)*TAU,rr=s*.48*rand(index,k+22),xx=x+rr*cos(t),zz=z+rr*sin(t);
   bloom(xx,zz,s*(.55+rand(index,k+13)*.30),index*7+k,themes==='fairy'?'spike':'round');
  }
  const g=y(x,z);m.smoothSphere(x,g+s*.13,z,s*.46,s*.22,s*.39,'#4c763e',12,8,5);
  if(m.photographic)m.plant(x,g+.035,z,s*1.14,s*.47,5,.96);
 }
 function hedge(x,z,w,d,h,index){
  if(!safe(x,z,Math.hypot(w,d)*.52))return;
  for(let k=0;k<5;k++){const xx=x+(k-2)*w*.19,zz=z+.15*d*sin(k*2+index);m.smoothSphere(xx,y(xx,zz)+h*.36,zz,w*.22,h*.56,d*.47,k%2?'#527b43':'#658a49',12,10,6);}
 }
 function cobble(x,z,r,index){
  if(!safe(x,z,r+.06))return;
  const g=y(x,z);
  m.smoothSphere(x,g+r*.12,z,r,.44*r,r*.75,tint(stone,.82+.33*rand(index,7)),45,8,5);
 }
 function lamp(x,z,s){
  if(!safe(x,z,.28*s))return;
  const g=y(x,z),h=.98*s;
  m.cyl(x,g,z,.16*s,.13*s,.11*s,stone,45,12);m.cyl(x,g+.10*s,z,.065*s,.04*s,h*.60,wood,47,10);
  m.box(x,g+.68*s,z,.29*s,.30*s,.29*s,'#f9dea5',50);
  for(const u of [-1,1])for(const v of [-1,1])m.beam([x+u*.145*s,g+.65*s,z+v*.145*s],[x+u*.145*s,g+.99*s,z+v*.145*s],.018*s,metal,49,5);
  m.cyl(x,g+.99*s,z,.225*s,.06*s,.13*s,'#294b3c',49,8,PI/8);m.smoothSphere(x,g+1.14*s,z,.04*s,.05*s,.04*s,metal,49,10,5);
 }
 function bench(x,z,s,angle=0){
  if(!safe(x,z,.95*s))return;
  const g=y(x,z),rotate=(dx,dz,h)=>[x+(dx*cos(angle)-dz*sin(angle))*s,g+h*s,z+(dx*sin(angle)+dz*cos(angle))*s];
  for(const k of [-1,1]){
   for(const v of [-1,1])m.beam(rotate(k*.62,v*.20,.03),rotate(k*.62,v*.20,.42),.045*s,'#344d41',49,6);
   m.beam(rotate(k*.62,-.20,.42),rotate(k*.62,-.27,.81),.037*s,'#344d41',49,6);
  }
  for(let j=0;j<4;j++){const P=rotate(0,(j-1.5)*.125,.42);m.box(...P,1.6*s,.068*s,.11*s,wood,47,angle);}
  for(let j=0;j<3;j++){const P=rotate(0,-.23,.61+j*.083);m.box(...P,1.6*s,.048*s,.071*s,wood,47,angle);}
 }
 function stoneWall(x,z,span,angle=0){
  const length=span/9;for(let i=0;i<9;i++){const t=(i-4)*length,xx=x+t*cos(angle),zz=z+t*sin(angle);
   if(!safe(xx,zz,.45))continue;
   const g=y(xx,zz);m.box(xx,g,zz,length*.96,.43,.48,tint(stone,.91+.12*rand(i,no)),45,angle);m.box(xx,g+.43,zz,length*1.02,.095,.57,stoneCap,45,angle);
  }
 }
 function garland(x,z,length,angle=0,scale=1){
  if(!safe(x,z,length*.55+.2))return;
  const g=y(x,z),p=(u,h)=>[x+u*cos(angle),g+h*scale,z+u*sin(angle)];const ends=[-length/2,length/2];
  for(const u of ends){const P=p(u,0),Q=p(u,2.8);m.beam(P,Q,.065*scale,'#385c49',47,10);m.smoothSphere(...Q,.095*scale,.12*scale,.095*scale,metal,49,10,5);}
  for(let i=0;i<13;i++){const u=ends[0]+i*length/13,v=u+length/13,hh=t=>2.65-.43*(1-(t/(length/2))**2);
   const P=p(u,hh(u)),Q=p(v,hh(v));m.beam(P,Q,.012*scale,wood,47,5);
   const D=p((u+v)*.5,hh((u+v)*.5)-.44);m.tri(P,Q,D,a.flowers[i%3],50);m.tri(Q,P,D,a.flowers[i%3],50);
  }
 }
 function mineral(x,z,s,i){
  if(!safe(x,z,s*.44))return;
  const g=y(x,z);m.cyl(x,g,z,.19*s,.21*s,.53*s,i%2?'#4a9e9b':'#a0d7ca',46,6,i*.9);
  m.cyl(x,g+.53*s,z,.21*s,0,.27*s,'#a0e3d5',46,6,i*.9);
 }
 // Low, generous planting beds rather than isolated scattered dots.
 // Each bank is composed in groups with intentional color rhythm and breathing room.
 for(const side of [-1,1]){
  for(let k=0;k<6;k++){
   const q=88+90*k+10*sin(k*2.7+seed+side),offset=themes==='water'?3.8:2.17+.25*sin(k*1.7+seed);
   const [x,z]=xy(q,side,offset);
   const rx=.94+.26*rand(k,side),rz=.47+.19*rand(k,side+10);
   if(!safe(x,z,Math.max(rx,rz)+.17))continue;
   if(no===3)continue; // millrace is a handcrafted water system, not turf.
   patch(x,z,rx,rz,'#526e3b',8,k+seed);
   for(let j=0;j<7;j++){
    const t=j*2.399+k,rr=.23+.095*j,px=x+rx*rr*cos(t),pz=z+rz*rr*sin(t);
    tuft(px,pz,.39+.17*rand(k*8+j,side+20),k*13+j+side*18+no*27);
   }
   for(let j=0;j<5;j++){const t=j*TAU/5+k;const px=x+rx*cos(t),pz=z+rz*sin(t);cobble(px,pz,.115+.04*rand(j,k),k*31+j);}
  }
  const [lx,lz]=xy(128,side,3.1);if(no!==3)lamp(lx,lz,.72);
  const [lx2,lz2]=xy(489,side,3.2);if(no!==3)lamp(lx2,lz2,.72);
 }
 // Larger curated scenes on the opposite bank to the existing signature
 // landmark, alongside a pocket meadow. Placement respects real surfaces.
 const q1=238,q2=443,[x1,z1]=xy(q1,1,5.5),[x2,z2]=xy(q2,1,5.4);
 const great=(x,z,rx,rz,kind)=>{
  if(!safe(x,z,Math.max(rx,rz)+.25))return;
  patch(x,z,rx,rz,kind==='rock'?'#8a8c79':kind==='heather'?'#8c8e67':'#68794d',8,no);
  for(let i=0;i<16;i++){
   const ang=i*2.399,rr=.2+.66*sqrt((i+.5)/16),px=x+rx*rr*cos(ang),pz=z+rz*rr*sin(ang);
   if(kind==='rock')cobble(px,pz,.28+.4*rand(i,8),i+no);
   else if(kind==='mineral'){cobble(px,pz,.27+.32*rand(i,9),i+no);if(i%3===0)mineral(px+.22,pz,.72+rand(i,11)*.6,i);}
   else if(kind==='hedge')hedge(px,pz,.7,.6,.42,i);
   else tuft(px,pz,.35+.18*rand(i,7),i+no*40);
  }
 };
 switch(themes){
 case 'festival':case 'champion':
  great(x1,z1,2.0,1.3,'flower');great(x2,z2,1.9,1.4,'flower');garland(x1+1.7,z1+1.5,4.8,.05,.90);bench(x1-2.1,z1,.94,.15);garland(x2,z2+2.3,3.5,.18,.75);break;
 case 'blossom':great(x1,z1,2.5,1.6,'flower');great(x2,z2,1.75,1.1,'flower');bench(x1-1,z1+.9,1,.28);lamp(x2,z2+1.2,.95);break;
 case 'water':
  for(const [x,z] of [[-5,9],[9,8.6],[-10,-7.5]])if(safe(x,z,1.1)){for(let k=0;k<7;k++){const px=x+.54*cos(k),pz=z+.55*sin(k);tuft(px,pz,.44,k+62);}}
  break;
 case 'stone':case 'alpine':
  great(x1,z1,2.25,1.7,'rock');great(x2,z2,1.85,1.3,'heather');stoneWall(x1,z1+1.5,3.8,.15);bench(x2,z2+1.4,.91,.2);break;
 case 'orchard':case 'apiary':
  great(x1,z1,2.0,1.5,'flower');great(x2,z2,2.0,1.4,'flower');
  for(let i=0;i<4;i++){const x=x1-2+i*1.35,z=z1+2.7+sin(i)*.27;if(!safe(x,z,1))continue;
   if(themes==='apiary'){const g=y(x,z);m.box(x,g,z,.62,.14,.64,wood,47);for(let k=0;k<3;k++)m.box(x,g+.14+.19*k,z,.75,.17,.63,k===1?'#c49142':'#e6c77c',50);m.box(x,g+.72,z,.83,.09,.70,stoneCap,45);}
   else if(m.photographic)m.plant(x,y(x,z),z,2.2,2.7,1,.96);
  }break;
 case 'well':case 'fairy':
  great(x1,z1,2.2,1.65,'flower');great(x2,z2,1.7,1.25,'flower');
  for(let i=0;i<5;i++){const aa=i*TAU/5;lamp(x1+2.1*cos(aa),z1+2.0*sin(aa),themes==='fairy'?.60:.78);}
  bench(x2,z2+1.3,.96,.1);break;
 case 'topiary':case 'royal':
  great(x1,z1,2.0,1.4,'hedge');great(x2,z2,1.7,1.2,'flower');
  hedge(x1,z1-1.1,3,.64,.78,1);hedge(x2,z2+1.4,2.4,.6,.66,2);stoneWall(x1,z1+1.6,3.8,.1);break;
 case 'woodland':case 'forest':
  great(x1,z1,2.25,1.5,'heather');great(x2,z2,1.8,1.4,'rock');
  for(let i=0;i<5;i++){const x=x1-2+i*1.0,z=z1+2.0+sin(i*.8);if(safe(x,z,1.0)&&m.photographic)m.plant(x,y(x,z),z,2.3,3.7+rand(i,4),0,.9);}break;
 case 'brook':case 'harbour':
  great(x1,z1,2.1,1.5,'rock');great(x2,z2,2.1,1.45,'flower');
  for(let i=0;i<8;i++){const x=x1+(i-3.5)*.42,z=z1+1.15+.22*cos(i);if(safe(x,z,.22)){for(let k=0;k<4;k++){const u=x+k*.055,g=y(u,z);m.beam([u,g,z],[u+.03,g+.45+.14*rand(i,k),z+.06],.017,'#557d49',12,4);}}}
  bench(x2+1,z2,.94,-.1);break;
 case 'cottage':great(x1,z1,2.1,1.5,'flower');great(x2,z2,1.85,1.35,'flower');bench(x1,z1+1.4,1,.1);
  for(let i=0;i<3;i++){const x=x2+(i-1)*.74,z=z2+1.65;if(safe(x,z,.5)){const g=y(x,z);m.box(x,g,z,.68,.24,.74,wood,47);m.rect(x,g+.25,z,.58,.64,soil,37);for(let j=0;j<3;j++)bloom(x+(j-1)*.16,z,.44,i*3+j);}}break;
 case 'quarry':great(x1,z1,2.4,1.65,'mineral');great(x2,z2,1.85,1.3,'rock');stoneWall(x1,z1+1.3,4.5,-.23);break;
 }
 // Turn the tee's outer corners into professionally planted arrival beds.
 if(!c.surface&&no!==3)for(const side of [-1,1]){
   const [x,z]=xy(56,side,2.25);
   if(safe(x-.35,z,.74)){patch(x-.35,z,.85,.53,'#546d3e',8,no+side);for(let k=0;k<7;k++)tuft(x-.8+k*.14,z+.24*sin(k*1.8),.43+k%2*.08,77+k+no*7);}
 }

 // The far end is a deliberate piece of stage design, not a repeated row
 // of generic trees. All these sets are BEYOND both the apron and collision
 // footprint; use a clearance check for each individual element.
 const end=c.lane(600),hx=X(708),hz=Z((end.lo+end.hi)*.5),hg=y(hx,hz);
 function blossomTree(x,z,s,index){
   if(!safe(x,z,1.5*s))return;
   const g=y(x,z);m.cyl(x,g,z,.23*s,.13*s,2.2*s,wood,47,10);
   for(let i=0;i<6;i++){
    const t=i*TAU/6+index,xx=x+1.05*s*cos(t),zz=z+.78*s*sin(t),yy=g+(2.15+.28*sin(i*3))*s;
    m.beam([x,g+.99*s,z],[xx,yy,zz],.09*s,wood,47,7);
    for(let j=0;j<4;j++){const u=t+j*2.4;m.smoothSphere(xx+.35*s*cos(u),yy+.28*s+.17*s*sin(j),zz+.31*s*sin(u),.61*s,.44*s,.56*s,a.flowers[(i+j)%3],51,10,6);}
   }
   m.smoothSphere(x,g+2.72*s,z,.81*s,.58*s,.71*s,a.flowers[1],51,12,7);
 }
 function arch(x,z,s,kind='garden'){
   if(!safe(x,z,1.9*s))return;
   const g=y(x,z),r=1.12*s,h=1.57*s,rib=kind==='stone'?stone:wood,mat=kind==='stone'?45:47;
   for(const k of [-1,1]){
    m.box(x,g,z+k*r,.51*s,.20*s,.54*s,stone,45);m.box(x,g+.19*s,z+k*r,.26*s,h-.19*s,.28*s,rib,mat);
    m.box(x,g+h-.10*s,z+k*r,.4*s,.14*s,.43*s,stoneCap,45);
   }
   for(let j=0;j<20;j++){
    const t=j*PI/20,u=(j+1)*PI/20,point=(a,rad)=>[x,g+h+rad*sin(a),z+rad*cos(a)];
    m.beam(point(t,r),point(u,r),.115*s,rib,mat,8);
    if(j%2===0)m.smoothSphere(x,g+h+r*sin(t),z+r*cos(t),.16*s,.14*s,.17*s,a.flowers[j%3],51,8,5);
   }
   for(const k of [-1,1]){const xx=x-.13*s,zz=z+k*r,yy=g+h-.25*s;m.box(xx,yy-.30*s,zz,.24*s,.30*s,.24*s,'#eacb8d',50);}
 }
 function pavilion(x,z,s,royal=false){
   if(!safe(x,z,2.45*s))return;
   const g=y(x,z),dy=2.25*s,w=1.75*s,d=1.28*s;
   m.box(x,g,z,w*2.20,.19*s,d*2.24,stone,45);m.box(x,g+.18*s,z,w*2.08,.10*s,d*2.08,stoneCap,45);
   for(const u of [-1,1])for(const v of [-1,1]){
    const px=x+u*w*.86,pz=z+v*d*.88;
    m.cyl(px,g+.27*s,pz,.15*s,.105*s,dy,royal?stoneCap:'#385b48',royal?45:47,12);
    m.cyl(px,g+dy+.22*s,pz,.20*s,.20*s,.10*s,metal,49,12);
   }
   for(const u of [-1,1]){
    const A=[x+u*w*1.12,g+dy+.32*s,z-d*1.17],B=[x+u*w*1.12,g+dy+.32*s,z+d*1.17],C=[x,g+dy+1.24*s,z+d*1.17],D=[x,g+dy+1.24*s,z-d*1.17];
    m.quad(A,B,C,D,royal?'#395e70':'#395b44',22);
    m.beam(A,B,.08*s,stoneCap,49,10);m.beam(A,D,.065*s,stoneCap,49,10);
   }
   m.beam([x,g+dy+1.24*s,z-d*1.23],[x,g+dy+1.24*s,z+d*1.23],.095*s,metal,49,9);
   if(royal)for(const k of [-1,1]){const zz=z+k*d*.85;m.box(x-w*.88,g+.8*s,zz,.055*s,1.44*s,.65*s,k<0?'#b05c44':'#29675a',50);m.box(x-w*.924,g+1.05*s,zz,.045*s,.075*s,.64*s,metal,49);}
 }
 function standingStones(x,z,s){
   if(!safe(x,z,2.45*s))return;
   for(let i=0;i<7;i++){const a=i*TAU/7,xx=x+2*s*cos(a),zz=z+1.57*s*sin(a),g=y(xx,zz),h=(.88+.60*rand(i,9))*s;
    m.box(xx,g,zz,.40*s,h,.52*s,tint(stone,.82+.14*rand(i,3)),45,-a);m.box(xx,g+h,zz,.48*s,.16*s,.59*s,stoneCap,45,-a);}
 }
 function crystalBank(x,z,s){
   if(!safe(x,z,2.4*s))return;
   const g=y(x,z);
   for(let i=0;i<10;i++){const xx=x+1.95*s*cos(i*2.4),zz=z+1.48*s*sin(i*2.4),h=.47+.95*rand(i,8);
    m.smoothSphere(xx,y(xx,zz)+.32*s,zz,.72*s,h*.63*s,.65*s,tint(stone,.69+.32*rand(i,2)),45,12,7);
    if(i%2===0)mineral(xx+.23,zz+.43,.85*s,i);}
 }
 // Build themed horizon sets, without impeding landmark views on raised
 // courses. Mill Pond's existing water, castle and alpine scenery remain stars.
 if(!c.surface&&no!==3){
   const x=hx,z=hz;
   switch(themes){
   case 'festival': pavilion(x,z,1.02);garland(x-1.0,z-3.8,3.4,PI/2,.95);garland(x-1.0,z+3.8,3.4,PI/2,.95);break;
   case 'blossom': blossomTree(x+.5,z-2.4,.90,2);blossomTree(x+1.6,z+2.1,.85,4);arch(x-1,z,.90);break;
   case 'stone': standingStones(x+1,z,1.15);arch(x+1.8,z-3.25,.98,'stone');break;
   case 'orchard': for(let i=0;i<5;i++){const xx=x+.35+.65*(i%2),zz=z+(i-2)*1.85;if(safe(xx,zz,1.1)&&m.photographic)m.plant(xx,y(xx,zz),zz,2.65,3.4,1,.98);}stoneWall(x-.75,z,3.8,PI/2);break;
   case 'well':arch(x,z,1.26,'stone');for(const k of [-1,1])lamp(x-.6,z+k*2.25,1.08);break;
   case 'topiary':pavilion(x+1,z,1);for(const k of [-1,1]){hedge(x-.2,z+k*2.5,1.0,1.65,1.15,k);lamp(x-1.4,z+k*2.15,.92);}break;
   case 'woodland':for(let i=0;i<6;i++){let xx=x+1+1.45*(i%2),zz=z+(i-2.5)*1.6;if(safe(xx,zz,1.2)&&m.photographic)m.plant(xx,y(xx,zz),zz,2.9,4.4+i%3*.45,0,.92);}break;
   case 'apiary':great(x+1,z,1.9,2.5,'flower');pavilion(x+2.7,z-2.6,.76);break;
   case 'brook':crystalBank(x+1,z,1.15);arch(x+2.4,z-2.3,.8,'stone');break;
   case 'cottage':arch(x,z,1.1);blossomTree(x+1.7,z+2.4,.7,4);blossomTree(x+.5,z-2.65,.67,7);break;
   case 'quarry':crystalBank(x+1,z,1.43);stoneWall(x+.9,z+3,3.5,.17);break;
   case 'harbour':pavilion(x+1,z,1.01);stoneWall(x+.3,z+3.5,3.6,PI/2);break;
   case 'fairy':blossomTree(x+.2,z-2.5,.70,2);arch(x+1,z,1.14);blossomTree(x+.95,z+2.7,.82,4);for(const k of [-1,1])lamp(x-1.4,z+k*2.1,.92);break;
   case 'champion':pavilion(x+1,z,1.26,true);garland(x-.7,z-4.0,3.7,PI/2,1);garland(x-.7,z+4.0,3.7,PI/2,1);break;
   }
 }

 m.artProfile=a;
}
root.CloverArt={profiles,profile,palette,scenery};
if(typeof module!=='undefined')module.exports=root.CloverArt;
})(globalThis);

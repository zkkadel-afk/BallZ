/* Original Putt Club World Tour: crafted environmental art, distinct from physics.
   Each destination has a named miniature diorama. The lens stays on the game. */
(function(root){
'use strict';
const TAU=Math.PI*2,{sin,cos,sqrt,PI}=Math,clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
const worlds={
 lagoon:{world:'Coral Keys',land:'#d1c0a0',dark:'#287953',sky:'#8bd8e6',fog:'#9ad5d6',rock:'#88aaa8',water:'#21a6b9',stone:'#adcac1',trim:'#f6e9ca',wood:'#9c7758',shade:'#336d67',light:[1.045,1.04,.98],tint:[.98,1.07,1.09],sun:[-.58,.76,.32],rail:['#276f78','#6ba7a4','#efe1bd'],bed:'#c6b393'},
 desert:{world:'Copper Canyon',land:'#b78b61',dark:'#746d32',sky:'#a3d2e0',fog:'#d8b397',rock:'#b5734d',water:'#57b3af',stone:'#ad714a',trim:'#e8c08e',wood:'#77513b',shade:'#70513b',light:[1.13,1.00,.83],tint:[1.13,1.00,.88],sun:[-.72,.63,.32],rail:['#8f513a','#c18a55','#f0c392'],bed:'#a47a52'},
 sunset:{world:'Sunset Pier',land:'#c2a384',dark:'#536e35',sky:'#f6cab4',fog:'#d9aea1',rock:'#c2a38f',water:'#7197ad',stone:'#bfa98b',trim:'#f7e0ad',wood:'#846350',shade:'#675343',light:[1.14,.99,.82],tint:[1.10,.99,.89],sun:[-.75,.55,.36],rail:['#835341','#bf855b','#f5cb92'],bed:'#a58268'},
 night:{world:'Midnight Circuit',land:'#344759',dark:'#265f50',sky:'#354a75',fog:'#526580',rock:'#64768d',water:'#466c9c',stone:'#526b82',trim:'#afcfe3',wood:'#3b4c61',shade:'#24354d',light:[.85,.98,1.17],tint:[.88,.99,1.15],sun:[-.50,.77,.4],rail:['#26384f','#49677d','#8aaab7'],bed:'#3c5367'}
};
// Each row: landmark, distinct turf finish, accent pair, time-of-day grade,
// sculpture key. The names correspond by index to the authoritative tour.
const data={
 lagoon:[
 ['Sailcloth Welcome','#6db581','#ffcb79','#fbf0cf',.19,'sail'],
 ['Lotus Sanctuary','#69ab78','#fca6b4','#d4f2b9',.02,'lotus'],
 ['Sand Dollar Terrace','#82b884','#efc889','#f3e8d0',.31,'dollar'],
 ['Coral Cathedral','#65b57f','#f38e72','#8ddfd7',.12,'coral'],
 ['Turtle Nursery','#73bb86','#a5d681','#f1d2a0',.20,'turtle'],
 ['Sapphire Cavern','#62a994','#70d8ef','#8699ff',-.14,'grotto'],
 ['Twin Beacons','#71b49a','#e2a96b','#faf0d1',.06,'beacons'],
 ['Manta Sanctuary','#63b59a','#72d5e4','#265e86',-.10,'manta'],
 ['Castaway Cay','#79b97b','#e9b966','#ca795e',.42,'castaway'],
 ['Sea Glass Gallery','#69ba9e','#8ae9d0','#9dd8ff',.00,'glass'],
 ['Mangrove Canopy','#64a878','#bcda91','#5ca88c',.06,'mangrove'],
 ['Current Station','#72b7a1','#49c8df','#fcfbdb',-.01,'current'],
 ['Pearl Palace','#75b8a8','#fff0df','#c4abf2',-.38,'pearl'],
 ['Driftwood Bay','#79b98c','#a67d5f','#e6d19d',.28,'driftwood'],
 ['Seahorse Reef','#6cb89c','#f6d17b','#f39285',.1,'seahorse'],
 ['Reef Observatory','#70b08b','#f18982','#8ae2d0',.03,'reef'],
 ['Fin of the Ocean','#66af9d','#9ac6df','#e8f4f4',-.18,'shark'],
 ['Crown of the Tides','#79b798','#ffd489','#9ad6dc',.56,'king']
 ],
 desert:[
 ['Sunrise Claim','#aaa653','#fbd685','#cb8e4f',.82,'gold'],
 ['Rattlesnake Ridge','#9ca755','#f4c17a','#a56c43',.60,'snake'],
 ['Mesa Lookout','#9ca252','#e6ac75','#f5d3a4',.70,'mesa'],
 ['Jade Oasis','#91ae62','#7ad1bb','#ebcb86',.36,'oasis'],
 ['Stagecoach Stop','#a4ab58','#c7794b','#f3c88a',.65,'coach'],
 ['Twin Buttes','#95a353','#df9367','#f0bd88',.80,'buttes'],
 ['Rodeo Grounds','#a0a950','#f4bf63','#ae633e',.60,'lasso'],
 ['Railroad Gulch','#99a257','#c69a75','#e7d2a0',.72,'gulch'],
 ['Outlaw Overlook','#a5a85e','#dc8254','#f2ac75',.86,'outlaw'],
 ['High Noon Saloon','#a9b35f','#f7d675','#b98644',.44,'saloon'],
 ['Sidewinder Steps','#94a55c','#d9a57d','#c2d38a',.60,'sidewinder'],
 ['Treasure Vault','#a8b35d','#ffd469','#946345',.76,'treasure'],
 ['Mirage Flats','#9dad65','#d4e8df','#8fbbbf',.12,'salt'],
 ['Cactus Conservatory','#99b065','#bde28a','#f5b26d',.40,'cacti'],
 ['Prospector’s Lift','#a1a952','#c1925c','#efcf8e',.68,'prospector'],
 ['Windmill Station','#a2aa5b','#d29a67','#b9d7ce',.58,'windmill'],
 ['Ember Canyon','#a8a351','#ffab69','#e16244',.95,'fire'],
 ['Mother Lode Mine','#a6ae5c','#f7dc8b','#f5b660',.97,'lode']
 ],
 sunset:[
 ['Golden Hour Beach Club','#90b061','#ffdb85','#e67a6e',.64,'sunclub'],
 ['Boardwalk Market','#8bad64','#f6bc88','#82c9c0',.48,'market'],
 ['Pinball Pavilion','#93b166','#ef8a9e','#ffdf88',.38,'pinball'],
 ['Diving Tower','#8bab6f','#7dc9d2','#f9d9a3',.12,'dive'],
 ['Ferris Wheel Plaza','#94ad65','#f4ac8e','#fff0b5',.62,'wheel'],
 ['Funhouse Lane','#88ad69','#ed9cd1','#f9c77d',.1,'funhouse'],
 ['Fisherman’s Pier','#8cad6c','#8dc7cc','#efb37b',.2,'fish'],
 ['Bumper Car Arena','#89b16b','#f6aa8a','#8ce0c7',.32,'cars'],
 ['Coaster Skyline','#91b067','#f4b776','#e37d79',.54,'coaster'],
 ['Beachcomber Cabana','#96b76c','#ffd995','#8bcbcc',.56,'cabana'],
 ['Redline Rally','#88a862','#fb886f','#ffcf86',.40,'rally'],
 ['Grand Carousel','#8eb16e','#f5bad1','#ffe3a0',.12,'carousel'],
 ['Neptune Fountain','#82aa72','#9ddde6','#ffc7aa',-.25,'neptune'],
 ['Tilt Table Arcade','#8fb16d','#c2a8ed','#ffcd87',.04,'tilt'],
 ['Skee-Ball Hall','#98b46e','#ffcb79','#e98f9d',.28,'skee'],
 ['Hurricane Grandstand','#85a971','#a3dcdf','#f1ad9a',-.30,'hurricane'],
 ['Sky Wheel Promenade','#92af72','#dda8ef','#ffca95',-.20,'sky'],
 ['Fireworks Finale','#8eae6b','#ffd88c','#f39ce9',-.78,'fireworks']
 ],
 night:[
 ['Ignition Gate','#6ca68e','#74f5e2','#ffb76e',-.10,'ignite'],
 ['Slipstream Tunnel','#62a590','#48ceff','#b9f8e8',-.14,'slip'],
 ['Laser Grid','#6aa68c','#e38bff','#8cf6e7',-.22,'laser'],
 ['Orbital Array','#64a78f','#9eabff','#6df1ff',-.24,'orbit'],
 ['Dark Matter Lab','#639b8f','#ca87f4','#78cbd4',-.42,'dark'],
 ['Mercury Gallery','#77b0a0','#c7eefa','#7ce2ce',-.10,'silver'],
 ['Afterburner Hangar','#72ac91','#ffae68','#6ce5e8',-.18,'burner'],
 ['Black Ice Vault','#6aa7a2','#b1d9ff','#77e6f1',-.34,'ice'],
 ['Hyperdrive Portal','#65a994','#8ba9ff','#eb8bff',-.32,'hyper'],
 ['Light-Speed Terminal','#74af98','#e5f9ff','#85f7da',-.16,'speed'],
 ['Lunar Station','#72aba1','#c9d8f8','#e9c6ec',-.36,'moon'],
 ['Binary Observatory','#70a995','#ffbe7b','#a6c2ff',-.22,'binary'],
 ['Gravity Research Hub','#64a18d','#8cece0','#c897ff',-.40,'gravity'],
 ['Pulse Array','#75b093','#e6a6ff','#8effc2',-.20,'pulse'],
 ['Nebula Garden','#73ab9e','#eda5ff','#93caff',-.67,'nebula'],
 ['Event Horizon','#609d97','#a5b4ff','#ffd2a3',-.55,'horizon'],
 ['Supernova Reactor','#6fa88e','#ffcf8a','#ff8bce',-.45,'nova'],
 ['Victory Lap Arena','#7eb29d','#d8fc94','#97dfff',-.22,'victory']
 ]};
const profiles={};
for(const [theme,rows] of Object.entries(data))profiles[theme]=rows.map((r,i)=>Object.freeze({theme,index:i+1,title:r[0],grass:r[1],accent:r[2],secondary:r[3],atmos:r[4],feature:r[5],...worlds[theme]}));
const names={
 lagoon:['Barefoot Bay','Lily Lagoon','Sand Dollar','Coral Gate','Turtle Crossing','Blue Grotto','The Narrows','Manta Ray','Lost Atoll','Sea Glass','Mangrove Mile','Rip Current','Pearl Diver','Driftwood','Seahorse','Reef Break','Shark Fin','King Tide'],
 desert:['Gold Dust','Rattlesnake','Table Mountain','Oasis','Stagecoach','Twin Buttes','The Lasso','Dry Gulch','Dead Man’s Curve','High Noon','Sidewinder','Buried Treasure','Salt Flats','Cactus Alley','Prospector','Dust Devil','Trail of Fire','Mother Lode'],
 sunset:['Golden Hour','Boardwalk','Pinball Parade','High Dive','Ferris Wheel','Funhouse','Fish Hook','Bumper Cars','Roller Coaster','Beachcomber','Redline','Carousel','Neptune','Tilt Table','Skee Ramp','Hurricane','Sky Wheel','Fireworks'],
 night:['Ignition','Slipstream','Laser Grid','Orbit','Dark Matter','Quick Silver','Afterburner','Black Ice','Hyperdrive','Light Speed','Moonwalk','Binary Stars','Gravity Well','Pulse','Nebula','Event Horizon','Supernova','Victory Lap']
};
const profile=c=>c?.tour?profiles[c.theme]?.[names[c.theme]?.indexOf(c.name)]||null:null;
function palette(c,p){
 const a=profile(c);if(!a)return p;
 const evening=a.theme==='night',warm=a.theme==='desert'||a.theme==='sunset';
 return {...p,grass:a.grass,land:a.land,dark:a.dark,rock:a.rock,water:a.water,railSet:a.rail,edge:evening?a.accent:a.rail[0],inlay:a.accent,
  sky:a.sky,fog:a.fog,sun:a.sun,lightTint:a.light,skyTint:a.tint,art:1,atmos:a.atmos,tourArt:1,flag:a.accent};
}
// Shared scenic primitives intentionally used like an artist's model kit;
// each diorama has its own silhouette, composition and local detailing.
function scenery(m,c,p,{X,Z,S,tint,height,rock}){
 const a=profile(c);if(!a)return;
 const night=a.theme==='night',coast=a.theme==='lagoon'||a.theme==='sunset',seed=a.index*91+(a.theme==='night'?71:0),A=a.accent,B=a.secondary,C=a.trim,D=a.shade,W=a.wood,K=a.stone,L=night?7:50,M=night?39:46;
 const rnd=(i,j=0)=>{let v=sin(i*127.1+j*311.7+seed)*43758.5453;return v-Math.floor(v);};
 const safe=(x,z,r=.1)=>{const q=x/S+320,v=z/S+210;for(let t=q-r/S;t<=q+r/S+.01;t+=Math.max(3,r/S/4)){
  if(t<35||t>605)continue;const l=c.lane(clamp(t,40,600));const e=sqrt(Math.max(0,r*r-((t-q)*S)**2))+.65;
  if(v+e/S>l.lo&&v-e/S<l.hi)return false;
 }return true};
 const bank=(q,side,offset)=>{const l=c.lane(q);return [X(q),Z(side<0?l.lo:l.hi)+side*offset]};
 const ground=(x,z)=>coast?-.32:height(x,z);
 function pad(x,z,rx,rz,col=a.bed,mat=37){
  const n=44;for(let i=0;i<n;i++){const pt=j=>{const t=j*TAU/n,r=1+.065*sin(5*t+seed)+.04*cos(t*3);return [x+rx*r*cos(t),ground(x+rx*r*cos(t),z+rz*r*sin(t))+.025,z+rz*r*sin(t)];};
   m.tri([x,ground(x,z)+.027,z],pt(i+1),pt(i),col,mat,[0,1,0]);}
 }
 const box=(x,y,z,w,h,d,col,mat=M,rot=0)=>m.box(x,y,z,w,h,d,col,mat,rot);
 const tube=(a,b,r,col,mat=M,n=9)=>m.beam(a,b,r,col,mat,n);
 const orb=(x,y,z,rx,ry,rz,col,mat=M,n=13,rows=8)=>m.smoothSphere(x,y,z,rx,ry,rz,col,mat,n,rows);
 function line(points,r,col,mat=M){for(let i=1;i<points.length;i++)tube(points[i-1],points[i],r,col,mat,7)}
 function ring(cx,cy,cz,rx,ry,r,col,mat=M,az=0,tilt=0,start=0,end=TAU,n=40){
  const point=t=>[cx+rx*cos(t)*cos(az)-ry*sin(t)*sin(tilt)*sin(az),cy+ry*sin(t)*cos(tilt),cz+rx*cos(t)*sin(az)+ry*sin(t)*sin(tilt)*cos(az)];
  for(let i=0;i<n;i++)tube(point(start+(end-start)*i/n),point(start+(end-start)*(i+1)/n),r,col,mat,7);
 }
 function fin(x,y,z,rx,h,d,col,mat=M,rot=0){
  const v=(u,v,w)=>[x+(u*cos(rot)-w*sin(rot))*rx,y+v*h,z+(u*sin(rot)+w*cos(rot))*d];
  const top=v(-.30,1,0),p=v(-1,0,0),q=v(1,0,0),l=v(0,.14,-1),r=v(0,.14,1);
  for(const [a,b] of [[p,l],[l,q],[q,r],[r,p]])m.tri(a,b,top,col,mat);
 }
 function stone(x,y,z,s,col=K){rock(m,x,y+s*.17,z,s,s*.47,s*.77,col,seed+x);}
 function shell(x,y,z,s,col=A,angle=0){
  const n=14,at=(i,j)=>{const t=-1.15+i/n*2.3,r=j/7,rr=s*r*(.93+.07*cos(i*PI));const side=rr*sin(t),front=rr*cos(t);
   return [x+side*cos(angle)-front*sin(angle),y+.08*s+s*(.23*r+.19*r*sin(t*1.8)**2+.075*sin(i*1.7)*r),z+side*sin(angle)+front*cos(angle)];};
  for(let i=0;i<n;i++)for(let j=0;j<7;j++)m.quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1),tint(col,.89+.11*sin(i*2.2)**2),46);
  for(let i=0;i<=n;i+=2)line(Array.from({length:8},(_,j)=>at(i,j)),.018*s,C,49);
 }
 function coral(x,y,z,s,k){
  const col=k%2?A:B;const base=[x,y,z],tip=[x+.15*s,y+s,z];tube(base,tip,.11*s,col,51);
  for(let i=0;i<5;i++){const t=i*TAU/5+k,H=.45+.10*rnd(i,k),u=[x+cos(t)*s*.30,y+s*H,z+sin(t)*s*.30],v=[x+cos(t)*s*.54,y+s*(H+.40),z+sin(t)*s*.54];
   tube([x,y+s*.29,z],u,.072*s,col,51);tube(u,v,.052*s,col,51);orb(...v,.062*s,.10*s,.062*s,col,51,8,5);}
  orb(...tip,.12*s,.17*s,.12*s,col,51,8,5);
 }
 function cactus(x,y,z,s,k){
  const col=k%2?'#65945c':'#7bac66',r=.16*s;m.cyl(x,y,z,r,r*.86,1.5*s,col,52,10);orb(x,y+1.48*s,z,r,.19*s,r,col,52,10,5);
  for(let i=0;i<2;i++){const sign=i?1:-1,h=(.45+i*.34)*s;const u=[x+sign*.32*s,y+h,z],v=[x+sign*.46*s,y+h+.14*s,z];tube([x,y+h,z],u,.105*s,col,52);tube(u,v,.105*s,col,52);tube(v,[v[0],v[1]+.42*s,z],.096*s,col,52);orb(v[0],v[1]+.43*s,z,.10*s,.12*s,.10*s,col,52,8,5);}
  for(let i=0;i<6;i++){const t=i*TAU/6; tube([x+r*cos(t),y+.10*s,z+r*sin(t)],[x+r*.87*cos(t),y+1.40*s,z+r*.87*sin(t)],.013*s,'#b2bc81',52,4);}
 }
 function crystal(x,y,z,s,col=A,k=0){const r=.25*s,ang=k*.62;m.cyl(x,y,z,r*.62,r,.69*s,col,53,6,ang);m.cyl(x,y+.69*s,z,r,0,.34*s,tint(col,1.17),53,6,ang);}
 function grass(x,y,z,s,i,col=B){for(let j=0;j<6;j++){const t=j*2.399+i,h=s*(.5+rnd(j,i)*.5),p=[x,y,z],q=[x+h*.4*cos(t),y+h,z+h*.4*sin(t)],u=[x+.033*s*sin(t),y+.07,z-.033*s*cos(t)];
  m.tri(p,q,u,col,51);m.tri(u,q,p,col,51);}}
 function flower(x,y,z,s,i){const h=s*.72; tube([x,y,z],[x,y+h,z],s*.035,'#538354',52,5);
  for(let j=0;j<5;j++){const t=j*TAU/5+i;orb(x+cos(t)*s*.16,y+h,z+sin(t)*s*.16,.13*s,.055*s,.13*s,i%2?A:B,51,7,5);}orb(x,y+h+.038*s,z,.075*s,.045*s,.075*s,'#f5d783',49,8,5);}
 function post(x,y,z,s,col=A){
  m.cyl(x,y,z,.12*s,.12*s,.13*s,D,M,12);
  m.cyl(x,y+.12*s,z,.032*s,.031*s,.77*s,W,47,8);
  box(x,y+.82*s,z,.21*s,.18*s,.20*s,col,L);
  m.cyl(x,y+1.0*s,z,.145*s,.052*s,.1*s,D,M,10);
 }
 function pedestal(x,y,z,rx,h,rz,col=K){
  box(x,y,z,rx*2+.15,h*.2,rz*2+.16,D,M);
  box(x,y+h*.2,z,rx*2,h*.58,rz*2,col,M);
  box(x,y+h*.78,z,rx*2+.12,h*.22,rz*2+.08,C,M);
 }
 function stoneStack(x,y,z,s,k=0){
  for(let i=0;i<4;i++){const f=1-i*.17; stone(x+.16*s*sin(i+k),y+i*.26*s,z+.16*s*cos(i+k),s*f,tint(K,.84+i*.095));}
 }
 function lounger(x,y,z,s){
  const P=(u,h,v)=>[x+u*s,y+h*s,z+v*s];
  for(const dz of [-.21,.21]){tube(P(-.6,.08,dz),P(.59,.08,dz),.035*s,W,47);tube(P(-.49,.09,dz),P(-.49,.27,dz),.03*s,W,47);tube(P(.49,.09,dz),P(.49,.27,dz),.03*s,W,47);}
  box(x+.22*s,y+.26*s,z,.72*s,.07*s,.45*s,A,50);m.quad(P(-.18,.31,-.22),P(-.18,.31,.22),P(-.6,.67,.22),P(-.6,.67,-.22),B,50);
 }
 function parasol(x,y,z,s,k){
  tube([x,y,z],[x,y+1.6*s,z],.045*s,W,47);
  for(let i=0;i<12;i++){const t=i*TAU/12,u=(i+1)*TAU/12;const pt=a=>[x+cos(a)*s*.81,y+1.53*s,z+sin(a)*s*.81];const top=[x,y+1.96*s,z];m.tri(top,pt(t),pt(u),i%2?A:C,50);tube(top,pt(t),.013*s,C,49,5);}
  orb(x,y+1.97*s,z,.055*s,.085*s,.055*s,A,49,8,5);
 }
 function hut(x,y,z,s,mode='coast'){
  const w=2.2*s,d=1.55*s,h=1.45*s;
  pedestal(x,y,z,w*.50,.18*s,d*.50,K);
  for(const i of [-1,1])for(const j of [-1,1])tube([x+i*w*.45,y+.18*s,z+j*d*.45],[x+i*w*.45,y+h,z+j*d*.45],.055*s,W,47);
  for(const i of [-1,1])m.quad([x-w*.59,y+h+.55*s,z],[x+w*.59,y+h+.55*s,z],[x+w*.59,y+h,z+i*d*.62],[x-w*.59,y+h,z+i*d*.62],mode==='coast'?A:W,mode==='coast'?50:47);
  for(let i=0;i<9;i++)for(const j of [-1,1]){const u=x-w*.58+i*w*.145;tube([u,y+h+.54*s,z],[u,y+h,z+j*d*.62],.019*s,C,47,5);}
  if(mode!=='coast'){box(x,y+.18*s,z-.65*s,w*.90,h-.18*s,.16*s,W,47);box(x-.65*s,y+.18*s,z,.17*s,h-.18*s,d*.88,W,47);}
  box(x,y+.47*s,z,.92*s,.09*s,.42*s,C,47);
 }
 function sign(x,y,z,s,col=A){
  for(const i of [-1,1])tube([x+i*.36*s,y,z],[x+i*.36*s,y+1.27*s,z],.065*s,W,47);
  box(x,y+.80*s,z,.95*s,.46*s,.15*s,D,M);
  box(x,y+.855*s,z+.086*s,.80*s,.345*s,.02*s,col,L);
  for(const i of [-1,1])orb(x+i*.43*s,y+1.275*s,z,.057*s,.085*s,.057*s,C,49,8,5);
 }
 // Wide, low decorative compositions on the walkway. They provide a distinct
 // foreground from the tee rather than obscure it with vertical foliage.
 for(const side of [-1,1])for(let i=0;i<5;i++){
  let q=98+i*104+(rnd(i,side)-.5)*18;const [x,z]=bank(q,side,2.02+.18*rnd(i,8));
  if(!safe(x,z,.89))continue;
  pad(x,z,.90,.47,a.bed,37);
  for(let j=0;j<4;j++){const t=j*2.399+i,xx=x+cos(t)*.63,zz=z+sin(t)*.30,yy=ground(xx,zz)+.03,s=.28+.18*rnd(j,i+2);
   if(night){box(xx,yy,zz,.23,.065,.18,D,39);box(xx,yy+.065,zz,.19,.024,.15,j%2?A:B,7);if(j===0)crystal(xx,yy,zz,s*1.1,B,i);}
   else if(a.theme==='desert'){stone(xx,yy,zz,s*.48,tint(K,.9+.17*rnd(j,i)));if(j%3===0)cactus(xx,yy,zz,s*.76,j);else grass(xx,yy,zz,s,j,'#b7ac69');}
   else if(a.theme==='lagoon'){if(j%3===0)shell(xx,yy,zz,s*.70,j%2?A:C,t);else if(j%3===1)coral(xx,yy,zz,s*.56,j);else grass(xx,yy,zz,s,j,'#5d916d');}
   else {if(j%3===0)flower(xx,yy,zz,s,j);else grass(xx,yy,zz,s*.76,j,'#839a57');}
  }
  if(i%2===0&&safe(x,z,.3))post(x-.23,ground(x-.23,z),z,.58,i%2?B:A);
 }
 // The hero is always off the real lane, on the far bank in the opening shot.
 // Coastal hero islands connect to the existing shoreline, not float on sea.
 const q=255+(a.index%4)*32,side=-1;let [x,z]=bank(q,side,6.6);
 if(!safe(x,z,4.05)){[x,z]=bank(q,side,8.1)}
 const y=ground(x,z);const s=1.24+(a.index%3)*.07;
 if(coast){
   pad(x,z,4.02,3.36,a.theme==='lagoon'?'#d8c5a0':'#c3a68a',33);
   const [px,pz]=bank(q,side,4.05);pad(px,pz,2.21,1.87,a.theme==='lagoon'?'#d8c5a0':'#c3a68a',33);
 }else pad(x,z,3.81,2.85,a.bed,33);
 // Art-only origin is recorded for gallery and camera composition tests.
 m.artProfile=a;m.artLandmark={x,y,z,r:3.95};m.landmarks=(m.landmarks||0)+1;
 const P=(dx,h,dz)=>[x+dx*s,y+h*s,z+dz*s];
 // Record only the moving scenic submesh. Its pivot and all transformed
 // positions stay outside the lane. Static geometry and physics are untouched.
 const moving=(pivot,rate,axis,draw,center=null)=>{
  const start=m.data.length;draw();
  (m.scenicMotion??=[]).push({pivot:P(...pivot),rate,axis,center:center?P(...center):null,data:new Float32Array(m.data.splice(start))});
 };
 const Bx=(dx,h,dz,w,hg,d,col,mat=M,rot=0)=>box(...P(dx,h,dz),w*s,hg*s,d*s,col,mat,rot);
 const O=(dx,h,dz,rx,ry,rz,col,mat=M)=>orb(...P(dx,h,dz),rx*s,ry*s,rz*s,col,mat);
 const T=(u,v,r,col,mat=M)=>tube(P(...u),P(...v),r*s,col,mat);
 const R=(dx,h,dz,rx,ry,r,col,mat=M,az=0,tilt=0,start=0,end=TAU,n=40)=>ring(...P(dx,h,dz),rx*s,ry*s,r*s,col,mat,az,tilt,start,end,n);
 const ST=(dx,h,dz,sz,col=K)=>stone(...P(dx,h,dz),sz*s,col);
 const CR=(dx,h,dz,sz,col=A,k=0)=>crystal(...P(dx,h,dz),sz*s,col,k);
 const CY=(dx,h,dz,r1,r2,ht,col,mat=M,n=16)=>m.cyl(...P(dx,h,dz),r1*s,r2*s,ht*s,col,mat,n);
 const plinth=(w=1.3,d=1.1,h=.22)=>pedestal(x,y,z,w*s,h*s,d*s,K);
 const walk=(u,v,n=12)=>{for(let i=0;i<n;i++){const t=i/(n-1),xx=u[0]+(v[0]-u[0])*t,zz=u[1]+(v[1]-u[1])*t;Bx(xx,.06,zz,.27,.10,.54,W,47,Math.atan2(v[1]-u[1],v[0]-u[0]));}};
 const banner=(dx,ht,dz,col=A)=>{T([dx,0,dz],[dx,ht,dz],.035,W,47);const u=P(dx,ht,dz),v=P(dx+.57,ht-.05,dz),w=P(dx+.47,ht-.40,dz);m.tri(u,v,w,col,L);m.tri(u,w,v,col,L);};
 const rail=(left,right,h,dz,col=C)=>{for(let i=0;i<6;i++){const u=left+i*(right-left)/5;T([u,0,dz],[u,h,dz],.028,col,47)}T([left,h,dz],[right,h,dz],.036,col,47)};
 const flowerpots=()=>{for(const dx of [-1.8,1.8]){CY(dx,.03,.8,.27,.34,.32,K,45,12);for(let k=0;k<4;k++)flower(...P(dx+.15*cos(k),.35,.80+.15*sin(k)),.48*s,k);}};
 const tower=(dx,ht,dz,col=A)=>{CY(dx,0,dz,.46,.37,.30,K,45,16);CY(dx,.30,dz,.32,.24,ht-.60,C,46,20);for(let l=0;l<3;l++)Bx(dx,.40+(ht-.80)*l/3,dz-.30,.16,.22,.06,l%2?col:D,L);CY(dx,ht-.30,dz,.39,.39,.15,D,49,16);CY(dx,ht-.15,dz,.25,.25,.24,col,L,20);CY(dx,ht+.09,dz,.42,0,.30,W,47,16);};
 const sail=(dx,ht,dz,col)=>{T([dx,0,dz],[dx,ht,dz],.048,W,47);const a=P(dx+.04,ht-.07,dz),b=P(dx+.02,.42,dz),d=P(dx+1.30,.56,dz+.06),e=P(dx+.79,ht*.48,dz+.34);
  m.tri(a,b,e,col,50);m.tri(b,d,e,col,50);m.tri(e,d,a,tint(col,.95),50);m.tri(e,b,a,col,50);m.tri(e,d,b,col,50);m.tri(a,d,e,col,50);};
 const board=(dx,ht,dz,w,h,col=A)=>{Bx(dx,ht,dz,w,h,.16,D,M);Bx(dx,ht+.08,dz+.086,w-.14,h-.16,.012,col,L);};
 const canopy=(r,ht,col=A)=>{for(let i=0;i<16;i++){const t=i*TAU/16,u=(i+1)*TAU/16;const Q=t=>P(r*cos(t),ht,r*sin(t));m.tri(P(0,ht+.5,0),Q(t),Q(u),i%2?col:C,50);}};
 // Per-hole landmark sculptures. All are original and intentionally miniature.
 if(a.theme==='lagoon'){
 switch(a.feature){
 case 'sail':
  plinth(1.75,1.10,.20);sail(-1.02,3.05,-.05,C);sail(.56,2.52,-.44,A);for(const dx of [-2.05,1.92]){parasol(...P(dx,.03,.95),.70*s,0);lounger(...P(dx,.04,-.3),.62*s);}break;
 case 'lotus':
  m.disc(...P(0,.02,0),1.83*s,'#5fabb0',4,60,.73);
  for(let i=0;i<11;i++){const t=i*TAU/11;const dx=1.35*cos(t),dz=.89*sin(t);m.disc(...P(dx,.07,dz),.28*s,'#61965d',52,22,.81);}
  for(let i=0;i<10;i++){const t=i*TAU/10;const h=.54+.18*sin(i*2);O(.54*cos(t),.32+h*.10,.54*sin(t),.46,.30,.33,i%2?A:C,51);}
  O(0,.44,0,.38,.34,.38,B,51);for(let i=0;i<6;i++)coral(...P(1.88*cos(i),0,1.35*sin(i)),.45*s,i);break;
 case 'dollar':
  plinth(1.63,1.35,.27);CY(0,.27,0,1.02,.94,.16,C,46,44);R(0,1.29,0,1.07,1.07,.075,A,49);
  for(let i=0;i<5;i++){const t=i*TAU/5;T([0,1.29,0],[.73*cos(t),1.29+.73*sin(t),.05],.068,C,46);O(.44*cos(t),1.29+.44*sin(t),.05,.14,.15,.12,B,46);}
  for(let i=0;i<5;i++)shell(...P(-1.65+i*.82,.12,1.0),.39*s,C,.15*i);break;
 case 'coral':
  for(const dx of [-1.20,1.20]){ST(dx,0,0,.78);T([dx,.2,0],[dx,1.53,0],.25,K,45);for(let i=0;i<4;i++)coral(...P(dx+(i-1.5)*.18,.3+i*.24,.05),.65*s,i);}
  R(0,1.48,0,1.19,1.03,.28,K,45,0,0,0,PI,21);for(let i=0;i<7;i++)coral(...P(1.18*cos(i*PI/6),1.48+1.02*sin(i*PI/6),.04),.36*s,i);break;
 case 'turtle':
  plinth(1.60,1.15,.12);O(0,.60,0,1.0,.57,.74,'#538d73',52);O(0,.73,0,.83,.52,.65,'#97b879',46);O(1.03,.46,0,.36,.28,.29,B,52);
  for(const dx of [-.62,.62])for(const dz of [-.72,.72])O(dx,.22,dz,.42,.13,.23,'#639881',52);
  for(let i=0;i<8;i++){const t=i*TAU/8;R(.61*cos(t),.82,.46*sin(t),.22,.13,.025,'#6a8e60',52,t,.9);}
  O(1.22,.54,.22,.044,.047,.04,D,49);O(1.22,.54,-.22,.044,.047,.04,D,49);break;
 case 'grotto':
  for(const dx of [-1.4,1.4]){ST(dx,.05,0,1.0,'#68959f');ST(dx,.65,0,.82,'#557e91');ST(dx,1.22,0,.57,'#739da8');}
  R(0,1.23,0,1.41,1.11,.39,'#5f92ad',45,0,0,0,PI,26);R(0,1.26,.16,1.19,.96,.07,A,46,0,0,0,PI,26);
  m.disc(...P(0,.06,.48),1.34*s,'#3f9fc1',4,56,.61);for(let i=0;i<8;i++){CR(-1.5+i*.43,.10,1.15,.44+(i%3)*.13,i%2?A:B,i);}break;
 case 'beacons':
  tower(-1.50,2.75,-.15,A);tower(1.45,2.32,.14,B);walk([-1.9,.72],[1.9,.72]);rail(-1.8,1.8,.58,1.05);break;
 case 'manta':
  plinth(1.25,.82,.18);T([0,.18,0],[0,1.39,0],.065,C,49);
  for(const sign of [-1,1]){const a=P(0,1.58,0),b=P(sign*2.2,1.93,-.17),d=P(sign*.57,1.21,1.12),e=P(sign*.83,1.55,-.48);m.tri(a,b,e,B,46);m.tri(a,d,b,A,46);m.tri(e,b,a,B,46);m.tri(b,d,a,A,46);}
  O(0,1.48,.10,.50,.18,.69,A,46);T([0,1.37,-.39],[0,1.07,-1.48],.045,B,46);break;
 case 'castaway':
  hut(...P(-.5,.03,0),1.02*s);for(let k=0;k<3;k++){CY(1.05+k*.44,.04,.75,.22,.23,.42,W,47,14);R(1.05+k*.44,.26,.75,.23,.23,.025,D,49,0,PI/2);}
  sail(1.52,2.26,-.50,C);banner(-2.0,1.85,.55,A);break;
 case 'glass':
  plinth(1.70,1.05,.14);for(let i=0;i<9;i++){const t=i*2.4,dx=1.30*cos(t),dz=.73*sin(t);CR(dx,.15,dz,.87+1.14*rnd(i),i%2?A:B,i);}
  R(0,.22,0,1.48,.88,.048,C,49,0,PI/2);break;
 case 'mangrove':
  for(let i=0;i<3;i++){const dx=(i-1)*1.26,dz=.16*sin(i);T([dx,0,dz],[dx+.19,2.58,dz],.13,W,47);
   for(let k=0;k<7;k++){const t=k*TAU/7;T([dx+.09,1.18,dz],[dx+.68*cos(t),.02,dz+.60*sin(t)],.057,W,47);}
   for(let j=0;j<4;j++){const t=j*1.6;const v=P(dx+.50*cos(t),2.30+.24*sin(j),dz+.55*sin(t));m.leafMass(...v,.78*s,.60*s,.81*s,j%2?'#5c9b6e':'#8bb778',seed+j,11,7);}}
  break;
 case 'current':
  plinth(1.54,.95,.19);for(let i=0;i<3;i++){const dx=(i-1)*1.1;R(dx,1.33,0,.62,.62,.082,C,49);T([dx,.2,0],[dx,1.33,0],.044,W,47);moving([dx,1.33,0],.78+i*.12,'z',()=>{for(let j=0;j<4;j++){const t=j*PI/2+i*.35;T([dx,1.33,0],[dx+.48*cos(t),1.33+.48*sin(t),0],.075,A,46);}});O(dx,1.33,0,.14,.14,.16,B,49);}
  walk([-1.8,.83],[1.8,.83]);break;
 case 'pearl':
  plinth(1.40,1.02,.17);shell(...P(0,.21,0),1.40*s,C,PI);for(let i=0;i<19;i++){const t=i*PI/18;T([0,.39,.06],[1.23*cos(t),.39+1.48*sin(t),-.37],.060,C,46);}
  for(let i=0;i<18;i++){const t=i*PI/18,u=(i+1)*PI/18;m.tri(P(0,.39,.06),P(1.23*cos(t),.39+1.48*sin(t),-.37),P(1.23*cos(u),.39+1.48*sin(u),-.37),i%2?B:C,46);}
  O(0,.76,.31,.47,.47,.47,'#fff5e7',49);for(let i=0;i<4;i++)shell(...P(-1.45+i*.96,.07,.83),.52*s,A,i);break;
 case 'driftwood':
  for(let i=0;i<6;i++){const dx=-1.85+i*.74;T([dx,.05,-.83],[dx+.28,.20,.83],.14,W,47);}
  for(const dx of [-1.3,1.3])T([dx,.08,0],[dx+.45,2.02,-.18],.15,W,47);
  T([-1.2,1.80,-.17],[1.75,2.15,-.19],.16,W,47);for(let j=0;j<6;j++)T([-1.3+j*.53,1.70+j*.07,-.19],[-1.15+j*.53,1.1+j*.07,.09],.048,C,47);
  shell(...P(0,.15,.50),.75*s,C,0);break;
 case 'seahorse':
  plinth(1.14,.9,.21);const pts=[];for(let i=0;i<=22;i++){const t=i/22*TAU*.88,rad=.58*(1-i/33);pts.push(P(-.40+rad*cos(t),.68+rad*sin(t),0));}line(pts,.14*s,A,46);
  line([P(.05,.87,0),P(.35,1.42,0),P(.22,2.02,0),P(-.05,2.34,0),P(-.57,2.34,.05)],.25*s,A,46);O(-.19,2.18,.02,.43,.32,.24,A,46);O(-.58,2.13,.03,.40,.12,.14,B,46);O(-.34,2.26,.23,.075,.075,.045,D,49);
  for(let i=0;i<5;i++)T([.16,1.14+i*.14,.05],[.71,1.21+i*.17,.02],.05,B,51);break;
 case 'reef':
  plinth(1.35,1.0,.12);for(let i=0;i<10;i++){const t=i*2.4,r=.5+(i%4)*.30;coral(...P(r*cos(t),.12,r*sin(t)),.65*s+(i%3)*.21,i);}
  for(const dx of [-1.7,1.7])R(dx,.9,0,.49,.63,.09,C,49);break;
 case 'shark':
  plinth(1.63,1.07,.12);m.disc(...P(0,.15,0),1.49*s,'#537f9d',4,54,.71);
  fin(...P(0,.18,0),1.34*s,1.74*s,.38*s,B,46,.12);fin(...P(1.21,.18,-.15),.57*s,.64*s,.22*s,A,46,.12);R(0,.19,0,1.4,1.0,.038,C,46,0,PI/2);break;
 case 'king':
  plinth(1.65,1.17,.23);for(const dx of [-1.45,1.45])tower(dx,2.27,0,A);
  R(0,1.36,0,1.48,1.15,.18,C,46,0,0,0,PI,23);
  for(let i=0;i<5;i++){const dx=(i-2)*.37;fin(...P(dx,2.27-.08*Math.abs(dx),0),.22*s,(i===2?.72:.43)*s,.18*s,A,49);}
  shell(...P(0,.25,.75),.67*s,B,0);break;
 }
 }
 if(a.theme==='desert'){
 // Layered sandstone stacks: irregular courses, caps and rock strata.
 const mesa=(dx,dz,w,h,depth,col=K)=>{
  const count=8,seg=20;const point=(i,j)=>{const t=i/count,v=j/seg*TAU,k=(1-.22*t+.07*sin(i*2.1))*(1+.1*sin(v*3+seed)+.065*cos(v*5-i*.6));
   return P(dx+w*k*cos(v),h*t+.035*sin(v*3+i),dz+depth*k*sin(v));};
  for(let i=0;i<count;i++)for(let j=0;j<seg;j++){const col2=tint(col,.79+.19*sin(i*2.4+seed)**2+.08*(i/count));m.quad(point(i,j),point(i,j+1),point(i+1,j+1),point(i+1,j),col2,45);if(i===count-1)m.tri(point(i+1,j),point(i+1,j+1),P(dx,h,dz),tint(col,1.07),45);}
 };
 const timber=(dx,ht,dz,w=1.3)=>{for(const i of [-1,1]){T([dx+i*w,0,dz],[dx+i*w,ht,dz],.11,W,47);T([dx+i*w,ht*.52,dz],[dx+i*w*.55,ht,dz],.066,W,47);}
  T([dx-w-.14,ht,dz],[dx+w+.14,ht,dz],.13,W,47);
 };
 const barrel=(dx,dz,ht=.55)=>{CY(dx,.04,dz,.29,.31,ht,W,47,18);for(const h of [.11,ht-.06])R(dx,h,dz,.31,.31,.026,D,49,0,PI/2);};
 const wagon=(dx,dz,k=0)=>{
  Bx(dx,.42,dz,.82,.32,1.15,W,47);for(const u of [-.42,.42])for(const v of [-.46,.46]){
   R(dx+u,.40,dz+v,.39,.39,.045,D,47,PI/2);
   for(let j=0;j<6;j++){const t=j*TAU/6;T([dx+u,.40,dz+v],[dx+u,.40+.35*sin(t),dz+v+.35*cos(t)],.022,C,47);}
  }
  for(let j=0;j<5;j++){const z=dz-.52+j*.26;R(dx,.76,z,.44,.48,.022,W,47,0,0,0,PI,15);}
  for(let j=0;j<12;j++){const t=j*PI/12,v=(j+1)*PI/12;m.quad(P(dx+.45*cos(t),.76+.49*sin(t),dz-.56),P(dx+.45*cos(v),.76+.49*sin(v),dz-.56),P(dx+.45*cos(v),.76+.49*sin(v),dz+.56),P(dx+.45*cos(t),.76+.49*sin(t),dz+.56),k?A:C,50);}
 };
 const railTrack=(from,to)=>{
  for(let i=0;i<13;i++){const t=i/12,dx=from[0]+(to[0]-from[0])*t,dz=from[1]+(to[1]-from[1])*t;Bx(dx,.035,dz,.25,.07,.72,W,47);}
  for(const d of [-.24,.24])T([from[0],.13,from[1]+d],[to[0],.13,to[1]+d],.034,D,49);
 };
 const mine=(w=1.0)=>{mesa(-.24,-.44,2.15,2.68,1.35,K);Bx(0,.03,.94,w*1.30,1.48,.06,'#282b25',6);timber(0,1.61,1.04,w*.76);railTrack([-1.7,1.3],[1.7,1.3]);};
 const gold=(dx,h,dz,sz=1)=>{for(let i=0;i<7;i++){let t=i*2.4,r=.22+.35*rnd(i,4);CR(dx+r*cos(t)*sz,h+(i%2)*.11*sz,dz+r*sin(t)*sz,(.36+.28*rnd(i,2))*sz,i%2?A:C,i);}};
 switch(a.feature){
 case 'gold':
  mesa(-.43,-.42,1.66,1.95,1.15);timber(.65,1.97,1.01,.80);railTrack([-1.9,1.32],[1.9,1.32]);gold(.55,.11,1.20,1.3);barrel(-1.88,.78);break;
 case 'snake':
  mesa(-1.2,-.52,.98,1.20,.78);const trail=Array.from({length:29},(_,i)=>P(-2.1+i*.15,.34+.34*sin(i*.30)**2,.42+.52*sin(i*.27)));
  line(trail,.19*s,A,46);O(2.05,.80,.82,.35,.22,.31,B,46);for(let i=0;i<6;i++)O(-2.1+i*.18,.32,.4,.14,.12,.13,C,46);O(2.28,.85,.96,.045,.045,.044,D,49);break;
 case 'mesa':
  mesa(0,-.12,2.40,2.97,1.49,K);for(let i=0;i<8;i++)Bx(-1.85+i*.53,2.95,-.04,.49,.09,.75,W,47);
  rail(-1.65,1.65,3.53,.35);banner(-1.84,3.92,0,A);break;
 case 'oasis':
  m.disc(...P(0,.032,0),1.92*s,'#4ab9b4',4,64,.71);for(let i=0;i<11;i++){const t=i*TAU/11;ST(1.95*cos(t),.06,1.26*sin(t),.26,A);}
  for(const [dx,dz] of [[-1.85,-.4],[1.65,-.65],[.46,-1.5]])if(m.photographic)m.plant(...P(dx,0,dz),2.1*s,3.2*s,2,.94);
  hut(...P(-.2,.04,-1.22),.65*s);break;
 case 'coach':
  plinth(1.96,1.13,.13);wagon(.2,0);timber(-1.36,1.82,-.72,.63);banner(-1.7,2.13,.75,A);for(let i=0;i<3;i++)barrel(1.2+i*.44,.66,.50);break;
 case 'buttes':
  mesa(-1.25,-.2,1.12,3.03,1.09,A);mesa(1.28,.05,1.02,2.27,1.02,K);for(let i=0;i<5;i++)ST((i-2)*.81,.03,1.28,.32+(i%3)*.15);break;
 case 'lasso':
  plinth(1.63,.9,.16);timber(0,2.53,-.15,1.41);R(0,1.21,.0,1.12,1.02,.07,A,47,.08,.12,0,TAU,38);T([.78,1.88,.05],[1.26,2.62,-.10],.043,A,47);
  for(let i=0;i<5;i++)Bx(-1.58+i*.78,.24,1.1,.72,.12,.16,W,47);break;
 case 'gulch':
  mesa(-1.62,-.45,.91,2.30,1.02);mesa(1.63,-.41,.85,1.87,1.05);
  for(let i=0;i<11;i++){const dx=-2.18+i*.43;Bx(dx,.82,-.01,.40,.12,.82,W,47);T([dx,.02,-.35],[dx,.82,-.35],.04,D,47);T([dx,.02,.35],[dx,.82,.35],.04,D,47);}
  for(const dz of [-.28,.28])T([-2.23,.97,dz],[2.22,.97,dz],.035,D,49);break;
 case 'outlaw':
  mesa(-.5,-.5,1.99,2.2,1.18);hut(...P(.68,.04,.84),.80*s,'western');sign(...P(-1.93,.03,1.16),.91*s,A);barrel(1.88,1.09);break;
 case 'saloon':
  plinth(1.86,1.12,.18);Bx(0,.18,-.18,3.28,1.63,1.47,W,47);Bx(0,1.81,-.18,3.52,.18,1.63,C,47);Bx(0,1.99,-.79,3.18,.44,.19,K,47);
  for(const u of [-1,1]){Bx(u*.93,.63,.57,.57,.61,.03,D,39);Bx(u*.93,1.21,.59,.66,.08,.08,A,50);Bx(u*.25,.20,.59,.42,.95,.05,'#d1a06e',47);}
  board(0,2.01,.52,1.44,.50,A);for(const u of [-1.46,1.46])T([u,.18,1.04],[u,1.74,1.04],.065,C,47);
  for(let j=0;j<7;j++)Bx(-1.48+j*.49,1.72,.89,.47,.095,.83,K,47);break;
 case 'sidewinder':
  for(let i=0;i<6;i++)mesa(-1.9+i*.74,-.34+.45*sin(i*.9),.55+.13*(i%2),.52+i*.36,.66,tint(K,.90+.03*i));
  for(let i=0;i<7;i++)cactus(...P(-2.1+i*.71,.02,1.1+.12*sin(i)),(.44+.12*(i%3))*s,i);
  break;
 case 'treasure':
  plinth(1.47,1.08,.2);Bx(0,.21,-.03,1.86,.72,1.14,W,47);for(const dx of [-.73,.73]){Bx(dx,.22,.57,.085,.70,.03,A,49);Bx(dx,.91,-.01,.10,.075,1.14,A,49);}
  for(let j=0;j<10;j++){const t=j*PI/10,u=(j+1)*PI/10;m.quad(P(-.96,.93+.42*sin(t),-.59+.57*cos(t)),P(.96,.93+.42*sin(t),-.59+.57*cos(t)),P(.96,.93+.42*sin(u),-.59+.57*cos(u)),P(-.96,.93+.42*sin(u),-.59+.57*cos(u)),W,47);}
  Bx(0,.64,.60,.28,.28,.065,A,49);gold(0,.12,1.07,1.45);barrel(-1.7,.5);break;
 case 'salt':
  m.disc(...P(0,.025,0),2.06*s,'#c5ded3',46,64,.74);for(let i=0;i<22;i++){const t=i*2.399,r=.17+1.48*sqrt((i+.5)/22);let dx=r*cos(t),dz=r*sin(t)*.72;CR(dx,.05,dz,.24+.49*rnd(i),i%2?A:B,i);}
  for(const dx of [-1.70,1.70])ST(dx,.04,0,.41,'#d0e0d4');break;
 case 'cacti':
  for(let i=0;i<9;i++){const t=i*2.4,r=.25+1.52*sqrt((i+.5)/9);cactus(...P(r*cos(t),.02,r*sin(t)*.7),(.73+.68*rnd(i))*s,i);}
  for(let i=0;i<7;i++)ST(-1.99+i*.66,.02,1.27,.27,A);break;
 case 'prospector':
  mesa(-.73,-.54,1.55,1.93,1.12);timber(.50,2.79,.50,1.12);R(.50,2.44,.52,.63,.63,.056,D,49);
  for(let i=0;i<6;i++){const t=i*TAU/6;T([.50,2.44,.52],[.50+.55*cos(t),2.44+.55*sin(t),.52],.03,C,49);}
  T([.49,2.43,.54],[.49,.72,.54],.028,A,49);Bx(.49,.27,.54,.72,.44,.64,W,47);railTrack([-1.8,1.22],[1.96,1.22]);break;
 case 'windmill':
  for(const u of [-.61,.61])for(const v of [-.56,.56])T([u,.03,v],[u*.24,2.55,v*.24],.06,W,47);
  Bx(0,2.49,0,.48,.44,.42,C,47);R(0,2.76,.30,1.24,1.24,.034,D,49);
  moving([0,2.76,.31],.44,'z',()=>{for(let i=0;i<12;i++){const t=i*TAU/12;const a=P(.25*cos(t),2.76+.25*sin(t),.31),b=P(1.22*cos(t),2.76+1.22*sin(t),.31),c=P(1.05*cos(t+.26),2.76+1.05*sin(t+.26),.36);m.tri(a,b,c,i%2?B:C,46);m.tri(a,c,b,i%2?B:C,46);}});
  O(0,2.76,.32,.17,.17,.13,A,49);barrel(1.22,.81);break;
 case 'fire':
  for(let i=0;i<6;i++){const dx=-2+i*.82;mesa(dx,-.36+.48*sin(i),.69,1.32+1.28*sin(i*.67+.3)**2,.84,i%2?K:'#b55e48');}
  for(let i=0;i<13;i++)CR(-1.92+i*.32,.03,1.15,.43+.54*rnd(i),i%2?A:B,i);
  break;
 case 'lode':
  mine(1.06);for(let i=0;i<4;i++){const dx=-1.8+i*1.22;gold(dx,.12,1.53,.88);}
  banner(-1.68,3.02,-.04,A);banner(1.86,2.72,-.02,A);break;
 }
 }
 if(a.theme==='sunset'){
 const kiosk=(dx,dz,w=1.8,kind=0)=>{
  Bx(dx,.04,dz,w,.94,.75,W,47);Bx(dx,.98,dz,w+.1,.12,.94,C,47);
  for(const u of [-1,1]) for(const v of [-1,1])T([dx+u*(w*.46),1.08,dz+v*.34],[dx+u*(w*.46),1.78,dz+v*.34],.045,W,47);
  for(let i=0;i<8;i++){const u=dx-w*.58+i*w*.145; m.quad(P(u,2.05,dz-.58),P(u+w*.145,2.05,dz-.58),P(u+w*.145,1.77,dz+.60),P(u,1.77,dz+.60),i%2?A:C,50);Bx(u+w*.072,1.65,dz+.58,w*.14,.12,.055,i%2?A:C,50);}
  for(let i=0;i<4;i++)O(dx-w*.33+i*w*.22,1.17,dz,.10,.14,.10,kind?B:A,46);
 };
 const wheel=(dx,ht,dz,r,baskets=10,az=0)=>{
  for(const v of [-.43,.43]){T([dx-r*.62,0,dz+v],[dx,ht,dz],.095,W,47);T([dx+r*.62,0,dz+v],[dx,ht,dz],.095,W,47);}
  for(const d of [-.20,.20])R(dx,ht,dz+d,r,r,.054,C,49,az,0,0,TAU,42);
  for(let i=0;i<baskets;i++){const t=i*TAU/baskets,ex=dx+r*cos(t),ey=ht+r*sin(t);
   moving([dx,ht,dz],.18,'z',()=>{T([dx,ht,dz],[ex,ey,dz],.025,W,47);T([ex,ey,dz-.28],[ex,ey,dz+.28],.035,C,49);});
   moving([dx,ht,dz],.18,'z',()=>{Bx(ex,ey-.34,dz,.35,.19,.45,i%2?A:B,50);Bx(ex,ey-.15,dz,.39,.06,.49,C,46);for(const u of [-.15,.15])T([ex+u,ey-.15,dz],[ex,ey,dz],.017,W,47);},[ex,ey,dz]);
  }O(dx,ht,dz,.19,.19,.25,A,49);
 };
 const car=(dx,dz,color=A,angle=0)=>{
  const Q=(u,h,v)=>P(dx+u*cos(angle)-v*sin(angle),h,dz+u*sin(angle)+v*cos(angle));
  orb(...Q(0,.27,0),.63*s,.19*s,.36*s,D,49);orb(...Q(0,.39,0),.55*s,.19*s,.33*s,color,46);
  box(...Q(.0,.49,0),.42*s,.10*s,.3*s,C,46,angle);tube(Q(.23,.44,.0),Q(.31,.65,0),.025*s,D,49);orb(...Q(.33,.65,0),.1*s,.047*s,.10*s,D,49,10,5);
  tube(Q(-.39,.42,0),Q(-.39,1.19,0),.024*s,W,49);orb(...Q(-.39,1.2,0),.048*s,.054*s,.048*s,color,50);
 };
 const festoon=(u,v,ht)=>{for(const p of [u,v])T([p[0],0,p[1]],[p[0],ht,p[1]],.045,W,47);
  const pt=j=>[u[0]+(v[0]-u[0])*j/18,ht-.34*sin(j/18*PI),u[1]+(v[1]-u[1])*j/18];
  for(let i=0;i<18;i++){T(pt(i),pt(i+1),.011,D,47);let a=pt(i);O(a[0],a[1]-.075,a[2],.058,.075,.058,i%2?A:B,7);}
 };
 const ferrisBase=()=>plinth(1.92,1.14,.16);
 switch(a.feature){
 case 'sunclub':
  ferrisBase();parasol(...P(-1.21,.18,-.15),1.06*s,1);parasol(...P(1.21,.18,-.25),.91*s,2);lounger(...P(-1.21,.18,.66),.82*s);lounger(...P(1.21,.18,.66),.82*s);festoon([-1.86,-.7],[1.86,-.7],2.37);break;
 case 'market':
  kiosk(-1.02,-.07,1.71);kiosk(1.05,-.27,1.71,1);festoon([-2.1,.78],[2.1,.78],2.46);flowerpots();break;
 case 'pinball':
  plinth(1.82,1.07,.13);for(let i=0;i<3;i++){const u=(i-1)*1.23;Bx(u,.18,0,1.01,.90,1.21,D,47);Bx(u,1.08,-.25,1.01,.84,.18,A,46);Bx(u,1.20,-.15,.83,.57,.025,B,50);for(let j=0;j<5;j++)O(u+.31*cos(j*2.4),1.13,.42+.25*sin(j),.10,.075,.10,j%2?A:B,49);}
  break;
 case 'dive':
  CY(-.85,.04,0,.18,.16,2.73,C,49);CY(.85,.04,0,.18,.16,2.73,C,49);Bx(0,2.77,0,2.18,.14,.91,W,47);Bx(.49,2.92,.83,.75,.11,1.11,A,46);rail(-1.,1.,3.40,-.48);
  for(let i=0;i<9;i++)T([-.26,.10+i*.29,-.71],[.26,.10+i*.29,-.71],.027,C,49);
  m.disc(...P(.5,.025,.65),1.43*s,'#61bac7',4,56,.69);banner(-1.25,2.1,.96,B);break;
 case 'wheel':
  ferrisBase();wheel(0,2.33,0,1.78,10);flowerpots();break;
 case 'funhouse':
  plinth(1.72,1.05,.17);Bx(0,.18,-.22,3.18,1.52,1.49,A,50);for(let i=0;i<7;i++)Bx(-1.42+i*.47,.18,.543,.23,1.51,.034,i%2?B:C,50);
  R(0,1.28,.60,.58,.94,.09,C,49,0,0,0,PI,21);Bx(0,.18,.63,.85,1.10,.019,D,6);R(0,2.09,-.13,1.47,.52,.105,B,46,0,0,0,PI,30);
  O(-.75,2.17,.12,.19,.22,.15,A,49);O(.75,2.17,.12,.19,.22,.15,A,49);break;
 case 'fish':
  walk([-2.02,.0],[1.98,.0]);rail(-1.98,1.98,.71,-.38);
  for(let i=0;i<3;i++){const dx=(i-1)*1.14;T([dx,.11,.30],[dx+.39,2.13,-.78],.031,W,47);T([dx+.39,2.13,-.78],[dx+.44,.83,-1.11],.009,D,49);O(dx+.44,.82,-1.11,.062,.098,.065,A,50);}
  kiosk(-1.4,-1.1,.95);break;
 case 'cars':
  plinth(1.94,1.17,.18);for(const [dx,dz,i] of [[-1.04,-.46,0],[.86,-.33,1],[.05,.69,2]])car(dx,dz,i%2?A:B,i*.55-.33);
  festoon([-1.98,-.88],[1.98,-.88],1.83);break;
 case 'coaster':
  for(const d of [-.20,.20]){const track=Array.from({length:39},(_,i)=>{const t=i/38,x=-2.32+t*4.64;return P(x,.47+1.75*sin(t*PI)**2+.44*sin(t*TAU*2)**2,d)});line(track,.057*s,A,46);}
  for(let i=0;i<10;i++){const t=i/9,dx=-2.32+t*4.64,h=.47+1.75*sin(t*PI)**2+.44*sin(t*TAU*2)**2;
   for(const dz of [-.36,.36])T([dx,0,dz],[dx,h,dz*.56],.032,W,47);T([dx,h-.08,-.31],[dx,h-.08,.31],.036,C,49);}
  for(let i=0;i<3;i++){Bx(-.59+i*.40,2.28+.10*i,.005,.37,.22,.49,i%2?B:A,46);}break;
 case 'cabana':
  hut(...P(0,.03,-.27),1.08*s);lounger(...P(-1.76,.05,.71),.76*s);lounger(...P(1.65,.05,.71),.76*s);parasol(...P(1.61,.04,-.55),.72*s,0);break;
 case 'rally':
  plinth(1.92,1.09,.15);for(let i=0;i<3;i++)car(-1.28+i*1.28,.13,i%2?A:B,-.13);
  for(let i=0;i<9;i++)Bx(-1.9+i*.46,1.46,-.86,.46,.46,.06,i%2?D:C,50);
  T([-2.0,.08,-.86],[-2.0,2.0,-.86],.057,W,47);T([2.0,.08,-.86],[2.0,2.0,-.86],.057,W,47);break;
 case 'carousel':
  CY(0,0,0,1.69,1.69,.20,K,45,44);CY(0,.20,0,1.45,1.45,.08,A,50,36);CY(0,.28,0,.20,.15,1.94,W,49,16);
  moving([0,0,0],.28,'y',()=>{for(let i=0;i<8;i++){const t=i*TAU/8,dx=1.08*cos(t),dz=1.08*sin(t);T([dx,.27,dz],[dx,2.11,dz],.038,C,49);O(dx,1.04+.14*sin(i),dz,.30,.16,.16,i%2?A:B,46);O(dx+.20,1.24+.14*sin(i),dz,.13,.20,.105,i%2?A:B,46);for(const u of [-.16,.16])T([dx+u,1.0+.14*sin(i),dz],[dx+u-.07,.54+.14*sin(i),dz+.06],.035,C,46);}});
  canopy(1.65,2.10,A);CY(0,2.58,0,.07,0,.35,C,49,12);break;
 case 'neptune':
  CY(0,.015,0,1.72,1.72,.20,C,46,44);m.disc(...P(0,.22,0),1.57*s,'#65acc8',4,60);CY(0,.20,0,.45,.40,.48,K,45,30);CY(0,.68,0,.89,.81,.16,B,46,44);
  for(let i=0;i<12;i++){const t=i*TAU/12;const path=Array.from({length:13},(_,j)=>{const f=j/12,r=.76+f*.58;return P(r*cos(t),.84+.28*sin(f*PI)-f*.58,r*sin(t));});line(path,.018*s,'#b9edf1',34);}
  CY(0,.82,0,.12,.12,1.12,C,49,20);for(const dx of [-.30,0,.30])T([dx,1.92,0],[dx,2.37,0],.045,A,49);T([-.30,1.97,0],[.30,1.97,0],.048,A,49);break;
 case 'tilt':
  plinth(1.83,1.02,.16);for(let i=0;i<3;i++){const dx=-1.18+i*1.18;Bx(dx,.18,0,.94,.46,1.44,W,47);const top=(u,v)=>P(dx+u,.67+(v+.63)*.27,v);m.quad(top(-.40,-.64),top(.40,-.64),top(.40,.64),top(-.40,.64),i%2?A:B,50);
   for(let j=0;j<3;j++)O(dx+.25*cos(j*2.4),.89,.38+.17*sin(j),.10,.055,.10,C,49);Bx(dx,1.01,-.60,.91,.64,.14,D,46);Bx(dx,1.12,-.515,.73,.43,.024,A,50);}
  break;
 case 'skee':
  plinth(1.81,1.02,.13);for(let i=0;i<3;i++){const dx=(i-1)*1.14;Bx(dx,.13,.37,.95,.46,1.30,W,47);Bx(dx,.13,-.57,.95,1.50,.53,A,50);Bx(dx,.59,.37,.76,.04,1.28,C,46);
   for(let j=0;j<3;j++)R(dx,1.28,-.30,.16+j*.102,.13+j*.105,.028,j%2?A:B,49,0,.22,0,TAU,24);}
  break;
 case 'hurricane':
  CY(0,0,0,1.63,1.63,.19,K,45,36);T([0,.2,0],[0,3.13,0],.14,W,47);
  moving([0,0,0],.23,'y',()=>{for(let i=0;i<8;i++){const t=i*TAU/8,dx=1.45*cos(t),dz=1.45*sin(t);T([0,3.1,0],[dx,2.20,dz],.035,C,49);T([dx,2.20,dz],[dx*1.12,1.35,dz*1.12],.025,W,47);O(dx*1.12,1.22,dz*1.12,.25,.12,.21,i%2?A:B,46);}});
  CY(0,2.92,0,.75,.10,.48,A,50,16);break;
 case 'sky':
  ferrisBase();R(0,2.49,0,1.92,1.92,.075,C,49);R(0,2.49,.10,1.70,1.70,.028,A,7);for(const u of [-1,1])T([u*1.39,0,0],[0,2.49,0],.13,W,49);for(let i=0;i<12;i++){const t=i*TAU/12,ex=1.92*cos(t),ey=2.49+1.92*sin(t);moving([0,2.49,0],.14,'z',()=>T([0,2.49,0],[ex,ey,0],.020,W,47));moving([0,2.49,0],.14,'z',()=>{O(ex,ey-.20,0,.19,.24,.22,i%2?A:B,49);O(ex,ey-.16,.16,.14,.14,.075,C,46);},[ex,ey,0]);}for(let i=0;i<11;i++){const t=i*PI/10;O(1.93*cos(t),2.49+1.93*sin(t),.19,.064,.064,.064,i%2?A:B,7);}
  festoon([-2.1,.81],[2.1,.81],1.21);break;
 case 'fireworks':
  ferrisBase();for(let i=0;i<3;i++){const dx=(i-1)*1.37,ht=2.02+(i%2)*.89,r=.76+(i%2)*.24;T([dx,.18,0],[dx,ht,0],.035,W,47);
   for(let j=0;j<13;j++){const t=j*TAU/13;T([dx+.24*r*cos(t),ht+.24*r*sin(t),0],[dx+r*cos(t),ht+r*sin(t),0],.025,j%2?A:B,7);O(dx+r*cos(t),ht+r*sin(t),0,.046,.046,.046,C,7);}}
  festoon([-2.04,.81],[2.04,.81],1.02);break;
 }
 }
 if(night){
 // Metallic construction with thin inset luminous strips, not giant glowing
 // blocks. Inspired by an original motorsport/observatory theme.
 const column=(dx,ht,dz,col=A,w=.34)=>{
  Bx(dx,.02,dz,w+.13,.16,w+.13,D,39);Bx(dx,.18,dz,w,ht-.34,w,K,39);
  Bx(dx-.04,.28,dz+w*.51,.055,ht-.54,.025,col,7);Bx(dx,ht-.16,dz,w+.045,.10,w+.045,col,7);
 };
 const frame=(dx,ht,dz,w,col=A)=>{
  for(const u of [-w,w])column(dx+u,ht,dz,col,.29);
  Bx(dx,ht-.16,dz,w*2+.34,.20,.31,K,39);Bx(dx,ht-.035,dz,w*2+.30,.045,.33,col,7);
 };
 const disk=(dx,ht,dz,r,col=A)=>{R(dx,ht,dz,r,r,.085,K,39);R(dx,ht,dz+.045,r*.92,r*.92,.035,col,7);};
 const holo=(dx,ht,dz,r,col=A,rot=0)=>{R(dx,ht,dz,r,r*.82,.045,col,7,rot,.43,0,TAU,36);R(dx,ht,dz,r,r*.82,.046,K,39,rot+PI/2,-.43,0,TAU,36);};
 const rocket=(dx,dz,ht,col=A)=>{
  CY(dx,.12,dz,.24,.38,.35,K,39,16);CY(dx,.47,dz,.38,.28,ht-1.00,C,49,20);CY(dx,ht-.53,dz,.28,0,.55,col,49,20);
  for(const t of [0,TAU/3,TAU*2/3]){fin(...P(dx+.27*cos(t),.25,dz+.27*sin(t)),.22*s,.70*s,.22*s,K,39,t);}
  R(dx,.48,dz,.38,.38,.029,col,7,0,PI/2);
 };
 const dais=(r=1.6)=>{CY(0,.015,0,r,r,.18,D,39,48);CY(0,.195,0,r*.88,r*.83,.10,K,39,48);R(0,.28,0,r*.95,r*.95,.027,A,7,0,PI/2,0,TAU,46);};
 const cage=(r,h,col=A)=>{for(let i=0;i<8;i++){const t=i*TAU/8;column(r*cos(t),h,r*sin(t),col,.14);}R(0,h-.09,0,r,r,.05,K,39,0,PI/2);R(0,h+.03,0,r,r,.028,col,7,0,PI/2);};
 const nodes=(n=8,r=1.7,h=.37,col=A)=>{for(let i=0;i<n;i++){const t=i*TAU/n;O(r*cos(t),h,r*sin(t),.11,.11,.11,col,7);}};
 switch(a.feature){
 case 'ignite':
  dais(1.75);frame(0,2.43,-.08,1.24);disk(0,1.38,.12,.88,B);for(const dx of [-1.77,1.77])column(dx,1.22,.36,A,.22);nodes(10,1.60,.32,B);break;
 case 'slip':
  for(let i=0;i<6;i++){const dx=-2.10+i*.80;R(dx,1.13,.04,.80,1.00,.057,K,39,PI/2,0,0,TAU,30);R(dx+.065,1.13,.04,.76,.93,.027,i%2?A:B,7,PI/2,0,0,TAU,30);}
  Bx(0,.02,0,4.6,.13,1.63,D,39);T([-2.29,.19,.77],[2.29,.19,.77],.027,A,7);break;
 case 'laser':
  dais(1.7);for(let i=0;i<5;i++){const dx=(i-2)*.73;column(dx,2.07+.21*sin(i),-.60,i%2?A:B,.22);column(dx,.72,.67,A,.18);
   T([dx,.74,.67],[dx,2.08+.21*sin(i),-.60],.017,i%2?A:B,7);if(i<4)T([dx+.73,.73,.67],[dx,2.08+.21*sin(i),-.6],.017,B,7);}
  break;
 case 'orbit':
  dais(1.53);O(0,1.52,0,.61,.61,.61,K,49);moving([0,1.52,0],.24,'y',()=>{holo(0,1.52,0,1.42,A,.16);O(.98,2.20,.20,.13,.13,.13,B,7);});moving([0,1.52,0],-.32,'y',()=>holo(0,1.52,0,1.21,B,1.8));T([0,.26,0],[0,.91,0],.06,C,49);break;
 case 'dark':
  dais(1.53);cage(1.15,2.45,A);O(0,1.27,0,.86,.86,.86,'#24334d',49);moving([0,1.28,0],.28,'y',()=>R(0,1.28,0,.91,.86,.04,A,7,0,.38));moving([0,1.28,0],-.21,'y',()=>R(0,1.28,0,.91,.86,.04,B,7,1.5,-.32));nodes(8,1.41,.28,A);break;
 case 'silver':
  dais(1.60);for(let i=0;i<5;i++){const dx=(i-2)*.63,h=.53+.90*sin(i*PI/4);O(dx,h+.25,.10,.31,h*.77,.32,i%2?'#9ab8cc':'#dceef7',49);R(dx,h+.29,.1,.34,.34,.031,A,7,.25*i,PI/2);}
  break;
 case 'burner':
  plinth(1.76,1.10,.16);rocket(-.84,0,2.85,A);rocket(.82,.10,2.36,B);
  for(const dx of [-1.55,1.55])column(dx,.83,.75,A,.20);frame(0,1.18,-1.06,1.62,B);break;
 case 'ice':
  dais(1.67);for(let i=0;i<12;i++){const t=i*2.399,r=.25+1.12*sqrt((i+.5)/12);CR(r*cos(t),.28,r*sin(t),.69+1.05*rnd(i,1),i%2?A:B,i);}
  R(0,.30,0,1.69,1.69,.047,B,7,0,PI/2);break;
 case 'hyper':
  dais(1.91);for(let i=0;i<4;i++){const dy=i*.11,r=1.37-i*.18;R(0,1.62+dy,-.49+i*.26,r,r,.082,K,39,0,0,0,TAU,44);R(0,1.62+dy,-.43+i*.26,r*.96,r*.96,.029,i%2?A:B,7,0,0,0,TAU,44);}
  for(const dx of [-1.30,1.30])column(dx,.84,.77,A,.24);break;
 case 'speed':
  for(let i=0;i<7;i++){const dx=-2.15+i*.72,ht=.61+.22*i;column(dx,ht,-.46,i%2?B:A,.24);column(dx,ht,.46,i%2?B:A,.24);T([dx,ht,-.46],[dx,ht,.46],.032,A,7);}
  T([-2.25,.19,.63],[2.26,.19,.63],.032,B,7);T([-2.25,.19,-.63],[2.26,.19,-.63],.032,B,7);break;
 case 'moon':
  dais(1.67);O(0,1.37,0,1.02,1.02,1.02,'#b7c8de',45);for(let i=0;i<11;i++){const t=i*2.399,dx=.86*cos(t),dy=.82*sin(t);O(dx,1.37+dy,.35+sqrt(Math.max(0,.70-dx*dx-dy*dy))*.3,.15,.15,.085,'#7d96b1',45);}
  O(-1.49,.95,.17,.35,.35,.35,B,49);R(0,.38,0,1.4,1.4,.04,A,7,0,PI/2);break;
 case 'binary':
  dais(1.74);O(-.70,1.34,.03,.50,.50,.50,A,50);O(.69,1.75,0,.60,.60,.60,B,50);
  R(-.70,1.34,.03,.81,.81,.042,A,7,0,.35);R(.69,1.75,0,.86,.86,.04,B,7,1.2,.35);T([-.70,.27,.03],[-.70,.86,.03],.052,C,49);T([.69,.27,0],[.69,1.15,0],.05,C,49);break;
 case 'gravity':
  dais(1.79);for(let i=0;i<5;i++){let r=1.45-i*.23;R(0,.38+i*.35,0,r,r,.045,i%2?A:K,i%2?7:39,0,PI/2,0,TAU,38);}
  O(0,1.80,0,.38,.38,.38,B,49);nodes(12,1.68,.30,B);break;
 case 'pulse':
  plinth(1.90,1.00,.12);const path=Array.from({length:39},(_,i)=>{let t=i/38;return P(-2.2+t*4.4,1.22+.67*sin(t*TAU*2)*sin(t*PI),0);});line(path,.09*s,K,39);line(path.map(v=>[v[0],v[1],v[2]+.05]),.033*s,A,7);
  for(let i=0;i<8;i++){let t=i/7,dx=-2.2+t*4.4;column(dx,1.22+.67*sin(t*TAU*2)*sin(t*PI),-.17,B,.14);}break;
 case 'nebula':
  dais(1.70);for(let i=0;i<15;i++){const t=i*2.399,r=.36+1.03*sqrt((i+.5)/15);O(r*cos(t),.49+.76*(i%4)/3,r*sin(t),.18+.09*rnd(i),.18+.14*rnd(i,1),.18+.08*rnd(i,2),i%2?A:B,49);T([r*cos(t),.28,r*sin(t)],[r*cos(t),.49+.76*(i%4)/3,r*sin(t)],.013,C,49);}
  moving([0,1.45,0],.31,'y',()=>holo(0,1.45,0,1.49,B,.6));nodes(8,1.55,.31,A);break;
 case 'horizon':
  dais(1.86);disk(0,1.57,0,1.30,A);O(0,1.57,-.005,.91,.91,.30,'#172339',39);R(0,1.57,.27,1.02,1.02,.035,B,7);for(let i=0;i<12;i++){let t=i*TAU/12;O(1.20*cos(t),1.57+1.20*sin(t),.08,.047,.047,.047,B,7);}break;
 case 'nova':
  dais(1.57);O(0,1.46,0,.62,.62,.62,A,50);for(let i=0;i<16;i++){const t=i*TAU/16,rad=1.30+.28*rnd(i),d=.25*sin(i*2);T([.60*cos(t),1.46+.60*sin(t),0],[rad*cos(t),1.46+rad*sin(t),d],.032,i%2?A:B,7);O(rad*cos(t),1.46+rad*sin(t),d,.065,.065,.065,A,7);}
  moving([0,1.46,0],.37,'y',()=>holo(0,1.46,0,1.43,B,1.05));break;
 case 'victory':
  dais(1.8);frame(0,2.64,-.25,1.46,B);CY(0,.28,.1,.38,.26,.20,C,49,24);CY(0,.48,.1,.12,.15,.48,A,49,20);CY(0,.96,.1,.22,.54,.57,A,49,28);
  for(const dx of [-.5,.5])R(dx,1.25,.1,.33,.32,.045,C,49);R(0,1.55,.1,.53,.53,.044,C,49,0,PI/2);for(let i=0;i<9;i++)Bx(-1.6+i*.4,2.49,-.07,.39,.16,.02,i%2?D:A,7);nodes(12,1.58,.3,A);break;
 }
 }
 // Regional horizon architecture continues the identity beyond the single
 // hero. Keep these pieces behind the cup or well outside the far bank,
 // so a ball-facing camera never treats them as obstacles.
 if(a.theme==='desert'){
  const cliff=(cx,cz,rx,rz,H,k)=>{
   const gy=ground(cx,cz)-.18,rows=9,n=24,pt=(i,j)=>{const t=i/rows,v=j/n*TAU,r=(1-.36*t+.09*sin(i*2.8+k))*(1+.12*sin(v*3+k)+.066*cos(v*5));return [cx+rx*r*cos(v),gy+H*t+.085*sin(v*3+k),cz+rz*r*sin(v)];};
   for(let i=0;i<rows;i++)for(let j=0;j<n;j++){const c2=tint(K,.75+.26*sin(i*1.8+k)**2+.12*i/rows);m.quad(pt(i,j),pt(i,j+1),pt(i+1,j+1),pt(i+1,j),c2,45);if(i===rows-1)m.tri(pt(i+1,j),pt(i+1,j+1),[cx,gy+H,cz],tint(K,1.08),45);}
  };
  const shift=2.1*sin(a.index*1.7),group=a.index%3;
  cliff(18.9+shift,-8.8,group===0?5.25:3.3+rnd(1)*1.3,3.0+1.0*rnd(1,5),4.7+2.7*rnd(1,2),seed);
  cliff(22.0,1.2+shift,group===1?7.0:4.8,4.1,group===1?4.3:6.7+1.2*rnd(2),seed+3);
  cliff(18.2-shift,10.4,group===2?3.0:4.6,3.4,group===2?7.5:4.1+1.6*rnd(3),seed+6);
  cliff(7.3+shift,-14.2,4.0+1.6*rnd(4),2.7,2.8+2.1*rnd(4,2),seed+7);
  cliff(-5.1+shift,-14.8,4.0+1.8*rnd(5),2.75,3.0+2.2*rnd(5,1),seed+8);
  // Local weathered shelf rocks give the vista a readable foreground/midground.
  for(let i=0;i<7;i++){const xx=12.7+i*.55,zz=-6.9+2.1*sin(i*.61+a.index);if(safe(xx,zz,1.2))stone(xx,ground(xx,zz),zz,.6+.4*rnd(i),tint(K,.86+.18*rnd(i,3)));}
 } else if(a.theme==='sunset'){
   // Boardwalk in continuous stilted sections, with actual small railing
   // posts, string lights, and layered coastal platform structure.
   let prev=null;for(let i=0;i<=28;i++){const q=56+18.0*i,[xx,zz]=bank(q,-1,4.35+.46*sin(i*.31+a.index*.4));if(prev){
    const dx=xx-prev[0],dz=zz-prev[1],angle=Math.atan2(dz,dx),mid=[(xx+prev[0])/2,(zz+prev[1])/2],len=Math.hypot(dx,dz);
    box(mid[0],-.24,mid[1],len+.035,.12,.84,W,47,angle);
    if(i%2===0){for(const sign of [-1,1]){const u=xx-sign*sin(angle)*.39,v=zz+sign*cos(angle)*.39;tube([u,-.35,v],[u,.32,v],.027,W,47,6);}}
    const v1=[prev[0],.30,prev[1]-.42],v2=[xx,.30,zz-.42];tube(v1,v2,.024,C,47,6);
    if(i%4===0)post(xx,-.12,zz-.35,.66,i%8===0?A:B);
   }prev=[xx,zz];}
   // The end of the promenade opens on a theatrical seaside pavilion silhouette.
   for(let i=0;i<4;i++){const xx=15.5+i*.91,zz=2.4+2.0*sin(i*.64+a.index*.2);
    if(!safe(xx,zz,.78))continue;box(xx,-.22,zz,.78,.16,.85,W,47);for(const u of [-.31,.31])tube([xx+u,-.18,zz],[xx+u,1.33,zz],.038,W,47);
    for(let j=0;j<6;j++)box(xx-.33+j*.132,1.31,zz,.14,.10,.83,j%2?A:C,50);post(xx,-.12,zz+.52,.71,B);
   }
 } else if(night){
   // An original, low motorsport skyline; silhouettes and emissive slits
   // provide depth without overwhelming the subtle groove/shot feedback.
   const skyline=(xx,zz,w,d,h,k)=>{const gy=ground(xx,zz);box(xx,gy,zz,w+.20,.22,d+.20,D,39);
    box(xx,gy+.22,zz,w,h,d,K,39);box(xx,gy+h+.22,zz,w+.10,.10,d+.10,D,39);
    // Fascia, recessed glazing and risers are visible on the tee-facing
    // elevation as well as the overview-facing elevation.
    const glow=k%2?A:B;
    for(const side of [-1,1]){
      for(let j=0;j<3;j++)box(xx-w*.32+j*w*.32,gy+.33,zz+side*d*.503,.047,h*.70,.023,glow,7);
      box(xx,gy+h-.10,zz+side*d*.51,w*.88,.042,.025,glow,7);
      for(let j=0;j<3;j++){const v=zz-d*.31+j*d*.31;box(xx+side*(w*.5+.014),gy+.45,v,.028,h*.60,.17,'#192c48',39);
       box(xx+side*(w*.5+.034),gy+.56,v,.019,h*.50,.035,glow,7);}
      box(xx+side*(w*.50+.022),gy+h-.12,zz,.030,.05,d*.87,glow,7);
    }
    box(xx,gy+h+.30,zz,w*.67,.22,d*.67,D,39);
    if(k%3===0){tube([xx,gy+h+.49,zz],[xx,gy+h+.98,zz],.028,C,49);orb(xx,gy+h+.98,zz,.066,.066,.066,glow,7,8,5);}
    };
   for(let i=0;i<6;i++){const xx=17.1+1.45*(i%2)+1.9*sin(i*.4+a.index),zz=-8.8+i*3.55,H=2.1+2.2*rnd(i,17);skyline(xx,zz,1.34+1.1*rnd(i,3),1.35,H,i);}
   for(let i=0;i<6;i++){const xx=-10.9+i*4.2,zz=-13.4-.75*sin(i+a.index);skyline(xx,zz,1.4,.94,1.5+1.35*rnd(i,9),i+1);}
 } else if(a.theme==='lagoon'){
   // Break up the repeated distant-island silhouettes with irregular reef
   // outcrops and low stone groups; leave the clear water visible.
   for(let i=0;i<8;i++){const t=i*2.399+a.index*.13,xx=16.9+1.3*cos(t),zz=-7.6+2.7*sin(t);if(safe(xx,zz,.90)){stone(xx,-.29,zz,.52+.34*rnd(i),tint(K,.87+.16*rnd(i,1)));if(i%3===0)coral(xx,-.18,zz,.62+rnd(i,2)*.26,i);}}
 }
 // A counterpoint on the near bank, intentionally smaller. Art continues
 // through the cup rather than ending in a single large distant sculpture.
 const [xx,zz]=bank(472+(a.index%3)*16,1,3.05);
 if(safe(xx,zz,1.35)){
  pad(xx,zz,1.22,.74,a.bed,37);
  const yy=ground(xx,zz);
  if(night){
   for(let i=0;i<3;i++){const u=xx+(i-1)*.42;box(u,yy,zz,.29,.30+.13*i,.29,D,39);box(u,yy+.30+.13*i,zz,.23,.055,.23,i===1?B:A,7);}
  }else if(a.theme==='lagoon'){
   for(let i=0;i<4;i++){const u=xx+(i-1.5)*.53;coral(u,yy+.03,zz,.47+.11*(i%2),i);shell(u,yy+.025,zz+.25,.35,i%2?A:C,i);}
  }else if(a.theme==='desert'){
   for(let i=0;i<4;i++)stoneStack(xx+(i-1.5)*.52,yy,zz+.11*sin(i),.33+.11*(i%2),i);
  }else{parasol(xx-.52,yy,zz,.61,0);lounger(xx+.50,yy,zz,.61);}
 }
 return true;
}
// Transform pre-authored scenic geometry into a bounded dynamic batch.
 // Orbiting baskets translate without tilting. Normal rotation is correct,
 // and reduced motion is exactly the authored pose. No game state is used.
 function poseMotion(parts,seconds){
  const out=[];
  for(const part of parts||[]){
   const {data,pivot,center,axis,rate}=part,[px,py,pz]=pivot,t=seconds*rate,c=cos(t),s=sin(t);
   const rotate=(x,y,z)=>axis==='y'?[x*c-z*s,y,x*s+z*c]:[x*c-y*s,x*s+y*c,z];
   let shift=null;if(center){const q=rotate(center[0]-px,center[1]-py,center[2]-pz);shift=[q[0]+px-center[0],q[1]+py-center[1],q[2]+pz-center[2]];}
   for(let i=0;i<data.length;i+=10){
    let a,b;if(shift){a=[data[i]+shift[0],data[i+1]+shift[1],data[i+2]+shift[2]];b=[data[i+3],data[i+4],data[i+5]];}
    else{const q=rotate(data[i]-px,data[i+1]-py,data[i+2]-pz);a=[q[0]+px,q[1]+py,q[2]+pz];b=rotate(data[i+3],data[i+4],data[i+5]);}
    out.push(...a,...b,data[i+6],data[i+7],data[i+8],data[i+9]);
   }
  }return out;
 }
 function paintMotion(m,parts,world,now,paused=false){
  if(!parts?.length)return;
  const reduced=root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if(!paused&&Number.isFinite(world.scenicLast))world.scenicTime+=(Math.min(100,Math.max(0,now-world.scenicLast)))/1000;
  world.scenicLast=now;
  const tick=reduced?0:Math.floor((world.scenicTime||0)*24);
  if(tick!==world.scenicTick){world.scenicTick=tick;world.scenicPose=poseMotion(parts,tick/24);}
  for(const v of world.scenicPose||[])m.data.push(v);
 }
 const api={profiles,profile,palette,scenery,poseMotion,paintMotion};
root.PuttTourArt=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);

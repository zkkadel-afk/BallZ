// Marker scenery lives beyond the far bank. Reserve the full footprint on bends.
globalThis.cloverFront=function(m,c,{X,Z,S=.037,tint}){
 const tau=2*Math.PI,sin=Math.sin,cos=Math.cos,ground=-.36;
 const ivory='#fff2cf',brass='#f2b843',oak='#754429',pine='#185840',berry='#c64232',slate='#435264';
 const edge=(u,r)=>{
   let z=Infinity;
   for(let i=Math.floor(u-r/S);i<=Math.ceil(u+r/S);i++)z=Math.min(z,Z(c.lane(i).lo));
   return z-.95;
 };
 const rod=(a,b,r,col,mat=0)=>m.beam(a,b,r,col,mat,6);
 const bulge=(x,y,z,r,h,d,col,n=12)=>m.smoothSphere(x,y,z,r,h,d,col,50,Math.max(n,12),8);
 const stone=(x,y,z,w,h,d,col,rot=0)=>m.box(x,y,z,w,h,d,col,24,rot);
 function gable(x,y,z,w,d,h,col){
   for(const k of [-1,1]){
     const a=[x-w,y,z+k*d],b=[x+w,y,z+k*d],t=[x,y+h,z+k*d];
     m.tri(a,b,t,col);rod(a,t,.07,ivory);rod(b,t,.07,ivory);
     m.quad([x,y+h,z-d],[x,y+h,z+d],[x+w*k,y,z+d],[x+w*k,y,z-d],slate,22);
   }
   rod([x,y+h,z-d],[x,y+h,z+d],.085,brass);
 }
 switch(c.clover){
 case 1:{
   // A dawn balloon regatta with alternating, stitched silk gores.
   for(const [x,y,z,s,col] of [[3,5.7,-8,1.18,berry],[14,7,-5,.75,pine],[17,5,6,.46,brass]]){
     const profile=[[.27,-1.75],[.42,-1.38],[.69,-.98],[1.00,-.62],[1.20,-.26],[1.31,.14],[1.23,.53],[1.02,.88],[.71,1.16],[.37,1.32],[.001,1.39]],N=32;
     const point=(i,j)=>[x+s*profile[i][0]*cos(j*tau/N),y+s*profile[i][1],z+s*profile[i][0]*sin(j*tau/N)];
     const vert=(i,j)=>{const k=Math.max(0,i-1),l=Math.min(profile.length-1,i+1),r=profile[l][0]-profile[k][0],h=profile[l][1]-profile[k][1],len=Math.hypot(r,h)||1;return {p:point(i,j),n:[h*cos(j*tau/N)/len,-r/len,h*sin(j*tau/N)/len]}};
     for(let j=0;j<N;j++){
       for(let i=0;i<profile.length-1;i++){
         const a=vert(i,j),b=vert(i+1,j),q=vert(i+1,j+1),d=vert(i,j+1),silk=i<2?brass:Math.floor(j/2)%2?ivory:col;
         m.smoothTri(a,b,q,silk,50);m.smoothTri(a,q,d,silk,50);
       }
       if(j%4===0)rod(point(0,j),[x+.21*s*cos(j*tau/N),y-2.31*s,z+.21*s*sin(j*tau/N)],.018*s,oak);
     }
     m.cyl(x,y-1.8*s,z,.295*s,.295*s,.06*s,brass,49,24);
     m.box(x,y-2.72*s,z,.55*s,.46*s,.55*s,oak,2);
     m.box(x,y-2.32*s,z,.59*s,.065*s,.59*s,brass);
   }
   break;
 }
 case 2:{
   // Blossom oak and a hanging plank swing.
   const x=X(302),z=edge(302,3.5)-2.35;
   m.cyl(x,ground,z,.65,.34,3.0,oak,47,12);
   const colors=['#c66a72','#ed8d9d','#f5abb4','#f9c9ca','#ffe0d1'];
   for(let i=0;i<10;i++){
     const a=tau*i/10,r=1.55+.42*cos(i*2.5),tip=[x+r*cos(a),3.26+.65*sin(a*3),z+r*.70*sin(a)];
     rod([x,1.25,z],tip,.18,oak,47);
     rod(tip,[tip[0]+.72*cos(a),tip[1]+.34,tip[2]+.55*sin(a)],.09,oak,47);
     for(let j=0;j<5;j++){
       const t=j*2.399+i,rr=.28+.16*j,xx=tip[0]+rr*cos(t),yy=tip[1]+.17+.32*sin(j*2.1+i),zz=tip[2]+rr*sin(t)*.77;
       m.smoothSphere(xx,yy,zz,.73,.52+.10*sin(j+i)**2,.68,colors[(i+j)%4],51,12,7);
       for(let k=0;k<3;k++){const v=t+k*2.399,xp=xx+.49*cos(v),yp=yy+.32+.10*sin(k),zp=zz+.40*sin(v);m.smoothSphere(xp,yp,zp,.19,.12,.19,colors[(i+j+k+2)%5],51,8,4);}
     }
   }
   for(let i=0;i<5;i++){const t=i*tau/5;m.smoothSphere(x+.72*cos(t),4.40+.18*sin(t*3),z+.6*sin(t),.85,.68,.74,colors[(i+2)%4],51,14,8);}
   rod([x,2,z],[x+2.4,2.56,z+.72],.13,oak,2);
   for(const a of [1.11,1.94])rod([x+a,2+.56*a/2.4,z+.3*a],[x+a,.46,z+.58],.021,ivory);
   m.box(x+1.52,.39,z+.58,1.08,.095,.41,brass,2);
   for(let j=-6;j<=6;j++)m.plant(x+j*.46,ground+.02,z+1.32+.36*cos(j),.78,.65,7);
   break;
 }
 case 3:{
   // Duck family on the millrace and little cattails.
   for(let i=0;i<4;i++){
     const z=-6.4-i*.67,x=1+.75*sin((z-8)*.43)+.18*sin(z*.16),s=i?.58:1;
     m.ring(x,-.301,z,.30*s,.33*s,'#b6e4cf',0,16);
     bulge(x,-.24,z,.19*s,.15*s,.30*s,i?'#e6b24e':'#936141');
     bulge(x,-.24+.23*s,z+.18*s,.145*s,.15*s,.14*s,i?brass:pine);
     m.box(x,-.24+.18*s,z+.35*s,.15*s,.05*s,.12*s,'#f57c26');
     for(const sign of [-1,1]){
       const a=x+.95*sign,b=z-.09*i;
       rod([a,ground,b],[a+.09,.4,b],.024,pine);
       m.cyl(a+.09,.36,b,.05,.05,.27,oak,0,6);
     }
   }
   break;
 }
 case 4:{
   // Tiered stone calendar and gilt solar disc.
   const x=X(344),z=edge(344,5)-1.2;
   for(let i=-2;i<=2;i++){
     const a=i*1.94,h=3.85-.88*Math.abs(i),b=z-.22*(4-i*i);
     for(const k of [-1,1]){
       const u=x+a+k*.61;
       stone(u,ground,b,.6,h,.85,'#9a9b87',.08*i);
       stone(u,h-.85,b,.67,.18,.9,'#b7ad8e');
       m.box(u,h*.4,b+.43,.07,.42,.055,brass);
     }
     stone(x+a,h+ground,b,1.91,.46,1,'#b7b9a5');
     m.box(x+a,h+.1,b,1.93,.084,1.02,'#728749',8);
   }
   const p=a=>[x+.68*cos(a),2.58,z-.88+.68*sin(a)];
   for(let j=0;j<24;j++)rod(p(tau*j/24),p(tau*(j+1)/24),.058,brass);
   for(let j=0;j<4;j++)rod([x,2.58,z-.88],p(tau*j/4),.033,brass);
   bulge(x,2.58,z-.88,.26,.26,.14,brass);
   break;
 }
 case 5:{
   // Twin cable cars ascend from the valley to a ridge.
   const z=edge(320,8.3)-1.7;
   for(const x of [-7,7]){
     const top=5.5+.21*x;
     for(const s of [-1,1])rod([x,ground,z+s*.85],[x,top,z+s*.24],.12,slate,25);
     m.box(x,top,z,.31,.21,2.86,slate,25);
   }
   for(const sign of [-1,1]){
     const b=z+sign*1.04;
     rod([-7,4.23,b],[7,7.17,b],.032,slate);
     if(globalThis.motionFront)continue;
     const x=sign*2.75,y=5.7+.21*x;
     rod([x,y,b],[x,y-.63,b],.075,slate);
     m.box(x,y-1.97,b,1.96,1.42,1.08,sign<0?berry:brass);
     m.box(x,y-.59,b,2.1,.12,1.23,ivory);
     for(const k of [-1,1]){
       for(let i=-1;i<=1;i++)m.box(x+.58*i,y-1.4,b+k*.545,.49,.68,.026,'#32596b');
       m.box(x+.99*k,y-1.4,b,.027,.68,.86,'#49738a');
     }
   }
   break;
 }
 case 6:{
   const x=X(372),z=edge(372,5.4)-2.45;
   m.box(x,ground,z,4,2.95,3.26,'#aa3729',2);
   gable(x,2.59,z,2.22,1.85,1.51,berry);
   for(let i=-5;i<=5;i++)m.box(x+i*.37,ground,z+1.65,.043,2.92,.04,'#782c26');
   for(const i of [-1,1]){
     m.box(x+i*.59,ground,z+1.69,1.16,2.39,.13,berry,2);
     for(const j of [-1,1])rod([x+i*.59-.49,1+j,z+1.78],[x+i*.59+.49,1-j,z+1.78],.053,ivory);
     m.box(x+i*1.22,ground,z+1.75,.12,2.54,.15,ivory);
   }
   m.box(x,2.06,z+1.75,2.56,.14,.15,ivory);
   m.cyl(x+3,ground,z,.86,.86,4.21,'#a5b5ac',25);
   for(let j=1;j<=5;j++)m.cyl(x+3,j*.7,z,.88,.88,.06,slate,25);
   m.cyl(x+3,3.85,z,1,.1,.8,slate,22);
   for(let i=0;i<3;i++){
     const a=x-2.7-i*.98;
     m.box(a,ground,z+1.46,.92,.51,.82,'#b78352',2);
     for(let j=0;j<6;j++)bulge(a+.26*(j%3-1),.18,z+1.32+.28*(j%2),.136,.143,.136,i===1?brass:berry);
   }
   break;
 }
 case 7:{
   const x=X(315),z=edge(315,2.5)-1.96;
   for(let j=0;j<5;j++)for(let i=0;i<16;i++){
     const a=(i+(j%2)*.5)*tau/16;
     stone(x+1.28*cos(a),ground+j*.305,z+1.28*sin(a),.51,.293,.39,j===4?'#ede5c6':'#a5a492',a+Math.PI/2);
   }
   m.disc(x,.92,z,1.2,'#205d60',4);
   for(const k of [-1,1])m.box(x+k*1.29,ground,z,.26,3.93,.26,oak,2);
   gable(x,3.3,z,1.95,1.62,1.12,pine);
   rod([x-1.75,2.46,z],[x+1.7,2.46,z],.14,oak,2);
   for(let i=-3;i<=3;i++)rod([x+i*.11,2.46,z],[x+i*.11+.085,2.46,z],.21,'#c69256');
   rod([x,2.46,z+.15],[x,1.77,z+.15],.034,ivory);
   m.cyl(x,1.37,z+.15,.23,.3,.43,brass,25);
   for(let i=0;i<18;i++)bulge(x+1.62*cos(i),1.28+i*.16,z+1.62*sin(i),.09,.099,.039,brass,6);
   break;
 }
 case 8:{
   // Paired quatrefoil standards flank the loop.
   for(const u of [205,436]){
     const x=X(u),z=edge(u,1.7)-.62;
     m.cyl(x,ground,z,.14,.085,3.7,oak,2);
     for(let i=0;i<4;i++){
       const a=i*tau/4+Math.PI/4;
       bulge(x+.66*cos(a),3.5+.66*sin(a),z,.62,.62,.17,brass,12);
       bulge(x+.66*cos(a),3.5+.66*sin(a),z+.06,.55,.55,.18,i%2?'#3f9451':pine,12);
     }
     bulge(x,3.5,z+.21,.21,.21,.12,ivory);
     for(let i=0;i<4;i++)m.cyl(x,.6+i*.54,z,.16,.16,.1,brass);
   }
   break;
 }
 case 9:{
   const x=X(408),z=edge(408,4.6)-2.72,fur='#cd5930';
   m.smoothSphere(x,ground,z,4.52,2.8,2.13,'#698447',8,30,16);
   const p=a=>[x+1.21*cos(a),ground+1.42*sin(a),z+2.16];
   for(let i=0;i<14;i++){
     const a=p(i*Math.PI/14),b=p((i+1)*Math.PI/14);
     m.tri([x,ground,z+2.16],a,b,'#202728');rod(a,b,.16,'#988773',24);
   }
   // A curled fox atop the den.
   bulge(x,2.5,z,1.18,.6,.77,fur,12);
   bulge(x-.72,3.02,z+.44,.69,.57,.59,fur,10);
   for(const k of [-1,1]){
     const a=x-.72+.37*k;
     m.cyl(a,3.29,z+.44,.31,0,.74,fur,0,4);
     m.cyl(a,3.77,z+.44,.118,0,.266,'#3b302a',0,4);
     bulge(a,3.09,z+.93,.065,.082,.064,'#29252b');
     bulge(a-k*.19,2.84,z+.92,.26,.18,.19,ivory);
   }
   bulge(x-.72,2.94,z+1.13,.1,.083,.07,'#29252b');
   bulge(x+.64,2.37,z+.63,.87,.32,.35,fur,10);
   bulge(x-.12,2.37,z+.73,.38,.26,.29,ivory);
   break;
 }
 }
};

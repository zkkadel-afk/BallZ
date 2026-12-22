// Scenic geometry is intentionally separate from the playable course mesh.
globalThis.summitVista=function(m,c,{X,Z,S,tint}){
 const tau=Math.PI*2,{sin,cos}=Math;
 const timber='#744127',iron='#253c42',gold='#f2b43c',lit='#ffde8e',linen='#fff2d8',red='#bf352a';
 const blob=(x,y,z,a,b,d,col,mat=0,n=8)=>m.sphere(x,y,z,a,b,d,col,mat,n,5,true);
 const rod=(a,b,r,col=timber,mat=2)=>m.beam(a,b,r,col,mat,6);
 const pennant=(x,y,z,s,col)=>{
   rod([x,y,z],[x,y+1.5*s,z],s*.027,iron,25);
   m.tri([x,y+1.46*s,z],[x,y+.95*s,z],[x+.38*s,y+1.21*s,z+1.2*s],col,7);
   blob(x,y+1.53*s,z,s*.07,s*.07,s*.07,gold,25,5);
 };
 // Open gables, painted shutters, deep eaves. Local front faces the tee.
 function chalet(x,y,z,s,paint,roof,snow){
   const pt=(a,b,d)=>[x+a*s,y+b*s,z+d*s];
   const box=(a,b,d,w,h,l,col,mat=0)=>m.box(...pt(a,b,d),w*s,h*s,l*s,col,mat);
   box(0,0,0,2,.37,2.4,'#c0ac99',24);
   box(0,.35,0,1.95,1.25,2.32,paint);
   for(const sign of [-1,1]){
     m.tri(pt(sign,1.55,-1.16),pt(sign,1.55,1.16),pt(sign,2.44,0),timber,2);
     box(sign,.28,0,.12,.12,2.48,timber,2);
     box(sign,1.48,0,.14,.14,2.53,timber,2);
     box(0,1.4,sign*1.17,2.05,.14,.14,timber,2);
     const A=pt(-1.3,2.52,0),B=pt(1.3,2.52,0),C=pt(1.3,1.38,sign*1.55),D=pt(-1.3,1.38,sign*1.55);
     m.quad(A,B,C,D,snow?'#dce5e5':roof,snow?45:22,[0,.81,sign*.59]);
     rod(A,D,.09*s,roof,0);rod(C,D,.09*s,roof,0);
     for(const k of [-1,1]){
       box(sign,.34,k*1.12,.14,1.2,.14,timber,2);
       box(sign,.7,k*.55,.08,.58,.48,iron);
       box(sign*1.048,.76,k*.55,.035,.46,.38,lit,7);
       box(sign*1.08,.76,k*.55,.04,.46,.04,timber);
       box(sign*1.045,.61,k*.55,.15,.09,.67,roof);
       box(k*.48,.6,sign*1.19,.39,.62,.09,iron);
       box(k*.48,.66,sign*1.24,.29,.50,.04,lit,7);
     }
     box(sign*1.02,1.75,0,.07,.36,.33,lit,7);
   }
   box(.56,1.8,.47,.26,.95,.28,'#ae8068',24);box(.56,2.7,.47,.35,.1,.35,roof);
 }
 if(c.showcase===5){
   // Sculpted, layered alpine ridges with a wind-carved irregular snow line.
   // These distant silhouettes never change the playable elevated track.
   function mountain(x,z,r,h,seed){
     const sides=42,levels=9;
     const sample=(i,k)=>{
       const a=tau*i/sides,t=k/levels;
       const ridge=.86+.12*sin(5*a+seed)+.065*sin(11*a+seed*1.9)+.024*sin(21*a);
       const belly=(1-t)**(.85+.19*sin(a*3+seed))*(1+.12*sin(t*8+a*3+seed));
       const radius=r*belly*ridge;
       const rise=t===0?0:t===1?1:t+.028*sin(a*7+seed)*sin(t*Math.PI)+.018*sin(a*13-t*10)*sin(t*Math.PI);
       return [x+radius*cos(a)+h*.15*sin(seed*2.1)*t+r*.10*sin(t*Math.PI*1.3+seed)*t,-.4+h*rise,z+radius*sin(a)+r*.19*t+r*.11*sin(seed)*t];
     };
     const snowline=a=>.65+.075*sin(3*a+seed)+.052*sin(8*a+seed*1.4)+.025*sin(17*a);
     for(let i=0;i<sides;i++)for(let k=0;k<levels;k++){
       const a=tau*(i+.5)/sides,t=(k+.5)/levels,snow=t>snowline(a),shade=.91+.09*sin(a*5+seed)+.055*sin(i*3.8+k*5);
       const col=tint(snow?'#e1e7e7':t>.46?'#859196':t>.22?'#727f74':'#667e65',shade);
       const A=sample(i,k),B=sample(i,k+1),C=sample(i+1,k+1),D=sample(i+1,k);
       m.tri(A,B,D,col,53);if(k<levels-1)m.tri(B,C,D,col,53);
     }
   }
   for(let i=0;i<5;i++)mountain(30+4*cos(i*2),-21+i*11,9.2+2.4*cos(i*1.7)**2,11+8*sin(i*1.9+.42)**2,i);
   mountain(-7,-26,10,13,6);mountain(-25,0,9,11,7);
   for(const [u,v,s,col] of [[750,72,1.4,red],[715,187,1,iron],[761,295,1.22,red],[413,-94,1.28,red],[220,-108,.92,iron],[315,512,1.04,red]]){
     chalet(X(u),-.33,Z(v),s,linen,col,true);
   }
   for(let j=0;j<15;j++){
     const u=X(679+16*sin(j*9)**2),v=Z(-50+j*36),h=1.6+1.25*cos(j*2.26)**2;
     if(m.photographic)m.plant(u,-.35,v,h*.95,h*1.52,0,.89);
     else{m.cyl(u,-.35,v,.11,.06,h,timber,2,6);
     for(let k=0;k<3;k++)m.cyl(u,h*(.07+k*.21),v,h*(.28-k*.046),.01,h*.55,k===2?'#487854':'#235348',12,12);}
   }
   const x=X(290),z=Z(210);
   const shore=(i,r,h)=>[x+S*101*r*cos(tau*i/34),h,z+S*(30+5*cos(i*3*tau/34))*r*sin(tau*i/34)];
   for(let i=0;i<34;i++){
     m.tri([x,-.277,z],shore(i+1,1,-.277),shore(i,1,-.277),'#158a95',4,[0,1,0]);
     m.quad(shore(i,1,-.277),shore(i+1,1,-.277),shore(i+1,1.08,-.312),shore(i,1.08,-.312),'#ddc9a0',3,[0,1,0]);
     if(i%4===0)blob(...shore(i,1,-.29),.16,.13,.105,'#85918a',10,6);
   }
   // Little moored rowboat with two benches and crossed oars.
   blob(x,-.25,z,.64,.17,.245,red,0,10);
   m.disc(x,-.11,z,.46,'#643922',0,14,.43);
   for(const s of [-1,1]){
     m.box(x+s*.19,-.098,z,.10,.032,.4,'#d19353');
     rod([x+s*.46,-.24,z-.51],[x-s*.26,.04,z+.23],.016,'#eecf96');
   }
 }
 if(c.showcase===11){
   const x=X(300),z=Z(210),p=(r,a,h)=>[x+r*cos(a),h,z+r*sin(a)];
   // Twisting buttress roots on the island. Above the route, limbs open into a crown.
   m.cyl(x,-.36,z,1,.58,1.21,timber,2,12);
   rod([x,.45,z],[x+.19,2.55,z-.09],.57,timber);
   rod([x+.19,2.25,z-.09],[x-.1,5.53,z+.07],.48,'#804829');
   for(let j=0;j<9;j++){
     const a=tau*j/9;
     rod(p(.96,a,.08),p(.43,a+.28,1.41),.17,'#683b24');
     const v=p(1.68,a,5.45+.4*cos(j));
     rod(p(.23,a,4.85),v,.25,timber);
     rod(v,p(2.8,a+.32,6.22),.16,timber);
     const leaf=['#548830','#639b35','#81ad42'][j%3];
     const outer=p(2.68,a+.12,6.35+.38*cos(2*a)),inner=p(1.32,a+.36,7.15+.42*sin(3*a));
     // Sculpted, interlocking crown masses with dense micro foliage.
     // Analytic normals read cleanly from both the tee and the aerial intro.
     for(const [center,w,h,shade] of [[outer,1.38,.98,.91],[inner,1.47,1.10,1.05]]){
       const green=['#507537','#64853d','#587e34','#6c8c3d'];
       m.leafMass(...center,w,h,w*.90,tint(green[j%4],shade),j*2.2,17,10);
       for(let k=0;k<3;k++){
         const az=a+k*2.399,offset=.58+.12*sin(k*3.33+j);
         const v=[center[0]+cos(az)*offset,center[1]+.43+.30*sin(k*1.7+j),center[2]+sin(az)*offset];
         m.leafMass(...v,w*.58,h*.64,w*.57,tint(green[(k+j+1)%4],shade),j*1.8+k,12,8);
       }

     }

   }
   m.cyl(x,2.28,z,1.02,1.05,.14,timber,2,12);
   chalet(x,2.42,z,.56,'#c0dcbe','#106765',false);
   for(let i=0;i<12;i++){
     const a=tau*i/12,b=tau*(i+1)/12;
     rod(p(.99,a,2.40),p(.99,a,2.84),.033,timber);
     if(i!==6)rod(p(.99,a,2.84),p(.99,b,2.84),.032,timber);
     if(i%2===0)rod(p(.48,a,1.48),p(.95,a,2.3),.07,timber);
   }
   for(const sign of [-1,1])rod([x-1,.12,z+sign*.18],[x-.93,2.44,z+sign*.18],.034,'#cea370');
   for(let i=0;i<10;i++)rod([x-1+i*.007,.25+.223*i,z-.19],[x-1+i*.007,.25+.223*i,z+.19],.033,'#edb85d');
   for(const sign of [-1,1])for(let i=0;i<6;i++){
     const u=X(54+104*i),v=Z(sign<0?-25-12*sin(i):450+12*sin(i)),h=1.3+.48*sin(i*3.2+sign);
     if(m.photographic)m.plant(u,-.36,v,2.75,(h+.65)*1.55,1,.92+.04*sin(i*2.6));
     else{
       m.cyl(u,-.36,v,.16,.085,h+.65,timber,2,7);
       blob(u,h+.53,v,1.26,1.17,1.2,i%3?'#5a9233':'#8caa36',12);
     }
     for(let k=0;k<3;k++)blob(u+.80*cos(1.5*k),h+.38*sin(k),v+.80*sin(1.5*k),.10,.10,.10,k%2?red:'#f8aa20',0,5);
   }
 }
 if(c.showcase===13){
   const x=X(894),z=Z(130),stone='#c9bf9e',slate='#233f63';
   m.cyl(x,-.4,z,8.15,4.85,3.78,'#92856e',10,16);
   m.cyl(x,3.32,z,4.9,4.76,.23,'#76a24b',8,16);
   function tower(u,v,r,h,flag){
     const y=3.47;
     m.cyl(u,y,v,r*1.1,r,h,stone,24,14);
     m.cyl(u,y+h-.32,v,r,r*1.17,.32,'#e1d1ab',24,14);
     m.cyl(u,y+h,v,r*1.24,r*.66,r*.78,slate,22,14);
     m.cyl(u,y+h+r*.78,v,r*.70,.052,r*1.63,'#315679',22,14);
     for(let i=0;i<9;i++){
       const a=i*tau/9;
       m.box(u+r*1.04*cos(a),y+h-1.32,v+r*1.04*sin(a),.09,.72,r*.24,iron,0,a);
       if(i%3===1)m.box(u+(r*1.04+.043)*cos(a),y+h-1.24,v+(r*1.04+.043)*sin(a),.04,.54,r*.15,lit,7,a);
     }
     if(flag)pennant(u,y+h+r*2.38,v,1.08,red);
   }
   for(const sign of [-1,1]){
     m.box(x,3.48,z+sign*2.98,5.4,2.1,.46,stone,24);
     m.box(x+sign*2.68,3.48,z,.46,2.1,6,stone,24);
     for(let i=-4;i<=4;i++){
       m.box(x+sign*2.68,5.58,z+i*.68,.5,.4,.39,stone,24);
       m.box(x+i*.61,5.58,z+sign*2.98,.34,.4,.5,stone,24);
     }
     for(const s of [-1,1])tower(x+sign*2.68,z+s*2.98,.88,3.52+sign*.48,s===sign);
   }
   m.box(x,3.48,z,3.54,4.7,3.83,stone,24);
   tower(x+.52,z-.21,1.45,6.54,true);
   tower(x-1.4,z+1.24,.74,5.21,false);
   m.box(x-2.95,3.49,z,.12,1.7,1.13,timber,2);
   for(const s of [-1,1]){
     m.box(x-2.93,4.05,z+1.52*s,.07,1.53,.54,red);
     m.box(x-2.98,4.38,z+1.52*s,.06,.7,.14,gold);
     m.box(x-2.98,4.73,z+1.52*s,.06,.14,.5,gold);
   }
 }
};

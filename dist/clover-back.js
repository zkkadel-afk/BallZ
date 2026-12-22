// Clover Hills · the return journey. Built in local coordinates facing the tee.
// The final transform fits each landmark beyond the actual rail envelope.
globalThis.cloverBack=function(m,c,{X,Z,S,tint}){
  const hole=c.clover;
  if(!(hole>=10&&hole<=18))return;
  const first=m.data.length, tau=2*Math.PI;
  const oak='#77422b',dark='#352b2a',cream='#fff0c6',gold='#efac32',red='#ae3f31',
    blue='#28617a',moss='#547736',slate='#687478',brick='#b48161',sun='#fff690';
  const box=(...args)=>m.box(...args), cyl=(...args)=>m.cyl(...args);
  const blob=(x,y,z,a,b,d,color,n=12,k=8)=>m.smoothSphere(x,y,z,a,b,d,color,50,Math.max(12,n),Math.max(7,k));
  const rod=(a,b,r,col,mat=0)=>m.beam(a,b,r,col,mat,7);
  const rock=(x,y,z,a,b,d,col)=>m.sphere(x,y,z,a,b,d,col,45,12,7,true);
  const lamp=(x,y,z,r)=>{m.sphere(x,y,z,r,r,r,sun,7,6,4);cyl(x,y+r*.82,z,r*.6,r*.4,r*.55,dark,0,6)};
  function door(x,y,z,r,col){
    box(x,y,z,r*2,r,.06,col);
    for(let i=0;i<12;i++){
      const p=j=>[x+r*Math.cos(j*Math.PI/12),y+r+r*Math.sin(j*Math.PI/12),z+.03];
      m.tri([x,y+r,z+.03],p(i),p(i+1),col);
    }
  }
  function arch(x,y,z,r,thick,col){
    const p=(i,R)=>[x+R*Math.cos(i*Math.PI/14),y+R*Math.sin(i*Math.PI/14),z];
    for(let j=0;j<14;j++)m.quad(p(j,r),p(j,r+thick),p(j+1,r+thick),p(j+1,r),tint(col,j%2?.93:1),24);
  }
  function pond(rx,rz){
    m.disc(0,.035,0,rx+.12,'#bda67f',3,32,rz/rx);
    m.disc(0,.053,0,rx,'#379d9f',4,32,rz/rx);
    for(let i=0;i<12;i++)m.rect(Math.sin(i*23)*rx*.62,.06,Math.cos(i*1.2)*rz*.65,.19+.08*(i%4),.028,'#b4ece8');
  }
  switch(hole){
    case 10:{ // A giant coiled straw hive on a trestle.
      for(const x of [-.87,.87])for(const z of [-.6,.6])box(x,-.03,z,.19,.67,.19,oak,2);
      box(0,.6,0,2.5,.22,2.3,oak,2);
      for(let i=0;i<10;i++){
        const r=1.08*Math.sqrt(1-(i/10)**2),y=.82+i*.245;
        cyl(0,y,0,r*.9,r,.09,'#b66824',0,18);
        cyl(0,y+.09,0,r,r*.96,.16,i%2?gold:'#f4bd47',0,18);
      }
      cyl(0,3.27,0,.4,.11,.17,gold);
      door(0,.84,1.09,.24,dark);box(0,.82,1.24,.72,.075,.46,oak,2);
      break;
    }
    case 11:{
      cyl(0,0,0,.76,.41,2.65,oak,2,9);
      for(const s of [-1,1]){
        rod([0,1.3,0],[1.68*s,3.4,-.25],.35,oak,2);
        rod([1.28*s,2.91,-.26],[2.48*s,3.44,.07],.16,oak,2);
        rod([0,.62,0],[1.27*s,.02,.37],.22,oak,2);
      }
      for(let j=-2;j<=2;j++)blob(j*1.08,5.38-.31*j*j,-.41,1.41,1.27,1.35,['#48772d','#729936','#91ad3d','#6b9536','#3d6e3b'][j+2],10,6);
      box(-.55,2.18,.72,2.35,.15,1.6,oak,2);
      box(-.55,2.33,.7,1.57,1.12,1.22,'#bd7845',2);
      box(-.55,3.45,.7,1.84,.14,1.57,blue);
      door(-.79,2.33,1.32,.35,dark);
      box(-.06,2.83,1.32,.31,.34,.04,sun,7);
      for(const x of [-1.28,-.81])rod([x,0,1.95],[x,2.31,1.51],.042,oak,2);
      for(let i=0;i<9;i++)box(-1.045,.17+i*.245,1.92-.047*i,.56,.058,.085,brick,2);
      break;
    }
    case 12:{
      pond(3,1.83);
      for(const s of [-1,1])for(let j=0;j<3;j++)
        rock(-.52+s*(1.12+.14*j),.32+j*.81,-.65,.93,.82,.83,j%2?slate:'#8e9184');
      for(let i=0;i<3;i++){
        const y=2.91-i*.94,z=-.88+i*.48;
        box(-.52,0,z-.2,2.24,y,.82,slate,24);
        box(-.52,y,z,1.49,.05,.65,'#4ebecd',4);
        for(let j=0;j<14;j++){
          const a=-1.24+.105*j,b=a+.105,top=z+.30+.028*Math.sin(j),bottom=z+.78+.045*Math.sin(j);
          m.quad([a,y+.012,top],[b,y+.012,top],[b,y-.92,bottom],[a,y-.92,bottom],'#a6e9dc',34,[0,.36,.93]);
        }
        m.disc(-.52,y-.91,z+.78,.71,'#e3f1de',35,28,.35);
        for(let j=0;j<6;j++)rock(-1.18+j*.26,y-.9,z+.4,.18,.09,.11,'#defffc');
      }
      rock(1.52,.11,.83,.68,.23,.42,slate);
      for(const x of [1.42,1.64])rod([x,.26,.83],[x,.92,.83],.027,oak);
      blob(1.54,1,.83,.44,.23,.27,'#b3c8d9');
      rod([1.29,1,.83],[1.16,1.59,.83],.094,cream);
      blob(1.15,1.61,.83,.19,.13,.14,cream);
      rod([1.04,1.6,.83],[.6,1.57,.83],.048,gold);
      break;
    }
    case 13:{
      for(let i=-3;i<=3;i+=2)box(i,0,0,.44,1.94,.91,'#988773',24);
      for(const x of [-2,0,2])for(const z of [-.44,.44])arch(x,.91,z,.78,.33,'#c1aa8f');
      box(0,1.87,0,6.64,.3,1.04,brick,24);
      for(const z of [-.3,.3])box(0,2.17,z,6.6,.08,.08,dark);
      box(-.42,2.54,0,3,.17,.84,red);
      rod([-1.71,3.05,0],[-.32,3.05,0],.42,'#265750');
      box(.22,2.69,0,1.02,1.13,.85,'#2b7065');
      box(.22,3.82,0,1.28,.14,1.04,dark);
      box(.24,3.18,.44,.58,.46,.04,sun,7);
      cyl(-1.38,3.3,0,.14,.24,.6,dark);
      cyl(-1.38,3.87,0,.25,.25,.08,gold);
      box(2,2.58,0,1.7,.66,.88,red,2);
      for(let i=0;i<4;i++)rock(1.44+i*.38,3.25,0,.29,.17,.32,dark);
      for(const x of [-1.46,-.73,.14,1.53,2.53]){
        rod([x,2.54,-.46],[x,2.54,.46],.298,dark);
        rod([x,2.54,.455],[x,2.54,.49],.19,red);
        box(x,2.48,.5,.12,.12,.06,gold);
      }
      break;
    }
    case 14:{
      m.smoothSphere(.46,.02,-.22,2.41,1.74,1.36,moss,8,26,13);
      door(.46,.06,1.17,.62,dark);arch(.46,.68,1.23,.62,.165,brick);
      for(const s of [-1,1])box(.46+.7*s,.05,1.2,.17,.64,.12,brick);
      for(const [x,y,z,r] of [[-1.88,.02,.7,1],[.16,1.58,-.14,.83],[1.88,.03,1,.56]]){
        const fur=x<0?'#c5a285':cream;
        blob(x,y+.52*r,z,.44*r,.54*r,.37*r,fur);
        blob(x,y+1.03*r,z,.42*r,.38*r,.4*r,fur);
        for(const s of [-1,1]){
          blob(x+s*.18*r,y+1.66*r,z,.14*r,.46*r,.12*r,fur);
          blob(x+s*.18*r,y+1.69*r,z+.085*r,.072*r,.32*r,.05*r,'#ed9782',6,4);
          blob(x+s*.165*r,y+1.07*r,z+.36*r,.049*r,.06*r,.049*r,dark,6,4);
        }
        blob(x,y+.976*r,z+.395*r,.068*r,.043*r,.04*r,red,6,4);
      }
      for(const x of [-1.3,-.86,1.4]){
        cyl(x,.04,1.32,.08,.2,.43,'#fb8030',0,8);
        for(const s of [-1,1])rod([x,.47,1.32],[x+.16*s,.78,1.32],.061,'#88b62d');
      }
      break;
    }
    case 15:{
      for(let i=0;i<7;i++)rock(.44*i-1.03,.3,-.52,.96,1.06+Math.sin(i*.67),.79,'#84736b');
      for(const x of [-1.95,-.86])for(const z of [-.46,.46]){
        rod([x,0,z],[-1.38,4,z*.34],.1,oak,2);
        rod([x,.38,z],[-2.81-x,2.47,z],.058,brick,2);
      }
      box(-.21,3.87,0,4.05,.24,.55,oak,2);
      rod([-1.33,2.33,0],[.91,3.93,0],.09,oak,2);
      for(let i=0;i<8;i++){
        const x=i*.49-1.48,y=.46+.32*Math.cos(7*i),z=.81+.31*Math.sin(i*3);
        cyl(x,.01,z,.23,.19,y,'#4fa6aa',0,5);cyl(x,y,z,.19,0,.34,'#80edd6',0,5);
      }
      break;
    }
    case 16:{
      pond(3.35,1.8);
      rock(-1.29,.16,-.28,1.45,.68,1.31,slate);
      for(let j=0;j<5;j++)cyl(-1.29,.39+.72*j,-.28,.84-j*.085,.755-j*.085,.72,j%2?cream:red,0,14);
      cyl(-1.29,3.97,-.28,.76,.76,.13,dark);
      cyl(-1.29,4.1,-.28,.4,.4,.71,sun,7,10);
      for(let i=0;i<8;i++)cyl(-1.29+.41*Math.cos(i*tau/8),4.1,-.28+.41*Math.sin(i*tau/8),.036,.036,.71,dark,0,5);
      cyl(-1.29,4.8,-.28,.66,.04,.5,blue);
      for(const [x,z,r] of [[.72,.7,.87],[2.17,-.23,.66]]){
        blob(x,.16,z,.92*r,.23*r,.28*r,oak);
        rod([x,.23,z],[x,.23+2*r,z],.035,dark);
        for(const s of [-1,1]){
          const a=[x,.42,z],b=[x+s*r*.75,.42,z],d=[x,.38+r*(s<0?1.29:1.77),z];
          m.tri(a,b,d,s<0?red:cream,0,[0,0,1]);m.tri(a,d,b,s<0?red:cream,0,[0,0,-1]);
        }
      }
      break;
    }
    case 17:{
      for(const [x,z,r,col] of [[0,-.66,1.26,'#ab3852'],[-1.91,.45,.74,'#935ca4'],[1.89,.57,.62,'#d96d29']]){
        cyl(x,0,z,.64*r,.45*r,1.55*r,cream,0,12);
        door(x,.05,z+.62*r,.26*r,oak);
        lamp(x+.37*r,.92*r,z+.46*r,.11*r);
        m.smoothSphere(x,1.79*r,z,1.16*r,.67*r,1.16*r,col,46,30,14);
        for(let j=0;j<9;j++){
          const a=tau*j/9;
          blob(x+Math.cos(a)*r*.89,2.18*r,z+Math.sin(a)*r*.89,.14*r,.085*r,.14*r,cream,6,4);
        }
      }
      for(let j=0;j<12;j++)lamp(Math.cos(j*5)*2.42,1.81+Math.sin(j*7)*1.11,Math.sin(j)*1.23,.055);
      break;
    }
    case 18:{
      box(0,0,0,2.21,.49,1.64,slate,24);box(0,.49,0,1.84,.52,1.4,blue);
      box(0,.61,.71,1.13,.29,.05,gold);
      for(const [h,r,R,d] of [[1,.76,.40,.22],[1.22,.40,.22,.15],[1.37,.22,.19,.34],[1.71,.19,.39,.14]])
        cyl(0,h,0,r,R,d,gold,49,32);
      const rim=[[1.82,.36],[1.94,.53],[2.14,.78],[2.43,.98],[2.76,1.07],[3.09,1.12],[3.18,1.15],[3.21,1.10]];
      const pt=(h,r,j)=>[r*Math.cos(j*tau/40),h,r*Math.sin(j*tau/40)];
      for(let j=0;j<40;j++)for(let k=0;k<rim.length-1;k++){
        const [h,r]=rim[k],[H,R]=rim[k+1];
        m.quad(pt(h,r,j),pt(H,R,j),pt(H,R,j+1),pt(h,r,j+1),gold,49);
        if(k>=2)m.quad(pt(h,r-.08,j+1),pt(H,R-.08,j+1),pt(H,R-.08,j),pt(h,r-.08,j),'#bb873a',49);
      }
      m.disc(0,2.12,0,.70,'#a87532',49,40);
      m.ring(0,3.211,0,1.02,1.12,'#f8d77b',49,48);
      for(let i=0;i<12;i++){const a=i*tau/12; m.smoothSphere(.85*Math.cos(a),2.23,.85*Math.sin(a),.075,.08,.075,'#edc270',49,8,5);}
      for(const s of [-1,1]){
        let last=[s*.92,2.94,0];
        for(let i=1;i<=12;i++){
          const a=Math.PI*i/12,q=[s*(.92+.61*Math.sin(a)),2.43+.51*Math.cos(a),0];
          rod(last,q,.096,gold,49);last=q;
        }
        box(s*2.04,0,0,.098,3.94,.098,oak);
        box(s*2.04,1.21,0,.68,2.4,.06,s<0?red:blue);
        box(s*2.04,1.36,.04,.68,.09,.04,gold);
        lamp(s*2.04,3.99,0,.12);
      }
      const x=2.86;
      box(x,4.05,-1,.75,.53,.63,brick,2);
      for(const s of [-1,1])rod([x+s*.32,4.55,-1],[x+s*.71,5.7,-1],.024,dark);
      const rings=[[5,.35],[5.94,1.25],[6.83,1.61],[7.76,1.45],[8.45,.84],[8.64,.02]];
      for(let i=0;i<16;i++)for(let j=0;j<5;j++){
        const pt=(i,j)=>[x+rings[j][1]*Math.cos(i*tau/16),rings[j][0],-1+rings[j][1]*Math.sin(i*tau/16)];
        m.quad(pt(i,j),pt(i,j+1),pt(i+1,j+1),pt(i+1,j),i%2?cream:red,50);
      }
      break;
    }
  }
  const data=m.data, x0=X(hole===18?487:hole===16?414:hole===13?346:320);
  // Turn each tableau toward the approaching player; rotate normals as well.
  let z0=Infinity;
  for(let i=first;i<data.length;i+=10){
    for(const k of [i,i+3]){
      const a=data[k],b=data[k+2];data[k]=.8*a-.6*b;data[k+2]=.6*a+.8*b;
    }
    data[i]+=x0;data[i+1]-=.35;
    const u=Math.max(40,Math.min(600,320+data[i]/S));
    z0=Math.min(z0,Z(c.lane(u).lo)-data[i+2]-.85);
  }
  c.motionOrigin={x:x0,z:z0};
  for(let i=first;i<data.length;i+=10)data[i+2]+=z0;
};

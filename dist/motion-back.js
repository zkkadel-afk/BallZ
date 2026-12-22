// Moving parts share the tableau's rail-safe, tee-facing coordinate frame.
// All phases use the supplied presentation clock; no timers or hidden state.
globalThis.motionBack=function(m,c,{X,Z,S,tint},t){
  const n=c.clover;
  if(!(n>=10&&n<=18))return;
  const first=m.data.length,tau=2*Math.PI,{sin,cos}=Math;
  const cream='#fff3d7',gold='#ffc43b',red='#e84c38',dark='#382d28',cyan='#83edf4';
  const blob=(x,y,z,w,h,d,col,mat=0,seg=6,rows=4)=>m.sphere(x,y,z,w,h,d,col,mat,seg,rows,true);
  const rod=(a,b,r,col,mat=0)=>m.beam(a,b,r,col,mat,5);
  const frac=x=>x-Math.floor(x);
  function spark(x,y,z,r,col){
    const q=[x,y,z];
    for(let i=0;i<4;i++){
      const a=i*tau/4,u=[x+r*cos(a),y+1.35*r*sin(a),z];
      m.tri([x-.19*r*sin(a),y+.19*r*cos(a),z],q,u,col,7);
      m.tri([x+.19*r*sin(a),y-.19*r*cos(a),z],q,u,col,7);
    }
  }
  switch(n){
    case 10:{ // Three scouts, each taking a different looping path home.
      for(let i=0;i<3;i++){
        const a=t*(1.32+.17*i)+tau*i/3;
        const x=1.82*cos(a),y=2.21+i*.61+.37*sin(a*2+.8*i),z=1.33+.14*sin(a);
        const facing=-Math.tanh(5*sin(a));
        blob(x,y,z,.34,.22,.22,gold);
        for(const k of [-1,1]){
          blob(x+.11*k,y,z,.057,.224,.214,dark,0,5,3);
          const flap=.45+.64*sin(24*t+i*3);
          const tip=[x+.12*k,y+.19+.28*cos(flap),z+.36*k*sin(flap)];
          rod([x,y+.15,z],tip,.072,'#d2ffff',7);
          blob(...tip,.098,.12,.065,'#eeffff',7,4,3);
        }
        blob(x+.27*facing,y,z,.158,.15,.18,dark,0,5,3);
        blob(x+.31*facing,y+.045,z+.153,.042,.045,.034,cream,7,4,2);
      }
      break;
    }
    case 11:{ // Swing oscillates on a fixed-length, paired suspension.
      const a=.39*sin(1.89*t)+.15,y=3.28-2.59*cos(a),z=-.1+2.59*sin(a);
      for(const x of [1.53,2.13])rod([x,3.28,-.1],[x,y,z],.031,cream);
      m.box(1.83,y-.09,z,.89,.12,.37,red);
      // Tumbling oak leaves, gathered into small gusts.
      for(let i=0;i<22;i++){
        const f=frac(t*(.16+.025*(i%4))+.618*i),a=i*5+t*3,x=2.6*sin(i*61)+.56*sin(2*a+f),z=.99+.33*cos(i*9+f*9);
        const y=.12+(1-f)*(4.9-.26*Math.abs(x)),w=.095*sin(Math.PI*f);
        m.quad([x-w,y,z],[x,y+w*.67,z+w*cos(a)],[x+w,y-w*.46,z],[x,y-w*.86,z-w*sin(a)],i%3?'#ed9f36':'#ffe783');
      }
      break;
    }
    case 12:{ // Each cataract carries foam downward; spray arcs from the stones.
      for(let j=0;j<3;j++){
        for(let i=0;i<8;i++){
          const f=frac(t*(1.5+.1*(i%3))+i*.377+j*.22),x=-1.18+i*.184;
          const z=-.429+j*.48,y=2.91-j*.94;
          const dy=f*f*.84;
          m.box(x,y-dy-.13,z,.042,.08+f*.1,.038,i%2?'#ebffff':'#9ce6fd',7);
          const p=frac(f+.1);
          blob(x,y-.89+.75*p*(1-p),z+.36*p,.042,.044,.04,'#e2fbff',7,4,2);
        }
      }
      for(let i=0;i<3;i++){
        const r=.05+.37*frac(.86*t+.333*i);
        m.ring(-.5,.071,1.04,r,r+.017,'#e1ffff',7,14);
      }
      break;
    }
    case 13:{ // Steam plume, linked driving wheels and a warm headlamp.
      for(let i=0;i<8;i++){
        const f=frac(.38*t+i/8),r=.11+.26*sin(f*Math.PI);
        blob(-1.38+2.8*f*f+.16*f*sin(8*t+i),3.98+2.32*f,.08*sin(i),r,r*.84,r*.82,'#e3e5dc',0,7,4);
      }
      const dx=.136*cos(4.8*t),dy=.136*sin(4.8*t);
      rod([-1.46+dx,2.54+dy,.57],[.14+dx,2.54+dy,.57],.044,cream);
      for(const x of [-1.46,-.73,.14]){
        rod([x,2.54,.52],[x+dx,2.54+dy,.57],.042,gold);
        blob(x+dx,2.54+dy,.57,.075,.075,.05,red,0,5,3);
      }
      spark(-1.77,3.04,.19,.24+.04*sin(t*4),gold);
      break;
    }
    case 14:{ // A kit hops out of the warren, turns around and bounds back.
      const a=t*1.56,dir=cos(a)>=0?1:-1,h=Math.abs(sin(4*a+Math.PI/2));
      const x=.46+.59*sin(a),y=.085+.42*h,z=1.5;
      blob(x,y+.21,z,.25,.2+.055*h,.185,cream);
      blob(x+.16*dir,y+.42,z,.185,.17,.18,cream);
      for(const k of [-1,1]){
        rod([x+.16*dir,y+.52,z+k*.07],[x+(.105-.12*h)*dir,y+.78,z+k*.085],.053,cream);
        blob(x+.13*k,y+.048,z+.07,.122,.054,.1,cream);
      }
      blob(x+.221*dir,y+.46,z+.151,.028,.036,.03,dark,0,5,3);
      blob(x+.324*dir,y+.405,z+.046,.044,.04,.04,'#ff8d9c',0,5,3);
      blob(x-.235*dir,y+.2,z,.096,.1,.096,cream);
      break;
    }
    case 15:{ // Hoist a bucket of glowing ore on the timber derrick.
      const y=1.69+.84*sin(t*1.32),x=1.1+.10*sin(t*2.64);
      for(const k of [-1,1])rod([1.1,3.85,0],[x+.39*k,y+.53,0],.031,dark);
      m.cyl(x,y,0,.33,.49,.59,'#af7146',2,9);
      for(const dy of [.08,.47])m.cyl(x,y+dy,0,.46,.49,.075,dark,0,9);
      for(let i=-1;i<=1;i++){
        const xx=x+.2*i,h=.18+.19*(i===0);
        m.cyl(xx,y+.59,.09*i,.135,0,h,cyan,7,5);
        spark(xx,y+.6+h,.09*i,.074+.06*sin(t*4+i*2),cream);
      }
      break;
    }
    case 16:{ // Sweeping lantern and gulls banking in the sea breeze.
      const a=t*1.68,ux=cos(a),uz=sin(a);
      const at=(r,h)=>[-1.29+ux*r,4.46+h,-.28+uz*r];
      rod(at(.38,0),at(1.47,0),.045,'#ffd654',7);
      for(const k of [-1,1])rod(at(.43,.067*k),at(1.8,.24*k),.023,'#fff4b2',7);
      spark(...at(.57,0),.37,cream);
      for(let i=0;i<4;i++){
        const p=t*.75+i*1.48,x=.32+2.32*cos(p),y=2.62+.27*i+.15*sin(p*3),z=.21+.56*sin(p);
        for(const s of [-1,1]){
          const a=[x,y,z],b=[x+s*.18,y+.12,z],d=[x+s*.43,y+.15*sin(5*t+i),z-.05];
          m.tri(a,b,[x+.04*s,y-.07,z+.04],cream,7);
          m.tri(b,d,[x+.1*s,y,z+.05],cream,7);
        }
      }
      break;
    }
    case 17:{ // Tiny lanterns leave curved trails between the two fairy doors.
      for(let i=0;i<8;i++){
        for(let j=0;j<6;j++){
          const a=(t-j*.055)*(.88+.055*i)+i*tau/8;
          const x=2.39*cos(a),z=1.29+.34*sin(a),y=1.96+.79*sin(2*a+i*.11)+.52*sin(a*4);
          const col=i%2?'#ff9dcb':'#a594ff';
          spark(x,y,z,(.154-.023*j)*(.77+.21*cos(7*t+i)),j===0?cream:col);
          if(!j)blob(x,y,z,.07,.07,.07,col,7,4,3);
        }
      }
      break;
    }
    case 18:{ // Alternating victory fountains spray twisting strips of foil.
      const colors=[gold,red,cyan,'#fffcec','#77e598'];
      for(let i=0;i<72;i++){
        const k=i%2?1:-1,u=frac(.6*t+.117*i+.26*k);
        const x=k*(2.03-u*(1.7+1.65*sin(i*16))),z=cos(i*24)*u;
        const y=4+u*(4.1+sin(i*13))-7.6*u*u,a=t*7+i*17;
        const w=.04*sin(Math.PI*u);
        m.quad([x-w,y,z],[x+w,y,z],[x+w+.061*cos(a),y+.16*sin(a),z+.12*cos(a)],[x-w+.061*cos(a),y+.16*sin(a),z+.12*cos(a)],colors[i%5],7);
      }
      for(let i=0;i<3;i++)spark(.76*sin(t*2+i),2.8+.29*cos(t*2+i),1,.15+.105*sin(3*t+i*2),cream);
      break;
    }
  }
  const origin=c.motionOrigin||{x:X(n===18?487:n===16?414:n===13?346:320),z:Z(c.lane(320).lo)-3};
  const data=m.data;
  for(let i=first;i<data.length;i+=10){
    for(const j of [i,i+3]){
      const a=data[j],b=data[j+2];data[j]=.8*a-.6*b;data[j+2]=.6*a+.8*b;
    }
    data[i]+=origin.x;data[i+1]-=.35;data[i+2]+=origin.z;
  }
};

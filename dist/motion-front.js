// Clover Hills, holes 1–9. Use the simulation clock so the scene can be paused.
globalThis.motionFront=(()=>{
  const anchors=new WeakMap(),{PI,sin,cos}=Math,tau=2*PI;
  const ivory='#fff2cf',brass='#f2b843',pine='#185840',berry='#c64232',slate='#354659';
  const sites={
    2:[302,3.5,2.35],4:[344,5,1.2],5:[320,8.3,1.7],6:[372,5.4,2.45],
    7:[315,2.5,1.96],8:[205,1.7,.62],9:[408,4.6,2.72]
  };
  function anchor(c,X,Z,S){
    // The static landmark footprints use the same clearance from the rail.
    if(!sites[c.clover])return [0,0];
    const [u,r,offset]=sites[c.clover];
    let z=Infinity;
    for(let i=Math.floor(u-r/S);i<=Math.ceil(u+r/S);i++)z=Math.min(z,Z(c.lane(i).lo));
    const pos=[X(u),z-.95-offset];
    anchors.set(c,pos);return pos;
  }
  return function(m,c,{X,Z,S=.037},t){
    const n=c.clover;
    if(!(n>=1&&n<=9))return;
    const [x,z]=anchors.get(c)||anchor(c,X,Z,S);
    const rod=(a,b,r,col,mat=0)=>m.beam(a,b,r,col,mat,5);
    switch(n){
    case 1:{
      // Balloons fire their burners in sequence. Twin diamond kites trail bows beyond the green.
      for(const [u,v,w,s] of [[3,5.7,-8,1.18],[14,7,-5,.75],[17,5,6,.46]]){
        const h=.48*s*Math.max(0,sin(t*1.64+u))*(1+.13*sin(t*19));
        if(h>.01){
          m.cyl(u,v-2.24*s,w,.045*s,.15*s,h,'#ff901f',7,8);
          m.cyl(u,v-2.24*s,w,.024*s,.16*s,h*.67,'#fff799',7,8);
        }
      }
      for(const i of [0,1]){
        const a=t*.49+2.5*i,u=12+2*i,v=4.2+.46*sin(a*2)+.7*i,w=3+3.1*i+1.35*sin(a);
        const point=(h,d)=>[u+d*.25,v+h+.24*cos(a)*d,w+d-.24*cos(a)*h];
        const col=i?'#2db7bf':berry;
        for(const s of [-1,1]){
          m.tri(point(0,0),point(.58,0),point(0,s*.52),s>0?ivory:col);
          m.tri(point(0,0),point(-.77,0),point(0,s*.52),s>0?col:ivory);
        }
        const at=j=>[u+.09*j,v-.77-.15*j,w+.1848*cos(a)+.17*j+.017*j*sin(.82*j-t*4)];
        for(let j=0;j<11;j++){
          const p=at(j);rod(p,at(j+1),.012,ivory);
          if(j%2)for(const k of [-1,1])m.tri(p,[p[0],p[1]+k*.105,p[2]+k*.17],[p[0],p[1]+k*.2,p[2]+k*.055],col);
        }
      }
      break;
    }
    case 2:{
      // Petals tumble downwind, fluttering on two axes as they fall.
      for(let j=0;j<57;j++){
        const f=(j*.618+t*(.15+.06*cos(j)))%1,a=t*3+j;
        const u=x+2.7*cos(3*j)+1.3*f+.44*sin(a),v=4.33-f*4.53,w=z+1.24+1.48*f+.50*cos(a);
        const r=.12*Math.min(1,f*8,(1-f)*14);
        m.quad([u+r,v,w],[u,v+r*cos(a),w+r*sin(a)],[u-r,v,w],[u,v-r*cos(a),w-r*sin(a)],j%3?'#ffbed4':ivory,7);
      }
      break;
    }
    case 3:{
      // Paddle spray at the bottom of the working wheel. Rings follow the ducks on the brook.
      for(let i=0;i<28;i++){
        const u=(i*.618+t*1.8)%1,a=i*4;
        const p=[.37+(.31+.39*u)*cos(a),-.29+u*(1-u)*(1.91+.6*sin(a)),5.8+sin(a)*(.46+.64*u)];
        rod(p,[p[0]+.011,p[1]+.05,p[2]+.015],.024,i%3?'#98dddf':ivory,7);
      }
      for(let i=0;i<4;i++){
        const w=-6.4-i*.67,u=1+.75*sin((w-8)*.43)+.18*sin(w*.16),f=(t*.58+i*.22)%1;
        m.ring(u,-.309,w,.32+.28*f,.32+.28*f+.027*(1-f),'#e6f7df',7,18);
      }
      break;
    }
    case 4:{
      // A gilded orrery rises out of the stone calendar. Three planets trace inclined paths.
      for(let j=0;j<3;j++){
        const r=1.1+.42*j,tilt=j*1.05;
        const at=a=>[x+r*(cos(a)*cos(tilt)-.4*sin(a)*sin(tilt)),4.95+r*sin(a)*.48,
          z-.88+r*(cos(a)*sin(tilt)+.4*sin(a)*cos(tilt))];
        for(let i=0;i<16;i++)rod(at(tau*i/16),at(tau*(i+1)/16),.022,brass);
        m.sphere(...at(t*(1.54-.38*j)+tau*j/3),.16,.16,.16,[ivory,'#51d8c8','#ff8a50'][j],7,6,3);
      }
      m.sphere(x,4.95,z-.88,.39,.39,.39,'#ffcc47',7,8,4);
      break;
    }
    case 5:{
      // The pair counterbalance on opposite wires, slowing into each station.
      for(const sign of [-1,1]){
        const u=sign*5.72*cos(.46*t),v=5.7+.21*u,w=z+sign*1.04;
        rod([u,v,w],[u,v-.63,w],.075,slate);
        m.box(u,v-1.97,w,1.96,1.42,1.08,sign<0?berry:brass);
        m.box(u,v-.59,w,2.1,.12,1.23,ivory);
        for(const k of [-1,1]){
          for(let i=-1;i<=1;i++)m.box(u+.58*i,v-1.4,w+k*.545,.49,.68,.026,'#32596b');
          m.box(u+.99*k,v-1.4,w,.027,.68,.86,'#49738a');
          m.box(u+.99*k,v-1.68,w,.036,.07,1,ivory);
        }
      }
      break;
    }
    case 6:{
      // Wind pump over the cider barn. Narrow spokes open into striped canvas sails.
      const h=3.44,hub=[x-2.26,h,z];
      rod([x-1.93,h,z],hub,.135,slate);
      for(let i=0;i<6;i++){
        const a=t*.86+i*tau/6;
        const at=(r,d)=>[hub[0],h+r*cos(a)-d*sin(a),z+r*sin(a)+d*cos(a)];
        rod(hub,at(1.86,0),.036,slate);
        m.quad(at(.51,0),at(1.64,0),at(1.64,.49),at(.51,.18),ivory);
        m.quad(at(1.64,0),at(1.86,0),at(1.86,.55),at(1.64,.49),berry);
      }
      m.sphere(...hub,.14,.19,.19,brass,0,8,4);
      break;
    }
    case 7:{
      // Bright coins spin on their edges in a rising helix around the well.
      for(let j=0;j<13;j++){
        const f=(t*.29+j/13)%1,a=2*t+j*2.4,spin=4*t+j*1.78;
        const u=x+1.94*cos(a),v=.13+3.7*f,w=z+1.94*sin(a),r=.17*Math.sin(PI*f);
        for(let i=0;i<9;i++){
          const at=q=>[u+r*cos(q)*cos(spin),v+r*sin(q),w+r*cos(q)*sin(spin)];
          m.tri([u,v,w],at(tau*i/9),at(tau*(i+1)/9),i===1||i===2?'#fff2b2':'#ffb623',7);
        }
      }
      break;
    }
    case 8:{
      // Twin windsocks stream off the pole below the clover emblem.
      for(let k=0;k<2;k++){
        const u=k?436:205,xx=X(u);
        let w=z;
        if(k){
          w=Infinity;
          for(let i=Math.floor(u-1.7/S);i<=Math.ceil(u+1.7/S);i++)w=Math.min(w,Z(c.lane(i).lo));
          w-=1.57;
        }
        const at=(j,i)=>{
          const r=.3-.013*j,a=tau*i/8;
          return [xx+.23*j,1.93-.04*j+.025*j*sin(t*4-.64*j)+r*sin(a),w+.029*j*cos(t*3-.65*j)+r*cos(a)];
        };
        for(let j=0;j<11;j++)for(let i=0;i<8;i++)
          m.quad(at(j,i),at(j+1,i),at(j+1,i+1),at(j,i+1),j%4<2?ivory:k?pine:berry);
      }
      break;
    }
    case 9:{
      // Three rabbits hop into and out of cover beside the fox's den.
      for(let j=0;j<3;j++){
        const a=t*.72+j*.63,sign=cos(a)>=0?1:-1;
        const u=x+2.4*sin(a),v=-.13+.48*Math.max(0,sin(t*6+j*2.1)),w=z+2.81+.34*j;
        const coat=[ivory,'#c29672','#f6d4aa'][j];
        m.sphere(u,v,w,.31,.21,.20,coat,0,7,4,true);
        m.sphere(u+.25*sign,v+.18,w,.17,.18,.16,coat,0,7,4,true);
        m.sphere(u-.3*sign,v+.025,w,.11,.11,.1,ivory,0,5,3,true);
        for(const side of [-1,1]){
          rod([u+.22*sign,v+.28,w+side*.06],[u+.10*sign,v+.59,w+side*.13],.06,coat);
          m.sphere(u+.32*sign,v+.20,w+side*.14,.035,.034,.03,slate,0,4,3);
        }
      }
      break;
    }
    }
  };
})();

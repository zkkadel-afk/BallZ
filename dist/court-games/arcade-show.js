/* BallZ Arcade Showtime: streak lights, fire, golden finale and celebrations.
   Purely visual. Everything is derived from the round's own clock, so it
   pauses with the game and never affects motion input, timing or scoring. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZArcadeShow=api})(globalThis,function(root){
'use strict';
const TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,ease=t=>1-Math.pow(1-clamp(t,0,1),3);
const rnd=n=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v)};
const sprites={};
// Soft glow, drawn once per color and stamped. No per-frame blur.
function sprite(color){
 if(sprites[color])return sprites[color];
 const el=root.document?.createElement?.('canvas'),c=el?.getContext?.('2d');if(!c)return null;
 el.width=el.height=64;const g=c.createRadialGradient(32,32,0,32,32,32);
 g.addColorStop(0,color+'ff');g.addColorStop(.35,color+'88');g.addColorStop(1,color+'00');c.fillStyle=g;c.fillRect(0,0,64,64);
 return sprites[color]=el;
}
function glow(c,x,y,rx,ry,color,alpha){const s=sprite(color);if(!s||alpha<=0)return;c.globalAlpha=Math.min(1,alpha);c.drawImage(s,x-rx,y-ry,rx*2,ry*2)}
// Finale lighting is painted once small, then stretched: cheap on phones.
function beam(color){
 const key='beam'+color;if(sprites[key])return sprites[key];
 const el=root.document?.createElement?.('canvas'),c=el?.getContext?.('2d');if(!c)return null;
 el.width=64;el.height=128;const b=c.createLinearGradient(0,0,0,128);b.addColorStop(0,color+'66');b.addColorStop(.6,color+'1c');b.addColorStop(1,color+'00');
 c.fillStyle=b;c.beginPath();c.moveTo(30,0);c.lineTo(34,0);c.lineTo(64,128);c.lineTo(0,128);c.closePath();c.fill();return sprites[key]=el;
}
let shade=null,shadeKey='';
function vignette(g,cx,cy,inner,outer){
 const key=[g.w,g.h,Math.round(cx*200),Math.round(cy*200),!!g.photo].join();if(shade&&key===shadeKey)return shade;
 const el=shade||root.document?.createElement?.('canvas'),c=el?.getContext?.('2d');if(!c)return null;
 const k=Math.min(1,320/Math.max(g.w,g.h));el.width=Math.max(1,Math.round(g.w*1.2*k));el.height=Math.max(1,Math.round(g.h*1.2*k));
 const x=(cx+.1)*g.w*k,y=(cy+.1)*g.h*k,d=c.createRadialGradient(x,y,inner*k,x,y,Math.max(inner*1.1,outer)*k);d.addColorStop(0,'#07031400');d.addColorStop(.42,'#07031488');d.addColorStop(1,'#070314d8');
 c.fillStyle=d;c.fillRect(0,0,el.width,el.height);shadeKey=key;return shade=el;
}
const showing=r=>!!r.started&&r.remaining<=r.showAt;
// Screen points along the machine's own side rails, 0 at the hoop, 1 nearest.
// Upright phones crop the machine, so rails and neon hug the screen edge.
function rail(g,side,t){return g.photo?[g.w/2+side*Math.min(mix(259,612,t)*g.sx,g.w/2-mix(24,9,t)),g.map(836,mix(474,898,t))[1]]:g.at(side*mix(176,284,t),mix(252,498,t))}
function board(g){if(g.photo){const [x0,y0]=g.map(594,66),[x1,y1]=g.map(1079,387);return [[Math.max(7,x0),y0],[Math.min(g.w-7,x1),y1]]}return [g.at(-146,64),g.at(146,185)]}
function camera(c,g,r,still){
 if(still)return;
 let zoom=1,dx=0,dy=0;const a=r.resultAge,last=r.last;
 if(showing(r))zoom+=.035*ease((r.showAt-r.remaining)/r.showAt);
 if(last?.make&&a<.32){const k=1-a/.32,power=last.perfect||last.hot?1:.45;zoom+=.022*k*k*power;dy=Math.sin(a*52)*5*k*power}
 // Last ball in the air after the buzzer: push in on the rim.
 // Eases from the buzzer itself, and never for a ball that already landed.
 const final=!r.accepting&&r.shots.at(-1),since=r.elapsed-(r.endedAt??r.elapsed);
 const past=final?final.age-final.flight.score:0;
 if(final&&since>past)zoom+=.17*ease(since/.55)*(past<0?1:1-ease(past/.8));
 // Hard metal and glass hits travel through the cabinet.
 for(const s of r.shots)for(const hit of s.flight.hits){const q=s.age-hit.t;if(q<0||q>.2||hit.kind==='floor'||hit.power<.3)continue;const k=(1-q/.2)*hit.power;zoom+=.008*k;dy+=Math.sin(q*70)*4*k}
 if(zoom===1)return;
 // Zoom about the rim and keep every edge covered while shaking.
 dy=clamp(dy,-(zoom-1)*(g.h-g.rim[1]),(zoom-1)*g.rim[1]);
 c.translate(g.rim[0]+dx,g.rim[1]+dy);c.scale(zoom,zoom);c.translate(-g.rim[0],-g.rim[1]);
}
function rails(c,g,r,still){
 const n=16,show=showing(r),hot=r.onFire,t=still?0:r.elapsed,lit=hot||show?n:Math.round(Math.min(1,r.streak/r.fireAt)*n);
 const lost=r.last&&!r.last.make&&r.last.lost>=3&&r.resultAge<.55;
 c.save();c.lineCap='round';
 for(const side of [-1,1])for(let i=0;i<n;i++){
  const near=1-i/n,far=1-(i+.62)/n,[x0,y0]=rail(g,side,near**1.55),[x1,y1]=rail(g,side,far**1.55),w=Math.max(1.6,mix(2.2,8.5,near**1.55)*(g.photo?g.sy:g.scale));
  let color='#46515c',alpha=.42;
  if(lost){color='#ff4b4b';alpha=1-r.resultAge/.55}
  else if(i<lit){
   const chase=still?1:.74+.26*Math.sin(t*9-i*.75);
   color=show&&hot?(i%2?'#ffd24a':'#ff6a1f'):show?'#ffd24a':hot?(i%3?'#ff7a1f':'#ffc04a'):i>n*.66?'#ffb53d':i>n*.33?'#e9ff5c':'#8dff6a';alpha=hot||show?chase:1;
  }
  c.globalCompositeOperation='source-over';c.globalAlpha=alpha;c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke();
  if(i<lit||lost){c.globalCompositeOperation='lighter';glow(c,(x0+x1)/2,(y0+y1)/2,w*4.4,w*3.4,color,alpha*.42)}
 }
 c.restore();
}
// Lights drop around the hoop, never over it, then beams and neon come up.
function lights(c,g,r,still){
 rails(c,g,r,still);
 if(!showing(r))return;
 const {w,h}=g,[x,y]=g.rim,age=r.showAt-r.remaining+(r.accepting?0:1),on=ease(age/.5),R=Math.max(w,h),rx=g.rimRx||70*g.scale;
 c.save();
 c.globalAlpha=on;const shade=vignette(g,x/w,(y+rx*.6)/h,rx*1.7,R*.72);if(shade)c.drawImage(shade,-w*.1,-h*.1,w*1.2,h*1.2);
 c.globalCompositeOperation='lighter';
 const up=ease((age-.35)/.7),colors=['#ff3fa4','#39d5ff','#ffd24a','#9a6bff'],pool=g.photo?h*.76:g.at(0,410)[1],end=Math.min(h*.95,pool+h*.19);
 for(let i=0;i<4;i++){
  const from=w*(.08+i*.28),sway=still?0:Math.sin(r.elapsed*(1.05+i*.17)+i*1.9),to=w*(.5+(i-1.5)*.17)+sway*w*.17,spread=w*.075,b=beam(colors[i]);
  c.globalAlpha=up*.8;if(b){c.save();c.transform(spread/32,0,(to-from)/128,end/128,from,0);c.drawImage(b,-32,0,64,128);c.restore()}
  glow(c,to,pool,spread*1.35,spread*.42,colors[i],up*.34);
 }
 const [[x0,y0],[x1,y1]]=board(g),pulse=still?.85:.7+.3*Math.sin(r.elapsed*TAU);
 c.strokeStyle='#ffd24a';c.lineJoin='round';
 for(const [lw,al] of [[15,.10],[8,.2],[2.6,.95]]){c.globalAlpha=up*al*pulse;c.lineWidth=lw;c.strokeRect(x0,y0,x1-x0,y1-y0)}
 c.restore();
}
// The last five seconds, painted large on the lane behind the balls.
function countdown(c,g,r,still){
 if(!r.started||r.remaining<=0||r.remaining>5)return;
 const n=Math.ceil(r.remaining),p=n-r.remaining,[x,y]=g.photo?g.map(836,640):g.at(0,372),size=(g.photo?330*g.sy:190*g.scale)*(still?1:1.22-.22*ease(p/.22));
 c.save();c.translate(x,y);c.scale(1.15,.62);c.globalAlpha=.75*(1-p*.75);c.font='950 '+size+'px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff3c4';c.fillText(String(n),0,0);c.restore();
}
function tongues(c,x,y,rx,ry,t,size,power,seed=0){
 const n=13;for(let i=0;i<n;i++){
  const u=i/(n-1)*2-1,bx=x+u*rx,by=y+Math.sqrt(Math.max(0,1-u*u))*ry*.8,f=.6+.4*Math.sin(t*13+i*2.3+seed);
  for(let j=0;j<6;j++){const q=(j/6+t*1.9+rnd(i+seed))%1;glow(c,bx+(x-bx)*q*.28+Math.sin(t*8+i+j)*size*.12*q,by-q*size*f*1.25,size*.30*(1-q*.72),size*.46*(1-q*.55),q<.22?'#ffd86b':q<.58?'#ff8a24':'#e8371a',power*(1-q*.85))}
 }
}
// Burning rim while on fire, plus twin jets at the moment it ignites.
function fire(c,g,r,still){
 if(!r.onFire)return;
 const [x,y]=g.rim,rx=g.rimRx||70*g.scale,ry=g.rimRy||19*g.scale,t=still?0:r.elapsed,age=r.elapsed-r.ignitedAt;
 c.save();c.globalCompositeOperation='lighter';glow(c,x,y-rx*.2,rx*2.3,rx*1.7,'#ff5a1f',.42);tongues(c,x,y,rx,ry,t,rx*(.62+.6*Math.max(0,1-age)),.9);
 if(!still&&age>=0&&age<1.15){const power=Math.sin(Math.min(1,age/1.15)*Math.PI),[[x0],[x1,y1]]=board(g);
  for(const px of [x0,x1])for(let i=0;i<16;i++){const q=(i/16+age*2.4)%1;glow(c,px+Math.sin(age*20+i)*rx*.09,y1-q*rx*2.5*power,rx*.36*(1-q*.55),rx*.46*(1-q*.4),q<.3?'#ffe08a':q<.65?'#ff8a24':'#e8371a',power*(1-q)*.8)}}
 c.restore();
}
const kindOf=(s,r)=>r.onFire?'fire':s.show?'gold':'';
// Trail uses the shot's own past positions, so it always follows its arc.
function trail(c,s,pose,kind,still,busy=false){
 if(still||!kind||s.age>.80)return;
 c.save();c.globalCompositeOperation='lighter';
 for(let i=11;i>=1;i-=busy?2:1){const age=s.age-i*.017;if(age<0||age>.68)continue;const q=pose(age),k=1-i/12,color=kind==='gold'?(i<4?'#fff0a8':'#ffc22e'):i<3?'#ffe08a':i<7?'#ff8a24':'#e8371a';
  glow(c,q.x+(rnd(i+s.id)-.5)*q.r*.5,q.y+(rnd(i*3+s.id)-.5)*q.r*.5,q.r*(.5+k),q.r*(.5+k),color,k*.72)}
 const q=pose(s.age);glow(c,q.x,q.y,q.r*2,q.r*2,kind==='gold'?'#ffc22e':'#ff7a1f',.75);c.restore();
}
function burst(c,g,r,still){
 const s=r.last,a=r.resultAge;if(still||!s?.make||a>.95||!(s.perfect||s.hot||s.show||s.buzzer))return;
 const [x,y]=g.rim,rx=g.rimRx||70*g.scale,n=s.hot&&s.show?42:s.hot||s.show?30:16,palette=s.hot?['#ffe08a','#ff8a24','#ff5a1f']:s.show?['#fff3c4','#ffd24a','#ffb01f']:['#e6ffb0','#9dff6a','#ffffff'];
 c.save();
 if(a<.4){c.globalAlpha=(1-a/.4)*.8;c.strokeStyle=palette[1];c.lineWidth=Math.max(1,rx*.09*(1-a/.4));c.beginPath();c.ellipse(x,y,rx*(1+a*4.4),rx*(.27+a*1.5),0,0,TAU);c.stroke()}
 c.globalCompositeOperation='lighter';
 for(let i=0;i<n;i++){const q=rnd(i+s.id*41),v=rnd(i*7+s.id),ang=q*TAU,speed=rx*(1.3+v*3.1),px=x+Math.cos(ang)*speed*a,py=y-Math.abs(Math.sin(ang))*speed*a*1.15+rx*4.6*a*a,size=rx*(.028+v*.045)*(1-a*.7);
  c.globalAlpha=1-a/.95;c.fillStyle=palette[i%3];c.beginPath();c.arc(px,py,size,0,TAU);c.fill();}
 c.restore();
}
function points(c,g,r,still){
 const s=r.last,a=r.resultAge;if(!s?.make||a>.9)return;
 const [x,y]=g.rim,rx=g.rimRx||70*g.scale,big=s.points>=4,size=Math.max(28,rx*(big?.86:s.points>1?.70:.56)),pop=still?1:a<.13?mix(1.6,1,ease(a/.13)):1;
 const px=Math.min(g.w-Math.max(size*.62*pop,s.perfect?Math.max(12,rx*.21)*2.7*pop:0)-4,x+rx*1.72),py=y-(still?0:ease(a)*rx*.55);
 c.save();c.translate(px,py);c.scale(pop,pop);c.globalAlpha=Math.min(1,(.9-a)*4);c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
 c.font='950 '+size+'px system-ui,sans-serif';c.lineWidth=size*.17;c.strokeStyle='#120a08';c.strokeText('+'+s.points,0,0);c.fillStyle=s.hot?'#ffb13d':s.show?'#ffd95e':s.perfect?'#baff72':'#ffffff';c.fillText('+'+s.points,0,0);
 if(s.perfect){const small=Math.max(12,rx*.21);c.font='900 '+small+'px system-ui,sans-serif';c.lineWidth=small*.3;c.strokeText('PERFECT',0,size*.68);c.fillStyle='#fff';c.fillText('PERFECT',0,size*.68)}
 c.restore();
}
const WORDS={fire:['ON FIRE!','#ffcf5c','#ff4d14'],streak:['UNSTOPPABLE!','#fff1a6','#ff2f7d'],show:['DOUBLE POINTS!','#fff6cf','#ffb01f'],buzzer:['BUZZER BEATER!','#ffffff','#ffc22e']};
function moment(c,g,r,still){
 const m=r.moment,word=m&&WORDS[m.kind];if(!word)return;const a=r.elapsed-m.at,life=m.kind==='show'?1.45:m.kind==='buzzer'?2.2:1.15;if(a<0||a>life)return;
 const [x,y]=g.photo?g.map(836,610):g.at(0,350),scale=still?1:a<.16?mix(Math.min(2.3,1+g.w/900),1,ease(a/.16)):1+.02*Math.sin(a*16)*(1-a/life),size=Math.min(g.w*.105,g.h*.15);
 c.save();c.translate(x,y);if(!still)c.rotate(-.035);const fit=g.w*.92/scale;c.scale(scale,scale);c.globalAlpha=Math.min(1,a/.07,(life-a)*5);c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.font='italic 950 '+size+'px system-ui,sans-serif';
 const f=c.createLinearGradient(0,-size*.5,0,size*.5);f.addColorStop(0,word[1]);f.addColorStop(1,word[2]);
 c.strokeStyle='#140708';c.lineWidth=size*.2;c.strokeText(word[0],0,size*.045,fit);c.strokeStyle='#fff';c.lineWidth=size*.035;c.strokeText(word[0],0,0,fit);c.fillStyle=f;c.fillText(word[0],0,0,fit);c.restore();
}
const CONFETTI=['#ffd24a','#ff3fa4','#39d5ff','#8dff6a','#ffffff','#ff7a1f'];
function confetti(c,w,h,age,n=130,seed=1){
 c.save();for(let i=0;i<n;i++){
  const side=i%2?1:-1,v=rnd(i+seed),u=rnd(i*3+seed),q=age-rnd(i*5+seed)*.35;if(q<0)continue;
  const drag=1-Math.exp(-q*1.7),x=(side<0?0:w)-side*drag*w*(.10+u*.62)+Math.sin(q*3+i)*w*.012,y=h*.92-drag*h*(.62+v*.72)+q*q*h*.085+q*h*.05;
  if(y>h+20)continue;const s=Math.max(4,w*.0075)*(.6+v*.8);
  c.globalAlpha=clamp(5.4-age,0,1);c.fillStyle=CONFETTI[i%6];c.save();c.translate(x,y);c.rotate(q*(3+v*6)*side);c.scale(1,Math.cos(q*(5+u*7)));c.fillRect(-s/2,-s*.3,s,s*.6);c.restore();
 }c.restore();
}
function front(c,g,r,still){
 burst(c,g,r,still);points(c,g,r,still);
 if(!still&&r.moment?.kind==='buzzer')confetti(c,g.w,g.h,r.elapsed-r.moment.at,110,7);
 moment(c,g,r,still);
}
return {camera,lights,countdown,fire,trail,front,confetti,kindOf,showing};
});

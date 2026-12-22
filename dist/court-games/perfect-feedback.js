/* Small, purely visual perfect-basket celebration, shared by both courts.
   Time comes from the landed shot, never from motion input or scoring. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZPerfectBasket=api})(globalThis,function(){
'use strict';
const LIFE=.72,TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function active(shot,age){return !!shot?.perfect&&Number.isFinite(age)&&age>=0&&age<LIFE}
function draw(c,x,y,rx,ry,age,streak=1,noMotion=false){
 if(!Number.isFinite(age)||age<0||age>=LIFE||rx<=0||ry<=0)return;
 const tier=clamp(streak||1,1,3),fade=1-age/LIFE,alpha=Math.min(1,fade*2.5),r=rx*(1.5+.22*tier);
 c.save();c.globalAlpha=alpha;
 const halo=c.createRadialGradient(x,y,rx*.13,x,y,r);
 halo.addColorStop(0,'#baff793b');halo.addColorStop(.48,'#64ff884c');halo.addColorStop(1,'#28ff7800');
 c.fillStyle=halo;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
 c.strokeStyle='#8aff70';c.lineWidth=Math.max(1.8,rx*.075);c.shadowColor='#39ff87';c.shadowBlur=rx*.35;
 c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.stroke();c.shadowBlur=0;
 if(!noMotion){
  // Layer tapered green-hot flames with amber tips close to the actual net.
  const count=5+tier*2;
  for(let i=0;i<count;i++){
   const t=i/(count-1),baseX=x+rx*(2*t-1)*.96,
    baseY=y+ry*Math.sin(t*Math.PI)*.8+rx*.17,
    width=rx*(.12+.025*tier),swell=.72+.28*Math.sin(i*2.35+age*11),
    height=rx*(.30+.16*tier)*swell*(.62+.38*fade),
    lean=width*.7*Math.sin(i*1.9+age*8),tipX=baseX+lean;
   const fire=c.createLinearGradient(baseX,baseY,tipX,baseY-height);
   fire.addColorStop(0,'#27fa81b8');fire.addColorStop(.47,'#cfff73ee');fire.addColorStop(1,'#ffad45d0');
   c.fillStyle=fire;c.beginPath();c.moveTo(baseX-width,baseY);
   c.quadraticCurveTo(baseX-width*.72,baseY-height*.45,tipX,baseY-height);
   c.quadraticCurveTo(baseX+width*.24,baseY-height*.42,baseX+width,baseY);
   c.quadraticCurveTo(baseX,baseY+width*.32,baseX-width,baseY);c.fill();
  }
  // More sparks for a streak, bounded to keep the court and ball readable.
  for(let i=0;i<4+tier*3;i++){
   const a=i*2.39996,travel=rx*(.34+age*(1.1+tier*.25)),px=x+Math.cos(a)*travel,py=y-ry*.2-Math.abs(Math.sin(a))*travel-age*rx*.4;
   c.fillStyle=i%3===0?'#ffd17e':'#c7ff9b';c.beginPath();c.arc(px,py,Math.max(.8,rx*(.035+(i%3)*.012))*Math.sqrt(fade),0,TAU);c.fill();
  }
 }
 c.restore()
}
return {active,draw,LIFE};
});

/* Opt-in groove roll: calibrated body-axis gyro; estimate turn count, not absolute motion or heading. */
(function(root){
class GrooveRoll {
 constructor(hz=800){this.hz=hz;this.reset()}
 reset(){this.state='place';this.steady=0;this.frames=0;this.bad=0;this.low=0;this.turns=0;this.signed=0;this.slow=0;this.fast=0;this.result=null;this.label='Set the ball on its green groove and hold still.'}
 get power(){return Math.round(Math.min(100,Math.max(4,16+this.turns*33)))}
 push(a,g,dt=1/this.hz){
  if(['done','unsafe'].includes(this.state))return;
  if(!a.every(Number.isFinite)||!g.every(Number.isFinite)){this.state='unsafe';this.label='Signal lost. Pick up the ball and try again.';return;}
  dt=Math.max(.0002,Math.min(.02,dt));const sp=Math.hypot(...g),mag=Math.hypot(...a),gs=mag/9.81,horizontal=Math.abs(a[1])/Math.max(mag,.01)<.38,axial=Math.abs(g[1])/Math.max(sp,.001)>.76;
  if(gs<.35)this.low+=dt;else this.low=0;
  if(this.low>.105||gs>4||sp>42){this.state='unsafe';this.label='Roll cancelled. Keep the ball on the floor and roll gently.';return;}
  if(this.state==='place'){if(horizontal&&gs>.8&&gs<1.2&&sp<.55)this.steady+=dt;else this.steady=0;if(this.steady>=.45){this.state='ready';this.label='Ready! Gently roll it along the green groove.'}return;}
  if(this.state==='ready'){
   if(horizontal&&axial&&sp>1.3&&gs>.55&&gs<2.8){this.fast+=dt;if(this.fast>=.075){this.state='rolling';this.turns=this.fast*Math.abs(g[1])/(2*Math.PI);this.signed=Math.sign(g[1])*this.turns;this.label='Rolling… let the ball stop.';}}else{this.fast=0;if(!horizontal&&sp<.8){this.state='place';this.steady=0;this.label='Place the green groove against the floor.'}}
   return;
  }
  if(this.state==='rolling'){
   this.frames+=dt;if(horizontal&&axial&&sp>.8&&gs>.45&&gs<2.8){const r=g[1]*dt/(2*Math.PI);this.turns+=Math.abs(r);this.signed+=r;this.slow=0;}
   else if(sp<.8)this.slow+=dt;else{this.bad+=dt;this.slow=0;}
   if(this.bad>.35||this.frames>8||this.turns>6){this.state='unsafe';this.label='Roll cancelled. Try a shorter, straight roll along the groove.';return;}
   if(this.slow>.36){if(this.turns>=.24&&Math.abs(this.signed)/this.turns>.75){this.state='done';this.result={turns:this.turns,power:this.power};this.label='Roll measured!';}else{this.reset();this.label='That was too short. Try a gentle roll of at least a few inches.'}}
  }
 }
}
root.BallZGolfRoll=GrooveRoll;if(typeof module!=='undefined')module.exports=GrooveRoll;
})(typeof globalThis!=='undefined'?globalThis:this);

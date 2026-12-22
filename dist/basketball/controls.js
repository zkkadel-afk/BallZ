/* One exclusive read-only adapter. Use Ball2 in both hands, red left and
 * blue right; lean to aim. The existing ButtonNavigation class alone
 * interprets color taps, qualified shake, and caught toss on menus.
 * Hoops does not launch from a toss, impact, gyro spin, or sensor gap.
 */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZBasketballControls=api})(globalThis,function(root){
'use strict';
const clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
const valid=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
const up=q=>{const n=Math.hypot(...q),[w,x,y,z]=q.map(v=>v/n);return [2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x)]};
const angle=u=>-Math.asin(clamp(u[1],-1,1));
const RECOVERY=Object.freeze({holdMs:180,hardMs:2200,freshMs:80,freshSeconds:.08});
const clock=()=>typeof root.performance?.now==='function'?root.performance.now():Date.now();
function deps(){
 let Impact=typeof ImpactDetector==='function'?ImpactDetector:root.ImpactDetector,Shake=typeof ShakeDetector==='function'?ShakeDetector:root.ShakeDetector,Internet=root.BallZInternet,Menu=root.BallZMenuMotion;
 if(typeof module==='object'&&module.exports){
  const d=require('../motion-events.js');Impact=Impact||d.ImpactDetector;Shake=Shake||d.ShakeDetector;Internet=Internet||require('../internet-engine.js');Menu=Menu||require('../console-controls/motion-menu-core.js');
 }
 return {Impact,Shake,Internet,Menu};
}
class Controls{
 constructor(callbacks={},options={}){
  this.cb=callbacks;this.now=options.now||clock;this.ready=false;this.mode='off';this.neutral=null;this.aim=0;this.sent=NaN;this.lastAt=null;this.state='off';this.progress=0;this.message='';this.faulted=false;
  const {Impact,Shake,Internet,Menu}=deps();
  this.available=!!(Impact&&Shake&&Internet?.MotionInput&&Menu?.ButtonNavigation);
  this.nav=this.available?new Menu.ButtonNavigation(new Internet.MotionInput({Impact,Shake}),Shake):null;
  this.reset();
 }
 emit(k,v){this.cb[k]?.(v)}
 snapshot(){return {mode:this.mode,state:this.state,ready:this.ready,aim:this.aim,progress:this.progress,message:this.message,neutral:this.neutral,recovering:!!this.hold,rejected:this.rejected||0}}
 info(state,message,progress=0){if(this.state===state&&this.message===message&&Math.floor(this.progress*10)===Math.floor(progress*10))return;
  this.state=state;this.message=message;this.progress=progress;this.emit('onStatus',this.snapshot())}
 reset(){this.nav?.stop();this.navAge=0;this.quiet=0;this.total=0;this.sentAge=0;this.low=0;this.lastAt=null;this.hold=null;this.invalidStreak=0}
 begin(){
  this.reset();this.faulted=false;this.rejected=0;
  if(this.mode==='off'){this.info('off','');return}
  if(!this.ready||!this.available){this.info('waiting','Connect Ball2');return}
  this.lastAt=this.now();this.nav.setGameplayPause(this.mode!=='menu');this.nav.start();
  this.info('settling',this.mode==='aim'?'Red left. Blue right. Hold still.':'Hold Ball2 still.');
 }
 setReady(ready){ready=!!ready;if(ready===this.ready)return this;this.ready=ready;
  if(ready)this.begin();else{
   this.neutral=null;
   if(this.mode!=='off')this.fault('connection');else this.reset();
  }
  return this;
 }
 activate(mode){if(!['off','menu','aim','power','flight'].includes(mode)||this.mode===mode)return this;
  this.mode=mode;
  if(mode==='off'||mode==='aim'){
   if(mode==='off')this.neutral=null;
   this.aim=0;this.sent=0;this.emit('onAim',0)
  }
  this.begin();return this;
 }
 recenter(){this.neutral=null;if(this.mode==='aim')this.begin();return this}
 get gameplay(){return ['aim','power','flight'].includes(this.mode)}
 startHold(t,cause){
  if(this.hold)return;
  this.hold={cause,since:this.lastAt??t,at:t,goodAt:null,seconds:0};
  this.nav.start();this.navAge=0;this.low=0;
  if(this.state!=='ready'){this.quiet=0;this.total=0;}
  this.emit('onDiagnostic',{event:'hold',cause,gapMs:Math.round(t-this.hold.since)});
 }
 health(t){
  if(!this.gameplay||!this.ready||this.lastAt===null)return true;
  const age=t-this.lastAt;
  if(age>=RECOVERY.hardMs||this.hold&&t-this.hold.since>=RECOVERY.hardMs){this.fault(this.hold?.cause||(this.invalidStreak?'invalid':'stale'));return false;}
  if(age>=RECOVERY.holdMs)this.startHold(t,this.invalidStreak?'invalid':'stale');
  return true;
 }
 fault(reason){
  const notify=this.mode!=='off'&&this.mode!=='menu'&&!this.faulted;
  const detail={event:'fault',cause:reason,gapMs:this.lastAt===null?null:Math.round(this.now()-this.lastAt),rejected:this.rejected||0};
  this.faulted=true;this.reset();this.info('waiting',reason==='connection'?'Reconnect Ball2':'Hold Ball2 still.');
  if(notify){this.emit('onDiagnostic',detail);this.emit('onFault',reason)}
 }
 tick(){if(this.gameplay)this.health(this.now());else if(this.mode!=='off'&&this.ready&&this.lastAt!==null&&this.now()-this.lastAt>760)this.fault('stale');return this.snapshot()}
 sample(a,g,dt,q){
  if(this.mode==='off'||!this.ready||!this.available)return;
  const t=this.now();
  const good=valid(a,3)&&valid(g,3)&&valid(q,4)&&Math.abs(Math.hypot(...q)-1)<=.06&&Number.isFinite(dt)&&dt>0&&dt<=.05;
  if(this.gameplay){
   if(!good){this.rejected++;this.invalidStreak++;this.startHold(t,'invalid');this.hold.goodAt=null;this.hold.seconds=0;this.nav.start();this.low=0;this.health(t);return;}
   if(!this.health(t))return;
   this.invalidStreak=0;
  }else{
   if(this.lastAt!==null&&t-this.lastAt>760){this.fault('stale');return}
   if(!good){this.fault('invalid');return}
  }
  this.lastAt=t;
  if(this.state==='waiting'){
   this.nav.start();this.quiet=0;this.total=0;this.info('settling',this.mode==='aim'?'Red left. Blue right. Hold still.':'Hold Ball2 still.')
  }
  const u=up(q),theta=angle(u),mag=Math.hypot(...a)/9.81,spd=Math.hypot(...g);
  this.low=mag<.35?this.low+dt:0;
  // A real low-g interval in gameplay cannot become a green-confirmed shot.
  if(this.mode!=='menu'&&this.low>=.12){this.fault('flight');return}
  // Keep the current aim and meter frozen; discard every queued tap until
  // both sample time and wall time prove a fresh, rearmed grip.
  if(this.hold){
   const h=this.hold,stable=mag>.82&&mag<1.18&&spd<.85;
   if(!stable){h.goodAt=null;h.seconds=0;this.nav.start();return;}
   if(h.goodAt===null)h.goodAt=t;
   h.seconds+=dt;this.nav.push(a,g,dt,u);const e=this.nav.frame();
   if(e.action==='fault'){this.fault(e.reason||'input');return;}
   if(t-h.goodAt<RECOVERY.freshMs||h.seconds<RECOVERY.freshSeconds||e.state!=='ready')return;
   this.hold=null;this.emit('onDiagnostic',{event:'recovered',cause:h.cause,gapMs:Math.round(t-h.since),rejected:this.rejected||0});
   return;
  }
  const mode=this.mode;
  if(mode==='aim'){
   if(this.neutral===null||this.state!=='ready'){
    const first=this.neutral===null,quiet=mag>.84&&mag<1.16&&spd<.8&&(first?Math.abs(theta)<.52:Math.abs(theta-this.neutral)<.28);
    if(quiet){this.quiet+=dt;this.total+=theta*dt}else{this.quiet=0;this.total=0}
    const wait=first?.22:.16;
    this.info('settling','Red left. Blue right. Hold still.',clamp(this.quiet/wait,0,1));
    if(this.quiet>=wait){if(first)this.neutral=this.total/this.quiet;this.info('ready','Lean to aim. Tap green to lock.',1);this.faulted=false;this.emit('onReady',this.snapshot())}
    if(this.mode!==mode)return;
   }else if(mag>.72&&mag<1.32&&spd<8){
    const a0=theta-this.neutral;const target=Math.sign(a0)*clamp((Math.abs(a0)-.055)/.47,0,1);
    this.aim+=(target-this.aim)*(1-Math.exp(-dt/.083));if(Math.abs(this.aim)<.004&&target===0)this.aim=0;
    this.sentAge+=dt;if(this.sentAge>=.024&&(Math.abs(this.aim-this.sent)>.009||(!this.aim&&this.sent))){this.sentAge=0;this.sent=this.aim;this.emit('onAim',this.aim)}
   }
  }
  this.nav.push(a,g,dt,u);this.navAge+=dt;
  if(this.navAge<.02&&!this.nav.fault)return;
  this.navAge=0;const e=this.nav.frame();
  if(e.action==='fault'){
   if(mode==='menu'){this.nav.start();this.info('settling','Hold Ball2 still.')}else this.fault(e.reason||'input');
   return;
  }
  if(mode!=='aim'){
   if(e.state==='ready'){
    const first=this.state!=='ready';this.faulted=false;
    this.info('ready',mode==='power'?'Tap green when the bar is green.':mode==='flight'?'Double-tap blue to pause.':'Tap red or blue to move. Tap green to choose.',1);
    if(first&&mode==='power')this.emit('onReady',this.snapshot());
   }else this.info('settling','Hold Ball2 still.');
  }
  if(this.mode!==mode||!e.action)return;
  if(e.action==='menu'){if(mode!=='menu')this.emit('onDiagnostic',{event:'gesture',cause:'double-blue'});this.emit('onAction','menu');return}
  if(mode==='menu'){this.emit('onAction',e.action);return}
  if(mode==='power'&&e.action==='left'){this.emit('onAction','reaim');return}
  if((mode==='aim'&&this.neutral!==null&&this.state==='ready'||mode==='power')&&e.action==='select'){
   // ButtonNavigation emits select when it has validated the groove hit
   // and gated repeats. It often reports settling on that exact frame.
   this.emit('onAction','select');return;
  }
  // Ignore all other gameplay actions. No toss/back or pole hit shoots.
 }
}
return {create:(cb,opts)=>new Controls(cb,opts),Controls,RECOVERY};
});

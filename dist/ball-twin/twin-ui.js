(function(){
'use strict';
const $=id=>document.getElementById(id),pageEl=$('twin'),canvas=$('twinCanvas'),M=window.BallZMotionEngine, R=M.R;
let session=new M.Session(),active=false,conn='disconnected',renderer=null,frame=0,lastSample=0,lastPaint=0,lastUI=0,side=false,demo=false,demoMove=null,demoState={position:[0,R,0],q:[0,0,0,1],state:'floor',yaw:0},replay=null,recordElapsed=0,wasReady=false,stale=false,contextLost=false,pendingCapture=null;
const captureMode=new URLSearchParams(location.search).get('twinlab')==='1';
$('twinCapture').hidden=!captureMode;pageEl.dataset.lab=String(captureMode);
const displayState={floor:'On the floor',held:'Holding',moving:'Following motion',twist:'Turning the ball',shake:'Shaking',flight:'In the air',orbit:'Body turn (estimated)'};
function text(el,v){if(el.textContent!==v)el.textContent=v;}
function setVisible(el,v){if(el.hidden===v)el.hidden=!v;}
function reset(){session=new M.Session();wasReady=false;stale=false;lastSample=performance.now();replay=null;renderer?.reset();text($('twinReplay'),'Replay');}
function playCue(){window.BallZConsoleTone?.('confirm');}
function makeRenderer(){if(renderer||contextLost)return;try{renderer=window.BallZTwinRenderer(canvas);$('twinRenderError').hidden=true;}catch(err){console.warn('Ball Twin renderer',err);$('twinRenderError').hidden=false;}}
function phaseChange(p){if(p===conn)return;const old=conn;conn=p;if(!['disconnected','error'].includes(p)){demo=false;demoMove=null;}if(p==='ready'||old==='ready'){
  if(session.recording){interruptCapture();}demo=false;demoMove=null;reset();}refresh();}
function refresh(){
 const ready=conn==='ready'&&!stale,aligned=ready&&session.ready,showDemo=demo&&!ready;
 pageEl.dataset.ready=String(aligned);
 setVisible($('twinSetup'),ready&&!session.ready);
 setVisible($('twinLive'),aligned||showDemo);
 setVisible($('twinDisconnected'),!ready&&!showDemo);
 setVisible($('twinDemoActions'),showDemo);
 setVisible($('twinStopDemo'),showDemo);
 setVisible($('twinDemo'),!ready&&!showDemo&&['disconnected','error'].includes(conn));
 setVisible($('twinConnect'),!ready&&!showDemo&&['disconnected','error'].includes(conn));
 setVisible($('twinReset'),aligned);
 setVisible($('twinReplay'),aligned);
 $('twinReplay').disabled=session.records.length<30;
 $('twinCaptureStart').disabled=conn!=='ready'||session.recording||!!pendingCapture;
 $('twinCaptureEnd').disabled=!session.recording&&!pendingCapture;
 $('twinReset').disabled=session.recording;
 if(ready&&!session.ready){
  const percent=Math.round(session.setupProgress*100);$('twinProgressFill').style.width=percent+'%';$('twinProgress').setAttribute('aria-valuenow',String(percent));
  text($('twinProgressText'),percent>0?'Hold still… '+percent+'%':session.redUp>.9?'Keep it still.':'Turn the red side upward.');
  text($('twinStatusText'),'Set floor reference');
 }else if(aligned){
  text($('twinStatusText'),replay?'Replay · half speed':'Live · '+(displayState[session.state]||'Ready'));
  text($('twinLiveTitle'),replay?'Watch your move':'You’re in control.');
  text($('twinLiveText'),replay?'Replay of your last few seconds.':'Lift, twist, sweep your arm or turn slowly. If you have clear space, try a gentle toss and catch.');
  if(!wasReady){wasReady=true;playCue();}
 }else if(showDemo){text($('twinStatusText'),'Demo · simulated');text($('twinLiveTitle'),'See how it moves.');text($('twinLiveText'),'Try a few simulated moves. Connect your Ball2 for live control.');}
 else{
  text($('twinStatusText'),stale?'Motion signal paused':conn==='calibrating'?'Matching your ball':conn==='connecting'||conn==='reconnecting'?'Connecting…':'Ball disconnected');
  text($('twinDisconnectedTitle'),conn==='calibrating'?'Match your ball first.':stale?'Waiting for motion.':conn==='connecting'||conn==='reconnecting'?'Connecting…':'Meet your twin.');
  text($('twinDisconnectedText'),conn==='calibrating'?'Follow the brief alignment prompt above. Then place the ball red-side up.':stale?'Hold the ball still and wait for the signal to resume.':'Connect Ball2 to bring your movements into this world.');
 }
 if(captureMode&&session.recording){recordElapsed=session.t-session.traceStart;text($('twinCaptureStatus'),'Recording '+recordElapsed.toFixed(1)+'s · '+session.rawTrace.length+' samples');}
}
function demoTick(now){
 if(!demoMove)return demoState;
 const {action,start,from}=demoMove,t=(now-start)/1000,f=Math.min(1,t/.95),e=f*f*(3-2*f),a=t*4;
 if(action==='lift'){demoState={position:[0,from.position[1]+(1.1-from.position[1])*e,0],q:[0,0,0,1],state:f<1?'moving':'held',yaw:0};if(f===1)demoMove=null;}
 if(action==='twist'){demoState={position:[0,1.05,0],q:[Math.sin(t*2.7),0,0,Math.cos(t*2.7)],state:'twist',yaw:0};if(t>2)demoMove=null;}
 if(action==='shake'){demoState={position:[Math.sin(t*22)*.20,1.05+Math.sin(t*15)*.05,0],q:[Math.sin(t*7)*.15,0,0,Math.sqrt(1-(Math.sin(t*7)*.15)**2)],state:'shake',yaw:0};if(t>1.5){demoState.position=[0,1.05,0];demoMove=null;}}
 if(action==='toss'){const ft=Math.min(1,t/.85),y=1.05+Math.sin(Math.PI*ft)*.96;demoState={position:[.08,y,0],q:[Math.sin(ft*Math.PI),0,0,Math.cos(ft*Math.PI)],state:ft<1?'flight':'held',yaw:0};if(ft===1)demoMove=null;}
 if(action==='turn'){const theta=Math.min(Math.PI*2,t*Math.PI*.75);demoState={position:[.65*Math.cos(theta),1.25,-.65*Math.sin(theta)],q:[0,Math.sin(theta/2),0,Math.cos(theta/2)],state:'orbit',orbit:true,yaw:theta};if(theta>=Math.PI*2)demoMove=null;}
 if(action==='bounce'){const ft=t% .62/.62;let y=R+Math.sin(ft*Math.PI)*.82;demoState={position:[.18,y,.08],q:[Math.sin(a),0,0,Math.cos(a)],state:'flight',yaw:0};if(t>1.86){demoState.position=[.18,R,.08];demoState.state='floor';demoMove=null;}}
 return demoState;
}
function loop(now){if(!active)return;frame=requestAnimationFrame(loop);if(document.hidden)return;
 if(conn==='ready'&&!demo&&now-lastSample>1300&&!stale){stale=true;replay=null;refresh();}
 if(now-lastPaint<23)return;lastPaint=now;
 let state=demo?demoTick(now):conn==='ready'?session.snapshot():{position:[0,1.06,0],q:[0,0,0,1],state:'held',yaw:0};
 if(replay){const time=replay.frames[0].t+(now-replay.start)/2000;while(replay.index<replay.frames.length-1&&replay.frames[replay.index].t<time)replay.index++;const s=replay.frames[replay.index];state={position:s.p,q:s.q,state:s.state,yaw:s.yaw,orbit:s.orbit,orbitPose:s.orbitPose};if(time>=replay.frames.at(-1).t+.35){replay=null;text($('twinReplay'),'Replay');}}
 if(renderer)try{renderer.draw(state,now,side);}catch(err){console.warn('Ball Twin draw',err);renderer.dispose();renderer=null;$('twinRenderError').hidden=false;}
 if(now-lastUI>100){lastUI=now;refresh();}
}
function interruptCapture(){if(!session.recording)return;pendingCapture=session.stopCapture();text($('twinCaptureStatus'),'Recording interrupted · save the capture.');}
function saveCapture(){if(!session.recording&&!pendingCapture)return;let payload=pendingCapture||session.stopCapture();pendingCapture=null;payload.clientTime=new Date().toISOString();payload.version='motion-v1';const link=document.createElement('a'),URLx=URL.createObjectURL(new Blob([JSON.stringify(payload)],{type:'application/json'}));link.href=URLx;link.download='BallZ-twin-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(URLx),3000);text($('twinCaptureStatus'),'Saved '+payload.rawSamples.length+' sensor samples · '+payload.events.length+' events');refresh();}
$('twinConnect').addEventListener('click',()=>$('connect').click());
$('twinDemo').addEventListener('click',()=>{if(conn==='ready')return;demo=true;demoMove=null;demoState={position:[0,R,0],q:[0,0,0,1],state:'floor',yaw:0};renderer?.reset();refresh();});
$('twinStopDemo').addEventListener('click',()=>{demo=false;demoMove=null;reset();refresh();});
$('twinDemoActions').addEventListener('click',e=>{const b=e.target.closest('button[data-demo]');if(b&&demo)demoMove={action:b.dataset.demo,start:performance.now(),from:demoState};});
$('twinReplay').addEventListener('click',()=>{if(replay){replay=null;text($('twinReplay'),'Replay');return;}if(session.records.length<30)return;replay={frames:session.records.slice(-250),start:performance.now(),index:0};text($('twinReplay'),'Return live');});
$('twinView').addEventListener('click',()=>{side=!side;$('twinView').setAttribute('aria-pressed',String(side));text($('twinView'),side?'Front view':'Side view');});
$('twinReset').addEventListener('click',()=>{if(!session.recording){reset();refresh();}});
$('twinCaptureStart').addEventListener('click',()=>{if(conn==='ready'&&!pendingCapture){session.startCapture($('twinTestLabel').value);text($('twinCaptureStatus'),'Recording 0.0s');refresh();}});
$('twinCaptureEnd').addEventListener('click',saveCapture);
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();contextLost=true;renderer=null;$('twinRenderError').hidden=false;});
canvas.addEventListener('webglcontextrestored',()=>{contextLost=false;if(active)makeRenderer();});
document.addEventListener('visibilitychange',()=>{if(active&&document.hidden){lastSample=0;stale=true;replay=null;}});
window.BallZTwin={
 get active(){return active;},
 enter(p){if(active)return;active=true;conn=p;demo=false;side=false;reset();makeRenderer();refresh();frame=requestAnimationFrame(loop);if(typeof remoteOn!=='undefined'&&remoteOn&&typeof remoteStop==='function')remoteStop('Remote turned off for Ball Twin.');},
 leave(){if(!active)return;active=false;cancelAnimationFrame(frame);if(session.recording)interruptCapture();demo=false;replay=null;renderer?.reset();},
 phase:phaseChange,
 sample(a,g,q,dt){if(!active||conn!=='ready'||document.hidden)return;const now=performance.now();if(stale){stale=false;if(session.recording)interruptCapture();reset();}lastSample=now;session.push(a,g,q,dt);}
};
})();

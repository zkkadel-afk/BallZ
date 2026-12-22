const labels={disconnected:'Ball disconnected',connecting:'Connecting',reconnecting:'Reconnecting',calibrating:'Match your ball',ready:'Ball connected',error:'Connection needs attention'};
let page='home',round=null;
const liveFlight=new FlightMetrics(800);
function best(k){try{return Number(localStorage.getItem('ballz-best-'+k))||0}catch{return 0}}
function record(k,v){if(v>best(k)){try{localStorage.setItem('ballz-best-'+k,v)}catch{}}updateBest();}
function updateBest(){$('colorBest').textContent='Best: '+best('color');$('spinBest').textContent='Best: '+best('spin').toFixed(1);}
function onPhase(p,detail){
 if(p!=='ready'){liveFlight.reset();renderFlight(false);}
 $('connectionStatus').textContent=labels[p];$('connectionDetail').textContent=detail;
 $('connectionDot').className='dot '+(p==='ready'?'ready':p==='disconnected'||p==='error'?'':'wait');
 $('connect').hidden=['ready','calibrating','connecting','reconnecting'].includes(p);$('disconnect').hidden=p==='disconnected';$('calibration').hidden=p!=='calibrating';
 $('heroConnect').textContent=p==='ready'?'Open motion lab':p==='disconnected'||p==='error'?'Connect your ball':'Connecting…';
 $('heroConnect').disabled=['connecting','calibrating','reconnecting'].includes(p);
 $('colorStart').disabled=p!=='ready'||round?.type==='color';$('spinStart').disabled=p!=='ready'||round?.type==='spin';$('recenter').disabled=p!=='ready';
 if(typeof golfPhase==='function')golfPhase(p);if(typeof pricePhase==='function')pricePhase(p);if(typeof remotePhase==='function')remotePhase(p);if(typeof testPhase==='function')testPhase(p);if(typeof studioPhase==='function')studioPhase(p);if(p!=='ready'&&round)finish('Connection interrupted. Try again when ready.',false);
}
function showPage(p){const previousPage=page;if(!['home','lab','color','spin','tests','studio','remote','price','golf'].includes(p))p='home';if(round&&p!==page)finish('Round ended.',false);if(page==='tests'&&p!==page&&typeof testLeave==='function')testLeave();if(['studio','lab'].includes(page)&&p!==page&&typeof studioLeave==='function')studioLeave();page=p;for(const el of document.querySelectorAll('.page'))el.hidden=el.id!==p;for(const el of document.querySelectorAll('.nav'))el.classList.toggle('active',el.dataset.page===p);try{history.replaceState(null,'','#'+p);window.scrollTo(0,0)}catch{}if(typeof remotePageChange==='function'){remotePageChange(previousPage,p);if(p==='remote'){remoteRead();remoteRenderGestures();remoteUpdateUI();}}if(typeof pricePage==='function')pricePage(previousPage,p);if(typeof golfPage==='function')golfPage(previousPage,p);}
document.querySelectorAll('[data-page]').forEach(el=>el.addEventListener('click',()=>showPage(el.dataset.page)));
$('brand').onclick=e=>{e.preventDefault();showPage('home')};
window.addEventListener('hashchange',()=>showPage(location.hash.slice(1)));
$('connect').onclick=chooseDevice;$('disconnect').onclick=disconnectBall;
$('heroConnect').onclick=()=>phase==='ready'?showPage('lab'):chooseDevice();
$('recenter').onclick=()=>recenter(false);$('tiltOnly').onclick=()=>{tiltMode=true;stationary=null;status('Tilt-only alignment · hold still');};
$('reset').onclick=()=>{turns=0;clearTaps();liveFlight.reset();renderFlight(phase==='ready');};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(JSON.stringify({packets,samples:decoder?.samples??0,header:decoder?.header,heads,logs,gyro,accel,turns,calDone,tiltMode,tapCounts,tapHistory,orientation:q},null,2));$('copy').textContent='Copied';setTimeout(()=>$('copy').textContent='Copy diagnostics',1500)}catch{$('copy').textContent='Copy failed';}};
function target(){round.target=Math.random()<.5?'red':'blue';$('colorTarget').dataset.color=round.target;$('colorCue').textContent='Tap '+round.target;$('colorMessage').textContent='Tap the matching hemisphere';}
function start(k){if(phase!=='ready'||round)return;if(typeof remoteOn!=='undefined'&&remoteOn)remoteStop('Remote turned off for game play.');round={type:k,score:0,end:performance.now()+(k==='color'?20000:15000)};if(k==='color'){$('colorScore').textContent='0';target();}else{$('spinScore').textContent='0.0';$('vaultCircle').style.setProperty('--progress','0%');$('vaultText').textContent='Locked';$('spinMessage').textContent='Spin the ball to charge the vault.';}$('colorStart').disabled=true;$('spinStart').disabled=true;}
function finish(message,save=true){if(!round)return;const r=round;round=null;if(save)record(r.type,r.score);if(r.type==='color'){$('colorCue').textContent=message?'Round ended':'Time!';$('colorTarget').dataset.color='';$('colorMessage').textContent=message||'Score: '+r.score;}else{$('spinMessage').textContent=message||'Time! '+r.score.toFixed(1)+' rotations';}$('colorStart').disabled=phase!=='ready';$('spinStart').disabled=phase!=='ready';}
function onTap(t){if(typeof studioTap==='function')studioTap(t);if(round?.type!=='color'||performance.now()>=round.end)return;if(t.color===round.target){round.score++;$('colorScore').textContent=round.score;target();}else if(t.color!=='groove'){$('colorMessage').textContent='Wrong side — try again';}}
function onMotion(sp,dt){if(typeof golfSample==='function')golfSample(accel,gyro,dt);if(typeof priceSample==='function')priceSample(accel,gyro,dt);if(typeof remoteSample==='function')remoteSample(accel,gyro);liveFlight.push(accel,gyro);if(typeof studioSample==='function')studioSample();if(round?.type!=='spin'||performance.now()>=round.end)return;if(sp>1.5){round.score+=sp*dt/(2*Math.PI);if(round.score>=8){round.score=8;$('spinScore').textContent='8.0';$('vaultCircle').style.setProperty('--progress','100%');$('vaultText').textContent='Unlocked!';finish('Vault unlocked!');}}}
$('colorStart').onclick=()=>start('color');$('spinStart').onclick=()=>start('spin');
const ctx=$('sphere').getContext('2d'),size=340,cx=170,rad=134,frame=ctx.createImageData(size,size),normals=[],data=frame.data;
for(let y=0;y<size;y++)for(let x=0;x<size;x++){let nx=(x-cx+.5)/rad,ny=(cx-y-.5)/rad,d=nx*nx+ny*ny;if(d<=1){let nz=Math.sqrt(1-d),shade=.66+.34*Math.max(0,(-.35*nx+.5*ny+.79*nz));normals.push([4*(y*size+x),nx,ny,nz,shade]);}}
const colors={blue:[42,115,228],red:[226,54,64],groove:[83,219,91]},clamp=x=>Math.min(1,Math.max(-1,x)),deg=x=>x*180/Math.PI;
function renderFlight(ready){
 const f=ready?liveFlight.latest:null;
 $('flightAirtime').textContent=f?f.airtimeSeconds.toFixed(2)+' s':'—';
 $('flightHeight').textContent=f?(f.equalHeightEstimateM*3.28084).toFixed(2)+' ft':'—';
 $('flightSpeed').textContent=f?(f.verticalLaunchEstimateMps*2.23694).toFixed(1)+' mph':'—';
 $('liveRPM').textContent=ready?(mag(gyro)*60/(2*Math.PI)).toFixed(0)+' RPM':'—';
 const text=!ready?'Connect and align your ball to measure a toss.':liveFlight.inFlight?'Free-flight candidate in progress…':f?`${liveFlight.count} flight candidate${liveFlight.count===1?'':'s'} completed · latest shown`:'Make a small, controlled upward toss and catch at the same height.';
 if($('flightStatus').textContent!==text)$('flightStatus').textContent=text;
}
let lastDraw=0;
function redraw(now=0){requestAnimationFrame(redraw);if(now-lastDraw<32)return;lastDraw=now;
 if(round){let secs=Math.max(0,(round.end-now)/1000);$(round.type+'Time').textContent=secs.toFixed(1);if(round.type==='spin'){$('spinScore').textContent=round.score.toFixed(1);$('vaultCircle').style.setProperty('--progress',Math.min(100,round.score/8*100)+'%');}if(secs<=0)finish();}
 if(phase==='calibrating')$('calProgress').textContent=stationary?Math.round(stationary.n/8)+'% aligned':'Waiting for a steady ball…';
 if(typeof golfFrame==='function')golfFrame(now);if(typeof priceFrame==='function')priceFrame(now);if(typeof remoteFrame==='function')remoteFrame(now);if(page==='tests')testFrame(now);if(page==='studio'||page==='lab')studioFrame(now);if(page!=='lab')return;renderFlight(phase==='ready');
 let n=decoder?.samples??0,sp=mag(gyro),pole=rotate([0,1,0]);
 $('samples').textContent=n.toLocaleString();$('omega').textContent=sp.toFixed(2);$('turns').textContent=turns.toFixed(2);
 $('tilt').textContent=calDone?deg(Math.asin(Math.abs(clamp(pole[1])))).toFixed(1)+'°':'—';$('offGroove').textContent=calDone&&sp>.2?deg(Math.acos(Math.abs(clamp(gyro[1]/sp)))).toFixed(1)+'°':'—';
 $('axes').textContent='Accel XYZ: '+accel.map(x=>x.toFixed(2)).join('  ')+' / Gyro XYZ: '+gyro.map(x=>x.toFixed(2)).join('  ');
 $('orientationHint').textContent=phase==='ready'?(tiltMode?'Tilt aligned · heading approximate':'Aligned · tap either color'):phase==='calibrating'?'Hold your ball still to align':'Waiting for live motion';
 $('red').textContent=tapCounts.red;$('blue').textContent=tapCounts.blue;let flash=$('tapFlash');if(lastTap){flash.dataset.color=lastTap.color;flash.textContent=(lastTap.color==='groove'?'Near groove':lastTap.color[0].toUpperCase()+lastTap.color.slice(1)+' tap')+' · '+lastTap.force.toFixed(1)+' g';}else{flash.dataset.color='';flash.textContent='Tap either side';}
 for(const [i,x,y,z,shade] of normals){let d=pole[0]*x+pole[1]*y+pole[2]*z,color=Math.abs(d)<.065?colors.groove:d>0?colors.blue:colors.red;data[i]=color[0]*shade;data[i+1]=color[1]*shade;data[i+2]=color[2]*shade;data[i+3]=255;}ctx.putImageData(frame,0,0);
}
setInterval(()=>{const n=decoder?.samples??0;$('rate').textContent=phase==='ready'||phase==='calibrating'?Math.max(0,n-lastCount):0;lastCount=n;},1000);
showPage(location.hash.slice(1));updateBest();onPhase(phase,'Connect once, play anything');redraw();restoreDevice();

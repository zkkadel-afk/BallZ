/* Temporary: measure frame hitches around the Racing start in headless Chrome. */
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function main(){
 let pages;for(let i=0;i<300;i++){try{pages=await(await fetch('http://127.0.0.1:9222/json/list')).json();if(pages.find(p=>p.type==='page'))break}catch{}await sleep(100)}
 const socket=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
 await new Promise((res,rej)=>{socket.onopen=res;socket.onerror=rej});
 let seq=0;const pending=new Map();const logs=[];
 socket.onmessage=e=>{const r=JSON.parse(e.data);if(r.method==='Runtime.exceptionThrown')logs.push(JSON.stringify(r.params.exceptionDetails).slice(0,400));if(!r.id)return;const cb=pending.get(r.id);if(cb){pending.delete(r.id);r.error?cb.reject(Error(JSON.stringify(r.error))):cb.resolve(r.result)}};
 const cdp=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;const timer=setTimeout(()=>{pending.delete(id);reject(Error('timeout '+method))},20000);pending.set(id,{resolve:v=>{clearTimeout(timer);resolve(v)},reject:e=>{clearTimeout(timer);reject(e)}});socket.send(JSON.stringify({id,method,params}))});
 const ev=async expression=>{const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
 await cdp('Runtime.enable');await cdp('Network.enable');await cdp('Network.setCacheDisabled',{cacheDisabled:true});
 await cdp('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
 // Throttle the CPU like a modest TV laptop so hitches show.
 await cdp('Emulation.setCPUThrottlingRate',{rate:2});
 const probe=`(()=>{window.__fr=[];window.__lt=[];let last=performance.now();const tick=t=>{window.__fr.push([t,t-last,window.BallZRacing?.state||window.BallZRacingDuo?.state||'']);last=t;requestAnimationFrame(tick)};requestAnimationFrame(tick);
  try{new PerformanceObserver(l=>{for(const e of l.getEntries())window.__lt.push([e.startTime,e.duration])}).observe({type:'longtask',buffered:true})}catch{}return true})()`;
 const report=async label=>{
  const r=await ev(`(()=>{const f=window.__fr,start=f.findIndex(x=>x[2]==='countdown'||x[2]==='count');const raceAt=f.findIndex(x=>x[2]==='race');
   const win=f.slice(Math.max(0,start-10),raceAt<0?f.length:Math.min(f.length,raceAt+240));const d=win.map(x=>x[1]).sort((a,b)=>a-b);
   const race=f.slice(raceAt,raceAt+240).map(x=>x[1]).sort((a,b)=>a-b);
   const q=window.BallZRacing?.diagnostics?.()?.renderQuality;
   return JSON.stringify({frames:win.length,max:Math.round(d.at(-1)||0),p95:Math.round(d[Math.floor(d.length*.95)]||0),over50:d.filter(x=>x>50).length,over100:d.filter(x=>x>100).length,raceMax:Math.round(race.at(-1)||0),raceOver50:race.filter(x=>x>50).length,longtasks:window.__lt.filter(x=>x[0]>(f[Math.max(0,start-10)]?.[0]||0)).map(x=>Math.round(x[1])).slice(0,12)})})()`);
  console.log('MEASURE',label,r);
 };
 if(process.env.PROFILE){for(const course of ['metro','alpine','coast']){
  await cdp('Page.navigate',{url:'http://127.0.0.1:8765/index.html?devDemo=1&m='+Date.now()+'#racing'});
  for(let i=0;i<150&&!(await ev('!!(window.BallZRaceScene&&window.BallZRacingPhysics)').catch(()=>false));i++)await sleep(100);
  await sleep(1500);
  const r=await ev(`(async()=>{const c=document.createElement('canvas');c.style.cssText='position:fixed;inset:0;width:100vw;height:100vh;z-index:2147483647';document.body.append(c);
   const P=window.BallZRacingPhysics,S=window.BallZRaceScene,scene=S.create(c);scene.preload?.();await new Promise(q=>setTimeout(q,1500));
   const prof={};for(const m of ['background','road','speedEffects']){const o=scene[m].bind(scene);scene[m]=(...a)=>{const t=performance.now();const v=o(...a);prof[m]=(prof[m]||0)+performance.now()-t;return v}}
   const race=new P.Race({course:'${course}',mode:'easy',players:1,physical:false,kart:true});const slow=[];
   for(let k=0;k<420;k++){const phase=k<30?'countdown':'race';if(phase==='race')race.step(1/30,0);const f=race.frame(phase);f.renderTime=k/30;for(const m in prof)prof[m]=0;const t=performance.now();scene.render(f);const ms=performance.now()-t;
    if(ms>25)slow.push([k,Math.round(race.progress),Math.round(ms),Math.round(prof.background||0),Math.round(prof.road||0),Math.round(prof.speedEffects||0),scene.width+'x'+scene.height,scene.renderQuality]);if(k%10===0)await new Promise(q=>setTimeout(q,0))}
   return JSON.stringify(slow.slice(0,25))})()`);
  console.log('PROFILE',course,r);
 }socket.close();return}
 for(const [course,rights] of [['coast',0],['alpine',1],['metro',2]]){try{console.log('step',course);
  await cdp('Page.navigate',{url:'http://127.0.0.1:8765/index.html?devDemo=1&m='+Date.now()+'#racing'});
  for(let i=0;i<150&&!(await ev('!!window.BallZRacing').catch(()=>false));i++)await sleep(100);
  await sleep(2500);await ev(probe);
  await ev(`(window.BallZRacing.enter(),true)`);await sleep(600);
  for(let i=0;i<rights;i++){await ev(`(window.BallZRacing.action('right'),true)`);await sleep(250)}
  await ev(`(window.BallZRacing.action('select'),true)`);await sleep(600);await ev(`(window.BallZRacing.action('select'),true)`);
  for(let i=0;i<120&&(await ev('window.BallZRacing.state'))!=='race';i++)await sleep(100);
  await sleep(5000);await report(course);
 }catch(e){console.log('fail',course,e.message)}}
 // 2-Ball Racing with keyboard.
 try{console.log('step duo');
 await cdp('Page.navigate',{url:'http://127.0.0.1:8765/index.html?devDemo=1&m='+Date.now()+'#racing-duo'});
 for(let i=0;i<150&&!(await ev('!!window.BallZRacingDuo').catch(()=>false));i++)await sleep(100);
 await sleep(2500);await ev(probe);
 await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
 for(let i=0;i<120&&(await ev('String(window.BallZRacingDuo.state)'))!=='race';i++)await sleep(100);
 console.log('duo state',await ev('String(window.BallZRacingDuo.state)'));
 await sleep(5000);await report('duo');
 }catch(e){console.log('fail duo',e.message)}
 // Direct render timing: the same countdown + race frames from a fresh page,
 // without and with the loading step (menu time of 2 s given to both).
 for(const course of ['coast','alpine','metro'])for(const withWarm of [false,true]){try{
  await cdp('Page.navigate',{url:'http://127.0.0.1:8765/index.html?devDemo=1&m='+Date.now()+'#racing'});
  for(let i=0;i<150&&!(await ev('!!(window.BallZRaceScene&&window.BallZRacingPhysics)').catch(()=>false));i++)await sleep(100);
  await sleep(1500);
  const r=await ev(`(async()=>{const c=document.createElement('canvas');c.style.cssText='position:fixed;inset:0;width:100vw;height:100vh;z-index:2147483647';document.body.append(c);
   const P=window.BallZRacingPhysics,S=window.BallZRaceScene,scene=S.create(c);scene.preload?.();await new Promise(q=>setTimeout(q,2000));
   const race=new P.Race({course:'${course}',mode:'easy',players:1,physical:false,kart:true});
   let warmMs=0;if(${withWarm}&&scene.warm){const t=performance.now();const fr=[];const w=new P.Race({course:'${course}',mode:'easy',players:1,physical:false,kart:true});for(const at of [.14,.3,.46,.62,.78,.92,0]){w.progress=at*w.track.length;fr.push(w.frame('countdown'))}await scene.warm('${course}',fr);warmMs=performance.now()-t}
   const times=[],pop=[];const t0=performance.now();
   for(let k=0;k<200;k++){const phase=k<40?'countdown':'race';if(phase==='race')race.step(1/30,0);const f=race.frame(phase);f.renderTime=k/30;const t=performance.now();scene.render(f);times.push(performance.now()-t);pop.push(scene.assetsReady?.()||'');if(k%10===0)await new Promise(q=>setTimeout(q,0))}
   const raceT=times.slice(40).slice().sort((a,b)=>a-b),all=times.slice().sort((a,b)=>a-b);
   return JSON.stringify({warmMs:Math.round(warmMs),firstRace:Math.round(times[40]),raceMax:Math.round(raceT.at(-1)),raceMedian:Math.round(raceT[raceT.length>>1]),over2xMedian:raceT.filter(x=>x>raceT[raceT.length>>1]*2).length,countdownMax:Math.round(Math.max(...times.slice(0,40))),assetsChanged:new Set(pop).size-1,stamps:[...new Set(pop)].join(',')})})()`);
  console.log('RENDER',course,withWarm?'with-loading':'without',r);
 }catch(e){console.log('fail render',course,e.message)}}
 console.log('logs',logs.join('\n'));
 socket.close();
}
main().catch(e=>{console.error(e);process.exit(1)});

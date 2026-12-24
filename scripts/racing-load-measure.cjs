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
 console.log('logs',logs.join('\n'));
 socket.close();
}
main().catch(e=>{console.error(e);process.exit(1)});

/* Temporary: measure frame hitches around Putt Club hole starts in headless Chrome. */
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function main(){
 let pages;for(let i=0;i<300;i++){try{pages=await(await fetch('http://127.0.0.1:9222/json/list')).json();if(pages.find(p=>p.type==='page'))break}catch{}await sleep(100)}
 const socket=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
 await new Promise((res,rej)=>{socket.onopen=res;socket.onerror=rej});
 let seq=0;const pending=new Map();const logs=[];
 socket.onmessage=e=>{const r=JSON.parse(e.data);if(r.method==='Runtime.exceptionThrown')logs.push(JSON.stringify(r.params.exceptionDetails).slice(0,400));if(r.method==='Runtime.consoleAPICalled'&&r.params.type!=='debug')logs.push(r.params.type+': '+r.params.args.map(a=>a.value??a.description).join(' ').slice(0,300));if(!r.id)return;const cb=pending.get(r.id);if(cb){pending.delete(r.id);r.error?cb.reject(Error(JSON.stringify(r.error))):cb.resolve(r.result)}};
 const cdp=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;const timer=setTimeout(()=>{pending.delete(id);reject(Error('timeout '+method))},60000);pending.set(id,{resolve:v=>{clearTimeout(timer);resolve(v)},reject:e=>{clearTimeout(timer);reject(e)}});socket.send(JSON.stringify({id,method,params}))});
 const ev=async expression=>{const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails).slice(0,600));return r.result.value};
 await cdp('Runtime.enable');await cdp('Network.enable');await cdp('Network.setCacheDisabled',{cacheDisabled:true});
 await cdp('Emulation.setDeviceMetricsOverride',{width:Number(process.env.W||640),height:Number(process.env.H||360),deviceScaleFactor:1,mobile:false});
 await cdp('Emulation.setCPUThrottlingRate',{rate:Number(process.env.CPU||2)});
 const page=process.env.PAGE||'putt-club.html';
 for(const region of (process.env.REGIONS||'0,1,2,3,4').split(',').map(Number)){try{
  await cdp('Page.navigate',{url:`http://127.0.0.1:8765/${page}?devDemo=1&m=${Date.now()}${page==='index.html'?'#golf':''}`});
  for(let i=0;i<200&&!(await ev('typeof golfRequestStart==="function"&&!!window.BallZGolfWorld').catch(()=>false));i++)await sleep(100);
  await sleep(2500);
  await ev(`(()=>{window.__fr=[];window.__lt=[];window.__ev=[];window.__mark=0;window.__cnt={};let last=performance.now();
   window.__ld=[];let wasLoading=null;const tick=t=>{window.__fr.push([t,t-last]);last=t;const l=typeof golfLoading!=='undefined'?golfLoading:false;if(l!==wasLoading){window.__ld.push([t,l]);wasLoading=l}requestAnimationFrame(tick)};requestAnimationFrame(tick);setInterval(()=>{const l=typeof golfLoading!=='undefined'?golfLoading:false;if(l!==wasLoading){window.__ld.push([performance.now(),l]);wasLoading=l}},5);
   try{new PerformanceObserver(l=>{for(const e of l.getEntries())window.__lt.push([e.startTime,e.duration])}).observe({type:'longtask',buffered:false})}catch{}
   const wrap=(obj,name,label)=>{const o=obj[name];if(!o||o.__w)return;const f=function(...a){const t=performance.now();const v=o.apply(this,a);const d=performance.now()-t;(window.__cnt[label]=window.__cnt[label]||[0,0]);window.__cnt[label][0]++;window.__cnt[label][1]+=d;if(d>4)window.__ev.push([t,label,Math.round(d)]);return v};f.__w=1;obj[name]=f};
   const W=BallZGolfWorld.World.prototype;wrap(W,'load','load');wrap(W,'draw','draw');wrap(W,'shadowMap','shadowMap');wrap(W,'prepare','prepare');
   wrap(BallZGolfWorld,'scene','scene');if(window.PuttCamera)wrap(PuttCamera,'visibilityIndex','visIndex');
   if(window.CloverCourseView){wrap(CloverCourseView,'paint','cloverPaint');wrap(CloverCourseView,'deck','deck')}
   if(window.PuttTourArt)wrap(PuttTourArt,'paintMotion','paintMotion');
   const G=WebGLRenderingContext.prototype;for(const n of ['texImage2D','generateMipmap','bufferData','linkProgram','drawArrays','readPixels'])wrap(G,n,n);
   return true})()`);
  await ev(`(showPage('golf'),golfRegion=${region},true)`).catch(e=>console.log('nav',e.message));await sleep(2000);
  const holes=Number(process.env.HOLES||3);
  for(let h=0;h<holes;h++){
   const start=await ev(`(()=>{const t=performance.now();window.__mark=t;window.__cnt={};${h===0?'globalThis.PuttRoundSave?.clear();golfStart(false)':'golfNextHole()'};return t})()`);
   if(process.env.SHOTS){for(const at of (h===0?[250,900]:[60])){await sleep(at);const shot=await cdp('Page.captureScreenshot',{format:'jpeg',quality:55});console.log('SHOT',region,h,at,(await ev('String(golfLoading)')),shot.data);}
    for(let i=0;i<120&&(await ev('golfLoading'));i++)await sleep(100);await sleep(700);const shot=await cdp('Page.captureScreenshot',{format:'jpeg',quality:55});console.log('SHOT',region,h,'intro',(await ev('String(golfLoading)')),shot.data);}
   await sleep(Number(process.env.WAIT||6000));
   const r=await ev(`(()=>{const s=${start},f=window.__fr.filter(x=>x[0]>=s),d=f.map(x=>x[1]).sort((a,b)=>a-b);
    const slow=f.filter(x=>x[1]>45).map(x=>Math.round(x[0]-s)+':'+Math.round(x[1]));
    const lo=window.__ld.filter(x=>x[0]>=s-5);const doneAt=(lo.find(x=>x[1]===false&&x[0]>s)||[s])[0];const after=window.__ev.filter(x=>x[0]>=doneAt&&!['draw'].includes(x[1])).map(x=>Math.round(x[0]-s)+' '+x[1]+' '+x[2]+'ms');const ev=window.__ev.filter(x=>x[0]>=s-5).map(x=>Math.round(x[0]-s)+' '+x[1]+' '+x[2]+'ms');
    return JSON.stringify({loadMs:Math.round(doneAt-s),afterLoad:after.slice(0,30),hole:golfCourse?.name,theme:golfCourse?.theme,state:golfState,frames:f.length,median:Math.round(d[d.length>>1]||0),p95:Math.round(d[Math.floor(d.length*.95)]||0),max:Math.round(d.at(-1)||0),slow:slow.slice(0,20),longtasks:window.__lt.filter(x=>x[0]>=s).map(x=>Math.round(x[0]-s)+':'+Math.round(x[1])).slice(0,15),events:ev.slice(0,60),cnt:Object.fromEntries(Object.entries(window.__cnt).map(([k,v])=>[k,v[0]+'/'+Math.round(v[1])])),diag:{page:typeof page!=='undefined'?page:'?',world:!!golfWorld,failed:golfWorldFailed,hidden:document.hidden,intro:golfIntroAt,vp:(()=>{const r=document.getElementById('golfViewport')?.getBoundingClientRect();return r?Math.round(r.width)+'x'+Math.round(r.height):'none'})()}})})()`);
   console.log('MEASURE',page,'region',region,'hole',h,r);
   if(h<holes-1){const pre=await ev(`(()=>{const t=performance.now();window.__prep=t;try{golfShots=2;golfHoled()}catch(e){return 'holed failed '+e.message}return t})()`);await sleep(Number(process.env.HOLEWAIT||4000));console.log('HOLED',await ev(`JSON.stringify({state:golfState,prepared:!!golfWorld?.prepared,ev:window.__ev.filter(x=>x[0]>=window.__prep).map(x=>Math.round(x[0]-window.__prep)+' '+x[1]+' '+x[2]+'ms').slice(0,12)})`));}
   
  }
 }catch(e){console.log('fail region',region,e.message)}}
 console.log('logs\n'+logs.slice(0,40).join('\n'));
 socket.close();
}
main().catch(e=>{console.error(e);process.exit(1)});

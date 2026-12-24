/* Temporary visual QA: real Chrome renders of Racing scenes for review. */
const fs=require('node:fs');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const output=process.argv[2]||'/tmp/racing-preview';fs.mkdirSync(output,{recursive:true});
async function main(){
 let pages;for(let i=0;i<100;i++){try{pages=await(await fetch('http://127.0.0.1:9222/json/list')).json();if(pages.length)break}catch{}await sleep(100)}
 const socket=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
 await new Promise((res,rej)=>{socket.onopen=res;socket.onerror=rej});
 let seq=0;const pending=new Map();
 socket.onmessage=e=>{const r=JSON.parse(e.data);if(!r.id)return;const cb=pending.get(r.id);if(cb){pending.delete(r.id);r.error?cb.reject(Error(JSON.stringify(r.error))):cb.resolve(r.result)}};
 const cdp=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}))});
 const ev=async expression=>{const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
 const shot=async name=>{const r=await cdp('Page.captureScreenshot',{format:'jpeg',quality:70,clip:{x:0,y:0,width:1280,height:720,scale:.75}});fs.writeFileSync(output+'/'+name+'.jpg',Buffer.from(r.data,'base64'));for(const [i,c] of r.data.match(/.{1,3400}/g).entries())console.log('VISUAL_PREVIEW '+name+' '+i+' '+c)};
 await cdp('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
 await cdp('Page.navigate',{url:'http://127.0.0.1:8765/index.html?devDemo=1#racing'});
 for(let i=0;i<100&&!(await ev('!!(window.BallZRaceScene&&window.BallZRacingPhysics)'));i++)await sleep(100);
 await sleep(1500);
 const scenes=JSON.parse(process.env.SCENES||'[]');
 for(const sc of scenes){
  await ev(`(async()=>{let c=document.getElementById('qa-canvas');if(!c){c=document.createElement('canvas');c.id='qa-canvas';c.style.cssText='position:fixed;inset:0;width:100vw;height:100vh;z-index:2147483647;background:#000';document.body.append(c)}
   const P=window.BallZRacingPhysics,S=window.BallZRaceScene,r=new P.Race({course:${JSON.stringify(sc.course)},mode:'easy',players:1,physical:true,kart:true});
   r.progress=${sc.at};r.speed=${sc.speed||26};r.lane=${sc.lane||0};r.yaw=${sc.yaw||0};r.rivals.forEach((o,i)=>{o.progress=r.progress+${sc.gap||14}+i*9;o.lane=[-.45,.45,0][i]});
   const scene=window.__qaScene||(window.__qaScene=S.create(c));const t0=performance.now();
   for(let k=0;k<40;k++){const f=r.frame('race');f.paint='#e6eced';f.inputSteer=${sc.steer||0};f.renderTime=(performance.now()-t0)/1000;scene.render(f);await new Promise(q=>setTimeout(q,50))}
   return true})()`);
  await shot(sc.name);
 }
 await ev(`document.getElementById('qa-canvas')?.remove();true`);
 await ev(`(window.BallZRacing.enter(),window.BallZRacing.startDemo(),true)`);
 await sleep(5500);await shot('hud-demo');
 await ev(`(window.BallZRacing.leave(),true)`);await sleep(300);
 await ev(`(location.hash='#home',true)`);await sleep(400);await ev(`(location.hash='#racing',true)`);await sleep(800);
 await ev(`(window.BallZRacing.enter(),true)`);await sleep(500);await ev(`(window.BallZRacing.action('right'),true)`);await sleep(300);await shot('menu-alpine');
 await ev(`(window.BallZRacing.action('select'),true)`);await sleep(500);await ev(`(window.BallZRacing.action('select'),true)`);await sleep(6000);await shot('alpine-race-hud');
 await ev(`(window.BallZRacing.action('menu'),true)`);await sleep(800);await shot('alpine-pause');
 socket.close();
}
main().catch(e=>{console.error(e);process.exit(1)});

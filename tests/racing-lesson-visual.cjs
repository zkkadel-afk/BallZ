/* A real Chrome render of the production entry page, with the existing
   demo and a simulated ready Ball2 for visual inspection only. No changes
   to production code, Bluetooth services or motion input. */
const assert=require('node:assert/strict'),fs=require('node:fs');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const output=process.argv[2]||'/tmp/racing-lesson-preview';
fs.mkdirSync(output,{recursive:true});
async function main(){
 let pages;for(let i=0;i<100;i++){try{pages=await(await fetch('http://127.0.0.1:9222/json/list')).json();if(pages.length)break}catch{}await sleep(100)}
 assert(pages?.length,'headless Chrome must start');
 const socket=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
 await new Promise((res,rej)=>{socket.onopen=res;socket.onerror=rej});
 let seq=0;const pending=new Map();
 socket.onmessage=e=>{const r=JSON.parse(e.data);if(!r.id)return;const cb=pending.get(r.id);if(cb){pending.delete(r.id);r.error?cb.reject(Error(JSON.stringify(r.error))):cb.resolve(r.result)}};
 function cdp(method,params={}){return new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}))})}
 async function evalPage(expression){const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 async function until(expression,description){for(let i=0;i<160;i++){if(await evalPage(expression))return;await sleep(100)}throw Error('Timed out: '+description+' · '+await evalPage('document.body.innerText.slice(0,1200)'))}
 async function size(width,height){await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})}
 async function shot(name,width,height,scale=1){
  const r=await cdp('Page.captureScreenshot',{format:'jpeg',quality:72,clip:{x:0,y:0,width,height,scale},captureBeyondViewport:false});
  fs.writeFileSync(output+'/'+name+'.jpg',Buffer.from(r.data,'base64'));

 }

 await cdp('Page.enable');await cdp('Runtime.enable');await size(1600,900);
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{
 let api;
 Object.defineProperty(window,'BallZRacingControls',{
  configurable:true,get(){return api},
  set(v){api={...v,create(c){
   let mode='off',state='off';
   window.previewMotion={ready(){state='ready';c.onReady()},steer(v){c.onSteer(v)},throttle(v){c.onThrottle(v)},state:()=>state};
   return {setDriving(){},setLessonSkip(){},setReady(){},activate(m){mode=m;state=m==='steer'?'settling':m},recenter(){state='settling'},snapshot(){return {state,mode}},tick(){},sample(){}};
  }};}
 });
})()`});
 await cdp('Page.navigate',{url:'http://127.0.0.1:8765/?devDemo=1#racing'});
 await until("window.BallZRacing&&document.querySelector('#raceChoices button')",'racing setup');
 await evalPage("localStorage.removeItem('ballz-race-driving-practice-v1');BallZRacing.setReady(true);BallZRacing.openSetup();document.querySelector('#raceChoices button').click()");
 await until("document.querySelector('#raceOverlay').dataset.kind==='align'",'grip');
 await shot('01-grip',1600,900,.8);
 await sleep(2650);await evalPage('previewMotion.ready()');
 await until("document.getElementById('racePracticePrompt')?.textContent==='Turn left'",'first lesson');
 await sleep(250);
 const desktop=await evalPage(`(()=>{const d=document.getElementById('raceDialogInner'),c=d.querySelector('.race-practice-art canvas'),a=d.querySelector('.race-dialog-actions');const rect=n=>n.getBoundingClientRect().toJSON();return {canvas:rect(c),detail:rect(document.getElementById('racePracticeDetail')),actions:rect(a),guide:rect(d)}})()`);
 console.log('Desktop lesson '+JSON.stringify(desktop));assert(desktop.canvas.width>=470,'animation must be large, not overridden by shared stylesheet');assert(desktop.actions.bottom<=900&&desktop.canvas.bottom<=desktop.actions.top,'no clipping');
 await shot('02-turn-left',1600,900,.8);
 await size(390,844);await sleep(250);
 const portrait=await evalPage(`(()=>{const c=document.querySelector('.race-practice-art canvas'),r=c.getBoundingClientRect(),a=document.querySelector('.race-dialog-actions').getBoundingClientRect();return {width:r.width,right:r.right,bottom:a.bottom}})()`);
 console.log('Portrait lesson '+JSON.stringify(portrait));assert(portrait.width>=290&&portrait.right<=391&&portrait.bottom<=844);
 await shot('03-phone',390,844);
 await size(1600,900);await evalPage('previewMotion.steer(-.8)');await until("document.getElementById('racePracticePrompt')?.textContent==='Turn right'",'right');
 await evalPage('previewMotion.steer(.8)');await until("document.getElementById('racePracticePrompt')?.textContent==='Tilt forward'",'forward');
 await evalPage('previewMotion.steer(0)');await shot('04-forward',1600,900,.8);
 await evalPage('previewMotion.throttle(.8)');await until("document.getElementById('racePracticePrompt')?.textContent==='Tilt backward'",'backward');
 await evalPage('previewMotion.throttle(0)');await shot('05-backward',1600,900,.8);
 await evalPage('previewMotion.throttle(-.8)');await until("document.getElementById('racePracticePrompt')?.textContent==='Hold level'",'final alignment');
 await shot('06-hold',1600,900,.8);
 await sleep(2300);await evalPage('previewMotion.ready()');await until("BallZRacing.state==='countdown'",'countdown');
 console.log('Racing lesson visual layout and flow passed');socket.close();
}
main().catch(e=>{console.error(e);process.exit(1)});

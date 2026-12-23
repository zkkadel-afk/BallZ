/* A real Chrome render of the production entry page, with the existing
   demo and a simulated ready Ball2 for visual inspection only. No changes
   to production code, Bluetooth services or motion input. */
const assert=require('node:assert/strict'),fs=require('node:fs');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const output=process.argv[2]||'/tmp/ballz-arcade-preview';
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
  // Small chunks avoid log-line truncation and allow direct inspection even
  // when the repo connector cannot materialize Actions artifacts locally.
  for(const [i,chunk] of r.data.match(/.{1,3400}/g).entries())console.log('VISUAL_PREVIEW '+name+' '+i+' '+chunk);
 }
 await cdp('Page.enable');await cdp('Runtime.enable');await size(1600,900);
 await cdp('Page.navigate',{url:'http://127.0.0.1:8765/?devDemo=1#court-games'});
 const hub="document.getElementById('cgArcade')?.getClientRects().length>0";
 await until(hub,'Basketball mode menu');
 await until("performance.getEntriesByType('resource').some(x=>x.name.includes('shootout-hall.webp')&&x.responseEnd>0)",'real scene artwork downloaded');
 await sleep(300);
 await evalPage("window.BallZCourtGames.setReady(true);document.getElementById('cgArcade').click()");
 await until("document.getElementById('court-games').dataset.state==='play'&&document.getElementById('cgCoach').dataset.bzCoaching==='toss'",'physical-mode coach and scene');
 await sleep(140);
 const desktop=await evalPage(`(()=>{const b=id=>document.getElementById(id).getBoundingClientRect().toJSON(),c=document.querySelector('#cgCoach .bz-live-motion');return {canvas:b('cgCanvas'),coach:b('cgCoach'),coachCanvas:c?.getBoundingClientRect().toJSON(),coachPosition:getComputedStyle(c).position,score:b('cgScore'),stage:b('court-games'),mode:document.getElementById('court-games').dataset.fcInput,css:!!document.querySelector('link[href*="arcade-shootout.css"]')?.sheet}})()`);
 console.log('desktop layout '+JSON.stringify(desktop));assert.equal(desktop.mode,'ball');assert(desktop.css);assert(desktop.canvas.width>=1590&&desktop.canvas.height>=890,'full-bleed canvas');
 assert.equal(desktop.coachPosition,'static','motion demo stays in coach card');assert(desktop.coachCanvas.right<=desktop.coach.right+1&&desktop.coachCanvas.bottom<=desktop.coach.bottom+1,'motion demo stays inside cue');
 assert(desktop.coachCanvas.width>=180,'TV-distance motion demo at least 180 CSS pixels');assert(desktop.coach.right<desktop.stage.width*.4,'coach leaves hoop in center clear');assert(desktop.score.bottom<desktop.stage.height*.19,'score leaves hoop clear');
 await shot('desktop',1600,900,.8);
 await size(390,844);await sleep(150);
 const phone=await evalPage(`(()=>{const b=id=>document.getElementById(id).getBoundingClientRect().toJSON();return {canvas:b('cgCanvas'),coach:b('cgCoach'),score:b('cgScore'),stage:b('court-games')}})()`);
 console.log('phone layout '+JSON.stringify(phone));assert(phone.canvas.width>=389&&phone.canvas.height>=843,'portrait canvas fills stage');assert(phone.coach.bottom<300&&phone.coach.right<=390,'coach remains clear of portrait hoop');
 await shot('phone',390,844);
 await size(1600,900);await sleep(150);
 await evalPage("document.getElementById('cgPause').click()");
 await until("document.querySelectorAll('#cgOverlayActions button').length===3",'three pause actions');
 assert.deepEqual(await evalPage("[...document.querySelectorAll('#cgOverlayActions button strong')].map(x=>x.textContent)"),['Resume','Restart','Home']);
 await sleep(200);await shot('pause',1600,900,.65);
 await evalPage("document.getElementById('cgQuit').click()");
 await until("document.getElementById('cgRestartNow')?.getClientRects().length>0",'safe restart confirmation');
 assert.equal(await evalPage("document.getElementById('cgOverlayTitle').textContent"),'Start over?');
 await evalPage("document.getElementById('cgKeep').click()");
 await until("document.getElementById('cgResume')?.getClientRects().length>0",'restart cancellation');
 await evalPage("document.getElementById('cgQuit').click();document.getElementById('cgRestartNow').click()");
 await until("document.getElementById('court-games').dataset.state==='play'&&document.getElementById('cgPoints').textContent==='0'",'same-mode restart resets the score');
 await cdp('Page.navigate',{url:'http://127.0.0.1:8765/?devDemo=1&test=shoot#court-games'});
 await until(hub,'demo mode hub');await evalPage("document.getElementById('cgArcade').click()");
 await until("document.getElementById('cgDemoStart')?.getClientRects().length>0",'demo launch');await evalPage("document.getElementById('cgDemoStart').click()");
 await until("document.getElementById('court-games').dataset.state==='play'&&document.getElementById('cgAct').getClientRects().length>0",'demo gameplay');await sleep(250);
 await evalPage("document.getElementById('cgAct').click()");await sleep(400);
 await shot('flight',1600,900,.8);
 await until("Number(document.getElementById('cgPoints').textContent)===1",'demo registers exactly one basket, using original model');
 console.log('Arcade visual preview passed — real desktop and phone browser render, coach containment, and demo scoring.');
 socket.close();
}
main().catch(e=>{console.error(e);process.exit(1)});

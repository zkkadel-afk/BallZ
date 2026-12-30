/* Screenshots of the Ball Pet code-vs-Blender room preview in real headless Chrome.
   Needs Chrome on :9222 and `python3 -m http.server 8766 --directory docs/ball-pet-blender/preview`. */
const assert=require('node:assert/strict'),fs=require('node:fs');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const output=process.argv[2]||'/tmp/ball-pet-blender';fs.mkdirSync(output,{recursive:true});
async function main(){
 let pages;for(let i=0;i<400;i++){try{pages=await(await fetch('http://127.0.0.1:9222/json/list')).json();if(pages.length)break}catch{}await sleep(100)}
 assert(pages?.length,'headless Chrome must start');
 const socket=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
 await new Promise((res,rej)=>{socket.onopen=res;socket.onerror=rej});
 let seq=0;const pending=new Map(),errors=[];
 socket.onmessage=e=>{const r=JSON.parse(e.data);if(r.method==='Runtime.exceptionThrown')errors.push(r.params.exceptionDetails?.exception?.description||r.params.exceptionDetails?.text);if(!r.id)return;const cb=pending.get(r.id);if(cb){pending.delete(r.id);r.error?cb.reject(Error(JSON.stringify(r.error))):cb.resolve(r.result)}};
 const cdp=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}))});
 async function evalPage(expression){const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 async function shot(name,width,height,wait=1200){await sleep(wait);const r=await cdp('Page.captureScreenshot',{format:'jpeg',quality:70,clip:{x:0,y:0,width,height,scale:width>900?.7:1}});fs.writeFileSync(output+'/'+name+'.jpg',Buffer.from(r.data,'base64'));for(const [i,chunk] of r.data.match(/.{1,3400}/g).entries())console.log('VISUAL_PREVIEW '+name+' '+i+' '+chunk);}
 await cdp('Runtime.enable');await cdp('Page.enable');
 await cdp('Emulation.setDeviceMetricsOverride',{width:1400,height:820,deviceScaleFactor:1,mobile:false});
 await cdp('Page.navigate',{url:'http://127.0.0.1:8766/index.html'});
 for(let i=0;i<200&&!(await evalPage('!!window.BallPetPreview?.ready'));i++)await sleep(100);
 assert(await evalPage('BallPetPreview.ready'),'both rooms draw');
 await shot('1-start',1400,820,4000);
 await evalPage("BallPetPreview.acts.left()");await shot('2-tilt',1400,820,1500);
 await evalPage("BallPetPreview.acts.flip()");await shot('3-flipped',1400,820,2200);
 await evalPage("BallPetPreview.acts.flip()");await sleep(1500);
 await evalPage("BallPetPreview.acts.spin()");await shot('4-spin',1400,820,900);
 await sleep(2500);await evalPage("BallPetPreview.acts.knock()");await shot('5-knock',1400,820,500);
 console.log('FACTS',await evalPage("document.getElementById('facts').textContent"));
 await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 await shot('6-phone',390,844,1500);
 assert.deepEqual(errors,[],'no page errors');
 console.log('Ball Pet Blender room preview shots done.');socket.close();
}
main().catch(e=>{console.error(e);process.exit(1)});

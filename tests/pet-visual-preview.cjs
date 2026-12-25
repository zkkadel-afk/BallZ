/* Ball Pet in real headless Chrome: opens the cozy room with the keyboard/mouse
   demo, picks the Baby Dragon, then flips, spins, knocks, shakes and rocks the
   ball and saves a screenshot of each reaction (and a phone view).
   Needs Chrome on :9222 and `python3 -m http.server 8765 --directory dist`. */
const assert=require('node:assert/strict'),fs=require('node:fs');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const output=process.argv[2]||'/tmp/ballz-pet-preview';
fs.mkdirSync(output,{recursive:true});
async function main(){
 let pages;for(let i=0;i<400;i++){try{pages=await(await fetch('http://127.0.0.1:9222/json/list')).json();if(pages.length)break}catch{}await sleep(100)}
 assert(pages?.length,'headless Chrome must start');
 const socket=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
 await new Promise((res,rej)=>{socket.onopen=res;socket.onerror=rej});
 let seq=0;const pending=new Map(),errors=[];
 socket.onmessage=e=>{const r=JSON.parse(e.data);if(r.method==='Runtime.exceptionThrown')errors.push(r.params.exceptionDetails?.exception?.description||r.params.exceptionDetails?.text);if(!r.id)return;const cb=pending.get(r.id);if(cb){pending.delete(r.id);r.error?cb.reject(Error(JSON.stringify(r.error))):cb.resolve(r.result)}};
 const cdp=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}))});
 async function evalPage(expression){const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 async function until(expression,description,tries=250){for(let i=0;i<tries;i++){if(await evalPage(expression))return;await sleep(100)}throw Error('Timed out: '+description+' · '+await evalPage('JSON.stringify({state:window.BallZPet?.state,text:document.body.innerText.slice(0,300)})'))}
 async function key(k){for(const type of ['keyDown','keyUp'])await cdp('Input.dispatchKeyEvent',{type,key:k,code:k.length===1?'Key'+k.toUpperCase():k,text:type==='keyDown'&&k.length===1?k:undefined,windowsVirtualKeyCode:k==='Enter'?13:k==='ArrowRight'?39:k.length===1?k.toUpperCase().charCodeAt(0):0});}
 async function shot(name,width,height,wait=900){
  await sleep(wait);
  const r=await cdp('Page.captureScreenshot',{format:'jpeg',quality:60,clip:{x:0,y:0,width,height,scale:width>800?.6:1}});
  fs.writeFileSync(output+'/'+name+'.jpg',Buffer.from(r.data,'base64'));
  for(const [i,chunk] of r.data.match(/.{1,3400}/g).entries())console.log('VISUAL_PREVIEW '+name+' '+i+' '+chunk);
 }
 await cdp('Runtime.enable');await cdp('Page.enable');
 await cdp('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
 await cdp('Page.navigate',{url:'http://127.0.0.1:8765/?devDemo=1#pet'});
 await until("window.BallZPet?.state?.ready&&window.BallZPet.state.screen==='pick'",'Ball Pet opens on the pet chooser');
 await shot('1-pick',1280,720,1500);
 await evalPage("document.querySelector('#pet [data-pet=dragon]').click()");
 await until("BallZPet.state.pet==='dragon'",'dragon picked');
 await evalPage("document.querySelector('#pet [data-bp=choose]').click()");
 await until("BallZPet.state.screen==='play'",'play starts');
 await shot('2-room',1280,720,2500);
 await key('f');await shot('3-flip-mid',1280,720,450);
 await until("BallZPet.state.found.includes('flip')",'flip found');await shot('4-upside-down',1280,720,700);
 await key('f');await sleep(1800);
 await key('p');await shot('5-spin',1280,720,700);
 await until("BallZPet.state.found.includes('spin')",'spin found');await shot('6-dizzy',1280,720,900);
 await sleep(2500);
 await key('k');await until("BallZPet.state.found.includes('knock')",'knock found');await shot('7-knock-wave',1280,720,350);
 await sleep(1500);
 await key('s');await shot('8-shake',1280,720,1200);
 await sleep(1500);
 await key('r');await shot('9-rock',1280,720,2600);
 await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 await shot('10-phone',390,844,1500);
 assert.deepEqual(errors,[],'no page errors');
 console.log('Ball Pet preview: chooser, room, flip, upside down, spin, dizzy, knock, shake, rock and phone passed.');
 socket.close();
}
main().catch(e=>{console.error(e);process.exit(1)});

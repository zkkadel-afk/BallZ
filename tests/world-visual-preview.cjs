/* Spin the World in real headless Chrome: loads the production page, flies and
   turns with the keyboard, zooms, visits a pin, looks around and goes back to
   space. Saves screenshots.
   Needs Chrome on :9222 and `python3 -m http.server 8765 --directory dist`. */
const assert=require('node:assert/strict'),fs=require('node:fs');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const output=process.argv[2]||'/tmp/ballz-world-preview';
fs.mkdirSync(output,{recursive:true});
async function main(){
 let pages;for(let i=0;i<100;i++){try{pages=await(await fetch('http://127.0.0.1:9222/json/list')).json();if(pages.length)break}catch{}await sleep(100)}
 assert(pages?.length,'headless Chrome must start');
 const socket=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
 await new Promise((res,rej)=>{socket.onopen=res;socket.onerror=rej});
 let seq=0;const pending=new Map(),errors=[];
 socket.onmessage=e=>{const r=JSON.parse(e.data);if(r.method==='Runtime.exceptionThrown')errors.push(r.params.exceptionDetails?.exception?.description||r.params.exceptionDetails?.text);if(!r.id)return;const cb=pending.get(r.id);if(cb){pending.delete(r.id);r.error?cb.reject(Error(JSON.stringify(r.error))):cb.resolve(r.result)}};
 const cdp=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}))});
 async function evalPage(expression){const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 async function until(expression,description,tries=250){for(let i=0;i<tries;i++){if(await evalPage(expression))return;await sleep(100)}throw Error('Timed out: '+description+' · '+await evalPage('JSON.stringify({state:window.BallZWorld?.state,zoom:window.BallZWorld?.zoom,found:window.BallZWorld?.found,view:window.BallZWorld?.view,text:document.body.innerText.slice(0,400)})'))}
 async function key(k){for(const type of ['keyDown','keyUp'])await cdp('Input.dispatchKeyEvent',{type,key:k,code:k.length===1?'':k,text:type==='keyDown'&&k.length===1?k:undefined});}
 async function shot(name,width,height){
  await sleep(1400);
  const r=await cdp('Page.captureScreenshot',{format:'jpeg',quality:60,clip:{x:0,y:0,width,height,scale:width>800?.6:1}});
  fs.writeFileSync(output+'/'+name+'.jpg',Buffer.from(r.data,'base64'));
  for(const [i,chunk] of r.data.match(/.{1,3400}/g).entries())console.log('VISUAL_PREVIEW '+name+' '+i+' '+chunk);
 }
 await cdp('Runtime.enable');await cdp('Page.enable');
 await cdp('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
 await cdp('Page.navigate',{url:'http://127.0.0.1:8765/?devDemo=1#world'});
 await until("window.BallZWorld?.state==='fly'&&!!document.querySelector('#worldMap canvas')",'world opens');
 const view=()=>evalPage('BallZWorld.view');
 const press=async(k,ms)=>{for(const type of ['keyDown','keyUp']){await cdp('Input.dispatchKeyEvent',{type,key:k,code:k});if(type==='keyDown')await sleep(ms);}};
 await sleep(6000);
 const gz=await evalPage('window.BallZWorld.zoom'),start=await view();
 await sleep(1500);assert.deepEqual(await view(),start,'the world waits for the player');
 await shot('1-space',1280,720);
 // Fly, let go, stay.
 await press('ArrowRight',1200);await sleep(900);const flown=await view();assert(flown.lng!==start.lng&&flown.lat===start.lat,'flew east');
 await sleep(1500);assert.equal((await view()).lng,flown.lng,'stopped right there');
 // Name a country without moving the view.
 await evalPage('BallZWorld._lookAt(-12,-52)');await until("BallZWorld.found==='Brazil'",'names Brazil');assert.equal((await view()).lat,-12);
 await shot('2-brazil',1280,720);
 // A pin in the ring can be visited.
 await evalPage('BallZWorld._lookAt(29,30)');await until("BallZWorld.near?.name==='Great Pyramid of Giza'",'pyramid in the ring');
 await shot('3-near-pin',1280,720);
 await key(' ');await until("BallZWorld.state==='fly'&&BallZWorld.place&&!document.getElementById('worldCard').hidden",'visiting',300);
 await sleep(5000);await shot('4-visit',1280,720);
 // Look around in place.
 const at=await view();await press('d',1200);await sleep(400);const turned=await view();assert(turned.bearing!==at.bearing&&turned.lat===at.lat,'looks around without moving');
 // Fly off: the card goes by itself.
 await press('ArrowUp',2500);await until("!BallZWorld.place&&document.getElementById('worldCard').hidden",'card closes',60);
 await sleep(4000);await shot('5-fly-on',1280,720);
 await key('Escape');
 await until(`BallZWorld.state==='fly'&&Math.abs(BallZWorld.zoom-${gz})<.01&&document.getElementById('world').dataset.worldZoom==='space'`,'back to space',300);
 for(let i=0;i<4;i++){await key('+');await sleep(250);}
 await until("document.getElementById('world').dataset.worldZoom==='city'",'city level');await sleep(4000);
 await shot('6-city',1280,720);
 await key('Escape');await until("BallZWorld.state==='fly'&&document.getElementById('world').dataset.worldZoom==='space'",'back to space again',300);
 await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 await sleep(2500);await shot('7-phone',390,844);
 assert.deepEqual(errors,[],'no page errors');
 console.log('Spin the World preview: fly, stop, name, visit, look around, fly on, back to space, zoom and phone passed.');
 socket.close();
}
main().catch(e=>{console.error(e);process.exit(1)});

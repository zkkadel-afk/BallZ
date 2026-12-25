/* Spin the World in real headless Chrome: loads the production page with the
   keyboard/mouse demo, lands on a famous place and on a country, zooms in with
   the keyboard, spins a little, and flies back to space. Saves screenshots.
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
 async function until(expression,description,tries=250){for(let i=0;i<tries;i++){if(await evalPage(expression))return;await sleep(100)}throw Error('Timed out: '+description+' · '+await evalPage('JSON.stringify({state:window.BallZWorld?.state,zoom:window.BallZWorld?.zoom,found:window.BallZWorld?.found,text:document.body.innerText.slice(0,400)})'))}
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
 await until("window.BallZWorld?.state==='spin'&&!!document.querySelector('#worldMap canvas')",'world opens');
 await sleep(3000);
 const gz=await evalPage('window.BallZWorld.zoom');
 await shot('1-space',1280,720);
 // A famous place from space: the card.
 await evalPage("BallZWorld._lookAt(30,31);BallZWorld._landAt(29.98,31.13)");
 await until("BallZWorld.state==='place'",'famous place card');
 assert.equal(await evalPage("document.getElementById('worldName').textContent"),'Great Pyramid of Giza');
 await shot('2-famous-place',1280,720);
 await evalPage('BallZWorld._again()');await until("BallZWorld.state==='spin'",'back to spinning');
 // Anywhere else: a country.
 await evalPage("BallZWorld._lookAt(-12,-52);BallZWorld._landAt(-12,-52)");
 await until("BallZWorld.found==='Brazil'",'found Brazil');
 await shot('3-found-country',1280,720);
 // Zoom in with the keyboard (same as tapping red).
 for(let i=0;i<4;i++){await key('+');await sleep(250);}
 await until(`BallZWorld.zoom>=${gz}+7.9`,'zoomed in');
 await until("document.getElementById('world').dataset.worldZoom==='city'",'city level');
 await shot('4-zoomed-city',1280,720);
 // A small spin up close moves only a little.
 await key('ArrowRight');await sleep(4500);
 await until("BallZWorld.state==='spin'",'still roaming');
 await shot('5-after-small-spin',1280,720);
 for(let i=0;i<4;i++){await key('+');await sleep(250);}
 await until("document.getElementById('world').dataset.worldZoom==='street'",'street level');
 await shot('6-street',1280,720);
 // Back to space (same as a shake).
 await key('Escape');
 await until(`BallZWorld.state==='spin'&&Math.abs(BallZWorld.zoom-${gz})<.01&&document.getElementById('world').dataset.worldZoom==='space'`,'flew back to space',300);
 await shot('7-back-in-space',1280,720);
 await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 await sleep(800);
 await evalPage("BallZWorld._lookAt(36,138);BallZWorld._landAt(36.2,138.25)");
 await until("BallZWorld.state==='place'||BallZWorld.found",'phone landing');
 await shot('8-phone',390,844);
 assert.deepEqual(errors,[],'no page errors');
 console.log('Spin the World preview: space, famous place, found country, zoom city/street, small spin, back to space and phone passed.');
 socket.close();
}
main().catch(e=>{console.error(e);process.exit(1)});

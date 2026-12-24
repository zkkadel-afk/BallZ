/* Temporary visual QA: real Chrome renders of the home shelf's More Games card. Not for main. */
const fs=require('node:fs');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const out='/tmp/more-preview';fs.mkdirSync(out,{recursive:true});
async function main(){
 let pages;for(let i=0;i<100;i++){try{pages=await(await fetch('http://127.0.0.1:9222/json/list')).json();if(pages.length)break}catch{}await sleep(100)}
 const socket=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
 await new Promise((res,rej)=>{socket.onopen=res;socket.onerror=rej});
 let seq=0;const pending=new Map();
 socket.onmessage=e=>{const r=JSON.parse(e.data);if(!r.id)return;const cb=pending.get(r.id);if(cb){pending.delete(r.id);r.error?cb.reject(Error(JSON.stringify(r.error))):cb.resolve(r.result)}};
 const cdp=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}))});
 const ev=async expression=>{const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
 const shot=async(name,w,h,scale)=>{const r=await cdp('Page.captureScreenshot',{format:'jpeg',quality:72,clip:{x:0,y:0,width:w,height:h,scale}});fs.writeFileSync(out+'/'+name+'.jpg',Buffer.from(r.data,'base64'));for(const [i,c] of r.data.match(/.{1,3400}/g).entries())console.log('VISUAL_PREVIEW '+name+' '+i+' '+c)};
 const key=async k=>{for(const type of ['keyDown','keyUp'])await cdp('Input.dispatchKeyEvent',{type,key:k,code:k,windowsVirtualKeyCode:k==='ArrowRight'?39:37});await sleep(250)};
 for(const [label,w,h,mobile,scale] of [['tv',1280,720,false,.75],['phone',390,844,true,1]]){
  await cdp('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile});
  await cdp('Page.navigate',{url:'http://127.0.0.1:8765/index.html?devDemo=1'});
  for(let i=0;i<120&&!(await ev('!!document.querySelector(\'#bzShelf .bz-tile[data-game="more-games"]\')'));i++)await sleep(100);
  await sleep(2500);
  console.log('STATE',label,await ev(`JSON.stringify({active:document.querySelector('#bzShelf .bz-active')?.dataset.game,fans:document.querySelectorAll('#bzShelf .bz-fan').length,badge:!!document.querySelector('#bzShelf .bz-tile-new')})`));
  await shot(label+'-putt-picked',w,h,scale);
  await ev(`(document.querySelector('#bzShelf .bz-tile').focus(),true)`);
  for(let i=0;i<5;i++)await key('ArrowRight');
  await sleep(900);
  console.log('STATE',label,await ev(`JSON.stringify({active:document.querySelector('#bzShelf .bz-active')?.dataset.game,scene:document.getElementById('bzConsole')?.dataset.scene})`));
  if(label==='phone')await ev(`(document.querySelector('#bzShelf .bz-tile[data-game="more-games"]').scrollIntoView({inline:'center',block:'nearest'}),true)`);
  await sleep(500);
  await shot(label+'-more-picked',w,h,scale);
 }
 socket.close();
}
main().catch(e=>{console.error(e);process.exit(1)});

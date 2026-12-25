/* Temporary visual QA: real Chrome renders of the lobby covers. Not for main. */
const fs=require('node:fs');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function main(){
 let pages;for(let i=0;i<100;i++){try{pages=await(await fetch('http://127.0.0.1:9222/json/list')).json();if(pages.length)break}catch{}await sleep(100)}
 const socket=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
 await new Promise((res,rej)=>{socket.onopen=res;socket.onerror=rej});
 let seq=0;const pending=new Map();
 socket.onmessage=e=>{const r=JSON.parse(e.data);if(!r.id)return;const cb=pending.get(r.id);if(cb){pending.delete(r.id);r.error?cb.reject(Error(JSON.stringify(r.error))):cb.resolve(r.result)}};
 const cdp=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}))});
 const ev=async expression=>{const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
 const shot=async(name,w,h,scale)=>{const r=await cdp('Page.captureScreenshot',{format:'jpeg',quality:70,clip:{x:0,y:0,width:w,height:h,scale}});for(const [i,c] of r.data.match(/.{1,3400}/g).entries())console.log('VISUAL_PREVIEW '+name+' '+i+' '+c)};
 const key=async k=>{const code={ArrowRight:39,ArrowLeft:37,Enter:13,Escape:27}[k];for(const type of ['keyDown','keyUp'])await cdp('Input.dispatchKeyEvent',{type,key:k,code:k,windowsVirtualKeyCode:code});await sleep(300)};
 for(const [label,w,h,mobile,scale] of [['tv',1280,720,false,.75],['phone',390,844,true,1]]){
  await cdp('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile});
  await cdp('Page.navigate',{url:'http://127.0.0.1:8765/index.html?devDemo=1'});
  for(let i=0;i<120&&!(await ev('!!document.querySelector(\'#bzShelf .bz-tile[data-game="labs"]\')'));i++)await sleep(100);
  await sleep(2500);
  await ev(`(document.querySelector('#bzShelf .bz-tile').focus(),true)`);
  for(let i=0;i<4;i++)await key('ArrowRight');
  await sleep(1200);
  if(label==='phone')await ev(`(document.querySelector('#bzShelf .bz-tile[data-game="labs"]').scrollIntoView({inline:'center',block:'nearest'}),true)`);
  console.log('STATE',label,await ev(`JSON.stringify({active:document.querySelector('#bzShelf .bz-active')?.dataset.game,scene:document.getElementById('bzConsole')?.dataset.scene})`));
  await shot(label+'-labs-picked',w,h,scale);
  if(label!=='tv')continue;
  // open labs panel and more games panel
  await ev(`(document.querySelector('#bzShelf .bz-tile[data-game="labs"]').click(),true)`);await sleep(1500);
  await shot('tv-labs-panel',w,h,scale);
  await key('Escape');await sleep(800);
  await cdp('Page.navigate',{url:'http://127.0.0.1:8765/index.html?devDemo=1'});
  for(let i=0;i<120&&!(await ev('!!document.querySelector(\'#bzShelf .bz-tile[data-game="more-games"]\')'));i++)await sleep(100);
  await sleep(2000);
  await ev(`(document.querySelector('#bzShelf .bz-tile[data-game="more-games"]').click(),true)`);await sleep(1800);
  await shot('tv-more-panel',w,h,scale);
  await ev(`(document.querySelector('#bzPanel')?.scrollTo?.(0,9999),document.querySelector('#bzPanel .bz-panel-body,#bzPanel [data-panel=library]')?.scrollTo?.(0,9999),true)`);await sleep(600);
  await shot('tv-more-panel-2',w,h,scale);
  await cdp('Page.navigate',{url:'http://127.0.0.1:8765/index.html?devDemo=1#glow-rally'});await sleep(5000);
  await shot('tv-glow-rally-page',w,h,scale);
 }
 socket.close();
}
main().catch(e=>{console.error(e);process.exit(1)});

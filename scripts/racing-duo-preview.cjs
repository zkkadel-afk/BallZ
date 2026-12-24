/* Temporary visual QA for 2-Ball Racing in headless Chrome (keyboard play). */
const fs=require('node:fs');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function main(){
 let pages;for(let i=0;i<100;i++){try{pages=await(await fetch('http://127.0.0.1:9222/json/list')).json();if(pages.length)break}catch{}await sleep(100)}
 const socket=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
 await new Promise((res,rej)=>{socket.onopen=res;socket.onerror=rej});
 let seq=0;const pending=new Map();const logs=[];
 socket.onmessage=e=>{const r=JSON.parse(e.data);if(r.method==='Runtime.exceptionThrown')logs.push(JSON.stringify(r.params.exceptionDetails).slice(0,400));if(r.method==='Runtime.consoleAPICalled'&&r.params.type==='error')logs.push(JSON.stringify(r.params.args).slice(0,300));if(!r.id)return;const cb=pending.get(r.id);if(cb){pending.delete(r.id);r.error?cb.reject(Error(JSON.stringify(r.error))):cb.resolve(r.result)}};
 const cdp=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}))});
 const ev=async expression=>{const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
 const shot=async name=>{const r=await cdp('Page.captureScreenshot',{format:'jpeg',quality:70,clip:{x:0,y:0,width:1280,height:720,scale:.75}});for(const [i,c] of r.data.match(/.{1,3400}/g).entries())console.log('VISUAL_PREVIEW '+name+' '+i+' '+c)};
 const key=async(type,key,code)=>cdp('Input.dispatchKeyEvent',{type,key,code:code||key,windowsVirtualKeyCode:{Enter:13,ArrowUp:38,ArrowLeft:37,ArrowRight:39,w:87}[key]||0});
 await cdp('Runtime.enable');
 await cdp('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
 await cdp('Page.navigate',{url:'http://127.0.0.1:8765/index.html?devDemo=1#racing-duo'});
 await sleep(5000);
 console.log('route',await ev('document.documentElement.dataset.ballzRoute+" "+!!window.BallZRacingDuo+" "+(window.BallZRacingDuo&&window.BallZRacingDuo.state)'));
 await shot('duo-lobby');
 await key('keyDown','Enter');await key('keyUp','Enter');await sleep(1200);await shot('duo-count');
 await key('keyDown','ArrowUp');await key('keyDown','w','KeyW');await sleep(5200);
 await key('keyDown','ArrowLeft');await sleep(600);await key('keyUp','ArrowLeft');await sleep(800);
 await shot('duo-race');
 console.log('state',await ev('window.BallZRacingDuo&&window.BallZRacingDuo.state'));
 console.log('races',await ev('JSON.stringify((window.BallZRacingDuo.races()||[]).map(r=>r&&[Math.round(r.progress),Math.round(r.speed),r.lane.toFixed(2)]))'));
 await ev('(()=>{const r=window.BallZRacingDuo.races();r.forEach((x,i)=>{x.progress=x.track.length-(i?30:10);});return true})()');
 await sleep(2500);await shot('duo-results');
 console.log('state2',await ev('window.BallZRacingDuo.state'));
 await cdp('Page.navigate',{url:'http://127.0.0.1:8765/index.html?devDemo=1#racing-duo'});await sleep(4000);
 await key('keyDown','ArrowRight');await key('keyUp','ArrowRight');await key('keyDown','ArrowRight');await key('keyUp','ArrowRight');await sleep(300);
 await key('keyDown','Enter');await key('keyUp','Enter');await sleep(4500);await key('keyDown','w','KeyW');await sleep(2500);await shot('duo-metro');
 console.log('logs',logs.join('\n'));
 socket.close();
}
main().catch(e=>{console.error(e);process.exit(1)});

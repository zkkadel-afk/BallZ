/* Temporary visual QA for Glow Rally in headless Chrome (keyboard play). Removed before merge. */
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function main(){
 let pages;for(let i=0;i<100;i++){try{pages=await(await fetch('http://127.0.0.1:9222/json/list')).json();if(pages.length)break}catch{}await sleep(100)}
 const socket=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
 await new Promise((res,rej)=>{socket.onopen=res;socket.onerror=rej});
 let seq=0;const pending=new Map();const logs=[];
 socket.onmessage=e=>{const r=JSON.parse(e.data);if(r.method==='Runtime.exceptionThrown')logs.push(JSON.stringify(r.params.exceptionDetails).slice(0,600));if(r.method==='Runtime.consoleAPICalled'&&r.params.type==='error')logs.push(JSON.stringify(r.params.args).slice(0,400));if(!r.id)return;const cb=pending.get(r.id);if(cb){pending.delete(r.id);r.error?cb.reject(Error(JSON.stringify(r.error))):cb.resolve(r.result)}};
 const cdp=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}))});
 const ev=async expression=>{const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
 const shot=async name=>{const r=await cdp('Page.captureScreenshot',{format:'jpeg',quality:72,clip:{x:0,y:0,width:1280,height:720,scale:.75}});for(const [i,c] of r.data.match(/.{1,3400}/g).entries())console.log('VISUAL_PREVIEW '+name+' '+i+' '+c)};
 const key=async(type,key,code)=>cdp('Input.dispatchKeyEvent',{type,key,code:code||key,windowsVirtualKeyCode:{Enter:13,ArrowUp:38,ArrowDown:40,ArrowLeft:37,ArrowRight:39,w:87,s:83}[key]||0});
 const press=async k=>{await key('keyDown',k);await key('keyUp',k);};
 await cdp('Runtime.enable');
 await cdp('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
 await cdp('Page.navigate',{url:'http://127.0.0.1:8765/index.html?devDemo=1'});
 await sleep(5000);
 await ev("(()=>{document.querySelector('[data-bz-panel=multiplayer]')?.click();return true})()");await sleep(1500);await shot('lobby-panel');
 await cdp('Page.navigate',{url:'http://127.0.0.1:8765/index.html?devDemo=1#glow-rally'});
 await sleep(5000);
 console.log('route',await ev('document.documentElement.dataset.ballzRoute+" "+!!window.BallZGlowRally+" "+JSON.stringify(window.BallZGlowRally&&window.BallZGlowRally.state)'));
 await shot('setup');
 await press('Enter');await sleep(900);await shot('count');
 await sleep(3200);
 // Both paddles follow the ball: a long rally that heats up.
 await ev("(()=>{const R=BallZGlowRally.rally;window.__track=[0,1];window.__t=setInterval(()=>{for(const i of window.__track){const p=R.paddles[i],span=4.5-p.half;R.setTarget(i,(4.5-R.ball.y)/span*0.96)}},16);return true})()");
 await sleep(2500);await shot('rally-early');
 for(let i=0;i<40&&(await ev('BallZGlowRally.rally.heat'))<3;i++)await sleep(400);
 await sleep(300);await shot('rally-hot');
 console.log('state',await ev('JSON.stringify(BallZGlowRally.state)'));
 await ev("window.__track=[0];window.__miss=setInterval(()=>{const R=BallZGlowRally.rally;R.setTarget(1,R.ball.y<4.5?-1:1)},16);true");
 for(let i=0;i<60&&(await ev('BallZGlowRally.rally.state'))!=='point';i++)await sleep(100);
 await sleep(300);await shot('point');await ev('clearInterval(window.__miss);true');
 for(let i=0;i<80&&(await ev("BallZGlowRally.rally.score[0]"))<2;i++)await sleep(200);
 await sleep(2200);await shot('big-paddle');
 await press('Escape');await sleep(600);await shot('pause');await press('Escape');
 for(let i=0;i<150&&(await ev('BallZGlowRally.state.mode'))!=='final';i++)await sleep(200);
 await sleep(800);await shot('final');
 console.log('final',await ev('JSON.stringify(BallZGlowRally.state)'));
 console.log('logs',logs.join('\n'));
 socket.close();
}
main().catch(e=>{console.error(e);process.exit(1)});

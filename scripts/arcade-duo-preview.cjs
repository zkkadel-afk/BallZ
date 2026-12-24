/* Temporary visual QA for 2-Ball Arcade in headless Chrome (keyboard play). */
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function main(){
 let pages;for(let i=0;i<100;i++){try{pages=await(await fetch('http://127.0.0.1:9222/json/list')).json();if(pages.length)break}catch{}await sleep(100)}
 const socket=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
 await new Promise((res,rej)=>{socket.onopen=res;socket.onerror=rej});
 let seq=0;const pending=new Map();const logs=[];
 socket.onmessage=e=>{const r=JSON.parse(e.data);if(r.method==='Runtime.exceptionThrown')logs.push(JSON.stringify(r.params.exceptionDetails).slice(0,500));if(r.method==='Runtime.consoleAPICalled'&&['error','warning'].includes(r.params.type))logs.push(JSON.stringify(r.params.args).slice(0,300));if(!r.id)return;const cb=pending.get(r.id);if(cb){pending.delete(r.id);r.error?cb.reject(Error(JSON.stringify(r.error))):cb.resolve(r.result)}};
 const cdp=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}))});
 const ev=async expression=>{const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
 const shot=async name=>{const r=await cdp('Page.captureScreenshot',{format:'jpeg',quality:70,clip:{x:0,y:0,width:1280,height:720,scale:.75}});for(const [i,c] of r.data.match(/.{1,3400}/g).entries())console.log('VISUAL_PREVIEW '+name+' '+i+' '+c)};
 const key=async(type,key,code,vk)=>cdp('Input.dispatchKeyEvent',{type,key,code:code||key,windowsVirtualKeyCode:vk||0});
 await cdp('Runtime.enable');
 await cdp('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
 await cdp('Page.navigate',{url:'http://127.0.0.1:8765/index.html?devDemo=1#arcade-duo'});
 await sleep(6000);
 console.log('route',await ev('document.documentElement.dataset.ballzRoute+" "+!!window.BallZArcadeDuo+" "+(window.BallZArcadeDuo&&window.BallZArcadeDuo.state)'));
 await shot('aduo-lobby');
 await key('keyDown','Enter','Enter',13);await key('keyUp','Enter','Enter',13);await sleep(1000);await shot('aduo-count');
 await sleep(3000);
 for(let i=0;i<6;i++){await key('keyDown','ArrowUp','ArrowUp',38);await key('keyUp','ArrowUp','ArrowUp',38);await sleep(250);await key('keyDown','w','KeyW',87);await key('keyUp','w','KeyW',87);await sleep(450);}
 await sleep(300);await shot('aduo-play');
 console.log('scores',await ev('JSON.stringify(window.BallZArcadeDuo.players().map(p=>p.round&&[p.round.score,p.round.attempts,Math.round(p.round.remaining)]))'));
 await ev('(window.BallZArcadeDuo.players().forEach(p=>p.round.remaining=.3),true)');await sleep(4500);await shot('aduo-results');
 console.log('state',await ev('window.BallZArcadeDuo.state'));
 console.log('logs',logs.join('\n'));
 socket.close();
}
main().catch(e=>{console.error(e);process.exit(1)});

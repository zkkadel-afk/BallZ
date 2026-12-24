/* Temporary visual QA (not for main): real Chrome renders of Math Lab dice and ball hints. */
const fs=require('node:fs');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const output=process.argv[2]||'/tmp/dice-preview';fs.mkdirSync(output,{recursive:true});
async function main(){
 let pages;for(let i=0;i<100;i++){try{pages=await(await fetch('http://127.0.0.1:9222/json/list')).json();if(pages.length)break}catch{}await sleep(100)}
 const socket=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
 await new Promise((res,rej)=>{socket.onopen=res;socket.onerror=rej});
 let seq=0;const pending=new Map();
 socket.onmessage=e=>{const r=JSON.parse(e.data);if(!r.id)return;const cb=pending.get(r.id);if(cb){pending.delete(r.id);r.error?cb.reject(Error(JSON.stringify(r.error))):cb.resolve(r.result)}};
 const cdp=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}))});
 const ev=async expression=>{const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
 let W=1920,H=1080;
 const size=async(w,h)=>{W=w;H=h;await cdp('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:w<700});await sleep(400)};
 const shot=async name=>{const r=await cdp('Page.captureScreenshot',{format:'jpeg',quality:72,clip:{x:0,y:0,width:W,height:H,scale:W>1300?.7:1}});fs.writeFileSync(output+'/'+name+'.jpg',Buffer.from(r.data,'base64'));for(const [i,c] of r.data.match(/.{1,3400}/g).entries())console.log('VISUAL_PREVIEW '+name+' '+i+' '+c)};
 await cdp('Runtime.enable');
 socket.addEventListener('message',e=>{const r=JSON.parse(e.data);if(r.method==='Runtime.exceptionThrown')console.log('PAGE ERROR',JSON.stringify(r.params.exceptionDetails).slice(0,600))});
 await size(1920,1080);
 await cdp('Page.navigate',{url:'http://127.0.0.1:8765/index.html?devDemo=1#math'});
 for(let i=0;i<150&&!(await ev('!!window.BallZMathLab?._debug'));i++)await sleep(100);
 await sleep(1500);
 const M='window.BallZMathLab._debug';
 const dice=async(age,name,ball=false)=>{
  await ev(`(${M}.setAge(${age}),${M}.startGame('dice'),true)`);await sleep(1300);
  if(ball)await ev(`(document.querySelector('#math .ml-app').dataset.input='ball',true)`);
  await shot(name+'-wait');
  await ev(`(${M}.roll(),true)`);await sleep(2200);await shot(name);
 };
 await dice(9,'tv-age9');
 await dice(12,'tv-age12');
 await dice(4,'tv-age4');
 await dice(9,'tv-age9-ball',true);
 await ev(`(${M}.showGames(),true)`);await sleep(600);await shot('tv-games-ball');
 await size(1280,720);await dice(9,'laptop-age9');await dice(12,'laptop-age12');
 await size(390,844);await dice(9,'phone-age9');await dice(12,'phone-age12');
 // Music Lab pause with ball focus
 await size(1920,1080);
 await ev(`(location.hash='#music',true)`);for(let i=0;i<100&&!(await ev('!!window.BallZMusicLab?._debug'));i++)await sleep(100);await sleep(1500);
 await shot('music-pick');
 await ev(`(()=>{const d=window.BallZMusicLab._debug;d.choose&&d.choose();return true})()`);await sleep(900);
 await ev(`(()=>{const d=window.BallZMusicLab._debug;d.choose&&d.choose();return true})()`);await sleep(2500);
 await ev(`(document.querySelector('#music [data-rr=pause]').click(),true)`);await sleep(700);await shot('music-pause');
 // Science Lab header hint (pretend a ball just sent motion)
 await ev(`(location.hash='#science',true)`);for(let i=0;i<100&&!(await ev('!!window.BallZScienceLab'));i++)await sleep(100);await sleep(1200);
 await ev(`(()=>{const ad=window.BallZScienceLab.adapter;for(let i=0;i<20;i++)ad.sample([0,9.81,0],[0,0,0],1/800);return true})()`);await sleep(400);await shot('science-map-ball');
 await ev(`(window.BallZScienceLab.open('spin'),true)`);await sleep(900);await shot('science-station-ball');
 socket.close();
}
main().catch(e=>{console.error(e);process.exit(1)});

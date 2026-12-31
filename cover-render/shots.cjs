/* Temporary (removed before merge): real Chrome pictures of the More Games page, one per selected cover. */
const fs=require('node:fs');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const [base,output,port]=process.argv.slice(2);fs.mkdirSync(output,{recursive:true});
(async()=>{
 let pages;for(let i=0;i<100;i++){try{pages=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();if(pages.length)break}catch{}await sleep(100)}
 const ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
 let seq=0;const pend=new Map();ws.onmessage=e=>{const r=JSON.parse(e.data);if(r.id&&pend.has(r.id)){pend.get(r.id)(r);pend.delete(r.id)}};
 const cdp=(method,params={})=>new Promise(res=>{const id=++seq;pend.set(id,res);ws.send(JSON.stringify({id,method,params}))});
 const ev=async x=>(await cdp('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true})).result?.result?.value;
 const until=async(x,t=200)=>{for(let i=0;i<t;i++){if(await ev(x))return true;await sleep(100)}return false};
 const shot=async(name,w,h)=>{const r=await cdp('Page.captureScreenshot',{format:'jpeg',quality:80,clip:{x:0,y:0,width:w,height:h,scale:1}});fs.writeFileSync(output+'/'+name+'.jpg',Buffer.from(r.result.data,'base64'))};
 for(const [w,h,tag] of [[1440,900,'tv'],[390,844,'phone']]){
  await cdp('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:tag==='phone'});
  await cdp('Page.navigate',{url:base+'/?devDemo=1#home'});await sleep(1500);
  await until("!!document.querySelector('[data-game=\"more-games\"]')");
  for(let i=0;i<5&&!(await ev("document.getElementById('bzPanel')?.open"));i++){await ev("document.querySelector('[data-game=\"more-games\"]').click()");await sleep(700)}
  await ev("document.getElementById('bzConsole').dataset.controlMode='ball'");
  const ids=await ev("[...document.querySelectorAll('#bzPanel .bz-library-ready .bz-tile')].map(t=>t.dataset.game)");
  for(const [i,id] of (ids||[]).entries()){
   if(tag==='phone'&&i>0)break;
   await ev(`(()=>{const ts=[...document.querySelectorAll('#bzPanel .bz-library-ready .bz-tile')];ts.forEach(t=>t.classList.remove('bz-motion-focus'));ts[${i}].classList.add('bz-motion-focus');ts[${i}].dispatchEvent(new PointerEvent('pointerover',{bubbles:true}))})()`);
   await sleep(900);await until("document.querySelector('.bz-library-hero img')?.complete",30);await sleep(300);
   await shot(tag+'-'+String(i).padStart(2,'0')+'-'+id,w,h);
  }
 }
 console.log('shots done');process.exit(0);
})().catch(e=>{console.error(e);process.exit(1)});

/* Temporary visual check for Ball Pet (not for main): real headless Chrome
   screenshots of the pick screen, each pet, and the main reactions. */
const assert=require('node:assert/strict'),fs=require('node:fs');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const output=process.argv[2]||'/tmp/ballz-pet-preview';
fs.mkdirSync(output,{recursive:true});
async function main(){
 let pages;for(let i=0;i<400;i++){try{pages=await(await fetch('http://127.0.0.1:9222/json/list')).json();if(pages.length)break}catch{}await sleep(100)}
 assert(pages?.length,'headless Chrome must start');
 const socket=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
 await new Promise((res,rej)=>{socket.onopen=res;socket.onerror=rej});
 let seq=0;const pending=new Map(),logs=[];
 socket.onmessage=e=>{const r=JSON.parse(e.data);if(r.method==='Runtime.exceptionThrown')logs.push('EXC '+JSON.stringify(r.params.exceptionDetails).slice(0,600));if(r.method==='Runtime.consoleAPICalled')logs.push(r.params.type+' '+r.params.args.map(a=>a.value??a.description).join(' ').slice(0,300));if(!r.id)return;const cb=pending.get(r.id);if(cb){pending.delete(r.id);r.error?cb.reject(Error(JSON.stringify(r.error))):cb.resolve(r.result)}};
 function cdp(method,params={}){return new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}))})}
 async function evalPage(expression){const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails).slice(0,800));return r.result.value}
 async function until(expression,description){for(let i=0;i<300;i++){if(await evalPage(expression))return;await sleep(100)}throw Error('Timed out: '+description+' · '+logs.slice(-12).join('\n'))}
 async function size(width,height){await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})}
 async function shot(name,fmt='jpeg',scale=.6){const m=await evalPage('[innerWidth,innerHeight]');const r=await cdp('Page.captureScreenshot',{format:fmt,quality:fmt==='png'?undefined:72,clip:{x:0,y:0,width:m[0],height:m[1],scale}});fs.writeFileSync(output+'/'+name+'.'+(fmt==='png'?'png':'jpg'),Buffer.from(r.data,'base64'));for(const [i,chunk] of r.data.match(/.{1,3400}/g).entries())console.log('VISUAL_PREVIEW '+name+' '+i+' '+chunk);}
 await cdp('Page.enable');await cdp('Runtime.enable');await size(1600,900);
 await cdp('Page.navigate',{url:'http://127.0.0.1:8765/?devDemo=1#pet'});
 await until("!!window.BallZPet&&!document.getElementById('pet').hidden&&!document.documentElement.hasAttribute('data-ballz-boot')",'Ball Pet opens');
 await sleep(2500);
 const D='window.BallZPet._debug';
 await evalPage(D+'.mute(true)');
 await shot('01-pick');
 for(const id of ['dragon','hamster','robot','puppy']){await evalPage(D+`.setPet('${id}')`);await sleep(1400);await shot('02-pick-'+id);}
 await evalPage(D+".setPet('jelly')");await sleep(500);
 await evalPage(D+'.startPlay()');await sleep(1800);await shot('03-play-jelly');
 await evalPage(D+".mouseMove('shake')");await sleep(450);await shot('04-shake-mid');await sleep(900);await shot('05-after-shake');
 await evalPage(D+".mouseMove('toss')");await sleep(350);await shot('06-toss-air');await sleep(1400);
 await evalPage(D+".puppetAct('drop')");await sleep(900);await shot('07-dizzy');await sleep(3500);
 await evalPage(D+".mouseMove('rock')");await sleep(3200);await shot('08-rock-love');await sleep(4000);await shot('09-rock-sleep');
 await evalPage(D+".puppetAct('flip')");await sleep(1600);await shot('10-flipped');
 await evalPage(D+".puppetAct('flip')");await sleep(1600);
 for(const id of ['dragon','hamster','robot','puppy']){
  await evalPage(D+".showPick()");await evalPage(D+`.setPet('${id}')`);await sleep(300);await evalPage(D+'.startPlay()');await sleep(1500);
  await shot('11-play-'+id);
  await evalPage(D+".mouseMove('shake')");await sleep(500);await shot('12-shake-'+id);await sleep(2200);
 }
 await size(390,844);await sleep(600);await evalPage(D+".showPick()");await sleep(1200);await shot('20-phone-pick');
 await evalPage(D+'.startPlay()');await sleep(1500);await shot('21-phone-play');
 // lobby: home shelf with More Games
 await size(1600,900);await cdp('Page.navigate',{url:'http://127.0.0.1:8765/?devDemo=1#home'});await sleep(3500);await shot('30-home');
 // lobby art pieces: the room with a happy pet, and large portraits of every pet
 await size(1600,900);await cdp('Page.navigate',{url:'http://127.0.0.1:8765/?devDemo=1#pet'});
 await until("!!window.BallZPet&&!document.getElementById('pet').hidden&&!document.documentElement.hasAttribute('data-ballz-boot')",'Ball Pet reopens');
 await sleep(1500);await evalPage(D+'.mute(true)');
 await evalPage("(()=>{const st=document.createElement('style');st.textContent='#pet .bp-top,#pet .bp-bottom,#pet .bp-tag,#pet .bp-bubble,#pet .bp-coach,#pet .bp-banner{display:none!important}';document.head.append(st);return 1})()");
 await evalPage(D+".setPet('puppy')");await evalPage(D+'.startPlay()');await sleep(600);
 await evalPage(D+".scene.setFrame({radius:.43,center:.5,maxW:.5})");await sleep(2500);
 await evalPage(D+".brain.set('love')");await sleep(1300);await shot('40-art-room','jpeg',1);
 const big=await evalPage(D+".scene.portraits(['jelly','dragon','hamster','robot','puppy'],560)");
 for(const [id,url] of Object.entries(big)){const b64=url.split(',')[1];for(const [i,chunk] of b64.match(/.{1,3400}/g).entries())console.log('VISUAL_PREVIEW 41-portrait-'+id+' '+i+' '+chunk);}
 console.log(logs.join('\n'));
 process.exit(0);
}
main().catch(e=>{console.error(e);process.exit(1)});

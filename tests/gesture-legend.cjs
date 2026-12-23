/* Chrome verification of the actual shared keys, across desktop and phone.
   Uses the installed Chrome executable and native CDP (no npm dependencies). */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const css=fs.readFileSync('dist/console-controls/gesture-legend.css','utf8');
for(const f of ['dist/index.html','dist/putt-club.html']){
 const html=fs.readFileSync(f,'utf8');
 const embedded=html.match(/<style id="bzGestureLegendStyle">\n([\s\S]*?)<\/style>/);
 assert(embedded, f+' contains inline legend finish');
 assert.equal(embedded[1],css,f+' embeds the exact canonical gesture-legend.css');
 assert(html.indexOf('bzGestureLegendStyle')>html.indexOf('kid-first.css'));
}
assert.match(css,/--bz-legend-shake:#ffd166/);
assert.match(css,/--bz-legend-toss:#d6aaff/);
const {face}=require('../dist/console-controls/menu-key.js');
assert.match(face('both','Back'),/bz-legend-shake">Shake<\/span> or <span class="bz-legend-toss">toss<\/span>/);
assert.match(css,/border:1\.5px solid var\(--bz-legend-edge\)/);
assert.match(css,/border-top:2px solid currentColor;\s*border-right:2px solid currentColor;transform:rotate\(-45deg\)/);
assert.doesNotMatch(css,/(?:^|[;{])\s*display\s*:/,'leave existing legend visibility rules untouched');
if(!process.argv.includes('--browser')){console.log('Both active pages embed the exact shared legend finish; no display overrides; upward arrow.');process.exit(0)}
async function main(){
 let pages;for(let i=0;i<100;i++){try{pages=await(await fetch('http://127.0.0.1:9222/json/list')).json();if(pages.some(p=>p.type==='page'))break}catch{}await sleep(100)}
 assert(pages?.length,'Chrome must start');
 const socket=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
 await new Promise((res,rej)=>{socket.onopen=res;socket.onerror=rej});
 let seq=0;const pending=new Map();
 socket.onmessage=e=>{const r=JSON.parse(e.data),cb=pending.get(r.id);if(cb){pending.delete(r.id);r.error?cb.reject(Error(JSON.stringify(r.error))):cb.resolve(r.result)}};
 const cdp=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}))});
 const evalPage=async expression=>{const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
 const size=(width,height)=>cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
 const output='/tmp/ballz-legend-preview';
 fs.mkdirSync(output,{recursive:true});
 try{
  await cdp('Page.enable');await size(1440,900);await cdp('Page.navigate',{url:'http://127.0.0.1:8765/?devDemo=1#home'});
  let ready=false;for(let i=0;i<150;i++){ready=await evalPage("document.querySelector('#bzConsole .bz-control-legend [data-gesture=menu]')!==null&&!!window.BallZMenuKey");if(ready)break;await sleep(100)}
  assert(ready,'production console and key renderer must initialize');
  const inspect=selector=>evalPage(`(()=>{const k=document.querySelector(${JSON.stringify(selector)}),r=k.getBoundingClientRect(),read=e=>getComputedStyle(e);return {width:r.width,right:r.right,border:read(k).borderTopColor,items:[...k.querySelectorAll(':scope > [data-gesture]')].map(c=>{const b=c.querySelector('b'),s=c.querySelector('small'),m=c.querySelector('.bz-gesture-mark'),f=m&&getComputedStyle(m,'::after'),box=c.getBoundingClientRect(),text=s.getBoundingClientRect();return {gesture:c.dataset.gesture,action:s.textContent,label:b.textContent,b:parseFloat(read(b).fontSize),s:parseFloat(read(s).fontSize),ink:read(s).color,wrap:read(s).whiteSpace,overflow:text.right>box.right+2||text.left<box.left-2||s.scrollWidth>s.clientWidth+2,arrow:f?.transform,arrowTop:f?.top}})}})()`);
  function verify(result,width,name){
   assert(result.width>0,name+' is visible');
   assert(result.right<=width+2,name+' fits viewport');
   assert.equal(result.items.length,5,name+' keeps five gestures');
   assert.match(result.border,/^rgba\(165, 203, 82, 0\.70?\d*\)$/,name+' has soft lime outline');
   assert(result.items.every(c=>c.s>=c.b&&c.b>=14),name+' readable labels and gesture text');
   assert(result.items.every(c=>!c.overflow),name+' no text overflow: '+JSON.stringify(result.items.filter(c=>c.overflow)));
   for(const [gesture,ink] of [['left','rgb(152, 198, 255)'],['right','rgb(255, 154, 167)'],['select','rgb(196, 255, 89)'],['menu','rgb(255, 209, 102)'],['back','rgb(214, 170, 255)']]){
    const item=result.items.find(c=>c.gesture===gesture);
    assert.equal(item.ink,ink);assert.equal(item.wrap,'nowrap');
    if(gesture==='left'||gesture==='right')assert.equal(item.action,gesture==='left'?'Tap blue':'Tap red',name+' direction instructions match physical input');
   }
   const toss=result.items.find(c=>c.gesture==='back');
   assert.match(toss.arrow,/matrix\(0\.707107, -0\.707107, 0\.707107, 0\.707107/,'arrowhead points upward');
   assert.equal(toss.arrowTop,'0px');
  }
  await evalPage("document.activeElement?.blur();");
  for(const [width,height] of [[1440,900],[1024,768],[800,600],[390,844],[320,500]]){
   await size(width,height);await sleep(160);const result=await inspect('#bzConsole .bz-control-legend');verify(result,width,'home '+width);console.log('Home key verified at '+width+'×'+height);
   if(width===1440||width===390){const pic=await cdp('Page.captureScreenshot',{format:'jpeg',quality:72});fs.writeFileSync(output+'/home-'+width+'.jpg',Buffer.from(pic.data,'base64'))}
  }
  // A real contextual menu-key DOM, built by the production decorator. It uses
  // the same art without forcing the physical connection or changing input.
  await evalPage("(()=>{const k=document.createElement('div');k.id='legendTestFixture';k.className='bz-quick-key';k.style.cssText='position:fixed;inset:auto 0 0;margin:0 auto;z-index:99999;width:min(100%,980px)';document.body.append(k);window.BallZMenuKey.navigation(k,{options:true})})()");
  for(const [width,height] of [[1440,900],[390,844],[320,500]]){await size(width,height);await sleep(100);verify(await inspect('#legendTestFixture'),width,'context '+width);console.log('Context key verified at '+width+'×'+height)}
  assert(await evalPage("(()=>{const k=document.getElementById('legendTestFixture');k.hidden=true;return getComputedStyle(k).display==='none'})()"),'hidden contextual key stays hidden');
  console.log('Shared legend visual regression passed.');
 }finally{socket.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});

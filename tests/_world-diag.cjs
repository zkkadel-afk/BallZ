/* TEMPORARY diagnostic (not for main): street zoom at several spots, logs map/tile state. */
const assert=require('node:assert/strict');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function main(){
 let pages;for(let i=0;i<100;i++){try{pages=await(await fetch('http://127.0.0.1:9222/json/list')).json();if(pages.length)break}catch{}await sleep(100)}
 const socket=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
 await new Promise((res,rej)=>{socket.onopen=res;socket.onerror=rej});
 let seq=0;const pending=new Map(),net={};
 const bump=k=>net[k]=(net[k]||0)+1,host=u=>/arcgis/.test(u)?(/Reference/.test(u)?'labels':'sat'):/elevation/.test(u)?'dem':null;
 const urls={};
 socket.onmessage=e=>{const r=JSON.parse(e.data);
  if(r.method==='Network.requestWillBeSent'){const h=host(r.params.request.url);if(h){urls[r.params.requestId]=h;bump(h+':req');}}
  if(r.method==='Network.responseReceived'){const h=urls[r.params.requestId];if(h)bump(h+':'+r.params.response.status+(r.params.response.protocol?'/'+r.params.response.protocol:''));}
  if(r.method==='Network.loadingFailed'){const h=urls[r.params.requestId];if(h)bump(h+':fail:'+(r.params.canceled?'cancel':r.params.errorText));}
  if(r.method==='Runtime.exceptionThrown')console.log('EXC',r.params.exceptionDetails?.exception?.description);
  if(!r.id)return;const cb=pending.get(r.id);if(cb){pending.delete(r.id);r.error?cb.reject(Error(JSON.stringify(r.error))):cb.resolve(r.result)}};
 const cdp=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}))});
 async function ev(expression){const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 async function key(k){for(const type of ['keyDown','keyUp'])await cdp('Input.dispatchKeyEvent',{type,key:k,text:type==='keyDown'&&k.length===1?k:undefined});}
 async function shot(name){const r=await cdp('Page.captureScreenshot',{format:'jpeg',quality:55,clip:{x:0,y:0,width:1280,height:720,scale:.6}});for(const [i,c] of r.data.match(/.{1,3400}/g).entries())console.log('VISUAL_PREVIEW '+name+' '+i+' '+c);}
 await cdp('Runtime.enable');await cdp('Page.enable');await cdp('Network.enable');
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{let real;Object.defineProperty(window,'maplibregl',{configurable:true,get(){return real},set(v){real=v;const M=v.Map;v.Map=function(o){const m=new M(o);window.__map=m;return m};v.Map.prototype=M.prototype;}});})()`});
 await cdp('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
 await cdp('Page.navigate',{url:'http://127.0.0.1:8765/?devDemo=1#world'});
 for(let i=0;i<300&&!(await ev("window.BallZWorld?.state==='spin'&&!!window.__map"));i++)await sleep(100);
 await sleep(4000);
 const STATE=`(()=>{const m=window.__map,tm=m.style.tileManagers,c=m.getCenter();
  const sum=t=>{const o={};for(const x of Object.values(t?._tiles||{})){const k=x.tileID.overscaledZ+'/'+x.tileID.canonical.z+':'+x.state;o[k]=(o[k]||0)+1;}return o;};
  return {zoom:+m.getZoom().toFixed(3),pitch:+m.getPitch().toFixed(1),center:[+c.lat.toFixed(3),+c.lng.toFixed(3)],elev:Math.round(m.transform.elevation||0),terrain:!!m.getTerrain(),loaded:m.areTilesLoaded(),
   proj:m.style.projection?.name||m.getProjection?.()?.type,globeT:m.transform.getProjectionData?undefined:undefined,
   sat:sum(tm.satellite),dem:sum(m.terrain?.tileManager||tm.terrain),
   clear:(()=>{try{const tr=m.transform,cam=tr.getCameraLngLat(),c=tr.center;return {cam:[cam.lat,cam.lng],alt:tr.getCameraAltitude(),trElev:tr.elevation,qCam:m.queryTerrainElevation(cam),qCamArr:m.queryTerrainElevation([cam.lng,cam.lat]),qCtr:m.queryTerrainElevation(c),zCam:m.terrain.getElevationForLngLatZoom(cam,tr.tileZoom),zCtr:m.terrain.getElevationForLngLatZoom(c,tr.tileZoom),ex:m.terrain.exaggeration}}catch(e){return String(e)}})(),rtt:m.terrain?Object.keys(m.terrain.tileManager?._renderableTilesKeys||{}).length:null}})()`;
 const spots=(process.env.SPOTS||'tepui:5.97,-62.53;kauai:22.07,-159.6;andes:-13.2,-72.5;fjord:61.2,7.0;brazil:-12,-52').split(';');
 for(const s of spots){const [name,ll]=s.split(':'),[lat,lng]=ll.split(',').map(Number);
  for(const k in net)delete net[k];
  await ev(`BallZWorld._lookAt(${lat},${lng})`);await sleep(1500);
  for(let i=0;i<9;i++){await key('+');await sleep(250);}
  const zs=[];for(let i=0;i<20;i++){zs.push(await ev('window.__map.getZoom()'));await sleep(50);}
  await sleep(6000);
  const zs2=[];for(let i=0;i<20;i++){zs2.push(await ev('window.__map.getZoom()'));await sleep(50);}
  console.log('DIAG',name,'roam',await ev('BallZWorld.zoom'),'zoomSpread',Math.min(...zs2).toFixed(4),Math.max(...zs2).toFixed(4),JSON.stringify(await ev(STATE)));
  await shot(name+'-8s');
  await sleep(12000);
  console.log('DIAG',name,'late',JSON.stringify(await ev(STATE)),'NET',JSON.stringify(net));
  await shot(name+'-20s');
  await key('ArrowRight');await sleep(5000);console.log('DIAG',name,'afterSpin',JSON.stringify(await ev(STATE)));await shot(name+'-spun');
  for(let i=0;i<6;i++){await cdp('Input.dispatchMouseEvent',{type:'mouseWheel',x:640,y:300,deltaX:0,deltaY:-400});await sleep(150);}await sleep(8000);console.log('DIAG',name,'afterWheel',JSON.stringify(await ev(STATE)));await shot(name+'-wheel');
  await key('Escape');for(let i=0;i<80&&!(await ev("BallZWorld.state==='spin'&&document.getElementById('world').dataset.worldZoom==='space'"));i++)await sleep(100);await sleep(1500);
 }
 socket.close();
}
main().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});

/* Tiny route bridge. The renderer, sensor inference and backdrop load only
   once the player starts Ball Twin. No Bluetooth ownership changes. */
(function(){
'use strict';
let loading=null,active=false,pending=false,epoch=0;
const base=new URL('.',document.currentScript.src),lab=new URLSearchParams(location.search).get('twinlab')==='1';
function script(name){return new Promise((res,rej)=>{const el=document.createElement('script');el.src=new URL(name,base).href;el.onload=res;el.onerror=()=>{el.remove();rej(Error(name));};document.head.append(el);});}
function ensure(){if(loading)return loading;loading=(async()=>{if(!window.BallZMotionEngine)await script('motion-engine.js?v=1');if(!window.BallZTwinRenderer)await script('twin-renderer.js?v=2-live');if(!window.BallZTwin)await script('twin-ui.js?v=1');})().catch(e=>{loading=null;throw e;});return loading;}
function setPending(value){pending=value;const section=document.getElementById('twin');if(section)section.dataset.bzTwinMenu=String(value);}
function start(options={}){
 if(active)return;if(window.BallZDevDemo===false&&!lab&&!(window.BallZConnectionUX?.snapshot()?.ready??(typeof phase==='string'&&phase==='ready'))){document.getElementById('connect')?.click();return;}setPending(false);active=true;document.body.classList.add('bz-twin-route');
 const run=++epoch;ensure().then(()=>{if(active&&run===epoch){window.BallZTwin.enter(typeof phase==='string'?phase:'disconnected');if(options.demo&&window.BallZDevDemo!==false&&['disconnected','error'].includes(typeof phase==='string'?phase:'disconnected'))document.getElementById('twinDemo')?.click();}}).catch(()=>{if(active&&run===epoch){document.getElementById('twinStatusText').textContent='Could not load Ball Twin';document.getElementById('twinRenderError').hidden=false;document.getElementById('twinRenderError').textContent='Return to the library and try opening Ball Twin again.';}});
}
window.BallZTwinEntry={
 get pending(){return pending;},
 start,
 page(prev,next){
  if(next!=='twin'){setPending(false);active=false;document.body.classList.remove('bz-twin-route');++epoch;window.BallZTwin?.leave();return;}
  if(prev===next&&(pending||active))return;
  // Capture links retain their direct-to-lab behavior.
  if(lab){start();return;}
  setPending(true);document.body.classList.remove('bz-twin-route');
 },
 sample(a,g,q,dt){if(active)window.BallZTwin?.sample(a,g,q,dt);},
 phase(p){if(active)window.BallZTwin?.phase(p);}
};
})();

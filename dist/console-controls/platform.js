/* Shared arcade lifecycle: one checkpoint per game, native pairing, and TV
   screen-awake policy. Game engines retain their own physics and gesture gates. */
(function(root,factory){
 const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;
 else {root.BallZPlatform=api;api.mount();}
})(globalThis,function(root){
 'use strict';
 const adapters=new Map(),memory=new Map(),validity=new Map(),prefix='ballz-platform-save-v1:',limit=600000;
 function storage(){try{return root.localStorage}catch{return null}}
 function createStore(id,{validate=()=>true,version=1}={}){
  const key=prefix+id;
  function decode(raw){try{const data=JSON.parse(raw);return data?.v===version&&validate(data.value)?data.value:null}catch{return null}}
  function read(){
   if(memory.has(key))return decode(memory.get(key));
   let raw=null;try{raw=storage()?.getItem(key)}catch{}
   memory.set(key,raw);const value=decode(raw);validity.set(key,!!value);return value;
  }
  function write(value){
   try{if(!validate(value))return false;const raw=JSON.stringify({v:version,value});if(raw.length>limit)return false;
    if(memory.get(key)===raw)return true;memory.set(key,raw);validity.set(key,true);
    try{storage()?.setItem(key,raw)}catch{}return true;
   }catch{return false}
  }
  function clear(){memory.set(key,null);validity.set(key,false);try{storage()?.removeItem(key)}catch{}}
  function has(){if(!validity.has(key))validity.set(key,!!read());return validity.get(key)}
  return {read,has,write,clear};
 }
 function register(id,adapter){adapters.set(id,adapter);return()=>{if(adapters.get(id)===adapter)adapters.delete(id)}}
 function invoke(id,method,...args){try{return adapters.get(id)?.[method]?.(...args)}catch(e){root.console?.warn?.('BallZ '+id+' '+method+' unavailable',e);return null}}
 function checkpoint(id,reason='manual'){return invoke(id,'checkpoint',reason)}
 function checkpointActive(reason){let id=root.document?.documentElement?.dataset?.ballzRoute;return id?checkpoint(id,reason):null}
 function resumeLabel(id){return invoke(id,'resumeLabel')||null}
 function nativeAction(phase){
  if(['connecting','reconnecting'].includes(phase))return {id:'disconnect',label:'Cancel connection'};
  if(['disconnected','error'].includes(phase))return {id:'connect',label:'Connect ball'};
  return null;
 }
 function phase(){return root.document?.getElementById('connect')?.closest?.('.connection')?.dataset?.state||'disconnected'}
 function connect(){const action=nativeAction(phase()),button=action&&root.document?.getElementById(action.id);if(!button||button.hidden||button.disabled)return false;button.click();return true}
 function bindRecovery(button){if(!button)return button;button.dataset.bzRecovery='true';button.onclick=connect;paintRecovery(button);return button}
 function paintRecovery(button){
  const action=nativeAction(phase());const native=action&&root.document?.getElementById(action.id);
  const label=button.querySelector?.('strong')||button.querySelector?.('span')||button;
  if(action&&label.textContent!==action.label)label.textContent=action.label;
  button.disabled=!action||!native||native.hidden||native.disabled;
 }
 function refreshRecovery(){for(const button of root.document?.querySelectorAll?.('[data-bz-recovery="true"]')||[])paintRecovery(button)}
 let currentAdapter=null,currentRoute='';
 function leaveRoute(id,next){if(id===next)return;invoke(id,'suspend','route');checkpoint(id,'route');invoke(id,'leave',next);currentAdapter=null;currentRoute='';}
 function enterRoute(id,previous,ready){if(id===previous)return;currentRoute=id;currentAdapter=adapters.get(id)||null;invoke(id,'phase',!!ready);invoke(id,'enter',previous)}
 function routePhase(id,ready){invoke(id,'phase',!!ready);refreshRecovery()}
 function input(id,a,g,dt,q){if(id===currentRoute&&currentAdapter?.sample&&!root.document?.hidden)invoke(id,'sample',a,g,dt,q)}

 // A wake lock is an optional convenience, never a prerequisite for TV mode.
 // Screen locks can be revoked on tab hide; reacquire only while TV mode is on.
 function createWakeLock({request,isVisible=()=>true}){
  let enabled=false,held=null,requesting=false,generation=0;
  async function sync(){
   if(!enabled||!isVisible()){
    generation++;const old=held;held=null;if(old)try{await old.release()}catch{}return;
   }
   if(!request||requesting||held&&!held.released)return;
   requesting=true;const stamp=generation;
   try{const lock=await request();if(!enabled||!isVisible()||stamp!==generation){await lock.release();return}held=lock;
    lock.addEventListener?.('release',()=>{if(held===lock)held=null},{once:true});
   }catch{}finally{requesting=false;if(stamp!==generation&&enabled&&isVisible())void sync()}
  }
  return {setEnabled(v){enabled=!!v;return sync()},sync,get active(){return !!held&&!held.released}};
 }
 let installed=false,screenLock;
 function mount(){if(installed||!root.document)return;installed=true;
  const doc=root.document;
  doc.addEventListener('ballz:connection-ui',refreshRecovery);
  screenLock=createWakeLock({request:root.navigator?.wakeLock?.request?()=>root.navigator.wakeLock.request('screen'):null,isVisible:()=>!doc.hidden});
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden){if(currentRoute)invoke(currentRoute,'suspend','hidden');checkpointActive('hidden');}screenLock.sync()});
  root.addEventListener('pagehide',()=>{checkpointActive('pagehide');screenLock.setEnabled(false)});
  root.addEventListener('pageshow',()=>screenLock.setEnabled(doc.body?.dataset.bzTvLayout==='true'));
 }
 function tv(enabled){return screenLock?.setEnabled(enabled)}
 return {createStore,register,invoke,checkpoint,checkpointActive,resumeLabel,connect,bindRecovery,nativeAction,refreshRecovery,createWakeLock,mount,tv,has:id=>adapters.has(id),leaveRoute,enterRoute,routePhase,input};
});

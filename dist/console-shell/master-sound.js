/* One site-wide mute state per page visit. Start with audio on every time. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BallZMasterSound=api.mount(root,document);
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const key='ballz.masterSound.v1';
 function create(){
  // An explicit mute applies only to this open tab/session. A reload or a
  // fresh visit always starts audible, even if an earlier version saved mute.
  let muted=false;
  const listeners=new Set();
  function setMuted(value){
   const next=!!value;if(next===muted)return;
   muted=next;
   for(const listener of listeners){try{listener(muted);}catch{}}
  }
  return {get muted(){return muted;},get label(){return muted?'Unmute':'Mute';},setMuted,toggle(){setMuted(!muted);},subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);}};
 }
 function mount(win,doc){
  const api=create();
  function init(){
   const button=doc.getElementById('bzMasterMute');if(!button)return;
   function render(){button.dataset.muted=String(api.muted);button.querySelector('.bz-mute-label').textContent=api.label;button.setAttribute('aria-label',api.label+' BallZ audio');button.title=api.label+' BallZ audio';}
   render();api.subscribe(render);
   button.addEventListener('click',()=>api.toggle());
  }
  win.addEventListener('pageshow',e=>{if(e.persisted)api.setMuted(false);});
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',init,{once:true});else init();
  return api;
 }
 return {create,mount,key};
});

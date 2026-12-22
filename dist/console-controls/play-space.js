/* Shared room preference; no room measurement, permission or automatic inference. */
(function(root){
'use strict';
const KEY='ballz-play-space-v1',DEFAULT='compact';
const modes=Object.freeze({
 seated:Object.freeze({name:'Seated',input:'handheld',fullScale:0,description:'Handheld putting'}),
 compact:Object.freeze({name:'Compact',input:'roll',fullScale:12.5,description:'Short rolls'}),
 open:Object.freeze({name:'Open',input:'roll',fullScale:21,description:'Full rolls'})
});
const valid=v=>typeof v==='string'&&Object.prototype.hasOwnProperty.call(modes,v);
const normalize=v=>valid(v)?v:DEFAULT;
function create(storage){
 let value=DEFAULT;const listeners=new Set;
 try{value=normalize(storage?.getItem(KEY))}catch{}
 function notify(){for(const fn of listeners){try{fn(value,modes[value])}catch{}}}
 return {get:()=>value,profile:(v=value)=>modes[normalize(v)],set(v){
  if(!valid(v))return value;
  const changed=v!==value;value=v;
  try{storage?.setItem(KEY,v)}catch{}
  if(changed)notify();return value;
 },sync(v){const next=normalize(v);if(next!==value){value=next;notify()}return value},
 subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)},
 putt(route,physical){return {space:value,roll:physical===true&&route==='1'&&modes[value].input==='roll'}}
 };
}
let storage;try{storage=root.localStorage}catch{}
const store=create(storage);
root.addEventListener?.('storage',e=>{if(e.key===KEY||e.key===null)store.sync(e.key===null?null:e.newValue)});
const api={KEY,DEFAULT,modes,normalize,create,...store};
root.BallZPlaySpace=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);

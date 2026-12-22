/* Presentation timing only. Never change physical gesture or physics thresholds.
   A step must be visible long enough to read; returning from a hidden tab
   starts its reading window again. No queued event can unlock a new step. */
(function(root){
 'use strict';
 function create({now=()=>root.performance.now(),visible=()=>!root.document?.hidden,epoch=()=>visibilityEpoch,readMs=2200,confirmMs=900}={}){
  let since=now(),delay=readMs,stamp=epoch();
  function reset(ms=readMs){since=now();delay=ms;stamp=epoch();}
  function ready(){
   if(!visible()||stamp!==epoch()){reset(delay);return false;}
   return now()-since>=delay;
  }
  return {reset,ready,confirm:()=>reset(confirmMs)};
 }
 let visibilityEpoch=0;
 root.document?.addEventListener?.('visibilitychange',()=>visibilityEpoch++);
 const api={create};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BallZInstructionGate=api;
})(globalThis);

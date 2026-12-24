/* 2-Ball route stubs (2-Ball Bowling and Glow Rally). Each game loads on
   demand with its own files; this registers its route with the shared BallZ
   lifecycle so showPage() knows it, and forwards each lifecycle call once the
   game is ready. One small file keeps the first load to a single request. */
(function(){
 'use strict';
 const P=window.BallZPlatform;if(!P)return;
 const routes={'bowling-duo':'BallZBowlingDuo','glow-rally':'BallZGlowRally'};
 for(const [id,name] of Object.entries(routes)){
  if(P.has(id))continue;
  const game=()=>window[name];
  let ready=false;
  P.register(id,{
   enter:previous=>{game()?.phase?.(ready);game()?.enter?.(previous);},
   leave:next=>game()?.leave?.(next),
   phase:value=>{ready=!!value;game()?.phase?.(ready);},
   sample:(a,g,dt,q)=>game()?.sample?.(a,g,dt,q),
   suspend:why=>game()?.suspend?.(why),
   resumeLabel:()=>null
  });
 }
})();

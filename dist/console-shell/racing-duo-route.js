/* 2-Ball Racing route stub. The split-screen game loads on demand with
   Racing's files; this registers the route with the shared BallZ lifecycle so
   showPage() knows it, and forwards each lifecycle call once the game is ready. */
(function(){
 'use strict';
 const P=window.BallZPlatform;if(!P||P.has('racing-duo'))return;
 const game=()=>window.BallZRacingDuo;
 let ready=false;
 P.register('racing-duo',{
  enter:previous=>{game()?.phase?.(ready);game()?.enter?.(previous);},
  leave:next=>game()?.leave?.(next),
  phase:value=>{ready=!!value;game()?.phase?.(ready);},
  sample:(a,g,dt,q)=>game()?.sample?.(a,g,dt,q),
  suspend:why=>game()?.suspend?.(why),
  resumeLabel:()=>null
 });
})();

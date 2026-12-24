/* 2-Ball Bowling route stub. The game loads on demand with Bowling's files;
   this registers the route with the shared BallZ lifecycle so showPage()
   knows it, and forwards each lifecycle call once the game is ready. */
(function(){
 'use strict';
 const P=window.BallZPlatform;if(!P||P.has('bowling-duo'))return;
 const game=()=>window.BallZBowlingDuo;
 let ready=false;
 P.register('bowling-duo',{
  enter:previous=>{game()?.phase?.(ready);game()?.enter?.(previous);},
  leave:next=>game()?.leave?.(next),
  phase:value=>{ready=!!value;game()?.phase?.(ready);},
  sample:(a,g,dt,q)=>game()?.sample?.(a,g,dt,q),
  suspend:why=>game()?.suspend?.(why),
  resumeLabel:()=>null
 });
})();

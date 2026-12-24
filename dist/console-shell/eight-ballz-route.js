/* 8 Ballz and Ball Pet route stubs (one file keeps the first load small). The game itself loads on demand; this registers the
   route with the shared BallZ lifecycle so showPage() knows it and waits for
   the game's files, then forwards each lifecycle call once they are ready. */
(function(){
 'use strict';
 const P=window.BallZPlatform;if(!P||P.has('eight-ballz'))return;
 const game=()=>window.BallZEightBallz;
 let ready=false;
 P.register('eight-ballz',{
  enter:previous=>{game()?.phase?.(ready);game()?.enter?.(previous);},
  leave:next=>game()?.leave?.(next),
  phase:value=>{ready=!!value;game()?.phase?.(ready);},
  sample:(a,g,dt,q)=>game()?.sample?.(a,g,dt,q),
  suspend:why=>game()?.suspend?.(why),
  checkpoint:why=>game()?.checkpoint?.(why),
  resumeLabel:()=>null
 });
})();
// Ball Pet
(function(){
 'use strict';
 const P=window.BallZPlatform;if(!P||P.has('pet'))return;
 const game=()=>window.BallZPet;
 let ready=false;
 P.register('pet',{
  enter:previous=>{game()?.phase?.(ready);game()?.enter?.(previous);},
  leave:next=>game()?.leave?.(next),
  phase:value=>{ready=!!value;game()?.phase?.(ready);},
  sample:(a,g,dt,q)=>game()?.sample?.(a,g,dt,q),
  suspend:why=>game()?.suspend?.(why),
  checkpoint:why=>game()?.checkpoint?.(why),
  resumeLabel:()=>null
 });
})();

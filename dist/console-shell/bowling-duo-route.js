/* 2-Ball route stubs (Bowling, Racing, Glow Rally, Arcade). Each game loads on demand with its
   own files; this registers the routes with the shared BallZ lifecycle so
   showPage() knows them, and forwards each lifecycle call once the game is
   ready. One small file keeps the first load to a single request. */
(function(){
 'use strict';
 const P=window.BallZPlatform;if(!P)return;
 function stub(id,game){
  if(P.has(id))return;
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
 stub('bowling-duo',()=>window.BallZBowlingDuo);
 stub('racing-duo',()=>window.BallZRacingDuo);
 stub('arcade-duo',()=>window.BallZArcadeDuo);
 stub('glow-rally',()=>window.BallZGlowRally);
 stub('grown-ups',()=>window.BallZGrownUps);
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

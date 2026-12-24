/* More Games route stubs: 8 Ballz and Smash Shop. Each game loads on demand;
   this registers its route with the shared BallZ lifecycle so showPage()
   knows it and waits for the game's files, then forwards each lifecycle call
   once they are ready. One small file for both keeps the first load lean. */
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
   checkpoint:why=>game()?.checkpoint?.(why),
   resumeLabel:()=>null
  });
 }
 stub('eight-ballz',()=>window.BallZEightBallz);
 stub('smash-shop',()=>window.BallZSmashShop);
})();

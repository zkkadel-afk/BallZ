/* 8 Ballz, Big Catch, Smash Shop, Pass Party and Spin & Sing route stubs (one small eager file for both keeps the
   first load within its request budget). The game itself loads on demand; this registers the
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
/* Big Catch: the same lazy route stub for the fishing game. */
(function(){
 'use strict';
 const P=window.BallZPlatform;if(!P||P.has('big-catch'))return;
 const game=()=>window.BallZBigCatch;
 let ready=false;
 P.register('big-catch',{
  enter:previous=>{game()?.phase?.(ready);game()?.enter?.(previous);},
  leave:next=>game()?.leave?.(next),
  phase:value=>{ready=!!value;game()?.phase?.(ready);},
  sample:(a,g,dt,q)=>game()?.sample?.(a,g,dt,q),
  suspend:why=>game()?.suspend?.(why),
  checkpoint:why=>game()?.checkpoint?.(why),
  resumeLabel:()=>null
 });
})();
/* Smash Shop: the same lazy route stub for the party game. */
(function(){
 'use strict';
 const P=window.BallZPlatform;if(!P||P.has('smash-shop'))return;
 const game=()=>window.BallZSmashShop;
 let ready=false;
 P.register('smash-shop',{
  enter:previous=>{game()?.phase?.(ready);game()?.enter?.(previous);},
  leave:next=>game()?.leave?.(next),
  phase:value=>{ready=!!value;game()?.phase?.(ready);},
  sample:(a,g,dt,q)=>game()?.sample?.(a,g,dt,q),
  suspend:why=>game()?.suspend?.(why),
  checkpoint:why=>game()?.checkpoint?.(why),
  resumeLabel:()=>null
 });
})();
/* Pass Party: the same lazy route stub for the pass-the-ball party game. */
(function(){
 'use strict';
 const P=window.BallZPlatform;if(!P||P.has('pass-party'))return;
 const game=()=>window.BallZPassParty;
 let ready=false;
 P.register('pass-party',{
  enter:previous=>{game()?.phase?.(ready);game()?.enter?.(previous);},
  leave:next=>game()?.leave?.(next),
  phase:value=>{ready=!!value;game()?.phase?.(ready);},
  sample:(a,g,dt,q)=>game()?.sample?.(a,g,dt,q),
  suspend:why=>game()?.suspend?.(why),
  checkpoint:why=>game()?.checkpoint?.(why),
  resumeLabel:()=>null
 });
})();
/* Spin & Sing: the same lazy route stub for the karaoke wheel. */
(function(){
 'use strict';
 const P=window.BallZPlatform;if(!P||P.has('spin-sing'))return;
 const game=()=>window.BallZSpinSing;
 let ready=false;
 P.register('spin-sing',{
  enter:previous=>{game()?.phase?.(ready);game()?.enter?.(previous);},
  leave:next=>game()?.leave?.(next),
  phase:value=>{ready=!!value;game()?.phase?.(ready);},
  sample:(a,g,dt,q)=>game()?.sample?.(a,g,dt,q),
  suspend:why=>game()?.suspend?.(why),
  checkpoint:why=>game()?.checkpoint?.(why),
  resumeLabel:()=>null
 });
})();

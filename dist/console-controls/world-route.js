/* Spin the World route registration. Loads eagerly (tiny) so the route exists
   before the app's first showPage(); the globe, map library and game load on
   demand from <template data-bz-game="world">. */
(function(){
 'use strict';
 let ready=false;
 const game=()=>window.BallZWorld;
 window.BallZWorldEntry={get ready(){return ready;}};
 window.BallZPlatform?.register('world',{
  phase(value){ready=!!value;game()?.phase(ready);},
  enter(previous){game()?.enter(previous,ready);},
  leave(next){game()?.leave(next);},
  suspend(reason){game()?.suspend(reason);},
  sample(a,g,dt,q){game()?.sample(a,g,dt,q);}
 });
})();

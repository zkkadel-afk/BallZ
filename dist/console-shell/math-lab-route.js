/* Math Lab route stub. The lab itself loads on demand; this registers the
   route with the shared BallZ lifecycle so showPage() knows it and waits for
   the lab's files, then forwards each lifecycle call once they are ready. */
(function(){
 'use strict';
 const P=window.BallZPlatform;if(!P||P.has('math'))return;
 const lab=()=>window.BallZMathLab;
 let ready=false;
 P.register('math',{
  enter:previous=>{lab()?.phase?.(ready);lab()?.enter?.(previous);},
  leave:next=>lab()?.leave?.(next),
  phase:value=>{ready=!!value;lab()?.phase?.(ready);},
  sample:(a,g,dt,q)=>lab()?.sample?.(a,g,dt,q),
  suspend:why=>lab()?.suspend?.(why),
  checkpoint:why=>lab()?.checkpoint?.(why),
  resumeLabel:()=>null
 });
})();

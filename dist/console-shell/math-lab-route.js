/* Labs route stubs: Music Lab and Math Lab. Each lab loads on demand; this
   registers its route with the shared BallZ lifecycle so showPage() knows it
   and waits for the lab's files, then forwards each lifecycle call once they
   are ready. One small file for both keeps the first load lean. */
(function(){
 'use strict';
 const P=window.BallZPlatform;if(!P)return;
 function stub(id,lab){
  if(P.has(id))return;
  let ready=false;
  P.register(id,{
   enter:previous=>{lab()?.phase?.(ready);lab()?.enter?.(previous);},
   leave:next=>lab()?.leave?.(next),
   phase:value=>{ready=!!value;lab()?.phase?.(ready);},
   sample:(a,g,dt,q)=>lab()?.sample?.(a,g,dt,q),
   suspend:why=>lab()?.suspend?.(why),
   checkpoint:why=>lab()?.checkpoint?.(why),
   resumeLabel:()=>null
  });
 }
 stub('music',()=>window.BallZMusicLab);
 stub('math',()=>window.BallZMathLab);
})();

/* Each ball gets one tiny play lesson on its first native-ready connection, then colour.
   Presentation only: BLE, calibration and the motion detector own input. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BallZConnectIntro=api.create();
})(globalThis,function(){
 'use strict';
 function create(){
  let enabled=false,id=null,pending=false,origin=null,known=()=>false;
  const completed=new Set();
  return {
   enable(hasSeen=()=>false){enabled=true;known=hasSeen;},
   observe({ready=false,id:next=null,eligible=false}={}){
    if(!ready||!next){id=null;pending=false;origin=null;return false;}
    if(next!==id){id=next;origin=null;pending=enabled&&eligible&&!completed.has(next)&&!known(next);}
    // Never interrupt an active round or remote/engineering view.
    if(!eligible)pending=false;
    return pending;
   },
   finish(ball,rect=null){
    if(!pending||!id||ball!==id)return false;
    completed.add(ball);pending=false;origin=rect;return true;
   },
   takeOrigin(){const value=origin;origin=null;return value;},
   get pending(){return pending;}
  };
 }
 return {create};
});

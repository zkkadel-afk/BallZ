/* One tiny play lesson per page visit, after native-ready connection, then colour.
   Presentation only: BLE, calibration and the motion detector own input. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BallZConnectIntro=api.create();
})(globalThis,function(){
 'use strict';
 function create(){
  let enabled=false,id=null,pending=false,origin=null,completed=false;
  return {
   enable(){enabled=true;},
   observe({ready=false,id:next=null,eligible=false}={}){
    if(!ready||!next){id=null;pending=false;origin=null;return false;}
    if(next!==id){id=next;origin=null;}
    // Re-evaluate eligibility: native READY can arrive before the menu.
    // Never interrupt an active round or remote/engineering view.
    pending=enabled&&eligible&&!completed;
    return pending;
   },
   finish(ball,rect=null){
    if(!pending||!id||ball!==id)return false;
    completed=true;pending=false;origin=rect;return true;
   },
   takeOrigin(){const value=origin;origin=null;return value;},
   get pending(){return pending;}
  };
 }
 return {create};
});

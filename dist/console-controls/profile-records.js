/* Read-only result observers. Original game functions retain their exact
   receivers, arguments, return values, score logic and existing saves. */
(function(root){
 'use strict';
 function attach(store,profile){
  const tracker=root.BallZPlayerProfile.createAttribution();
  const safe=fn=>{try{return fn();}catch{return null;}};
  const key=()=>safe(profile),owner=(game,token)=>tracker.owner(game,token,key());
  let miniRun=null;
  if(typeof start==='function'&&typeof record==='function'){
   const originalStart=start,originalRecord=record;
   start=function(...args){
    const before=safe(()=>round),id=key(),value=originalStart.apply(this,args);
    safe(()=>{if(round&&round!==before&&['color','spin'].includes(round.type)){miniRun={token:round,game:round.type};tracker.begin(round.type,round,id,true);}});
    return value;
   };
   record=function(...args){
    const value=originalRecord.apply(this,args);
    safe(()=>{const [game,score]=args;if(miniRun?.game!==game)return;const token=miniRun.token,k=owner(game,token);if(k!=null)store.mini(k,game,score);tracker.end(game,token);miniRun=null;});
    return value;
   };
  }
  if(typeof golfStart==='function'&&typeof golfHoled==='function'&&typeof golfFinish==='function'){
   const originalStart=golfStart,originalHoled=golfHoled,originalFinish=golfFinish;
   let completeOwner=null;
   // The journal records the original profile before the first checkpoint.
   // An older physical journal without a known owner may resume, but cannot
   // create personal records for whichever ball happens to be connected.
   root.BallZPuttProfile={
    begin(token,physical){completeOwner=null;tracker.begin('golf',token,key(),physical);},
    checkpoint(token){tracker.identity(key());return tracker.checkpoint('golf',token);},
    progress(course,difficulty,route,offset){
     const id=key();if(id==null)return null;
     return {...root.BallZPlayerProfile.golfProgress(store.read(id),course,difficulty,route,offset),scope:id==='guest'?'Guest':'My Ball'};
    },
    canRestore(saved){return saved.index===saved.length||!saved.owner||saved.owner==='guest'||saved.owner===key();},
    restore(token,saved){
     completeOwner=saved.index===saved.length?(saved.owner||(!saved.physical?'guest':null)):null;
     const id=saved.owner||(!saved.physical?'guest':null);
     tracker.begin('golf',token,id,id!=='guest');
     // V76 journals carry a verified owner and exact completed-hole strokes.
     // Recover those records even when completing a saved scorecard offline.
     if(id&&!saved.assisted)for(const [i,h] of saved.results.entries())store.hole(id,saved.region,saved.offset+i,h.strokes,saved.difficulty);
    }
   };
   golfStart=function(...args){
    const before=safe(()=>golfResults),id=key(),value=originalStart.apply(this,args);
    safe(()=>{if(golfResults!==before&&golfState!=='lobby'&&tracker.checkpoint('golf',golfResults)==null)tracker.begin('golf',golfResults,id,golfPhysical);});
    return value;
   };
   golfHoled=function(...args){
    const before=safe(()=>({token:golfResults,count:golfResults.length,course:golfRegion,hole:golfOffset+golfHoleIndex,strokes:golfShots,difficulty:golfDifficulty,assisted:golfPracticeAssisted})),value=originalHoled.apply(this,args);
    safe(()=>{if(before&&!before.assisted&&golfResults===before.token&&golfResults.length===before.count+1&&golfState==='hole'){const k=owner('golf',before.token);if(k!=null)store.hole(k,before.course,before.hole,before.strokes,before.difficulty);}});
    return value;
   };
   golfFinish=function(...args){
    const value=originalFinish.apply(this,args);
    safe(()=>{const token=golfResults,k=completeOwner||owner('golf',token);completeOwner=null;if(!args[0]&&!golfPracticeAssisted&&golfState==='finished'&&token.length===golfLength&&k!=null){
     store.golf(k,{course:golfRegion,difficulty:golfDifficulty,route:String(golfRoute),offset:golfOffset,strokes:token.reduce((s,r)=>s+r.strokes,0),par:token.reduce((s,r)=>s+r.par,0)});
    }tracker.end('golf',token);});
    return value;
   };
  }
  if(typeof priceStart==='function'&&typeof priceFinish==='function'){
   const originalStart=priceStart,originalFinish=priceFinish;
   priceStart=function(...args){
    const before=safe(()=>({session:priceSession,token:priceToken})),id=key(),value=originalStart.apply(this,args);
    safe(()=>{
     if(!before||priceToken===before.token)return;
     const ticket=priceToken,physical=!!args[0];tracker.begin('price-loading',ticket,id,physical);
     const accept=()=>safe(()=>{
      if(priceToken!==ticket||priceSession===before.session||!priceSession||pricePhysical!==physical)return;
      const startOwner=owner('price-loading',ticket);
      tracker.end('price-loading',ticket);tracker.begin('price',priceSession,startOwner,physical);
     });
     // Retail is synchronous until return. The online edition may await a
     // feed; keep the original promise intact and ignore cancelled requests.
     if(priceSession&&priceSession!==before.session)accept();
     else if(value&&typeof value.then==='function')value.then(accept,()=>tracker.end('price-loading',ticket));
    });
    return value;
   };
   priceFinish=function(...args){
    const before=safe(()=>({token:priceSession,save:!priceFinishedSaved&&!priceEndedEarly&&priceSession?.state==='finished'})),value=originalFinish.apply(this,args);
    safe(()=>{if(!before?.save||!priceFinishedSaved||priceSession!==before.token)return;
     const s=before.token,k=owner('price',s);
     if(k!=null&&s.history.length===s.rounds.length&&s.players.length&&(typeof priceDailyAlternate==='undefined'||!priceDailyAlternate)){
      const perfect=s.history.some(h=>h.answers?.some(a=>h.round?.type==='prediction'?a.role==='estimate'&&a.answer===h.actual:typeof a.actual==='number'&&a.answer===a.actual));
      store.price(k,{mode:priceMode,provider:priceFeed.provider,length:priceLength,players:s.players.length,rounds:s.history.length,score:Math.max(...s.players.map(p=>p.score))},perfect);
     }
     tracker.end('price',s);
    });
    return value;
   };
  }
  let visibleProfile;
  function refreshProfile(){const id=key();tracker.identity(id);if(visibleProfile!==id){visibleProfile=id;if(typeof golfState!=='undefined'&&golfState==='lobby'&&typeof golfBestLabel==='function')golfBestLabel();}}
  safe(refreshProfile);
  return {checkIdentity:()=>safe(refreshProfile)};
 }
 root.BallZProfileRecords={attach};
})(typeof globalThis!=='undefined'?globalThis:this);

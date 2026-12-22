/* Source-only starter. Copy into a new game and provide its own hooks.
   Neither this file nor the placeholder markup is loaded by BallZ itself. */
(function(root){
 'use strict';
 root.createBallZGameShell=function({id,fresh,validate,render,sample,menuSample,actions}){
  const platform=root.BallZPlatform,direct=root.BallZDirectMenu;
  if(!platform||!direct||!id||!fresh||!validate||!render)throw new Error('BallZ game shell requires platform, direct menu and game hooks');
  const store=platform.createStore(id,{version:1,validate:v=>v&&typeof v.physical==='boolean'&&validate(v.game)});
  let state='setup',game=null,physical=true,ready=false,active=false,lastSample=0;
  const clock=()=>root.performance.now();
  const tone=kind=>root.BallZConsoleTone?.(kind);
  const view=()=>({state,game,physical,ready,active});
  function paint(){render(view());direct.refresh();}
  function checkpoint(){if(game&&['play','pause'].includes(state))store.write({physical,game});}
  function pause(){if(state!=='play')return false;state='pause';checkpoint();paint();return true;}
  function start({physical:useBall=true}={}){
   if(!active||root.document.hidden||useBall&&!ready)return false;
   physical=useBall;game=fresh();state='play';lastSample=clock();checkpoint();tone('confirm');paint();return true;
  }
  function resume(){
   if(state!=='pause'||!active||root.document.hidden||physical&&!ready)return false;
   lastSample=clock();state='play';tone('confirm');paint();return true;
  }
  function finish(){if(state!=='play'||!active||root.document.hidden||physical&&!ready)return false;state='results';store.clear();tone('success');paint();return true;}
  function advance(fn){
   if(state!=='play'||!active||root.document.hidden)return false;
   if(physical&&(!ready||clock()-lastSample>1200)){pause();return false;}
   fn(game);checkpoint();return true;
  }
  const unregister=platform.register(id,{
   enter(){active=true;const saved=store.read();if(saved){game=saved.game;physical=saved.physical;state='pause';}paint();},
   leave(){active=false;checkpoint();},phase(value){ready=!!value;if(physical&&!ready&&state==='play')pause();else if(active)paint();},
   sample(a,g,dt,q){if(!active||!ready||root.document.hidden)return;if(state!=='play'){menuSample?.(view(),a,g,dt,q);return;}if(!physical)return;if(clock()-lastSample>1200){pause();return;}lastSample=clock();sample?.(game,a,g,dt,q);},
   suspend:pause,checkpoint,resumeLabel:()=>store.has()?'Continue game':null
  });
  direct.register(id,()=>active&&ready&&['pause','results'].includes(state)?{key:state,kind:state==='pause'?'pause':'results',items:direct.build(actions?.(view())||[])}:null);
  // Use the same guard for both simulation ticks and a silent sensor stream.
  const watchdog=root.setInterval(()=>{if(active&&state==='play'&&physical&&clock()-lastSample>1200)pause();},250);
  return {view,start,pause,resume,finish,advance,checkpoint,replay:()=>start({physical}),menuAction:color=>direct.dispatch(id,color),bindRecovery:button=>platform.bindRecovery(button),destroy(){checkpoint();active=false;root.clearInterval(watchdog);unregister();}};
 };
})(globalThis);

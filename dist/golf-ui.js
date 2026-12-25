/* Putt Club UI, scoped to golf; shares the calibrated BLE stream. */
const G=BallZGolf,golfMotion=new BallZInternet.MotionInput({Impact:ImpactDetector,Shake:ShakeDetector,menuShake:true});
const golfRoll=new BallZGolfRoll();
let golfSpaceMode=null,golfSpaceRoll=null,golfSpaceRetrieve=false,golfSpaceQuiet=0,golfSpaceCue='',golfRollStyle='twist',golfRetrieveGate=null,golfRoundAssisted=false;
let golfToss=null,golfAimFilter=null,golfDialSettling=false,golfDialQuiet=0,golfSeated=false;
const golfDialPhase=()=>golfHybrid()&&golfPhysical&&['aim','power','hole'].includes(golfState)&&!golfSpaceRetrieve&&!golfMenuMode;
function golfDialPose(a,g){const mag=Math.hypot(...a);return Number.isFinite(mag)&&mag>8.3&&mag<11.4&&Math.hypot(...g)<.8&&a[1]/mag>.82;}
function golfBeginDialSettle(){if(golfDialSettling)return;golfMotion.stop();golfDialSettling=true;golfDialQuiet=0;golfResetAim();golfRender();golfDirty=true;}
function golfEndDialSettle(){golfDialSettling=false;golfDialQuiet=0;golfMotion.start();golfResetAim();golfCooldown=performance.now()+150;golfTapReadyAt=performance.now()+350;golfRender();golfDirty=true;}
const golfHybrid=()=>['roll','toss'].includes(golfRollStyle);
const golfTilt=()=>['tilt','roll'].includes(golfRollStyle)&&!!golfSpaceRoll;
const golfShotBand=()=>globalThis.BallZPuttMotion?.band(golfRange())||'drive';
const golfBandLabel=()=>({precision:'PRECISION PUTT',approach:'MEDIUM SHOT',drive:'LONG SHOT'})[golfShotBand()];
const golfResetAim=()=>golfAimFilter?.reset(golfAim);
function golfSpaceSetup(physical,route,restored=null,selection=null){
 golfSpaceMode=null;golfSpaceRoll=null;golfSpaceRetrieve=false;golfSpaceQuiet=0;golfSpaceCue='';golfRetrieveGate=null;golfRollStyle='twist';golfToss=null;golfAimFilter=null;golfDialSettling=false;golfDialQuiet=0;
 const shared=globalThis.BallZPlaySpace,core=globalThis.BallZRollLab;
 golfSeated=physical&&selection?.style==='twist'&&selection?.space==='seated';
 if(golfSeated)return false;
 if(physical&&['roll','toss'].includes(selection?.style)&&globalThis.BallZPuttMotion){
  golfRollStyle=selection.style;golfAimFilter=new BallZPuttMotion.AimFilter();
  if(golfRollStyle==='roll'&&core){golfSpaceRoll=new core.RollLabInput(12.5).setAimTuning({leanGain:1.05,headingGain:.68,timeConstant:.17,maxRate:.95,sticky:true});golfRetrieveGate=new core.RetrieveGate();return true;}
  if(golfRollStyle==='toss'){golfToss=new BallZPuttMotion.TossInput();return false;}
  golfRollStyle='twist';
 }
 if(!shared||!core)return physical&&(restored??$('golfRollOpt').checked);
 // Explicit pre-round choices support both experimental roll styles in all
 // Putt Club routes. The original Practice-only entry remains a fallback.
 if(physical&&selection&&['seated','compact','open'].includes(selection.space)&&['twist','tilt','locked'].includes(selection.style)){
  if(selection.style==='twist'||selection.space==='seated')return false;
  golfSpaceMode=selection.space;golfRollStyle=selection.style;golfSpaceRoll=new core.RollLabInput(shared.profile(selection.space).fullScale);
  if(golfRollStyle==='tilt')golfRetrieveGate=new core.RetrieveGate();
  return true;
 }
 const choice=shared.putt(route,physical),floor=restored===null?choice.roll&&$('golfRollOpt').checked:physical&&restored&&shared.get()!=='seated';
 // Old saved full rounds retain their original opt-in floor detector; new roll controls are confined to Practice.
 if(floor&&choice.roll){golfSpaceMode=choice.space;golfRollStyle='locked';golfSpaceRoll=new core.RollLabInput(shared.profile(choice.space).fullScale);}
 return floor;
}
function golfResetRoll(){
 if(golfSpaceRoll){golfSpaceRoll.arm(golfTilt()?'tilt':'screen',golfAim);golfSpaceCue='';}
 else golfRoll.reset();
}
function golfRetrievePrompt(){
 if(golfToss)return golfToss.recovered?'Ready!':'Toss registered.';
 if(!golfTilt()||!golfRetrieveGate)return 'Retrieve Ball2 · hold still to continue';
 if(golfHybrid()&&golfState==='aim'&&golfShort())return 'Pick up. Blue up. Hold still.';
 if(golfRetrieveGate.state==='stop')return 'Let Ball2 come to rest.';
 if(golfRetrieveGate.state==='collect')return 'Pick up Ball2.';
 return golfState==='hole'?'Hold still. Tap green.':golfHybrid()&&golfShort()?'Blue up. Hold still.':'Green down. Red right. Hold still.';
}
function golfStopSpaceRetrieve(){golfSpaceRetrieve=false;golfSpaceQuiet=0;golfRetrieveGate?.reset();}
let golfDifficulty='club',golfFloorOpt=false,golfFine=false,golfRollReadout='',golfState='lobby',golfPhysical=false,golfConnected=false,golfPause=false,golfMenuMode='',golfHoleIndex=0,golfLength=9,golfVariant=0,golfResults=[],golfShots=0,golfCourse=null,golfBall=null,golfPrev=null,golfAim=0,golfPower=50,golfLastFrame=0,golfLastSample=0,golfCooldown=0,golfTrail=[],golfDirty=true,golfToastUntil=0,golfAudio=new BallZAudio.ShowAudio({volume:.28,music:false,muted:!globalThis.BallZMasterSound&&!!BallZInternet.safeGet('ballz-golf-muted')}),golfBackground=null,golfPreviewKey='',golfPreviewPoints=[];
const golfFoley=globalThis.PuttSound?.create(golfAudio)||(()=>{});
const gt=(id,v)=>{if($(id).textContent!==String(v))$(id).textContent=String(v)};
// Rendering is presentation-only: original authoritative physics and motion recognizers stay intact.
let golfWorld=null,golfWorldFailed=false,golfLobbyWorld=null,golfHomeWorld=null,golfHomeFailed=false,golfHomeCourse=null,golfCameraMode='pov',golfIntroAt=0,golfIntroPresented=false,golfIntroSnap=false,golfDrawAt=0,golfLastMap=0,golfPointer=null,golfLobbyCourse=null;
let golfRegion=0,golfOffset=0,golfRoute='9',golfAssistPower=50,golfPulseUntil=0,golfLastPowerMark=null,golfPracticeAssisted=false,golfLastOutcome='';
function golfRange(){return golfCourse.surface?.distance(golfBall)??G.dist(golfBall,golfCourse.cup)}
function golfShort(){return !!golfCourse&&!!golfBall&&golfRange()<92}
// Keep a light touch at the lip and ease back to normal power outside the green.
const GOLF_TWIST_SCALE=.90;
function golfAngleGain(){return golfFine ? (golfRange()<32 ? .17 : .25) : 1}
function golfPowerGain(){
 const distance=golfRange();
 if(distance<40)return .19+.19*distance/40;
 return .38+.62*G.limit((distance-64)/68,0,1);
}
function golfDisplayPower(){return golfShort()?Math.round(golfPower*2)/2:Math.round(golfPower)}
function golfDirection(){
 const ref=golfCourse.surface?.target(golfBall)||golfCourse.cup; const toPin=Math.atan2(ref.y-golfBall.y,ref.x-golfBall.x);
 const offset=Math.round(golfWrap(golfAim-toPin)*180/Math.PI*(golfFine?4:1))/(golfFine?4:1);
 return offset===0?(ref===golfCourse.cup?'At pin':'On line'):Math.abs(offset)+'° '+(offset<0?'left':'right');
}
function golfWrap(a){return Math.atan2(Math.sin(a),Math.cos(a))}
function golfPulse(kind){golfPulseUntil=performance.now()+((kind==='adjust')?220:620);$('golfPlay').dataset.shotPulse=kind;golfDirty=true}
function golfSetPrecision(){golfFine=golfShort()}
function golfShotReadout(){
 const root=$('golfPlay'),power=golfDisplayPower(),suggest=golfDifficulty==='relaxed',club=golfDifficulty==='club';
 root.dataset.precision=String(golfFine);root.dataset.short=String(golfShort());
 $('golfPowerControls').dataset.tips=String(suggest||club);
 $('golfPowerControls').dataset.level=power>=78?'full':power>=40?'medium':'soft';
 const direction=golfDirection();
 gt('golfAimVal',direction);
 $('golfAim').setAttribute('aria-valuetext',direction);
 $('golfPower').setAttribute('aria-valuetext',power+'%');
 gt('golfPowerVal',power+'%');
 gt('golfPowerHint',suggest?'Suggested '+golfAssistPower+'% · '+(power===golfAssistPower?'Matched':power<golfAssistPower?'Add power':'Ease off'):club?'Cup pace ≈ '+golfAssistPower+'% (flat)':power>=78?'Firm':power>=40?'Medium':'Soft');
 $('golfPowerTarget').style.left=((golfAssistPower-4)/96*100)+'%';
 $('golfPower').step=golfShort()?'.5':'1';
 $('golfAim').step=golfFine?'.25':'1';
 $('golfAim').value=golfFine?Math.round(golfAim*180/Math.PI*4)/4:Math.round(golfAim*180/Math.PI);
 $('golfPower').value=golfShort()?Math.round(golfPower*2)/2:Math.round(golfPower);
}
function golfBeacon(world,opt){
 const node=$('golfShotBeacon'),marker=$('golfVisibilityMarker');
 const markerPoint=world?.ballObscured&&!golfPause&&!golfMenuMode&&golfCameraMode==='pov'&&['aim','power','rolling','floor','toss'].includes(golfState)?world.projectBall(golfCourse,golfBall):null;
 marker.hidden=!markerPoint;
 if(markerPoint){marker.style.left=markerPoint.x+'px';marker.style.top=markerPoint.y+'px';}

 const strength=opt.strength;
 // The ring is a secondary gauge only when the short or clipped ribbon needs it.
 const needsBeacon=!opt.eyesUp||golfShort()||!strength||strength.reach-strength.start<18;
 const visible=needsBeacon&&golfPhysical&&!!world?.projectBall&&golfState==='power'&&!golfPause&&!golfMenuMode&&golfCameraMode==='pov';
 if(!visible){node.hidden=true;return;}
 const point=world.projectBall(golfCourse,golfBall),stage=$('golfStage').getBoundingClientRect();
 const dock=$('golfBottom').getBoundingClientRect();
 const size=Math.max(stage.width<570?56:76,Math.min(114,stage.width*.15,stage.height*.19)),r=size/2;
 if(!point||stage.width<300||point.x<0||point.x>stage.width||point.y<0||point.y>stage.height||dock.top-stage.top<130){node.hidden=true;return;}
 const right=stage.width-point.x>point.x,margin=10;
 const x=G.limit(point.x+(right?1:-1)*(size*.98),r+margin,stage.width-r-margin),
 y=G.limit(point.y-r*.15,r+12,dock.top-stage.top-r-12);
 // Never cover the ball or touch controls; dock power readout serves cramped screens.
 if(Math.hypot(x-point.x,y-point.y)<r+20||y<r+12||y+r>dock.top-stage.top-8){node.hidden=true;return;}
 node.hidden=false;node.style.left=x+'px';node.style.top=y+'px';node.style.width=size+'px';node.style.height=size+'px';
 node.style.setProperty?.('--charge',(opt.eyesUp?BallZGolfWorld.strengthFraction(golfPower)*100:golfDisplayPower())+'%');
 gt('golfBeaconNumber',golfDisplayPower()+'%');
}
const golfOffsetFor=()=> $('golfLength').value==='back'?9:$('golfLength').value==='1'?Number($('golfPractice').value)||0:0;
const golfRecord=(difficulty,route,offset)=>['tour',golfRegion===0?'clover-summit-v2':golfRegion,difficulty,route,route==='1'?offset:'round'].join(':');
const golfHoleKey=(i,d)=>'hole:'+(golfRegion===0?'clover-summit-v2':golfRegion)+':'+d+':'+i;
const golfCards=BallZTour.worlds.map((w,i)=>{
 const card=document.createElement('button'),name=document.createElement('span'),kind=document.createElement('small');
 card.dataset.world=w.theme;
 card.style.backgroundImage='linear-gradient(0deg,#051818fa,#061b2144 75%,transparent),url("golf-textures/'+(i===0?'forest':w.theme)+'.webp")';
 name.textContent=w.name;kind.textContent=['Countryside','Tropical coast','Red-rock desert','Golden-hour boardwalk','Neon night'][i];card.append(name,kind);
 card.onclick=()=>{golfRegion=i;golfList();golfBestLabel();golfLobbyDraw()};
 $('golfCourses').append(card);return card;
});
function golfList(){
 const select=$('golfPractice'),prev=select.value||'0';select.replaceChildren();
 for(let i=0;i<18;i++){const opt=document.createElement('option'),c=BallZTour.hole(golfRegion,i,'club');opt.value=String(i);opt.textContent=(i+1)+' · '+c.name+(c.loop?' · Loop':'');select.append(opt)}
 select.value=prev;
}
golfList();
function golfUseFallback(){golfWorldFailed=true;$('golfViewport').hidden=true;$('golfBoard').hidden=false;$('golfCamera').hidden=true;if(golfMenuMode==='overview')golfInspectExit();}
function golfGetWorld(){if(!golfWorldFailed&&!golfWorld){try{golfWorld=new BallZGolfWorld.World($('golfViewport'));}catch(e){console.warn('Putt Club: 3D unavailable, using course illustration.',e.message);golfUseFallback();}}return golfWorldFailed?null:golfWorld;}
let golfLobbyQueued=false,golfPausedDrawUntil=0;
function golfLobbyDraw(){
 if(typeof requestAnimationFrame!=='function')return golfLobbyDrawNow();
 if(golfLobbyQueued)return;golfLobbyQueued=true;
 requestAnimationFrame(()=>requestAnimationFrame(()=>{golfLobbyQueued=false;if(page==='golf'&&golfState==='lobby'&&!document.hidden)golfLobbyDrawNow();}));
}
function golfLobbyDrawNow(){const fallback=$('golfCover'),canvas=$('golfLobby3D');
 // The premium console lobby uses its pre-rendered course art, not this canvas.
 // Do not construct a GL context or generate geometry for a non-visible canvas.
 if(document.body?.dataset?.bzGameMenu==='golf')return;
 if(canvas.getClientRects){canvas.hidden=false;if(!canvas.getClientRects().length){canvas.hidden=true;return;}}
 const difficulty=$('golfDifficulty').value||'club',chosen=BallZTour.hole(golfRegion,golfOffsetFor(),difficulty);if(!golfLobbyCourse||golfLobbyCourse.name!==chosen.name||golfLobbyCourse.cupRadius!==chosen.cupRadius)golfLobbyCourse=chosen;const c=golfLobbyCourse,b=G.newBall(c);const goal=c.surface?.target(b)||c.cup;let angle=Math.atan2(goal.y-b.y,goal.x-b.x);try{canvas.hidden=false;fallback.hidden=true;golfLobbyWorld=golfLobbyWorld||new BallZGolfWorld.World(canvas);if(!golfLobbyWorld.draw(c,b,{angle,camera:'pov',snap:true},performance.now()))throw Error('Lost graphics context');canvas.dataset.rendered='true';}catch(e){canvas.hidden=true;fallback.hidden=false;golfDraw(fallback,c,b,true);fallback.dataset.rendered='true';}}
function golfHomeDraw(){if(document.getElementById?.('bzConsole'))return;const canvas=$('golfHome3D'),fallback=$('golfHomeCover');golfHomeCourse=golfHomeCourse||BallZTour.hole(1,5,'club');const c=golfHomeCourse,b=G.newBall(c),angle=Math.atan2(c.cup.y-b.y,c.cup.x-b.x);if(!golfHomeFailed){try{canvas.hidden=false;fallback.hidden=true;golfHomeWorld=golfHomeWorld||new BallZGolfWorld.World(canvas);if(!golfHomeWorld.draw(c,b,{angle,camera:'pov',snap:true},performance.now()))throw Error('Lost context');return;}catch(e){golfHomeFailed=true;}}canvas.hidden=true;fallback.hidden=false;golfDraw(fallback,c,b,true);}
// The web app remains zoomable outside the game. Inside a live round,
 // double-tap and pinch gestures belong to the game, not Safari's page zoom.
 // Keep native button clicks and slider input; ignore only browser gestures.
 const golfStage=$('golfPlay');
 for(const type of ['gesturestart','gesturechange','gestureend'])golfStage.addEventListener(type,e=>{if(document.body.classList.contains('golf-cinema-active'))e.preventDefault()},{passive:false});
 golfStage.addEventListener('touchmove',e=>{if(e.touches.length>1&&document.body.classList.contains('golf-cinema-active'))e.preventDefault()},{passive:false});
 function golfScreen(active){document.body.classList.toggle('golf-cinema-active',active);if(active){golfDrawAt=0;golfLastMap=0;golfDirty=true;}else if(document.fullscreenElement===$('golf'))document.exitFullscreen?.().catch(()=>{});}
function golfCameraSet(mode){golfCameraMode=mode;gt('golfCamera',mode==='overview'?'Ball view':'Course view');$('golfCamera').setAttribute('aria-pressed',String(mode==='overview'));gt('golfMapMode',mode==='overview'?'OVERVIEW':'BALL VIEW');golfDirty=true;}
function golfIntroDuration(){return golfRegion===0?1250:1450}
function golfSkipIntro(immediate=false){if(golfIntroAt){golfIntroAt=0;golfIntroSnap=immediate&&golfPhysical;golfDirty=true;}}
function golfCameraToggle(){if(golfMenuMode==='overview'){golfInspectExit();return;}if(golfAllowed()&&!golfWorldFailed){golfSkipIntro(true);golfCameraSet(golfCameraMode==='pov'?'overview':'pov');}}
function golfFullscreen(){if(document.fullscreenElement){document.exitFullscreen?.().catch(()=>{});return;}const el=$('golf');if(el.requestFullscreen)el.requestFullscreen().catch(()=>golfMessage('Fullscreen unavailable. You can still play in widescreen.'));else golfMessage('Fullscreen unavailable on this device.');}
function golfFullscreenLabel(){gt('golfFull',document.fullscreenElement?'Exit fullscreen':'Fullscreen');}

function golfDraw(canvas=$('golfBoard'),c=golfCourse,b=golfBall,cover=false){if(!c||!b)return;
 const aim=!cover&&!golfPause&&!golfMenuMode&&['aim','power','floor','toss'].includes(golfState),powerState=golfState==='power',guide=golfDifficulty==='expert'?58:100;
 let points=[],showEnd=false;
 if(aim&&powerState&&golfDifficulty!=='expert'){
  const key=[golfHoleIndex,b.x,b.y,b.station,b.upper,c.device?Math.floor((b.clock||0)*6):0,golfAim.toFixed(3),golfPower.toFixed(1),golfDifficulty].join(':');
  if(key!==golfPreviewKey){golfPreviewKey=key;const all=G.preview(b,c,golfAim,golfPower);golfPreviewPoints=golfDifficulty==='relaxed'||golfShort()?all:all.slice(0,Math.max(3,Math.ceil(all.length*.43)));}
  points=golfPreviewPoints;showEnd=golfDifficulty==='relaxed'||golfShort();
 }
 const eyesUp=!cover&&golfPhysical;
 const options={eyesUp,charge:eyesUp&&aim&&powerState?golfPower:undefined,rolling:!cover&&golfState==='rolling',ghost:!cover&&!golfPause&&!golfMenuMode?globalThis.PuttExperience?.ghostView?.():undefined,aim,angle:golfAim,guide,locked:powerState||golfState==='toss'||golfState==='floor'&&(!golfTilt()||golfSpaceRoll?.state==='motion'),points,showEnd,trail:cover?[]:golfTrail,holed:!cover&&golfState==='hole'};
 if(Number.isFinite(options.charge)){options.pace=golfShort()&&golfDifficulty!=='expert'?golfAssistPower:undefined;options.strength=BallZGolfWorld.strengthGuideShape?.(c,b,golfAim,guide,options.charge,options.pace);}
 if(!cover){
  const now=performance.now(),world=golfGetWorld(),firstStory=!!golfIntroAt&&!golfIntroPresented;
  if(world){try{
   const fly=golfIntroAt&&(golfState==='aim'||golfState==='floor'&&golfTilt())?(firstStory?1:Math.max(0,1-(now-golfIntroAt)/golfIntroDuration())):0;
   if(!world.draw(c,b,{...options,camera:golfCameraMode,fly,snap:golfIntroSnap||firstStory,rolling:golfState==='rolling',paused:golfPause||!!golfMenuMode},now))throw Error('3D context lost');
   if(firstStory){golfIntroPresented=true;golfIntroAt=performance.now();}
  }catch(e){console.warn('Putt Club: falling back to original illustration.',e.message);golfUseFallback();}}
  golfIntroSnap=false;
  if(golfWorldFailed&&eyesUp)golfSkipIntro();
  $('golfPlay').dataset.renderer=golfWorldFailed?'map':'world';golfBeacon(golfWorldFailed?null:world,options);
  if(golfWorldFailed)BallZGolfWorld.mini(canvas,c,b,golfAim,options);
  if((eyesUp&&golfState==='rolling'?now-golfLastMap>=80:now-golfLastMap>85||golfDirty)){BallZGolfWorld.mini($('golfMinimap'),c,b,golfAim,{aim,guide,locked:powerState||golfState==='toss'||golfState==='floor'&&(!golfTilt()||golfSpaceRoll?.state==='motion'),holed:golfState==='hole'});golfLastMap=now;}
 }
 else BallZGolfWorld.mini(canvas,c,b,0,options);
}
function golfMute(){
 const mute=!(golfAudio.muted||golfAudio.silent);golfAudio.unlock();
 if(globalThis.BallZMasterSound){golfAudio.configure({muted:false});BallZMasterSound.setMuted(mute);}
 else{golfAudio.configure({muted:mute});BallZInternet.safeSet('ballz-golf-muted',mute);}
 if(mute)golfFoley('off');golfSoundLabel();
}
// Bluetooth input isn't a browser activation. Prime the game audio context
// on a real pointer/key gesture and recover a suspended context while playing.
let golfAudioRetryAt=0;
function golfPrimeAudio(){if(!golfAudio.ctx||golfAudio.ctx.state==='suspended')golfAudio.unlock();}
function golfRecoverAudio(now){
 if(golfAudio.scene==='play'&&!golfAudio.silent&&golfAudio.ctx?.state==='suspended'&&now>=golfAudioRetryAt){
  golfAudioRetryAt=now+1500;golfAudio.unlock();
 }
}
document.addEventListener('pointerdown',golfPrimeAudio,{capture:true,passive:true});
document.addEventListener('keydown',golfPrimeAudio,{capture:true});
function golfSoundLabel(){const silent=!!(golfAudio.muted||golfAudio.silent);gt('golfSound',silent?'Unmute':'Mute');$('golfSound').setAttribute('aria-pressed',String(silent));gt('golfGameSound',silent?'Unmute':'Mute');$('golfGameSound').setAttribute('aria-pressed',String(silent))}
globalThis.BallZMasterSound?.subscribe(()=>golfSoundLabel());
// Write only settled positions (or the last pre-launch position). Never serialize live physics.
function golfSaveRound(interrupted=false){
 const journal=globalThis.PuttRoundSave;
 if(!journal||['lobby','finished','rolling'].includes(golfState)||!golfCourse)return;
 const completed=golfState==='hole';
 journal.save({region:golfRegion,difficulty:golfDifficulty,route:golfRoute,offset:golfOffset,index:golfResults.length,
  physical:golfPhysical,floor:golfFloorOpt,rollStyle:golfRollStyle,playSpace:golfSeated?'seated':golfSpaceMode,results:golfResults,assisted:golfPracticeAssisted,owner:globalThis.BallZPuttProfile?.checkpoint(golfResults),
  ball:completed?null:golfBall,shots:completed?0:golfShots,aim:golfWrap(golfAim),power:golfPower,interrupted,
  currentRoutes:completed?[]:globalThis.PuttExperience?.checkpointRoutes?.()});
}
function golfResumeRefresh(){
 if(!globalThis.PuttRoundSave)return;
 const saved=PuttRoundSave.load(),button=$('golfResumeRound');
 button.hidden=!saved||(!saved.physical&&globalThis.BallZDevDemo===false);
 // A last completed hole can show its score even with the ball disconnected.
 const wrongBall=!!saved&&globalThis.BallZPuttProfile?.canRestore(saved)===false;
 button.disabled=!!saved&&(wrongBall||saved.physical&&!golfConnected&&saved.index<saved.length);
 $('golfSavedNotice').hidden=button.hidden;$('golfLobby').dataset.recovery=saved&&!button.disabled?'ready':'none';
 $('golfStartBall').textContent=saved&&!button.hidden&&saved.index<saved.length?'New round':'Play';
 if(!saved)return;
 const name=BallZTour.worlds[saved.region].name,route=PuttRoundSave.routeName(saved.route);
 gt('golfResumeLabel',saved.index===saved.length?'View scorecard':'Continue');
 gt('golfResumeDetail',name+' · '+route+' · '+(saved.index===saved.length?'Complete':'Hole '+(saved.offset+saved.index+1))+(button.disabled?(golfConnected&&wrongBall?' · Original Ball2 needed':' · Ball2 needed'):''));
}
function golfRestoreRound(){
 if(golfState!=='lobby')return;
 const saved=globalThis.PuttRoundSave?.load();
 if(!saved||(saved.physical&&!golfConnected&&saved.index<saved.length)||globalThis.BallZPuttProfile?.canRestore(saved)===false)return;
 golfRegion=saved.region;golfList();$('golfDifficulty').value=saved.difficulty;$('golfLength').value=saved.route;$('golfPractice').value=String(saved.offset);
 $('golfRollOpt').checked=saved.floor;golfDifficulty=saved.difficulty;golfRoute=saved.route;golfOffset=saved.offset;golfLength=saved.length;
 golfPhysical=saved.physical;globalThis.BallZPuttProfile?.restore(saved.results,saved);golfFloorOpt=golfSpaceSetup(golfPhysical,golfRoute,saved.floor,saved.rollStyle&&(saved.playSpace||['roll','toss'].includes(saved.rollStyle))?{style:saved.rollStyle,space:saved.playSpace}:null);golfRoundAssisted=saved.assisted||!!golfSpaceMode;golfResults=saved.results;golfHoleIndex=saved.index;golfVariant=0;golfFine=false;
 golfPause=false;golfMenuMode='';golfPrev=null;$('golfMenu').hidden=true;$('golfLobby').hidden=true;$('golfFinish').hidden=true;
 globalThis.PuttExperience?.start();golfAudio.unlock();golfAudio.setScene('play');
 if(saved.index===saved.length){
  golfCourse=BallZTour.hole(golfRegion,golfOffset+golfLength-1,golfDifficulty);golfPracticeAssisted=saved.assisted||!!golfSpaceMode;golfFinish(false);return;
 }
 $('golfPlay').hidden=false;golfScreen(true);$('golfMenuBtn').hidden=true;$('golfMenuBtn').textContent=golfPhysical?'Pause · Tap blue twice':'Pause · Esc';$('golfGrip').hidden=!golfPhysical;
 golfNewHole(false);
 if(saved.ball){
  golfBall=saved.ball;golfShots=saved.shots;golfPracticeAssisted=saved.assisted||!!golfSpaceMode;golfTarget();golfAim=saved.aim;golfPower=saved.power;
  golfIntroAt=0;golfIntroPresented=false;golfIntroSnap=true;globalThis.PuttExperience?.restoreRoutes?.(saved.currentRoutes);
  golfState='aim';golfInputReady();golfRender();
 }
 golfSaveRound();
 golfMessage(saved.interrupted?'Resumed before the interrupted shot':'Round resumed');
}
function golfBestLabel(){
 const scores=BallZInternet.safeGet('ballz-golf-best')||{},n=$('golfLength').value,d=$('golfDifficulty').value,offset=golfOffsetFor(),b=scores[golfRecord(d,n,offset)],w=BallZTour.worlds[golfRegion];
 golfCards.forEach((card,i)=>card.setAttribute('aria-pressed',String(i===golfRegion)));$('golfLobby').dataset.world=w.theme;
 gt('golfWorldName',w.name);gt('golfDesc',w.description);$('golfPractice').hidden=n!=='1';
 const holeScores=Array.from({length:18},(_,i)=>scores[golfHoleKey(i,d)]),aces=holeScores.filter(v=>v===1).length,played=holeScores.filter(v=>Number.isFinite(v)&&v>0).length;
 const profile=globalThis.BallZPuttProfile?.progress?.(golfRegion,d,n,offset);
 globalThis.PuttExperience?.lobby();if(golfState==='lobby')golfResumeRefresh();
 if(profile){
  const best=profile.roundBest,record=best==null?'No personal round record yet':'Best · '+best+(best===1?' stroke':' strokes');
  gt('golfBest',profile.scope+' · '+record+' · '+profile.played+'/18 played · '+profile.aces+' aced'+(best==null&&b!=null?' · Device best '+b:''));
 }else gt('golfBest',(b==null?'No round record yet':'Device best · '+b+(b===1?' stroke':' strokes'))+'  ·  '+played+'/18 played · '+aces+' aced');
}
function golfPhase(p){golfConnected=p==='ready';const connecting=['connecting','reconnecting','calibrating'].includes(p),available=!golfConnected&&!connecting;$('golfStartBall').disabled=!golfConnected;$('golfStartBall').hidden=!golfConnected;$('golfStartDemo').hidden=!available||globalThis.BallZDevDemo===false;const supported=!!navigator.bluetooth;$('golfConnect').hidden=!available||!supported;$('golfLobby').dataset.ball=golfConnected?'ready':connecting?'connecting':supported?'available':'unsupported';gt('golfSetupIntro',golfConnected?'Ball2 ready.':connecting?'Getting your ball ready…':supported?'Choose your round and connect your ball.':'');gt('golfConnection',golfConnected?'Ball connected. You’re ready to play.':connecting?'Getting your ball ready…':supported?'Connect your ball to play with motion.':globalThis.BallZDevDemo===false?'Open BallZ in desktop Chrome to connect your ball.':'Bluetooth is unavailable in this browser. You can still play without a ball.');if(!golfConnected&&golfPhysical&&!['lobby','finished'].includes(golfState)){if((golfState==='rolling'||golfCommittedRelease())&&!golfPause&&!golfMenuMode){golfMotion.stop();golfBreakInput();golfRearmAfterShot=true;golfLog('deferred','connection');}else golfSuspend('Ball disconnected. Connect to continue.','connection');}$('golfResume').disabled=golfPhysical&&!golfConnected;$('golfConnectionOverlay').hidden=!golfPhysical||golfConnected||['lobby','finished','rolling'].includes(golfState)||!supported||['connecting','reconnecting','calibrating'].includes(p);if(golfState==='lobby')golfResumeRefresh();else if(golfPause)golfResumePrompt();else if(golfState==='finished'&&golfPhysical&&golfConnected&&page==='golf'&&!document.hidden){golfMotion.start();golfLastSample=performance.now();golfCooldown=golfLastSample+1100;golfTapReadyAt=golfCooldown;}}
function golfPage(old,p){if(p==='home'&&!$('golfHomeCover').dataset.drawn){$('golfHomeCover').dataset.drawn='1';golfHomeDraw();}if(old==='golf'&&p!=='golf'){globalThis.BallZLiveCoach?.hide($('golfCoachTop'));globalThis.BallZVoice?.stop('golf');golfScreen(false);golfFoley('off');golfAudio.setScene('off');golfMotion.stop();golfLastFrame=0;if(!['lobby','finished'].includes(golfState))golfSuspend('Game paused. Resume when ready.');}if(p==='golf'){try{BallZGolfWorld.preload?.({theme:BallZTour.worlds[golfRegion]?.theme});}catch{}if(typeof remoteOn!=='undefined'&&remoteOn)remoteStop('Remote turned off for Putt Club.');golfBestLabel();golfDirty=true;if(golfState==='lobby')golfLobbyDraw();else if(!['lobby','finished'].includes(golfState))golfScreen(true);else if(golfPhysical&&golfConnected&&!document.hidden){golfMotion.start();golfLastSample=performance.now();golfCooldown=golfLastSample+1100;golfTapReadyAt=golfCooldown;}}}
// The arcade's guest shortcut uses the same native selectors and gated
// demo button as guided setup. Never replace a saved or active round.
function golfQuickDemoAvailable(){
 const start=$('golfStartDemo');
 return golfState==='lobby'&&!golfConnected&&!!start&&!start.hidden&&!start.disabled&&!globalThis.PuttRoundSave?.load();
}
function golfQuickDemoStart(){
 if(page!=='golf'||!golfQuickDemoAvailable())return false;
 const course=golfCards[0];
 if(course.getAttribute('aria-pressed')!=='true')course.click();
 for(const [id,value] of [['golfLength','1'],['golfPractice','0'],['golfDifficulty','club']]){
  const control=$(id);
  if(control.value!==value){control.value=value;control.dispatchEvent(new Event('change',{bubbles:true}));}
 }
 $('golfStartDemo').click();
 return golfState!=='lobby';
}
globalThis.BallZQuickPuttDemo={available:golfQuickDemoAvailable,start:golfQuickDemoStart};
// Launcher Continue uses the authoritative native resume gate; active rounds
// resume in place, a recovered round keeps its exact original input mode.
globalThis.BallZPuttResume={start(){
 if(page!=='golf')return false;
 if(golfState==='lobby'){const b=$('golfResumeRound');if(b.hidden||b.disabled)return false;golfRestoreRound();return golfState!=='lobby';}
 if(golfState!=='finished'&&golfPause&&(!golfPhysical||golfConnected)){golfResume();return !golfPause;}
 return false;
}};
globalThis.BallZPlatform?.register('golf',{
 resumeLabel:()=>{const saved=globalThis.PuttRoundSave?.load();return (saved&&(globalThis.BallZDevDemo!==false||saved.physical)||!['lobby','finished'].includes(golfState)&&(globalThis.BallZDevDemo!==false||golfPhysical))?'Continue round':null;},
 continueGame:()=>globalThis.BallZPuttResume.start(),
 newGame:()=>{globalThis.PuttRoundSave?.clear();golfReset();},
 prepareFresh:()=>{if(golfState==='finished')golfReset();}
});
function golfRequestStart(physical,variant=null,replaceConfirmed=false){
 if(physical&&!golfConnected)return;
 const saved=!replaceConfirmed&&!!globalThis.PuttRoundSave?.load();
 if((physical||saved)&&globalThis.BallZPuttSpacePrompt){
  BallZPuttSpacePrompt.show(selection=>golfStart(physical,variant,selection),{physical,replace:saved});return;
 }
 golfStart(physical,variant);
}
function golfStart(physical,variant=null,selection=null){if(physical&&!golfConnected)return;globalThis.PuttExperience?.start();golfAudio.unlock();golfAudio.setScene('play');golfPhysical=physical;golfDifficulty=$('golfDifficulty').value;golfFine=false;golfRoute=$('golfLength').value;golfFloorOpt=golfSpaceSetup(physical,golfRoute,null,selection);golfRoundAssisted=!!golfSpaceMode;golfOffset=golfOffsetFor();golfLength=Number(golfRoute)||9;golfVariant=variant??0;golfResults=[];globalThis.BallZPuttProfile?.begin(golfResults,golfPhysical);golfHoleIndex=0;golfPause=false;golfMenuMode='';$('golfMenu').hidden=true;$('golfLobby').hidden=true;$('golfFinish').hidden=true;$('golfPlay').hidden=false;golfScreen(true);$('golfMenuBtn').hidden=true;$('golfGrip').hidden=!physical;golfNextCourse=null;golfNewHole();golfAudio.cue('start')}
function golfTarget(){golfLastPowerMark=null;const goal=golfCourse.surface?.target(golfBall)||golfCourse.cup;golfAim=Math.atan2(goal.y-golfBall.y,goal.x-golfBall.x);const d=golfRange();golfAssistPower=Math.round(G.suggestedPower(d));
 golfPower=golfDifficulty==='relaxed'?golfAssistPower:golfDifficulty==='expert'?(d<90?21:d<230?42:62):(d<92?Math.round(G.limit(golfAssistPower*(.36+.49*G.limit((d-18)/74,0,1)),6,30)):d<230?40:55);
 golfSetPrecision();golfResetAim();golfDirty=true;}
// Load each hole before play: the course pictures, the hole's 3D model,
// the camera's view check and one drawn frame are ready before the intro
// starts and before a putt counts. A spinning ball covers longer loads.
let golfLoading=false,golfLoadToken=0,golfNextCourse=null;
function golfHoleKey3(i){return [golfRegion,golfOffset+i,golfDifficulty].join(':')}
function golfHoleAt(i){const key=golfHoleKey3(i);if(golfNextCourse?.key===key)return golfNextCourse.course;const course=BallZTour.hole(golfRegion,golfOffset+i,golfDifficulty);golfNextCourse={key,course};return course;}
function golfLoadVeil(show){const v=$('golfLoading');if(v)v.hidden=!show;}
function golfEndLoad(){golfLoadToken++;golfLoading=false;golfLoadVeil(false);}
function golfBeginHoleLoad(){
 const world=golfWorldFailed?null:golfGetWorld();
 if(!world||typeof world.warm!=='function'||world.ready?.(golfCourse)&&world.visibilityIndex){golfEndLoad();return;}
 const token=++golfLoadToken,course=golfCourse,fresh=!world.course;golfLoading=true;
 // Most holes load in a blink; only cover the view when it takes a moment.
 if(fresh)golfLoadVeil(true);
 const slow=setTimeout(()=>{if(token===golfLoadToken&&golfLoading)golfLoadVeil(true);},180);
 const limit=new Promise(done=>setTimeout(()=>done(false),6000));
 Promise.race([Promise.resolve().then(()=>world.warm(course,G.newBall(course),golfAim)),limit]).catch(()=>false).then(()=>{
  clearTimeout(slow);if(token!==golfLoadToken)return;
  golfLoading=false;golfLoadVeil(false);
  const now=performance.now();golfCooldown=Math.max(golfCooldown,now+350);golfTapReadyAt=Math.max(golfTapReadyAt,now+350);golfLastFrame=now;golfDirty=true;
 });
}
function golfNewHole(checkpoint=true){golfFoley('off');globalThis.PuttExperience?.newHole();golfCourse=golfHoleAt(golfHoleIndex);golfBall=G.newBall(golfCourse);golfShots=0;golfLastOutcome='';golfPracticeAssisted=!!golfSpaceMode||golfRoundAssisted;golfStopSpaceRetrieve();golfTrail=[];golfPreviewKey='';golfCameraSet('pov');golfState='aim';golfPause=false;golfTarget();golfIntroPresented=false;golfIntroSnap=false;golfIntroAt=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0:performance.now();$('golfHoleResult').hidden=true;$('golfToast').hidden=true;golfLastFrame=performance.now();golfInputReady();golfRender();golfDirty=true;golfBeginHoleLoad();if(checkpoint)golfSaveRound()}
function golfInputReady(){
 golfHold=null;golfRejected=0;golfRearmAfterShot=false;
 if(golfTilt()&&golfPhysical&&!golfPause&&!golfSpaceRetrieve&&golfState==='aim'&&(!golfHybrid()||!golfShort()))golfState='floor';
 golfDialSettling=false;golfDialQuiet=0;golfResetAim();if(golfState==='toss'&&!golfSpaceRetrieve)golfToss?.arm();
 golfCooldown=performance.now()+700;golfTapReadyAt=golfCooldown;if(golfPhysical&&golfConnected&&!golfPause&&!['finished','lobby'].includes(golfState)){if(golfState==='floor'){if(golfTilt())golfMotion.start();else golfMotion.stop();golfResetRoll();}else if(golfSpaceRetrieve||golfHybrid()&&golfState==='rolling')golfMotion.stop();else golfMotion.start();golfLastSample=performance.now();}else golfMotion.stop()}
function golfRouteHint(c){
 // Only describe features present in the authoritative layout.
 if(c.theme!=='meadow'){
  if(c.loop)return 'Loop or the outside route';
  if(c.water?.length)return 'Keep clear of the water';
  if(c.boosts?.length)return 'Speed pads carry the ball farther';
  if(c.bumpers?.length)return 'Bank off bumpers or go around';
  if(c.sand?.length)return 'Sand slows your putt';
  return 'Follow the fairway around the bend';
 }
 if(c.surface)return ({5:'Follow the banked hairpin',11:'Choose either side of the oak',13:'Cross over, then under the bridge'})[c.showcase];
 return ({1:'Downhill · past the bell or around',2:'Through the opening or over the edge',3:'Bridge or around the pond',4:'Between the stones or around',6:'Weave between the apples',7:'Well shortcut or open green',8:'Through the loop or around',9:'Orange pipe or open green',10:'Upper green: ring or edge',12:'Between the pools',14:'Jump or around the pond',15:'Blue pipe or open green',16:'Upper green, then the loop',17:'Two pipes, two exits',18:'Golden shortcut or sweeping fairway'})[c.clover]||'';
}
function golfCoach(){
 if(golfShots<1||golfState!=='aim')return '';
 if(golfLastOutcome==='water')return 'Try the wider route around the water';
 if(golfLastOutcome==='lip')return 'A softer putt can drop into the cup';
 if(golfLastOutcome==='sand')return 'Sand slows the ball · a little more power';
 if(golfBall.upper)return 'Try the opening, or roll over the edge';
 if(golfRange()<25&&!golfBall.upper)return 'Tap-in · use just a touch of power';
 if(golfShort())return 'Short putt · use a gentle touch';
 if(golfCourse.device?.gate)return 'Try the open side or time the gate';
 if(golfCourse.surface)return 'Follow the curve rather than aiming through the rail';
 return '';
}
// Move card: big on a grey course the first time each move is asked for;
// twisting or setting power brings the colour back. Then a small chip.
let golfLesson=null,golfLessonStart=null;
function golfCard(){if(!golfLesson&&globalThis.BallZMoveCard?.lesson)golfLesson=globalThis.BallZMoveCard.lesson({host:$('golfPlay'),grey:$('golfViewport')});return golfLesson}
function golfTopCoach(){
 const el=$('golfCoachTop');
 if(!golfCourse||!golfPhysical||golfMenuMode&&golfMenuMode!=='overview'||['lobby','finished'].includes(golfState)){el.hidden=true;globalThis.BallZLiveCoach?.hide(el);golfLesson?.hide();return;}
 let move='watch',title='Watch your shot',detail='',action='',band='',power=false;
 if(golfPause){
  move=golfConnected?'blue':'watch';title=golfConnected?'Hold Ball2 still':'Reconnect Ball2';action=golfConnected?'Tap blue to resume':'';
 }else if(golfMenuMode==='overview'){move='green';title='Course view';action='Tap green to return';}
 else if(golfDialSettling){move='blue';title='Blue side up';detail='Hold still';}
 else if(golfSpaceRetrieve&&['aim','hole'].includes(golfState)){
  if(golfToss){move='toss';title='Toss registered!';detail='Watch your shot.';}
  else if(golfState==='aim'&&golfShort()){move='pickup';title='Pick up Ball2';detail='Blue side up';}
  else if(golfRetrieveGate?.state==='stop'){move='watch';title='Let Ball2 stop';}
  else if(golfRetrieveGate?.state==='collect'){move='pickup';title='Pick up Ball2';}
  else if(golfState==='hole'){move='blue';title='Hold Ball2 still';}
  else{move='floor';title='Set Ball2 down';detail='Green down · Red right';}
 }else if(golfState==='floor'){
  band=golfBandLabel();const st=golfSpaceRoll?.state||golfRoll.state;
  if(st==='ready'){move=golfTilt()?'steer':'roll';title=golfTilt()?'Tilt to aim':'Roll forward';detail=golfTilt()?'Roll when ready':'Roll gently';}
  else if(st==='motion'||st==='rolling'||st==='spent'){move='roll';title='Roll detected!';}
  else{move='floor';title='Set Ball2 down';detail='Green down · Red right';}
 }else if(golfState==='aim'){
  band=golfSeated?'':golfBandLabel();move='twist';title='Twist to aim';detail='Blue up';action='Tap green to lock';
 }else if(golfState==='power'){
  band=golfSeated?'':golfBandLabel();move='power';title='Twist for power';detail='Blue up';action='Tap green to putt';power=true;
 }else if(golfState==='toss'){
  band=golfBandLabel();move=golfToss?.state==='place'?'blue':'toss';
  title=move==='blue'?'Hold Ball2 still':golfToss?.state==='ready'?(golfToss.retry?'Toss again':'Toss gently'):golfToss?.state==='spent'?'Toss registered!':'Tossing…';
  detail=move==='blue'?(golfToss?.retry?'Toss not counted':'Aim locked'):'Toss gently upward';
 }else if(golfState==='hole'){move='green';title='In the cup!';action=golfHoleIndex+1>=golfLength?'Tap green to finish':'Tap green for next';}
 // During a virtual roll there is nothing to operate. Keep the course clear.
 el.hidden=golfState==='rolling'&&!golfPause&&!golfMenuMode;
 el.dataset.move=move;el.dataset.band=band;
 gt('golfCoachTitle',title);gt('golfCoachDetail',detail);gt('golfCoachAction',action);gt('golfCoachBand',band);
 $('golfCoachDetail').hidden=!detail;$('golfCoachAction').hidden=!action;$('golfCoachBand').hidden=!band;
 $('golfCoachPower').hidden=!power;if(power){gt('golfCoachPowerText',golfDisplayPower()+'%');$('golfCoachMeter').style.width=golfPower+'%';}
 const coach=globalThis.BallZLiveCoach;
 const lesson={blue:'blue',floor:'floor',steer:'steer',roll:'roll',twist:'twist',power:'power',pickup:'pickup',toss:'toss-plain',green:'tap-green'}[move];
 const waiting=/detected|registered|Tossing/i.test(title);
 const card=golfCard();
 if(golfPause||golfMenuMode||!golfConnected)card?.hide();
 else if(!lesson||waiting||el.hidden)card?.step(null);
 else{
  if(card&&card.current!==lesson)golfLessonStart={aim:golfAim,power:golfPower};
  const moving=lesson==='twist'?Math.abs(golfAim-(golfLessonStart?.aim??golfAim))>.03:lesson==='power'?Math.abs(golfPower-(golfLessonStart?.power??golfPower))>3:false;
  card?.step(lesson,{verb:title,line:action||detail,chipLine:'',gesture:lesson,tone:'go',moving,grey:!['steer','roll','green'].includes(lesson)});
 }
 el.dataset.bzMoveCard=String(!!card&&!el.hidden&&!!lesson&&!waiting&&!golfPause&&!golfMenuMode&&golfConnected);
 if(!lesson||waiting||el.hidden||golfPause||golfMenuMode||!golfConnected)coach?.hide(el);
 else{
  const round=golfResults,words=({blue:'Keep Ball2 steady in your hands.',steer:'Roll the ball.',roll:'Roll the ball.',twist:'Tap green.',power:'Tap green.',toss:'Toss.',green:'You did it.'})[move];
  coach?.show(el,lesson,{session:round,channel:'golf',words,success:move==='green',valid:()=>golfPhysical&&golfConnected&&!golfPause&&!golfMenuMode&&golfResults===round&&!$('golfPlay').hidden&&!el.hidden});
 }

}
function golfRender(){
 if(!golfCourse)return;
 gt('golfHole',BallZTour.worlds[golfRegion].name+' · '+(golfLength===1?'Practice ':'Hole ')+(golfOffset+golfHoleIndex+1)+(golfLength===1?'':' / '+(golfOffset+golfLength)));gt('golfName',golfCourse.name);gt('golfPar',golfCourse.par);gt('golfStrokes',golfShots);gt('golfTotal',golfResults.reduce((s,r)=>s+r.strokes,0)+(golfState==='hole'?0:golfShots));
 let phase=golfState;const tapIn=!!golfBall&&!golfBall.upper&&golfRange()<25;let title=phase==='aim'?(golfCourse.bridge&&golfShots===0?'Choose your route':tapIn?'Tap-in':'Aim your shot'):phase==='power'?(tapIn?'Soft tap-in':golfShort()?'Soft touch':'Set power'):phase==='rolling'?'Rolling…':phase==='floor'?'Roll to putt':'Nice putt!';
 $('golfPlay').dataset.inspect=String(golfMenuMode==='overview');$('golfPlay').dataset.eyesUp=String(golfPhysical);$('golfPlay').dataset.world=golfCourse.theme;$('golfPlay').dataset.phase=phase;$('golfPlay').dataset.retrieving=String((golfTilt()||golfToss)&&golfSpaceRetrieve);$('golfPlay').dataset.physical=String(golfPhysical);$('golfPlay').dataset.paused=String(golfPause||!!golfMenuMode);gt('golfContinue','Continue');gt('golfRestart','Restart');gt('golfEnd','End game');gt('golfConfirm','Confirm');gt('golfCancel','Go back');gt('golfStep',phase==='aim'?'AIM':phase==='power'?'POWER':phase==='rolling'?'YOUR SHOT':phase==='floor'?(golfSpaceMode?'ROLL':'FLOOR-ROLL LAB'):'HOLE COMPLETE');gt('golfPrompt',title);
 gt('golfInstruction',phase==='aim'?(golfPhysical?(golfCourse.bridge&&golfShots===0?'Bridge or around · twist, tap green to lock':golfFine?'Twist gently · tap green to lock':'Twist to aim. Tap green to lock.'):(golfCourse.bridge&&golfShots===0?'Aim across the bridge or go around the pond.':'Drag the course or adjust the aim slider.')):phase==='power'?(golfPhysical?(golfShort()?'Aim locked. Twist for power.':'Aim locked. Twist for power.'):(golfDifficulty==='relaxed'?'Aim locked · adjust the power to see the path.':'Aim locked · adjust the power, then putt.')):phase==='rolling'?'Watch the ball roll toward the cup.':phase==='floor'?(golfSpaceMode?'Aim locked · roll along the green groove.':'The locked aim stays fixed. Your real roll controls power.'):golfPhysical?'Tap green for the next hole.':'Continue to the next hole.');
 if(golfTilt()&&phase==='floor'){gt('golfPrompt','Tilt & roll');gt('golfInstruction','Tilt left or right to aim · roll forward to putt');gt('golfStep','AIM & ROLL');}
 if(golfSpaceRoll&&!golfHybrid())$('golfRollPanel').dataset.spaceInput=golfSpaceMode;else delete $('golfRollPanel').dataset.spaceInput;
 if(phase==='aim'&&golfShots===0){const hint=golfRouteHint(golfCourse);if(golfPhysical&&golfHoleIndex===0)gt('golfInstruction','Twist to aim. Tap green to lock.');else if(hint)gt('golfInstruction',hint+(golfPhysical?' · Twist, green to lock':' · Drag to aim'));}
 if(phase==='aim'){
  if(globalThis.PuttExperience?.comparing)gt('golfInstruction','Blue marks your last putt · '+(golfPhysical?'Twist to aim':'Drag to aim'));
  else{const coach=golfCoach();if(coach)gt('golfInstruction',coach+(golfPhysical?' · Green to lock':''));}
 }
 $('golfPlay').dataset.dialSettling=String(golfDialSettling);$('golfPlay').dataset.controlMode=golfSeated?'seated':golfHybrid()?golfRollStyle:'legacy';$('golfPlay').dataset.shotBand=golfHybrid()?golfShotBand():'';
 if(golfHybrid()){
  if(['aim','power','floor','toss'].includes(phase))gt('golfStep',golfBandLabel());
  if(phase==='aim'){gt('golfPrompt',golfShort()?'Precision aim':'Aim your toss');gt('golfInstruction','Blue up. Twist. Green to lock.');}
  else if(phase==='power'){gt('golfPrompt','Set power');gt('golfInstruction','Twist slowly. Green to putt.');}
  else if(phase==='toss'){gt('golfPrompt','Hold Ball2 still');gt('golfInstruction','Aim locked. Toss gently.');}
  else if(phase==='floor'){gt('golfPrompt','Set Ball2 down');gt('golfInstruction','Green down. Red right.');}
 }
 $('golfAimControls').hidden=phase!=='aim';$('golfPowerControls').hidden=phase!=='power';$('golfBlue').hidden=!['aim','power'].includes(phase);$('golfRed').hidden=phase!=='power';
 gt('golfBlue',phase==='aim'?(golfPhysical?'Tap green to lock':'Lock aim'):(golfPhysical?'Tap green to putt':'Putt'));gt('golfRed',golfPhysical?'Tap red to change aim':'Change aim');$('golfRollPanel').hidden=!['floor','toss'].includes(phase);$('golfRollCancel').hidden=golfHybrid()&&phase==='floor';$('golfRollArm').hidden=!(phase==='power'&&golfPhysical&&golfFloorOpt&&!golfHybrid());
 $('golfRed').disabled=$('golfAim').disabled=$('golfPower').disabled=golfPause||!!golfMenuMode||golfDialSettling||golfSpaceRetrieve;$('golfBlue').disabled=golfPause||!!golfMenuMode||golfSpaceRetrieve||golfDialSettling;
 $('golfResume').hidden=!golfPause;$('golfConnectionOverlay').hidden=!(golfPhysical&&golfPause&&!golfConnected&&navigator.bluetooth);$('golfResume').disabled=golfPhysical&&!golfConnected;
 $('golfAim').value=Math.round(golfAim*180/Math.PI);$('golfPower').value=golfPower;$('golfMeterFill').style.width=golfPower+'%';golfShotReadout();
 const root=$('golfProgress');root.replaceChildren();for(let i=0;i<golfLength;i++){
  const mark=document.createElement('span'),number=golfOffset+i+1,r=golfResults[i],current=i===golfHoleIndex&&!r;
  mark.className=r?'done':current?'current':'';
  mark.textContent=number;
  const score=r?r.strokes-r.par:null;
  if(r)mark.dataset.score=r.strokes===1?'ace':score<0?'under':score>0?'over':'even';
  mark.setAttribute('aria-label','Hole '+number+(r?', '+r.strokes+' strokes, par '+r.par:current?', current':', not played'));
  if(current)mark.setAttribute('aria-current','step');
  root.append(mark);
 }
 if(golfSpaceRetrieve&&!golfPause&&!golfMenuMode&&['aim','hole'].includes(phase)){gt('golfInstruction',golfRetrievePrompt());if(golfHybrid())gt('golfPrompt','Get Ball2 ready');}
 if(golfDialSettling&&!golfPause&&!golfMenuMode){gt('golfPrompt','Hold Ball2 still');gt('golfInstruction','Blue side up.');}
 if(golfMenuMode==='overview'){gt('golfPrompt','Course overview');gt('golfInstruction',golfPhysical?'Tap green groove to return to your shot':'Select Ball view to return to your shot');gt('golfLive','');}else if(!golfPause)gt('golfLive',golfPhysical?(golfHybrid()?'':phase==='floor'?'Roll gently, never throw':['aim','power'].includes(phase)?'Green: select · Double-tap blue: pause':'Double-tap blue: pause'):'');
 globalThis.PuttExperience?.render();golfTopCoach();
}
function golfUpdateControl(){golfSkipIntro(true);
 if(golfState==='power'){const mark=Math.floor(golfPower/(golfShort()?5:10));
  if(golfLastPowerMark!=null&&mark!==golfLastPowerMark)golfAudio.tick?.(golfLastPowerMark,mark,true);
  golfLastPowerMark=mark;
 }const angle=Math.round(golfAim*180/Math.PI);$('golfAim').value=angle;$('golfPower').value=golfPower;$('golfMeterFill').style.width=golfPower+'%';golfShotReadout();globalThis.PuttExperience?.controls();golfTopCoach();golfDirty=true}
function golfAllowed(){return page==='golf'&&!golfLoading&&!golfHold&&!golfPause&&!golfMenuMode&&!['lobby','finished'].includes(golfState)}
function golfPracticeRestore(record){
 if(golfRegion!==0||golfLength!==1||!golfAllowed()||golfSpaceRetrieve||!['aim','hole'].includes(golfState)||record?.course!==golfCourse||!record.origin||!Number.isFinite(record.before))return false;
 golfFoley('off');golfPracticeAssisted=true;golfResults.length=0;golfBall={...record.origin,vx:0,vy:0};
 golfShots=record.before;golfTrail=[];golfPreviewKey='';golfLastOutcome='';golfPrev=null;golfState='aim';golfPause=false;golfCameraSet('pov');golfIntroAt=0;
 golfTarget();golfAim=record.angle;golfPower=record.power;$('golfHoleResult').hidden=true;$('golfToast').hidden=true;
 golfLastFrame=performance.now();golfInputReady();golfRender();golfDirty=true;golfSaveRound();return true;
}
function golfLaunch(){golfSaveRound(true);golfLastOutcome='';golfPulse('putt');golfCameraSet('pov');golfShots++;golfPrev={x:golfBall.x,y:golfBall.y,h:golfBall.h,upper:golfBall.upper,station:golfBall.station,clock:golfBall.clock};G.putt(golfBall,golfAim,golfPower);globalThis.PuttExperience?.launch();golfTrail=[];golfState='rolling';golfFoley('strike',golfCourse,golfBall);golfLastFrame=performance.now();golfInputReady();golfRender();golfDirty=true;}
// Respond to deliberate twists sooner, while retaining the old tap debounce.
let golfTapReadyAt=0;
function golfWaitAfterTap(ms){
 const now=performance.now();
 golfCooldown=now+350;
 golfTapReadyAt=now+ms;
}
function golfBlueAction(){golfSkipIntro(true);if(!golfAllowed()||golfSpaceRetrieve||golfDialSettling)return;if(golfState==='aim'){golfResetAim();golfState=golfToss&&!golfShort()?'toss':'power';if(golfState==='toss'){golfToss.arm();golfSpaceCue='';}golfLastPowerMark=Math.floor(golfPower/(golfShort()?5:10));golfPulse('lock');golfAudio.cue('lock');golfWaitAfterTap(740);if(golfPhysical&&golfFloorOpt&&!golfHybrid())golfArmFloor();else{golfRender();golfDirty=true;}}
 else if(golfState==='power')golfLaunch();
 else if(golfState==='hole'){golfNextHole()}}
function golfRedAction(){if(!golfAllowed()||golfSpaceRetrieve||golfDialSettling)return;if(golfState==='power'||golfState==='toss'){golfState='aim';golfResetAim();if(golfToss){golfToss.arm();golfMotion.start();}golfPulse('back');golfWaitAfterTap(650);golfAudio.cue('fine');golfRender();golfDirty=true;}}
function golfMessage(msg){gt('golfToast',msg);$('golfToast').hidden=false;golfToastUntil=performance.now()+1400;}
function golfHoled(){golfState='hole';if(golfHybrid()&&!golfSpaceRetrieve)golfInputReady();
 const records=BallZInternet.safeGet('ballz-golf-best')||{},key=golfHoleKey(golfOffset+golfHoleIndex,golfDifficulty),old=records[key];
 if(!golfPracticeAssisted&&(!old||golfShots<old)){records[key]=golfShots;BallZInternet.safeSet('ballz-golf-best',records)}
 const feat=golfBall.looped?'Loop finish':golfBall.banks?'Bank shot':golfBall.boosted?'Turbo finish':'';
 golfTrail=[];golfResults.push({name:golfCourse.name,par:golfCourse.par,strokes:golfShots});gt('golfHoleResultTitle',G.rank(golfShots,golfCourse.par));gt('golfHoleResultScore',golfShots+(golfShots===1?' stroke':' strokes')+' · Par '+golfCourse.par+(feat&&!globalThis.PuttExperience?' · '+feat:'')+(golfPracticeAssisted?(golfSpaceMode?' · Roll practice':' · Practice retry'):old&&old>golfShots?' · New hole best!':''));const upcoming=golfHoleIndex+1<golfLength?golfHoleAt(golfHoleIndex+1):null;if(upcoming&&golfWorld?.prepare){const index=golfHoleIndex;setTimeout(()=>{if(golfState==='hole'&&golfHoleIndex===index&&!golfPause&&!golfMenuMode&&!document.hidden)golfWorld?.prepare(upcoming);},1600);}
 gt('golfNext',(upcoming?'Next: '+upcoming.name:'See scorecard')+(golfPhysical?' · green tap':''));$('golfHoleResult').hidden=false;if(golfShots===1)golfAudio.cue('perfect');else if(!globalThis.PuttSound||!golfAudio.ctx)golfAudio.cue('success');golfCooldown=performance.now()+1000;golfRender();golfDirty=true;globalThis.PuttExperience?.holed();golfSaveRound()}
function golfNextHole(){if(golfState!=='hole'||!golfAllowed()||golfDialSettling||(golfTilt()||golfToss)&&golfSpaceRetrieve)return;if(++golfHoleIndex===golfLength)golfFinish(false);else{golfAudio.cue('next');golfNewHole()}}
function golfFinish(early){golfEndLoad();globalThis.BallZLiveCoach?.hide($('golfCoachTop'));globalThis.BallZVoice?.stop('golf');golfStopSpaceRetrieve();globalThis.PuttRoundSave?.clear();golfCloseMenu(false);golfFoley('off');golfAudio.setScene('finish');golfAudio.cue('finish');golfState='finished';golfPause=false;golfMotion.stop();$('golfPlay').hidden=true;golfScreen(false);$('golfMenuBtn').hidden=true;$('golfFinish').hidden=false;const score=golfResults.reduce((s,r)=>s+r.strokes,0),par=golfResults.reduce((s,r)=>s+r.par,0),delta=score-par;gt('golfFinishTitle',early?'Round ended':delta<=0?'Beautiful putting!':'Nice round!');gt('golfFinishLabel',BallZTour.worlds[golfRegion].name+' · '+(early?'Round ended':golfLength===1?'Practice':golfOffset?'Back 9':golfLength===9?'Front 9':'All 18'));gt('golfFinishScore',score+(score===1?' stroke':' strokes'));gt('golfFinishDetail',golfResults.length+'/'+golfLength+' holes complete · '+(delta===0?'Even par':delta>0?'+'+delta+' over par':Math.abs(delta)+' under par'));if(!early&&!golfPracticeAssisted){const old=BallZInternet.safeGet('ballz-golf-best')||{};const recordKey=golfRecord(golfDifficulty,golfRoute,golfOffset);if(old[recordKey]==null||score<old[recordKey]){old[recordKey]=score;BallZInternet.safeSet('ballz-golf-best',old);gt('golfFinishDetail','New personal best! · '+$('golfFinishDetail').textContent)}}const card=$('golfScorecard');card.replaceChildren();for(let i=0;i<golfResults.length;i++){const r=golfResults[i],row=document.createElement('div');const a=document.createElement('span'),v=document.createElement('strong');a.textContent=(golfOffset+i+1)+'. '+r.name;v.textContent=r.strokes+' / '+r.par;row.append(a,v);card.append(row)}globalThis.PuttExperience?.finish(early,delta);if(golfPhysical&&golfConnected){golfMotion.start();golfLastSample=performance.now();golfCooldown=golfLastSample+1100}}
function golfReset(){golfEndLoad();golfNextCourse=null;globalThis.BallZLiveCoach?.hide($('golfCoachTop'));globalThis.BallZVoice?.stop('golf');golfMenuBridge?.stop();golfHold=null;golfRejected=0;golfRearmAfterShot=false;golfStopSpaceRetrieve();globalThis.PuttExperience?.reset();golfFoley('off');golfAudio.setScene('off');golfMotion.stop();golfState='lobby';golfPause=false;golfMenuMode='';$('golfMenu').hidden=true;$('golfMenuBtn').hidden=true;$('golfPlay').hidden=true;golfScreen(false);$('golfFinish').hidden=true;$('golfLobby').hidden=false;golfBestLabel();golfLobbyDraw()}
function golfReplay(confirmed=false){const physical=golfPhysical,variant=(golfVariant+1)%4,selection=golfSeated?{style:'twist',space:'seated'}:golfHybrid()?{style:golfRollStyle}:golfSpaceMode?{style:golfRollStyle,space:golfSpaceMode}:null;golfReset();if(confirmed||!globalThis.PuttRoundSave?.load())golfStart(physical,variant,selection);else golfRequestStart(physical,variant)}
let golfPauseReason='',golfResumeReadyAt=0;
function golfResumePrompt(){
 gt('golfResume',golfPhysical&&golfConnected?'Tap blue to resume':'Resume');if($('golfResume').dataset)$('golfResume').dataset.bzNativeBlue=String(golfPhysical&&golfConnected);
 const reason=golfPhysical&&golfConnected?(golfPauseReason.startsWith('Ball disconnected')?'Welcome back! Your round is safe.':golfPauseReason.startsWith('Game paused while away')?'Paused while away. Your round is safe.':golfPauseReason):golfPauseReason;
 gt('golfLive',reason+(golfPhysical&&golfConnected&&!/hold .*still/i.test(reason)?' Hold your ball still.':''));golfTopCoach();
}
function golfSuspend(msg,cause='manual'){globalThis.BallZVoice?.stop('golf');golfSkipIntro();if(['lobby','finished'].includes(golfState))return;if(golfPhysical&&!golfPause)golfLog('pause',cause,{rejected:golfRejected,gapMs:Math.round(performance.now()-golfLastSample)});golfHold=null;golfSaveRound();golfCloseMenu(false);golfPause=true;golfPauseReason=msg;golfMotion.stop();golfResumeReadyAt=0;golfFoley('off');golfAudio.setScene('off');golfRender();golfResumePrompt();golfDirty=true}
function golfResume(){if(!golfPause||document.hidden||page!=='golf'||golfPhysical&&!golfConnected)return;golfCloseMenu(false);golfPause=false;golfResumeReadyAt=0;golfAudio.unlock();golfAudio.setScene('play');golfLastFrame=performance.now();if(golfSpaceRetrieve)golfToss?.recoverFromGap();golfInputReady();if(golfDialPhase())golfBeginDialSettle();golfRender();golfDirty=true}
function golfInspectAllowed(){return !golfPause&&!golfWorldFailed&&(['aim','power','toss'].includes(golfState)||golfState==='floor'&&golfTilt());}
function golfInspect(){if(golfMenuMode!=='menu'||!golfInspectAllowed())return;golfMenuMode='overview';$('golfMenu').hidden=true;golfCameraSet('overview');golfCooldown=performance.now()+700;golfTapReadyAt=golfCooldown;golfRender();}
function golfInspectExit(){if(golfMenuMode!=='overview')return;golfCloseMenu();golfTapReadyAt=golfCooldown;}
let golfMenuFocus=0;
const golfDirect=globalThis.BallZDirectMenu;
golfDirect?.register('golf-native',()=>{
 if(page!=='golf'||!golfPhysical||!golfConnected)return null;
 if(golfPause&&golfResumeReadyAt&&performance.now()>=golfResumeReadyAt)return {key:'resume',kind:'pause',items:golfDirect.build(golfDirect.byIds(['golfResume']))};
 if(golfState==='finished'){
  const items=golfDirect.build(golfDirect.byIds(['golfReplay','golfSetupBtn']));
  const next=$('golfFinish').querySelector?.('.putt-summary-actions button');
  if(golfDirect.visible(next))items.push(golfDirect.item(next));
  return {key:'finished',kind:'results',items};
 }
 if(golfMenuMode&&golfMenuMode!=='overview')return {key:golfMenuMode,kind:golfMenuMode==='menu'?'pause':'confirm',items:golfDirect.build(golfDirect.byIds(golfMenuKeys())).map(x=>({...x,nativeConfirm:['golfRestart','golfEnd'].includes(x.id)}))};
 return null;
});
function golfMenuKeys(){return golfMenuMode==='menu'?['golfContinue',...($('golfInspect').hidden?[]:['golfInspect']),'golfMenuArcade','golfRestart','golfEnd']:['golfConfirm','golfCancel'];}
function golfMenuFocusAt(index){const keys=golfMenuKeys();golfMenuFocus=(index+keys.length)%keys.length;for(const id of ['golfContinue','golfInspect','golfRestart','golfEnd','golfMenuArcade','golfConfirm','golfCancel'])$(id).classList.toggle('bz-motion-focus',id===keys[golfMenuFocus]);try{$(keys[golfMenuFocus]).focus({preventScroll:true});}catch{}}
function golfOpenMenu(cause='manual'){globalThis.BallZVoice?.stop('golf');golfMenuBridge?.stop();if(golfPhysical&&!golfMenuMode&&!golfPause&&!['lobby','finished'].includes(golfState))golfLog('pause',typeof cause==='string'?cause:'manual');golfHold=null;golfSkipIntro();if(golfDialSettling){golfDialSettling=false;golfDialQuiet=0;golfMotion.start();}if(golfState==='floor'&&golfTilt()||golfState==='toss')golfMotion.start();if(golfMenuMode==='overview'){golfInspectExit();return;}if(['lobby','finished'].includes(golfState))return;golfMenuMode='menu';$('golfMenu').hidden=false;$('golfMenuOptions').hidden=false;$('golfMenuConfirm').hidden=true;gt('golfMenuTitle','Paused');gt('golfMenuMessage','');$('golfInspect').hidden=!golfInspectAllowed()||!!(golfPhysical&&golfDirect);gt('golfInspect','Course view');if($('golfMenuHelp')){ $('golfMenuHelp').hidden=false;gt('golfMenuHelp',golfPhysical?(golfToss||golfTilt()?'Aim and lock with green. Follow the shot cue when ready.':'Twist to aim or adjust power · Green to lock or putt.'): 'Drag to aim, lock aim, then choose your power.'); }golfCooldown=performance.now()+700;golfFoley('off');golfAudio.setScene('off');golfRender();golfMenuFocusAt(0);}
function golfCloseMenu(resume=true){golfMenuBridge?.stop();const was=golfMenuMode;if(was==='overview')golfCameraSet('pov');golfMenuMode='';$('golfMenu').hidden=true;if(was&&resume){if(golfState==='toss'){golfToss?.arm();golfMotion.start();}if(golfState==='floor'){golfResetRoll();golfRollDraw();if(golfTilt())golfMotion.start();}golfLastFrame=performance.now();golfCooldown=golfLastFrame+700;if(!golfPause)golfAudio.setScene('play');golfRender();if(golfPause)golfResumePrompt()}}
function golfAsk(mode){if($('golfMenuHelp'))$('golfMenuHelp').hidden=true;golfMenuMode=mode;$('golfMenuOptions').hidden=true;$('golfMenuConfirm').hidden=false;gt('golfMenuTitle',mode==='restart'?'Restart round?':'End round?');gt('golfMenuMessage',golfPhysical?'Tap red to confirm · Blue, shake or toss to go back.':mode==='restart'?'Restart this route with a fresh score.':'See your completed holes.');golfCooldown=performance.now()+700;;golfMenuFocusAt(1);}
function golfConfirm(){const m=golfMenuMode;golfCloseMenu(false);if(m==='restart')golfReplay(true);else if(m==='end')golfFinish(true)}
function golfArmFloor(){if(!golfAllowed()||!golfPhysical||!golfFloorOpt||golfState!=='power')return;golfState='floor';golfResetRoll();golfMotion.stop();golfLastSample=performance.now();golfRender();golfRollDraw();golfDirty=true;}
function golfCancelFloor(){if(golfState==='toss'){if(golfToss?.state!=='motion'&&golfToss?.state!=='spent')golfRedAction();return;}if(golfState!=='floor'||golfHybrid())return;
 if(golfTilt()){golfRollStyle='twist';golfFloorOpt=false;golfSpaceRoll=null;golfRetrieveGate=null;golfSpaceMode=null;golfState='aim';golfRoundAssisted=true;golfPracticeAssisted=true;golfInputReady();golfRender();golfSaveRound();return;}
 golfState='power';golfResetRoll();golfInputReady();golfRender();golfDirty=true;
}
function golfRollDraw(){
 if(golfHybrid()){
  const toss=golfState==='toss',input=toss?golfToss:golfSpaceRoll,state=input?.state;
  if(!input)return;
  const title=toss?(state==='place'?'Toss gently':state==='ready'?(input.retry?'Toss again':'Toss gently'):state==='spent'?'Toss registered!':'Tossing…'):(state==='ready'?'Tilt to aim':state==='motion'?'Roll detected!':'Set Ball2 down');
  const instruction=toss?(state==='place'?(input.retry?'Toss not counted. Try again.':'Aim locked. Toss gently.'):state==='ready'?'Toss gently upward.':'Toss registered.'):(state==='ready'?'Roll gently when ready.':state==='motion'?'Watch your shot.':'Green down. Red right.');
  const raw=toss?(input.result?.power||0):(input.candidate?BallZRollLab.powerFor(input.candidate.peak,input.fullScale):input.result?.power||0);
  const measured=raw?BallZPuttMotion.motionPower(raw,golfShotBand()):0;
  gt('golfPrompt',title);gt('golfInstruction',instruction);gt('golfRollTitle',title);gt('golfRollText',instruction);gt('golfRollCancel','Change aim · red');
  gt('golfRollPower',measured?Math.round(measured)+'%':'—');$('golfRollMeter').style.width=measured+'%';$('golfRollPanel').dataset.roll=state;
  if(state==='ready'&&golfSpaceCue!=='ready')golfAudio.cue('lock');golfSpaceCue=state;golfTopCoach();return;
 }
 if(golfSpaceRoll){
  const state=golfSpaceRoll.state;
  gt('golfRollTitle',state==='ready'?(golfTilt()?'Tilt to aim. Roll to putt.':'Roll to putt'):state==='motion'?'Roll detected!':'Place Ball2 on the floor');
  gt('golfRollText',state==='ready'?(golfTilt()?(golfSpaceMode==='compact'?'Roll forward gently when aimed.':'Roll forward toward a soft stop.'):(golfSpaceMode==='compact'?'A short roll is enough.':'Roll gently toward a soft stop.')):state==='motion'?'Keep rolling toward your soft stop.':golfSpaceRoll.reason==='Roll too small to measure'?'Try a slightly longer, gentle roll.':'Green down. Red right. Hold still.');
  gt('golfRollCancel',golfTilt()?'Switch to handheld twist':'Use handheld power');
  $('golfRollPanel').dataset.roll=state;
  gt('golfPrompt',state==='ready'?(golfTilt()?'Aim & roll':'Roll to putt'):state==='motion'?'Roll detected!':'Set Ball2 down');
  gt('golfInstruction',state==='ready'?(golfTilt()?'Tilt to aim. Roll when ready.':'Roll forward when ready.'):state==='motion'?'Keep rolling gently.':'Green down. Red right. Hold still.');
  const measured=golfSpaceRoll.candidate?globalThis.BallZRollLab.powerFor(golfSpaceRoll.candidate.peak,golfSpaceRoll.fullScale):0;
  gt('golfRollPower',state==='motion'?Math.round(measured)+'%':'—');$('golfRollMeter').style.width=measured+'%';
  if(state==='ready'&&golfSpaceCue!=='ready')golfAudio.cue('lock');
  golfSpaceCue=state;golfTopCoach();return;
 }
 const state=golfRoll.state;gt('golfRollTitle',state==='place'?'Place the ball':state==='ready'?'Ready to roll':state==='rolling'?'Rolling…':'Roll cancelled');gt('golfRollText',golfRoll.label);const power=state==='rolling'||state==='done'?golfRoll.power:0;gt('golfRollPower',power+'%');$('golfRollMeter').style.width=power+'%';$('golfRollPanel').dataset.roll=state;$('golfRollOrb').style.transform='rotate('+Math.round(golfRoll.turns*360)+'deg)';}
const GOLF_RECOVERY={holdMs:180,hardMs:2200,freshMs:80,freshSeconds:.08};
let golfHold=null,golfRejected=0,golfRearmAfterShot=false;
const golfEvents=(()=>{try{return JSON.parse(localStorage.getItem('ballz-golf-motion-events-v1'))||[]}catch{return []}})();
function golfLog(event,cause,detail={}){golfEvents.push({at:new Date().toISOString(),state:golfState,event,cause,...detail});if(golfEvents.length>40)golfEvents.splice(0,golfEvents.length-40);try{localStorage.setItem('ballz-golf-motion-events-v1',JSON.stringify(golfEvents))}catch{}}
globalThis.BallZGolfMotionDiagnostics=()=>({events:golfEvents.slice(),recovering:!!golfHold,rejected:golfRejected,lastValidAgeMs:Math.round(performance.now()-golfLastSample)});
function golfCommittedRelease(){return golfState==='toss'&&golfToss?.state==='spent'&&golfToss.result||golfState==='floor'&&(golfSpaceRoll?.state==='spent'&&golfSpaceRoll.result||!golfSpaceRoll&&golfRoll.state==='done');}
function golfHealthActive(){return golfPhysical&&golfConnected&&!golfPause&&!golfMenuMode&&!['lobby','finished','rolling'].includes(golfState)&&!golfCommittedRelease();}
function golfBreakInput(){
 golfPauseGesture?.reset();golfPauseLast=0;
 // Clearing an unfinished classifier cannot invent a launch. Keep the
 // existing aim, power, shot count, and virtual ball position untouched.
 if(golfSpaceRetrieve){golfToss?.recoverFromGap();golfRetrieveGate?.reset();golfSpaceQuiet=0;}
 else if(golfState==='toss'&&golfToss?.state!=='spent')golfToss?.arm();
 else if(golfState==='floor'&&!golfCommittedRelease())golfResetRoll();
 if(golfDialSettling)golfDialQuiet=0;
}
function golfStartHold(now,cause){
 if(golfHold)return;
 golfHold={cause,since:golfLastSample,goodAt:null,seconds:0,low:0,motion:golfMotion.enabled};
 golfMotion.stop();golfBreakInput();golfLog('hold',cause,{gapMs:Math.round(now-golfLastSample)});
}
function golfHealth(now){
 if(!golfHealthActive())return true;
 const age=now-golfLastSample;
 if(age>=GOLF_RECOVERY.hardMs){
  golfSuspend('Signal paused. Hold the ball still, then resume.',golfHold?.cause||'stale');return false;
 }
 if(age>=GOLF_RECOVERY.holdMs)golfStartHold(now,'stale');
 return true;
}
function golfMotionGood(a,g,dt,orientation){
 const finite=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
 return finite(a,3)&&finite(g,3)&&Number.isFinite(dt)&&dt>0&&dt<=.05&&
  (orientation==null||finite(orientation,4)&&Math.abs(Math.hypot(...orientation)-1)<=.06);
}
let golfPauseGesture=null,golfPauseLast=0,golfMenuBridge=null;
function golfSample(a,g,dt,orientation=typeof q==='undefined'?null:q){if(page!=='golf'||!golfPhysical||!golfConnected||golfState==='lobby'||document.hidden)return;
 const now=performance.now();
 const good=golfMotionGood(a,g,dt,orientation);
 if(!good){
  if(golfHealthActive()){golfRejected++;golfStartHold(now,'invalid');golfHold.goodAt=null;golfHold.seconds=0;golfHold.low=0;golfHealth(now);}
  else {golfMenuBridge?.stop();golfPauseGesture?.reset();if(golfPause)golfResumeReadyAt=0;if(golfState==='rolling'){golfBreakInput();golfRearmAfterShot=true;}if(golfMotion.enabled){golfMotion.stop();if(golfState==='rolling'||golfMenuMode)golfMotion.start();}}
  return;
 }
 if(golfHealthActive()){
  if(!golfHealth(now))return;
  if(golfHold){
   const h=golfHold;golfLastSample=now;
   const m=Math.hypot(...a)/9.81;
   h.low=m<.35?h.low+dt:0;
   if(h.low>=.12&&!golfSpaceRetrieve&&!golfDialPhase()&&['aim','power','hole'].includes(golfState)){golfSuspend('Keep the ball in your hands. Resume when ready.','flight');return;}
   if(!(m>.82&&m<1.18&&Math.hypot(...g)<.85)){h.goodAt=null;h.seconds=0;return;}
   if(h.goodAt===null)h.goodAt=now;h.seconds+=dt;
   if(now-h.goodAt<GOLF_RECOVERY.freshMs||h.seconds<GOLF_RECOVERY.freshSeconds)return;
   golfHold=null;if(h.motion&&!golfDialSettling&&!golfSpaceRetrieve)golfMotion.start();
   golfTapReadyAt=Math.max(golfTapReadyAt,now+350);
   golfLog('recovered',h.cause,{gapMs:Math.round(now-h.since),rejected:golfRejected});
   return;
  }
 }else if(golfState==='rolling'&&now-golfLastSample>GOLF_RECOVERY.holdMs){
  const was=golfMotion.enabled;golfMotion.stop();golfBreakInput();if(was&&!golfSpaceRetrieve)golfMotion.start();
 }
 if(golfMenuMode&&golfConnected&&!golfMotion.enabled)golfMotion.start();
 const pauseActive=golfConnected&&!golfPause&&!golfMenuMode&&golfState!=='finished';
 golfMotion.setGameplayPause(pauseActive);
 if(pauseActive){
  golfPauseGesture??=new BallZMenuMotion.BluePauseGesture(ImpactDetector);
  if(now-golfPauseLast>250)golfPauseGesture.reset();
  golfPauseLast=now;
  if(golfPauseGesture.push(a,g,dt)?.pause){golfMotion.setGameplayPause(false);golfMotion.start();golfOpenMenu('double-blue');return;}
 }else{golfPauseGesture?.reset();golfPauseLast=0;}
 if(golfState==='finished'){
  if(!golfConnected)return;
  if(!golfMotion.enabled||now-golfLastSample>250){golfMotion.start();golfCooldown=now+1100;golfTapReadyAt=golfCooldown;}
 }
 if(golfPause){
  if(!golfConnected)return;
  // Arm only with fresh samples. Drain during the settling period; stale
  // shot taps, shakes, twists and flights cannot resume the game.
  if(!golfMotion.enabled||now-golfLastSample>250){golfMotion.start();golfResumeReadyAt=now+700;}
  golfLastSample=now;golfMotion.push(a,g,dt);return;
 }
 const gap=now-golfLastSample;golfLastSample=now;
 const menuKey=golfMenuMode?'menu:'+golfMenuMode:golfState==='finished'?'results':'';
 if(menuKey&&typeof ShakeDetector==='function'&&typeof ImpactDetector==='function'&&globalThis.BallZMenuMotion?.MenuChoiceBridge){
  golfMenuBridge??=new BallZMenuMotion.MenuChoiceBridge(golfMotion,BallZInternet.MotionInput,ImpactDetector,ShakeDetector);
  if(gap>250)golfMenuBridge.stop();
  const up=orientation?orientation.length===4?[2*(orientation[1]*orientation[2]+orientation[0]*orientation[3]),1-2*(orientation[1]**2+orientation[3]**2),2*(orientation[2]*orientation[3]-orientation[0]*orientation[1])]:[0,1,0]:[0,1,0];
  golfMenuBridge.push(menuKey,a,g,dt,up);return;
 }
 golfMenuBridge?.stop();
 if(golfSpaceRetrieve){
  if(golfToss){
   if(gap>250)golfToss.recoverFromGap();golfToss.push(a,g,orientation,dt);
   if(!golfMenuMode&&['aim','hole'].includes(golfState)&&golfToss.recovered){golfStopSpaceRetrieve();golfInputReady();golfRender();}
   return;
  }
  if(golfTilt()&&golfRetrieveGate){
   if(gap>900||golfMenuMode){golfRetrieveGate.reset();return;}
   golfRetrieveGate.push(a,g,orientation,dt);
   const complete=golfState==='aim'&&(golfHybrid()&&golfShort()?golfRetrieveGate.canContinueDial:golfRetrieveGate.state==='ready')||golfState==='hole'&&golfRetrieveGate.canContinueHole;
   if(complete){golfStopSpaceRetrieve();golfInputReady();golfRender();}
   return;
  }
  // Once launched, a cushion stop, pickup or other physical motion cannot change the virtual shot.
  if(golfState==='rolling'||golfMenuMode||gap>900){golfSpaceQuiet=0;return;}
  if(['aim','hole'].includes(golfState)){
   const an=Math.hypot(...a)/9.81,still=an>.85&&an<1.15&&Math.hypot(...g)<.55;
   golfSpaceQuiet=still?golfSpaceQuiet+dt:0;
   if(golfSpaceQuiet>=.6){golfStopSpaceRetrieve();golfMotion.start();golfCooldown=now+350;golfTapReadyAt=now+500;golfRender();}
  }
  return;
 }
 if(golfState==='toss'&&!golfMenuMode){
  if(gap>250&&golfToss.state!=='spent'){golfToss.arm();golfMotion.stop();}golfToss.push(a,g,orientation,dt);
  // Let short tap impulses reach the normal navigation detector; as
  // soon as a toss has sustained push or low-g evidence, clear all gestures.
  const tossing=golfToss.state==='spent'||Math.hypot(...a)<4.4||golfToss.state==='motion'&&golfToss.pushTime>=.030;
  if(tossing){if(golfMotion.enabled)golfMotion.stop();}
  else if(golfToss.state==='ready'){if(!golfMotion.enabled)golfMotion.start();golfMotion.push(a,g,dt);}
  else if(golfMotion.enabled)golfMotion.push(a,g,dt);
  return;
 }
 if(golfState==='floor'){
  if(golfTilt()&&golfMotion.enabled)golfMotion.push(a,g,dt);
  if(!golfMenuMode){if(golfSpaceRoll){if(golfSpaceRoll.state!=='spent'&&gap>900)golfSpaceRoll.reject('Motion signal interrupted');else golfSpaceRoll.push(a,g,orientation,dt);}else golfRoll.push(a,g,dt);}
  return;
 }
 if(golfDialPhase()){
  // Pickup or an incidental low-g burst is a controller handoff, not
  // a Bluetooth disconnect. Suppress pending gestures and rearm in place.
  if(!golfMotion.enabled&&!golfDialSettling)golfBeginDialSettle();
  if(golfDialSettling){
   golfDialQuiet=gap<=900&&golfDialPose(a,g)?golfDialQuiet+dt:0;
   if(golfDialQuiet>=.30)golfEndDialSettle();
   return;
  }
  golfMotion.push(a,g,dt,'pole');
  if(!golfMotion.enabled)golfBeginDialSettle();
  return;
 }
 if(golfMotion.enabled){
  golfMotion.push(a,g,dt,['aim','power'].includes(golfState)?'pole':false);
  // MotionInput disables itself on sustained low-g or invalid data.
  // Legacy handheld and menu input must not remain silently disarmed.
  if(!golfMotion.enabled&&golfState!=='finished'){if(golfState==='rolling'){golfLog('deferred','flight');golfBreakInput();golfRearmAfterShot=true;}else golfSuspend('Keep the ball in your hands. Resume when ready.','flight');}
 }}
function golfFrame(now){if(page!=='golf'||golfState==='lobby')return;const dt=golfLastFrame?Math.min(.09,(now-golfLastFrame)/1000):0;golfLastFrame=now;
 if(!golfPause&&!golfMenuMode)golfRecoverAudio(now);
 if(golfBall&&golfCourse&&!golfPause&&!golfMenuMode&&!document.hidden&&golfState!=='finished')golfFoley('idle',golfCourse,golfBall,{angle:golfAim});
 if((golfTilt()||golfToss)&&golfSpaceRetrieve&&!golfPause&&!golfMenuMode&&['aim','hole'].includes(golfState)){gt('golfInstruction',golfRetrievePrompt());golfTopCoach();}
 if(golfPhysical&&!golfConnected&&!golfPause&&!golfMenuMode&&!['rolling','finished','lobby'].includes(golfState)&&!golfCommittedRelease()){golfSuspend('Ball disconnected. Connect to continue.','connection');return;}
 if(!golfHealth(now)||golfHold)return;
 if(golfState==='toss'&&!golfPause&&!golfMenuMode){
  golfRollDraw();
  if(golfToss.state==='spent'&&golfToss.result){golfPower=BallZPuttMotion.motionPower(golfToss.result.power,golfShotBand());golfSpaceRetrieve=true;golfLaunch();}
  else if(golfMotion.enabled){const signal=golfMotion.drain();if(golfToss.state!=='motion'&&now>=golfCooldown&&signal.events.some(e=>e.type==='pause')){golfOpenMenu('double-blue');return;}if(golfToss.state!=='motion'&&now>=golfTapReadyAt&&signal.events.some(e=>e.type==='tap'&&e.color==='red')){golfRedAction();return;}}
 }
 if(golfState==='floor'&&!golfPause&&!golfMenuMode){
  golfRollDraw();
  if(golfTilt()&&golfMotion.enabled){
   const signal=golfMotion.drain();
   if(golfSpaceRoll.state!=='motion'&&golfSpaceRoll.state!=='spent'&&(!golfHybrid()||golfSpaceRoll.state!=='ready')&&golfSpaceRoll.latest?.tilt>.70&&now>=golfCooldown&&signal.events.some(e=>e.type==='pause')){golfOpenMenu('double-blue');return;}
  }
  if(golfSpaceRoll){
   if(golfSpaceRoll.state==='spent'&&golfSpaceRoll.result){
    if(golfTilt())golfAim=golfSpaceRoll.result.angle;golfPower=golfHybrid()?BallZPuttMotion.motionPower(golfSpaceRoll.result.power,golfShotBand()):golfSpaceRoll.result.power;golfSpaceRetrieve=true;golfSpaceQuiet=0;golfRetrieveGate?.reset();golfLaunch();
   }else if(golfTilt()&&golfSpaceRoll.state==='ready'&&Math.abs(golfWrap(golfSpaceRoll.angle-golfAim))>.0015){
    golfAim=golfSpaceRoll.angle;golfUpdateControl();
   }else if(golfSpaceRoll.state==='rejected'){
    if(golfTilt()){const reason=golfSpaceRoll.reason;golfResetRoll();golfMessage(reason+' · Set Ball2 down and try again');golfRender();return;}
    golfState='aim';golfResetRoll();golfInputReady();golfMessage('Roll not counted · lock aim and try again');golfRender();return;
   }
  }else if(golfRoll.state==='done'){golfPower=golfRoll.result.power;golfMessage('Real roll · '+Math.round(golfRoll.result.turns*100)/100+' turns · '+golfPower+'% power');golfLaunch();}
  else if(golfRoll.state==='unsafe'){golfSuspend(golfRoll.label,'unsafe-motion');return;}
 }
 if(golfPhysical&&golfPause&&golfConnected&&!document.hidden&&golfMotion.enabled){
  if(now-golfLastSample>250){golfMotion.stop();golfResumeReadyAt=0;}
  else{const signal=golfMotion.drain();if(signal.events.some(e=>e.type==='flight'||e.type==='signalLost')){golfMotion.stop();golfResumeReadyAt=0;}
   else if(!golfMenuMode&&golfResumeReadyAt&&now>=golfResumeReadyAt&&signal.events.some(e=>e.type==='tap'&&(golfDirect?e.color==='blue':e.color==='groove'))){if(!golfDirect?.dispatch('golf-native','blue'))golfResume();return;}
  }
 }
 if(golfPhysical&&!golfPause&&golfMotion.enabled&&(golfState!=='toss'||!!golfMenuMode)&&(!golfTilt()||golfState!=='floor'||!!golfMenuMode)){if(now-golfLastSample>=GOLF_RECOVERY.hardMs){if(['finished','rolling'].includes(golfState)||golfMenuMode){if(golfState==='rolling')golfRearmAfterShot=true;golfMotion.stop();}else if(!golfHealth(now))return;}else{const signal=golfMotion.drain();if(golfIntroAt&&(Math.abs(signal.rawTwist)>.001||signal.events.some(e=>e.type==='tap'||e.type==='shake')))golfSkipIntro(true);if(signal.events.some(e=>e.type==='flight'||e.type==='signalLost')){if(golfState==='finished')golfMotion.stop();else if(golfDialPhase())golfBeginDialSettle();else if(golfState==='rolling'){golfLog('deferred','flight');golfBreakInput();golfRearmAfterShot=true;}else golfSuspend('Keep the ball in your hands. Resume when ready.','flight');}
 else if(now>=golfCooldown||signal.events.some(e=>e.gesture==='toss')){const tap=now>=golfTapReadyAt&&signal.events.find(e=>e.type==='tap');if(golfMenuMode){if(golfMenuMode==='overview'){if(tap?.color==='groove'||signal.events.some(e=>e.type==='shake'))golfInspectExit();}else if(signal.events.some(e=>e.type==='shake')){if(golfDirect?.cancel('golf-native'))return;if(golfMenuMode==='menu')golfCloseMenu();else golfOpenMenu();}else if(tap){if(golfDirect?.dispatch('golf-native',tap.color))return;if(tap.color==='groove'){const b=$(golfMenuKeys()[golfMenuFocus]);golfDirect?.select?.(b,undefined,'golf-native')??b.click();}else if(tap.color==='blue'||tap.color==='red'){globalThis.BallZConsoleTone?.(tap.color==='red'?'right':'left');golfMenuFocusAt(golfMenuFocus+(tap.color==='red'?1:-1));}}}
 else if(golfState==='finished'){if(signal.events.some(e=>e.type==='shake')){if(golfDirect?.cancel('golf-native'))return;golfReset();return;}if(tap&&golfDirect?.dispatch('golf-native',tap.color))return;if(tap?.color==='blue')golfReplay();else if(tap?.color==='red')golfReset();else if(tap?.color==='groove')globalThis.PuttExperience?.continueRound?.();}
 else if(signal.events.some(e=>e.type==='pause'))golfOpenMenu('double-blue');
 else if(tap?.color==='groove'||tap?.color==='blue'&&!golfHybrid()&&!golfSeated)golfBlueAction();else if(tap?.color==='red')golfRedAction();
 else if(golfState==='aim'||golfState==='power'){const sign=BallZInternet.safeGet('ballz-price-prefs-v1')?.reverse?-1:1;if(golfHybrid()&&golfState==='aim'&&golfAimFilter){const prior=golfAim;golfAim=golfAimFilter.advance(signal.rawTwist*Math.PI*2*sign*(golfShort()?.16:.48)*GOLF_TWIST_SCALE,dt,golfShort());if(Math.abs(golfWrap(golfAim-prior))>.00005)golfUpdateControl();}
 else if(Math.abs(signal.rawTwist)>.00005){if(golfState==='aim'){golfAim+=signal.rawTwist*Math.PI*2*sign*golfAngleGain()*GOLF_TWIST_SCALE;golfAim=Math.atan2(Math.sin(golfAim),Math.cos(golfAim));}else golfPower=G.limit(golfPower+signal.rawTwist*105*sign*golfPowerGain()*GOLF_TWIST_SCALE*(golfHybrid()?.60:1),4,100);if(now>=golfPulseUntil&&Math.abs(signal.rawTwist)>.001)golfPulse('adjust');golfUpdateControl();}}}}}
 if((golfCourse?.clover||golfCourse?.surface)&&golfBall&&!golfPause&&!golfMenuMode&&!document.hidden&&['aim','power','floor','toss'].includes(golfState)){
 const prior=golfBall.clock||0;golfBall.clock=prior+Math.max(0,dt);if(golfWorldFailed&&now-golfLastMap>=85)golfDirty=true;
 // The preview describes the release time of a moving obstacle, not a guaranteed path.
}
 if(golfState==='rolling'&&!golfPause&&!golfMenuMode){const {rim,boosted,looped,banks,_lip:lip,_ride:ride,routeFeature:route,vx,vy}=golfBall,res=G.tick(golfBall,golfCourse,dt);
 golfFoley('tick',golfCourse,golfBall,{banks,lip,ride,route,vx,vy,incoming:Math.hypot(vx,vy),result:res,shots:golfShots,angle:golfAim});globalThis.PuttExperience?.sample(now,res,dt);
 if(!rim&&golfBall.rim){golfLastOutcome='lip';golfMessage('Lipped out! Try a softer touch.');}
 else if(!looped&&golfBall.looped){golfMessage('Loop cleared!');golfAudio.cue('success')}
 else if(!boosted&&golfBall.boosted){golfMessage('Speed boost!');golfAudio.cue('fine')}
 golfTrail.push({x:golfBall.x,y:golfBall.y});if(golfTrail.length>16)golfTrail.shift();golfDirty=true;if(res==='hole')golfHoled();else if(res==='water'){golfLastOutcome='water';golfBall={...golfPrev,vx:0,vy:0};golfShots++;golfState='aim';golfTarget();if(golfHybrid()&&!golfSpaceRetrieve)golfInputReady();golfTrail=[];golfMessage('Water hazard · +1 stroke');if(!globalThis.PuttSound||!golfAudio.ctx)golfAudio.cue('miss');golfCooldown=now+850;golfRender();golfSaveRound();}else if(res==='stop'){if(golfCourse.sand.some(w=>((golfBall.x-w.x)/w.rx)**2+((golfBall.y-w.y)/w.ry)**2<=1)){golfLastOutcome='sand';golfMessage('In the sand · add a little power');}else if(!golfBall.upper&&golfRange()<Math.max(28,(golfCourse.cupRadius||10)*2.4)&&!golfBall.rim){golfMessage('Almost in · gentle touch');golfFoley('near',golfCourse,golfBall);}golfState='aim';golfTarget();if(golfHybrid()&&!golfSpaceRetrieve)golfInputReady();golfTrail=[];golfCooldown=now+500;golfRender();golfSaveRound();}}
 if(golfPhysical&&!golfConnected&&!golfPause&&!golfMenuMode&&!['rolling','finished','lobby'].includes(golfState)&&!golfCommittedRelease()){golfSuspend('Ball disconnected. Connect to continue.','connection');return;}
 if(golfRearmAfterShot&&golfState!=='rolling'&&!golfPause&&!golfMenuMode&&golfConnected){golfRearmAfterShot=false;if(!golfSpaceRetrieve&&!['finished','lobby'].includes(golfState))golfInputReady();}
 if(golfIntroAt&&(golfIntroPresented||golfWorldFailed)&&now-golfIntroAt>=golfIntroDuration())golfSkipIntro();
 $('golfPlay').dataset.intro=String(!!golfIntroAt&&!golfPause&&(golfState==='aim'||golfState==='floor'&&golfTilt()));
 if(golfPulseUntil&&now>golfPulseUntil){golfPulseUntil=0;$('golfPlay').dataset.shotPulse='';}
 if(golfToastUntil&&now>golfToastUntil){$('golfToast').hidden=true;golfToastUntil=0;}
 if(golfDirty)golfPausedDrawUntil=now+1000;
 const staticView=golfPause||!!golfMenuMode&&golfMenuMode!=='overview';
 if(!document.hidden&&!golfLoading&&!['finished','lobby'].includes(golfState)&&(golfDirty||(!golfWorldFailed&&now-golfDrawAt>=26&&(!staticView||now<golfPausedDrawUntil)))){golfDraw();golfDrawAt=now;golfDirty=false;}
}
if(globalThis.PuttRoundSave)$('golfResumeRound').onclick=golfRestoreRound;window.addEventListener('pagehide',()=>golfSaveRound());
$('golfStartBall').onclick=()=>golfRequestStart(true);$('golfStartDemo').onclick=()=>{if(!golfConnected&&!$('golfStartDemo').hidden)golfRequestStart(false)};$('golfConnect').onclick=()=>$('connect').click();$('golfSound').onclick=golfMute;golfSoundLabel();$('golfPractice').onchange=$('golfLength').onchange=$('golfDifficulty').onchange=()=>{golfBestLabel();if(page==='golf'&&golfState==='lobby')golfLobbyDraw();};golfBestLabel();
$('golfBlue').onclick=golfBlueAction;$('golfRed').onclick=golfRedAction;$('golfNext').onclick=golfNextHole;$('golfResume').onclick=golfResume;$('golfReplay').onclick=()=>golfReplay();$('golfSetupBtn').onclick=golfReset;
$('golfAim').oninput=()=>{if(golfAllowed()&&golfState==='aim'){golfAim=Number($('golfAim').value)*Math.PI/180;golfUpdateControl()}};
$('golfPower').oninput=()=>{if(golfAllowed()&&golfState==='power'){golfPower=Number($('golfPower').value);golfUpdateControl()}};
$('golfBoard').addEventListener('pointerdown',e=>{if(!golfAllowed()||golfState!=='aim'||golfPhysical)return;const r=$('golfBoard').getBoundingClientRect(),px=(e.clientX-r.left)*640/r.width,py=(e.clientY-r.top)*420/r.height;if(px<0||py<0||px>640||py>420)return;const p={x:px,y:py};golfAim=Math.atan2(p.y-golfBall.y,p.x-golfBall.x);golfUpdateControl()});
$('golfRollArm').onclick=golfArmFloor;$('golfRollCancel').onclick=golfCancelFloor;$('golfMenuBtn').onclick=golfOpenMenu;if($('golfMenuArcade'))$('golfMenuArcade').onclick=()=>showPage('home');$('golfContinue').onclick=()=>golfCloseMenu();$('golfInspect').onclick=golfInspect;$('golfRestart').onclick=()=>golfAsk('restart');$('golfEnd').onclick=()=>golfAsk('end');$('golfConfirm').onclick=golfConfirm;$('golfCancel').onclick=golfOpenMenu;
window.addEventListener('keydown',e=>{if(page!=='golf'||['INPUT','SELECT','BUTTON'].includes(e.target?.tagName)||e.repeat)return;if(e.key==='Escape'){if(golfMenuMode==='menu'||golfMenuMode==='overview')golfCloseMenu();else golfOpenMenu();return}if(!golfAllowed()||golfPhysical)return;if(e.key==='Enter'||e.key===' '){e.preventDefault();golfBlueAction()}else if(e.key==='Backspace'&&golfState==='power'){e.preventDefault();golfRedAction()}else if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();const d=e.key==='ArrowRight'?1:-1;if(golfState==='aim')golfAim=golfWrap(golfAim+d*(golfFine?.25:2)*Math.PI/180);else if(golfState==='power')golfPower=G.limit(golfPower+d*(golfShort()?.5:2),4,100);golfUpdateControl()}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&page==='golf'){if(golfState==='finished'){golfFoley('off');golfAudio.setScene('off');golfMotion.stop()}else if(golfState!=='lobby')golfSuspend('Game paused while away. Resume whenever you’re ready.','tab-hidden')}else if(!document.hidden&&page==='golf'){if(golfState==='lobby')golfLobbyDraw();else if(golfState==='finished'&&golfPhysical&&golfConnected){golfMotion.start();golfLastSample=performance.now();golfCooldown=golfLastSample+1100;golfTapReadyAt=golfCooldown;}}});

$('golfViewport').addEventListener('golfassets',()=>{golfDirty=true;});$('golfHome3D').addEventListener('golfassets',()=>{if(page==='home')golfHomeDraw();});$('golfLobby3D').addEventListener('golfassets',()=>{if(page==='golf'&&golfState==='lobby')golfLobbyDraw();});$('golfCamera').onclick=golfCameraToggle;$('golfFull').onclick=golfFullscreen;$('golfGameSound').onclick=golfMute;$('golfGameMenu').onclick=golfOpenMenu;$('golfExit').onclick=()=>{golfSuspend('Game paused. Resume when ready.');showPage('home');};$('golfReconnect').onclick=()=>{if(document.fullscreenElement){document.exitFullscreen?.().catch(()=>{});} $('connect').click();};
window.addEventListener('resize',()=>{golfDirty=true;if(page==='golf'&&golfState==='lobby')golfLobbyDraw();if(page==='home')golfHomeDraw();});document.addEventListener('fullscreenchange',()=>{golfFullscreenLabel();golfDirty=true;});
const golfView=$('golfViewport');
golfView.addEventListener('pointerdown',e=>{if(e.isPrimary===false||!golfAllowed()||golfState!=='aim'||golfPhysical)return;golfPointer={id:e.pointerId,x:e.clientX,y:e.clientY,aim:golfAim,moved:false};try{golfView.setPointerCapture(e.pointerId)}catch{}});
golfView.addEventListener('pointermove',e=>{if(!golfPointer||golfPointer.id!==e.pointerId||!golfAllowed()||golfState!=='aim')return;const dx=e.clientX-golfPointer.x;if(Math.abs(dx)>4||Math.abs(e.clientY-golfPointer.y)>4)golfPointer.moved=true;if(golfPointer.moved){const radians=dx/Math.max(250,golfView.clientWidth)*Math.PI*1.8*golfAngleGain();golfAim=Math.atan2(Math.sin(golfPointer.aim-radians),Math.cos(golfPointer.aim-radians));golfUpdateControl();}});
golfView.addEventListener('pointerup',e=>{if(golfIntroAt&&performance.now()-golfIntroAt<golfIntroDuration()&&!golfPointer?.moved){golfSkipIntro(true);golfPointer=null;return;}if(!golfPointer||golfPointer.id!==e.pointerId)return;if(!golfPointer.moved&&golfAllowed()&&golfState==='aim'){const p=golfWorld?.pick(e.clientX,e.clientY);if(p&&G.dist(p,golfBall)>15){golfAim=Math.atan2(p.y-golfBall.y,p.x-golfBall.x);golfUpdateControl();}}golfPointer=null;});
golfView.addEventListener('pointercancel',()=>{golfPointer=null});

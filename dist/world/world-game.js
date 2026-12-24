/* Spin the World: a free world explorer. Lean Ball2 to fly anywhere, spin it
   like a top to turn (the globe from space, a 360 degree look around closer in),
   tap red and blue to zoom, tap green to visit a pin, shake to go back to space.
   One continuous flight: nothing coasts, lands or moves by itself. Motion arrives
   only through the shared BallZPlatform route adapter (console-controls/world-route.js).
   Satellite photos: Esri World Imagery. Mountains: AWS Terrain Tiles.
   Weather: Open-Meteo. All free, no keys. */
(()=>{
 'use strict';
 const $=id=>document.getElementById(id),root=$('world');
 const M=window.BallZWorldMotion,PLACES=window.BallZWorldPlaces,GEO=window.BallZWorldGeo;
 if(!root||!M||!PLACES||window.BallZWorld)return;
 const now=()=>performance.now();
 const text=(el,copy)=>{if(el&&el.textContent!==copy)el.textContent=copy;};
 const sound=kind=>{try{window.BallZConsoleTone?.(kind);}catch{}};
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 const ui={map:$('worldMap'),prompt:$('worldPrompt'),promptTitle:$('worldPromptTitle'),promptHint:$('worldPromptHint'),aim:$('worldAim'),visit:$('worldVisit'),
  card:$('worldCard'),emoji:$('worldEmoji'),name:$('worldName'),where:$('worldWhere'),time:$('worldTime'),weather:$('worldWeather'),weatherWords:$('worldWeatherWords'),day:$('worldDay'),fact:$('worldFact'),earth:$('worldEarth'),
  rail:$('worldRail'),zoomIn:$('worldZoomIn'),zoomOut:$('worldZoomOut'),space:$('worldSpace'),found:$('worldFound'),foundFlag:$('worldFoundFlag'),foundName:$('worldFoundName'),foundWhere:$('worldFoundWhere'),
  ballText:$('worldBallText'),connect:$('worldConnect'),note:$('worldNote')};

 // States: fly (the kid is flying), visiting (on the way to a pin), returning (on the way to space).
 const flyer=new M.Flyer({lat:20,lng:-40}),keys=new Set(),pins=new Map();
 let active=false,ready=window.BallZWorldEntry?.ready||false,state='fly',place=null,near=null,map=null,mapFailed=false,raf=0,last=0,hand=false,flight=0,flightTimer=0,clockTimer=0,nav=null,navRetryAt=0,
  roamZoom=null,foundTimer=0,lastSaid={key:'',at:-Infinity},said={},terrainOn=false,padNow=0,viewZoom=null;

 // ---------- Map ----------
 const STYLE={
  version:8,
  projection:{type:'globe'},
  sources:{
   satellite:{type:'raster',tiles:['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],tileSize:256,maxzoom:19,attribution:'Imagery © Esri, Maxar, Earthstar Geographics and the GIS User Community'},
   labels:{type:'raster',tiles:['https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'],tileSize:256,maxzoom:19},
   terrain:{type:'raster-dem',tiles:['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],encoding:'terrarium',tileSize:256,maxzoom:15,attribution:'Terrain: AWS Terrain Tiles (Mapzen)'}
  },
  layers:[
   {id:'space',type:'background',paint:{'background-color':'#06101f'}},
   {id:'satellite',type:'raster',source:'satellite',paint:{'raster-fade-duration':180}},
   {id:'labels',type:'raster',source:'labels',paint:{'raster-opacity':['interpolate',['linear'],['zoom'],1,.85,9,.75,14,.45],'raster-fade-duration':180}}
  ],
  sky:{'sky-color':'#5fb7ff','horizon-color':'#cde8ff','fog-color':'#bcdcff','sky-horizon-blend':.5,'horizon-fog-blend':.6,'fog-ground-blend':.4,'atmosphere-blend':['interpolate',['linear'],['zoom'],0,1,5,1,8,0]}
 };
 const size=()=>({w:root.clientWidth||innerWidth,h:root.clientHeight||innerHeight});
 // Map zoom draws the globe bigger away from the equator; from space it should
 // always look the same size, wherever you fly. `z` is the zoom the game thinks in.
 const sizeFix=(z,lat)=>Math.log2(Math.max(.2,Math.cos(lat*Math.PI/180)))*clamp(1-(z-globeZoom())/2,0,1);
 const readZoom=()=>{const raw=map.getZoom(),lat=map.getCenter().lat;let z=raw;for(let i=0;i<12;i++)z=raw-sizeFix(z,lat);return z;};
 const globeZoom=()=>{const {w,h}=size();return M.globeZoom(w,h-flyPad());};
 // Keep the middle of the view (where the kid is) above the words or the place card.
 const pad=bottom=>({top:0,left:0,right:0,bottom:Math.round(bottom)});
 const flyPad=()=>clamp(size().h*.2,96,210);
 const cardPad=()=>{const {w,h}=size();return w<=650?h*.46:Math.min(h*.4,340);};
 function makeMap(){
  if(map||mapFailed)return map;
  if(!window.maplibregl){mapFailed=true;showNote('The globe could not load. Check the internet connection.');return null;}
  try{
   map=new maplibregl.Map({container:ui.map,style:STYLE,center:[flyer.lng,flyer.lat],zoom:globeZoom()+sizeFix(globeZoom(),flyer.lat),maxPitch:80,attributionControl:{compact:true},fadeDuration:150,dragRotate:true,touchPitch:true,doubleClickZoom:false,keyboard:false,boxZoom:false});
   // Mouse wheel and pinch zoom around the middle of the screen, so the spot you are on stays put.
   try{map.scrollZoom.enable({around:'center'});map.touchZoomRotate.enable({around:'center'});}catch{}
   // The mouse or a finger can move the map too; flying carries on from there.
   for(const type of ['drag','zoom','rotate'])map.on(type+'start',e=>{if(e.originalEvent&&state==='fly')hand=true;});
   map.on('moveend',()=>{if(hand){hand=false;if(state==='fly')takeView();}});
   map.on('error',()=>{}); // A missing tile is never worth a console flood.
   addPins();
   map.on('webglcontextlost',()=>showNote('The globe paused. Reload the page to see it again.'));
  }catch(error){map=null;mapFailed=true;showNote('This browser can’t show the 3D globe.');window.console?.warn?.('Spin the World map',error);}
  return map;
 }
 function showNote(copy){text(ui.note,copy);ui.note.hidden=!copy;}
 function setTerrain(on){
  if(!map)return;terrainOn=!!on;
  try{if(on&&!map.getTerrain())map.setTerrain({source:'terrain',exaggeration:1.35});else if(!on&&map.getTerrain())map.setTerrain(null);}catch{}
 }
 // One camera move at a time. `done` runs once, even if the map is missing
 // or the move is interrupted, so the game can never get stuck mid-flight.
 function fly(options,done){
  const token=++flight;clearTimeout(flightTimer);
  const finish=()=>{if(token!==flight)return;clearTimeout(flightTimer);flight++;done?.();};
  if(!map){flightTimer=setTimeout(finish,350);return;}
  map.once('moveend',finish);
  flightTimer=setTimeout(finish,(options.duration||1000)+900);
  try{map.flyTo({...options,essential:true});}catch{finish();}
 }
 function cancelFlight(){flight++;clearTimeout(flightTimer);try{map?.stop();}catch{}}

 // ---------- Pins ----------
 // Every famous place stands on the globe the whole time. Nothing opens by itself.
 function addPins(){
  if(!maplibregl.Marker)return;
  for(const p of PLACES.places){
   const el=document.createElement('button');el.type='button';el.className='world-pin';el.setAttribute('aria-label','Visit '+p.name);
   const icon=document.createElement('span'),name=document.createElement('b');icon.textContent=p.emoji;name.textContent=p.name;el.append(icon,name);
   el.addEventListener('click',e=>{e.stopPropagation();el.blur();visit(p);});
   try{pins.set(p.id,{el,marker:new maplibregl.Marker({element:el,anchor:'bottom',opacityWhenCovered:'0'}).setLngLat([p.lng,p.lat]).addTo(map)});}catch{}
  }
 }
 function setNear(p){
  if(p===near)return;
  if(near)pins.get(near.id)?.el.classList.remove('is-near');
  near=p;if(p)pins.get(p.id)?.el.classList.add('is-near');
  ui.aim.classList.toggle('is-near',!!p);
  if(p){sound('move');if(ready&&(said.visit||0)<2){said.visit=(said.visit||0)+1;say('Tap green to visit!',1);}}
 }
 function findNear(){
  if(state!=='fly'){setNear(null);return;}
  const z=viewZoom??globeZoom(),r=M.pinRadius(z,size().w),p=PLACES.nearest(flyer.lat,flyer.lng),d=PLACES.distance(flyer.lat,flyer.lng,p.lat,p.lng);
  // A little stickiness, so a pin on the edge does not flicker.
  setNear(p!==place&&d<=(p===near?r*1.2:r)?p:null);
 }

 // ---------- Screens ----------
 function setState(next){state=next;root.dataset.worldState=next;}
 function paintPrompt(){
  ui.prompt.hidden=state!=='fly'||!!place;if(ui.prompt.hidden)return;
  const space=!zoomed();
  text(ui.promptTitle,near?near.name:'Fly anywhere!');
  text(ui.promptHint,near?(ready?'Tap green to visit':'Press Space to visit'):ready?(space?'Lean to fly · Spin to turn the world':'Lean to fly · Spin to look around'):'Drag, or use the arrow keys');
  ui.visit.hidden=!near;root.dataset.worldNear=near?'true':'false';
 }
 function takeView(){
  if(!map)return;const c=map.getCenter();flyer.place(c.lat,c.lng,map.getBearing());setRoamZoom(readZoom());viewZoom=roamZoom;hideFound();
 }
 // `known`: the flight already knows where it is; do not ask the map mid-animation.
 function enterFly(known=false){
  cancelFlight();setState('fly');hand=false;padNow=map?.getPadding?.().bottom||0;
  if(map&&!known)takeView();else setRoamZoom(roamZoom??globeZoom());
  startNav();
 }
 function closePlace(){if(!place)return;place=null;ui.card.hidden=true;}

 // ---------- Zoom ----------
 function setRoamZoom(z){const gz=globeZoom();roamZoom=clamp(Number.isFinite(z)?z:gz,gz,M.ZOOM.max);paintZoom();}
 function zoomed(){return roamZoom!=null&&M.zoomLevel(roamZoom,globeZoom())!=='space';}
 function zoomStep(dir){
  if(state!=='fly')return;
  const gz=globeZoom(),before=roamZoom??gz,next=M.nextZoom(before,dir,gz);
  if(next===before){sound('back');return;}
  sound('move');setRoamZoom(next);hideFound();lessonDone('zoom');
  // Closer in, the same spin looks around instead of turning the globe.
  if(dir>0&&ready&&!said.look&&zoomed()){said.look=true;say('Twist the ball to look around.',2);}
  if(dir>0&&ready&&!said.shake&&next-gz>=5){said.shake=true;say('Shake to fly back to space!',1);}
 }
 // Kid-scale pitch: flat from space, tilted for 3D hills and cities up close.
 const roamPitch=z=>clamp((z-globeZoom()-7)*8,0,50);
 function paintZoom(){
  const level=M.zoomLevel(roamZoom??globeZoom(),globeZoom());root.dataset.worldZoom=level;
  for(const el of ui.rail?.querySelectorAll('[data-level]')||[])el.classList.toggle('is-on',el.dataset.level===level);
  if(ui.zoomOut)ui.zoomOut.disabled=level==='space';
  if(ui.zoomIn)ui.zoomIn.disabled=(roamZoom??0)>=M.ZOOM.max-.01;
 }
 // Shake (or toss, or the rocket button) from anywhere: fly back out to space.
 function toSpace(){
  if(!['fly','visiting'].includes(state))return;
  if(state==='fly'&&!zoomed()){hideFound();return;}
  // While flying, the flight knows the exact spot; a tilted 3D camera does not.
  const c=map&&state==='visiting'?map.getCenter():{lat:flyer.lat,lng:flyer.lng},dz=Math.max(0,(viewZoom??0)-globeZoom());
  setState('returning');sound('back');say('Back to space!',3);closePlace();setNear(null);hideFound();setTerrain(false);
  fly({center:[c.lng,c.lat],zoom:globeZoom()+sizeFix(globeZoom(),c.lat),pitch:0,bearing:0,padding:pad(flyPad()),duration:clamp(1300+dz*200,1300,3800),curve:1.4},()=>{flyer.place(c.lat,c.lng,0);setRoamZoom(globeZoom());viewZoom=roamZoom;enterFly(true);});
 }
 function say(words,priority=2){if(!words)return;try{window.BallZVoice?.speak?.(words,{channel:'world',priority,replace:true,maxAge:priority>=3?3200:5200,valid:()=>active});}catch{}}
 function flagOf(r){return r?.cc?PLACES.flag(r.cc):'';}
 function hideFound(){clearTimeout(foundTimer);if(ui.found)ui.found.hidden=true;}
 // Whenever the kid stops, name what is under the ring: a country, a sea or an
 // ocean. It never moves the view and never asks for anything.
 function nameSpot(){
  if(place||near)return;
  const r=GEO?.locate(flyer.lat,flyer.lng);if(!r)return;
  if(r.say===lastSaid.key&&now()-lastSaid.at<45000)return;
  lastSaid={key:r.say,at:now()};
  text(ui.foundFlag,flagOf(r)||r.emoji||'📍');text(ui.foundName,r.name);text(ui.foundWhere,r.label);
  ui.found.hidden=false;ui.found.classList.remove('world-rise-top');void ui.found.offsetWidth;ui.found.classList.add('world-rise-top');clearTimeout(foundTimer);foundTimer=setTimeout(hideFound,4200);
  sound('confirm');say('You found '+r.say+'!',2);
 }

 // ---------- Visiting a pin ----------
 function visit(p=near){
  if(!p||state!=='fly')return;
  place=p;place.weather=null;setNear(null);hideFound();setState('visiting');sound('confirm');lessonDone('fly');
  lastSaid={key:PLACES.spoken(p),at:now()};say('You found '+PLACES.spoken(p)+'!',3);
  setTerrain(true);
  const dz=Math.abs(p.view.zoom-(viewZoom??0));
  fly({center:[p.lng,p.lat],zoom:p.view.zoom,pitch:p.view.pitch,bearing:p.view.bearing,padding:pad(cardPad()),duration:clamp(1600+dz*260,1600,5200),curve:1.5},()=>{
   if(state!=='visiting')return;
   flyer.place(p.lat,p.lng,p.view.bearing);setRoamZoom(p.view.zoom);viewZoom=p.view.zoom;
   cancelFlight();setState('fly');padNow=cardPad();sound('success');showCard();startNav();
  });
 }
 function showCard(){
  if(!place)return;
  text(ui.emoji,place.emoji);text(ui.name,place.name);text(ui.where,(PLACES.flag(place.cc)+' '+place.where).trim());text(ui.fact,place.fact);
  ui.earth.href=M.googleEarthUrl(place);paintClock();paintWeather(place);
  ui.card.hidden=false;ui.card.classList.remove('world-rise');void ui.card.offsetWidth;ui.card.classList.add('world-rise');
 }
 // Fly off, or zoom well out, and the card is gone. No button needed.
 function checkPlace(){
  if(!place||state!=='fly')return;
  const z=viewZoom??roamZoom;
  if(PLACES.distance(flyer.lat,flyer.lng,place.lat,place.lng)>M.viewSpan(z,size().w)*.12||z<place.view.zoom-3)closePlace();
 }

 // ---------- Live place info ----------
 const locale=()=>navigator.language||'en-US';
 const fahrenheit=()=>/^en-(US|LR)|^en$/i.test(locale())||locale()==='en-US';
 function localTime(p){try{return new Intl.DateTimeFormat(locale(),{hour:'numeric',minute:'2-digit',timeZone:p.tz}).format(new Date());}catch{return '—';}}
 function localHour(p){try{return Number(new Intl.DateTimeFormat('en-US',{hour:'numeric',hourCycle:'h23',timeZone:p.tz}).format(new Date()));}catch{return 12;}}
 function paintClock(){
  if(!place)return;text(ui.time,localTime(place));
  if(!place.weather){const h=localHour(place),day=h>=7&&h<19;text(ui.day,day?'☀️ Daytime':'🌙 Nighttime');}
 }
 const weatherCache=new Map();
 async function paintWeather(p){
  text(ui.weather,'…');text(ui.weatherWords,'');
  const unit=fahrenheit()?'fahrenheit':'celsius',key=p.id+':'+unit,cached=weatherCache.get(key);
  let data=cached&&Date.now()-cached.at<15*60e3?cached.data:null;
  if(!data){
   try{
    const url='https://api.open-meteo.com/v1/forecast?latitude='+p.lat+'&longitude='+p.lng+'&current=temperature_2m,weather_code,is_day&temperature_unit='+unit+'&timezone=auto';
    const ctrl=typeof AbortController==='function'?new AbortController():null,timer=setTimeout(()=>ctrl?.abort(),6000);
    const res=await fetch(url,{signal:ctrl?.signal});clearTimeout(timer);
    if(!res.ok)throw new Error('weather '+res.status);
    const json=await res.json(),c=json?.current;
    if(!c||!Number.isFinite(c.temperature_2m))throw new Error('weather data');
    data={temp:Math.round(c.temperature_2m),code:c.weather_code,isDay:c.is_day!==0};weatherCache.set(key,{at:Date.now(),data});
   }catch{data=null;}
  }
  if(place!==p)return;
  if(!data){text(ui.weather,'—');text(ui.weatherWords,'Not available');place.weather=null;paintClock();return;}
  place.weather=data;
  const [icon,words]=M.weatherWords(data.code,data.isDay);
  text(ui.weather,icon+' '+data.temp+'°'+(unit==='fahrenheit'?'F':'C'));text(ui.weatherWords,words);
  text(ui.day,data.isDay?'☀️ Daytime':'🌙 Nighttime');
 }

 // ---------- Taps, toss and shake ----------
 function makeNav(){
  if(nav)return nav;
  const MM=window.BallZMenuMotion,I=window.BallZInternet;
  if(!MM?.ButtonNavigation||!I?.MotionInput||typeof ImpactDetector!=='function'||typeof ShakeDetector!=='function')return null;
  try{nav=new MM.ButtonNavigation(new I.MotionInput({Impact:ImpactDetector,Shake:ShakeDetector}),ShakeDetector,{tossChoice:true});}catch{nav=null;}
  return nav;
 }
 function startNav(){if(!ready||!active)return;const n=makeNav();if(n){n.start();navRetryAt=0;}}
 function stopNav(){try{nav?.stop();}catch{}}
 function readNav(){
  if(!nav||!ready)return;
  const r=nav.frame();
  if(r.action==='fault'){navRetryAt=now()+300;return;}
  if(r.state==='off'){if(navRetryAt&&now()>=navRetryAt&&state==='fly')startNav();return;}
  const a=r.action;if(!a)return;
  // A hard spin is never read as a shake or a tap.
  if(a==='menu'||a==='back'){if(flyer.twistAge>.2)toSpace();return;}
  if(state!=='fly'||flyer.twistAge<.35)return;
  if(a==='right')zoomStep(1);else if(a==='left')zoomStep(-1);else if(a==='select'&&near)visit();
 }

 // ---------- Lessons ----------
 // With Ball2, three short cards teach the moves by doing them, once. A card
 // that is ignored for ten seconds steps aside, so nobody is ever stuck.
 const LESSONS=[
  {key:'fly',verb:'Lean to fly',line:'Blue left, red right',gesture:'tilt',tone:'go',say:'Lean the ball to fly!'},
  {key:'turn',verb:'Spin to turn',line:'Twist it like a top',gesture:'twist-only',tone:'spin',say:'Spin your ball like a top.'},
  {key:'zoom',verb:'Tap to zoom',line:'Red is in, blue is out',gesture:'tap-red',tone:'left',say:'Tap red to zoom in. Tap blue to zoom out.'}
 ],taught=new Set();
 let lesson=null,lessonKey='',lessonAt=0,leaned=0,turned=0;
 function lessonDone(key){taught.add(key);}
 function paintLesson(dt){
  if(!lesson&&window.BallZMoveCard?.lesson)lesson=window.BallZMoveCard.lesson({host:root,grey:ui.map,idleMs:60000});
  if(!active||!ready||state!=='fly'||place){lesson?.hide();lessonKey='';return;}
  if(flyer.speed>.12)leaned+=dt;turned+=Math.abs(flyer.rate)*dt;
  if(leaned>.7)lessonDone('fly');if(turned>70&&lessonKey!=='fly')lessonDone('turn');
  const next=LESSONS.find(l=>!taught.has(l.key));
  if(!next){lesson?.hide();lessonKey='';return;}
  if(next.key!==lessonKey){lessonKey=next.key;lessonAt=now();leaned=0;turned=0;say(next.say,2);}
  if(now()-lessonAt>10000){lessonDone(next.key);return;}
  lesson?.step(next.key,{...next,grey:next.key==='fly',moving:flyer.speed>.05});
 }

 // ---------- Frame loop ----------
 function frame(t){
  raf=active&&!document.hidden?requestAnimationFrame(frame):0;
  const dt=last?Math.min(.1,(t-last)/1000):0;last=t;if(!dt)return;
  if(state==='fly'){
   const gz=globeZoom();if(roamZoom==null||roamZoom<gz)setRoamZoom(roamZoom);
   if(!hand){
    const z=viewZoom??roamZoom,stopped=flyer.step(dt,M.viewSpan(z,size().w),!zoomed());
    if(flyer.speed>.05)hideFound();
    const k=1-Math.exp(-dt/.32),nz=Math.abs(roamZoom-z)<.002?roamZoom:z+(roamZoom-z)*k;viewZoom=nz;
    if(map){
     const space=!zoomed();padNow+=((place?cardPad():flyPad())-padNow)*k;
     if(space)flyer.bearing*=1-k;
     const pitch=map.getPitch(),want=place?place.view.pitch:roamPitch(nz),hills=nz-gz>=7.5;if(hills!==terrainOn)setTerrain(hills);
     map.jumpTo({center:[flyer.lng,flyer.lat],zoom:nz+sizeFix(nz,flyer.lat),pitch:pitch+(want-pitch)*k,bearing:flyer.bearing,padding:pad(padNow)});
    }
    checkPlace();findNear();
    if(stopped)nameSpot();
   }
  }
  paintAim();paintPrompt();paintLesson(dt);
  if(state!=='returning')readNav();
 }
 // The ring marks the exact middle of the flight and leans with the ball.
 function paintAim(){
  ui.aim.hidden=state!=='fly'||!!place;if(ui.aim.hidden)return;
  ui.aim.style.top='calc(50% - '+Math.round(padNow/2)+'px)';
  ui.aim.style.setProperty('--fly',flyer.speed.toFixed(3));ui.aim.style.setProperty('--dir',Math.atan2(flyer.vx,flyer.vy).toFixed(3)+'rad');
 }
 function startLoop(){if(!raf&&active&&!document.hidden){last=0;raf=requestAnimationFrame(frame);}}
 function stopLoop(){if(raf)cancelAnimationFrame(raf);raf=0;last=0;}

 // ---------- Connection chip ----------
 function paintBall(){
  root.dataset.worldBall=ready?'ready':'off';
  text(ui.ballText,ready?'Ball2 ready':'No ball');
  ui.connect.hidden=ready;
  window.BallZPlatform?.refreshRecovery?.();
 }
 if(ui.connect)window.BallZPlatform?.bindRecovery?.(ui.connect);

 // ---------- Buttons, keys ----------
 ui.visit.addEventListener('click',()=>visit());
 ui.zoomIn.addEventListener('click',()=>zoomStep(1));
 ui.zoomOut.addEventListener('click',()=>zoomStep(-1));
 ui.space.addEventListener('click',toSpace);
 // Hold the arrows to fly, A and D to turn.
 const HOLD=new Set(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','a','d']);
 const keyOf=e=>e.key.length===1?e.key.toLowerCase():e.key;
 function steerKeys(){const h=k=>keys.has(k)?1:0;flyer.steer(h('ArrowRight')-h('ArrowLeft'),h('ArrowUp')-h('ArrowDown'),(h('d')-h('a'))*80);}
 function dropKeys(){keys.clear();steerKeys();}
 document.addEventListener('keydown',e=>{
  if(!active||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.target?.closest?.('input,textarea,select,[contenteditable]'))return;
  const k=keyOf(e),press=e.target?.closest?.('button,a');
  if(HOLD.has(k)){e.preventDefault();keys.add(k);steerKeys();return;}
  if(k===' '||k==='Enter'){if(press)return;if(near){e.preventDefault();visit();}}
  else if(k==='Escape'){if(state==='visiting'||zoomed()){e.preventDefault();toSpace();}}
  else if(k==='+'||k==='='){e.preventDefault();zoomStep(1);}
  else if(k==='-'||k==='_'){e.preventDefault();zoomStep(-1);}
 });
 document.addEventListener('keyup',e=>{if(keys.delete(keyOf(e)))steerKeys();});
 addEventListener('blur',dropKeys);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){dropKeys();stopLoop();}else if(active)startLoop();});
 addEventListener('resize',()=>{if(active&&map)map.resize();});

 // ---------- Route hooks (called through console-controls/world-route.js) ----------
 window.BallZWorld={
  enter(previous,isReady){
   active=true;ready=!!isReady;said={};dropKeys();flyer.reset();
   const fresh=!map;makeMap();
   if(map){map.resize();if(fresh)map.once('load',()=>map.resize());}
   enterFly();if(place)showCard();
   paintBall();startLoop();clearInterval(clockTimer);clockTimer=setInterval(paintClock,15000);
  },
  leave(){
   active=false;lesson?.hide();lessonKey='';dropKeys();stopLoop();stopNav();clearInterval(clockTimer);hideFound();setNear(null);
   try{window.BallZVoice?.stop?.('world');}catch{}
   if(state!=='fly'){if(state==='visiting')closePlace();cancelFlight();setState('fly');}
  },
  suspend(){stopNav();flyer.reset();},
  phase(isReady){const was=ready;ready=!!isReady;if(!active)return;paintBall();if(ready&&!was)startNav();if(!ready){lesson?.hide();lessonKey='';stopNav();flyer.reset();}},
  sample(a,g,dt,q){
   if(!active||!ready)return;
   const up=M.upFromQuat(q);if(!up)return;
   flyer.push(g,q,dt);
   if(nav&&state!=='returning'){try{nav.push(a,g,dt,up);}catch{}}
  },
  get state(){return state;},
  get place(){return place;},
  get near(){return near;},
  get zoom(){return roamZoom;},
  get view(){return {lat:flyer.lat,lng:flyer.lng,bearing:flyer.bearing};},
  get found(){return !ui.found.hidden?ui.foundName.textContent:null;},
  // Test hooks: put the view somewhere without a ball or a map.
  _lookAt(lat,lng){if(state==='fly'){hideFound();flyer.place(lat,lng);flyer.moved=true;}},_zoom:dir=>zoomStep(dir),_visit:()=>visit(),_back:()=>toSpace()
 };
})();

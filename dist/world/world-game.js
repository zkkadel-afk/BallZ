/* Spin the World: spin Ball2 to spin a real globe and land anywhere on Earth.
   Zoom in with taps and the same spin moves you less: one spin turns the whole
   world from space and rolls you down the street up close. Famous places get
   a card and a 3D satellite dive. Green tap steps north, toss steps south, shake pauses. Motion arrives only through the
   shared BallZPlatform route adapter (console-controls/world-route.js); no extra Bluetooth.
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
 const ui={map:$('worldMap'),prompt:$('worldPrompt'),promptTitle:$('worldPromptTitle'),promptHint:$('worldPromptHint'),spin:$('worldSpin'),speed:$('worldSpeed'),speedFill:$('worldSpeedFill'),pin:$('worldPin'),
  card:$('worldCard'),emoji:$('worldEmoji'),name:$('worldName'),where:$('worldWhere'),time:$('worldTime'),weather:$('worldWeather'),weatherWords:$('worldWeatherWords'),day:$('worldDay'),fact:$('worldFact'),zoom:$('worldZoom'),again:$('worldAgain'),earth:$('worldEarth'),
  explore:$('worldExplore'),exploreEmoji:$('worldExploreEmoji'),exploreName:$('worldExploreName'),exploreTime:$('worldExploreTime'),closer:$('worldCloser'),farther:$('worldFarther'),back:$('worldBack'),earth2:$('worldEarth2'),
  rail:$('worldRail'),zoomIn:$('worldZoomIn'),zoomOut:$('worldZoomOut'),space:$('worldSpace'),found:$('worldFound'),foundFlag:$('worldFoundFlag'),foundName:$('worldFoundName'),foundWhere:$('worldFoundWhere'),
  loading:$('worldLoading'),loadingFill:$('worldLoadingFill'),ball:$('worldBall'),ballText:$('worldBallText'),connect:$('worldConnect'),note:$('worldNote'),burst:$('worldBurst')};

 const spinner=new M.Spinner({lat:20,lng:-40}),looker=new M.Looker();
  let active=false,ready=window.BallZWorldEntry?.ready||false,state='spin',place=null,map=null,mapFailed=false,raf=0,last=0,dragging=false,flight=0,flightTimer=0,easeUntil=0,shownAt=0,clockTimer=0,nav=null,navRetryAt=0,promptMode='',
  roamZoom=null,userZoom=false,lastLandmark=null,pinAt=null,foundTimer=0,lastSaid={key:'',at:-Infinity},hints={},terrainOn=false;

 // ---------- Map ----------
 // blankTile=false makes Esri answer 404 where it has no photo, instead of a
 // grey "Map data not yet available" picture. Satellite tiles go through
 // satTile (below), which then uses the closest zoom that does have a photo.
 const SAT_URL='https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?blankTile=false';
 const LABEL_URL='https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}?blankTile=false';
 const TILE_URLS={satellite:SAT_URL,labels:LABEL_URL};
 const tileUrl=(template,t)=>template.replace('{z}',t.z).replace('{x}',t.x).replace('{y}',t.y);
 const satProtocol=!!window.maplibregl?.addProtocol&&typeof createImageBitmap==='function';
 const STYLE={
  version:8,
  projection:{type:'globe'},
  sources:{
   satellite:{type:'raster',tiles:[satProtocol?'ballzsat://{z}/{x}/{y}':SAT_URL],tileSize:256,maxzoom:19,attribution:'Imagery © Esri, Maxar, Earthstar Geographics and the GIS User Community'},
   labels:{type:'raster',tiles:[LABEL_URL],tileSize:256,maxzoom:19},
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
 const globeZoom=()=>{const {w,h}=size();return M.globeZoom(w,h-spinPad());};
 // Keep the globe and the landed place in the open part of the screen, above
 // the prompt, the place card and the Earth-view buttons.
 const pad=bottom=>({top:0,left:0,right:0,bottom:Math.round(bottom)});
 const spinPad=()=>clamp(size().h*.28,120,290);
 const placePad=()=>{const {w,h}=size();return w<=650?h*.6:Math.min(h*.52,440);};
 const earthPad=()=>clamp(size().h*.2,110,210);
 let padNow=0;
 // ---------- Close-up photos ----------
 // Where Esri has no photo this close, stretch the nearest zoomed-out photo
 // so the ground is never left empty or grey.
 const missingTiles=new Set(),parentPhotos=new Map();
 function remember(map_,key,value,limit){if(map_.size>=limit)map_.delete(map_.keys().next().value);map_.set(key,value);}
 function getPhoto(url,signal){
  return fetch(url,{signal}).then(r=>r.ok?r.blob():null,e=>{if(signal?.aborted)throw e;return null;});
 }
 async function satTile(params,abort){
  const [z,x,y]=params.url.slice('ballzsat://'.length).split('/').map(Number),signal=abort?.signal;
  for(const t of M.tileFallback(z,x,y,missingTiles)){
   const url=tileUrl(SAT_URL,t);
   // Many children share one parent: fetch each parent once.
   let photo;
   if(t.d){photo=parentPhotos.get(url);if(!photo){photo=getPhoto(url);remember(parentPhotos,url,photo,96);}}
   else photo=getPhoto(url,signal);
   const blob=await photo;
   if(signal?.aborted)throw new DOMException('Aborted','AbortError');
   if(!blob){if(navigator.onLine!==false)remember(missingTiles,M.tileKey(t.z,t.x,t.y),true,4000);if(t.d)parentPhotos.delete(url);continue;}
   if(!t.d)return {data:await blob.arrayBuffer()};
   const c=M.tileCrop(x,y,t.d),image=await createImageBitmap(blob),canvas=document.createElement('canvas');
   canvas.width=canvas.height=256;const g=canvas.getContext('2d');g.imageSmoothingQuality='high';
   g.drawImage(image,c.sx,c.sy,c.s,c.s,0,0,256,256);image.close?.();
   return {data:await createImageBitmap(canvas)};
  }
  throw new Error('No satellite photo for '+z+'/'+x+'/'+y);
 }
 function makeMap(){
  if(map||mapFailed)return map;
  if(!window.maplibregl){mapFailed=true;showNote('The globe could not load. Check the internet connection.');return null;}
  try{
   if(satProtocol)maplibregl.addProtocol('ballzsat',satTile);
   map=new maplibregl.Map({container:ui.map,style:STYLE,center:[spinner.lng,spinner.lat],zoom:globeZoom(),maxPitch:80,attributionControl:{compact:true},fadeDuration:150,dragRotate:true,touchPitch:true,doubleClickZoom:false,keyboard:false,boxZoom:false});
   // Mouse wheel and pinch zoom around the middle of the screen, so the spot you are on stays put.
   try{map.scrollZoom.enable({around:'center'});map.touchZoomRotate.enable({around:'center'});}catch{}
   map.on('zoomstart',e=>{if(e.originalEvent&&state==='spin')userZoom=true;});
   map.on('zoomend',()=>{if(userZoom){userZoom=false;if(state==='spin')setRoamZoom(map.getZoom());}});
   map.on('error',()=>{}); // A missing tile is never worth a console flood.
   map.on('move',()=>{if(pinAt)placePin();});
   map.on('dragstart',()=>{dragging=true;});
   map.on('dragend',()=>{dragging=false;if(state==='spin'){const c=map.getCenter();spinner.resume(c.lat,c.lng);}});
   try{map.setPadding(pad(spinPad()));}catch{}
   map.on('webglcontextlost',()=>showNote('The globe paused. Reload the page to see it again.'));
  }catch(error){map=null;mapFailed=true;showNote('This browser can’t show the 3D globe.');window.console?.warn?.('Spin the World map',error);}
  waitForGlobe();
  return map;
 }
 // ---------- Whole globe first ----------
 // Before the first spin, fetch every satellite and label tile of the space
 // view (zooms 0-3 cover the whole planet) and wait until the visible globe
 // has drawn, so it never shows dark or missing patches while it turns.
 // A slow connection never traps play: after PRELOAD_MS the globe opens anyway.
 const PRELOAD_Z=3,PRELOAD_MS=20000;
 let globeReady=false,preload=null;
 function tileUrls(){
  const out=[];
  for(const id of ['satellite','labels']){const t=TILE_URLS[id];
   for(let z=0;z<=PRELOAD_Z;z++){const n=1<<z;for(let x=0;x<n;x++)for(let y=0;y<n;y++)out.push(tileUrl(t,{z,x,y}));}}
  return out;
 }
 function preloadTiles(){
  if(preload)return preload;
  if(typeof fetch!=='function')return preload=Promise.resolve();
  const urls=tileUrls();let next=0,done=0;
  const paint=()=>{if(ui.loadingFill)ui.loadingFill.style.transform='scaleX('+(done/urls.length*.9).toFixed(3)+')';};
  const worker=async()=>{while(next<urls.length){const url=urls[next++];try{const r=await fetch(url);await r.blob();}catch{}done++;paint();}};
  return preload=Promise.all(Array.from({length:8},worker));
 }
 function setGlobeReady(){
  if(globeReady)return;globeReady=true;root.dataset.worldLoading='false';
  if(ui.loadingFill)ui.loadingFill.style.transform='scaleX(1)';
  if(ui.loading)setTimeout(()=>{if(globeReady)ui.loading.hidden=true;},450);
 }
 function waitForGlobe(){
  if(globeReady)return;
  if(!map){setGlobeReady();return;}
  root.dataset.worldLoading='true';if(ui.loading)ui.loading.hidden=false;
  const giveUp=setTimeout(setGlobeReady,PRELOAD_MS);
  const drawn=new Promise(resolve=>{
   const check=()=>{try{if(map.isStyleLoaded()&&map.areTilesLoaded()){resolve();return;}}catch{resolve();return;}setTimeout(check,150);};
   if(map.loaded())check();else map.once('load',check);
  });
  Promise.all([drawn,preloadTiles()]).then(()=>{clearTimeout(giveUp);setTimeout(setGlobeReady,250);});
 }
 // ---------- Load ahead ----------
 // While a spin slows down, fetch the sharp photos for the spot it will stop
 // on, at this zoom and the next zoom in, so most landings arrive clear.
 // The whole world up close is far too big to load, so only that spot is fetched.
 const AHEAD_LIMIT=1500,AHEAD_WORKERS=6;
 const ahead={seen:new Set(),queue:[],busy:0,at:0,key:''};
 function aheadPump(){
  while(ahead.busy<AHEAD_WORKERS&&ahead.queue.length){
   const url=ahead.queue.shift();ahead.busy++;
   fetch(url).then(r=>r.blob()).catch(()=>{}).finally(()=>{ahead.busy--;aheadPump();});
  }
 }
 function loadAhead(){
  if(!map||typeof fetch!=='function'||!spinner.spinning)return;
  const t=now();if(t-ahead.at<200)return;ahead.at=t;
  const stop=spinner.predictStop(),gz=globeZoom(),rz=roamZoom??gz,{w,h}=size();
  const levels=[rz+1,M.nextZoom(rz,1,gz)+1].map(z=>Math.min(19,Math.round(z))).filter((z,i,a)=>z>PRELOAD_Z&&a.indexOf(z)===i);
  if(!levels.length)return;
  const key=levels.join(',')+'@'+stop.lat.toFixed(2)+','+stop.lng.toFixed(2);
  if(key===ahead.key)return;ahead.key=key;
  const cols=Math.ceil(w/256)+2,rows=Math.ceil(h/256)+2,urls=[];
  for(const z of levels)for(const tile of M.tilesAround(stop.lat,stop.lng,z,cols,rows))
   for(const id of ['satellite','labels']){const url=tileUrl(TILE_URLS[id],tile);if(!ahead.seen.has(url))urls.push(url);}
  // The newest guess wins: drop tiles queued for a spot the globe is no longer heading to.
  for(const url of ahead.queue)ahead.seen.delete(url);ahead.queue=[];
  for(const url of urls){if(ahead.seen.size>=AHEAD_LIMIT)ahead.seen.clear();ahead.seen.add(url);ahead.queue.push(url);}
  aheadPump();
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

 // ---------- Screens ----------
 function setState(next){state=next;root.dataset.worldState=next;}
 function prompt(mode){
  if(promptMode===mode)return;promptMode=mode;
  const copy={idle:['',''],
   roam:['Spin to explore',ready?'Tap green: north · Toss: south':'Arrow keys move you'],fast:['Wheee!',''],slow:['Where will it stop?','']}[mode]||['',''];
  text(ui.promptTitle,copy[0]);text(ui.promptHint,copy[1]);ui.promptTitle.hidden=!copy[0];ui.promptHint.hidden=!copy[1];
  root.dataset.worldPrompt=mode;
 }
 function enterSpin(from){
  cancelFlight();setTerrain(false);setState('spin');padNow=map?.getPadding?.().bottom||0;
  if(from)spinner.resume(from.lat,from.lng);else if(map){const c=map.getCenter();spinner.resume(c.lat,c.lng);}
  ui.card.hidden=true;ui.explore.hidden=true;hidePin();ui.prompt.hidden=false;promptMode='';prompt('idle');
  const z=map?map.getZoom():globeZoom();setRoamZoom(z-globeZoom()<1.5?globeZoom():z);
  startNav();
 }
 // ---------- Zoom anywhere ----------
 function setRoamZoom(z){const gz=globeZoom();roamZoom=clamp(Number.isFinite(z)?z:gz,gz,M.ZOOM.max);paintZoom();}
 function zoomed(){return roamZoom!=null&&M.zoomLevel(roamZoom,globeZoom())!=='space';}
 function zoomStep(dir){
  if(state!=='spin')return;
  const gz=globeZoom(),before=roamZoom??gz,next=M.nextZoom(before,dir,gz);
  if(next===before){sound('back');return;}
  sound('move');setRoamZoom(next);hideFound();
 }
 // Kid-scale pitch: flat from space, tilted for 3D hills and cities up close.
 const roamPitch=z=>clamp((z-globeZoom()-7)*8,0,50);
 // In steep mountains a tilted close-up can put the camera inside a slope,
 // which shows only a stretched wall and dark sky. Measure how far the camera
 // is above the ground (under it, and halfway to the middle of the screen)
 // and tilt less until it is clear; tilt back once there is room again.
 let liftPitch=0;
 function groundClearance(){
  try{
   const cam=map.transform.getCameraLngLat(),mid=map.getCenter(),base=map.queryTerrainElevation(mid);
   if(!cam||!Number.isFinite(base))return null;
   const alt=M.cameraAltitude(base,M.groundMetres(cam.lat,cam.lng,mid.lat,mid.lng),map.getPitch());
   let ground=-Infinity;
   for(const f of [0,.5]){const h=map.queryTerrainElevation([cam.lng+(mid.lng-cam.lng)*f,cam.lat+(mid.lat-cam.lat)*f]);if(Number.isFinite(h))ground=Math.max(ground,h);}
   return Number.isFinite(ground)&&Number.isFinite(alt)?alt-ground:null;
  }catch{return null;}
 }
 function stepLift(dt,zoom,lat){
  if(!terrainOn){liftPitch=0;return;}
  const clear=groundClearance();if(clear==null)return;
  const room=M.cameraRoom(zoom,lat);
  liftPitch=M.nextLift(liftPitch,clear,room,dt);
 }
 function paintZoom(){
  const level=M.zoomLevel(roamZoom??globeZoom(),globeZoom());root.dataset.worldZoom=level;
  for(const el of ui.rail?.querySelectorAll('[data-level]')||[])el.classList.toggle('is-on',el.dataset.level===level);
  if(ui.zoomOut)ui.zoomOut.disabled=level==='space';
  if(ui.zoomIn)ui.zoomIn.disabled=(roamZoom??0)>=M.ZOOM.max-.01;
 }
 // Shake (or toss, or the rocket button) from anywhere: fly back out to space.
 function toSpace(){
  if(!['spin','place','earth','diving'].includes(state))return;
  if(state==='spin'&&!zoomed()){hideFound();return;}
  const c=map?map.getCenter():place||{lat:spinner.lat,lng:spinner.lng},dz=map?Math.max(0,map.getZoom()-globeZoom()):0;
  setState('returning');sound('back');say('Back to space!',3);ui.card.hidden=true;ui.explore.hidden=true;hidePin();hideFound();
  fly({center:[c.lng,c.lat],zoom:globeZoom(),pitch:0,bearing:0,padding:pad(spinPad()),duration:clamp(1300+dz*230,1300,4200),curve:1.4},()=>{setRoamZoom(globeZoom());enterSpin({lat:c.lat,lng:c.lng});});
 }
 // ---------- Landing anywhere ----------
 function say(words,priority=2){if(!words)return;try{window.BallZVoice?.speak?.(words,{channel:'world',priority,replace:true,maxAge:priority>=3?3200:5200,valid:()=>active});}catch{}}
 function flagOf(r){return r?.cc?PLACES.flag(r.cc):'';}
 function hideFound(){clearTimeout(foundTimer);if(ui.found)ui.found.hidden=true;}
 function hidePin(){pinAt=null;ui.pin.hidden=true;}
 function showPinAt(lat,lng,party){
  pinAt={lat,lng};ui.pin.hidden=false;placePin();ui.pin.classList.remove('world-drop');void ui.pin.offsetWidth;ui.pin.classList.add('world-drop');
  if(party)burst();
 }
 // A spin that stops away from the famous places still finds something:
 // a country, a sea or an ocean, said by Ryan.
 function foundRegion(lat,lng){
  const r=GEO?.locate(lat,lng);if(!r){sound('confirm');return;}
  const key=r.say,fresh=key!==lastSaid.key||now()-lastSaid.at>45000;
  showPinAt(lat,lng,fresh);sound(fresh?'success':'confirm');
  text(ui.foundFlag,flagOf(r)||r.emoji||'📍');text(ui.foundName,r.name);text(ui.foundWhere,r.label);
  if(ui.found){ui.found.hidden=false;ui.found.classList.remove('world-rise-top');void ui.found.offsetWidth;ui.found.classList.add('world-rise-top');clearTimeout(foundTimer);foundTimer=setTimeout(hideFound,5200);}
  root.dataset.worldFound=r.kind;
  if(fresh){lastSaid={key,at:now()};say('You found '+r.say+'!',3);}
  if(ready&&!hints.zoom&&!zoomed()){hints.zoom=true;say('Tap red to zoom in. Tap blue to zoom out.',1);}
 }
 // The stop is always the spot under the middle of the screen, where the view
 // stopped: the game never moves you somewhere else. A famous place opens its
 // card only when it is right under the pin.
 function land(){
  const gz=globeZoom(),z=map?map.getZoom():roamZoom??gz,at={lat:spinner.lat,lng:spinner.lng};
  const near=PLACES.nearest(at.lat,at.lng);
  const famous=near&&near.id!==lastLandmark&&PLACES.distance(at.lat,at.lng,near.lat,near.lng)<=M.landmarkRadius(z);
  if(!famous){lastLandmark=null;foundRegion(at.lat,at.lng);return;}
  place=near;lastLandmark=near.id;hideFound();hidePin();
  // Same spot, same zoom: only lift the view so the card doesn't cover it.
  setState('landing');sound('confirm');
  fly({center:[at.lng,at.lat],zoom:z,pitch:map?.getPitch?.()||0,bearing:map?.getBearing?.()||0,padding:pad(placePad()),duration:600},showPlace);
 }
 function showPlace(){
  if(!place)return enterSpin();
  setState('place');shownAt=now();spinner.takeTwist();place.weather=null;
  ui.prompt.hidden=true;ui.explore.hidden=true;
  showPinAt(place.lat,place.lng,true);sound('success');
  lastSaid={key:PLACES.spoken(place),at:now()};say('You found '+PLACES.spoken(place)+'!',3);if(ready)say('Tap green to look closer.',2);
  text(ui.emoji,place.emoji);text(ui.name,place.name);text(ui.where,(PLACES.flag(place.cc)+' '+place.where).trim());text(ui.fact,place.fact);
  ui.earth.href=ui.earth2.href=M.googleEarthUrl(place);
  paintClock();paintWeather(place);
  ui.card.hidden=false;ui.card.classList.remove('world-rise');void ui.card.offsetWidth;ui.card.classList.add('world-rise');
  startNav();
 }
 function zoomIn(){
  if(state!=='place'||!place)return;
  setState('diving');sound('confirm');ui.card.hidden=true;hidePin();stopNav();
  text(ui.exploreEmoji,place.emoji);text(ui.exploreName,place.name);paintClock();
  setTerrain(true);
  fly({center:[place.lng,place.lat],zoom:place.view.zoom,pitch:place.view.pitch,bearing:place.view.bearing,padding:pad(earthPad()),duration:5200,curve:1.55},()=>{
   if(state!=='diving')return;setState('earth');looker.reset();ui.explore.hidden=false;startNav();
  });
 }
 function zoomBy(step){
  if(state!=='earth'||!map)return;
  sound('move');easeUntil=now()+950;
  try{map.easeTo({zoom:clamp(map.getZoom()+step,8,18.6),duration:900,essential:true});}catch{}
 }
 function backToSpace(){if(['earth','diving'].includes(state))toSpace();}
 function spinAgain(){
  if(!['place','returning'].includes(state))return;
  const from=map?map.getCenter():place;enterSpin(from?{lat:from.lat,lng:from.lng}:null);
 }
 // The pin and confetti sit on the landed place, wherever the camera put it.
 function placePin(){
  if(!pinAt||!map||ui.pin.hidden)return;
  try{const p=map.project([pinAt.lng,pinAt.lat]);for(const el of [ui.pin,ui.burst]){el.style.left=p.x+'px';el.style.top=p.y+'px';}}catch{}
 }
 function burst(){
  if(!ui.burst)return;ui.burst.replaceChildren();
  const colors=['#ff5a6a','#4aa8ff','#6ee27f','#ffd54d','#ffffff'];
  for(let i=0;i<18;i++){const s=document.createElement('i');const a=i/18*Math.PI*2;s.style.setProperty('--x',Math.cos(a)*(90+Math.random()*60)+'px');s.style.setProperty('--y',Math.sin(a)*(90+Math.random()*60)+'px');s.style.background=colors[i%colors.length];ui.burst.append(s);}
  ui.burst.classList.remove('world-pop');void ui.burst.offsetWidth;ui.burst.classList.add('world-pop');
 }

 // ---------- Live place info ----------
 const locale=()=>navigator.language||'en-US';
 const fahrenheit=()=>/^en-(US|LR)|^en$/i.test(locale())||locale()==='en-US';
 function localTime(p){try{return new Intl.DateTimeFormat(locale(),{hour:'numeric',minute:'2-digit',timeZone:p.tz}).format(new Date());}catch{return '—';}}
 function localHour(p){try{return Number(new Intl.DateTimeFormat('en-US',{hour:'numeric',hourCycle:'h23',timeZone:p.tz}).format(new Date()));}catch{return 12;}}
 function paintClock(){
  if(!place)return;const t=localTime(place);text(ui.time,t);text(ui.exploreTime,t+' there');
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

 // ---------- Ball gestures for the place card and Earth view ----------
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
  if(r.state==='off'){if(navRetryAt&&now()>=navRetryAt&&['spin','place','earth'].includes(state))startNav();return;}
  const a=r.action;if(!a)return;
  // Shake pauses everywhere; while paused the ball drives the pause cards.
  if(pauseMenu?.open){pauseMenu.action(a,'ball');return;}
  if(a==='menu'&&['spin','place','earth'].includes(state)){openPause();return;}
  if(state==='spin'){
   // Taps count only once the hands stop twisting, so a hard spin never zooms by accident.
   if(spinner.handQuietFor<.35)return;
   // Green tap steps north, a toss steps south; red zooms in, blue zooms out.
   if(a==='select')stepNorth(1);else if(a==='back')stepNorth(-1);
   else if(a==='right')zoomStep(1);else if(a==='left')zoomStep(-1);
  }
  else if(state==='place'&&now()-shownAt>600){if(a==='select')zoomIn();else if(a==='back')spinAgain();}
  else if(state==='earth'){if(a==='right')zoomBy(1);else if(a==='left')zoomBy(-1);else if(a==='back')toSpace();}
 }

  // ---------- North / south steps and pause ----------
 // One step moves the view about a third of the screen north or south, at any zoom.
 function stepNorth(dir){
  if(state!=='spin')return;
  const z=map?map.getZoom():roamZoom??globeZoom(),flat=1-spinner.scale;
  const deg=M.viewSpan(z,size().h)*.3*(1-(1-Math.cos(spinner.lat*Math.PI/180))*flat);
  const before=spinner.latGoal??spinner.lat;spinner.nudge(Math.sign(dir)*deg);
  if((spinner.latGoal??spinner.lat)===before){sound('back');return;}
  sound('move');hideFound();hidePin();
 }
 let pauseMenu=null;
 function goHome(){pauseMenu?.hide();sound('back');if(typeof window.showPage==='function')window.showPage('home');else location.hash='#home';}
 function openPause(){
  pauseMenu??=window.BallZPauseMenu?.create({owner:'world',game:'Spin the World',host:root,ready:()=>ready,onBack:()=>{pauseMenu?.hide();sound('back');}});
  if(!pauseMenu){goHome();return;}
  sound('confirm');
  pauseMenu.show({title:'Paused',actions:[
   {id:'resume',label:'Keep playing',sub:'Back to the globe',primary:true,run:()=>{pauseMenu.hide();sound('back');}},
   {id:'home',label:'Leave',sub:'Back to the arcade',run:goHome}
  ]});
 }

 // ---------- Move card ----------
 // The globe always stays in full color and opens with no Spin card or
 // spoken intro. Earth view teaches Look around once.
 let lesson=null,lookLearned=false;const lessonTaught=new Set();
 function cards(){if(!lesson&&window.BallZMoveCard?.lesson)lesson=window.BallZMoveCard.lesson({host:root,idleMs:12000});return lesson}
 function sayOnce(key,words){if(lessonTaught.has(key))return;lessonTaught.add(key);try{window.BallZVoice?.speak?.(words,{channel:'world',priority:2,replace:true,maxAge:2600,valid:()=>active});}catch{}}
 function paintMoveCard(){
  const l=cards();if(!l)return;
  if(!active||!ready){l.hide();return}
  if(state==='earth'&&!lookLearned){
   if(looker.inputAge<.2&&Math.abs(looker.input)>.6){lookLearned=true;l.step(null);return}
   if(l.step('look',{verb:'Look around',line:'Twist the ball',gesture:'twist-only',tone:'spin',grey:false})==='big')sayOnce('look','Twist the ball to look around.');
  }
  else l.step(null);
 }

 // ---------- Frame loop ----------
 function frame(t){
  raf=active&&!document.hidden?requestAnimationFrame(frame):0;
  const dt=last?Math.min(.1,(t-last)/1000):0;last=t;if(!dt)return;
  if(state==='spin'&&!pauseMenu?.open){
   if(!dragging){
    const gz=globeZoom();if(roamZoom==null||roamZoom<gz)setRoamZoom(roamZoom);
    spinner.setScale(M.spinScale(map?map.getZoom():roamZoom,gz));
    loadAhead();
    for(const e of spinner.step(dt)){if(e.type==='spin'){sound('move');hideFound();hidePin();}else if(e.type==='tick')sound('move');else if(e.type==='land'){land(e);break;}}
    if(state==='spin'&&map&&!userZoom){
     const k=1-Math.exp(-dt/.35),z=map.getZoom(),nz=z+(roamZoom-z)*k;padNow+=(spinPad()-padNow)*k;
     const pitch=map.getPitch(),wantTerrain=nz-gz>=7.5;if(wantTerrain!==terrainOn)setTerrain(wantTerrain);
     stepLift(dt,nz,spinner.lat);const aim=Math.max(0,roamPitch(nz)-liftPitch);
     map.jumpTo({center:[spinner.lng,spinner.lat],zoom:Math.abs(roamZoom-nz)<.002?roamZoom:nz,pitch:pitch+(aim-pitch)*k,bearing:map.getBearing()*(1-k),padding:pad(padNow)});
    }
   }
   const s=spinner.speed;
   ui.speedFill.style.transform='scaleX('+clamp(s/700,0,1).toFixed(3)+')';
   root.classList.toggle('world-fast',s>380);
   if(state==='spin'){
    const mode=spinner.spinning?(s>260?'fast':'slow'):zoomed()?'roam':'idle';
    if(mode==='slow'&&promptMode!=='slow'&&!zoomed()&&now()-(hints.stopAt||-1e9)>30000){hints.stopAt=now();say('Where will it stop?',1);}
    prompt(mode);
   }
  }else root.classList.remove('world-fast');
  if(state==='place'&&now()-shownAt>700&&spinner.takeTwist())spinAgain();
  if(state==='returning'&&spinner.takeTwist())spinAgain();
  if(state==='earth'&&map&&now()>easeUntil&&!map.isMoving()){const d=looker.step(dt);if(Math.abs(d)>.0005)map.jumpTo({bearing:map.getBearing()+d});}
  if(['spin','place','earth'].includes(state))readNav();
  paintMoveCard();
 }
 function startLoop(){if(!raf&&active&&!document.hidden){last=0;raf=requestAnimationFrame(frame);}}
 function stopLoop(){if(raf)cancelAnimationFrame(raf);raf=0;last=0;}

 // ---------- Connection chip ----------
 function paintBall(){
  root.dataset.worldBall=ready?'ready':'off';
  text(ui.ballText,ready?'Ball2 ready':'No ball');
  ui.connect.hidden=ready;
  window.BallZPlatform?.refreshRecovery?.();
  if(state==='spin'){promptMode='';prompt('idle');}
 }
 if(ui.connect)window.BallZPlatform?.bindRecovery?.(ui.connect);

 // ---------- Buttons, keys ----------
 ui.spin.addEventListener('click',()=>{if(!globeReady)return;if(state==='place'){spinAgain();}if(state!=='spin')return;spinner.fling(Math.random()<.5?-1:1);sound('confirm');});
 ui.zoom.addEventListener('click',zoomIn);
 ui.again.addEventListener('click',()=>{spinAgain();if(state==='spin'){spinner.fling(1);sound('confirm');}});
 ui.closer.addEventListener('click',()=>zoomBy(1));
 ui.farther.addEventListener('click',()=>zoomBy(-1));
 ui.back.addEventListener('click',toSpace);
 ui.zoomIn?.addEventListener('click',()=>zoomStep(1));
 ui.zoomOut?.addEventListener('click',()=>zoomStep(-1));
 ui.space?.addEventListener('click',toSpace);
 document.addEventListener('keydown',e=>{
  if(active&&pauseMenu?.open){pauseMenu.keydown(e);return;}
  if(!active||!globeReady||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.target?.closest?.('button,a,input,textarea,select,[contenteditable]'))return;
  if(e.key===' '){e.preventDefault();if(state==='spin'){spinner.fling(Math.random()<.5?-1:1);sound('confirm');}else if(state==='place')zoomIn();}
  else if(e.key==='Escape'){if(state==='place'){e.preventDefault();spinAgain();}else if(state==='earth'||state==='spin'&&zoomed()){e.preventDefault();toSpace();}}
  else if(e.key==='+'||e.key==='='){e.preventDefault();if(state==='spin')zoomStep(1);else if(state==='earth')zoomBy(1);}
  else if(e.key==='-'||e.key==='_'){e.preventDefault();if(state==='spin')zoomStep(-1);else if(state==='earth')zoomBy(-1);}
  else if(state==='spin'&&/^Arrow(Left|Right|Up|Down)$/.test(e.key)){
   // Keyboard demo: left/right give a small spin, up/down nudge north and south by a slice of the view.
   e.preventDefault();hideFound();hidePin();
   if(e.key==='ArrowLeft'||e.key==='ArrowRight')spinner.fling(e.key==='ArrowLeft'?-1:1,.35);
   else stepNorth(e.key==='ArrowUp'?1:-1);
  }
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopLoop();else if(active)startLoop();});
 addEventListener('resize',()=>{if(active&&map){map.resize();placePin();}});

 // ---------- Route hooks (called through console-controls/world-route.js) ----------
 window.BallZWorld={
  enter(previous,isReady){
   active=true;ready=!!isReady;root.dataset.worldBall=ready?'ready':'off';hints={};
   const fresh=!map;makeMap();
   if(map){map.resize();if(fresh)map.once('load',()=>map.resize());}
   if(!['place','earth'].includes(state))enterSpin(null);else if(state==='place'||state==='earth')startNav();
   paintBall();startLoop();clearInterval(clockTimer);clockTimer=setInterval(paintClock,15000);
  },
  leave(){active=false;lesson?.hide();pauseMenu?.hide();stopLoop();stopNav();clearInterval(clockTimer);hideFound();try{window.BallZVoice?.stop?.('world');}catch{}if(['landing','diving','returning'].includes(state)){cancelFlight();if(state==='diving'&&place){setState('place');}else enterSpin(state==='returning'?place:null);}},
  suspend(){stopNav();spinner.reset();looker.reset();},
  phase(isReady){const was=ready;ready=!!isReady;if(!active)return;paintBall();if(!ready)lesson?.hide();if(ready&&!was&&['spin','place','earth'].includes(state))startNav();if(!ready)stopNav();},
  sample(a,g,dt,q){
   if(!active||!ready||!globeReady)return;
   const up=M.upFromQuat(q);if(!up)return;
   if(['spin','landing','place','returning'].includes(state))spinner.push(g,up,dt);
   if(state==='earth')looker.push(g,up,dt);
   if(nav&&['spin','place','earth'].includes(state)){try{nav.push(a,g,dt,up);}catch{}}
  },
  get state(){return state;},
  get place(){return place;},
  get zoom(){return roamZoom;},
  get found(){return ui.found&&!ui.found.hidden?ui.foundName.textContent:null;},
  // Test hooks: deterministic landing without a ball or a map.
  _landAt(lat,lng){if(state!=='spin')enterSpin();spinner.resume(lat,lng);land();},
  _zoomIn:()=>zoomIn(),_back:()=>toSpace(),_again:()=>spinAgain(),_zoom:dir=>zoomStep(dir),_lookAt(lat,lng){if(state==='spin'){hideFound();hidePin();spinner.resume(lat,lng);}}
 };
})();

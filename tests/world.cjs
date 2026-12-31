// Spin the World: spin physics, landing, look-around, places and page wiring.
const assert=require('assert'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..');
const M=require(path.join(root,'dist/world/world-motion.js'));
const W=require(path.join(root,'dist/world/places.js'));
const near=(a,b,e=1e-6)=>Math.abs(a-b)<=e;
const dt=1/800,FRAME=1/60;
// Feed `seconds` of ball samples with a frame step every 1/60 s.
function run(s,seconds,g,up){const events=[];let t=0,f=0;while(t<seconds){s.push(g,up,dt);t+=dt;f+=dt;if(f>=FRAME){f-=FRAME;events.push(...s.step(FRAME));}}return events;}
function coast(s,seconds){const events=[];for(let t=0;t<seconds;t+=FRAME)events.push(...s.step(FRAME));return events;}
const upright=[0,1,0];

// Quaternion helpers: identity means blue pole up (calibration pose).
assert.deepStrictEqual(M.upFromQuat([1,0,0,0]).map(v=>+v.toFixed(6)),[0,1,0]);
const flip=M.upFromQuat([0,1,0,0]);assert(near(flip[1],-1,1e-9),'upside down: red pole up');
assert.equal(M.redPoleUp([0,1,0]),-1);assert.equal(M.redPoleUp([0,-1,0]),1);
assert.equal(M.upFromQuat([NaN,0,0,0]),null);assert.equal(M.upFromQuat([1,0,0]),null);
assert(near(M.yawRate([0,3,0],[0,1,0]),3));assert(near(M.yawRate([3,0,0],[0,1,0]),0));
assert.equal(M.wrap(190),-170);assert.equal(M.wrap(-190),170);

// A hard twist flings the globe; it keeps spinning, ticks while slowing and lands once.
{const s=new M.Spinner({lng:0,lat:0});
 const startLng=s.lng;
 let ev=run(s,.25,[0,12,0],upright);           // ~690°/s counter-clockwise twist
 assert(ev.some(e=>e.type==='spin'),'a hard twist starts a spin');
 assert(s.speed>400,'globe follows the hand: '+s.speed);
 assert(s.v<0,'counter-clockwise twist moves the view west');
 ev=run(s,.05,[0,0,0],upright);                 // hand stops
 assert(s.speed>350,'globe keeps spinning after the hand stops');
 const after=coast(s,8);
 const lands=after.filter(e=>e.type==='land');
 assert.equal(lands.length,1,'lands exactly once');
 assert(after.filter(e=>e.type==='tick').length>=3,'prize-wheel clicks while slowing');
 assert(Number.isFinite(lands[0].lng)&&lands[0].lng>=-180&&lands[0].lng<180);
 assert(lands[0].peak>400);
 assert(s.lng!==startLng);
 assert(!s.spinning&&s.speed===0);
 assert(coast(s,3).every(e=>e.type!=='land'),'no second landing while resting');}

// A gentle turn moves the globe but never counts as a spin.
{const s=new M.Spinner({lng:10,lat:0});
 const ev=[...run(s,1,[0,1.2,0],upright),...coast(s,3)];
 assert(!ev.some(e=>e.type==='spin'||e.type==='land'),'slow turning only browses');
 assert(s.lng<10,'slow turning still moves the globe');}

// Wobble under the deadzone does nothing; invalid samples are ignored.
{const s=new M.Spinner({lng:0,lat:0});
 run(s,1,[0,.2,0],upright);assert.equal(s.speed,0);
 s.push([NaN,1,0],upright,dt);s.push([0,9,0],[0,0,0],dt);s.push([0,9,0],upright,1);
 assert.equal(s.step(FRAME).length,0);assert.equal(s.speed,0);}

// Twisting the other way brakes and reverses the globe.
{const s=new M.Spinner({lng:0,lat:0});
 run(s,.2,[0,12,0],upright);assert(s.v<0);
 run(s,.25,[0,-12,0],upright);assert(s.v>300,'reverse twist reverses the globe');}

// A short sharp twist between frames is not lost.
{const s=new M.Spinner({lng:0,lat:0});
 for(let i=0;i<8;i++)s.push([0,i===4?14:0,0],upright,dt);
 s.step(FRAME);assert(s.speed>100,'peak sample within one frame pushes the globe');}

// Tilt glide is off by default (green tap and toss step instead); the code path still works when switched on.
{const s=new M.Spinner({lng:0,lat:0});run(s,1.5,[0,.2,.6],[0,-1,0]);assert.equal(s.lat,0,'tilting no longer slides the view');}
{const s=new M.Spinner({lng:0,lat:0,glideRate:70});
 run(s,1.5,[0,.2,.6],[0,-1,0]);assert(s.lat>45,'red up heads north: '+s.lat);
 run(s,2.5,[0,.2,.6],[0,1,0]);assert(s.lat<-45,'blue up heads south: '+s.lat);
 run(s,.7,[0,0,0],[0,1,0]);const lat=s.lat;run(s,2,[0,0,0],[0,-1,0]);assert.equal(s.lat,lat,'a resting ball keeps its latitude, whichever pole is up');}

// The deliberate twist gesture used to spin again from the place card.
{const s=new M.Spinner();
 run(s,.05,[0,6,0],upright);assert(!s.takeTwist(),'a flick is not a twist');
 run(s,.3,[0,6,0],upright);assert(s.takeTwist(),'a real twist is detected');assert(!s.takeTwist(),'taken once');}

// Mouse/keyboard fling and idle drift.
{const s=new M.Spinner({lng:0,lat:0});
 s.fling(1);assert(s.spinning&&s.speed>=480*.2);
 assert.equal(coast(s,10).filter(e=>e.type==='land').length,1);
 const lng=s.lng;coast(s,6);assert.equal(s.lng,lng,'a resting globe never turns by itself');assert(coast(s,4).every(e=>e.type!=='spin'));}

// Look around: twist turns the view; quiet hands start a slow orbit.
{const l=new M.Looker();let turn=0;
 for(let t=0;t<.5;t+=dt){l.push([0,-2,0],upright,dt);if(Math.round(t/dt)%13===0)turn+=l.step(FRAME);}
 assert(turn>10,'clockwise twist turns the view clockwise: '+turn);
 l.reset();let orbit=0;for(let t=0;t<6;t+=FRAME)orbit+=l.step(FRAME);
 assert(orbit>3&&orbit<30,'slow flyover orbit when idle: '+orbit);
 assert.equal(l.step(NaN),0);}

// Places: valid, unique, accurate enough to land anywhere on Earth.
const ids=new Set();
for(const p of W.places){
 assert(/^[a-z0-9-]+$/.test(p.id)&&!ids.has(p.id),'unique id '+p.id);ids.add(p.id);
 assert(p.name&&p.where&&p.fact&&p.emoji,'copy for '+p.id);
 assert(p.fact.length<=120,'short fact for '+p.id);
 assert(p.lat>=-85&&p.lat<=85&&p.lng>=-180&&p.lng<=180,'coordinates for '+p.id);
 assert(/^[A-Z]{2}$/.test(p.cc)&&W.flag(p.cc).length===4,'flag for '+p.id);
 assert(p.view.zoom>=9&&p.view.zoom<=18&&p.view.pitch>=0&&p.view.pitch<=80,'view for '+p.id);
 assert.doesNotThrow(()=>new Intl.DateTimeFormat('en-US',{timeZone:p.tz}).format(new Date()),'time zone for '+p.id);
 assert(M.googleEarthUrl(p).startsWith('https://earth.google.com/web/@'),'Google Earth link for '+p.id);
}
assert(W.places.length>=40,'plenty of places');
// Every point on Earth is within reach of some place; every continent is covered.
let worst=0;for(let lat=-80;lat<=80;lat+=10)for(let lng=-180;lng<180;lng+=10){const p=W.nearest(lat,lng);worst=Math.max(worst,W.distance(lat,lng,p.lat,p.lng));}
assert(worst<60,'no point is too far from a place: '+worst.toFixed(1));
assert.equal(W.nearest(48.9,2.3).id,'eiffel');assert.equal(W.nearest(48.9,2.3,['eiffel']).id!=='eiffel',true);
assert(near(W.distance(0,0,0,90),90,1e-9));
assert.equal(M.googleEarthUrl({lat:48.8584,lng:2.2945,view:{zoom:16,pitch:65,bearing:-35}}),'https://earth.google.com/web/@48.8584,2.2945,0a,610d,35y,325h,65t,0r');
assert(M.globeZoom(1920,1080)>M.globeZoom(400,700));
assert.deepStrictEqual(M.weatherWords(0,false),['🌙','Clear night']);assert.equal(M.weatherWords(63)[1],'Rainy');assert.equal(M.weatherWords(1234)[1],'Weather');

// Zoom anywhere: one spin turns the whole world from space, a street up close.
{const gz=M.globeZoom(1280,720);
 assert.equal(M.spinScale(gz,gz),1);assert.equal(M.spinScale(gz-1,gz),1);assert(near(M.spinScale(gz+3,gz),1/8));
 assert(near(M.viewSpan(10,1024),360/1024*2,1e-9));
 assert.equal(M.landmarkRadius(gz),2.5,'from space a famous place must be right under the pin');
 assert(M.landmarkRadius(17)<.01,'up close a famous place must be right there');
 assert.equal(M.nextZoom(gz,1,gz),gz+2);assert.equal(M.nextZoom(gz,-1,gz),gz,'never farther than space');assert.equal(M.nextZoom(17,1,gz),M.ZOOM.max);
 assert.deepStrictEqual([gz,gz+3,gz+7,gz+12].map(z=>M.zoomLevel(z,gz)),['space','country','city','street']);
 // Same hard twist, three zooms: the distance shrinks with the zoom.
 const travel=scale=>{const s=new M.Spinner({lng:0,lat:0});s.setScale(scale);let d=0,prev=s.lng;const track=()=>{d+=Math.abs(M.wrap(s.lng-prev));prev=s.lng;};
  for(let t=0;t<.3;t+=FRAME){for(let k=0;k<13;k++)s.push([0,t<.25?12:0,0],upright,dt);s.step(FRAME);track();}
  for(let t=0;t<10;t+=FRAME){const ev=s.step(FRAME);track();if(ev.some(e=>e.type==='land'))break;}return {d,s};};
 const space=travel(1),country=travel(1/10),street=travel(Math.pow(2,-16));
 assert(space.d>300,'space: one spin turns the whole world: '+space.d);
 assert(country.d<space.d/5&&country.d>space.d/20,'zoomed a little: about ten spins to go round: '+country.d);
 assert(street.d<.02,'all the way in: a spin is a street, not a country: '+street.d);
 assert(street.s.zoomedIn&&!space.s.zoomedIn);
 // Up close, a spin keeps its ground length near the poles (longitude stretches).
 {const a=new M.Spinner({lng:0,lat:0}),b=new M.Spinner({lng:0,lat:60});for(const s of [a,b]){s.setScale(1e-3);s.fling(1,1);}
  const da=Math.abs(coast(a,10).find(e=>e.type==='land').lng),db=Math.abs(coast(b,10).find(e=>e.type==='land').lng);assert(db>da*1.2,'longitude stretches at 60N');}
 // Zoomed in, tilting glides north/south slowly; twisting a pole-up ball (a top) does not.
 {const s=new M.Spinner({lng:0,lat:10,glideRate:70});s.setScale(1/16);
  run(s,1,[.8,0,0],[0,-1,0]);assert(s.lat>10.5&&s.lat<20,'red up glides north a little: '+s.lat);
  const lat=s.lat;run(s,1,[0,9,0],[0,-1,0]);assert(near(s.lat,lat,.6),'spinning like a top does not glide: '+s.lat);
  run(s,1,[.8,0,0],[0,1,0]);assert(s.lat<lat,'blue up glides south');
  coast(s,1.5);const resting=s.lat;coast(s,3);assert.equal(s.lat,resting,'a still ball stops gliding');}
 // A zoomed-in globe never drifts by itself.
 {const s=new M.Spinner({lng:5,lat:0});s.setScale(.01);coast(s,8);assert.equal(s.lng,5);}
 {const s=new M.Spinner();s.setScale(NaN);assert.equal(s.scale,1);s.setScale(5);assert.equal(s.scale,1);}
}

// You choose the spot: a spin lands exactly where the view stops, taps never
// slide the view, and the space view tilts by gliding (no jump to a latitude).
{const s=new M.Spinner({lng:0,lat:0});s.fling(1);const ev=coast(s,10),land=ev.find(e=>e.type==='land');
 assert.equal(land.lng,s.lng,'lands where the view stopped');assert.equal(land.lat,s.lat);
 const r=new M.Spinner({lng:10,lat:5,glideRate:70});
 for(let i=0;i<6;i++){for(let k=0;k<30;k++)r.push(k<20?[2.5,0,0]:[0,0,0],[0,1,0],dt);coast(r,.5);}
 assert(near(r.lat,5,1e-9),'taps with the ball held blue up do not slide the view: '+r.lat);
 run(r,.05,[.8,0,0],[0,1,0]);coast(r,1);assert(near(r.lat,5,1e-9),'picking up the ball does not jump north or south');
 run(r,.6,[.8,0,0],[0,-1,0]);assert(r.lat>5,'a real tilt glides north from space too');}

// Where am I? Any spot on Earth names a country, a sea or an ocean, with no network.
require(path.join(root,'dist/world/world-geo-data.js'));
const G=require(path.join(root,'dist/world/world-geo.js'));
{const at=(lat,lng)=>G.locate(lat,lng);
 const cases=[[48.86,2.29,'France'],[35.68,139.7,'Japan'],[-15,-50,'Brazil'],[40.758,-73.9855,'United States'],[21.3,-157.82,'United States'],[51.5,-.12,'United Kingdom'],[-33.86,151.2,'Australia'],[-1.29,36.82,'Kenya'],
  [0,-150,'Pacific Ocean'],[30,-40,'Atlantic Ocean'],[-20,80,'Indian Ocean'],[85,0,'Arctic Ocean'],[-65,0,'Southern Ocean'],[-80,0,'Antarctica'],[15,-75,'Caribbean Sea'],[35,18,'Mediterranean Sea'],[39,135,'Pacific Ocean'],[25,-90,'Atlantic Ocean'],[27,51,'Indian Ocean'],[47.7,-87.5,'United States']];
 for(const [lat,lng,name] of cases)assert.equal(at(lat,lng)?.name,name,lat+','+lng);
 assert.equal(at(48.86,2.29).cc,'FR');assert.equal(at(48.86,2.29).label,'Europe');assert.equal(at(0,-150).label,'Ocean');assert.equal(at(0,-150).say,'the Pacific Ocean');
 assert.equal(at(48.86,362.29).name,'France','longitude wraps');assert.equal(at(NaN,0),null);
 let t=Date.now();for(let lat=-80;lat<=80;lat+=8)for(let lng=-180;lng<180;lng+=8)assert(at(lat,lng)?.name,'every spot has a name');assert(Date.now()-t<3000,'fast enough for a landing');
 assert.equal(G.display('the United States'),'United States');}
assert.equal(W.spoken(W.places.find(p=>p.id==='eiffel')),'the Eiffel Tower');assert.equal(W.spoken(W.places.find(p=>p.id==='fuji')),'Mount Fuji');

// Ryan: every landing has one recorded line, played through the shared narrator.
const V=require(path.join(root,'dist/console-shell/ballz-voice.js'));
{const {lines}=require(path.join(root,'scripts/world-voice-lines.cjs'));const all=lines();
 assert.equal(new Set(all.map(l=>l.asset)).size,all.length,'unique clip names');
 for(const r of G.all())assert(all.some(l=>l.text==='You found '+r.say+'!'),'a line for '+r.say);
 for(const p of W.places)assert(all.some(l=>l.text==='You found '+W.spoken(p)+'!'),'a line for '+p.id);
 const ctx={window:{}};require('vm').runInNewContext(fs.readFileSync(path.join(root,'dist/world/world-voice.js'),'utf8'),ctx);
 const pack=ctx.window.BallZVoiceAddons.world,report=JSON.parse(fs.readFileSync(path.join(root,'docs/WORLD-VOICE-RECORDINGS.json'),'utf8'));
 const crypto=require('crypto');
 for(const l of all){
  const src=pack[V.normalize(l.text)];
  if(!src){assert(report.missing.includes(l.text),'unrecorded line is reported: '+l.text);continue;}
  const data=fs.readFileSync(path.join(root,'dist',src)),c=report.clips.find(x=>x.cue===l.text);
  assert(c&&data.length>2048&&c.peak_dbfs<=-3.8&&c.seconds>.9&&c.seconds<9,l.text);
  assert.equal(crypto.createHash('sha256').update(data).digest('hex'),c.sha256,l.text);
 }
 assert(Object.keys(pack).length>=all.length*.9,'nearly every line is recorded');
 assert.equal(report.revision,'0c0e3051f131929182e2c023b9537f8b1c68adfe');assert.equal(report.speaker,'Ryan');
 // Add-on packs merge with the main pack; the main pack wins a tie.
 const win={BallZVoicePack:{'tap green':'main.mp3'},BallZVoiceAddons:{world:{'you found japan':'w.mp3','tap green':'other.mp3'}}};
 assert.deepStrictEqual(V.withAddons(win),{'you found japan':'w.mp3','tap green':'main.mp3'});
 assert.equal(V.withAddons({BallZVoicePack:{a:'b'}}).a,'b');}

// Page wiring: route, lazy bundle, launcher card, attribution sources, no keys.
const html=fs.readFileSync(path.join(root,'dist/index.html'),'utf8');
assert.equal(html,fs.readFileSync(path.join(root,'dist/putt-club.html'),'utf8'));
assert(html.includes('<section id="world" class="page" hidden'),'world page');
assert(html.includes('data-page="world" data-art="earthball"'),'launcher card uses EarthBall art');
assert(!html.includes('data-bz-roadmap="earthball"'),'no coming-soon duplicate');
const tpl=html.match(/<template data-bz-game="world">(.*?)<\/template>/s)[1];
for(const f of ['world/vendor/maplibre-gl.js','world/vendor/maplibre-gl.css','world/places.js','world/world-geo-data.js','world/world-geo.js','world/world-voice.js','world/world-motion.js','world/world-game.js','world/world.css']){assert(tpl.includes(f),'lazy '+f);assert(fs.existsSync(path.join(root,'dist',f)),'file '+f);}
const entryAt=html.indexOf('console-controls/world-route.js'),appAt=html.indexOf('release/worldtour-1/app.js'),platformAt=html.indexOf('console-controls/platform.js');
assert(entryAt>platformAt&&entryAt<appAt,'route registers after the platform and before the first route');
assert(/valid=\[[^\]]*'world'[^\]]*\]/.test(html),'boot screen knows the route');
const game=fs.readFileSync(path.join(root,'dist/world/world-game.js'),'utf8');
assert(!/[?&](key|apikey|access_token|token)=/i.test(game),'no API keys in the client');
assert(!/navigator\.bluetooth|requestDevice/.test(game),'no second Bluetooth connection');
for(const id of ['worldRail','worldZoomIn','worldZoomOut','worldSpace','worldFound','worldFoundName'])assert(html.includes('id="'+id+'"'),'element '+id);
assert(tpl.indexOf('world-geo-data.js')<tpl.indexOf('world-geo.js')&&tpl.indexOf('world-geo.js')<tpl.indexOf('world-game.js'),'geo loads before the game');
assert(/if\(a==='menu'&&\['spin','place','earth'\]\.includes\(state\)\)\{openPause\(\);return;\}/.test(game),'shake opens the pause menu');
assert(/if\(a==='select'\)stepNorth\(1\);else if\(a==='back'\)stepNorth\(-1\);/.test(game),'green tap steps north, toss steps south');
assert(/else if\(a==='right'\)zoomStep\(1\);else if\(a==='left'\)zoomStep\(-1\);/.test(game),'red zooms in, blue zooms out');
assert(/BallZPauseMenu\?\.create\(\{owner:'world'/.test(game)&&/label:'Keep playing'/.test(game)&&/label:'Leave'/.test(game),'pause menu has Keep playing and Leave');
assert(/state==='spin'&&!pauseMenu\?\.open/.test(game),'the globe holds still while paused');
assert(!/fetch\([^)]*nominatim|reverse/i.test(game),'no online reverse geocoder');
assert(fs.existsSync(path.join(root,'dist/world/vendor/MAPLIBRE-LICENSE.txt')));
assert(!fs.readFileSync(path.join(root,'dist/world/vendor/maplibre-gl.js'),'utf8').includes('sourceMappingURL'),'no missing source map requests');

// The whole globe loads in color before the first spin, with no intro line or grey globe.
assert(html.includes('id="worldLoading"')&&html.includes('id="worldLoadingFill"'),'loading screen');
assert(/PRELOAD_Z=3/.test(game)&&/areTilesLoaded\(\)/.test(game)&&/setTimeout\(setGlobeReady,PRELOAD_MS\)/.test(game),'preloads the space view and never traps play');
assert(/if\(!active\|\|!ready\|\|!globeReady\)return/.test(game)&&/if\(!globeReady\)return;if\(state==='place'\)/.test(game),'no spin until the globe is ready');
assert(!/grey:ui\.map/.test(game)&&!/Spin your ball like a top|Spin the globe!|Twist it like a top/.test(game),'no grey globe or intro line');

// Route adapter delegates through the shared platform.
global.window=global;const registered={};global.BallZPlatform={register:(id,a)=>{registered[id]=a;}};
const calls=[];global.BallZWorld={phase:r=>calls.push(['phase',r]),enter:(p,r)=>calls.push(['enter',p,r]),leave:n=>calls.push(['leave',n]),suspend:r=>calls.push(['suspend',r]),sample:()=>calls.push(['sample'])};
require(path.join(root,'dist/console-controls/world-route.js'));
const a=registered.world;assert(a,'registered');a.phase(true);a.enter('home');a.sample([0,0,0],[0,0,0],.01,[1,0,0,0]);a.suspend('hidden');a.leave('home');
assert.deepStrictEqual(calls.map(c=>c[0]),['phase','enter','sample','suspend','leave']);assert.deepStrictEqual(calls[1],['enter','home',true]);
console.log('Spin the World: fling, glide, clicks, single landing, browse vs spin, deadzone, reverse, latitude tilt, twist, demo fling, look-around, zoom-scaled spins, zoomed glide, where-am-I lookup, Ryan lines, '+W.places.length+' places, wiring and route adapter passed.');

// Load ahead: the predicted stop matches where a coasting spin really lands,
// and the tile picker covers that spot nearest-first.
{const s=new M.Spinner({lng:10,lat:30});
 run(s,.25,[0,12,0],upright);run(s,.05,[0,0,0],upright);
 const guess=s.predictStop();
 const land=coast(s,10).find(e=>e.type==='land');
 assert(land,'the spin lands');
 const off=Math.abs(M.wrap(land.lng-guess.lng));
 assert(off<3,'predicted stop is close to the landing: '+off.toFixed(2)+'°');
 assert(near(guess.lat,land.lat,1e-9));
 const still=new M.Spinner({lng:5,lat:-12});const p=still.predictStop();assert(p.lng===5&&p.lat===-12,'a resting globe predicts its own spot');
 const tiles=M.tilesAround(0,0,4,3,3);
 assert.deepStrictEqual(tiles[0],{z:4,x:8,y:8},'nearest tile first');
 assert.equal(tiles.length,9);
 const edge=M.tilesAround(0,179.9,3,3,1);assert(edge.some(t=>t.x===0)&&edge.some(t=>t.x===7),'wraps across the date line');
 assert(M.tilesAround(85,0,2,3,3).every(t=>t.y>=0&&t.y<4),'never past the poles');
 const game=fs.readFileSync(path.join(root,'dist/world/world-game.js'),'utf8');
 assert(/loadAhead\(\);\n\s*for\(const e of spinner\.step/.test(game),'the frame loop loads ahead while spinning');}
console.log('world load-ahead ok');
// Close-up photos: where Esri has none, use the nearest zoomed-out photo.
{const first=M.tileFallback(18,1000,2000,new Set());
 assert.deepStrictEqual(first[0],{z:18,x:1000,y:2000,d:0},'tries the tile itself first');
 assert.deepStrictEqual(first[1],{z:17,x:500,y:1000,d:1},'then its parent');
 assert.equal(first.length,9,'up to 8 levels out');
 const known=new Set([M.tileKey(17,500,1000)]),skip=M.tileFallback(18,1001,2001,known);
 assert.deepStrictEqual(skip[0],{z:16,x:250,y:500,d:2},'skips a parent already known to be missing, and the tile under it');
 assert(M.tileFallback(2,1,1,new Set()).every(t=>t.z>=0),'never below zoom 0');
 assert.deepStrictEqual(M.tileCrop(1001,2001,1),{sx:128,sy:128,s:128},'bottom-right quarter of the parent');
 assert.deepStrictEqual(M.tileCrop(1000,2003,2),{sx:0,sy:192,s:64});
 assert.equal(M.tileCrop(5,5,9).s,1,'never smaller than one pixel');
 const game=fs.readFileSync(path.join(root,'dist/world/world-game.js'),'utf8');
 assert(/blankTile=false/.test(game)&&/addProtocol\('ballzsat'/.test(game),'missing close-ups come back as 404 and fall back to a parent photo');}
console.log('world close-up photos ok');
// Mountains: tilt less while the camera is too close to (or inside) a slope.
{const room=M.cameraRoom(17.5,0);assert(room>50&&room<150,'about 200 pixels of room at street zoom: '+room);
 assert(M.cameraRoom(10,0)>room*100,'more room when farther out');
 let lift=0;for(let i=0;i<60;i++)lift=M.nextLift(lift,-500,room,1/60);
 assert(lift>=50-1e-9,'inside a hill: flattens fully within a second');
 assert.equal(M.nextLift(20,room*1.5,room,1/60),20,'holds while the room is just enough');
 assert(M.nextLift(20,room*3,room,1/60)<20,'tilts back once there is plenty of room');
 assert.equal(M.nextLift(0,room*3,room,1/60),0);
 assert.equal(M.nextLift(10,NaN,room,1/60),10,'no reading: no change');
 assert(Math.abs(M.groundMetres(-13.2,-72.5,-13.20307,-72.5)-342)<2,'metres between nearby points');
 assert(Math.abs(M.cameraAltitude(4649,342,50)-4936)<2,'camera height from the tilt');
 assert.equal(M.cameraAltitude(100,0,0),Infinity,'looking straight down is always clear');
 assert(M.cameraAltitude(4290,340,50)<4645,'the Andes case: camera below the slope behind it');
 const game=fs.readFileSync(path.join(root,'dist/world/world-game.js'),'utf8');
 assert(/stepLift\(dt,nz,spinner\.lat\)/.test(game),'the roaming camera keeps clear of the ground');}
console.log('world mountain camera ok');

// North/south steps: green tap and toss glide one step and settle there exactly.
{const s=new M.Spinner({lng:0,lat:10});
 s.nudge(20);coast(s,3);assert(near(s.lat,30,1e-6),'a step north settles 20° up: '+s.lat);
 s.nudge(-20);s.nudge(-20);coast(s,3);assert(near(s.lat,-10,1e-6),'two quick steps south add up: '+s.lat);
 s.nudge(200);coast(s,4);assert(near(s.lat,85,1e-6),'never past the top');
 s.nudge(-5);s.resume(0,0);coast(s,2);assert.equal(s.lat,0,'a resume cancels a step in progress');
 s.nudge(NaN);coast(s,1);assert.equal(s.lat,0);}
console.log('world north/south steps ok');

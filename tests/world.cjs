// Spin the World: free flight, turning, places, voice and page wiring.
const assert=require('assert'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..');
const M=require(path.join(root,'dist/world/world-motion.js'));
const W=require(path.join(root,'dist/world/places.js'));
const near=(a,b,e=1e-6)=>Math.abs(a-b)<=e;
const dt=1/800,FRAME=1/60,D=Math.PI/180;
const ax=(a,t)=>{const k=Math.sin(t*D/2);return[Math.cos(t*D/2),a[0]*k,a[1]*k,a[2]*k];};
const mul=(a,b)=>[a[0]*b[0]-a[1]*b[1]-a[2]*b[2]-a[3]*b[3],a[0]*b[1]+a[1]*b[0]+a[2]*b[3]-a[3]*b[2],a[0]*b[2]-a[1]*b[3]+a[2]*b[0]+a[3]*b[1],a[0]*b[3]+a[1]*b[2]-a[2]*b[1]+a[3]*b[0]];
// A pair of hands: lean in the room (side: right, fwd: away), on top of a heading and a grip (blue left).
const pose=(side=0,fwd=0,yaw=0,grip=ax([0,0,1],90))=>mul(mul(mul(ax([0,0,1],-side),ax([1,0,0],-fwd)),ax([0,1,0],yaw)),grip);
function hold(f,seconds,q,{spin=0,span=40,space=false,wobble=.08}={}){const ev=[];let h=0;const yaw0=hold.yaw||0;for(let t=0;t<seconds;t+=FRAME){for(let k=0;k<13;k++){h+=spin*FRAME/13;const qq=typeof q==='function'?q(yaw0+h):q,up=M.upFromQuat(qq);f.push(up.map(v=>v*spin*D+(spin?0:wobble)),qq,FRAME/13);}ev.push(f.step(FRAME,span,space));}return ev.filter(Boolean);}
const flyer=o=>{const f=new M.Flyer({lat:0,lng:0,...o});hold(f,.4,pose());assert(f.ready,'a short calm moment is enough to start');return f;};

// Quaternion helpers: identity means blue pole up (calibration pose).
assert.deepStrictEqual(M.upFromQuat([1,0,0,0]).map(v=>+v.toFixed(6)),[0,1,0]);
const flip=M.upFromQuat([0,1,0,0]);assert(near(flip[1],-1,1e-9),'upside down: red pole up');
assert.equal(M.upFromQuat([NaN,0,0,0]),null);assert.equal(M.upFromQuat([1,0,0]),null);
assert(near(M.yawRate([0,3,0],[0,1,0]),3));assert(near(M.yawRate([3,0,0],[0,1,0]),0));
assert.equal(M.wrap(190),-170);assert.equal(M.wrap(-190),170);

// Lean = fly that way, in all four directions; more lean is faster.
for(const [name,side,fwd,east,north] of [['left',-25,0,-1,0],['right',25,0,1,0],['forward',0,25,0,1],['back',0,-25,0,-1]]){
 const f=flyer();hold(f,1,pose(side,fwd));
 assert.equal(Math.sign(Math.round(f.lng*10)),east,name+' lng '+f.lng);assert.equal(Math.sign(Math.round(f.lat*10)),north,name+' lat '+f.lat);
 const g=flyer();hold(g,1,pose(side*.6,fwd*.6));assert(Math.hypot(g.lat,g.lng)<Math.hypot(f.lat,f.lng)*.7,'less lean is slower: '+name);
}
// Level out = stop right there. Nothing drifts, coasts or lands, however long you wait.
{const f=flyer();hold(f,1,pose(30));hold(f,.6,pose());const lng=f.lng;assert.equal(f.speed,0);hold(f,20,pose());assert.equal(f.lng,lng,'the world waits');
 const s=flyer();hold(s,1,pose(30),{space:true,span:360});hold(s,.6,pose(),{space:true,span:360});const at=s.lng;hold(s,20,pose(),{space:true,span:360});assert.equal(s.lng,at,'also from space');}
// A small natural wobble is level.
{const f=flyer();hold(f,3,pose(5,4));assert.equal(f.lat,0);assert.equal(f.lng,0);}
// Speed is a share of the view: a street up close, an ocean from space.
{const a=flyer(),b=flyer();hold(a,1,pose(30),{span:.01});hold(b,1,pose(30),{span:360,space:true});assert(a.lng>0&&a.lng<.005,'street '+a.lng);assert(b.lng>15&&b.lng<45,'space '+b.lng);}

// Spin = turn exactly as far as the hands turned, then stop.
for(const space of [true,false]){const f=flyer(),ev=[];
 ev.push(...hold(f,1,y=>pose(0,0,y),{spin:180,space}));const turned=space?f.lng:f.bearing;
 assert(near(Math.abs(turned),180,4),'half a turn of the ball is half a turn: '+turned);
 hold(f,3,pose(0,0,180),{space});assert(near(space?f.lng:f.bearing,turned,1e-9),'no coasting');
 assert.equal(space?f.bearing:f.lng,0,space?'the globe turns, not the camera':'the camera turns, not the place');}
{const f=flyer();hold(f,2,y=>pose(0,0,y),{spin:180});assert(near(M.wrap(f.bearing),0,6),'two seconds at half a turn a second looks all the way around: '+f.bearing);}
{const f=flyer();hold(f,.5,y=>pose(0,0,y),{spin:-90});assert(f.bearing>40,'clockwise turns the view clockwise');}
// Spinning never flies away, and left is still left after the ball was spun around.
{const f=flyer();hold(f,1,y=>pose(6,6,y),{spin:400});assert(Math.hypot(f.lat,f.lng)<.2);}
for(const yaw of [90,180,270]){const f=flyer();hold(f,yaw/180,y=>pose(0,0,y),{spin:180,space:true});hold(f,.5,pose(0,0,yaw),{space:true});const lng=f.lng;hold(f,.8,pose(-25,0,yaw),{space:true});assert(M.wrap(f.lng-lng)<-1&&Math.abs(f.lat)<1,'left after '+yaw+': '+M.wrap(f.lng-lng)+','+f.lat);}
// Forward is up the screen, whichever way you are looking.
{const f=flyer({bearing:90});hold(f,1,pose(0,25));assert(f.lng>1&&Math.abs(f.lat)<.3,'looking east, forward flies east');}
// A tumble in the hands is a new grip, not a direction; a ball put down stops.
{const f=flyer();hold(f,.3,pose(85));hold(f,.6,pose(85));const lng=f.lng;hold(f,2,pose(85));assert(near(f.lng,lng,.05),'a new grip is level');
 const g=flyer();hold(g,.5,pose(20));hold(g,3,pose(20),{wobble:0});const at=g.lng;hold(g,3,pose(20),{wobble:0});assert(near(g.lng,at,1e-6),'a ball on the table does not fly');}
// Lost signal, bad samples and the poles are safe.
{const f=flyer();hold(f,1,pose(30));for(let i=0;i<60;i++)f.step(FRAME,40,false);const lng=f.lng;for(let i=0;i<120;i++)f.step(FRAME,40,false);assert.equal(f.lng,lng,'no samples, no flight');
 f.push([NaN,0,0],pose(),dt);f.push([0,0,0],[NaN,0,0,0],dt);f.push([0,0,0],pose(),9);assert.equal(f.step(NaN),'');assert(Number.isFinite(f.lat));
 const p=flyer({lat:80});hold(p,5,pose(0,38));assert.equal(p.lat,82);}
// One 'stopped' per journey names the spot; sitting still says nothing.
{const f=flyer();const ev=[...hold(f,1,pose(30)),...hold(f,5,pose())];assert.deepStrictEqual(ev,['stopped']);assert.equal(hold(flyer(),5,pose()).length,0);}
// Keyboard: hold to fly, let go to stop.
{const f=new M.Flyer({lat:0,lng:0});f.steer(1,0);for(let i=0;i<60;i++)f.step(FRAME,40,false);assert(f.lng>1);f.steer(0,0);for(let i=0;i<60;i++)f.step(FRAME,40,false);assert.equal(f.speed,0);f.steer(0,0,90);for(let i=0;i<60;i++)f.step(FRAME,40,false);assert(near(f.bearing,90,2));}
assert(!/Math\.random/.test(fs.readFileSync(path.join(root,'dist/world/world-motion.js'),'utf8')+fs.readFileSync(path.join(root,'dist/world/world-game.js'),'utf8')),'nothing in the world is random');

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

// Zoom anywhere, and pins you can visit when they are in the ring.
{const gz=M.globeZoom(1280,720);
 assert(near(M.viewSpan(10,1024),360/1024*2,1e-9));
 assert.equal(M.pinRadius(gz,1280),8,'from space a pin is easy to catch');assert(M.pinRadius(17,1280)<.01,'up close it must be right there');
 assert.equal(M.nextZoom(gz,1,gz),gz+2);assert.equal(M.nextZoom(gz,-1,gz),gz,'never farther than space');assert.equal(M.nextZoom(17,1,gz),M.ZOOM.max);
 assert.deepStrictEqual([gz,gz+3,gz+7,gz+12].map(z=>M.zoomLevel(z,gz)),['space','country','city','street']);
}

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
for(const id of ['worldRail','worldZoomIn','worldZoomOut','worldSpace','worldFound','worldFoundName','worldAim','worldVisit','worldCard'])assert(html.includes('id="'+id+'"'),'element '+id);
assert(tpl.indexOf('world-geo-data.js')<tpl.indexOf('world-geo.js')&&tpl.indexOf('world-geo.js')<tpl.indexOf('world-game.js'),'geo loads before the game');
assert(/'menu'/.test(game)&&/toSpace/.test(game),'shake flies back to space');
assert(!/fetch\([^)]*nominatim|reverse/i.test(game),'no online reverse geocoder');
assert(fs.existsSync(path.join(root,'dist/world/vendor/MAPLIBRE-LICENSE.txt')));
assert(!fs.readFileSync(path.join(root,'dist/world/vendor/maplibre-gl.js'),'utf8').includes('sourceMappingURL'),'no missing source map requests');

// Route adapter delegates through the shared platform.
global.window=global;const registered={};global.BallZPlatform={register:(id,a)=>{registered[id]=a;}};
const calls=[];global.BallZWorld={phase:r=>calls.push(['phase',r]),enter:(p,r)=>calls.push(['enter',p,r]),leave:n=>calls.push(['leave',n]),suspend:r=>calls.push(['suspend',r]),sample:()=>calls.push(['sample'])};
require(path.join(root,'dist/console-controls/world-route.js'));
const a=registered.world;assert(a,'registered');a.phase(true);a.enter('home');a.sample([0,0,0],[0,0,0],.01,[1,0,0,0]);a.suspend('hidden');a.leave('home');
assert.deepStrictEqual(calls.map(c=>c[0]),['phase','enter','sample','suspend','leave']);assert.deepStrictEqual(calls[1],['enter','home',true]);
console.log('Spin the World: lean to fly, level stops, 1:1 turns, left stays left, new grips, put-down ball, lost signal, keyboard, zoom, pins, where-am-I lookup, Ryan lines, '+W.places.length+' places, wiring and route adapter passed.');

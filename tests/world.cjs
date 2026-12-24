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

// Red pole to the sky moves north, blue pole moves south, only while moving.
{const s=new M.Spinner({lng:0,lat:0});
 run(s,1.5,[0,.2,.6],[0,-1,0]);assert(s.lat>45,'red up heads north: '+s.lat);
 run(s,2.5,[0,.2,.6],[0,1,0]);assert(s.lat<-45,'blue up heads south: '+s.lat);
 const lat=s.lat;run(s,2,[0,0,0],[0,-1,0]);assert(near(s.lat,lat,2),'a resting ball keeps its latitude');}

// The deliberate twist gesture used to spin again from the place card.
{const s=new M.Spinner();
 run(s,.05,[0,6,0],upright);assert(!s.takeTwist(),'a flick is not a twist');
 run(s,.3,[0,6,0],upright);assert(s.takeTwist(),'a real twist is detected');assert(!s.takeTwist(),'taken once');}

// Mouse/keyboard fling and idle drift.
{const s=new M.Spinner({lng:0,lat:0});
 s.fling(1);assert(s.spinning&&s.speed>=480*.2);
 assert.equal(coast(s,10).filter(e=>e.type==='land').length,1);
 const lng=s.lng;coast(s,6);assert(s.lng!==lng,'idle globe drifts slowly');assert(coast(s,4).every(e=>e.type!=='spin'),'drift is not a spin');}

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

// Page wiring: route, lazy bundle, launcher card, attribution sources, no keys.
const html=fs.readFileSync(path.join(root,'dist/index.html'),'utf8');
assert.equal(html,fs.readFileSync(path.join(root,'dist/putt-club.html'),'utf8'));
assert(html.includes('<section id="world" class="page" hidden'),'world page');
assert(html.includes('data-page="world" data-art="earthball"'),'launcher card uses EarthBall art');
assert(!html.includes('data-bz-roadmap="earthball"'),'no coming-soon duplicate');
const tpl=html.match(/<template data-bz-game="world">(.*?)<\/template>/s)[1];
for(const f of ['world/vendor/maplibre-gl.js','world/vendor/maplibre-gl.css','world/places.js','world/world-motion.js','world/world-game.js','world/world.css']){assert(tpl.includes(f),'lazy '+f);assert(fs.existsSync(path.join(root,'dist',f)),'file '+f);}
const entryAt=html.indexOf('console-controls/world-route.js'),appAt=html.indexOf('release/worldtour-1/app.js'),platformAt=html.indexOf('console-controls/platform.js');
assert(entryAt>platformAt&&entryAt<appAt,'route registers after the platform and before the first route');
assert(/valid=\[[^\]]*'world'[^\]]*\]/.test(html),'boot screen knows the route');
const game=fs.readFileSync(path.join(root,'dist/world/world-game.js'),'utf8');
assert(!/[?&](key|apikey|access_token|token)=/i.test(game),'no API keys in the client');
assert(!/navigator\.bluetooth|requestDevice/.test(game),'no second Bluetooth connection');
assert(fs.existsSync(path.join(root,'dist/world/vendor/MAPLIBRE-LICENSE.txt')));
assert(!fs.readFileSync(path.join(root,'dist/world/vendor/maplibre-gl.js'),'utf8').includes('sourceMappingURL'),'no missing source map requests');

// Route adapter delegates through the shared platform.
global.window=global;const registered={};global.BallZPlatform={register:(id,a)=>{registered[id]=a;}};
const calls=[];global.BallZWorld={phase:r=>calls.push(['phase',r]),enter:(p,r)=>calls.push(['enter',p,r]),leave:n=>calls.push(['leave',n]),suspend:r=>calls.push(['suspend',r]),sample:()=>calls.push(['sample'])};
require(path.join(root,'dist/console-controls/world-route.js'));
const a=registered.world;assert(a,'registered');a.phase(true);a.enter('home');a.sample([0,0,0],[0,0,0],.01,[1,0,0,0]);a.suspend('hidden');a.leave('home');
assert.deepStrictEqual(calls.map(c=>c[0]),['phase','enter','sample','suspend','leave']);assert.deepStrictEqual(calls[1],['enter','home',true]);
console.log('Spin the World: fling, glide, clicks, single landing, browse vs spin, deadzone, reverse, latitude tilt, twist, demo fling, look-around, '+W.places.length+' places, wiring and route adapter passed.');

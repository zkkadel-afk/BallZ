const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const M=require('../dist/console-shell/arcade-music');
assert.deepEqual(M.tracks,['double-bounce','coconut-cove','paper-kites','turbo-tags','open-road','first-light','window-seat','neon-relay','moonlit-pool']);
const count=M.tracks.length,source=i=>M.tracks[i]+'.mp3';
assert.equal(M.sceneRoute({home:true,visible:[]}), 'home');
assert.equal(M.sceneRoute({hidden:true,home:true}),null);
assert.equal(M.sceneRoute({visible:['studio']}),null,'diagnostic pages have no soundtrack');
for(const game of ['golf','price','color','spin','twin','bowling','trivia','racing','basketball']){assert.equal(M.sceneRoute({visible:[game]}),game);assert(M.collections[game].length>=2);assert(M.menuScene({menu:game,visible:true,lobby:false}));}
assert.equal(M.sceneRoute({visible:['court-games']}),'basketball');
const allSongs=Object.values(M.collections).flat();assert.equal(new Set(allSongs).size,allSongs.length,'no track shared between game identities');
// Simulate three full rotations across independent page loads with deterministic random values.
// Even an RNG that always returns zero cannot repeat the previous track.
const values=new Map(),storage={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)};
const selections=Array.from({length:count*3},()=>M.createPlaylist(storage,()=>0).next());
for(let i=1;i<selections.length;i++)assert.notEqual(selections[i],selections[i-1]);
for(let i=0;i<selections.length;i+=count)assert.equal(new Set(selections.slice(i,i+count)).size,count);
const fresh=()=>M.createPlaylist(null,()=>.99999);
const playlist=fresh(),cycle=Array.from({length:count*2},()=>playlist.next());
assert.equal(new Set(cycle.slice(0,count)).size,count);assert.equal(new Set(cycle.slice(count)).size,count);assert.notEqual(cycle[count-1],cycle[count]);
const migrated=M.createPlaylist({getItem:()=>JSON.stringify({last:'afterglow',remaining:['night-swim']}),setItem(){}},()=>0);assert.equal(new Set(Array.from({length:count},()=>migrated.next())).size,count);
// A saved playlist from before removal must never select Side Quest again.
for(const old of [{last:'side-quest',remaining:['moonlit-pool']},{last:'first-light',remaining:['side-quest','moonlit-pool']}]){
 const previous=M.createPlaylist({getItem:()=>JSON.stringify(old),setItem(){}},()=>0);
 assert(Array.from({length:count*2},()=>previous.next()).every(song=>M.tracks.includes(song)&&song!=='side-quest'));
}
const unavailable={getItem(){throw Error('storage unavailable')},setItem(){throw Error('storage unavailable')}};
assert(M.tracks.includes(M.createPlaylist(unavailable).next()));
let playing=false,plays=0,loads=0,pauses=0,saved,events={},timers=new Map(),clock=0,src='';
const audio={volume:0,addEventListener(k,f){events[k]=f;},getAttribute(){return src;},set src(x){src=x;},removeAttribute(){src='';},load(){loads++;},play(){playing=true;plays++;return Promise.resolve();},pause(){playing=false;pauses++;}};
const api=M.create({audio,trackURL:n=>n+'.mp3',start:0,save:v=>saved=v,timer:f=>{timers.set(++clock,f);return clock;},cancel:id=>timers.delete(id)});
const flush=async()=>{await Promise.resolve();for(let i=0;i<16;i++)for(const f of [...timers.values()])f();};
(async()=>{
 api.scene(true);assert.equal(plays,0,'playback waits for explicit unlock attempt');
 api.unlock();await flush();assert(playing&&Math.abs(audio.volume-.25)<.001);assert.equal(src,source(0));assert.equal(audio.preload,'auto');
 api.scene(true);assert.equal(plays,1,'lobby navigation preserves playback');
 const beforeDuck=plays,duckTrack=api.track;api.setNarrating(true);await flush();assert(Math.abs(audio.volume-.10)<.001);assert.equal(plays,beforeDuck);assert.equal(api.track,duckTrack);api.setNarrating(false);await flush();assert(Math.abs(audio.volume-.25)<.001);
 for(let i=1;i<=count;i++){events.ended();await flush();assert.equal(src,source(i%count));}
 api.scene(false,true);assert(!playing&&audio.volume===0,'leaving the lobby pauses immediately without a fade');
 await flush();assert(!playing&&audio.volume===0);
 api.scene(true);await flush();assert(playing&&src===source(0));
 api.setEnabled(false);await flush();assert(!playing&&saved===false);
 api.setEnabled(true);await flush();assert(playing&&saved===true);
 // Manual skip changes the song immediately; muted skip advances without playing.
 const priorLoads=loads;api.next();await flush();assert.equal(src,source(1));assert(playing);assert.equal(loads,priorLoads,'active skip needs no empty native load');
 api.setEnabled(false);await flush();const mutedPlays=plays;
 api.next();await flush();assert.equal(api.track,M.tracks[2]);assert.equal(src,'');assert.equal(plays,mutedPlays);assert.equal(audio.preload,'none');
 api.setEnabled(true);await flush();assert.equal(src,source(2));assert(playing);
 api.suspend();assert(!playing&&audio.volume===0);
 const suspendedPlays=plays;api.next();await flush();assert.equal(src,'');assert.equal(plays,suspendedPlays);
 api.scene(true);await flush();assert(playing&&src===source(3));
 // Production mount uses the persisted shuffled bag, and the visible button
 // advances it while leaving the mute preference and scene gate authoritative.
 let visibilityUpdates=0,skipHidden=true;
 const skip={get hidden(){return skipHidden;},set hidden(value){visibilityUpdates++;skipHidden=value;},title:'',addEventListener(type,fn){this[type]=fn}},home={hidden:false},trivia={hidden:true},triviaLobby={hidden:false},price={hidden:true},priceLobby={hidden:false},court={hidden:true},cgLobby={hidden:false};
 let docHandlers={},observer;const mockStorage=new Map();
 const d={readyState:'complete',body:{dataset:{}},hidden:false,getElementById:id=>({bzNextSong:skip,home,trivia,triviaLobby,price,priceLobby,'court-games':court,cgLobby})[id]||null,addEventListener:(event,fn)=>docHandlers[event]=fn};
 global.MutationObserver=class{constructor(cb){observer=cb;}observe(){}};
 const readStorage={getItem:k=>mockStorage.get(k)||null,setItem:(k,v)=>mockStorage.set(k,v)};
 const w={Audio:class{constructor(){this.src='';this.volume=0;}getAttribute(){return this.src;}removeAttribute(){this.src='';}load(){}play(){return Promise.resolve();}pause(){}addEventListener(){}},localStorage:readStorage,addEventListener(){},BallZMasterSound:{muted:true,subscribe(){}}};
 const mounted=M.mount(w,d,'https://example.com/console-shell/arcade-music.js');
 assert(!skip.hidden);assert.equal(visibilityUpdates,1);for(let i=0;i<100;i++)observer();assert.equal(visibilityUpdates,1,'stable lobby must not write hidden repeatedly');const beforeSkip=mounted.track;skip.click();assert.notEqual(mounted.track,beforeSkip);assert.equal(mounted.enabled,false);
 assert.match(skip.title,/Next song/);home.hidden=true;observer();assert(skip.hidden);home.hidden=false;observer();assert(!skip.hidden);assert.equal(visibilityUpdates,3);
 home.hidden=true;trivia.hidden=false;observer();assert(!skip.hidden,'Trivia pregame lobby is eligible');assert.equal(mounted.route,'trivia');const triviaSong=mounted.track;triviaLobby.hidden=true;observer();assert(!skip.hidden,'game music continues');assert.equal(mounted.track,triviaSong,'same game retains its song across play');
 trivia.hidden=true;price.hidden=false;d.body.dataset.bzGameMenu='price';observer();assert(!skip.hidden,'price lobby is eligible');assert.equal(mounted.route,'price');assert(M.collections.price.includes(mounted.track));priceLobby.hidden=true;observer();assert(!skip.hidden,'Price continues its own soundtrack');
 price.hidden=true;court.hidden=false;observer();assert(!skip.hidden,'basketball picker plays basketball music');assert.equal(mounted.route,'basketball');const courtSong=mounted.track;cgLobby.hidden=true;observer();assert(!skip.hidden,'basketball gameplay keeps its soundtrack');assert.equal(mounted.track,courtSong);cgLobby.hidden=false;observer();assert(!skip.hidden,'basketball setup keeps the same track');
 d.hidden=true;home.hidden=false;observer();assert(skip.hidden,'backgrounded tabs must be silent');
 delete global.MutationObserver;
 for(const name of M.tracks){const file=path.join(__dirname,'../dist/console-shell/music',name+'.mp3');assert(fs.statSync(file).size>750000,name);}
 for(const name of ['index','putt-club']){const html=fs.readFileSync('dist/'+name+'.html','utf8');const music=html.indexOf('arcade-music.js?v=no-side-quest-1'),consoleScript=html.indexOf('console-shell/console.js?');assert(music>=0&&consoleScript>music);assert(html.indexOf('music-catalog.js?v=game-soundtrack1')<music);assert(!html.includes('id="bzNextSong"'), "No next-song option in the console");}
 for(const song of M.catalog){assert(song.title&&song.artist&&song.source.startsWith('https://')&&song.licenseUrl.startsWith('https://'));assert(fs.statSync(path.join(__dirname,'../dist/console-shell/music',song.file)).size>50000, 'bundled '+song.title);}
 // Fade between real game collections; while a transition is in progress,
 // narration and rapid routes must affect the desired song, not revive old audio.
 api.selectRoute('basketball');await flush();assert.equal(api.route,'basketball');assert(M.collections.basketball.includes(api.track));assert.equal(src,api.track+'.mp3');await flush();assert(Math.abs(audio.volume-.23)<.001);
 api.setNarrating(true);await flush();assert(Math.abs(audio.volume-.092)<.001);
 api.selectRoute('racing');api.selectRoute('golf');await flush();await flush();assert.equal(api.route,'golf');assert(M.collections.golf.includes(api.track));assert.equal(src,api.track+'.mp3');assert(Math.abs(audio.volume-.072)<.001);
 api.selectRoute('price');api.setGameMix('price',{enabled:false,gain:1});await flush();assert(!playing&&audio.volume===0,'price game local music mute honored');
 api.setGameMix('price',{enabled:true,gain:.5});await flush();assert(playing);assert(M.collections.price.includes(api.track));assert(Math.abs(audio.volume-.038)<.001);
 api.selectRoute(null);assert(!playing&&audio.volume===0,'hidden route silences music');
 api.selectRoute('bowling');await flush();assert(playing&&M.collections.bowling.includes(api.track));api.setEnabled(false);assert(!playing);
 console.log('Persistent soundtrack bags, licensed bundled game assets, route-specific play, cross-route fade, narration duck, price local volume, muted skip and background suspension verified.');
})().catch(e=>{console.error(e);process.exitCode=1;});

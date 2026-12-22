/* One licensed, level-matched soundtrack owner for the arcade and flagship games.
   A single native media element avoids overlapping songs and keeps Ball2 input
   responsive; only the current route's track is buffered. */
(function(root,factory){
 const catalog=typeof module==='object'&&module.exports?require('./music-catalog.js'):root.BallZMusicCatalog;
 const api=factory(catalog||[]);
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BallZArcadeMusic=api.mount(root,document,document.currentScript.src);
})(typeof globalThis!=='undefined'?globalThis:this,function(catalog){
 'use strict';
 const tracks=['double-bounce','coconut-cove','paper-kites','turbo-tags','open-road','first-light','window-seat','neon-relay','side-quest','moonlit-pool'];
 const routeNames={home:'BallZ lobby',basketball:'Basketball',bowling:'Bowling Club',golf:'Putt Club',racing:'Racing',price:'Price This!',trivia:'Trivia',color:'Color Rush',spin:'Spin Vault',twin:'Ball Twin'};
 const collections={home:tracks};
 for(const song of catalog)(collections[song.game]??=[]).push(song.id);
 const songById=Object.fromEntries(catalog.map(s=>[s.id,s]));
 const volume=.25, playlistKey='ballz.arcadePlaylist.v2', preferenceKey='ballz.musicEnabled.v1';
 // Music is always a background layer -- retain space for cues, rumble and
 // Ryan's narration. The files themselves are matched to -24 LUFS.
 const levels={home:volume,basketball:.23,bowling:.21,golf:.18,racing:.23,price:.19,trivia:.19,color:.22,spin:.21,twin:.18};
 const cap=n=>Math.max(0,Math.min(1,n));
 function createPlaylist(storage,random=Math.random,list=tracks,key=playlistKey,signature=null){
  let last=null,remaining=[];
  try{const saved=JSON.parse(storage?.getItem(key)||'null');if(saved&&list.includes(saved.last)&&Array.isArray(saved.remaining)){last=saved.last;remaining=[...new Set(saved.remaining.filter(n=>list.includes(n)&&n!==last))];}}catch{}
  function refill(){
   remaining=[...list];
   for(let i=remaining.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[remaining[i],remaining[j]]=[remaining[j],remaining[i]];}
   // Recognizable original theme on the first entry, thereafter a bag that
   // visits each song exactly once and never repeats across reloads.
   if(last===null&&signature&&remaining.includes(signature)){remaining.splice(remaining.indexOf(signature),1);remaining.unshift(signature);}
   if(remaining.length>1&&remaining[0]===last){const j=1+Math.floor(random()*(remaining.length-1));[remaining[0],remaining[j]]=[remaining[j],remaining[0]];}
  }
  function next(){if(!remaining.length)refill();last=remaining.shift();try{storage?.setItem(key,JSON.stringify({last,remaining}));}catch{}return last;}
  return {next};
 }
 function menuScene({hidden,menu,home,lobby,visible}){
  return !hidden&&(!!home||!!visible&&(['court-games','basketball'].includes(menu)?!!collections.basketball:!!collections[menu]));
 }
 function sceneRoute({hidden,home,visible=[]}){
  if(hidden)return null;if(home)return 'home';
  const game=visible.find(id=>id==='court-games'||!!collections[id]);
  return game==='court-games'?'basketball':game||null;
 }
 function create({audio,trackURL,start=0,playlist=null,playlists={},enabled=true,timer=setInterval,cancel=clearInterval,save=()=>{},onTrack=()=>{}}){
  let route='home',list=collections.home,index=start%tracks.length,selected=playlist?playlist.next():tracks[index],loaded=null;
  let active=false,unlocked=false,narrating=false,fade=null,playing=false,switching=false,request=0,failed=0;
  const mixes={};onTrack(selected,route);
  audio.preload='none';audio.volume=0;audio.loop=false;
  const routeEnabled=()=>mixes[route]?.enabled!==false;
  const want=()=>active&&unlocked&&enabled&&routeEnabled();
  const mixedVolume=()=>cap((levels[route]??volume)*(mixes[route]?.gain??1)*(narrating?.40:1));
  function clear(){if(fade!==null){cancel(fade);fade=null;}}
  function fadeTo(target,done,steps=15){
   clear();const from=audio.volume;let n=0;
   if(Math.abs(from-target)<.001){audio.volume=target;done?.();return;}
   fade=timer(()=>{n++;audio.volume=cap(from+(target-from)*Math.min(n/steps,1));if(n>=steps){clear();done?.();}},40);
  }
  function pause(immediate=false){
   ++request;playing=false;switching=false;audio.preload='none';
   const stop=()=>{if(!want()||immediate)audio.pause();};
   if(immediate){clear();audio.volume=0;stop();}else fadeTo(0,stop);
  }
  function play(){
   if(!want()||playing||switching)return;
   clear();audio.preload='auto';
   if(loaded!==selected||!audio.getAttribute('src')){audio.src=trackURL(selected);loaded=selected;}
   const token=++request;playing=true;
   Promise.resolve(audio.play()).then(()=>{
    if(token!==request||!want()){if(!want())audio.pause();return;}
    failed=0;fadeTo(mixedVolume());
   }).catch(()=>{if(token===request){playing=false;audio.volume=0;}});
  }
  function swap(){
   clear();++request;switching=false;playing=false;audio.volume=0;audio.pause();
   if(want()){play();}
   else{audio.preload='none';if(audio.getAttribute('src')){audio.removeAttribute('src');audio.load();}loaded=null;}
  }
  function changeTrack(name,smooth=true){
   selected=name;onTrack(selected,route);
   const canFade=smooth&&want()&&playing&&audio.volume>.01;
   ++request;if(canFade){switching=true;fadeTo(0,swap,7);}else swap();
  }
  function chooseNext(){
   const bag=route==='home'?playlist:playlists[route];
   if(bag)return bag.next();
   index=(index+1)%list.length;return list[index];
  }
  function advance(smooth=true){
   if(failed>=list.length){pause(true);return;}
   changeTrack(chooseNext(),smooth);
  }
  function scene(value,immediate=false){
   const next=!!value;if(active===next)return;active=next;
   if(want())play();else pause(immediate);
  }
  audio.addEventListener('ended',()=>{failed=0;if(!switching)advance(false);});
  audio.addEventListener('error',()=>{if(audio.getAttribute('src')&&want()&&!switching){failed++;advance(false);}});
  return {
   get enabled(){return enabled;},get track(){return selected;},get route(){return route;},
   next(){failed=0;advance();},
   setEnabled(value){const next=!!value;if(enabled===next)return;enabled=next;save(enabled);if(want())play();else pause(true);},
   setNarrating(value){const next=!!value;if(narrating===next)return;narrating=next;if(want()&&playing&&!switching)fadeTo(mixedVolume(),null,next?5:12);},
   setGameMix(game,{enabled:allowed=true,gain=1}={}){
    const next={enabled:!!allowed,gain:Number.isFinite(gain)?Math.max(0,Math.min(1.5,gain)):1};
    const old=mixes[game];if(old?.enabled===next.enabled&&old?.gain===next.gain)return;
    mixes[game]=next;if(game!==route)return;if(!want()){pause(true);return;}if(playing&&!switching)fadeTo(mixedVolume(),null,7);else play();
   },
   unlock(){unlocked=true;failed=0;play();},
   scene,
   selectRoute(next){
    if(!next||!collections[next]?.length){scene(false,true);return;}
    if(route===next){scene(true);return;}
    route=next;list=collections[next];index=-1;failed=0;active=true;
    changeTrack(chooseNext());
   },
   suspend(){active=false;pause(true);}
  };
 }
 const humanTitle=n=>songById[n]?.title||n.split('-').map(w=>w[0].toUpperCase()+w.slice(1)).join(' ');
 function credits(doc){
  const details=doc.createElement('details');details.className='bz-music-credits';
  const summary=doc.createElement('summary');summary.className='bz-menu-action';const title=doc.createElement('strong');title.textContent='Music credits';summary.append(title);details.append(summary);
  const body=doc.createElement('div');body.className='bz-music-credit-list';
  const note=doc.createElement('p');note.textContent='BallZ lobby: original BallZ music. Game tracks are licensed instrumentals; audio level and file format have been adjusted for play.';body.append(note);
  for(const [id,songs] of Object.entries(collections)){if(id==='home')continue;const h=doc.createElement('h3');h.textContent=routeNames[id];body.append(h);
   for(const songId of songs){const s=songById[songId];const line=doc.createElement('p');const source=doc.createElement('a');source.href=s.source;source.textContent=s.title+' — '+s.artist+' ('+new URL(s.source).hostname+')';source.target='_blank';source.rel='noopener noreferrer';const license=doc.createElement('a');license.href=s.licenseUrl;license.textContent=s.license;license.target='_blank';license.rel='noopener noreferrer';line.append(source,doc.createTextNode(' · '),license);body.append(line);}
  }
  details.append(body);return details;
 }
 function mount(win,doc,script){
  const master=win.BallZMasterSound;let storage;try{storage=win.localStorage;}catch{}
  let preference=true;try{preference=storage?.getItem(preferenceKey)!=='off';}catch{}
  const audio=new win.Audio(),get=id=>doc.getElementById(id),skip=get('bzNextSong');
  const playlists=Object.fromEntries(Object.entries(collections).filter(([id])=>id!=='home').map(([id,list])=>[id,createPlaylist(storage,Math.random,list,'ballz.music.'+id+'.v1')]));
  const api=create({audio,enabled:preference&&!master?.muted,playlist:createPlaylist(storage,Math.random,tracks,playlistKey,'first-light'),playlists,
   onTrack:name=>{if(skip)skip.title='Next song · '+humanTitle(name);},
   trackURL:name=>new URL('music/'+(songById[name]?.file||name+'.mp3')+'?v=game-soundtrack1',script).href});
  function setPreference(value){preference=!!value;try{storage?.setItem(preferenceKey,preference?'on':'off');}catch{}api.setEnabled(preference&&!master?.muted);}
  master?.subscribe(muted=>api.setEnabled(preference&&!muted));
  skip?.addEventListener('click',()=>{api.next();api.unlock();});
  const ids=['golf','price','color','spin','twin','bowling','trivia','racing','basketball','court-games'];
  function sync(){
   const route=sceneRoute({hidden:doc.hidden,home:get('home')?.hidden===false,visible:ids.filter(id=>get(id)?.hidden===false)});
   // A hidden launcher cannot expose its Skip button, but this still allows
   // the utility panel / in-game settings to know which playlist is active.
   if(skip&&skip.hidden===!!route)skip.hidden=!route;
   api.selectRoute(route);
  }
  function init(){
   win.BallZVoice?.subscribe?.(busy=>api.setNarrating(busy));
   const watcher=new MutationObserver(sync);
   for(const id of ['home',...ids]){const el=get(id);if(el)watcher.observe(el,{attributes:true,attributeFilter:['hidden']});}
   sync();api.unlock();
   if(doc.readyState!=='complete')win.addEventListener('load',()=>{sync();api.unlock();},{once:true});
  }
  const unlock=e=>{if(e.isTrusted){sync();api.unlock();}};
  doc.addEventListener('pointerdown',unlock,{capture:true,passive:true});doc.addEventListener('keydown',unlock,true);
  doc.addEventListener('visibilitychange',sync);win.addEventListener('pagehide',()=>api.suspend());win.addEventListener('pageshow',sync);
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',init,{once:true});else init();
  Object.defineProperties(api,{ownsGameMusic:{value:true},musicEnabled:{get:()=>preference},setMusicEnabled:{value:setPreference},credits:{value:()=>credits(doc)}});
  return api;
 }
 return {tracks,collections,catalog,routeNames,sceneRoute,menuScene,create,createPlaylist,mount};
});

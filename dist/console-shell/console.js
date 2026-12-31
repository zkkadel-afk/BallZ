/* BallZ cinematic shell: presentation and navigation only. Existing showPage(), engine, and game modules stay authoritative. */
(() => {
  'use strict';
  const home = document.getElementById('home');
  if (!home || home.querySelector('#bzConsole')?.dataset.hydrated==='true') return;
  const $ = id => document.getElementById(id);
  const scriptBase = new URL('.', document.currentScript.src);
  const art = (name,thumbnail=false) => new URL('art/'+(thumbnail?'thumb/':window.matchMedia('(max-width:650px)').matches?'mobile/':'')+name+'.webp',scriptBase).href;
  const storageKey = 'ballz-console-preferences-v1';
  let prefs = { sound: true, selected: 'golf', reduce: false, previews: true };
  try { const saved=JSON.parse(localStorage.getItem(storageKey)); if(saved && typeof saved==='object') prefs={...prefs,...saved}; } catch {}
  prefs.selected='golf';
  function save(){try{localStorage.setItem(storageKey, JSON.stringify(prefs));}catch{}}
  const flagshipIds=['golf','racing','court-games','bowling'];
  const retiredIds=new Set(['color','spin']);
  const moreGames={id:'more-games',title:'More Games',desc:'Play Big Catch, Smash Shop, Ball Pet, Trivia, 8 Ballz, Price This!, Spin the World and Labs',kind:'',library:true,hub:'games'};
  // Labs: the learning wing. Its tile lives inside More Games and opens Science Lab, Math Lab and Music Lab.
  const labsHub={id:'labs',title:'Labs',desc:'Science Lab, Math Lab and Music Lab. Learn by playing with your ball.',kind:'',library:true,hub:'labs'};
  const labIds=['science','math','music'];
  function featuredGames(entries){
    return [...flagshipIds.map(id=>entries.find(e=>e.id===id)).filter(Boolean),moreGames];
  }
  const catalogKey=title=>title.toLowerCase().replace(/[^a-z0-9]/g,'');
  const entries = [
    {id:'golf', title:'Putt Club', desc:'Roll or toss. Putt with precision.', image:'putt-club', kind:'Solo play'},
    {id:'price', title:'Price This!', desc:'Guess the price. Challenge the room.', image:'price-this', kind:'Solo & party'},
    {id:'twin', title:'Ball Twin', desc:'Your ball. Your movements. A virtual twin.', image:'ball-twin', kind:'Motion sandbox · Preview'}
  ].filter(e => $(e.id));
  // Preserve access to new games introduced later via the existing home card/router contract.
  for(const button of home.querySelectorAll('button[data-page]')){
    const id=button.dataset.page,heading=button.querySelector('h2,h3');
    if(!id || retiredIds.has(id) || !$(id) || !heading || ['home','lab','studio','tests','remote'].includes(id) || entries.some(e=>e.id===id))continue;
    entries.push({id,title:heading.textContent.trim(),desc:button.querySelector('p')?.textContent?.trim()||'Ready to play.',image:button.dataset.art||null,kind:button.dataset.kind||'Ready to play',multiplayer:button.dataset.multiplayer==='true'||button.dataset.multiplayerOnly==='true',multiplayerOnly:button.dataset.multiplayerOnly==='true',multiPage:button.dataset.multiPage||id});
  }
  const roadmap = Array.from(home.querySelectorAll('.roadmap-card')).map((card,i)=>{
    const title=card.querySelector('h3')?.textContent?.trim();
    if(!title)return null;
    return {id:'upcoming-'+title.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'-'+i,title,desc:card.querySelector('p')?.textContent?.trim()||'In development.',image:card.dataset.art||(title==='Sky Strike'?'sky-strike':null),kind:'Coming soon',coming:true,multiplayer:card.dataset.multiplayer==='true'||card.dataset.multiplayerOnly==='true',multiplayerOnly:card.dataset.multiplayerOnly==='true',legacyArt:card.querySelector('.roadmap-art')};
  }).filter(Boolean);
  if(!roadmap.some(x=>x.title==='Sky Strike')) roadmap.unshift({id:'upcoming-sky-strike',title:'Sky Strike',desc:'Toss your Ball2 upward to hit virtual birds flying overhead and rack up points.',image:'sky-strike',kind:'Coming soon',coming:true});
  // Released games may reuse their roadmap art, but must not appear twice in the library.
  for(const entry of entries){if(!entry.image)entry.image=roadmap.find(e=>catalogKey(e.title)===catalogKey(entry.title))?.image||null;}
  const planned=roadmap.filter(e=>!entries.some(entry=>catalogKey(entry.title)===catalogKey(e.title)));
  const soloEntries=entries.filter(e=>!e.multiplayerOnly),soloPlanned=planned.filter(e=>!e.multiplayerOnly);
  const multiEntries=entries.filter(e=>e.multiplayer),multiPlanned=planned.filter(e=>e.multiplayer);
  // The featured shelf is fixed. The library contains playable extras only,
  // not flagship duplicates, experiments, retired games or roadmap items.
  const bowling=soloEntries.find(e=>e.id==='bowling');if(bowling)bowling.title='Bowling';
  const extras=soloEntries.filter(e=>!flagshipIds.includes(e.id)&&e.id!=='twin'&&!labIds.includes(e.id));
  const labEntries=labIds.map(id=>soloEntries.find(e=>e.id===id)).filter(Boolean);
  const libraryEntries=[...['pet','trivia','price'].map(id=>extras.find(e=>e.id===id)).filter(Boolean),...extras.filter(e=>!['pet','trivia','price'].includes(e.id)),labsHub];
  const featured=featuredGames(soloEntries),all=[...soloEntries,labsHub,moreGames];
  // The 2-Ball lobby is this same home screen with only 2-Ball games on it.
  const duoEntries=multiEntries.map(e=>({...e,id:e.multiPage||e.id,kind:'2 players',duo:true}));

  if(!entries.length)return;
  let duo=false,soloChoice=null,duoTimer=0;
  const lobbyGames=()=>duo?duoEntries:featured;
  let current=soloEntries.find(x=>x.id==='golf')||soloEntries[0], libraryParent=null, libraryWatch=null, ownsFullscreen=false, pendingFocus=null, cueTimer=0, cueTile=null, stopPairUpdates=null;
  // Unlock the independent console graph on an actual pointer/key gesture,
  // including Connect ball, so subsequent physical gestures can play sounds.
  const sound=window.BallZMenuSound?.create({
    AudioContext:window.AudioContext||window.webkitAudioContext,
    enabled:()=>!window.BallZMasterSound?.muted,
    audible:()=>!document.hidden&&(!home.hidden||!!document.body.dataset.bzGameMenu||$('remote')?.hidden===false||$('golfMenu')?.hidden===false||$('priceMenu')?.hidden===false||$('trivia')?.hidden===false||$('racing')?.hidden===false||$('basketball')?.hidden===false||$('court-games')?.hidden===false||!!document.querySelector('.bz-game-pause[open]')),
    activated:()=>!navigator.userActivation||navigator.userActivation.hasBeenActive
  });
  const tone=(kind='move')=>sound?.play(kind);
  const soundGraphOff=()=>sound?.silence();
  window.BallZMasterSound?.subscribe(muted=>{if(muted)soundGraphOff();});
  window.BallZConsoleTone=tone;
  function unlock(e){if(e.isTrusted)sound?.unlock();}
  document.addEventListener('pointerdown',unlock,true);
  document.addEventListener('keydown',unlock,true);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)sound?.silence();});
  // Keep all legacy IDs, listeners and canvases in the document for game scripts.
  let launcher=home.querySelector('#bzConsole');
  if(!launcher){
  const legacy=document.createElement('div');legacy.className='bz-console-legacy';
  while(home.firstChild) legacy.append(home.firstChild);
  legacy.hidden=true;legacy.inert=true;home.append(legacy);
  launcher=document.createElement('div');launcher.id='bzConsole';launcher.className='bz-console';
  launcher.innerHTML=`<div class="bz-backdrop" aria-hidden="true"><div class="bz-scene bz-scene-a"></div><div class="bz-scene bz-scene-b"></div></div>
  <div class="bz-console-content">
    <div class="bz-hero"><div class="bz-hero-copy">
      <p id="bzCategory" class="bz-category"></p><p class="bz-controller-hook">Your smart ball is your game controller.</p><h1 id="bzTitle"></h1><p id="bzDescription" class="bz-description"></p>
      <div class="bz-hero-actions"><button id="bzPlay" class="bz-play" data-remote-safe="true"><span class="bz-play-mark" aria-hidden="true"></span> <span id="bzPlayText">Play</span></button><button type="button" id="bzPreviewToggle" class="bz-preview-toggle" aria-expanded="false" aria-controls="bzQuickPreview"><span class="bz-preview-mark" aria-hidden="true"></span> Preview</button></div>
      <span id="bzUpcoming" class="bz-upcoming" hidden>COMING SOON</span>
    </div><section id="bzQuickPreview" class="bz-quick-preview" hidden aria-label="Game preview"></section></div>
    <div class="bz-shelf" id="bzShelf" aria-label="Featured games"></div>
    <nav class="bz-dock" aria-label="Console menu" hidden>
      <button data-bz-panel="controller" data-remote-safe="true"><span class="bz-icon" data-icon="ball" aria-hidden="true"></span> My Ball</button>
      <button data-bz-panel="settings" data-remote-safe="true"><span class="bz-icon" data-icon="settings" aria-hidden="true"></span> Settings</button>
      <button data-bz-panel="multiplayer" data-remote-safe="true"><span class="bz-icon" data-icon="two-balls" aria-hidden="true"></span> 2-Ball</button>
      <span class="bz-dock-spacer"></span><button class="bz-tv" id="bzFullscreen" data-remote-safe="true"><span class="bz-icon" data-icon="tv" aria-hidden="true"></span> <span>TV mode</span></button>
    </nav>
  </div>
  <dialog class="bz-panel" id="bzPanel" aria-labelledby="bzPanelTitle">
    <div class="bz-panel-head"><h2 id="bzPanelTitle"></h2><button class="bz-close" aria-label="Close menu">×</button></div><div id="bzPanelBody"></div>
  </dialog>`;
  home.append(launcher);
  }
  window.BallZMasterSound?.subscribe(()=>{const button=$('bzPanelBody')?.querySelector('[data-master-sound]');if(button){button.querySelector('strong').textContent=window.BallZMasterSound.muted?'Sound: Off':'Sound: On';button.setAttribute('aria-pressed',String(!window.BallZMasterSound.muted));}});
  const title=$('bzTitle'), desc=$('bzDescription'), cat=$('bzCategory'), shelf=$('bzShelf'), play=$('bzPlay'), panel=$('bzPanel'), panelBody=$('bzPanelBody'), consoleMenu=$('bzConsoleMenu');
  // The connection service presents native state only. These access labels
  // distinguish demos from motion games without adding another router or gate.
  // One prominent connection invitation on a capable, unready console.
  // It delegates to the exact existing native chooser in a real user gesture.
  const heroConnect=document.createElement('button');
  heroConnect.type='button';heroConnect.id='bzHeroBallConnect';heroConnect.className='bz-play bz-hero-connect';heroConnect.hidden=true;
  const heroOrb=document.createElement('i');heroOrb.className='bz-pair-orb';heroOrb.setAttribute('aria-hidden','true');
  const heroConnectLabel=document.createElement('span');heroConnectLabel.textContent='Connect ball';heroConnect.append(heroOrb,heroConnectLabel);play.before(heroConnect);
  heroConnect.addEventListener('click',()=>{
    const target=$('connect');
    if(heroConnect.hidden||!target||target.hidden||target.disabled||navigator.userActivation?.isActive===false)return;
    target.click();
  });
  const setup=document.createElement('button');
  setup.type='button';setup.id='bzQuickSetup';setup.className='bz-preview-toggle';setup.textContent='Choose course';setup.hidden=true;setup.dataset.remoteSafe='true';
  play.after(setup);
  setup.addEventListener('click',()=>launch({skipQuickDemo:true}));
  const duoLabel=document.createElement('p');duoLabel.className='bz-duo-label';duoLabel.textContent='2-Ball lobby';duoLabel.hidden=true;title.before(duoLabel);
  // With two balls linked, the header badge names both instead of only ball 1.
  const duoBadge=document.createElement('div'),duoBar=$('connect')?.closest('.connection');duoBadge.className='bz-duo-badge';duoBadge.hidden=true;
  function duoButton(cls,action){const b=document.createElement('button');b.type='button';b.className=cls;b.addEventListener('click',action);return b;}
  const duoSeats=[1,2].map((number,index)=>{
    const seat=document.createElement('div'),orb=document.createElement('i'),copy=document.createElement('div'),name=document.createElement('strong'),status=document.createElement('small');
    seat.className='bz-duo-seat';seat.dataset.seat=number;
    // Only ball 1's orb takes the live orientation drawing.
    orb.className=number===1?'bz-pair-orb':'bz-duo-orb';orb.setAttribute('aria-hidden','true');
    status.setAttribute('role','status');copy.append(name,status);
    const give=duoButton('bz-duo-give',()=>giveRemote(index)),off=duoButton('bz-duo-off',()=>disconnectSeat(index));
    give.textContent='Give remote';off.textContent='×';seat.append(orb,copy,give,off);duoBadge.append(seat);
    return {seat,name,status,give,off};
  });
  duoBar?.append(duoBadge);
  function giveRemote(index){if(window.BallZMultiplayer?.setRemote(index))tone('wake');else tone('unavailable');syncDuo();}
  // Either player can leave. The other ball carries on in the 1-ball lobby.
  function disconnectSeat(index){
    if(index===0)window.BallZMultiplayer?.disconnectPrimary();else window.BallZMultiplayer?.disconnectGuest();
    syncDuo();
  }
  function duoNames(state=window.BallZMultiplayer?.snapshot()){
    const label=ball=>ball&&typeof ballLabel==='function'?ballLabel(ball):'';
    return [label(typeof device!=='undefined'?device:null)||'Ball 1',label(state?.secondary.id?state.secondary:null)||'Ball 2'];
  }
  function paintDuo(state){
    const names=duoNames(state),holder=window.BallZMultiplayer.remoteSeat(),put=(el,text)=>{if(el.textContent!==text)el.textContent=text;};
    [state.primary.ready,state.secondary.ready].forEach((ready,i)=>{
      const x=duoSeats[i],holds=holder===i;
      x.seat.dataset.ready=String(ready);x.seat.dataset.remote=String(holds);
      put(x.name,names[i]);put(x.status,!ready?'Reconnecting…':holds?'Has the remote':'Player '+(i+1));
      x.give.hidden=holds||!ready;x.give.setAttribute('aria-label','Give the remote to '+names[i]);
      x.off.title='Disconnect '+names[i];x.off.setAttribute('aria-label',x.off.title);
    });
  }
  const warmCourses=()=>{if(current.id==='golf')window.BallZGuidedSetup?.warmCourseImages();};
  setup.addEventListener('pointerenter',warmCourses);
  setup.addEventListener('focus',warmCourses);
  const demoGames=new Set(['golf','price','twin','bowling','racing','basketball','court-games','world']);
  const ballGames=new Set(['trivia']);
  function connectionUI(){
    const shared=window.BallZConnectionUX?.snapshot();if(shared)return shared;
    const phase=$('connect')?.closest('.connection')?.dataset.state||'disconnected';
    const ready=phase==='ready',idle=['disconnected','error'].includes(phase),supported=!!navigator.bluetooth;
    const target=idle?$('connect'):$('disconnect');
    return {phase,ready,supported,restoring:false,owner:ready&&launcher.dataset.controlMode==='ball'?'ball':'mouse',title:$('connectionStatus')?.textContent||'No ball connected',detail:$('connectionDetail')?.textContent||'',action:supported&&target&&!target.hidden?target.textContent:null};
  }
  function quickPuttAvailable(state=connectionUI(),entry=current){
    return entry.id==='golf'&&!state.ready&&!state.restoring&&['disconnected','error'].includes(state.phase)&&!!window.BallZQuickPuttDemo?.available();
  }
  function quickPriceAvailable(state=connectionUI(),entry=current){
    return entry.id==='price'&&!state.ready&&!state.restoring&&['disconnected','error'].includes(state.phase)&&!!window.BallZQuickPriceDemo?.available();
  }
  function playLabel(state=connectionUI()){
    if(current.library)return current.hub==='labs'?'Open Labs':'Open library';
    if(window.BallZDevDemo===false)return state.ready?'Play':'Connect your ball';
    if(entryHasSaved(current.id))return 'Play';
    if(current.id==='court-games')return state.ready&&state.owner==='ball'&&launcher.dataset.bzHomeFocus!=='dock'?'Tap green to choose':'Choose mode';
    if(state.ready)return state.owner==='ball'&&launcher.dataset.bzHomeFocus!=='dock'?'Tap green to play':'Play';
    return demoGames.has(current.id)?'Try demo':current.id==='trivia'?'Ball2 required':'Explore game';
  }
  function syncHeroConnection(){
    const state=connectionUI(),internalDemo=window.BallZDevDemo!==false,demo=internalDemo&&demoGames.has(current.id),ballRequired=!internalDemo||ballGames.has(current.id);
    launcher.dataset.bzAccess=current.coming?'coming':state.ready?'motion':demo?'demo':ballRequired?'ball-required':'explore';
    launcher.dataset.bzSupported=String(!!state.supported);
    const category=current.coming||current.library?'':current.kind+(!state.ready?(demo?' · Demo available':ballRequired?' · Ball required':''):'');
    if(cat.textContent!==category)cat.textContent=category;
    const label=$('bzPlayText'),text=playLabel(state);
    if(label&&label.textContent!==text)label.textContent=text;
    const action=state.action;
    const showConnect=!current.coming&&!current.library&&(internalDemo?state.supported&&['Connect ball','Choose ball'].includes(action):!state.ready);
    heroConnect.hidden=!showConnect;
    heroConnect.disabled=showConnect&&!internalDemo&&(!state.supported||!['Connect ball','Choose ball'].includes(action));
    play.hidden=!!current.coming||(!internalDemo&&!current.library&&!state.ready);
    const quick=internalDemo&&quickPuttAvailable(state),quickPrice=internalDemo&&quickPriceAvailable(state),quickBowl=current.id==='bowling'&&(internalDemo&&!state.ready&&!state.restoring||state.ready&&window.BallZBowlingEntry?.hasSaved);
    const quickRace=current.id==='racing'&&(internalDemo&&!state.ready&&!state.restoring||state.ready&&window.BallZRacing?.hasSaved);
    // No separate Game setup button on the hero: Play already offers Continue or New game for a saved round.
    setup.hidden=!quick;
    if(setup.textContent!=='Choose course')setup.textContent='Choose course';
    if(quick)play.setAttribute('aria-label','Try demo — one hole, no ball needed');
    else if(quickBowl&&!window.BallZBowlingEntry?.hasSaved)play.setAttribute('aria-label','Try demo — three frames, no ball needed');
    else if(quickRace&&!window.BallZRacing?.hasSaved)play.setAttribute('aria-label','Try demo — one race, no ball needed');
    else if(quickPrice)play.setAttribute('aria-label','Try demo — solo, five rounds, no ball needed');
    else play.removeAttribute('aria-label');
    if(showConnect){const connectLabel=internalDemo?action:state.restoring||['connecting','calibrating','reconnecting'].includes(state.phase)?'Getting your ball ready…':'Connect your ball';if(heroConnectLabel.textContent!==connectLabel)heroConnectLabel.textContent=connectLabel;}
  }
  document.addEventListener('ballz:connection-ui',syncHeroConnection);
  document.addEventListener('ballz:game-loaded',syncHeroConnection);
  window.addEventListener('storage',syncHeroConnection);
  document.addEventListener('DOMContentLoaded',syncHeroConnection,{once:true});
  document.addEventListener('ballz:arcade-unlocked',()=>tone('power'));
  const scenes=launcher.querySelectorAll('.bz-scene');let sceneIndex=0,sceneId=launcher.dataset.scene||'';if(sceneId==='golf')scenes[0].dataset.art='putt-club';
  function scene(entry){
    if(sceneId===entry.id)return;sceneId=entry.id;
    const next=scenes[sceneIndex=1-sceneIndex],prev=scenes[1-sceneIndex];
    next.style.backgroundImage=entry.image?'url("'+art(entry.image)+'")':'none';launcher.dataset.scene=entry.id;
    next.dataset.fallback=entry.image||entry.library?'false':'true';next.dataset.art=entry.library?entry.id:entry.image||'';
    next.classList.add('bz-visible');prev.classList.remove('bz-visible');
  }
  function tile(entry,library=false,existing=null){
    const button=existing||document.createElement('button');
    if(!existing){button.type='button';button.className='bz-tile';button.dataset.game=entry.id;button.dataset.remoteSafe='true';
    if(entry.library){const graphic=document.createElement('span');graphic.className='roadmap-art '+(entry.hub==='labs'?'bz-labs-art':'bz-more-art');graphic.setAttribute('aria-hidden','true');button.append(graphic);}
    else if(entry.image){const img=document.createElement('img');img.src=art(entry.image,true);img.alt='';img.draggable=false;img.addEventListener('error',()=>img.remove(),{once:true});img.loading='lazy';img.decoding='async';img.fetchPriority='low';button.append(img);}
    else if(entry.legacyArt){const graphic=entry.legacyArt.cloneNode(true);graphic.setAttribute('aria-hidden','true');button.append(graphic);}
    else button.classList.add('bz-tile-fallback');
    const h=document.createElement('span');h.className='bz-tile-name';h.textContent=entry.title;button.append(h);
    if(entry.library&&entry.hub!=='labs'){const fresh=document.createElement('span');fresh.className='bz-tile-new';fresh.setAttribute('aria-hidden','true');fresh.textContent='New';button.append(fresh);}
    if(entry.coming||library==='multiplayer'){const status=document.createElement('span');status.className='bz-tile-tag';status.textContent=entry.coming?'Coming soon':'2 players';button.append(status);}
    button.setAttribute('aria-label',entry.title+(entry.coming?', coming soon':''));}
    if((library==='multiplayer'||library==='labs')&&entry.coming){button.disabled=true;return button;}
    if(button.dataset.hydrated==='true')return button;button.dataset.hydrated='true';
    button.addEventListener('click',()=>{
      if(library==='multiplayer'){if(!entry.coming)launch({entry:{...entry,id:entry.multiPage||entry.id},skipQuickDemo:true,multiplayer:true});return;}
      if(entry.library&&library){openPanel('library',button,entry.hub);return;}
      if(library){launch({entry,skipQuickDemo:true});return;}
      if(entry.library){select(entry,true);openPanel('library',button,entry.hub);return;}
      if(current.id===entry.id && !entry.coming){launch();return;}
      select(entry,true);
    });
    return button;
  }
  for(const button of shelf.querySelectorAll('.bz-tile')){const entry=all.find(e=>e.id===button.dataset.game);if(entry)tile(entry,false,button);}
  function rebuildShelf(){
    const visible=lobbyGames();
    if(shelf.children.length!==visible.length || visible.some((x,i)=>shelf.children[i]?.dataset.game!==x.id)){
      shelf.replaceChildren(...visible.map(e=>tile(e)));
    }
    for(const item of shelf.querySelectorAll('.bz-tile')){const active=item.dataset.game===current.id;item.classList.toggle('bz-active',active);item.setAttribute('aria-current',active?'true':'false');}
  }
  function directionFor(entry){
    const tiles=[...shelf.querySelectorAll('.bz-tile')];const from=tiles.findIndex(t=>t.dataset.game===current.id),to=tiles.findIndex(t=>t.dataset.game===entry.id);
    return from<0||to<0||from===to?'move':to<from?'left':'right';
  }
  function clearChoiceCue(){clearTimeout(cueTimer);if(cueTile)delete cueTile.dataset.choiceCue;cueTile=null;}
  function choiceCue(tile){
    clearChoiceCue();if(!tile)return;cueTile=tile;tile.dataset.choiceCue='true';
    cueTimer=setTimeout(clearChoiceCue,245);
  }
  // Warm only the selected game's existing choice art, at low priority.
  const warmedChoiceArt=new Set(), choiceArt={
    bowling:['art/bowling.webp','../bowling/assets/neon.webp','../bowling/assets/alpine.webp'],
    racing:['../racing/assets/course-coast.webp','../racing/assets/course-alpine.webp','../racing/assets/course-metro.webp'],
    golf:['forest','lagoon','desert','sunset','night'].map(n=>'art/courses/'+n+'.webp')
  };
  function warmChoiceArt(id){
    if(typeof Image!=='function'||window.navigator?.connection?.saveData||warmedChoiceArt.has(id)||!choiceArt[id])return;
    warmedChoiceArt.add(id);
    const warm=()=>choiceArt[id].forEach(path=>{const image=new Image();image.fetchPriority='low';image.src=new URL(path,scriptBase).href});
    if(typeof window.requestIdleCallback==='function')window.requestIdleCallback(warm,{timeout:1000});else warm();
  }
  function select(entry,sound=false,kind=null){
    const changed=current.id!==entry.id;
    if(sound&&(changed||kind==='confirm'))tone(kind||directionFor(entry));
    current=entry;prefs.selected=entry.id;save();
    title.textContent=entry.title;desc.textContent=entry.desc;syncHeroConnection();
    $('bzUpcoming').hidden=!entry.coming;const previewToggle=$('bzPreviewToggle');if(previewToggle)previewToggle.hidden=entry.coming||!['golf','price','racing','basketball','court-games'].includes(entry.id);
    scene(entry);warmChoiceArt(entry.id);window.BallZLazyGames?.warm(entry.id);rebuildShelf();if(changed&&sound){title.closest('.bz-hero-copy')?.animate?.([{opacity:.72,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:reduce()?0:210,easing:'ease-out'});window.BallZQuickPreview?.select(entry.id);}
    const selected=shelf.querySelector('.bz-active');
    if(changed&&sound)choiceCue(selected);
    if(selected && shelf.scrollWidth>shelf.clientWidth){shelf.scrollTo({left:Math.max(0,selected.offsetLeft-shelf.offsetLeft-(shelf.clientWidth-selected.clientWidth)/2),behavior:!sound||reduce()?'instant':'smooth'});}
  }
  function reduce(){return prefs.reduce||window.matchMedia('(prefers-reduced-motion: reduce)').matches}
  function go(id){if(typeof showPage==='function')showPage(id);else{location.hash='#'+id;window.BallZStartup?.sync();}}
  function savedGame(id){
    return id==='bowling'?window.BallZBowlingEntry:id==='racing'?window.BallZRacing:id==='basketball'?window.BallZBasketball:null;
  }
  function entryHasSaved(id){
    return !!(savedGame(id)?.hasSaved||window.BallZPlatform?.resumeLabel(id));
  }
  function entryAction(id,action){
    const game=savedGame(id);
    if(game){if(action==='continue')game.resumeSaved?.();else if(action==='new')game.discardSaved?.();return;}
    window.BallZPlatform?.invoke(id,action==='new'?'newGame':action==='continue'?'continueGame':'prepareFresh');
  }
  let resumeParent=null;
  function chooseSavedGame(entry,opts){
    window.BallZQuickPreview?.stop();tone('open');
    resumeParent=panel.open?panel.dataset.panel:null;
    if(!panel.open)pendingFocus=document.activeElement;
    stopPairUpdates?.();stopPairUpdates=null;
    panel.dataset.panel='resume';$('bzPanelTitle').textContent=entry.title;
    panel.querySelector('.bz-close').textContent='Back';
    panel.querySelector('.bz-close').setAttribute('aria-label','Back');
    panelBody.replaceChildren();
    if(entry.image)panel.style.setProperty('--resume-art','url("'+art(entry.image)+'")');else panel.style.removeProperty('--resume-art');
    const keep=menuButton('Keep playing',savedGame(entry.id)?.savedSummary?.()||'Pick up where you left off.',()=>launch({...opts,entry,decision:'continue'}));
    const fresh=menuButton('New game','Replaces your saved game.',()=>launch({...opts,entry,decision:'new'}));
    keep.dataset.resumeChoice='continue';fresh.dataset.resumeChoice='new';fresh.dataset.bzConfirm='once';
    panelBody.append(keep,fresh);
    if(!panel.open)panel.showModal();
    keep.focus({preventScroll:true});
  }
  let launchWaiting=false;
  function launch({skipQuickDemo=false,entry=current,decision=null,multiplayer=false}={}){
    multiplayer=multiplayer||!!entry.duo;
    if(typeof duo!=='undefined'&&duo&&!multiplayer)return;
    if(entry.library){openPanel('library',shelf.querySelector('[data-game="'+entry.id+'"]')||play,entry.hub);return;}
    if(retiredIds.has(entry.id)||entry.coming||!$(entry.id==='trivia-duel'?'trivia':entry.id))return;
    // Science Lab has sample data; Math Lab and Music Lab have touch and keyboard controls. All three open without a ball.
    if(!multiplayer&&window.BallZDevDemo===false&&!connectionUI().ready&&entry.id!=='science'&&entry.id!=='math'&&entry.id!=='music'){const state=connectionUI();if(state.supported&&['Connect ball','Choose ball'].includes(state.action)){if(panel.open)panel.close();$('connect')?.click();}return;}
    // Games other than Putt Club load on demand; their saved state is known once loaded.
    const lazy=window.BallZLazyGames;
    if(lazy?.needs(entry.id)){if(!launchWaiting){launchWaiting=true;lazy.prepare(entry.id).then(()=>{launchWaiting=false;launch({skipQuickDemo,entry,decision,multiplayer});},error=>{launchWaiting=false;console.warn(error?.message||error);});}return;}
    if(!decision&&entryHasSaved(entry.id)){chooseSavedGame(entry,{skipQuickDemo,multiplayer});return;}
    if(decision==='new')entryAction(entry.id,'new');
    else if(!decision)entryAction(entry.id,'fresh');
    // Explicit New Game opens normal setup instead of skipping into a demo.
    const allowDemo=!decision&&!skipQuickDemo;
    const quick=allowDemo&&quickPuttAvailable(connectionUI(),entry),quickPrice=allowDemo&&quickPriceAvailable(connectionUI(),entry);
    window.BallZQuickPreview?.stop();const entrance='enter-'+entry.id;
    tone(window.BallZMenuSound?.CUES?.[entrance]?entrance:'confirm');
    if(panel.open)panel.close();
    window.BallZLivingBall?.arrive(entry.id);go(entry.id);
    if(decision==='continue'){entryAction(entry.id,'continue');return;}
    if(quick)window.BallZQuickPuttDemo?.start();
    else if(quickPrice)window.BallZQuickPriceDemo?.start();
    if(allowDemo&&entry.id==='bowling'&&!connectionUI().ready&&!connectionUI().restoring)window.BallZBowlingEntry?.startDemo();
    if(allowDemo&&entry.id==='racing'&&!connectionUI().ready&&!connectionUI().restoring)window.BallZRacing?.startDemo();
    if(entry.id==='twin'&&!connectionUI().ready&&['disconnected','error'].includes(connectionUI().phase))window.BallZTwinEntry?.start({demo:true});
  }
  play.addEventListener('click',launch);
  // Two linked balls own the console: home becomes the 2-Ball lobby and solo
  // games wait. A short dropout keeps it; disconnecting ball 2 leaves it.
  function setDuo(on){
    if(duo===on||on&&!duoEntries.length)return;
    if(on)soloChoice=current;
    duo=on;launcher.dataset.bzLobby=on?'duo':'solo';duoLabel.hidden=duoBadge.hidden=!on;
    if(duoBar)duoBar.dataset.bzDuo=String(on);
    shelf.setAttribute('aria-label',on?'2-Ball games':'Featured games');
    if(panel.open&&(on||panel.dataset.panel!=='controller'))panel.close();
    select(on?duoEntries[0]:soloChoice||soloEntries[0]);
    if(!home.hidden){tone(on?'power':'back');shelf.querySelector('.bz-active')?.focus({preventScroll:true});}
  }
  function syncDuo(){
    const state=window.BallZMultiplayer?.snapshot();
    clearTimeout(duoTimer);duoTimer=0;
    if(!state)return;
    paintDuo(state);
    if(state.ready){setDuo(true);return;}
    if(!duo)return;
    if(!state.secondary.id){setDuo(false);return;}
    const recovering=state.secondary.busy||['connecting','reconnecting','calibrating'].includes(state.primary.phase);
    duoTimer=setTimeout(()=>{if(recovering)syncDuo();else if(!window.BallZMultiplayer?.snapshot().ready)setDuo(false);},5000);
  }
  document.addEventListener('ballz:multiplayer',syncDuo);
  function menuButton(label,description,action){
    const button=document.createElement('button');button.type='button';button.className='bz-menu-action';button.dataset.remoteSafe='true';
    const title=document.createElement('strong'),copy=document.createElement('span');title.textContent=label;copy.textContent=description;button.append(title,copy);button.addEventListener('click',action);return button;
  }
  function route(id){if(!$(id))return;window.BallZQuickPreview?.stop();panel.close();tone('confirm');go(id);}
  function openPanel(name,origin,hub='games'){
    window.BallZQuickPreview?.stop();tone('open');if(!panel.open)pendingFocus=origin||document.activeElement;panel.dataset.panel=name;
    libraryParent=name==='library'&&hub==='labs'&&panel.open&&panel.dataset.panel==='library'&&panel.dataset.hub==='games'?'games':null;
    if(name==='library')panel.dataset.hub=hub;else delete panel.dataset.hub;
    $('bzPanelTitle').textContent=name==='console'?'Menu':name==='library'?(hub==='labs'?(libraryParent?'More Games  ›  Labs':'Labs'):'More Games'):name==='controller'?'My Ball':name==='multiplayer'?'2-Ball games':'Console settings';
    const close=panel.querySelector('.bz-close');
    close.textContent='Back';
    close.setAttribute('aria-label',['library','console'].includes(name)?'Back to Home':'Back');
    stopPairUpdates?.();stopPairUpdates=null;libraryWatch?.disconnect();libraryWatch=null;
    panelBody.replaceChildren();
    if(name==='library'){
      // Same header as home: the BallZ mark beside the page name, and the ball's status pill.
      const head=panel.querySelector('.bz-panel-head');
      if(!head.querySelector('.bz-panel-brand')){const brand=document.createElement('span'),z=document.createElement('span');brand.className='bz-panel-brand';brand.setAttribute('aria-hidden','true');z.textContent='Z';brand.append('Ball',z);head.prepend(brand);}
      let status=head.querySelector('.bz-panel-status');
      if(!status){status=document.createElement('div');status.className='bz-panel-status';status.append(document.createElement('i'),document.createElement('strong'),document.createElement('small'));status.querySelector('i').setAttribute('aria-hidden','true');close.before(status);}
      status.querySelector('strong').textContent=$('connectionStatus')?.textContent||'';status.querySelector('small').textContent=$('connectionDetail')?.textContent||'';
      status.hidden=!status.querySelector('strong').textContent;
    }
    if(name==='console'){
      panelBody.append(
       menuButton('My Ball','Connection, controls and progress.',()=>openPanel('controller')),
       menuButton('Settings','Music, display and preferences.',()=>openPanel('settings')),
       duo?menuButton('Swap remote','Give the remote to '+duoNames()[1-window.BallZMultiplayer.remoteSeat()]+'.',()=>{giveRemote(1-window.BallZMultiplayer.remoteSeat());panel.close();}):menuButton('2-Ball','Play together.',()=>openPanel('multiplayer'))
      );
      if(duo){const leave=menuButton('Disconnect '+duoNames()[1],'Back to the 1-ball lobby.',()=>disconnectSeat(1));leave.dataset.consoleIcon='players';panelBody.append(leave);}
      for(const [index,icon] of ['ball','settings','players'].entries())panelBody.children[index].dataset.consoleIcon=icon;
    }else if(name==='library'){
      const list=hub==='labs'?labEntries:libraryEntries;
      const ready=document.createElement('div');ready.className='bz-library-grid bz-library-ready';list.forEach(e=>ready.append(tile(e,hub==='labs'?'labs':true)));
      // Home-style page: the chosen game's art and name above every cover, and the home ball key below.
      const hero=document.createElement('div'),heroArt=document.createElement('img'),copy=document.createElement('div'),heroTitle=document.createElement('h3'),heroDesc=document.createElement('p');
      hero.className='bz-library-hero';hero.setAttribute('aria-hidden','true');heroArt.alt='';heroArt.decoding='async';hero.append(heroArt);
      copy.className='bz-library-copy';copy.setAttribute('aria-live','polite');copy.append(heroTitle,heroDesc);
      panelBody.append(hero,copy,ready);
      const homeKey=launcher.querySelector('.bz-control-legend');
      if(homeKey){const key=document.createElement('div');key.className='bz-control-legend bz-library-key';key.setAttribute('role','group');key.setAttribute('aria-label','Ball2 controls');
        homeKey.querySelectorAll(':scope>.bz-control-step').forEach(step=>key.append(step.cloneNode(true)));
        const label=(g,t)=>{const b=key.querySelector('[data-gesture="'+g+'"] b');if(b)b.textContent=t;};label('menu','Home');label('back','Back');
        const backCopy=key.querySelector('[data-gesture="back"] small');if(backCopy)backCopy.textContent='Toss';
        // One Back on this page: the key's Back works with a click too, so the header needs no second Back.
        const backStep=key.querySelector('[data-gesture="back"]');if(backStep){backStep.classList.add('bz-library-back');backStep.title='Back to Home';backStep.addEventListener('click',backPanel);}
        panelBody.append(key);}
      // Where each cover's subject sits, so it shows above the covers and right of the name (x% y%).
      const heroFocus={'ball-pet':'63% 58%',trivia:'63% 62%','price-this':'63% 60%','eight-ballz':'63% 30%','big-catch':'63% 50%',earthball:'63% 45%','pass-party':'63% 55%','smash-shop':'63% 30%','grown-ups':'63% 48%',labs:'63% 70%'};
      let shown='';
      const show=()=>{const t=ready.querySelector('.bz-tile.bz-motion-focus')||(ready.contains(document.activeElement)?document.activeElement.closest('.bz-tile'):null)||ready.querySelector('.bz-tile:hover');
        const entry=list.find(e=>e.id===t?.dataset.game)||(!shown&&list[0]);if(!entry||entry.id===shown)return;shown=entry.id;
        const heroName=entry.library?entry.id:entry.image||'more-games';heroArt.src=art(heroName);heroArt.style.objectPosition=heroFocus[heroName]||'';heroTitle.textContent=entry.title;heroDesc.textContent=entry.desc||'';};
      libraryWatch=new MutationObserver(show);libraryWatch.observe(ready,{subtree:true,attributes:true,attributeFilter:['class']});
      ready.addEventListener('focusin',show);ready.addEventListener('pointerover',show);show();
    }else if(name==='multiplayer'){
      const guide=document.createElement('p');guide.className='bz-two-ball-guide';guide.textContent='Connect ball 2 to open the 2-Ball lobby.';panelBody.append(guide);
      const games=document.createElement('div');games.className='bz-library-grid bz-multiplayer-grid';[...multiEntries,...multiPlanned].forEach(e=>games.append(tile(e,'multiplayer')));
      // Pairing comes first here, never in the single-ball setup. Hide it until
      // ball 1 is usable, but not during a pause while ball 2 is linking.
      const controllers=document.createElement('details');controllers.className='bz-ball-advanced';controllers.hidden=true;
      const summary=document.createElement('summary');summary.textContent='Ball 2';const guest=document.createElement('div');guest.className='bz-ball-slots';
      controllers.append(summary,guest);panelBody.append(controllers,games);
      function updateGuestAvailability(){
        const snapshot=window.BallZMultiplayer?.snapshot(),show=!!(snapshot?.primary.ready||snapshot?.secondary.busy);
        if(show&&controllers.hidden)controllers.open=true;
        controllers.hidden=!show;if(!show)controllers.open=false;
        summary.textContent=snapshot?.secondary.ready?'Ball 2 · Connected':'Ball 2';
      }
      controllers.addEventListener('toggle',()=>{if(controllers.open&&!controllers.hidden){window.BallZMultiplayer?.mountGuest(guest);if(!panelBody.contains(document.activeElement)||document.activeElement===summary)guest.querySelector('[data-guest-action]')?.focus({preventScroll:true});}});
      document.addEventListener('ballz:multiplayer',updateGuestAvailability);updateGuestAvailability();
      window.BallZLazyGames?.load('trivia').then(()=>{if(panel.open&&panel.dataset.panel==='multiplayer')updateGuestAvailability();},()=>{});
      stopPairUpdates=()=>document.removeEventListener('ballz:multiplayer',updateGuestAvailability);
    }else if(name==='controller'){
      // The main ball stays authoritative; multiplayer owns the independent guest link.
      const slots=document.createElement('div');slots.className='bz-ball-slots';
      const connection=document.createElement('div');connection.className='bz-pair-card bz-main-ball';
      const mark=document.createElement('i');mark.className='bz-pair-orb';mark.setAttribute('aria-hidden','true');
      const copy=document.createElement('div'),heading=document.createElement('strong'),detail=document.createElement('span');
      const slot=document.createElement('small');slot.className='bz-ball-slot-label';slot.textContent='Your ball';
      detail.setAttribute('role','status');copy.append(slot,heading,detail);
      const pair=document.createElement('button');pair.type='button';pair.className='bz-pair-action';
      connection.append(mark,copy,pair);slots.append(connection);panelBody.append(slots);
      const list=document.createElement('div');list.className='bz-ball-actions';
      const ownership=menuButton('Pause ball controls','Use the mouse and keyboard instead.',()=>$('bzBallControl')?.click());ownership.dataset.bzPointerOnly='true';ownership.hidden=true;
      const practice=menuButton('Practice controls','Try the controls.',()=>window.BallZMyBall?.practice());
      practice.dataset.bzPractice='true';
      const align=menuButton('Align ball','Match your ball to the screen.',()=>{if(!$('recenter').disabled){$('recenter').click();tone('confirm');}});
      const switchBall=menuButton('Switch ball','Connect a different ball.',()=>{confirmation.hidden=false;switchBall.hidden=true;cancelSwitch.focus({preventScroll:true});});
      const confirmation=document.createElement('div');confirmation.className='bz-ball-confirm';confirmation.hidden=true;
      const question=document.createElement('p');question.textContent='Switch to another ball? Your current ball will disconnect.';
      const confirmSwitch=document.createElement('button');confirmSwitch.type='button';confirmSwitch.textContent='Choose another ball';
      const cancelSwitch=document.createElement('button');cancelSwitch.type='button';cancelSwitch.textContent='Cancel';
      function cancel(){confirmation.hidden=true;update();switchBall.focus({preventScroll:true});}
      confirmSwitch.addEventListener('click',()=>{if(navigator.userActivation?.isActive===false){question.textContent='Click Choose another ball to open Bluetooth.';return;}confirmation.hidden=true;$('changeBall')?.click();update();});
      cancelSwitch.addEventListener('click',cancel);
      confirmation.append(question,confirmSwitch,cancelSwitch);list.append(practice,align,switchBall,confirmation,ownership);panelBody.append(list);
      const advanced=document.createElement('details');advanced.className='bz-ball-advanced';
      const summary=document.createElement('summary');summary.textContent='Grown-ups';advanced.append(summary);
      if($('studio'))advanced.append(menuButton('Sensor calibration','Fine-tune ball alignment.',()=>route('studio')));
      if($('lab'))advanced.append(menuButton('Motion Lab','Explore live sensor data and motion.',()=>route('lab')));
      if($('twin')&&!duo)advanced.append(menuButton('Ball Twin','Your ball. Your movements. A virtual twin.',()=>launch({entry:soloEntries.find(e=>e.id==='twin')})));
      const timing=menuButton('Connection timing','Copy recent connection timings.',async()=>{
        try{
          if(typeof connectionTiming!=='function')throw Error('Unavailable');
          await navigator.clipboard.writeText(JSON.stringify({...(typeof connectionReport==='function'?connectionReport():connectionTiming()||{status:'No connection attempt yet'}),ball2:window.BallZMultiplayer?.diagnostics?.()},null,2));
          timing.querySelector('span').textContent='Timing copied';
        }catch{timing.querySelector('span').textContent='Could not copy timing';}
      });
      advanced.append(timing);
      if($('remote'))advanced.append(menuButton('BallZ Remote','Configure navigation gestures.',()=>route('remote')));
      panelBody.append(advanced);
      function update(){
        const state=connectionUI(),ready=state.ready,idle=['disconnected','error'].includes(state.phase);
        connection.dataset.state=state.phase;connection.dataset.owner=state.owner;connection.dataset.restoring=String(!!state.restoring);
        const headingText=ready?(window.BallZMyBall?.nickname()||'Your ball'):!state.supported?'Ball play unavailable':state.title;
        if(heading.textContent!==headingText)heading.textContent=headingText;
        if(detail.textContent!==state.detail)detail.textContent=state.detail;
        const target=idle?$('connect'):$('disconnect');
        pair.hidden=!state.supported||!state.action||!target||target.hidden;
        if(state.action&&pair.textContent!==state.action)pair.textContent=state.action;
        pair.disabled=pair.hidden||target.disabled;
        align.hidden=!ready;align.disabled=!ready||$('recenter').disabled;
        ownership.hidden=!ready;const active=launcher.dataset.controlMode==='ball';ownership.querySelector('strong').textContent=active?'Pause ball controls':'Resume ball controls';ownership.querySelector('span').textContent=active?'Use mouse or keyboard.':'Use your ball to browse.';
        practice.querySelector('span').textContent=ready?'Try the controls.':'See the controls.';
        // A background retry must not close the question or hide the way out.
        const canSwitch=ready||!!$('changeBall')&&!$('changeBall').hidden;
        if(!state.supported||!canSwitch)confirmation.hidden=true;
        switchBall.hidden=!state.supported||!confirmation.hidden||!canSwitch;
        question.textContent=ready?'Switch to another ball? Your current ball will disconnect.':'Connect a different ball?';
      }
      pair.addEventListener('click',()=>{if(pair.hidden||pair.disabled)return;const target=[$('connect'),$('disconnect')].find(e=>e&&!e.hidden&&!e.disabled);if(!target)return;target.click();update();});
      update();
      // The shared service emits only presentation changes; fall back to the
      // native status on older cached builds and release listeners on close.
      let pairObserver=null;
      if(!window.BallZConnectionUX){pairObserver=new MutationObserver(update);pairObserver.observe($('connect').closest('.connection'),{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['hidden','data-state','disabled']});}
      const onConnection=()=>{if(window.BallZConnectionUX){pairObserver?.disconnect();pairObserver=null;}update();};
      document.addEventListener('ballz:connection-ui',onConnection);
      stopPairUpdates=()=>{pairObserver?.disconnect();document.removeEventListener('ballz:connection-ui',onConnection);};
    }else{
      const master=window.BallZMasterSound;if(master){const audio=menuButton(master.muted?'Sound: Off':'Sound: On','All BallZ audio.',()=>{master.toggle();audio.querySelector('strong').textContent=master.muted?'Sound: Off':'Sound: On';audio.setAttribute('aria-pressed',String(!master.muted));});audio.dataset.masterSound='true';audio.setAttribute('aria-pressed',String(!master.muted));panelBody.append(audio);}
      const motion=menuButton(prefs.reduce?'Reduced motion: On':'Reduced motion: Off','Limit menu animations. System preferences are respected.',()=>{prefs.reduce=!prefs.reduce;save();launcher.classList.toggle('bz-reduce',reduce());motion.querySelector('strong').textContent=prefs.reduce?'Reduced motion: On':'Reduced motion: Off';motion.setAttribute('aria-pressed',String(prefs.reduce));window.BallZQuickPreview?.stop();});motion.setAttribute('aria-pressed',String(prefs.reduce));panelBody.append(motion);
      const preview=menuButton(prefs.previews?'Game previews: On':'Game previews: Off','Show a short, silent preview as you browse.',()=>{prefs.previews=!prefs.previews;save();preview.querySelector('strong').textContent=prefs.previews?'Game previews: On':'Game previews: Off';preview.setAttribute('aria-pressed',String(prefs.previews));window.BallZQuickPreview?.stop();});preview.setAttribute('aria-pressed',String(prefs.previews));panelBody.append(preview);
      const soundtrack=window.BallZArcadeMusic;
      if(soundtrack?.ownsGameMusic){
       const music=menuButton('Music: '+(soundtrack.musicEnabled?'On':'Off'),'Background music only.',()=>{soundtrack.setMusicEnabled(!soundtrack.musicEnabled);music.querySelector('strong').textContent='Music: '+(soundtrack.musicEnabled?'On':'Off');music.setAttribute('aria-pressed',String(soundtrack.musicEnabled));});music.setAttribute('aria-pressed',String(soundtrack.musicEnabled));panelBody.append(music);
      }
      if(!$('bzPreviewToggle')?.hidden)panelBody.append(menuButton('Preview selected game','Play or stop the preview now.',()=>{panel.close();$('bzPreviewToggle')?.click();}));
      const tv=menuButton(document.fullscreenElement||document.body.dataset.bzTvLayout==='true'?'Exit TV mode':'TV mode','Larger text for playing across the room.',()=>{panel.close();toggleFullscreen();});panelBody.append(tv);
      if(soundtrack?.ownsGameMusic)panelBody.append(soundtrack.credits());
    }
    if(!panel.open)panel.showModal();
    consoleMenu?.setAttribute('aria-expanded',String(name!=='library'));
    if(name==='library')panelBody.querySelector('.bz-tile')?.focus({preventScroll:true});
    else if(name==='console')panelBody.querySelector('button')?.focus({preventScroll:true});
  }
  launcher.querySelectorAll('[data-bz-panel]').forEach(b=>b.addEventListener('click',()=>openPanel(b.dataset.bzPanel,b)));
  function backPanel(){
    if(!panel.open)return;
    tone('back');
    if(panel.dataset.panel==='resume'&&resumeParent){const parent=resumeParent;resumeParent=null;openPanel(parent);return;}
    if(panel.dataset.panel==='my-ball'){launcher.querySelector('[data-bz-panel="controller"]')?.click();return;}
    if(['controller','settings','multiplayer'].includes(panel.dataset.panel)){openPanel('console');return;}
    // Labs opened from More Games goes back to More Games, on the Labs tile.
    if(panel.dataset.panel==='library'&&libraryParent){openPanel('library',null,libraryParent);panelBody.querySelector('.bz-tile[data-game="labs"]')?.focus({preventScroll:true});return;}
    panel.close();
  }
  consoleMenu?.addEventListener('click',()=>{if(!home.hidden)openPanel('console',consoleMenu);});
  panel.querySelector('.bz-close').addEventListener('click',backPanel);
  panel.addEventListener('click',e=>{if(e.target===panel)backPanel();});
  panel.addEventListener('cancel',e=>{e.preventDefault();backPanel();});
  panel.addEventListener('close',()=>{
    if(panel.open)return; // a new panel may already have opened
    consoleMenu?.setAttribute('aria-expanded','false');stopPairUpdates?.();stopPairUpdates=null;const target=pendingFocus;pendingFocus=null;
    if(home.hidden)return;
    const hidden=target?.closest?.('[hidden],[inert]');
    // Do not steal focus from a newer ball selection after a fast close, or strand focus on a hidden dock control.
    if(!target?.isConnected||hidden||target===consoleMenu&&launcher.dataset.controlMode==='ball'){shelf.querySelector('.bz-active')?.focus({preventScroll:true});return;}
    target.focus();
  });
  const fullscreenButton=$('bzFullscreen');
  function paintTV(on){document.body.dataset.bzTvLayout=String(!!on);window.BallZPlatform?.tv(!!on);fullscreenButton.querySelector('span:last-child').textContent=on?'Exit TV mode':'TV mode';}
  async function toggleFullscreen(){
    const on=!!document.fullscreenElement||document.body.dataset.bzTvLayout==='true';
    paintTV(!on);
    try{if(document.fullscreenElement){await document.exitFullscreen();ownsFullscreen=false;}else if(!on&&navigator.userActivation?.isActive&&document.documentElement.requestFullscreen){await document.documentElement.requestFullscreen();ownsFullscreen=true;}}catch{/* Bluetooth can still use the larger in-page TV layout. */}
  }
  fullscreenButton.addEventListener('click',()=>{tone('confirm');toggleFullscreen();});
  document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)ownsFullscreen=false;paintTV(!!document.fullscreenElement);});
  shelf.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    const tiles=[...shelf.querySelectorAll('.bz-tile')],at=tiles.indexOf(document.activeElement);if(at<0)return;
    e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?tiles.length-1:Math.max(0,Math.min(tiles.length-1,at+(e.key==='ArrowRight'?1:-1)));
    if(next===at){if(e.key==='ArrowLeft'||e.key==='ArrowRight')tone('edge');return;}
    const entry=all.find(x=>x.id===tiles[next].dataset.game);if(entry){select(entry,true,next<at?'left':'right');tiles[next].focus({preventScroll:true});}
  });
  // Only shell state changes on route transitions; the existing router owns all game lifecycle hooks.
  function routeState(){
    const active=document.documentElement.hasAttribute('data-ballz-boot')&&window.BallZStartup?window.BallZStartup.route()==='home':!home.hidden;document.body.classList.toggle('bz-console-home',active);
    if(active)syncHeroConnection();
    if(!active){clearChoiceCue();window.BallZQuickPreview?.stop();if(panel.open)panel.close();/* Root TV fullscreen stays active across games. */}
  }
  new MutationObserver(routeState).observe(home,{attributes:true,attributeFilter:['hidden']});
  launcher.classList.toggle('bz-reduce',reduce());
  window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change',()=>launcher.classList.toggle('bz-reduce',reduce()));
  window.addEventListener('hashchange',routeState);
  window.matchMedia('(max-width:650px)').addEventListener?.('change',()=>{if(current.image){const next=scenes[sceneIndex];next.style.backgroundImage='url("'+art(current.image)+'")';}});
  window.BallZConsolePresentation={openConsoleMenu:()=>openPanel('console',consoleMenu),backPanel,directGames:()=>lobbyGames().map(e=>({id:e.id,title:e.title})),launchDirect(id){const e=(duo?duoEntries:all).find(x=>x.id===id);if(!e)return;if(lobbyGames().includes(e))select(e,true);launch({entry:e,skipQuickDemo:true});},selectGame(id,cue='move'){const entry=lobbyGames().find(x=>x.id===id);if(!entry)return false;select(entry,true,cue);return true;},get selected(){return current.id;},get playLabel(){return playLabel();},get autoPreview(){return prefs.previews&&!reduce();},get reduced(){return reduce();}};
  select(current);routeState();launcher.dataset.hydrated='true';
})();

const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('dist/console-controls/menu-controls.js','utf8'),shell=fs.readFileSync('dist/console-shell/console.js','utf8');
const nav=src.slice(src.indexOf(' function shelfItems()'),src.indexOf(' function libraryTiles()'));
const handle=src.slice(src.indexOf(' function handle(action,fromRemote=false)'),src.indexOf(' window.BallZConsoleRemoteAction='));
let focused=null,launched=0,opened=0,back=0,cues=[],hint='',resets=0,lobbyBack=0;
function tile(game,active){let set=new Set(active?['bz-active']:[]);return {dataset:{game},hidden:false,classList:{contains:s=>set.has(s),add:s=>set.add(s),remove:s=>set.delete(s)},focus(){focused=this},scrollIntoView(){},getAttribute(){return game}}}
const games=['golf','racing','court-games','bowling','more-games'].map((id,i)=>tile(id,i===0));
const master={muted:false,toggle(){this.muted=!this.muted}},panel={open:false,dataset:{panel:'console'},close(){this.open=false}},play={hidden:false,disabled:false,click(){launched++}};
const presentation={selectGame(id,kind){games.forEach(t=>{t.classList.remove('bz-active');if(t.dataset.game===id)t.classList.add('bz-active')});cues.push(kind);return true},openConsoleMenu(){opened++;panel.open=true;panel.dataset.panel='console'},backPanel(){back++;panel.open=false}};
let onHome=true;const context=vm.createContext({shelf:{querySelectorAll:()=>games},window:{BallZConsolePresentation:presentation},master,paintMuteKey(){},shellPanel:panel,play,ball:()=>true,navigable:()=>true,remoteNavLive:()=>false,session:{listening:true,resetPipeline(){resets++}},guide:{open:false},practice:{open:false},tutorial:null,extra:null,extraRoute:()=>'',introActiveId:null,playerPanel:null,onHome:()=>onHome,lobby:{legend:()=>null},showPage:()=>lobbyBack++,sync(){},now:()=>0,cue:v=>cues.push(v),illuminate(){},setHint:v=>hint=v,defaultHint:()=>'',clearFocus(){},utilityItems:()=>[],prepareLibrary:()=>[]});
vm.runInContext(nav+handle,context);
const act=context.handle;
// Exercise physical color -> existing cursor dispatcher from the actual middle of the shelf.
{
 const {ButtonNavigation}=require('../dist/console-controls/motion-menu-core');
 const {MotionInput}=require('../dist/release/worldtour-1/internet-engine');
 const {ImpactDetector,ShakeDetector}=require('../dist/release/worldtour-1/motion-events');
 const nav=new ButtonNavigation(new MotionInput({Impact:ImpactDetector,Shake:ShakeDetector}),ShakeDetector);
 const G=9.81,dt=1/800,base=[0,0,G],up=[0,0,1],zero=[0,0,0];
 const feed=(sec,a=base)=>{for(let i=0;i<Math.round(sec/dt);i++){nav.push(a,zero,dt,up);const {action}=nav.frame();if(action)act(action)}};
 const tap=color=>{const a=color==='green'?[4*G,0,G]:[0,(color==='red'?4:-4)*G,G];feed(.008,a);feed(.65)};
 presentation.selectGame('court-games','right');nav.start();feed(.45);
 tap('blue');assert.equal(focused,games[1],'blue moves exactly one game left');
 tap('red');assert.equal(focused,games[2],'red moves exactly one game right');
 tap('green');assert.equal(launched,1,'green selects the focused game');launched=0;
 tap('blue');tap('blue');tap('blue');assert.equal(focused,games[0]);assert.equal(cues.at(-1),'edge','blue respects left boundary');
 tap('red');tap('red');tap('red');tap('red');tap('red');assert.equal(focused,games[4]);assert.equal(cues.at(-1),'edge','red respects right boundary');
 assert.equal(opened,0);
 presentation.selectGame('golf','left');focused=null;cues.length=0;
}
act('left');assert.equal(cues.at(-1),'edge');assert.equal(opened,0);
for(const target of games.slice(1)){act('right');assert.equal(focused,target)}
act('right');assert.equal(cues.at(-1),'edge');assert.equal(focused,games[4]);assert.equal(opened,0,'cannot browse past More Games into settings');
act('select');assert.equal(launched,1);
act('back');assert(master.muted);assert.equal(hint,'Audio muted');act('back');assert(!master.muted);assert.equal(hint,'Audio on');
act('menu');assert.equal(opened,1);assert(panel.open);
act('back');assert.equal(back,0);assert(panel.open);assert(!master.muted,'root console toss is ignored, not Close or Mute');
act('menu');assert(!panel.open);assert.equal(opened,1);
for(const name of ['library','resume','settings','controller','multiplayer','my-ball']){
 panel.open=true;panel.dataset.panel=name;const before=back;
 act('menu');assert(panel.open,name+' ignores shake');assert.equal(back,before);
 act('back');assert.equal(back,before+1,name+' uses toss to go back');assert(!panel.open);
}
onHome=false;act('menu');assert.equal(lobbyBack,0,'game lobby ignores shake');act('back');assert.equal(lobbyBack,1);assert(!master.muted,'game lobby toss still returns to arcade');
const backPanel=shell.slice(shell.indexOf('  function backPanel(){'),shell.indexOf('  consoleMenu?.addEventListener'));
const child={open:true,dataset:{panel:'settings'},close(){this.open=false}},pages=[];
const ctx=vm.createContext({panel:child,tone(){},openPanel:name=>{pages.push(name);child.dataset.panel=name},launcher:{querySelector:()=>({click:()=>pages.push('controller')})}});
vm.runInContext(backPanel,ctx);ctx.backPanel();assert.deepEqual(pages,['console']);assert(child.open);ctx.backPanel();assert(!child.open);
for(const name of ['controller','multiplayer']){child.open=true;child.dataset.panel=name;ctx.backPanel();assert.equal(child.dataset.panel,'console');}
child.dataset.panel='my-ball';ctx.backPanel();assert.equal(pages.at(-1),'controller');
for(const file of ['index','putt-club']){const html=fs.readFileSync('dist/'+file+'.html','utf8');assert.match(html,/id="bzConsoleMenu"/);assert.match(html,/<nav class="bz-dock"[^>]*hidden/);assert(!html.includes('id="bzNextSong"'));assert(html.includes('<b>Mute</b><small>Toss</small>'));}
assert(!shell.includes("menuButton('Next song'"));
console.log('Home: five game choices with real end stops; one shake opens console menu; one home toss toggles master audio; panel/lobby single displayed gesture navigates back; nested Back and removed skip verified.');


const syncHero=shell.slice(shell.indexOf('  function syncHeroConnection(){'),shell.indexOf("  document.addEventListener('ballz:connection-ui'"));
const quickSetup={hidden:false,textContent:''},heroPlay={setAttribute(){},removeAttribute(){}},heroConnect={};
let heroState={ready:true,restoring:false,supported:true,phase:'ready',owner:'ball'};
const heroCtx=vm.createContext({
  current:{id:'racing',kind:'Racing'},window:{BallZDevDemo:false,BallZRacing:{hasSaved:true},BallZBowlingEntry:{hasSaved:true}},
  launcher:{dataset:{}},cat:{},$:()=>({}),play:heroPlay,setup:quickSetup,heroConnect,heroConnectLabel:{},
  connectionUI:()=>heroState,playLabel:()=> 'Play',
  demoGames:new Set(['golf','price','bowling','racing']),ballGames:new Set(),
  quickPuttAvailable:()=>heroCtx.current.id==='golf'&&!heroState.ready,
  quickPriceAvailable:()=>heroCtx.current.id==='price'&&!heroState.ready
});
vm.runInContext(syncHero,heroCtx);
for(const devDemo of [false,true])for(const ready of [false,true])for(const hasSaved of [false,true]){
  heroCtx.window.BallZDevDemo=devDemo;heroCtx.window.BallZRacing.hasSaved=hasSaved;
  heroState={...heroState,ready,phase:ready?'ready':'disconnected'};
  quickSetup.hidden=false;heroCtx.syncHeroConnection();
  assert(quickSetup.hidden,'Racing must not show a separate Game setup button');
  if(ready)assert(!heroPlay.hidden,'Racing Play remains available with a connected ball');
}
heroCtx.current.id='bowling';heroCtx.syncHeroConnection();
assert(!quickSetup.hidden,'Bowling keeps its saved round setup action');assert.equal(quickSetup.textContent,'Game setup');
heroState={...heroState,ready:false,phase:'disconnected'};
heroCtx.current.id='golf';heroCtx.syncHeroConnection();assert(!quickSetup.hidden);assert.equal(quickSetup.textContent,'Choose course');
heroCtx.current.id='price';heroCtx.syncHeroConnection();assert(!quickSetup.hidden);assert.equal(quickSetup.textContent,'Game setup');

const quick=fs.readFileSync('dist/console-controls/quick-key.js','utf8');assert(quick.includes("panel.dataset.panel==='console'?'Shake · Close':'Toss · Back'"));
{
 const launches=[],dialog={open:true,close(){this.open=false;}};
 const ctx=vm.createContext({retiredIds:new Set(['color','spin']),$:id=>id==='trivia'?{}:null,current:{},panel:dialog,
  window:{BallZDevDemo:false},entryHasSaved:()=>false,entryAction(){},tone(){},go:id=>launches.push(id)});
 const launch=shell.slice(shell.indexOf('  function launch('),shell.indexOf("  play.addEventListener('click',launch)"));
 vm.runInContext(launch,ctx);
 ctx.launch({entry:{id:'trivia-duel'},skipQuickDemo:true,multiplayer:true});
 assert.deepEqual(launches,['trivia-duel']);assert.equal(dialog.open,false,'two-ball tile closes the panel and opens the duel route');
 ctx.launch({entry:{id:'missing'},skipQuickDemo:true,multiplayer:true});assert.equal(launches.length,1,'unknown routes are still rejected');
}
{
 const closeSlice=shell.slice(shell.indexOf("  panel.addEventListener('close'"),shell.indexOf('  const fullscreenButton='));
 let onClose=null,focused=null;
 const activeTile={focus(){focused='active-tile';}};
 const hiddenDock={isConnected:true,closest:sel=>sel.includes('[hidden]')?{}:null,focus(){focused='hidden-dock';}};
 const detached={isConnected:false,closest:()=>null,focus(){focused='detached';}};
 const visibleBtn={isConnected:true,closest:()=>null,focus(){focused='visible-btn';}};
 const consoleMenu={isConnected:true,closest:()=>null,setAttribute(){},focus(){focused='console-menu';}};
 const closeCtx=vm.createContext({
  panel:{open:false,addEventListener:(ev,fn)=>{if(ev==='close')onClose=fn;}},
  consoleMenu,stopPairUpdates:null,pendingFocus:null,home:{hidden:false},
  launcher:{dataset:{controlMode:'ball'}},shelf:{querySelector:()=>activeTile}
 });
 vm.runInContext(closeSlice,closeCtx);
 closeCtx.pendingFocus=hiddenDock;onClose();assert.equal(focused,'active-tile','closing panel returns focus to active shelf tile instead of hidden dock');
 focused=null;closeCtx.pendingFocus=detached;onClose();assert.equal(focused,'active-tile','detached origin falls back to active shelf tile');
 focused=null;closeCtx.pendingFocus=consoleMenu;onClose();assert.equal(focused,'active-tile','ball mode redirects consoleMenu focus back to active shelf tile');
 closeCtx.launcher.dataset.controlMode='mouse';focused=null;closeCtx.pendingFocus=visibleBtn;onClose();assert.equal(focused,'visible-btn','visible origin keeps focus');
 assert(shell.includes("fullscreenButton.addEventListener('click',()=>{tone('confirm');toggleFullscreen();});"),'TV mode button passes explicit confirm cue');
 console.log('Home focus recovery and TV mode cue verified.');
}


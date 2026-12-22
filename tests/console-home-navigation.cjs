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
act('left');assert.equal(cues.at(-1),'edge');assert.equal(opened,0);
for(const target of games.slice(1)){act('right');assert.equal(focused,target)}
act('right');assert.equal(cues.at(-1),'edge');assert.equal(focused,games[4]);assert.equal(opened,0,'cannot browse past More Games into settings');
act('select');assert.equal(launched,1);
act('back');assert(master.muted);assert.equal(hint,'Audio muted');act('back');assert(!master.muted);assert.equal(hint,'Audio on');
act('menu');assert.equal(opened,1);assert(panel.open);
act('back');assert.equal(back,1);assert(!panel.open);assert(!master.muted,'toss inside console menu is Back, not mute');
act('menu');act('menu');assert(!panel.open);assert.equal(opened,2);
panel.open=true;panel.dataset.panel='library';act('back');assert.equal(back,2);assert(!master.muted,'toss inside More Games is Back');
onHome=false;act('back');assert.equal(lobbyBack,1);assert(!master.muted,'game lobby toss still returns to arcade');
const backPanel=shell.slice(shell.indexOf('  function backPanel(){'),shell.indexOf('  consoleMenu?.addEventListener'));
const child={open:true,dataset:{panel:'settings'},close(){this.open=false}},pages=[];
const ctx=vm.createContext({panel:child,tone(){},openPanel:name=>{pages.push(name);child.dataset.panel=name},launcher:{querySelector:()=>({click:()=>pages.push('controller')})}});
vm.runInContext(backPanel,ctx);ctx.backPanel();assert.deepEqual(pages,['console']);assert(child.open);ctx.backPanel();assert(!child.open);
for(const name of ['controller','multiplayer']){child.open=true;child.dataset.panel=name;ctx.backPanel();assert.equal(child.dataset.panel,'console');}
child.dataset.panel='my-ball';ctx.backPanel();assert.equal(pages.at(-1),'controller');
for(const file of ['index','putt-club']){const html=fs.readFileSync('dist/'+file+'.html','utf8');assert.match(html,/id="bzConsoleMenu"/);assert.match(html,/<nav class="bz-dock"[^>]*hidden/);assert(!html.includes('id="bzNextSong"'));assert(html.includes('<b>Mute</b><small>Toss &amp; catch</small>'));}
assert(!shell.includes("menuButton('Next song'"));
console.log('Home: five game choices with real end stops; one shake opens console menu; one home toss toggles master audio; panel/lobby toss navigates back; nested Back and removed skip verified.');

const assert=require('node:assert/strict');
let time=0;Object.defineProperty(globalThis,'performance',{configurable:true,value:{now:()=>time}});
const D=require('../dist/console-controls/direct-menu.js');
const f=()=>{},resume=D.custom('resume','Resume',f),restart=D.custom('restart','Restart round',f),end=D.custom('end','End round',f),arcade=D.custom('arcade','Arcade',f),view=D.custom('view','Course view',f);
const p=D.layout([resume,restart,end,arcade,view]);
// Pause has the same three places everywhere: blue keeps playing, green starts
// over, red leaves. More ways out sit behind red, with Back on blue.
assert.equal(p.slots.blue,resume);assert.equal(p.slots.green,restart);assert(p.slots.red.more,'red opens the rest');assert.equal(p.slots.red.to,1);
const visited=new Set();
for(let i=0;i<p.count;i++){const page=D.layout([resume,restart,end,arcade,view],i);for(const x of Object.values(page.slots))if(x&&!x.more)visited.add(x.id);if(i>0)assert(page.slots.blue?.more,'blue moves on or goes back on later pages');if(Object.values(page.slots).includes(end))assert.equal(page.slots.red,end);}
assert.equal(D.layout([resume,restart,end,arcade,view],p.count-1).slots.blue.to,0,'the last page goes back to the main page');
assert.equal(visited.size,5,'all original pause actions available');
{const home=D.custom('home','Home',f),m=D.layout([resume,restart,home]);assert.equal(m.slots.blue,resume);assert.equal(m.slots.green,restart);assert.equal(m.slots.red,home);assert.equal(m.count,1,'three choices fit on one page');}
{const home=D.custom('home','Home',f),songs=D.custom('songs','New song',f),m=D.layout([resume,restart,songs,home]);assert.equal(m.slots.red.label,'Leave');const w=D.layout([resume,restart,songs,home],1);assert.equal(w.slots.red,home);assert.equal(w.slots.green,songs);assert.equal(w.slots.blue.label,'Back');}
const yes=D.custom('confirm','Restart',f),no=D.custom('cancel','Keep playing',f);
assert.equal(D.layout([no,yes],0,undefined,'confirm').slots.red,yes);
assert.equal(D.layout([no,yes],0,undefined,'confirm').slots.blue,no);
let hits=[],kind='setup';
const items=[{...D.custom('restart','Restart',()=>{hits.push('ask');kind='confirm'}),nativeConfirm:true},D.custom('resume','Resume',()=>hits.push('resume')),arcade];
const confirmation=[D.custom('confirm','Restart',()=>{hits.push('confirmed');kind='setup'}),D.custom('cancel','Keep playing',()=>{hits.push('cancel');kind='pause'})];
D.register('test',()=>({key:kind,kind,items:kind==='confirm'?confirmation:items}));
for(const action of ['left','right','select'])assert(!D.dispatch('test',action),'ordinary menu falls through to original cursor');
assert.deepEqual(hits,[]);
kind='pause';assert(D.dispatch('test','left'));assert.deepEqual(hits,['resume'],'resume is immediate without a page countdown');
assert(D.dispatch('test','select'));assert.deepEqual(hits,['resume','ask'],'green restart opens its own question');
time+=500;assert(D.dispatch('test','right'));assert.deepEqual(hits,['resume','ask','confirmed'],'red confirms in the distinct screen');
assert(!D.dispatch('test','right'),'no pause command outside pause');
console.log('Direct color menus: pause-only ownership, red restart/end and same-red confirmation, blue resume/cancel, access to every option, cursor fall-through passed.');
const fs=require('node:fs'),vm=require('node:vm');
{
 const script=fs.readFileSync('dist/console-controls/direct-menu.js','utf8');
 const nodes=[];
 const host={dataset:{},append(b){b.parentElement=host;nodes.push(b);}};
 const make=(id,text)=>({id,textContent:text,dataset:{},parentElement:host,hidden:false,disabled:false,
  getAttribute(){return null},setAttribute(){},querySelector(){return null},closest(){return null},getClientRects(){return [{}]},
  click(){},addEventListener(){},remove(){nodes.splice(nodes.indexOf(this),1)}});
 const buttons=[make('resume','Resume'),make('restart','Restart'),make('end','End round'),make('arcade','Arcade')];
 const sandbox={document:{body:{dataset:{}},hidden:false,createElement:()=>make('','')},setInterval(){}};
 vm.createContext(sandbox);vm.runInContext(script,sandbox);const direct=sandbox.BallZDirectMenu;
 let enabled=true;
 direct.register('fixture',()=>enabled?{kind:'pause',key:'fixture',items:direct.build(buttons)}:null);
 direct.refresh();
 assert.equal(buttons[0].dataset.bzDirectColor,'blue');assert.equal(buttons[0].dataset.bzActionIcon,'▶');assert.equal(sandbox.document.body.dataset.bzDirectKind,'pause');
 assert.equal(buttons[1].dataset.bzDirectColor,'green');assert.equal(buttons[1].dataset.bzActionIcon,'↻');
 assert.equal(buttons[2].dataset.bzDirectOffpage,'true');
 assert.equal(nodes.length,1);assert.equal(nodes[0].parentElement,host);assert.equal(nodes[0].dataset.bzDirectColor,'red','Leave is in the option container');assert.equal(nodes[0].textContent,'Leave');
 assert.equal(host.dataset.bzPauseTiles,'3','the holder lines up three cards');
 direct.dispatch('fixture','right');assert.equal(buttons[2].dataset.bzDirectColor,'red');assert.equal(buttons[3].dataset.bzDirectColor,'green');assert.equal(nodes.length,1);assert.equal(nodes[0].dataset.bzDirectColor,'blue');assert.equal(nodes[0].textContent,'Back');
 enabled=false;direct.refresh();assert.equal(nodes.length,0);assert.equal(host.dataset.bzPauseTiles,undefined);assert.equal(sandbox.document.body.dataset.bzDirectKind,undefined);assert(buttons.every(b=>!b.dataset.bzDirectColor&&!b.dataset.bzDirectOffpage));
}
{
 const source=fs.readFileSync('dist/console-shell/console.js','utf8');
 const start=source.slice(source.indexOf('const storageKey ='),source.indexOf('function save()'));
 const result=vm.runInNewContext(start+';prefs',{localStorage:{getItem:()=>JSON.stringify({selected:'price',sound:false,previews:false})}});
 assert.equal(result.selected,'golf');assert.equal(result.sound,false);assert.equal(result.previews,false);
 assert(source.includes("let current=soloEntries.find(x=>x.id==='golf')"));
 assert(!fs.readFileSync('dist/console-controls/menu-controls.js','utf8').includes("direct?.dispatch('console'"));
}
console.log('Inline button badges, in-menu pagination, cleanup on leaving pause, and Putt Club default with preferences preserved passed.');
{
 let ended=0,paused=true;
 const endAction={...D.custom('end-match','End match',()=>{ended++;paused=false}),confirmTwice:true};
 D.register('inline-confirm',()=>paused?{key:'match',kind:'pause',items:[endAction]}:null);
 D.dispatch('inline-confirm','red');assert.equal(ended,0);
 D.dispatch('inline-confirm','red');assert.equal(ended,0,'rebound tap is ignored');time+=500;D.dispatch('inline-confirm','red');assert.equal(ended,1);
}
console.log('Inline red-again confirmation protects existing one-step End match.');
{
 const replay=D.custom('race-again','Race again',f),setup=D.custom('track','Choose track',f),home=D.custom('arcade','Arcade',f);
 const bronze=D.layout([replay,setup,home],0,undefined,'results');
 assert.equal(bronze.slots.blue,replay,'blue repeats the game as in Putt Club');
 assert.equal(bronze.slots.red,setup,'red changes setup as in Putt Club');
 assert.equal(bronze.slots.green,home);
 const next=D.custom('next','Next: Driver 2',f);
 assert.equal(D.layout([next,setup,home],0,undefined,'results').slots.green,next,'pass-and-tap-green instruction matches result handler');
 const bonusDone=D.custom('priceBonusDone','Tap green to return to scores',f);
 assert.equal(D.layout([bonusDone],0,undefined,'results').slots.green,bonusDone);
 const extra=D.custom('turbo','Try Turbo',f),set=new Set();
 const gold=D.layout([replay,extra,setup,home],0,undefined,'results');
 for(let i=0;i<gold.count;i++)for(const x of Object.values(D.layout([replay,extra,setup,home],i,undefined,'results').slots))if(x&&!x.more)set.add(x.id);
 assert.equal(set.size,4,'all result options remain reachable');
 let count=0,available=true;
 D.register('results-test',()=>available?{key:'bronze',kind:'results',items:[D.custom('again','Race again',()=>count++),setup,home]}:null);
 D.dispatch('results-test','left');assert.equal(count,1,'replay is immediate after results');available=false;
 assert(!D.dispatch('results-test','left'));
}
{
 let count=0;
 const restart={...D.custom('restart','Restart',()=>count++),confirmTwice:true};
 D.register('cancel-test',()=>({key:'pause',kind:'pause',items:[restart]}));
 D.dispatch('cancel-test','green');assert(D.cancel('cancel-test'));
 D.dispatch('cancel-test','green');assert.equal(count,0,'back cancels pending confirmation');
 time+=500;assert(globalThis.BallZCountdown,'the shared countdown ships with the menu');D.dispatch('cancel-test','green');assert.equal(count,1,'without a page the countdown finishes at once');
}
console.log('Results use Putt Club colors; race medal, next driver, bonus return, overflow and confirmation cancellation passed.');
{
 let count=0,help=true;
 const gotIt=D.custom('got-it','Got it',()=>count++,'green');
 const back=D.custom('back','Back',()=>help=false,'red');
 const map=D.layout([gotIt,back],0,undefined,'short');
 assert.equal(map.slots.green,gotIt);assert.equal(map.slots.red,back);assert.equal(map.slots.blue,null);
 D.register('help-test',()=>help?{key:'help',kind:'short',items:[gotIt,back]}:null);
 D.dispatch('help-test','green');assert.equal(count,1,'intentional help acknowledgement takes one tap');
 D.dispatch('help-test','red');assert(!help,'ordinary back action is a single tap');
}
console.log('Short handoff and instructional action colors, single-tap instruction acknowledgement, ordinary one-tap Back passed.');

{
 const make=(id,text)=>({id,textContent:text,dataset:{},getAttribute(){return null},querySelector(){return null},closest(){return null},getClientRects(){return [{}]},matches(){return false},click(){calls.push(id)}});
 let calls=[];const start=make('start','Start game'),resume=make('continue','Continue round'),back=make('back','Back');
 assert.equal(D.select(start,undefined,'lobby'),false);assert.deepEqual(calls,[]);assert.equal(start.dataset.bzMenuConfirm,'green');
 assert.equal(D.select(start,undefined,'lobby'),false,'recoil cannot confirm');
 time+=500;assert.equal(D.select(start,undefined,'lobby'),true);assert.deepEqual(calls,['start']);assert(!start.dataset.bzMenuConfirm);
 assert.equal(D.select(resume,undefined,'lobby'),true);
 const reset=make('reset','Reset calibration'),course=make('course','Summit Lodge');
 D.select(reset,undefined,'lobby');time+=500;assert(D.cancel('lobby'));assert.equal(D.select(reset,undefined,'lobby'),false);time+=8100;assert.equal(D.select(reset,undefined,'lobby'),false,'stale selection never commits');
 D.select(start,undefined,'lobby');assert(!reset.dataset.bzMenuConfirm);time+=500;assert.equal(D.select(course,undefined,'lobby'),true,'innocent option is immediate and cancels pending start');
 assert(!start.dataset.bzMenuConfirm);assert.equal(D.select(back,undefined,'lobby'),true);assert.deepEqual(calls,['start','continue','course','back']);
 for(const label of ['Continue round','Course view','Solo','Small space','Got it','Keep saved round','Next','Choose track'])assert(!D.needsConfirmation(D.custom(label,label,f),'short'),label);
 for(const label of ['Restart round','Reset calibration','End game','Disconnect Ball2','Forget ball'])assert(D.needsConfirmation(D.custom(label,label,f),'short'),label);
 assert(D.needsConfirmation(D.custom('arcade','Arcade',f),'pause'));
 assert(D.needsConfirmation(D.custom('home','Home',f),'pause'));
 assert(D.needsConfirmation(D.custom('home','Back to Home',f),'pause'));
 assert(!D.needsConfirmation({...D.custom('end','End game',f),nativeConfirm:true},'pause'));
 assert(!D.needsConfirmation({...D.custom('end','End game',f),confirmTwice:true},'confirm'));
 D.reset();
}
console.log('Shared cursor confirmation: one tap arms, quick rebound/old choice cannot commit, back cancels, fresh repeated tap commits.');


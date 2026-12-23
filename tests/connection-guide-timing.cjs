const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {create}=require('../dist/console-controls/connect-intro.js');
const {powerFor}=require('../dist/console-controls/connection-ux.js');
const ready={ready:true,id:'ball-one',eligible:true},cold={ready:false,id:null,eligible:true};
{
 const gate=create();assert.equal(gate.observe(ready),false,'fail open if menu controls did not initialize');
 gate.observe(cold);gate.enable();
 assert(!gate.observe(cold));assert(gate.observe(ready),'first readiness holds the arcade before any reveal');
 assert.equal(powerFor({ready:true},gate.pending),'training');assert.equal(powerFor({ready:false,phase:'calibrating'},true),'aligning','never fake hardware readiness');
 assert(gate.observe(ready),'repeated ready events cannot trigger wave early');
 assert(!gate.finish('wrong-ball'));assert(gate.pending);
 assert(gate.finish('ball-one',{left:20,top:25,width:300,height:300}));assert(!gate.pending);
 assert.equal(powerFor({ready:true},gate.pending),'live','completion releases colour');
 assert.deepEqual(gate.takeOrigin(),{left:20,top:25,width:300,height:300});assert.equal(gate.takeOrigin(),null,'no stale origin for returning ball');
 assert(!gate.observe(ready),'no second lesson in the same live session');
 gate.observe(cold);assert(!gate.observe(ready),'completed ball skips the lesson on reconnect');
 const other={...ready,id:'ball-two'};assert(!gate.observe(other),'one lesson total per visit, even if the ball changes');
}
{
 const gate=create();gate.enable(id=>id==='ball-one');assert(gate.observe(ready),'a remembered ball still receives the lesson on a fresh visit');
 gate.observe(cold);assert(gate.observe(ready),'disconnect before completion does not mark the visit complete');
 assert(!gate.observe({...ready,eligible:false}),'never interrupt an active game');
 assert(gate.observe(ready),'eligible menu can resume a pending lesson');
 assert(gate.finish('ball-one'));assert(!gate.observe(ready),'skip and completion release the same connection');
 gate.observe(cold);assert(!gate.observe(ready),'reconnect after completion does not repeat the lesson');
 const fresh=create();fresh.enable();assert(fresh.observe(ready),'next page visit starts a new lesson');
}
const source=fs.readFileSync('dist/console-controls/menu-controls.js','utf8'),update=source.slice(source.indexOf(' function updateGuide(){'),source.indexOf(' // Reuse the browser'));
function setup(){
 const state={ready:false,visible:true,menu:true,id:'test-ball',remote:false},guide={open:false},practice={open:false},session={listening:true},opened=[];
 const intro=create();intro.enable();
 const ctx={guide,practice,session,intro,introActiveId:null,environment:()=>state,onMenu:()=>state.menu,welcomeContext:()=>state.menu,tryWelcome(){},connectedId:()=>state.id,page:'home',dismissGuide:()=>{guide.open=false},closePractice:()=>{practice.open=false;ctx.introActiveId=null},startPractice:id=>{practice.open=true;ctx.introActiveId=id;opened.push(id)}};
 vm.createContext(ctx);vm.runInContext(update,ctx);
 return {state,session,guide,practice,intro,opened,step:props=>{Object.assign(state,props);ctx.updateGuide()}};
}
{
 const t=setup();t.step({});assert(!t.practice.open);
 t.step({ready:true});assert(t.practice.open,'instruction starts immediately after genuine ready, not after the wave');assert(t.intro.pending);
 t.step({});assert.deepEqual(t.opened,['test-ball'],'no duplicate popup');
 t.intro.finish('test-ball');t.step({});assert(!t.practice.open);assert(!t.intro.pending);
 t.step({ready:false});t.step({ready:true});assert.deepEqual(t.opened,['test-ball'],'completed tutorial never reopens on reconnect');
}
{
 const t=setup();t.step({ready:true,visible:false});assert(!t.practice.open);assert(t.intro.pending);
 t.session.listening=false;t.step({visible:true});assert(!t.practice.open,'wait until menu detector actually listens');
 t.session.listening=true;t.step({});assert(t.practice.open);
 t.step({ready:false});assert(!t.practice.open);assert(!t.intro.pending);
 t.step({ready:true});assert(t.practice.open,'resume lesson after interrupted connection');
}
{
 const t=setup();t.step({ready:true,menu:false});assert(!t.practice.open);t.step({menu:true});assert(t.practice.open,'tutorial begins when menu is eligible, not inside the game');
}

{
 const finish=source.slice(source.indexOf(' function tryWelcome(){'),source.indexOf(' const practiceMoves='));
 function setupWelcome(busy=false){
  const state={ready:true,id:'test-ball'},intro=create();intro.enable();intro.observe({ready:true,id:state.id,eligible:true});
  const calls=[],practice={open:true,querySelector:()=>null};let menu=true,queuedValid;
  const voice={speaking:busy,speak:(words,opts)=>{assert.equal(opts.channel,'welcome');assert.equal(opts.priority,0);assert(opts.valid());queuedValid=opts.valid;calls.push(words);return true;}};
  const ctx={practice,intro,introActiveId:state.id,environment:()=>state,connectedId:()=>state.id,closePractice:()=>{practice.open=false;ctx.introActiveId=null},session:{resetPipeline(){}},now:()=>0,lastState:'',setHint(){},defaultHint:()=>'',onHome:()=>menu,welcomeContext:()=>menu&&!practice.open,shelf:{querySelector:()=>({focus(){}})},document:{dispatchEvent:e=>calls.push(e.type)},CustomEvent:function(type){this.type=type},window:{BallZVoice:voice},welcomePending:false};
  vm.createContext(ctx);vm.runInContext(finish,ctx);
  return {ctx,calls,state,voice,intro,practice,leave:()=>{menu=false},valid:()=>queuedValid()};
 }
 const t=setupWelcome();t.ctx.finishPractice();
 assert.deepEqual(t.calls,['ballz:intro-complete','Welcome to BallZ! Ready for an adventure?'],'one immediate greeting after the lesson, no redundant control narration');
 t.ctx.tryWelcome();t.ctx.finishPractice();assert.equal(t.calls.length,2,'no duplicate greeting');
 t.leave();assert(!t.valid(),'leaving the menu invalidates the greeting');
 const b=setupWelcome(true);b.ctx.finishPractice();assert.deepEqual(b.calls,['ballz:intro-complete'],'busy voice does not lose the greeting');
 b.voice.speaking=false;b.ctx.tryWelcome();assert.deepEqual(b.calls,t.calls,'deferred greeting plays at the first quiet moment');
 b.ctx.tryWelcome();assert.equal(b.calls.length,2);
 const d=setupWelcome();d.state.ready=false;d.ctx.finishPractice();assert.equal(d.calls.length,0,'disconnect cannot trigger welcome');
}
for(const f of ['index','putt-club']){const html=fs.readFileSync('dist/'+f+'.html','utf8');assert(html.indexOf('connect-intro.js?')<html.indexOf('menu-controls.js?'));assert(html.indexOf('menu-controls.js?')<html.indexOf('connection-ux.js?'));assert(html.includes('connect-intro.css?'));}
const ux=fs.readFileSync('dist/console-controls/connection-ux.js','utf8');
assert(ux.includes("doc.addEventListener('ballz:intro-complete',render)"));
assert(ux.includes("win.BallZConnectIntro?.takeOrigin()"));
assert(source.includes("closePractice(true);session.resetPipeline(now())"));
assert(source.includes('intro?.enable()'),'automatic lesson is visit-scoped, not persisted');
assert(!source.includes('ballz-host-welcome-v1'),'no session-storage welcome suppression across visits');
assert(source.includes("get('bzPracticeSkip').addEventListener('click',finishPractice)"),'corner Skip always exits the entire lesson');
console.log('First native-ready connection per visit -> five single moves -> completion -> colour wave; identity, interrupted sessions, hidden tabs, detector readiness, reduced dependencies, and repeat connection checks passed.');

// Revisit a step without repeating voice; an explicit new practice can teach
// again, including returning devices.
{
 const fn=source.slice(source.indexOf(' function speakPractice('),source.indexOf(' window.BallZMasterSound?.subscribe',source.indexOf(' function speakPractice(')));
 const calls=[],valids=[],ctx={step:0,practiceRun:1,practice:{open:true},practiceAdvancing:false,practiceVoiceEnabled:true,practiceSpoken:new Set(),window:{BallZVoice:{discard(){},speak(words,opts){assert(opts.valid());calls.push(words);valids.push(opts.valid);return true}}}};
 vm.createContext(ctx);vm.runInContext(fn,ctx);
 ctx.speakPractice('Tap red');ctx.speakPractice('Tap red');assert.deepEqual(calls,['Tap red']);
 ctx.step=1;assert(!valids[0]());ctx.speakPractice('Tap blue');ctx.step=0;ctx.speakPractice('Tap red');assert.deepEqual(calls,['Tap red','Tap blue']);
 ctx.practiceRun++;assert(!valids[0](),'a previous tutorial run is stale');
 ctx.practiceSpoken.clear();ctx.practiceVoiceEnabled=false;ctx.speakPractice('Tap red');assert.equal(calls.length,2,'explicit voice gate remains honored');
}
// Use the actual visual-key refresher, including long idle waits on different
// menus. The reminder must still animate without consulting the narrator.
{
 let clock=1000,refresh,animated=0,requests=0;
 const key={parentElement:{id:'menu'},innerText:'Tap red or blue',getClientRects:()=>[{}],classList:{remove(){},add(c){assert.equal(c,'bz-key-remind');animated++}},offsetWidth:10};
 const document={hidden:false,body:{dataset:{bzBallPower:'live'}},getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[key]};
 const location={hash:'#home'},window={BallZVoice:{speak(){requests++}}};
 vm.runInNewContext(fs.readFileSync('dist/console-controls/quick-key.js','utf8'),{window,document,location,performance:{now:()=>clock},setInterval:fn=>refresh=fn});
 clock+=10000;refresh();assert.equal(animated,1);location.hash='#racing';refresh();clock+=10000;refresh();assert.equal(animated,2);
 assert.equal(requests,0,'idle menu hints remain entirely visual');
}
console.log('Narrator onboarding: each step once, stale run rejected, returning visits narrate the tutorial; idle keys animate without speech.');

// Completing the tutorial does not cut a playing Toss clip, but other exit
// paths and other cues still stop normally; never retain stale pending speech.
{
 const fn=source.slice(source.indexOf(' function stopPracticeVoice('),source.indexOf(' function speakPractice('));
 const calls=[],voice={channel:'practice',activeCue:'toss',discard:c=>calls.push(['discard',c]),stop:c=>calls.push(['stop',c])};
 const ctx={window:{BallZVoice:voice}};vm.createContext(ctx);vm.runInContext(fn,ctx);
 ctx.stopPracticeVoice(true);assert.deepEqual(calls,[['discard','practice']]);
 ctx.stopPracticeVoice();voice.activeCue='shake';ctx.stopPracticeVoice(true);
 assert.deepEqual(calls.slice(1),[['stop','practice'],['stop','practice']]);
 assert(source.includes("'Tap blue for left.'")&&source.includes("'Tap red for right.'"));
}

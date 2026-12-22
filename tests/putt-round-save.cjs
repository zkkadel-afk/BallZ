/* Round recovery works against every actual course, not placeholder geometry. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const G=require('../dist/golf-game'),T=require('../dist/golf-tour'),R=require('../dist/putt-round-save');
const store=new Map(),io={safeGet:k=>store.get(k),safeSet:(k,v)=>(store.set(k,JSON.parse(JSON.stringify(v))),true)};
const snapshot=(region,route,offset,index,ball,difficulty='club')=>({
 region,route,offset,index,ball,shots:2,aim:.6,power:45,physical:true,floor:false,assisted:false,interrupted:true,difficulty,
 results:Array.from({length:index},(_,i)=>{let c=T.hole(region,offset+i,difficulty);return {name:c.name,par:c.par,strokes:3,route:'',bank:false,holeRoutes:[]}}),
 currentRoutes:['Upper green drop']
});
let checkpoints=0;
for(let region=0;region<5;region++)for(const difficulty of ['relaxed','club','expert'])for(let i=0;i<18;i++){
 const c=T.hole(region,i,difficulty),ball=G.newBall(c),record=snapshot(region,'18',0,i,ball,difficulty);
 assert(R.save(record,io,T),c.name);
 const saved=R.load(io,T);
 assert.equal(saved.index,i);assert.deepEqual(saved.ball,ball);assert.equal(saved.shots,2);assert.equal(saved.interrupted,true);assert.deepEqual(saved.currentRoutes,['Upper green drop']);
 assert.equal(saved.results.length,i);assert(saved.physical);checkpoints++;
 // A restored tee uses the exact same real shot simulation, including stations and elevated tees.
 const restored={...saved.ball},origin={...ball};G.putt(restored,.6,45);G.putt(origin,.6,45);
 for(let f=0;f<120;f++){const a=G.tick(restored,c,1/60),b=G.tick(origin,c,1/60);assert.equal(a,b);assert.equal(restored.x,origin.x);assert.equal(restored.y,origin.y);if(a==='hole'||a==='water'||a==='stop')break}
}
for(const [route,offset,length] of [['9',0,9],['back',9,9],['18',0,18],['1',17,1]]){
 const record=snapshot(0,route,offset,length,null);assert(R.save(record,io,T));const s=R.load(io,T);
 assert.equal(s.index,s.length);assert.equal(s.results.length,length);assert.equal(s.ball,null);assert(!s.interrupted);
}
const record=snapshot(0,'18',0,3,G.newBall(T.hole(0,3,'club')));
assert(!R.save({...record,region:5},io,T));assert(!R.save({...record,route:'toString'},io,T));assert(!R.save({...record,offset:3},io,T));
assert(!R.save({...record,results:[]},io,T));assert(!R.save({...record,ball:{...record.ball,x:Infinity}},io,T));
assert(!R.save({...record,results:record.results.map((h,i)=>i===0?{...h,par:99}:h)},io,T));
assert(!R.save(record,{safeSet:()=>false},T));
assert(R.clear(io));assert.equal(R.load(io,T),null);
console.log(checkpoints+' actual course/difficulty checkpoints and deterministic restored physics; completed route, corruption and unavailable storage checks passed.');

// Exercise the production UI state machine with a real local round journal and fresh VM on reload.
const html=fs.readFileSync('dist/index.html','utf8'),ids=new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]));
const quit=()=>{};
const profileStorageMap=new Map(),profileStorage={getItem:k=>profileStorageMap.get(k),setItem:(k,v)=>profileStorageMap.set(k,v)};
function create(profileId=null){
 const nodes=new Map(),listeners={};
 class Motion{start(){this.enabled=true}stop(){this.enabled=false}drain(){return {events:[],rawTwist:0}}}
 class Audio{unlock(){}configure(){}setScene(){}cue(){}}
 const el=id=>({id,hidden:false,disabled:false,checked:false,textContent:'',value:id==='golfLength'?'18':id==='golfDifficulty'?'club':'0',dataset:{},style:{},children:[],classList:{toggle(){}},append(...v){this.children.push(...v)},replaceChildren(){this.children=[]},setAttribute(){},removeAttribute(){},addEventListener(n,f){listeners[id+':'+n]=f},getContext(){return null},getBoundingClientRect(){return {left:0,top:0,width:1000,height:600}}});
 const $=id=>{assert(ids.has(id),id);if(!nodes.has(id))nodes.set(id,el(id));return nodes.get(id)};
 let time=500;
 const sandbox={console,page:'golf',$,BallZGolf:G,BallZTour:T,BallZInternet:{...io,MotionInput:Motion},BallZGolfRoll:require('../dist/golf-roll'),BallZAudio:{ShowAudio:Audio},ImpactDetector:class{},ShakeDetector:class{},GolfArt:{base:()=>({}),draw(){}},BallZGolfWorld:{World:class{draw(){return true}},mini:quit},performance:{now:()=>time},navigator:{bluetooth:{}},requestAnimationFrame:quit,window:{addEventListener(n,f){listeners[n]=f}},document:{body:el('body'),hidden:false,createElement:()=>el(''),addEventListener(n,f){listeners[n]=f}}};
 sandbox.BallZPlaySpace=require('../dist/console-controls/play-space.js').create();sandbox.BallZRollLab=require('../dist/roll-lab-core.js');
 const ctx=vm.createContext(sandbox),run=s=>vm.runInContext(s,ctx);
 for(const file of ['putt-round-save','golf-ui'])run(fs.readFileSync('dist/'+file+'.js','utf8'));
 if(profileId!==null){
  sandbox.profileStorage=profileStorage;sandbox.profileId=profileId;
  for(const file of ['player-profile','profile-records'])run(fs.readFileSync('dist/console-controls/'+file+'.js','utf8'));
  run('const playerStore=BallZPlayerProfile.createStore(profileStorage);const resultAdapter=BallZProfileRecords.attach(playerStore,()=>profileId);');
 }
 return {run,$,listeners,advance(){time+=1000/60;run('golfFrame('+time+')')}};
}
let ui=create();ui.run('golfPhase("ready");golfRegion=1;golfStart(true);golfShots=2;golfHoled();golfNextHole();golfAim=.8;golfPower=55;golfBlueAction();golfLaunch()');
let pre=R.load(io,T);assert(pre.interrupted);assert.equal(pre.index,1);assert.equal(pre.shots,0);assert.equal(ui.run('golfShots'),1);
ui=create();ui.run('golfPhase("disconnected")');assert(!ui.$('golfResumeRound').hidden&&ui.$('golfResumeRound').disabled);ui.run('golfRestoreRound()');assert.equal(ui.run('golfState'),'lobby');
ui.run('golfPhase("ready");golfRestoreRound()');assert.equal(ui.run('golfState'),'aim');assert.equal(ui.run('golfHoleIndex'),1);assert.equal(ui.run('golfShots'),0);assert.equal(ui.run('golfRegion'),1);assert.equal(ui.run('golfAim'),.8);assert.equal(ui.run('golfPower'),55);assert.equal(ui.run('golfResults.length'),1);assert.equal(ui.run('golfPhysical'),true);assert.match(ui.$('golfToast').textContent,/interrupted shot/);
ui.run('golfShots=3;golfHoled()');assert.equal(R.load(io,T).index,2);assert.equal(R.load(io,T).ball,null);
ui=create();ui.run('golfPhase("ready");golfRestoreRound()');assert.equal(ui.run('golfHoleIndex'),2);assert.equal(ui.run('golfShots'),0);assert.equal(ui.run('golfCourse.name'),T.hole(1,2,'club').name);assert.equal(ui.run('golfResults.length'),2);
ui.run('golfFinish(true);golfReset()');assert.equal(R.load(io,T),null);assert(ui.$('golfResumeRound').hidden);
const completed=snapshot(3,'back',9,9,null);assert(R.save(completed,io,T));ui=create();ui.run('golfPhase("disconnected");golfRestoreRound()');assert.equal(ui.run('golfState'),'finished');assert.equal(ui.run('golfResults.length'),9);assert.equal(R.load(io,T),null);assert.equal(io.safeGet('ballz-golf-best')['tour:3:club:back:round'],27);
console.log('Fresh-page recovery: physical reconnect gate, interrupted shot, next hole, explicit end, and final scorecard passed.');


// Owner is recorded at the initial tee, across refresh, and when the last hole is saved.
ui=create('ball:A');ui.run('golfPhase("ready");$("golfLength").value="1";golfRegion=2;golfStart(true)');
assert.equal(R.load(io,T).owner,'ball:A');
ui=create('ball:B');ui.run('golfPhase("ready")');assert(ui.$('golfResumeRound').disabled);assert.match(ui.$('golfResumeDetail').textContent,/Original Ball2/);
ui.run('golfRestoreRound()');assert.equal(ui.run('golfState'),'lobby');
ui=create('ball:A');ui.run('golfPhase("ready");golfRestoreRound();golfShots=1;golfHoled()');
assert.equal(R.load(io,T).owner,'ball:A');assert.equal(ui.run('playerStore.read("ball:A").aces.length'),1);
ui=create('guest');ui.run('golfPhase("disconnected");golfRestoreRound()');assert.equal(ui.run('golfState'),'finished');assert.equal(ui.run('playerStore.read("ball:A").golf.length'),1);assert.equal(ui.run('playerStore.read("ball:B").golf.length'),0);assert.equal(ui.run('playerStore.read("guest").golf.length'),0);
ui=create('ball:B');ui.run('golfPhase("ready");$("golfLength").value="1";golfRegion=3;golfStart(true);profileId="guest";golfPhase("disconnected")');assert.equal(R.load(io,T).owner,'ball:B','disconnect retains original owner');
ui.run('profileId="ball:A";resultAdapter.checkIdentity();golfPhase("ready");golfSaveRound()');assert.equal(R.load(io,T).owner,null,'changed physical ball must not receive a record');
assert(R.save(snapshot(4,'1',0,0,G.newBall(T.hole(4,0,'club'))),io,T));ui=create('ball:B');ui.run('golfPhase("ready");golfRestoreRound();golfShots=1;golfHoled();golfNextHole()');assert.equal(ui.run('playerStore.read("ball:B").golf.length'),0,'legacy journal recovers without misattribution');
console.log('Original Ball2 checkpoint, wrong-ball gate, final-scorecard recovery, guest and legacy profile safeguards passed.');

// Actual non-ace results are personal, persist across reload, and do not
// leak to the second Ball2 or the guest view.
ui=create('ball:A');ui.run('golfPhase("ready");$("golfLength").value="1";golfRegion=2;$("golfPractice").value="4";golfStart(true);golfShots=3;golfHoled();golfNextHole();golfReset()');
assert.equal(ui.run('BallZPuttProfile.progress(2,"club","1",4).holes[4].best'),3);
assert.match(ui.$('golfBest').textContent,/My Ball/);
ui=create('ball:B');ui.run('golfPhase("ready");golfRegion=2;$("golfLength").value="1";$("golfPractice").value="4";golfBestLabel()');
assert.equal(ui.run('BallZPuttProfile.progress(2,"club","1",4).holes[4].best'),null);
assert.match(ui.$('golfBest').textContent,/No personal round record yet.*Device best 3/);
ui.run('profileId="ball:A";resultAdapter.checkIdentity()');assert.match(ui.$('golfBest').textContent,/Best · 3 strokes/);
console.log('Actual lobby refresh isolates player progress and labels unknown device bests.');

ui=create('ball:A');ui.run('golfPhase("ready");$("golfLength").value="18";golfStart(true,null,{space:"open",style:"tilt"});golfAim=.44;golfSaveRound()');
let tiltSave=R.load(io,T);assert.equal(tiltSave.rollStyle,'tilt');assert.equal(tiltSave.playSpace,'open');assert(tiltSave.assisted);
ui=create('ball:A');ui.run('BallZPlaySpace.set("seated");golfPhase("ready");golfRestoreRound()');
assert.equal(ui.run('golfState'),'floor');assert.equal(ui.run('golfSpaceRoll.fullScale'),21);assert.equal(ui.run('golfRollStyle'),'tilt');assert.equal(ui.run('golfAim'),.44);assert(ui.run('golfPracticeAssisted'));
ui.run('golfCancelFloor();golfSaveRound()');assert.equal(R.load(io,T).rollStyle,'twist');assert(R.load(io,T).assisted);
ui=create('ball:A');ui.run('golfPhase("ready");golfRestoreRound()');assert.equal(ui.run('golfState'),'aim');assert(ui.run('golfPracticeAssisted'));
console.log('Experimental full-round recovery preserves roll style, room scale, aim and record exclusion; switching back to twist remains recoverable.');

// A saved seated round keeps its control selection and direct native gate.
ui=create('ball:A');ui.run('golfPhase("ready");$("golfLength").value="9";golfStart(true,null,{style:"twist",space:"seated"});golfSaveRound()');
assert.equal(R.load(io,T).playSpace,'seated');assert(!R.load(io,T).assisted);
ui=create('ball:A');ui.run('golfPhase("ready")');assert(ui.run('BallZPuttResume.start()'));assert.equal(ui.run('golfSeated'),true);assert.equal(ui.run('golfState'),'aim');
console.log('Saved seated control mode resumes directly without becoming practice or changing the input.');

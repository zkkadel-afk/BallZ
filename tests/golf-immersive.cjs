/* Regression tests for the 3D presentation boundary and retained golf state machine. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const Tour=require('../dist/golf-tour.js');
require('../dist/golf-track.js');
const G=require('../dist/golf-game.js'),World=require('../dist/golf-world.js'),Roll=require('../dist/golf-roll.js');
for(const f of ['clover-front','clover-back','motion-front','motion-back','vista','clover-course-view','putt-camera'])require('../dist/'+f+'.js');
const html=fs.readFileSync('dist/index.html','utf8'),ids=new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]));
for(const n of ['golfViewport','golfMinimap','golfCamera','golfFull','golfReconnect','golfStage','golfHome3D','golfLobby3D'])assert(ids.has(n));
for(const n of ['materials','forest','desert','lagoon','sunset','night'])assert(fs.statSync('dist/golf-textures/'+n+'.webp').size>10000);
for(const n of Object.keys(World.shaders))assert(World.shaders[n].includes('void main'));
let meshes=0;for(let i=0;i<G.courses.length;i++)for(let v=0;v<4;v++){const c=G.courseAt(i,v,'club'),{mesh}=World.scene(c);assert(mesh.data.length>10000&&mesh.data.length%30===0);assert(mesh.data.every(Number.isFinite));meshes++;}
let tourMeshes=0,loopHole;
for(let world=0;world<5;world++)for(let index=0;index<18;index++){
  const hole=Tour.hole(world,index,'club');
  assert(hole.tour);
  if(hole.loop&&!loopHole)loopHole=hole;
  const {mesh}=World.scene(hole);
  assert(mesh.data.length>10000&&mesh.data.length%30===0,hole.name);
  assert(mesh.data.every(Number.isFinite),hole.name+' contains invalid vertices');
  tourMeshes++;
}
assert.equal(tourMeshes,90);
// Mock graphics transport; verify all geometry and matrices sent by the actual renderer, not a second camera implementation.
let buffer=0,drawCalls=0,matrices=0;const locs={aPos:0,aNormal:1,aColor:2,aMat:3};let gl=new Proxy({createBuffer:()=>++buffer,createProgram:()=>({}),getAttribLocation:(_,n)=>locs[n],getUniformLocation:(_,n)=>n,getShaderParameter:()=>true,getProgramParameter:()=>true,checkFramebufferStatus:()=>100,FRAMEBUFFER_COMPLETE:100,bufferData:(_,a)=>assert(a.every(Number.isFinite)),drawArrays:(_,start,n)=>{assert(n>0);drawCalls++},uniformMatrix4fv:(_,transpose,m)=>{assert.equal(m.length,16);assert([...m].every(Number.isFinite));matrices++}},{get:(t,k)=>k in t?t[k]:/^[A-Z_0-9]+$/.test(k)?1:()=>({})});
global.window={devicePixelRatio:1};const canvas={width:1000,height:600,getContext:()=>gl,getBoundingClientRect:()=>({left:0,top:0,width:1000,height:600}),addEventListener(){}};let w=new World.World(canvas),c=Tour.hole(0,0,'relaxed'),b=G.newBall(c);assert(w.draw(c,b,{angle:0,aim:true,snap:true},100));let initial=[...w.eye];w.draw(c,b,{angle:Math.PI/2,aim:true},200);assert.notDeepEqual(w.eye,initial);assert(w.pick(500,400));w.draw(c,b,{angle:0,camera:'overview',snap:true},300);assert(w.eye[1]>10);b.x+=25;b.vx=100;w.draw(c,b,{rolling:true,angle:0,camera:'pov',snap:true},400);assert(drawCalls>=9&&matrices>=9);
assert(loopHole);
for(const loopT of [0,.25,.5,.75,1]){
  const rider={...G.newBall(loopHole),...loopHole.loopPoint(loopT),loopT};
  assert(w.draw(loopHole,rider,{rolling:true,angle:0,camera:'pov',snap:true},500+loopT*1000));
  assert(w.eye.every(Number.isFinite));
}
// Existing golf logic exercised with UI doubles (no browser or physical sensor asserted).
const nodes=new Map(),storage=new Map(),listeners={},classes=new Set();let time=0,ctx;function el(id=''){return {id,hidden:false,disabled:false,textContent:'',value:id==='golfLength'?'9':id==='golfDifficulty'?'relaxed':'',checked:false,dataset:{},style:{},children:[],clientWidth:1000,setAttribute(){},removeAttribute(){},replaceChildren(){this.children=[]},append(...v){this.children.push(...v)},addEventListener(n,f){listeners[id+':'+n]=f},getBoundingClientRect(){return {left:0,top:0,width:1000,height:600}},getContext(){return null},click(){this.onclick?.()},classList:{toggle(name,value){if(value)classes.add(name);else classes.delete(name)}}}}
function $(id){assert(ids.has(id),'Missing ID '+id);if(!nodes.has(id))nodes.set(id,el(id));return nodes.get(id)}
class Motion{constructor(){this.enabled=false}start(){this.enabled=true}stop(){this.enabled=false}push(){}drain(){return{events:[],rawTwist:0}}}
class Audio{constructor(o){this.muted=o.muted}unlock(){}configure(o){this.muted=o.muted}setScene(){}cue(){}}
let worldFrames=0, fallbackFrames=0;class FakeWorld{draw(){worldFrames++;return true}pick(){return{x:400,y:100}}}
const sandbox={console,BallZTour:Tour,BallZGolf:G,BallZInternet:{MotionInput:Motion,safeGet:k=>storage.get(k),safeSet:(k,v)=>storage.set(k,v)},ImpactDetector:class{},ShakeDetector:class{},BallZGolfRoll:Roll,BallZAudio:{ShowAudio:Audio},BallZGolfWorld:{World:FakeWorld,mini(canvas){if(canvas.id==='golfBoard')fallbackFrames++}},GolfArt:{base:()=>({}),draw(){fallbackFrames++}},navigator:{bluetooth:{}},performance:{now:()=>time},window:{addEventListener(n,f){listeners[n]=f}},document:{body:el('body'),hidden:false,fullscreenElement:null,createElement:()=>el(),addEventListener(n,f){listeners[n]=f}},$,page:'golf',showPage(p){const old=sandbox.page;sandbox.page=p;vm.runInContext(`golfPage(${JSON.stringify(old)},${JSON.stringify(p)})`,ctx)}};ctx=vm.createContext(sandbox);vm.runInContext(fs.readFileSync('dist/golf-ui.js','utf8'),ctx);const run=s=>vm.runInContext(s,ctx);
run('golfPhase("ready");golfStart(false);golfFrame(0)');assert.equal(run('golfState'),'aim');assert(classes.has('golf-cinema-active'));assert(worldFrames);run('golfCameraToggle()');assert.equal(run('golfCameraMode'),'overview');run('golfBlueAction()');assert.equal(run('golfState'),'power');run('golfBlueAction()');assert.equal(run('golfShots'),1);assert.equal(run('golfCameraMode'),'pov');for(let i=1;i<1000&&run('golfState')==='rolling';i++){time=i*1000/120;run(`golfFrame(${time})`)}assert.equal(run('golfState'),'hole');run('golfNextHole()');assert.equal(run('golfHoleIndex'),1);assert.equal(run('golfShots'),0);
run('$("golfExit").onclick()');assert.equal(sandbox.page,'home');assert(!classes.has('golf-cinema-active'));sandbox.showPage('golf');assert(classes.has('golf-cinema-active'));assert(run('golfPause'));run('golfResume()');assert(!run('golfPause'));run('golfOpenMenu();golfAsk("end");golfConfirm()');assert.equal(run('golfState'),'finished');assert(!classes.has('golf-cinema-active'));assert(!$('#golfPlay'.slice(1)).hidden===false);
run('golfReset();$("golfRollOpt").checked=true;golfStart(true);golfBlueAction()');assert.equal(run('golfState'),'floor');run('golfCancelFloor()');assert.equal(run('golfState'),'power');run('golfPhase("disconnected")');assert(run('golfPause'));assert(!$('golfConnectionOverlay').hidden);run('golfPhase("ready");golfResume()');assert(!run('golfPause'));run('golfUseFallback();golfDraw()');assert(fallbackFrames>0);assert(!$('golfBoard').hidden&&$('golfViewport').hidden);
console.log(`Immersive Putt Club: ${tourMeshes} tour and ${meshes} classic meshes, shader declarations, texture assets, camera orbit/follow/overview, aim-power-shot-hole and score, exit/resume, menu end, physical floor state/disconnect, and 2D fallback passed.`);
// Cycle the real route controls and scorecard with stubbed successful finishes.
for(let world=0;world<5;world++)for(const [route,offset,length] of [['9',0,9],['back',9,9],['18',0,18],['1',5,1]]){
 run('golfReset()');$('golfCourses').children[world].onclick();$('golfLength').value=route;$('golfPractice').value='5';$('golfLength').onchange();
 run('golfStart(false);golfReplay()');
 assert.equal(run('golfLength'),length);assert.equal(run('golfOffset'),offset);
 for(let i=0;i<length;i++){
  assert.equal(run('golfCourse.name'),sandbox.BallZTour.hole(world,i+offset,'relaxed').name);
  run('golfShots=2;golfHoled();golfNextHole()');
 }
 assert.equal(run('golfState'),'finished');assert.equal($('golfScorecard').children.length,length);
 assert.equal(storage.get('ballz-golf-best')[run('golfRecord(golfDifficulty,golfRoute,golfOffset)')],length*2);
}
assert.equal(Object.keys(storage.get('ballz-golf-best')).filter(k=>k.startsWith('tour:')).length,20);
console.log('All 20 route, practice, replay and scorecard cases passed.');

// V22: ball-first entry, low-amplitude close-putt gain, and neutral long-shot power.
run('golfReset();golfPhase("ready")');assert($('golfStartDemo').hidden);assert(!$('golfStartBall').hidden);
run('golfPhase("connecting")');assert($('golfStartDemo').hidden);
run('golfPhase("disconnected")');assert(!$('golfStartDemo').hidden);assert($('golfStartBall').hidden);
run('golfPhase("ready");golfRegion=0;$("golfLength").value="9";$("golfDifficulty").value="club";$("golfRollOpt").checked=false;golfStart(true)');
assert.equal(run('golfPower'),55);assert.equal(run('golfFine'),false);
run('golfBall.x=golfCourse.cup.x-40;golfBall.y=golfCourse.cup.y;golfTarget();golfRender()');
assert(run('golfFine'));assert.equal(run('golfPowerGain()'),.38);assert.equal(run('golfAngleGain()'),.25);
run('golfBlueAction()');assert.equal(run('golfState'),'power');assert.equal(run('golfFine'),true);
run('golfRedAction()');assert.equal(run('golfState'),'aim');assert.equal(run('golfFine'),true);
const aimBefore=run('golfAim');run('golfRedAction()');assert.equal(run('golfFine'),true);assert.equal(run('golfAim'),aimBefore);assert($('golfRed').hidden);
run('golfBlueAction();golfBlueAction()');assert.equal(run('golfState'),'rolling');assert.equal(run('golfShots'),1);
console.log('V22 ball-first entry, short-putt precision, no reader, aim lock/edit, and launch passed.');

// V43: every flag uses the exact cup center, including the three Summit tracks.
for(let w=0;w<5;w++)for(let i=0;i<18;i++){
 const c=Tour.hole(w,i,'club'),f=World.math.flagPose(c);
 assert.equal(f.x,World.math.X(c.cup.x));assert.equal(f.z,World.math.Z(c.cup.y));
 assert.equal(f.y,(c.surface?.point(c.surface.pin,0).h??c.height(c.cup.x))*.037);
 const p=global.PuttCamera.signature(c);
 if(w===0)assert(p&&[p.x,p.y,p.h].every(Number.isFinite),c.name);
 else assert.equal(p,null);
}
run('golfReset();golfRegion=0;$("golfLength").value="1";$("golfPractice").value="0";golfStart(false)');
assert.equal(run('golfLength'),1);
run('golfShots=2;golfLastOutcome="water";golfRender()');assert.match(run('golfCoach()'),/water/);
run('golfPower=83;golfShots=3;golfBall.clock=1.75;globalThis.origin={...golfBall};golfState="hole";golfResults.push({name:golfCourse.name,par:golfCourse.par,strokes:3})');
const saved=JSON.stringify(storage.get('ballz-golf-best'));
assert(run('golfPracticeRestore({course:golfCourse,origin,before:2,angle:.31,power:83})'));
assert.equal(run('golfState'),'aim');assert.equal(run('golfShots'),2);assert.equal(run('golfBall.clock'),1.75);assert.equal(run('golfAim'),.31);assert.equal(run('golfPower'),83);assert.equal(run('golfResults.length'),0);
run('golfShots=1;golfHoled();golfNextHole()');assert.equal(JSON.stringify(storage.get('ballz-golf-best')),saved);
run('golfReset();$("golfLength").value="9";golfStart(false)');assert(!run('golfPracticeRestore({course:golfCourse,origin,before:0,angle:0,power:83})'));
console.log('V43: flag centers all 90, 18 signature targets, contextual coach, exact practice restore, assisted score exclusion and round guard.');

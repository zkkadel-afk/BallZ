// Putt Club loads each hole (pictures, 3D model, camera view check, one drawn
// frame) before the intro and before a putt counts, and builds the next hole
// while the result card is up.
const assert=require('node:assert/strict'),fs=require('node:fs');
const W=require('../dist/golf-world.js'),BallZTour=require('../dist/golf-tour.js'),G=require('../dist/golf-game.js');
require('../dist/golf-track.js');for(const f of ['clover-front','clover-back','motion-front','motion-back','vista','clover-course-view','putt-camera'])require('../dist/'+f);
for(const f of ['golf-world.js','golf-ui.js'])assert.equal(fs.readFileSync('dist/'+f,'utf8'),fs.readFileSync('dist/release/worldtour-1/'+f,'utf8'),f+' copies match');
assert.equal(typeof W.preload,'function');
for(const n of ['warm','prepare','ready'])assert.equal(typeof W.World.prototype[n],'function',n);

// A stand-in graphics context: every call succeeds and draws nothing.
const calls={bufferData:0,drawArrays:0};
const gl=new Proxy({checkFramebufferStatus:()=>gl.FRAMEBUFFER_COMPLETE,getProgramParameter:()=>true,getShaderParameter:()=>true,getAttribLocation:()=>0,
 bufferData(){calls.bufferData++},drawArrays(){calls.drawArrays++}},{get:(t,k)=>k in t?t[k]:typeof k==='string'&&/^[A-Z_0-9]+$/.test(k)?1:()=>({})});
global.window={devicePixelRatio:1};global.Event=class{constructor(t){this.type=t}};
const canvas={width:1000,height:600,getContext:()=>gl,getBoundingClientRect:()=>({left:0,top:0,width:1000,height:600}),addEventListener(){},dispatchEvent(){}};
(async()=>{
 const w=new W.World(canvas);
 const c=BallZTour.hole(0,0,'club'),b=G.newBall(c);
 assert.equal(w.ready(c),false);
 const before=calls.drawArrays;
 const result=await w.warm(c,b,0);
 assert.equal(typeof result,'boolean');
 assert.equal(w.course,c,'hole model loaded');assert(w.ready(c));
 assert(w.visibilityIndex&&w.visibilityIndex.cells,'camera view check built before play');
 assert(calls.drawArrays>before,'a frame was drawn while loading');
 assert.equal(w.eye,null,'camera starts the real intro fresh');assert.equal(w.angle,null);assert.equal(w.ballLast,null);
 // Drawing the loaded hole must not build it again.
 const uploads=calls.bufferData;w.draw(c,b,{angle:0,camera:'pov',aim:true,eyesUp:true,fly:1,snap:true});
 assert.equal(calls.bufferData-uploads,1,'only the moving parts are uploaded on the first real frame');
 // The next hole is built ahead and handed over on load.
 const next=BallZTour.hole(0,1,'club');w.prepare(next);
 assert.equal(w.prepared.course,next);const ready=w.prepared;
 await w.warm(next,G.newBall(next),0);
 assert.equal(w.prepared,null);assert.equal(w.course,next);assert.equal(w.visibilityIndex,ready.visibility,'prepared camera check reused');
 // Preparing the hole that is already loaded does nothing.
 w.prepare(next);assert.equal(w.prepared,null);
 // A lost context never traps play.
 w.lost=true;assert.equal(await w.warm(BallZTour.hole(0,2,'club'),b,0),false);

 const ui=fs.readFileSync('dist/golf-ui.js','utf8');
 assert(ui.includes("function golfAllowed(){return page==='golf'&&!golfLoading&&"),'no putt counts while loading');
 assert(ui.includes("if(!document.hidden&&!golfLoading&&"),'no mid-load drawing');
 assert(ui.includes('golfDirty=true;golfBeginHoleLoad();if(checkpoint)golfSaveRound()}'),'every hole loads before play');
 assert(/setTimeout\(\(\)=>done\(false\),6000\)/.test(ui),'a slow load never traps play');
 assert(ui.includes('golfWorld?.prepare(upcoming)'),'next hole built during the result card');
 assert(ui.includes('BallZGolfWorld.preload?.('),'pictures fetched when Putt Club opens');
 for(const page of ['dist/index.html','dist/putt-club.html']){
  const html=fs.readFileSync(page,'utf8'),m=html.match(/<div id="golfLoading"[^>]*>(.*?)<\/div>/);
  assert(m,page+' loading cover');assert(/ hidden>/.test(m[0]),page+' cover starts hidden');
  assert.equal(m[1].replace(/<[^>]+>/g,'').trim(),'',page+' cover has no words to read');
  for(const asset of ['golf-world.js','golf-ui.js','putt-experience.css'])assert(new RegExp(asset.replace('.','\\.')+'\\?v=[^"]*hole-load-1').test(html),page+' '+asset+' cache version');
 }
 const css=fs.readFileSync('dist/putt-experience.css','utf8');assert(css.includes('.golf-loading[hidden]{display:none}'));
 console.log('Putt Club hole loading: pictures, model, camera check and a frame ready before play; next hole built ahead; no words on the cover.');
})().catch(e=>{console.error(e);process.exit(1)});

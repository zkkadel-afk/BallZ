/* Presentation-only regression checks: the existing game state owns the HUD. */
const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const file=p=>fs.readFileSync(p,'utf8');
const index=file('dist/index.html'), putt=file('dist/putt-club.html');
assert.equal(index,putt,'both active entry pages stay in sync');
assert.match(index,/<div class="golf-hud-right"><div class="golf-score">[^\n]+?<div class="golf-hud-side">[^\n]+\n\s*<div class="golf-map" id="golfMap">/);
assert.match(index,/<button id="golfResume"[^>]*>Resume<\/button><div class="golf-connection-overlay" id="golfConnectionOverlay"/);
for(const id of ['golfMap','golfResume','golfReconnect','golfConnectionOverlay'])assert.equal((index.match(new RegExp('id="'+id+'"','g'))||[]).length,1);
const golf=file('dist/golf-ui.js');
assert.equal(golf,file('dist/release/worldtour-1/golf-ui.js'));
const resumeSource=golf.slice(golf.indexOf('function golfResumePrompt(){'),golf.indexOf('function golfSuspend('));
const resume=(physical,connected,reason)=>{
 const labels={},button={dataset:{}};
 const ctx={golfPhysical:physical,golfConnected:connected,golfPauseReason:reason,gt:(id,t)=>labels[id]=t,$:()=>button,golfTopCoach:()=>{}};
 vm.runInNewContext(resumeSource+'\ngolfResumePrompt()',ctx);
 return [labels,button.dataset.bzNativeBlue];
};
let [labels,blue]=resume(true,true,'Ball disconnected. Connect to continue.');
assert.equal(blue,'true');assert.equal(labels.golfResume,'Tap blue to resume');assert.match(labels.golfLive,/Your round is safe.*Hold your ball still/);assert(!labels.golfLive.includes('Tap blue'));
[labels,blue]=resume(true,true,'Signal paused. Hold the ball still, then resume.');
assert.equal(labels.golfLive,'Signal paused. Hold the ball still, then resume.');
[labels,blue]=resume(true,false,'Ball disconnected. Connect to continue.');
assert.equal(blue,'false');assert.match(labels.golfLive,/Connect to continue/);
[labels,blue]=resume(false,false,'Game paused while away.');
assert.equal(blue,'false');assert.equal(labels.golfResume,'Resume');assert.equal(labels.golfLive,'Game paused while away.');
const bowl=file('dist/bowling/game.js');
assert.match(bowl,/<div class="bowl-hud-center"><div class="bowl-scorebox"><small>TOTAL SCORE<\/small>.*?<div class="bowl-frame-strip" id="bowlFrames">/);
const promptSource=bowl.slice(bowl.indexOf('function physicalPrompt(message){'),bowl.indexOf('function showDeliveryPrompt(){'));
const meter={hidden:true};let cue,lesson;
const ctx={state:'aim',$:()=>meter,setPrompt:(...args)=>cue=args,deliveryCoach:(...args)=>lesson=args};
vm.runInNewContext(promptSource,ctx);
for(const msg of ['Green down. Red right. Hold still.','Blue side up. Hold still.','Twist to aim · tap green to lock','Pick up Ball2 · blue side up if needed.','Hold Ball2 still · ready to toss']){
 ctx.physicalPrompt(msg);assert.equal(meter.hidden,true,msg);
}
for(const msg of ['Tilt to aim · roll forward gently','Twist for power · tap green to roll','Toss upward gently','Gentle upward toss','Roll detected!']){
 ctx.physicalPrompt(msg);assert.equal(meter.hidden,false,msg);
}
for(const [msg,gesture] of [['Green down. Red right. Hold still.','floor'],['Blue side up. Hold still.','blue'],['Tilt to aim · roll forward gently','steer'],['Twist to aim · tap green to lock','twist'],['Twist for power · tap green to roll','power'],['Toss upward gently','toss-plain'],['Hold Ball2 still · ready to toss','hold'],['Pick up Ball2 · blue side up if needed.','pickup']]){
 ctx.physicalPrompt(msg);assert.equal(lesson[0],gesture,msg);
}
ctx.state='rolling';ctx.physicalPrompt('Roll detected!');assert.equal(lesson[0],undefined,'the delivery demonstration ends on detected roll');assert(meter.hidden,'no power bar during the virtual shot');
assert.equal(cue[0],'Watch the lane');
const css=file('dist/console-controls/sports-visual-polish.css');
assert.match(css,/golf-hud-right #golfMap\{position:static/);
assert.match(css,/data-paused=true\]\[data-inspect=false\]:has\(#golfResume:not\(\[hidden\]\)\)/);
assert.match(css,/\.bowl-hud-center\{min-width:0;display:flex;flex-direction:column/);
assert.match(css,/\.race-field-markers \.marker-bolt\{top:21px\}/);
console.log('Sports HUD: synchronized entries, one Putt recovery reason/action, layout grouping, and contextual bowling meter passed.');
// Creative styling uses the existing state machine, never new input timers.
assert.match(index,/sports-visual-polish\.css\?v=7-night-arena-hud/);
assert.match(css,/#bzConsole \.bz-shelf \.bz-tile\.bz-active\{\s*border-color:transparent;outline:3px solid/);
assert.match(css,/\.bz-connection-ux\[data-state=ready\]/);
assert.match(css,/#raceCountdown:has\(#raceStartLights:not\(\[hidden\]\)\) #raceCountText/);
assert.match(css,/\.cg-prompt\[data-success=true\] h2/);
assert.match(css,/#priceFinish:not\(\[hidden\]\) #priceWinner/);
assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{\s*#golfPlay #golfHoleResultTitle,#court-games \.cg-prompt h2,#price #priceWinner\{animation:none!important\}/);
assert.match(css,/body:has\(#bzConsole\.bz-reduce\) :is\(#golfPlay #golfHoleResultTitle,#court-games \.cg-prompt h2,#price #priceWinner\)/);
console.log('Creative polish: shared focus, ready-only connection treatment, state-scoped result effects, readable race count, and reduced-motion overrides passed.');

// Screenshot follow-up: score shares its column, recovery owns the actual
// input badge, and Full Court keeps the score/controls together.
assert.match(index,/<div class="golf-hud-right"><div class="golf-score">/);
assert.match(css,/\.golf-hud-right\{top:max\(var\(--hud-inset/);
assert.match(css,/#golfInputMode\{\s*order:-1;align-self:center/);
assert.match(file('dist/putt-experience.js'),/modeParent\.prepend\(mode\)/);
assert.match(css,/\.bz-menu-action:is\(\.bz-motion-focus,\.bz-only-focus\) :is\(strong,span\)\{color:#17260a!important\}/);
const court=file('dist/court-games/game.js');
assert.match(court,/<header class="cg-top">[^\n]+id="fcScore"[^\n]+<\/header>/);
assert.match(court,/courtCardArt\(b,window\.BallZFullCourtCamera\)/);
assert.match(court,/courtCardArt\(a,window\.BallZArcadeCourt\)/);
assert.equal(typeof require('../dist/court-games/full-court-camera.js').paintCard,'function');
assert.equal(typeof require('../dist/court-games/arcade-scene.js').paintCard,'function');
assert.equal(file('dist/golf-world.js'),file('dist/release/worldtour-1/golf-world.js'));
console.log('Screenshot pass: grouped score, recovery status, high contrast menu, court header and static mode art passed.');

assert.match(index,/full-court-camera\.js\?v=full-court-causality-2/);
assert.match(css,/Full Court broadcast presentation/);
assert.match(css,/\.cg-coach\{\s*position:absolute;z-index:2;top:/);
assert.match(css,/\.cg-aim\{\s*grid-column:1\/-1;grid-row:2/);

assert.match(css,/BallZ Arena — original sports broadcast design/);
assert.match(css,/url\(\.\.\/court-games\/arena-night\.webp\)/);
assert.match(css,/position:absolute;inset:0;border:0;border-radius:0;width:100%;height:100%/);
for(const name of ['arena-night.webp','athletes-arena.webp','athletes-arena-b.webp']){
 const bytes=require('node:fs').readFileSync(require('node:path').join(__dirname,'../dist/court-games',name));
 assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');
 assert(bytes.length>10000&&bytes.length<400000,'compact art '+name);
}

assert.match(css,/\[data-mode=full\]\[data-fc-input\]\[data-state=play\] \.cg-coach\{\s*top:clamp\(98px,14vh,140px\)/,'night arena coach clears header with matching specificity');

// Audit pass: the cabinet can render at both card and gameplay dimensions.
const arcade=require('../dist/court-games/arcade-scene.js');
const fakeGradient={addColorStop(p){assert(Number.isFinite(p))}};
let draws=0;
const renderContext=new Proxy({}, {
 get(target,k){if(k in target)return target[k];if(k==='createLinearGradient'||k==='createRadialGradient')return()=>fakeGradient;return(...args)=>{for(const n of args.filter(x=>typeof x==='number'))assert(Number.isFinite(n),String(k));draws++}},
 set(target,k,v){target[k]=v;return true}
});
for(const [width,height] of [[720,360],[1200,730],[320,450]])arcade.paintCard({width,height,getContext:()=>renderContext});
assert(draws>500,'complete cabinet renders without invalid geometry');
const visual=file('dist/console-controls/visual-audit.css');
assert(index.includes('console-controls/visual-audit.css?v=1'));
assert.match(visual,/data-step=replace\] #bzPuttSpaceTitle\{color:#f4faf8/);
assert.match(visual,/#priceProducts\.single \.price-product\{grid-template-columns:minmax\(0,1fr\);grid-template-rows:minmax\(150px,1fr\) auto/);
assert(!visual.includes('data-mode=full'),'Full Court gameplay style is untouched');
console.log('Visual audit: cabinet render, high contrast saved-round dialog, responsive product display and Full Court boundary passed.');
const photo=arcade.photoGeom(1600,900),phone=arcade.photoGeom(390,844);
assert.equal(photo.rim[0],800);assert.equal(phone.rim[0],195);
assert(photo.rim[1]>180&&photo.rim[1]<300,'desktop art hoop calibration');
assert(phone.rim[1]>290&&phone.rim[1]<360,'portrait hoop below controls');
for(const g of [photo,phone]){
 const q=arcade.shotPose(g,{age:.68,hoop:0,side:1,turns:1,make:true,kind:"swish",id:1});
 assert(Math.abs(q.x-g.rim[0])<.01&&Math.abs(q.y-g.rim[1])<.01,'shot reaches actual photographed hoop');
 assert(g.near[1]<g.h,'return remains in frame');
}
assert(index.includes('arcade-shootout.css?v=1'));
const art=fs.readFileSync('dist/court-games/shootout-hall.webp');
assert.equal(art.toString('ascii',8,12),'WEBP');assert(art.length>100000&&art.length<400000);


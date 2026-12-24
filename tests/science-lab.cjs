/* Science Lab: the measurements behind drop, spin, swing and Explore, checked
   against physics using the lab's own sample streams, plus the menu hookup.
   Physical Ball2 accuracy still needs a person with the hardware. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dist=path.join(__dirname,'..','dist'),read=f=>fs.readFileSync(path.join(dist,f),'utf8');
const C=require('../dist/science/science-core.js'),Graph=require('../dist/science/science-graph.js');
const near=(a,b,tol,msg)=>assert(Math.abs(a-b)<=tol,msg+': got '+a+', expected '+b+' ±'+tol);

function run(kind,opts={}){
 const stream=C.sampleStream(kind,opts),out=[];
 const h={drop:C.createDrop({onResult:r=>out.push(r)}),spin:C.createSpin({onResult:r=>out.push(r)}),swing:C.createSwing({onResult:r=>out.push(r),length:opts.length||.6})};
 while(!stream.done)for(const p of stream.next(97)){if(kind==='drop')h.drop.push(p.a);if(kind==='spin')h.spin.push(p.g);if(kind==='swing')h.swing.push(p.a,p.g);}
 h.spin.end();h.swing.end();return out;
}

// Drop: fall time from the sample clock, then height and speed.
for(const height of [.3,1,2]){
 const [r,...extra]=run('drop',{height});
 assert(r&&!extra.length,'one trial per drop from '+height+' m');
 const t=Math.sqrt(2*height/C.G);
 near(r.fallTime,t,.004,'fall time from '+height+' m');
 near(r.height,height,.02,'calculated height');
 near(r.landingSpeed,C.G*t,.05,'landing speed');
 near(r.measuredLandingSpeed,C.G*t,.25,'speed integrated from the sensor');
 assert(r.meanFallG<.1,'free fall reads close to 0 g');
 assert(r.landingPeakG>3,'landing spike is kept');
 near(C.gravityFromDrop(height,r.fallTime),C.G,.15,'gravity from a measured drop');
 const i0=r.trace.time.findIndex(x=>x>=0);
 assert(i0>40&&r.trace.time.at(-1)>t+.4,'graph shows before letting go and after landing');
 assert(r.trace.fall.slice(i0+2,i0+Math.floor(t*200)-2).every(Boolean),'free-fall section is marked');
}
// A short bump of low g is not a drop.
{const d=C.createDrop({onResult:()=>assert.fail('20 ms is not a fall')});for(let i=0;i<800;i++)d.push([0,9.81,0]);for(let i=0;i<16;i++)d.push([0,1,0]);for(let i=0;i<800;i++)d.push([0,9.81,0]);}

// Spin: RPM from the gyro.
{const [r]=run('spin');assert(r,'spin trial');near(r.peakRPM,24.5*Math.exp(-.25/3.1)*60/TAU(),8,'top spin');assert(r.turns>8&&r.turns<14,'turns '+r.turns);assert(!r.saturated);
 near(C.rpmOf([0,TAU(),0]),60,1e-9,'1 turn a second is 60 RPM');}
function TAU(){return Math.PI*2;}
{const s=C.createSpin({onResult:r=>{assert(r.saturated,'fast spin is flagged');}});for(let i=0;i<800;i++)s.push([0,85,0]);s.end();}
{let fired=false;const s=C.createSpin({onResult:()=>{fired=true;}});for(let i=0;i<200;i++)s.push([0,4,0]);s.end();assert(!fired,'a nudge under one turn is not a spin');}

// Swing: speed = ω·L and the pendulum period gives gravity.
for(const length of [.4,.6,1]){
 const [r]=run('swing',{length});assert(r,'swing trial at '+length+' m');
 near(r.period,2*Math.PI*Math.sqrt(length/C.G),.03,'pendulum period at '+length+' m');
 near(r.gravity,C.G,.25,'gravity from the pendulum at '+length+' m');
 assert(r.swings>=4,'swings counted');assert(r.peakG>1.05&&r.peakG<1.3,'g-force peaks at the bottom');
 near(r.peakSpeed,.35*2*Math.PI/r.period*length,.08,'speed is turn rate times length');
}

// Explore: every channel, events and the recording.
{
 const events=[],ex=C.createExplorer({onEvent:e=>events.push(e)}),s=C.sampleStream('explore');ex.start({rate:100});let v;
 while(!s.done)for(const p of s.next(100))v=ex.push(p.a,p.g);
 const rec=ex.stop();
 assert.deepEqual(rec.columns,['time',...C.CHANNELS.map(c=>c.id)],'every channel is recorded');
 assert(C.CHANNELS.length>=15&&C.CHANNELS.every(c=>c.label&&c.unit&&c.color),'channels have labels, units and colours');
 near(rec.rows.length,1600,2,'16 s at 100 readings a second');
 const flight=events.find(e=>e.type==='flight');assert(flight,'toss is found');near(flight.airtime,.55,.02,'hangtime');near(flight.height,C.G*.55*.55/8,.01,'toss height');
 assert(events.some(e=>e.type==='impact'),'catch shows as an impact');
 assert(Object.values(v).every(Number.isFinite),'all channels are numbers');
 near(v.tilt,0,3,'resting ball reads upright');near(v.vspeed,0,.01,'speed resets at rest');
 const k=rec.columns.indexOf('rpm');assert(Math.max(...rec.rows.map(r=>r[k]))>120,'spin shows in the RPM channel');
 const csv=C.toCSV(rec.columns,rec.rows.slice(0,3),{time:'time (s)'});
 assert(csv.startsWith('time (s),ax,')&&csv.trim().split('\n').length===4,'CSV export');
 assert.equal(C.toCSV(['a'],[[1]],{a:'x, "y"'}),'"x, ""y"""\n1\n','CSV quotes labels');
}
// Graph axis helpers.
{const n=Graph.nice(-.03,1.17,4);assert(n.min<=-.03&&n.max>=1.17&&[.25,.5].includes(n.step));assert.equal(Graph.fmt(-0.0000001,.5),'0.0');assert.equal(Graph.fmt(-0.0000001,2),'0');assert.equal(Graph.darken('#ffffff',.5),'#808080');}

// Bounce: drop height from the first fall, bounce heights from airtime,
// energy kept = height ratio and bounciness e = speed ratio.
for(const [height,e] of [[1,.75],[.5,.6],[1.5,.85]]){
 const stream=C.sampleStream('bounce',{height,e}),out=[],b=C.createBounce({onResult:r=>out.push(r)});
 while(!stream.done)for(const p of stream.next(101))b.push(p.a);b.end();
 const [r,...extra]=out;assert(r&&!extra.length,'one bounce trial for '+height+' m, e '+e);
 near(r.dropHeight,height,.03*height,'drop height before bouncing');
 assert.equal(r.count,C.bouncePlan(height,e).list.length,'every bounce counted');
 near(r.meanE,e,.01,'bounciness');near(r.meanKept,e*e,.015,'energy kept per bounce');
 r.bounces.forEach((x,i)=>{if(i)near(x.height/r.bounces[i-1].height,e*e,.03,'bounce '+(i+1)+' keeps e² of the height');});
 assert(r.trace.height.every(Number.isFinite)&&Math.max(...r.trace.height)<=height+.01,'height path stays under the drop height');
 // The landing spike and the height path share one clock: time 0 is the let-go.
 const tr=r.trace,spike=tr.time[tr.accel.findIndex((g,i)=>tr.time[i]>0&&g>3)];
 near(spike,r.fallTime,.02,'first landing spike lines up with the end of the fall');
 const at0=tr.time.findIndex(t=>t>=0);assert(at0>0&&tr.accel[at0+5]<.35,'the fall shows as free fall right after time 0');
}
{let fired=0;const b=C.createBounce({onResult:()=>fired++});for(let i=0;i<800;i++)b.push([0,9.81,0]);b.end();assert.equal(fired,0,'no fall, no bounce trial');}

// Throw: height = g·t²/8 and launch speed = g·t/2 from the hang time.
for(const height of [.3,.6,1.2]){
 const stream=C.sampleStream('throw',{height}),out=[],t=C.createThrow({onResult:r=>out.push(r)});
 while(!stream.done)for(const p of stream.next(99))t.push(p.a,p.g);
 const [r,...extra]=out;assert(r&&!extra.length,'one throw trial for '+height+' m');
 near(r.height,height,.02*height+.005,'toss height');near(r.launchSpeed,Math.sqrt(2*C.G*height),.06,'launch speed');
 near(r.hangtime,2*Math.sqrt(2*height/C.G),.006,'hang time');
 near(Math.max(...r.trace.height),height,.02,'height path peaks at the top');
}

// Statistics for error bars: sample standard deviation (n−1).
{const s=C.summarize([2,4,4,4,5,5,7,9]);near(s.mean,5,1e-9,'mean');near(s.sd,Math.sqrt(32/7),1e-9,'sample SD');near(s.se,s.sd/Math.sqrt(8),1e-9,'standard error');
 assert.equal(C.summarize([3]).sd,0,'one trial has no spread');assert.equal(C.summarize([]).n,0);
 const g=C.groupTrials([{label:'carpet',v:.4},{label:'Carpet ',v:.5},{label:'wood',v:.7},{label:'',v:.6}],t=>t.v);
 assert.deepEqual(g.map(x=>[x.name,x.n]),[['carpet',1],['Carpet',1],['wood',1],['Trials',1]],'runs group by their name');}

// Stage helpers and bars.
{const Stage=require('../dist/science/science-stage.js');assert.equal(typeof Stage.create,'function');
 near(Stage.at([0,1,2],[0,10,20],1.5),15,1e-9,'trace interpolation');assert.equal(Stage.at([0,1],[3,4],-1),3);
 assert.equal(typeof Graph.bars,'function');assert.equal(typeof Graph.renderBars,'function');}

// Menu and route hookup.
const html=read('index.html'),app=read('release/worldtour-1/app.js'),consoleJs=read('console-shell/console.js'),loader=read('console-shell/game-loader.js');
assert(html.includes('<section id="science" class="page" aria-label="Science Lab" hidden></section>'),'Science Lab page');
assert(/<button class="game-card" data-page="science"[^>]*><div class="game-copy"><h3>Science Lab<\/h3>/.test(html),'Science Lab is in More Games');
assert(html.includes(",'science']")&&html.includes("science:'Science Lab'"),'deep link #science is a known route');
assert(/\[[^\]]*'science'[^\]]*\]\.includes\(p\)/.test(app),'router accepts Science Lab before its files load');
assert(loader.includes("science:'Science Lab'"),'loading screen names Science Lab');
assert(consoleJs.includes("entry.id!=='science'"),'Science Lab opens without a ball for sample data');
for(const f of ['science/science-core.js','science/science-graph.js','science/science-stage.js','science/science-lab.js','science/science.css'])assert(html.includes(f+'?v='),f+' loads on demand');
assert(['core','graph','stage'].every(f=>html.indexOf('science/science-'+f+'.js')<html.indexOf('science/science-lab.js')),'core, graph and stage load before the lab');
const lab=read('science/science-lab.js');
assert(lab.includes("BallZPlatform?.register('science'")&&lab.includes('sample(a,g,dt)'),'lab takes ball samples through the shared platform');
for(const tab of ['drop','bounce','throw','spin','swing','explore'])assert(new RegExp('\\n  '+tab+':\\{name:').test(lab),tab+' experiment is listed');
assert(lab.includes('const esc=')&&/\$\{esc\(t\.label/.test(lab),'run names are escaped before they reach the page');
assert(!/navigator\.bluetooth|setPhase|recenter\(/.test(lab),'lab never touches Bluetooth or calibration');
console.log('Science Lab: drop, bounce, throw, spin, swing and Explore measurements match physics; stats, stage and menu hookup in place.');

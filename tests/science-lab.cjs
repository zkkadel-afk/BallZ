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

// Menu and route hookup.
const html=read('index.html'),app=read('release/worldtour-1/app.js'),consoleJs=read('console-shell/console.js'),loader=read('console-shell/game-loader.js');
assert(html.includes('<section id="science" class="page" aria-label="Science Lab" hidden></section>'),'Science Lab page');
assert(/<button class="game-card" data-page="science"[^>]*><div class="game-copy"><h3>Science Lab<\/h3>/.test(html),'Science Lab is in More Games');
assert(html.includes("'court-games','science']")&&html.includes("science:'Science Lab'"),'deep link #science is a known route');
assert(app.includes("'court-games','science'].includes(p)"),'router accepts Science Lab before its files load');
assert(loader.includes("science:'Science Lab'"),'loading screen names Science Lab');
assert(consoleJs.includes("entry.id!=='science'"),'Science Lab opens without a ball for sample data');
for(const f of ['science/science-core.js','science/science-graph.js','science/science-lab.js','science/science.css'])assert(html.includes(f+'?v='),f+' loads on demand');
assert(html.indexOf('science/science-core.js')<html.indexOf('science/science-lab.js')&&html.indexOf('science/science-graph.js')<html.indexOf('science/science-lab.js'),'core and graph load before the lab');
const lab=read('science/science-lab.js');
assert(lab.includes("BallZPlatform?.register('science'")&&lab.includes('sample(a,g,dt)'),'lab takes ball samples through the shared platform');
assert(!/navigator\.bluetooth|setPhase|recenter\(/.test(lab),'lab never touches Bluetooth or calibration');
console.log('Science Lab: drop, spin, swing and Explore measurements match physics; menu hookup in place.');

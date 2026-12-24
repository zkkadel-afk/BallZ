/* BallZ Science Lab: drop, spin and swing experiments plus Explore, which
   shows every channel the ball gives. Live graphs come from the same
   calibrated samples games receive through BallZPlatform; sample data runs
   the same measurement code with no ball. Nothing here changes Bluetooth,
   calibration, scoring or other games. */
(()=>{
 'use strict';
 const C=window.BallZScienceCore,Graph=window.BallZScienceGraph,section=document.getElementById('science');
 if(!C||!Graph||!section||section.dataset.built==='true')return;
 section.dataset.built='true';
 const $=sel=>section.querySelector(sel),$$=sel=>[...section.querySelectorAll(sel)];
 const G=C.G,TAU=Math.PI*2;
 const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
 const fix=(v,d=2)=>Number.isFinite(v)?v.toFixed(d):'–';
 const mph=ms=>ms*2.23694,inches=cm=>cm/2.54;
 const storeKey='ballz-science-lab-v1';
 let saved={};try{saved=JSON.parse(localStorage.getItem(storeKey))||{};}catch{}
 const prefs={dropHeightCm:saved.dropHeightCm||'',swingLengthCm:saved.swingLengthCm||60,explore:Array.isArray(saved.explore)?saved.explore:['gforce','rpm','tilt'],rate:saved.rate||100};
 const trials={drop:[],spin:[],swing:[]};
 for(const k of Object.keys(trials))if(Array.isArray(saved.trials?.[k]))trials[k]=saved.trials[k].slice(-12);
 function persist(){
  // Trials keep their numbers; the full graph stays in memory for this visit.
  const lite={};for(const k of Object.keys(trials))lite[k]=trials[k].map(({trace,...rest})=>rest);
  try{localStorage.setItem(storeKey,JSON.stringify({...prefs,trials:lite}));}catch{}
 }

 // ---------- Experiments ----------
 const EXPERIMENTS={
  drop:{name:'Drop',title:'Drop test',icon:'↓',
   how:'Hold the ball still over a bed, sofa or pillow. Then let go.',
   science:'When nothing holds it up, the ball is in free fall. Its sensor reads close to 0 g, as if it weighs nothing. Gravity speeds it up by 9.81 m/s every second, so the longer it falls, the higher the drop and the faster it lands.',
   formula:['height = ½ × g × time²','landing speed = g × time','g = 2 × height ÷ time²']},
  spin:{name:'Spin',title:'Spin test',icon:'↻',
   how:'Spin the ball like a top on a table, or twist it fast in your hands.',
   science:'The gyroscope inside the ball measures how fast it turns. Friction from the table and the air slowly steals the spin, so the line drops over time.',
   formula:['RPM = turns per minute','1 RPM = 6° per second','turns = RPM × minutes']},
  swing:{name:'Swing',title:'Swing test',icon:'⌒',
   how:'Hang the ball in a sock or bag on a string and let it swing. Or hold it and swing your arm. Set the swing length first.',
   science:'Speed comes from how fast the ball turns around the pivot times the length of the swing. At the bottom of each swing the string pulls hardest, so g-force peaks there. A pendulum’s swing time depends only on its length and gravity.',
   formula:['speed = turn rate × length','swing time T = 2π × √(length ÷ g)','g = 4π² × length ÷ T²']},
  explore:{name:'Explore',title:'Explore every channel',icon:'≋',
   how:'Pick the data you want to see, then move the ball any way you like. Press Record to keep up to 2 minutes.',
   science:'The ball measures acceleration on three axes (X, Y, Z) and rotation on three axes, 800 times a second. Everything else here is worked out from those six numbers.',
   formula:['g-force = √(X² + Y² + Z²) ÷ 9.81','spin RPM = rotation in °/s ÷ 6','hangtime height = g × time² ÷ 8']}
 };
 const CH=Object.fromEntries(C.CHANNELS.map(c=>[c.id,c]));
 const GROUPS=[
  {id:'accel',name:'Acceleration',ids:['ax','ay','az']},
  {id:'gforce',name:'G-force',ids:['gforce']},
  {id:'gyro',name:'Rotation',ids:['gx','gy','gz']},
  {id:'rpm',name:'Spin',ids:['rpm']},
  {id:'motion',name:'Motion without gravity',ids:['motion','vertical']},
  {id:'vspeed',name:'Up/down speed',ids:['vspeed']},
  {id:'jerk',name:'Jerk',ids:['jerk']},
  {id:'angle',name:'Orientation',ids:['tilt','heading']},
  {id:'turns',name:'Turns',ids:['turns']}
 ];
 const NOTES={motion:'Estimate',vertical:'Estimate',vspeed:'Estimate, resets at rest',heading:'Drifts slowly',jerk:'How sharply g-force changes'};

 let tab='drop',view='live',source='none',lastBallAt=0,sample=null,sampleClock=0,recording=null,flash='',flashUntil=0;
 const captured={drop:null,spin:null,swing:null,explore:null};
 const events=[];
 const handlers={
  drop:C.createDrop({onResult:r=>addTrial('drop',r)}),
  spin:C.createSpin({onResult:r=>addTrial('spin',r)}),
  swing:C.createSwing({onResult:r=>addTrial('swing',r),length:prefs.swingLengthCm/100}),
  explore:C.createExplorer({onEvent:e=>{events.unshift({...e,source:sample?'sample':'ball'});if(events.length>30)events.pop();dirty=true;}})
 };
 function feed(a,g,dt){
  if(tab==='drop')handlers.drop.push(a,dt);
  else if(tab==='spin')handlers.spin.push(g,dt);
  else if(tab==='swing')handlers.swing.push(a,g,dt);
  else handlers.explore.push(a,g,dt);
 }
 function addTrial(kind,r){
  const list=trials[kind],n=(list.at(-1)?.n||0)+1;
  const trial={...r,n,source:sample?'sample':'ball',at:Date.now()};
  if(kind==='drop'){const h=parseFloat(prefs.dropHeightCm);trial.measuredHeightCm=h>0?h:null;trial.gravity=h>0?C.gravityFromDrop(h/100,r.fallTime):null;}
  list.push(trial);if(list.length>12)list.shift();
  captured[kind]=trial;if(kind===tab){view='trial';say('Trial '+n+' saved');}
  persist();renderAll();
 }
 function say(text,ms=2600){flash=text;flashUntil=performance.now()+ms;dirty=true;}

 // ---------- Markup ----------
 section.innerHTML=`<div class="sci-shell">
  <header class="sci-header">
   <button type="button" class="sci-quiet sci-back" data-sci-home>‹ Home</button>
   <div class="sci-heading"><p class="sci-kicker">BallZ</p><h1>Science <span>Lab</span></h1></div>
   <div class="sci-source" role="status"><i aria-hidden="true"></i><span data-sci-source>No ball</span></div>
  </header>
  <div class="sci-tabs" role="tablist" aria-label="Experiments">${Object.entries(EXPERIMENTS).map(([id,e])=>`<button type="button" role="tab" id="sci-tab-${id}" data-sci-tab="${id}" aria-controls="sci-panel"><b aria-hidden="true">${e.icon}</b>${e.name}</button>`).join('')}</div>
  <div class="sci-body" id="sci-panel" role="tabpanel">
   <main class="sci-main">
    <div class="sci-step"><div><h2 data-sci-title></h2><p data-sci-how></p></div><p class="sci-status" data-sci-status aria-live="polite"></p></div>
    <div class="sci-tiles" data-sci-tiles></div>
    <div class="sci-viewbar"><div class="sci-seg" role="group" aria-label="Graph view"><button type="button" data-sci-view="live">Live</button><button type="button" data-sci-view="trial" data-sci-trial-label>Last trial</button></div><span class="sci-hint" data-sci-hint></span></div>
    <div class="sci-graphs" data-sci-graphs></div>
    <div class="sci-actions">
     <button type="button" class="sci-primary" data-sci-sample>▶ Try sample data</button>
     <button type="button" class="sci-quiet" data-sci-finish hidden>Finish swing</button>
     <button type="button" class="sci-record" data-sci-record hidden><i aria-hidden="true"></i><span>Record</span></button>
     <span class="sci-spacer"></span>
     <button type="button" class="sci-quiet" data-sci-csv>Download data</button>
     <button type="button" class="sci-primary sci-report-open" data-sci-report>Lab report</button>
    </div>
   </main>
   <aside class="sci-side">
    <section class="sci-card" data-sci-settings></section>
    <section class="sci-card" data-sci-trials></section>
    <section class="sci-card sci-science"><h3>The science</h3><p data-sci-science></p><ul class="sci-formula" data-sci-formula></ul></section>
   </aside>
  </div>
  <div class="sci-report" data-sci-report-view hidden role="dialog" aria-modal="true" aria-label="Lab report">
   <div class="sci-report-bar"><button type="button" class="sci-quiet" data-sci-report-close>‹ Back to lab</button><span class="sci-spacer"></span><button type="button" class="sci-quiet" data-sci-report-csv>Download data</button><button type="button" class="sci-quiet" data-sci-print>Print</button><button type="button" class="sci-primary" data-sci-png>Save picture</button></div>
   <article class="sci-paper" data-sci-paper></article>
  </div>
 </div>`;

 // ---------- Source of samples ----------
 function ballReady(){return typeof phase!=='undefined'&&phase==='ready'&&typeof calDone!=='undefined'&&!!calDone;}
 function sourceState(){
  if(sample)return 'sample';
  if(performance.now()-lastBallAt<1200)return 'ball';
  return ballReady()?'idle':'none';
 }
 function paintSource(){
  const s=sourceState();source=s;
  const pill=$('.sci-source');pill.dataset.state=s;
  $('[data-sci-source]').textContent={sample:'Sample data',ball:'Ball live',idle:'Ball connected',none:'No ball'}[s];
 }

 // ---------- Tiles ----------
 function tile(label,value,unit,sub=''){return `<div class="sci-tile"><span>${label}</span><strong>${value}<small>${unit}</small></strong><em>${sub}</em></div>`;}
 function tilesHTML(){
  if(tab==='drop'){
   const t=captured.drop;
   if(!t)return tile('Fall time','–','s','Drop the ball')+tile('Drop height','–','cm','')+tile('Landing speed','–','m/s','')+tile('G-force while falling','–','g','');
   const cm=t.height*100;
   return tile('Fall time',fix(t.fallTime,3),'s','Timed by the sensor')+tile('Drop height',fix(cm,0),'cm',fix(inches(cm),0)+' in · calculated')+tile('Landing speed',fix(t.landingSpeed,2),'m/s',fix(mph(t.landingSpeed),1)+' mph')+(t.gravity?tile('Your gravity',fix(t.gravity,2),'m/s²','Earth: 9.81 m/s²'):tile('G-force while falling',fix(t.meanFallG,2),'g','Almost weightless'));
  }
  if(tab==='spin'){
   const s=handlers.spin,live=s.live.rpm.v.at(-1)||0,t=captured.spin;
   return tile('Spin now',fix(live,0),'RPM',fix(live*6,0)+' °/s')+tile('Top spin',t?fix(t.peakRPM,0):'–','RPM',t?.saturated?'Over the sensor’s limit':'Last trial')+tile('Average spin',t?fix(t.averageRPM,0):'–','RPM',t?fix(t.duration,1)+' s spinning':'')+tile('Turns',t?fix(t.turns,1):'–','',t?'Last trial':'');
  }
  if(tab==='swing'){
   const w=handlers.swing,live=w.live.speed.v.at(-1)||0,t=captured.swing,T=w.swinging?w.currentPeriod:t?.period;
   return tile('Speed now',fix(live,2),'m/s',fix(mph(live),1)+' mph')+tile('Top speed',t?fix(t.peakSpeed,2):'–','m/s',t?fix(mph(t.peakSpeed),1)+' mph':'Last trial')+tile('Swings',w.swinging?String(w.swingCount):t?String(t.swings):'–','',T?'Each takes '+fix(T,2)+' s':'Back and forth = 1')+(t?.gravity?tile('Your gravity',fix(t.gravity,2),'m/s²','Earth: 9.81 m/s²'):tile('Top g-force',t?fix(t.peakG,2):'–','g','At the bottom of the swing'));
  }
  const v=handlers.explore.latest,last=events.find(e=>e.type==='flight');
  return tile('G-force',fix(v.gforce,2),'g','')+tile('Spin',fix(v.rpm,0),'RPM','')+tile('Tilt',fix(v.tilt,0),'°','From upright')+tile('Last hangtime',last?fix(last.airtime,2):'–','s',last?fix(last.height*100,0)+' cm high':'Toss the ball');
 }

 // ---------- Graphs ----------
 function graphSpecs(){
  const live=view==='live',t=captured[tab];
  if(tab==='drop'){
   const d=handlers.drop.live;
   if(!live&&t?.trace){const tr=t.trace;return [
    {title:'Acceleration the ball feels',unit:'g (1 g = resting)',series:[{t:tr.time,v:tr.accel,color:'#ffd166'}],shade:[[0,t.fallTime]],include:[0,1.2],markers:[{t:0,label:'Let go'},{t:t.fallTime,label:'Landed'}]},
    {title:'Speed while falling',unit:'m/s',series:[{t:tr.time,v:tr.speed,color:'#67d9ff'}],shade:[[0,t.fallTime]],include:[0]}];}
   return [{title:'Acceleration the ball feels',unit:'g (1 g = resting)',series:[{...d.accel.snapshot(),color:'#ffd166'}],include:[0,1.2],live:true},
    {title:'Speed while falling',unit:'m/s',series:[{...d.speed.snapshot(),color:'#67d9ff'}],include:[0,1],live:true}];
  }
  if(tab==='spin'){
   const s=handlers.spin.live;
   if(!live&&t?.trace){const tr=t.trace;return [
    {title:'Spin speed',unit:'RPM',series:[{t:tr.time,v:tr.rpm,color:'#c792ff'}],include:[0]},
    {title:'Turns counted',unit:'turns',series:[{t:tr.time,v:tr.turns,color:'#b9fa66'}],include:[0]}];}
   return [{title:'Spin speed',unit:'RPM',series:[{...s.rpm.snapshot(),color:'#c792ff'}],include:[0,60],live:true},
    {title:'Turns counted',unit:'turns',series:[{...s.turns.snapshot(),color:'#b9fa66'}],include:[0],live:true}];
  }
  if(tab==='swing'){
   const s=handlers.swing.live;
   if(!live&&t?.trace){const tr=t.trace;return [
    {title:'G-force',unit:'g (1 g = resting)',series:[{t:tr.time,v:tr.accel,color:'#ffd166'}],include:[0,1.2]},
    {title:'Speed of the ball',unit:'m/s',series:[{t:tr.time,v:tr.speed,color:'#5ef2c2'}],include:[0]}];}
   return [{title:'G-force',unit:'g (1 g = resting)',series:[{...s.accel.snapshot(),color:'#ffd166'}],include:[0,1.2],live:true},
    {title:'Speed of the ball',unit:'m/s',series:[{...s.speed.snapshot(),color:'#5ef2c2'}],include:[0,.5],live:true}];
  }
  const chosen=new Set(prefs.explore),rec=captured.explore;
  return GROUPS.filter(g=>g.ids.some(id=>chosen.has(id))).map(g=>{
   const ids=g.ids.filter(id=>chosen.has(id));
   // A small minimum range keeps sensor noise from filling the graph.
   const include={accel:[-2,10],gforce:[0,1.2],gyro:[-30,30],rpm:[0,60],motion:[-2,2],vspeed:[-1,1],jerk:[-5,5],angle:[0,30],turns:[0,1]}[g.id]||[];
   if(!live&&rec){const ti=rec.rows.map(r=>r[0]);return {title:g.name,unit:CH[ids[0]].unit,legend:ids,include,
    series:ids.map(id=>{const k=rec.columns.indexOf(id);return {t:ti,v:rec.rows.map(r=>r[k]),color:CH[id].color,label:CH[id].label};}),
    markers:rec.events.map(e=>({t:e.time,label:e.type==='flight'?'Air '+fix(e.airtime,2)+'s':'Hit '+fix(e.peakG,1)+'g',color:e.type==='flight'?'#5ef2c2':'#ff6fae'}))};}
   return {title:g.name,unit:CH[ids[0]].unit,legend:ids,include,live:true,series:ids.map(id=>({...handlers.explore.live[id].snapshot(),color:CH[id].color,label:CH[id].label}))};
  });
 }
 let graphKey='';
 function layoutGraphs(specs){
  const key=tab+view+specs.map(s=>s.title+(s.legend||[]).join()).join('|');
  if(key===graphKey)return;graphKey=key;
  const box=$('[data-sci-graphs]');box.replaceChildren();
  box.dataset.count=String(specs.length);
  for(const s of specs){
   const card=el('figure','sci-graph'),cap=el('figcaption'),title=el('strong','',s.title);cap.append(title);
   if(s.legend?.length>1){const lg=el('span','sci-legend');for(const id of s.legend){const k=el('em','',CH[id].label);k.style.setProperty('--c',CH[id].color);if(NOTES[id])k.title=NOTES[id];lg.append(k);}cap.append(lg);}
   const canvas=el('canvas');canvas.setAttribute('role','img');canvas.setAttribute('aria-label',s.title+' graph, '+s.unit);
   card.append(cap,canvas);box.append(card);
  }
 }
 function drawGraphs(){
  const specs=graphSpecs();layoutGraphs(specs);
  const canvases=$$('[data-sci-graphs] canvas');
  specs.forEach((s,i)=>{
   const c=canvases[i];if(!c)return;
   const last=s.series.reduce((m,x)=>Math.max(m,x.t.at(-1)??0),0),span=tab==='spin'?10:tab==='explore'?10:tab==='swing'?8:6;
   Graph.render(c,{series:s.series,unit:s.unit,include:s.include,shade:s.shade||[],markers:s.markers||[],
    range:s.live?[last-span,last]:null,xOffset:s.live?-last:0,
    xLabel:s.live?'seconds ago':'time (s)',empty:s.live?(sourceState()==='none'?'Connect your ball or try sample data':'Waiting for motion…'):'No trial yet'});
  });
 }

 // ---------- Side panel ----------
 function settingsHTML(){
  if(tab==='drop')return `<h3>Measure it yourself</h3><label class="sci-field"><span>Drop height you measured</span><span class="sci-input"><input type="number" inputmode="decimal" min="5" max="500" step="1" placeholder="optional" value="${prefs.dropHeightCm}" data-sci-height><b>cm</b></span></label><p class="sci-help">Measure from the bottom of the ball to the pillow. The lab then works out gravity from your drop.</p>`;
  if(tab==='swing')return `<h3>Swing length</h3><label class="sci-field"><span>Pivot to the ball’s centre</span><span class="sci-input"><input type="number" inputmode="decimal" min="10" max="300" step="1" value="${prefs.swingLengthCm}" data-sci-length><b>cm</b></span></label><p class="sci-help">For a string, measure from where it is held to the middle of the ball. For an arm swing, measure shoulder to ball. Small swings give the best gravity answer.</p>`;
  if(tab==='spin')return `<h3>Tips</h3><p class="sci-help">A smooth table works best. Each trial starts when the ball spins faster than 30 RPM and ends when it stops. The sensor can measure up to about 750 RPM.</p>`;
  return `<h3>Pick your data</h3><div class="sci-chips">${GROUPS.map(g=>`<div class="sci-chip-group"><span>${g.name}</span>${g.ids.map(id=>`<button type="button" class="sci-chip" aria-pressed="${prefs.explore.includes(id)}" data-sci-channel="${id}" style="--c:${CH[id].color}" title="${NOTES[id]||CH[id].unit}">${CH[id].label} <small>${CH[id].unit}</small></button>`).join('')}</div>`).join('')}</div><div class="sci-chip-actions"><button type="button" class="sci-link" data-sci-all>Show all</button><button type="button" class="sci-link" data-sci-none>Clear</button></div><label class="sci-field"><span>Recording detail</span><select data-sci-rate>${[50,100,200,400,800].map(r=>`<option value="${r}" ${+prefs.rate===r?'selected':''}>${r} readings a second</option>`).join('')}</select></label>`;
 }
 function trialsHTML(){
  if(tab==='explore'){
   const rec=captured.explore;
   const ev=events.slice(0,8).map(e=>`<li><b>${e.type==='flight'?'Hangtime':'Impact'}</b> ${e.type==='flight'?fix(e.airtime,2)+' s · '+fix(e.height*100,0)+' cm high':fix(e.peakG,1)+' g'}</li>`).join('');
   return `<h3>Recording</h3>${rec?`<p class="sci-help">${fix(rec.rows.length/rec.rate,1)} s at ${rec.rate} readings a second, ${rec.rows.length.toLocaleString()} rows, ${rec.events.length} events${rec.source==='sample'?' · sample data':''}.</p>`:'<p class="sci-help">Press Record, move the ball, then press Stop. Every channel is saved, even ones you are not showing.</p>'}<h3 class="sci-sub">Events</h3>${ev?`<ul class="sci-events">${ev}</ul>`:'<p class="sci-help">Tosses and bumps show up here.</p>'}`;
  }
  const list=trials[tab];
  const cols={drop:[['Fall','s',t=>fix(t.fallTime,3)],['Height','cm',t=>fix(t.height*100,0)],['Speed','m/s',t=>fix(t.landingSpeed,2)],['g','m/s²',t=>t.gravity?fix(t.gravity,2):'–']],
   spin:[['Top','RPM',t=>fix(t.peakRPM,0)],['Avg','RPM',t=>fix(t.averageRPM,0)],['Turns','',t=>fix(t.turns,1)],['Time','s',t=>fix(t.duration,1)]],
   swing:[['Top','m/s',t=>fix(t.peakSpeed,2)],['Swing','s',t=>t.period?fix(t.period,2):'–'],['Max','g',t=>fix(t.peakG,2)],['g','m/s²',t=>t.gravity?fix(t.gravity,2):'–']]}[tab];
  if(!list.length)return `<h3>Trials</h3><p class="sci-help">Each ${EXPERIMENTS[tab].name.toLowerCase()} is saved as a trial. Do three or more and the lab works out the average.</p>`;
  const avg=cols.map(([,,f])=>{const nums=list.map(f).map(Number).filter(Number.isFinite);return nums.length?C.mean(nums):NaN;});
  const digits=cols.map(([,,f])=>{const s=f(list[0]);return s.includes('.')?s.split('.')[1].length:0;});
  return `<div class="sci-card-head"><h3>Trials</h3><button type="button" class="sci-link" data-sci-clear>Clear</button></div><table class="sci-table"><thead><tr><th>#</th>${cols.map(([n,u])=>`<th>${n}${u?` <small>${u}</small>`:''}</th>`).join('')}</tr></thead><tbody>${list.map(t=>`<tr data-sci-pick="${t.n}" class="${captured[tab]===t?'is-current':''}" tabindex="0" title="Show this trial"><td>${t.n}${t.source==='sample'?'<sup title="Sample data">s</sup>':''}</td>${cols.map(([,,f])=>`<td>${f(t)}</td>`).join('')}</tr>`).join('')}</tbody>${list.length>1?`<tfoot><tr><td>Avg</td>${avg.map((v,i)=>`<td>${Number.isFinite(v)?v.toFixed(digits[i]):'–'}</td>`).join('')}</tr></tfoot>`:''}</table>${list.some(t=>t.source==='sample')?'<p class="sci-help"><sup>s</sup> made with sample data, not your ball.</p>':''}`;
 }

 // ---------- Status line ----------
 function statusText(){
  if(flash&&performance.now()<flashUntil)return flash;
  const s=sourceState();
  if(s==='none')return captured[tab]?'Connect your ball to measure your own.':'Connect your ball, or press Try sample data.';
  if(tab==='drop'){const d=handlers.drop;return d.falling?'Falling!':d.still?'Ready. Let go when you like.':'Hold the ball still to get ready.';}
  if(tab==='spin')return handlers.spin.spinning?'Spinning… the trial ends when it stops.':'Ready. Give it a spin.';
  if(tab==='swing')return handlers.swing.swinging?'Swinging… press Finish swing when you are done.':'Ready. Start the swing.';
  if(recording)return 'Recording '+fix(handlers.explore.recordedSeconds,1)+' s';
  return 'Showing '+prefs.explore.length+' of '+C.CHANNELS.length+' channels.';
 }

 // ---------- Render ----------
 let dirty=true,tilesAt=0,settingsKey='',trialsKey='';
 function refreshTrials(){
  const t=captured[tab],k=tab+'|'+(trials[tab]||[]).map(x=>x.n).join()+'|'+(t?.n??t?.at??'')+'|'+events.length+'|'+(recording?1:0);
  if(k!==trialsKey){trialsKey=k;$('[data-sci-trials]').innerHTML=trialsHTML();}
 }
 function renderAll(){
  const e=EXPERIMENTS[tab];
  $$('[data-sci-tab]').forEach(b=>{const on=b.dataset.sciTab===tab;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;});
  section.dataset.sciTab=tab;
  $('[data-sci-title]').textContent=e.title;$('[data-sci-how]').textContent=e.how;
  $('[data-sci-science]').textContent=e.science;
  $('[data-sci-formula]').replaceChildren(...e.formula.map(f=>el('li','',f)));
  const sKey=tab+'|'+prefs.explore.join()+'|'+prefs.rate;
  if(sKey!==settingsKey){settingsKey=sKey;$('[data-sci-settings]').innerHTML=settingsHTML();}
  refreshTrials();
  const hasTrial=!!captured[tab];if(!hasTrial)view='live';
  $$('[data-sci-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.sciView===view)));
  const tb=$('[data-sci-trial-label]');tb.disabled=!hasTrial;tb.textContent=tab==='explore'?'Recording':captured[tab]?.n?'Trial '+captured[tab].n:'Last trial';
  $('[data-sci-hint]').textContent=view==='trial'&&captured[tab]?.source==='sample'?'Sample data':'';
  $('[data-sci-finish]').hidden=tab!=='swing'||!handlers.swing.swinging;
  const rec=$('[data-sci-record]');rec.hidden=tab!=='explore';rec.dataset.on=String(!!recording);rec.querySelector('span').textContent=recording?'Stop':'Record';
  const sb=$('[data-sci-sample]');sb.textContent=sample?'■ Stop sample':'▶ Try sample data';sb.setAttribute('aria-pressed',String(!!sample));
  graphKey='';dirty=true;paint(true);
 }
 function paint(force=false){
  const now=performance.now();
  paintSource();
  if(force||now-tilesAt>120){tilesAt=now;$('[data-sci-tiles]').innerHTML=tilesHTML();const st=statusText();const se=$('[data-sci-status]');if(se.textContent!==st)se.textContent=st;
   $('[data-sci-finish]').hidden=tab!=='swing'||!handlers.swing.swinging;
   refreshTrials();
  }
  drawGraphs();dirty=false;
 }

 // ---------- Loop ----------
 let raf=0,active=false,lastFrame=0;
 function frame(now){
  raf=0;if(!active)return;
  const dt=Math.min(.1,(now-(lastFrame||now))/1000);lastFrame=now;
  if(sample){
   sampleClock+=dt;const want=Math.round(sampleClock*C.HZ);
   for(const p of sample.stream.next(want-sample.fed)){feed(p.a,p.g,1/C.HZ);}sample.fed=want;
   if(sample.stream.done)stopSample(true);
   dirty=true;
  }
  if(dirty||now-tilesAt>120)paint();
  raf=requestAnimationFrame(frame);
 }
 function start(){if(active)return;active=true;lastFrame=0;raf=requestAnimationFrame(frame);}
 function stop(){active=false;if(raf)cancelAnimationFrame(raf);raf=0;}

 // ---------- Sample data ----------
 function startSample(){
  for(const h of Object.values(handlers))h.reset();handlers.swing.setLength(prefs.swingLengthCm/100);
  const h=parseFloat(prefs.dropHeightCm);
  sample={kind:tab,fed:0,stream:C.sampleStream(tab,{height:h>0?h/100:1,length:prefs.swingLengthCm/100,seed:(Date.now()%9973)+1})};
  sampleClock=0;view='live';
  if(tab==='explore'){events.length=0;startRecording();}
  say('Sample data: '+{drop:'a 1 m drop onto a pillow',spin:'a spin on a table',swing:'a pendulum swing',explore:'a toss, a spin, a roll and a shake'}[tab].replace('a 1 m',h>0?'a '+h+' cm':'a 1 m'),4000);
  renderAll();
 }
 function stopSample(finished=false){
  if(!sample)return;const kind=sample.kind;
  // Let the trial close as if the ball had come to rest.
  if(finished){if(kind==='spin')handlers.spin.end();if(kind==='swing')handlers.swing.end();if(kind==='explore')stopRecording();}
  else if(kind==='explore'&&recording)stopRecording();
  sample=null;for(const h of Object.values(handlers))h.reset();renderAll();
 }

 // ---------- Explore recording ----------
 function startRecording(){handlers.explore.start({rate:+prefs.rate||100});recording={source:sample?'sample':'ball'};renderAll();}
 function stopRecording(){
  const r=handlers.explore.stop(),src=recording?.source;recording=null;
  if(r&&r.rows.length>2){captured.explore={...r,source:src,at:Date.now()};view='trial';say('Recording saved');}
  renderAll();
 }

 // ---------- Data download ----------
 function download(name,blob){const a=el('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);}
 const stamp=()=>new Date().toISOString().slice(0,16).replace(/[:T]/g,'-');
 function csvFor(kind){
  if(kind==='explore'){
   const rec=captured.explore;
   if(!rec)return null;
   const labels={time:'time (s)'};for(const c of C.CHANNELS)labels[c.id]=c.label+' ('+c.unit+')';
   return C.toCSV(rec.columns,rec.rows,labels);
  }
  const t=captured[kind],list=trials[kind];
  if(!list.length)return null;
  const sum={drop:['trial','source','fall time (s)','drop height (m)','landing speed (m/s)','measured landing speed (m/s)','mean g while falling','landing peak (g)','your measured height (cm)','gravity (m/s²)'],
   spin:['trial','source','top spin (RPM)','average spin (RPM)','turns','spin time (s)','over sensor limit'],
   swing:['trial','source','swing length (m)','top speed (m/s)','top g-force (g)','swings','swing time (s)','gravity (m/s²)']}[kind];
  const row={drop:x=>[x.n,x.source,x.fallTime,x.height,x.landingSpeed,x.measuredLandingSpeed,x.meanFallG,x.landingPeakG,x.measuredHeightCm??'',x.gravity??''],
   spin:x=>[x.n,x.source,x.peakRPM,x.averageRPM,x.turns,x.duration,x.saturated?'yes':'no'],
   swing:x=>[x.n,x.source,x.length,x.peakSpeed,x.peakG,x.swings,x.period??'',x.gravity??'']}[kind];
  const r4=v=>typeof v==='number'?C.round(v,4):v;
  let out=C.toCSV(sum,list.map(x=>row(x).map(r4)));
  if(t?.trace){
   const tr=t.trace,cols=Object.keys(tr).filter(k=>k!=='time'&&k!=='fall'),names={accel:kind==='swing'?'g-force (g)':'acceleration (g)',speed:'speed (m/s)',rpm:'spin (RPM)',turns:'turns'};
   out+='\nTrial '+t.n+' graph data\n'+C.toCSV(['time (s)',...cols.map(c=>names[c]||c)],tr.time.map((x,i)=>[x,...cols.map(c=>tr[c][i])]));
  }
  return out;
 }
 function downloadCSV(){
  const csv=csvFor(tab);
  if(!csv){say(tab==='explore'?'Record something first':'Do a trial first');return;}
  download('ballz-science-'+tab+'-'+stamp()+'.csv',new Blob([csv],{type:'text/csv'}));
 }

 // ---------- Lab report ----------
 function reportFacts(){
  const t=captured[tab];
  if(tab==='drop'&&t)return {facts:[['Fall time',fix(t.fallTime,3)+' s'],['Drop height (calculated)',fix(t.height*100,0)+' cm · '+fix(inches(t.height*100),0)+' in'],['Landing speed',fix(t.landingSpeed,2)+' m/s · '+fix(mph(t.landingSpeed),1)+' mph'],['G-force while falling',fix(t.meanFallG,2)+' g'],...(t.gravity?[['Gravity from my drop',fix(t.gravity,2)+' m/s²']]:[])],
   story:`The ball fell for ${fix(t.fallTime,3)} seconds. While it fell, the sensor read only ${fix(t.meanFallG,2)} g, so the ball was almost weightless. From the fall time, the drop height works out to ${fix(t.height*100,0)} cm and the landing speed to ${fix(t.landingSpeed,2)} m/s.`+(t.gravity?` I measured the drop as ${t.measuredHeightCm} cm, which gives gravity of ${fix(t.gravity,2)} m/s². Earth’s gravity is 9.81 m/s², so my answer is ${fix(Math.abs(t.gravity-9.81)/9.81*100,0)}% away.`:'')};
  if(tab==='spin'&&t)return {facts:[['Top spin',fix(t.peakRPM,0)+' RPM'],['Average spin',fix(t.averageRPM,0)+' RPM'],['Turns',fix(t.turns,1)],['Spin time',fix(t.duration,1)+' s']],
   story:`The ball reached ${fix(t.peakRPM,0)} RPM, which is ${fix(t.peakRPM/60,1)} turns every second. It spun for ${fix(t.duration,1)} seconds and made ${fix(t.turns,1)} turns in all. The graph slopes down because friction slowly takes the spin away.`+(t.saturated?' Part of this spin was faster than the sensor can measure, so the top value may be low.':'')};
  if(tab==='swing'&&t)return {facts:[['Swing length',fix(t.length*100,0)+' cm'],['Top speed',fix(t.peakSpeed,2)+' m/s · '+fix(mph(t.peakSpeed),1)+' mph'],['Top g-force',fix(t.peakG,2)+' g'],['Swings',String(t.swings)],...(t.period?[['Time for one swing',fix(t.period,2)+' s']]:[]),...(t.gravity?[['Gravity from the pendulum',fix(t.gravity,2)+' m/s²']]:[])],
   story:`With a ${fix(t.length*100,0)} cm swing, the ball’s top speed was ${fix(t.peakSpeed,2)} m/s. G-force peaked at ${fix(t.peakG,2)} g at the bottom of the swing, where the string pulls hardest.`+(t.period?` Each full swing took ${fix(t.period,2)} seconds.`:'')+(t.gravity?` Using the pendulum formula, that gives gravity of ${fix(t.gravity,2)} m/s² (Earth: 9.81 m/s²).`:'')};
  if(tab==='explore'&&t){
   const chosen=prefs.explore.length?prefs.explore:['gforce'],col=id=>t.rows.map(r=>r[t.columns.indexOf(id)]);
   const flights=t.events.filter(e=>e.type==='flight'),hits=t.events.filter(e=>e.type==='impact'),many=(n,word)=>n+' '+word+(n===1?'':'s');
   return {facts:[['Recording',fix(t.rows.length/t.rate,1)+' s'],['Top g-force',fix(C.stats(col('gforce')).max,2)+' g'],['Top spin',fix(C.stats(col('rpm')).max,0)+' RPM'],['Hangtimes',String(flights.length)],['Impacts',String(hits.length)]],
    table:chosen.map(id=>{const s=C.stats(col(id));return [CH[id].label,CH[id].unit,fix(s.min,2),fix(s.max,2),fix(s.mean,2)];}),
    story:`I recorded ${fix(t.rows.length/t.rate,1)} seconds of motion at ${t.rate} readings a second. The ball noticed ${many(flights.length,'hangtime')} and ${many(hits.length,'impact')}.`+(flights.length?` The longest hangtime was ${fix(Math.max(...flights.map(e=>e.airtime)),2)} s, which means the ball rose about ${fix(Math.max(...flights.map(e=>e.height))*100,0)} cm.`:'')};
  }
  return null;
 }
 function reportGraphs(){const keep=view;view='trial';const specs=graphSpecs();view=keep;return specs;}
 function openReport(){
  const facts=reportFacts();
  if(!facts){say(tab==='explore'?'Record something first':'Do a trial first, or try sample data');return;}
  const e=EXPERIMENTS[tab],t=captured[tab],paper=$('[data-sci-paper]');
  const date=new Date(t.at||Date.now()).toLocaleDateString(undefined,{year:'numeric',month:'long',day:'numeric'});
  const list=tab==='explore'?[]:trials[tab];
  paper.innerHTML=`<header><p>BallZ Science Lab report</p><h1>${e.title}</h1><div class="sci-meta"><label>Scientist <input type="text" placeholder="Your name" maxlength="40" data-sci-name></label><span>${date}</span><span>${t.source==='sample'?'Sample data':'Measured with Ball2'}</span></div></header>
   <section><h2>What I did</h2><p>${e.how}</p></section>
   <section><h2>Results${t.n?' · trial '+t.n:''}</h2><dl class="sci-facts">${facts.facts.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></section>
   <section class="sci-paper-graphs">${reportGraphs().map((s,i)=>`<figure><figcaption>${s.title}</figcaption><canvas data-sci-report-graph="${i}"></canvas></figure>`).join('')}</section>
   ${facts.table?`<section><h2>Every channel</h2><table class="sci-table"><thead><tr><th>Channel</th><th>Unit</th><th>Lowest</th><th>Highest</th><th>Average</th></tr></thead><tbody>${facts.table.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></section>`:''}
   ${list.length>1?`<section><h2>All trials</h2>${trialsHTML().replace(/<div class="sci-card-head">[\s\S]*?<\/div>|<h3>Trials<\/h3>/,'')}</section>`:''}
   <section><h2>What it means</h2><p>${facts.story}</p><p class="sci-paper-science">${e.science}</p></section>
   <section><h2>The maths</h2><ul class="sci-formula">${e.formula.map(f=>`<li>${f}</li>`).join('')}</ul></section>`;
  paper.querySelectorAll('[data-sci-pick]').forEach(r=>{r.removeAttribute('tabindex');r.removeAttribute('data-sci-pick');});
  $('[data-sci-report-view]').hidden=false;document.body.classList.add('sci-printing');
  requestAnimationFrame(drawReportGraphs);
  $('[data-sci-report-close]').focus();
 }
 function drawReportGraphs(){
  const specs=reportGraphs();
  $$('[data-sci-report-graph]').forEach((c,i)=>{const s=specs[i];if(s)Graph.render(c,{series:s.series,unit:s.unit,include:s.include,shade:s.shade||[],markers:s.markers||[],theme:'light',empty:'No data'});});
 }
 function closeReport(){$('[data-sci-report-view]').hidden=true;document.body.classList.remove('sci-printing');$('[data-sci-report]').focus();}
 // A single picture of the report for slides or posters.
 function savePicture(){
  const facts=reportFacts();if(!facts)return;
  const e=EXPERIMENTS[tab],t=captured[tab],specs=reportGraphs(),W=1600,gH=360,H=330+specs.length*(gH+40)+140;
  const c=el('canvas');c.width=W;c.height=H;const x=c.getContext('2d'),font='system-ui, -apple-system, Segoe UI, sans-serif';
  x.fillStyle='#ffffff';x.fillRect(0,0,W,H);x.fillStyle='#b9fa66';x.fillRect(0,0,W,14);
  x.fillStyle='#2f7d32';x.font='800 26px '+font;x.fillText('BALLZ SCIENCE LAB',70,82);
  x.fillStyle='#0f1c18';x.font='900 64px '+font;x.fillText(e.title,70,152);
  const name=$('[data-sci-name]')?.value?.trim();
  x.fillStyle='#4c5b55';x.font='600 26px '+font;x.fillText([name,new Date(t.at||Date.now()).toLocaleDateString(),t.source==='sample'?'Sample data':'Measured with Ball2'].filter(Boolean).join('  ·  '),70,198);
  // Fact tiles
  const per=Math.min(4,facts.facts.length),tw=(W-140-(per-1)*20)/per;
  facts.facts.slice(0,4).forEach(([k,v],i)=>{const tx=70+i*(tw+20);x.fillStyle='#f1f6ef';x.beginPath();x.roundRect?.(tx,228,tw,86,16);if(x.roundRect)x.fill();else x.fillRect(tx,228,tw,86);x.fillStyle='#4c5b55';x.font='700 19px '+font;x.fillText(k,tx+20,260);x.fillStyle='#0f1c18';x.font='850 30px '+font;x.fillText(v.split(' · ')[0],tx+20,298);});
  specs.forEach((s,i)=>{const y=340+i*(gH+40);x.fillStyle='#0f1c18';x.font='800 24px '+font;x.fillText(s.title,70,y+6);Graph.draw(x,{x:60,y:y+18,w:W-120,h:gH},{series:s.series.map(q=>({...q,width:3})),unit:s.unit,include:s.include,shade:s.shade||[],markers:s.markers||[],theme:'light',font});});
  // Story, wrapped
  x.fillStyle='#24332d';x.font='500 24px '+font;let line='',y=H-110;
  for(const word of facts.story.split(' ')){const test=line?line+' '+word:word;if(x.measureText(test).width>W-140){x.fillText(line,70,y);y+=34;line=word;if(y>H-20)break;}else line=test;}
  if(line&&y<=H-20)x.fillText(line,70,y);
  c.toBlob(b=>b&&download('ballz-science-'+tab+'-'+stamp()+'.png',b),'image/png');
 }

 // ---------- Events ----------
 section.addEventListener('click',ev=>{
  const b=ev.target.closest('button,[data-sci-pick]');if(!b||!section.contains(b))return;
  const d=b.dataset;
  if('sciHome' in d){if(typeof showPage==='function')showPage('home');return;}
  if(d.sciTab){selectTab(d.sciTab);return;}
  if(d.sciView){if(d.sciView==='trial'&&!captured[tab])return;view=d.sciView;renderAll();return;}
  if('sciSample' in d){sample?stopSample():startSample();return;}
  if('sciFinish' in d){handlers.swing.end();renderAll();return;}
  if('sciRecord' in d){if(recording){if(sample)stopSample();else stopRecording();}else{events.length=0;handlers.explore.reset();startRecording();}return;}
  if('sciCsv' in d||'sciReportCsv' in d){downloadCSV();return;}
  if('sciReport' in d){openReport();return;}
  if('sciReportClose' in d){closeReport();return;}
  if('sciPrint' in d){window.print();return;}
  if('sciPng' in d){savePicture();return;}
  if('sciClear' in d){trials[tab]=[];captured[tab]=null;view='live';persist();renderAll();return;}
  if(d.sciPick){const t=trials[tab].find(x=>String(x.n)===d.sciPick);if(t){captured[tab]=t;view=t.trace?'trial':'live';if(!t.trace)say('Graphs are kept for trials from this visit only');renderAll();}return;}
  if(d.sciChannel){const id=d.sciChannel,set=new Set(prefs.explore);set.has(id)?set.delete(id):set.add(id);prefs.explore=C.CHANNELS.map(c=>c.id).filter(x=>set.has(x));persist();renderAll();$('[data-sci-channel="'+id+'"]')?.focus();return;}
  if('sciAll' in d){prefs.explore=C.CHANNELS.map(c=>c.id);persist();renderAll();return;}
  if('sciNone' in d){prefs.explore=[];persist();renderAll();return;}
 });
 section.addEventListener('keydown',ev=>{
  const tabBtn=ev.target.closest?.('[data-sci-tab]');
  if(tabBtn&&['ArrowLeft','ArrowRight','Home','End'].includes(ev.key)){
   const ids=Object.keys(EXPERIMENTS),i=ids.indexOf(tabBtn.dataset.sciTab);
   const next=ev.key==='Home'?0:ev.key==='End'?ids.length-1:(i+(ev.key==='ArrowRight'?1:-1)+ids.length)%ids.length;
   selectTab(ids[next]);$('[data-sci-tab="'+ids[next]+'"]').focus();ev.preventDefault();return;
  }
  if(ev.key==='Enter'&&ev.target.dataset?.sciPick){ev.target.click();return;}
  if(ev.key==='Escape'&&!$('[data-sci-report-view]').hidden){closeReport();ev.preventDefault();ev.stopPropagation();}
 });
 section.addEventListener('change',ev=>{
  const t=ev.target;
  if(t.matches('[data-sci-height]')){const v=parseFloat(t.value);prefs.dropHeightCm=v>0&&v<=500?String(Math.round(v)):'';persist();}
  if(t.matches('[data-sci-length]')){const v=parseFloat(t.value);if(v>=10&&v<=300){prefs.swingLengthCm=Math.round(v);handlers.swing.setLength(v/100);persist();}else t.value=prefs.swingLengthCm;}
  if(t.matches('[data-sci-rate]')){prefs.rate=+t.value||100;persist();}
 });
 function selectTab(id){
  if(!EXPERIMENTS[id]||id===tab)return;
  if(sample)stopSample();if(recording)stopRecording();
  tab=id;view=captured[id]?'trial':'live';for(const h of Object.values(handlers))h.reset();renderAll();
 }
 window.addEventListener('afterprint',()=>{if($('[data-sci-report-view]').hidden)document.body.classList.remove('sci-printing');});
 window.addEventListener('resize',()=>{dirty=true;if(!$('[data-sci-report-view]').hidden)drawReportGraphs();});

 // ---------- Platform hookup ----------
 const adapter={
  enter(){start();renderAll();},
  leave(){if(sample)stopSample();if(recording)stopRecording();if(!$('[data-sci-report-view]').hidden)closeReport();stop();},
  suspend(){if(recording&&!sample)stopRecording();},
  phase(){dirty=true;},
  sample(a,g,dt){
   lastBallAt=performance.now();
   if(sample)return; // sample data owns the graphs until it stops
   feed(a,g,dt||1/C.HZ);dirty=true;
  }
 };
 window.BallZPlatform?.register('science',adapter);
 window.BallZScienceLab={adapter,get tab(){return tab;},select:selectTab,startSample,stopSample,trials,captured,csvFor};
 renderAll();
 // Opening #science directly runs before the router knows this route.
 if(!section.hidden)adapter.enter();
})();

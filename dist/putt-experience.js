/* Putt Club experience layer. Read-only presentation over authoritative golf state.
   Practice comparisons capture only a static trace of the last putt. */
(function(root){
'use strict';
const $g=name=>document.getElementById('golf'+name);
const n=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const button=(label,fn,cls='quiet')=>{const e=n('button',label,cls);e.type='button';e.addEventListener('click',fn);return e};
const setup=$g('Length'), roundChoices=n('div',null,'putt-round-choices');
roundChoices.setAttribute('role','group');roundChoices.setAttribute('aria-label','Choose round');
for(const [value,label,caption] of [['9','Front 9','Holes 1–9'],['back','Back 9','Holes 10–18'],['18','All 18','Full course'],['1','Practice','One hole']]){
 const b=button(label,()=>{setup.value=value;setup.dispatchEvent(new Event('change',{bubbles:true}));lobby()});
 b.dataset.route=value;b.append(n('small',caption));roundChoices.append(b);
}
setup.before(roundChoices);setup.hidden=true;setup.setAttribute('aria-hidden','true');setup.tabIndex=-1;
const form=setup.closest('.golf-setup');
const options=n('details',null,'putt-options');options.append(n('summary','Round options'));
const floor=form.querySelector('.golf-roll-opt');options.append(floor);
const spaces=root.BallZPlaySpace;
let spaceSelect=null,spaceNote=null,spaceTest=null;
if(spaces){
 const row=n('div',null,'putt-play-space'),label=n('label','Play space');label.htmlFor='golfPlaySpace';
 spaceSelect=n('select');spaceSelect.id='golfPlaySpace';spaceSelect.setAttribute('aria-label','Play space');
 for(const [key,info] of Object.entries(spaces.modes)){
  const opt=n('option',info.name);opt.value=key;spaceSelect.append(opt);
 }
 row.append(label,spaceSelect);
 spaceNote=n('p',null,'putt-space-note');spaceNote.id='golfPlaySpaceNote';spaceNote.hidden=true;
 spaceSelect.setAttribute('aria-describedby',spaceNote.id);
 const holder=n('div',null,'putt-space-wrap');holder.append(row,spaceNote);setup.before(holder);
 const rollLabel=floor.querySelector('span');if(rollLabel)rollLabel.replaceChildren(n('strong','Try roll putting'),n('small','Test only · records not saved'));
 holder.append(floor);
 spaceTest=n('button','Roll Lab','quiet putt-roll-test');spaceTest.type='button';spaceTest.id='golfSpaceLab';
 spaceTest.addEventListener('click',()=>{location.href='/roll-lab'});options.append(spaceTest);
 floor.hidden=true;$g('RollOpt').checked=false;
 spaceSelect.addEventListener('change',()=>{spaces.set(spaceSelect.value);if(setup.value==='1')$g('RollOpt').checked=spaces.profile().input==='roll';spaceRefresh()});
 $g('RollOpt').addEventListener('change',spaceRefresh);
 spaces.subscribe(spaceRefresh);
}
function spaceRefresh(){
 if(!spaces||!spaceSelect)return;
 const m=spaces.get(),info=spaces.profile(),practice=setup.value==='1';
 spaceSelect.value=m;
 spaceNote.hidden=!practice&&info.input==='handheld';
 spaceNote.textContent=practice?(info.input==='roll'?info.description+' · aim, then roll when enabled.':'Handheld putting.'):'Roll testing is available in Practice.';
 spaceTest.hidden=info.input==='handheld';
 floor.hidden=!practice||info.input==='handheld';
 if(floor.hidden)$g('RollOpt').checked=false;
}
const wide=$g('Wide');if(wide)options.append(wide.closest('label'));
form.append(options);
// Passport remains folded by default; use the active profile and label device-only scores.
const passport=n('details',null,'putt-passport'),passportTitle=n('summary','Clover Hills passport'),passportNote=n('p','Choose a hole to practice.'),passportGrid=n('div',null,'putt-passport-grid');
const passportFocus=n('div',null,'putt-passport-focus');
const passportMap=n('canvas');passportMap.width=256;passportMap.height=168;passportMap.setAttribute('aria-hidden','true');
const passportName=n('strong','');passportFocus.append(passportMap,passportName);passportFocus.hidden=true;
passport.append(passportTitle,passportNote,passportGrid,passportFocus);
passport.hidden=true;form.append(passport);passport.addEventListener('toggle',()=>{if(passport.open)passportDraw()});
const guide=form.querySelector('.golf-instructions'),tips=n('details',null,'putt-how');
tips.append(n('summary','How to play'));tips.append(guide);form.append(tips);
const mode=n('div',null,'putt-mode');mode.setAttribute('role','status');mode.id='golfInputMode';
$g('Bottom').prepend(mode);
const hint=n('span',null,'putt-phase-hint');$g('Prompt').before(hint);
const power=$g('Power'),aim=$g('Aim');
const result=$g('HoleResult'),scorecard=$g('Scorecard'),summary=n('section',null,'putt-summary');
scorecard.before(summary);
const retry=button('Try again',()=>{if(golfLength===1&&golfState==='hole'&&golfAllowed()){if(compareReady())compareLast();else golfReplay()}},'quiet putt-retry-btn');
retry.hidden=true;result.append(retry);
const compareButton=button('Retry last shot',()=>compareLast(),'quiet putt-compare-btn');
compareButton.hidden=true;$g('Prompt').closest('.golf-command').append(compareButton);
let shot=null,ghost=null,continuation=null;
const routes=new Set();
function snap(b){return {x:b.x,y:b.y,h:b.h,vx:b.vx,vy:b.vy,loopT:b.loopT,looped:b.looped,banks:b.banks,routeFeature:b.routeFeature,upper:b.upper,station:b.station,fall:b.fall?{...b.fall}:null,_ride:b._ride?{...b._ride}:null,_lip:b._lip?{...b._lip}:null,clock:b.clock};}
function start(){continuation=null;shot=ghost=null;routes.clear();summary.replaceChildren()}
function newHole(){shot=ghost=null;routes.clear();retry.hidden=true;compareButton.hidden=true;result.dataset.finale='false';result.dataset.medal='';result.querySelector('span').textContent='In the cup';for(const spark of result.querySelectorAll('.putt-spark'))spark.remove()}
function launch(){if(typeof golfRegion==='undefined'||golfRegion!==0||golfLength!==1){shot=null;return}shot={course:golfCourse,angle:golfAim,power:golfPower,origin:golfPrev?{...golfPrev}:null,before:golfShots-1,routesBefore:[...routes],elapsed:0,frames:[{t:0,b:snap(golfBall)}],result:null};}
function compareReady(){return typeof golfPracticeRestore==='function'&&typeof golfRegion!=='undefined'&&golfRegion===0&&golfLength===1&&golfAllowed()&&['aim','hole'].includes(golfState)&&shot?.course===golfCourse&&shot.origin&&['hole','stop','water'].includes(shot.result)&&shot.frames.length>1}
function compareLast(){
 if(!compareReady())return;
 const record=shot,previous=ghost;
 // Restore a read-only saved origin and the pre-shot score. No live solver is run.
 ghost=record;shot=null;
 if(!golfPracticeRestore(record)){shot=record;ghost=previous;return;}
 routes.clear();for(const r of record.routesBefore)routes.add(r);
 result.dataset.medal='';result.dataset.finale='false';
 for(const spark of result.querySelectorAll('.putt-spark'))spark.remove();
 render();
}
function isComparing(){return !!ghost&&ghost.course===golfCourse&&golfLength===1&&['aim','power','floor'].includes(golfState)&&golfShots===ghost.before}
function ghostView(){return isComparing()?root.PuttCamera?.ghostPoints(ghost):undefined;}

function sample(now,res,dt){
 if(['hole','stop'].includes(res)&&(golfCourse.clover||golfCourse.surface)){
   if(golfBall.routeFeature)routes.add(golfBall.routeFeature);
   if(golfBall.looped)routes.add('Loop cleared');
 }
 if(!shot||shot.course!==golfCourse)return;
 const t=shot.elapsed+=Math.max(0,dt*1000),last=shot.frames.at(-1);
 // At most 30 captured frames per second, plus the exact final state. Bound memory.
 if(t-last.t>=30||['hole','stop','water'].includes(res)){
   if(shot.frames.length>=1500)shot.frames.splice(1,shot.frames.length-1000);
   shot.frames.push({t,b:snap(golfBall)});shot.result=res;
   if(['hole','stop','water'].includes(res))ghost=null;
 }
}
function holed(){
 const ace=golfShots===1,delta=golfShots-golfCourse.par;
 result.dataset.medal=ace?'ace':delta<=-2?'eagle':delta===-1?'birdie':'standard';
 const range=golfPrev?(golfCourse.surface?.distance(golfPrev)??G.dist(golfPrev,golfCourse.cup)):0;
 const finale=(typeof golfHoleIndex!=='undefined'?golfOffset+golfHoleIndex:golfCourse.clover-1)===17,route=routes.has('Pipe shortcut')?'Pipe shortcut':routes.has('Wishing well')?'Wishing well':routes.has('Pond jump')?'Pond jump':routes.has('Loop cleared')?'Loop cleared':null;
 result.dataset.finale=String(finale);retry.hidden=golfLength!==1;retry.textContent=compareReady()?'Retry this shot':'Try again';
 const feats=[route,routes.has('Upper green drop')&&!route&&'Upper green drop',golfBall.looped&&!route&&'Loop finish',golfBall.banks&&'Bank shot',golfBall.lipDrop&&'Rim roll-in',range>=300&&'Long putt'].filter(Boolean);
 const score=golfResults.reduce((total,h)=>total+h.strokes-h.par,0);
 const roundContext=golfLength>1?(golfResults.length+'/'+golfLength+' complete · '+(score===0?'Even par':Math.abs(score)+(score<0?' under':' over'))):'';
 const achievement=finale&&golfLength>1?'Final hole complete':feats.slice(0,1).join(' · ')||'In the cup';
 result.querySelector('span').textContent=[achievement,roundContext].filter(Boolean).join(' · ');
 const entry=golfResults.at(-1);if(entry)Object.assign(entry,{range,bank:!!golfBall.banks,route:route||'',holeRoutes:[...routes]});
 if(ace&&!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
  for(let i=0;i<14;i++){const p=n('i',null,'putt-spark');p.setAttribute('aria-hidden','true');const a=i*2.4,r=12+i%16;p.style.setProperty('--dx',Math.cos(a)*r+'vmin');p.style.setProperty('--dy',Math.sin(a)*r+'vmin');p.style.background=['#ffda69','#fff','#bcff78'][i%3];result.append(p);setTimeout(()=>p.remove(),1750);}
 }
}
function scoreSign(d){return d===0?'E':d>0?'+'+d:'−'+Math.abs(d);}
function fullScorecard(){
 // Use only actually completed holes; ending early never prints a made-up score.
 scorecard.replaceChildren();scorecard.dataset.clubcard='true';$g('Finish').dataset.clubcard='true';
 for(const start of [0,9]){
  const holes=golfResults.slice(start,start+9);
  if(!holes.length)continue;
  const name=start+golfOffset===0?'Front nine':'Back nine',section=n('section',null,'putt-nine-card');
  const strokes=holes.reduce((sum,h)=>sum+h.strokes,0),par=holes.reduce((sum,h)=>sum+h.par,0);
  section.append(n('h3',name+(holes.length<9?' · '+holes.length+'/9':'')));
  const table=n('table');table.setAttribute('aria-label',name+' scorecard');
  const head=n('thead'),header=n('tr');
  for(const label of ['Hole','Par','Score','+/−']){const cell=n('th',label);cell.setAttribute('scope','col');header.append(cell);}
  head.append(header);table.append(head);
  const body=n('tbody');
  for(const [i,h] of holes.entries()){
   const row=n('tr'),d=h.strokes-h.par;
   row.dataset.score=h.strokes===1?'ace':d<0?'under':d>0?'over':'even';
   const name=n('th');name.setAttribute('scope','row');name.append(n('small',String(golfOffset+start+i+1).padStart(2,'0')),n('span',h.name));
   const score=n('td');score.append(n('strong',String(h.strokes)));
   row.append(name,n('td',String(h.par)),score,n('td',scoreSign(d)));body.append(row);
  }
  table.append(body);
  const foot=n('tfoot'),subtotal=n('tr'),label=n('th','Total');label.setAttribute('scope','row');
  subtotal.append(label,n('td',String(par)),n('td',String(strokes)),n('td',scoreSign(strokes-par)));foot.append(subtotal);table.append(foot);
  section.append(table);scorecard.append(section);
 }
}
function finish(early,delta){
 continuation=null;summary.replaceChildren();scorecard.dataset.clubcard='false';$g('Finish').dataset.clubcard='false';
 $g('Replay').textContent=golfPhysical?'Play again · blue tap':'Play again';$g('SetupBtn').textContent=golfPhysical?'Game setup · red tap':'Game setup';
 if(!golfResults.length)return;
 const score=golfResults.reduce((v,h)=>v+h.strokes,0),aces=golfResults.filter(h=>h.strokes===1).length,banks=golfResults.filter(h=>h.bank).length;
 const clover=golfCourse?.theme==='meadow'&&(golfCourse.clover||golfCourse.surface);
 const tricks=golfResults.filter(h=>h.route).length;
 const stats=n('div',null,'putt-round-stats');
 for(const [label,value] of [['Strokes',score],['Aces',aces],clover?['Trick routes',tricks]:['Bank finishes',banks]]){
  const item=n('div');item.append(n('small',label),n('strong',String(value)));stats.append(item);
 }
 summary.append(stats);$g('FinishScore').textContent=delta===0?'Even par':Math.abs(delta)+(delta<0?' under par':' over par');
 const detail=$g('FinishDetail');detail.textContent=(detail.textContent||'').replace(/ · (Even par|\+\d+ over par|\d+ under par)$/,'');
 if(typeof golfPracticeAssisted!=='undefined'&&golfPracticeAssisted)detail.textContent+=(typeof golfRoundAssisted!=='undefined'&&golfRoundAssisted?' · Experimental roll (records not saved)':' · Practice retry (records not saved)');
 scorecard.querySelectorAll(':scope > div').forEach((row,i)=>{
  const h=golfResults[i],d=h.strokes-h.par;row.dataset.score=h.strokes===1?'ace':d<0?'under':d>0?'over':'even';
  const out=row.lastElementChild;out.textContent=h.strokes+' / '+h.par+' · '+(d===0?'E':(d>0?'+':'')+d);
 });
 if(golfLength===9||golfLength===18){
  fullScorecard();
  if(!early&&golfResults.length===18)$g('FinishTitle').textContent=(root.BallZTour?.worlds?.[golfRegion]?.name||'Clover Hills')+' complete!';
 }
 const actions=n('div',null,'putt-summary-actions');
 if(!early&&(golfRoute==='9'||golfLength===1&&golfOffset<17)){
  const back=golfRoute==='9';
  continuation=()=>{
   if(golfState!=='finished')return false;
   if(golfPhysical&&!golfConnected){golfReset();return false;}
   if(back)setup.value='back';else{$g('Practice').value=String(golfOffset+1);setup.value='1';}
   golfStart(golfPhysical,null,typeof golfSeated!=='undefined'&&golfSeated?{style:'twist',space:'seated'}:typeof golfHybrid==='function'&&golfHybrid()?{style:golfRollStyle}:typeof golfSpaceMode!=='undefined'&&golfSpaceMode?{style:golfRollStyle,space:golfSpaceMode}:null);return true;
  };
  actions.append(button((back?'Play back 9':'Practice next hole')+(golfPhysical?' · green groove':''),()=>continuation?.(),'primary'));
 }
 if(actions.childElementCount)summary.append(actions);
}
function reset(){continuation=null;shot=ghost=null;compareButton.hidden=true;summary.replaceChildren();lobby()}
function passportDraw(){
 if(typeof golfRegion==='undefined'||typeof BallZInternet==='undefined')return;
 const scores=BallZInternet.safeGet('ballz-golf-best')||{},difficulty=$g('Difficulty').value||'club',select=$g('Practice');
 const profile=root.BallZPuttProfile?.progress?.(golfRegion,difficulty,setup.value,Number(select.value)||0);
 const next=profile?.next;
 passportNote.textContent=profile?profile.scope+' · '+profile.total+'/90 holes played. '+(next===-1?'Course complete.':'Next unplayed: hole '+(next+1)+'.')+' Choose a hole to practice.':'Choose a hole to practice. Device best strokes are shown below.';
 passportGrid.replaceChildren();passportFocus.hidden=true;
 for(let i=0;i<18;i++){
  const device=scores[golfHoleKey(i,difficulty)],h=profile?.holes[i],value=profile?h.best:device,name=select.options?.[i]?.textContent||'Hole '+(i+1);
  const known=h?.played||(!profile&&Number.isFinite(value)),deviceOnly=profile&&value==null&&Number.isFinite(device);
  const b=button(String(i+1),()=>{
   if(golfState!=='lobby')return;
   // A passport selection should not silently replace a saved round.
   const saved=$g('ResumeRound').hidden===false;
   setup.value='1';select.value=String(i);if(saved)passport.open=false;golfBestLabel();
   if(saved){const play=$g(golfConnected?'StartBall':'StartDemo');if(!play.hidden&&!play.disabled)play.focus?.();return;}
   if(golfConnected||!$g('StartDemo').hidden)golfRequestStart(golfConnected);
  });
  b.dataset.passportHole=String(i);b.dataset.score=value===1||value==null&&h?.aced?'ace':known?'played':'new';
  if(profile&&i===next)b.dataset.suggested='true';
  const personal=value===1?'Ace':Number.isFinite(value)?String(value):h?.aced?'Aced':deviceOnly?'Device '+device:known?'Played':'—';
  const status=(Number.isFinite(value)?(profile?'personal best ':'device best ')+value+' stroke'+(value===1?'':'s'):known?(profile?'played, individual score not recorded':'played'):'not played')+(deviceOnly?', device best '+device+' (not a personal record)':'')+(h?.aced&&value!==1?', aced previously':'')+(i===next?', suggested next hole':'');
  b.setAttribute('aria-label',name+', '+status+', practice');
  b.setAttribute('title',name+' · '+status);b.append(n('small',personal));passportGrid.append(b);
  const preview=()=>{const c=root.BallZTour?.hole(golfRegion,i,difficulty);if(!c)return;passportFocus.hidden=false;passportName.textContent='Hole '+(i+1)+' · '+c.name+' · Par '+c.par;
   if(root.BallZGolfWorld?.mini&&root.BallZGolf?.newBall)root.BallZGolfWorld.mini(passportMap,c,root.BallZGolf.newBall(c),0,{});};
  b.addEventListener('focus',preview);b.addEventListener('pointerenter',preview);
 }
}
function lobby(){
 spaceRefresh();
 for(const b of roundChoices.children)b.setAttribute('aria-pressed',String(b.dataset.route===setup.value));
 passport.hidden=typeof golfRegion==='undefined';
 if(!passport.hidden){
  const profile=root.BallZPuttProfile?.progress?.(golfRegion,$g('Difficulty').value||'club',setup.value,Number($g('Practice').value)||0);
  passportTitle.textContent=(root.BallZTour?.worlds?.[golfRegion]?.name||'Clover Hills')+' passport'+(profile?' · '+profile.played+'/18':'');
 }
 if(!passport.hidden&&passport.open)passportDraw();
}
function controls(){
 power.style.setProperty('--putt-power',((golfPower-4)/96*100)+'%');
 aim.style.setProperty('--putt-angle',((golfAim*180/Math.PI+180)/360*100)+'%');
}
function render(){
 const stage=$g('Play'),physical=golfPhysical,paused=golfPause||!!golfMenuMode;
 const modeParent=golfPause&&!golfMenuMode&&stage.dataset.inspect==='false'?$g('Bottom').querySelector('.golf-command'):$g('Bottom');
 if(modeParent&&mode.parentElement!==modeParent)modeParent.prepend(mode);
 mode.dataset.mode=physical?(golfConnected?'ball':'lost'):'manual';
 const text=physical?(golfConnected?'Ball2 active':'Ball2 disconnected'):'Manual controls';
 if(mode.textContent!==text)mode.textContent=text;
 mode.hidden=(!physical&&!paused)||golfState==='rolling'&&!paused||golfState==='hole';
 $g('Next').disabled=paused||typeof golfDialSettling!=='undefined'&&golfDialSettling||typeof golfTilt==='function'&&(golfTilt()||typeof golfToss!=='undefined'&&golfToss)&&golfSpaceRetrieve;retry.disabled=paused;compareButton.hidden=paused||golfState!=='aim'||!compareReady();compareButton.disabled=paused;stage.dataset.comparing=String(isComparing());
 hint.textContent=golfState==='power'?'Aim locked':golfState==='aim'?'Line up':golfState==='floor'?(typeof golfTilt==='function'&&golfTilt()?'Tilt & roll':'Floor roll'):'';
 hint.hidden=!hint.textContent||paused;
 controls();
}
root.PuttExperience={start,newHole,launch,sample,holed,finish,reset,lobby,controls,render,ghostView,continueRound:()=>continuation?.(),checkpointRoutes:()=>[...routes],restoreRoutes:list=>{routes.clear();for(const route of list||[])routes.add(route)},get comparing(){return isComparing()}};
lobby();
})(globalThis);

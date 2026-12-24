/* The 2-Ball lobby, the shared remote, and leaving a two-ball session. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const shell=fs.readFileSync('dist/console-shell/console.js','utf8');
const between=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i,a);return s.slice(i,j);};
{
 // Lobby lifetime: opens on two ready balls, survives a dropout, closes on leave.
 let state={ready:false,primary:{phase:'ready',ready:true},secondary:{id:null,busy:false}},timer=null;const selected=[];
 const el=()=>({dataset:{},hidden:true,setAttribute(){},querySelector:()=>null});
 const golf={id:'golf'},trivia={id:'trivia-duel',duo:true};
 const ctx=vm.createContext({duo:false,soloChoice:null,duoTimer:0,current:golf,duoEntries:[trivia],soloEntries:[golf],launcher:el(),duoLabel:el(),duoBadge:el(),duoBar:el(),shelf:el(),
  panel:{open:true,dataset:{panel:'multiplayer'},close(){this.open=false;}},home:{hidden:false},tone(){},paintDuo(){},select:e=>{ctx.current=e;selected.push(e.id);},
  window:{BallZMultiplayer:{snapshot:()=>state}},document:{addEventListener(){}},setTimeout:fn=>{timer=fn;return 1;},clearTimeout(){timer=null;}});
 vm.runInContext(between(shell,'  function setDuo(',"  document.addEventListener('ballz:multiplayer',syncDuo)"),ctx);
 ctx.syncDuo();assert.equal(ctx.duo,false);
 state={...state,ready:true,secondary:{id:'b',busy:false}};ctx.syncDuo();
 assert.equal(ctx.duo,true);assert.equal(ctx.panel.open,false,'linking closes the panel onto the lobby');assert.deepEqual(selected,['trivia-duel']);
 state={...state,ready:false};ctx.syncDuo();assert.equal(ctx.duo,true,'a short dropout keeps the lobby');
 state={...state,ready:true};timer();assert.equal(ctx.duo,true);
 state={...state,ready:false};ctx.syncDuo();timer();assert.equal(ctx.duo,false,'a lasting loss returns to the normal lobby');assert.equal(ctx.current,golf);
 state={...state,ready:true};ctx.syncDuo();state={...state,ready:false,secondary:{id:null}};ctx.syncDuo();assert.equal(ctx.duo,false,'disconnecting ball 2 leaves at once');
}
{
 // Solo games cannot start while two balls own the console.
 const launches=[],ctx=vm.createContext({duo:true,retiredIds:new Set(),$:()=>({}),current:{id:'trivia-duel',duo:true},panel:{open:false},window:{BallZDevDemo:false},entryHasSaved:()=>false,entryAction(){},tone(){},go:id=>launches.push(id)});
 vm.runInContext(between(shell,'  function launch(',"  play.addEventListener('click',launch)"),ctx);
 ctx.launch({entry:{id:'golf'},skipQuickDemo:true});assert.deepEqual(launches,[]);
 ctx.launch({skipQuickDemo:true});assert.deepEqual(launches,['trivia-duel']);
}
{
 // Exactly one ball feeds the menus.
 const src=fs.readFileSync('dist/console-controls/menu-controls.js','utf8'),fed=[];let seat=0;
 const ctx=vm.createContext({onMotion(){},accel:'one',gyro:0,invRotate:()=>0,now:()=>0,sync(){},mouse(){throw Error('fault');},phase:'x',calDone:false,onMenu:()=>false,
  session:{listening:true,push:a=>fed.push(a),resetPipeline(){}},window:{BallZMultiplayer:{remoteSeat:()=>seat}}});
 vm.runInContext(between(src,' const originalMotion=onMotion;'," let lastInstructionKey=''"),ctx);
 ctx.onMotion(0,.001);assert.deepEqual(fed,['one']);seat=1;ctx.onMotion(0,.001);assert.deepEqual(fed,['one']);ctx.window.BallZMenuGuest('two',0,.001,0);assert.deepEqual(fed,['one','two']);
 const ui=fs.readFileSync('dist/trivia/trivia-ui.js','utf8');
 assert(ui.includes('if(remoteSeat()===1)window.BallZMenuGuest?.(a,g,dt,up)')&&ui.includes('if(i===remoteSeat())menuAction(action)'));
}
{
 // Player 1 leaving hands player 2's ball to the ordinary connection path.
 const engine=fs.readFileSync('dist/engine.js','utf8'),opened=[];let later;
 const ctx=vm.createContext({epoch:1,wanted:false,manualPause:false,pickerNeeded:true,retryCount:3,autoConnecting:false,disconnectBall(){ctx.epoch++;ctx.manualPause=true;},setPhase(){},startConnectionTrace(){},rememberBall(){},openDevice:d=>opened.push(d.id),setTimeout:fn=>{later=fn;}});
 vm.runInContext(between(engine,'function adoptBall(',"if($('changeBall'))"),ctx);
 assert.equal(ctx.adoptBall(null),false);
 ctx.adoptBall({id:'b',gatt:{}});assert.deepEqual(opened,[]);later();assert.deepEqual(opened,['b']);assert(ctx.wanted&&!ctx.manualPause);
 ctx.adoptBall({id:'c',gatt:{}});ctx.epoch++;later();assert.deepEqual(opened,['b'],'Cancel stops the handover');
}
console.log('2-Ball lobby lifetime, solo lockout, single remote holder and player 1 handover passed.');

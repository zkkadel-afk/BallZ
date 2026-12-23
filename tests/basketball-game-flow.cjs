/* Deterministic game/DOM fixture. Real Hoop Club physics and frame state,
   simulated controller callbacks and canvas. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const Physics=require('../dist/basketball/physics.js');
const source=fs.readFileSync('dist/basketball/game.js','utf8');
function harness({paired=false,store=new Map()}={}){
 let t=1000,raf=[],seq=0,home=0,mode='off',status='off',callbacks,controllerReady=paired,recovering=false;
 const events={},windowEvents={};
 const match=(n,s)=>{
  const m=/^([a-z]+)?(?:\.([\w-]+))?(?:\[([^\]]+)\])?$/i.exec(s.trim());
  if(!m)return false;
  return (!m[1]||n.tagName===m[1].toUpperCase())&&(!m[2]||n.className.split(/\s+/).includes(m[2]))&&(!m[3]||(m[3]==='hidden'?n.hidden:m[3].startsWith('data-')?Object.hasOwn(n.dataset,m[3].slice(5).replace(/-([a-z])/g,(_,x)=>x.toUpperCase())):false));
 };
 class Node{
  constructor(tagName='div'){
   this.tagName=tagName.toUpperCase();this.children=[];this.dataset={};this.style={};this.className='';this.hidden=false;this.disabled=false;this.attrs={};this.events={};this.parentElement=null;this._text='';
   this.classList={toggle:(k,v)=>{const c=new Set(this.className.split(/\s+/).filter(Boolean));if(v)c.add(k);else c.delete(k);this.className=[...c].join(' ')},add:k=>this.classList.toggle(k,true),remove:k=>this.classList.toggle(k,false),contains:k=>this.className.split(/\s+/).includes(k)};
  }
  get firstElementChild(){return this.children.find(c=>typeof c==='object')||null}
  get isConnected(){for(let a=this;a;a=a.parentElement)if(a===root)return true;return false}
  set textContent(v){this._text=String(v);this.replaceChildren()}get textContent(){return this._text+this.children.map(c=>typeof c==='string'?c:c.textContent).join('')}
  set innerHTML(html){this.replaceChildren();this._text='';const stack=[this];for(const token of html.match(/<[^>]*>|[^<]+/g)||[]){
   if(token.startsWith('</')){if(stack.length>1)stack.pop();continue}
   if(token.startsWith('<')){const tm=/^<([a-z][a-z0-9-]*)\b(.*?)\/?\s*>$/is.exec(token);if(!tm)continue;const n=new Node(tm[1]);const attrs=tm[2].matchAll(/([\w-]+)(?:="([^"]*)")?/g);for(const a of attrs){const k=a[1],v=a[2]??'';if(k==='id')n.id=v;else if(k==='class')n.className=v;else if(k==='hidden')n.hidden=true;else if(k==='disabled')n.disabled=true;else if(k.startsWith('data-'))n.dataset[k.slice(5).replace(/-([a-z])/g,(_,x)=>x.toUpperCase())]=v;else n.attrs[k]=v}stack.at(-1).append(n);if(!['INPUT','IMG','BR','HR','META','LINK'].includes(n.tagName))stack.push(n)
   }else stack.at(-1).append(token)
  }}
  append(...kids){for(const c of kids){if(typeof c==='object')c.parentElement=this;this.children.push(c)}}
  prepend(c){c.parentElement=this;this.children.unshift(c)}
  before(...kids){let p=this.parentElement,i=p.children.indexOf(this);for(const c of kids){c.parentElement=p;p.children.splice(i++,0,c)}}
  replaceChildren(...kids){for(const c of this.children)if(typeof c==='object')c.parentElement=null;this.children=[];this.append(...kids)}
  querySelectorAll(s){const r=[];function walk(n){for(const c of n.children)if(typeof c==='object'){if(match(c,s))r.push(c);walk(c)}}walk(this);return r}
  querySelector(s){if(s.includes(' ')){const [first,last]=s.split(' ');return this.querySelector(first)?.querySelector(last)||null}if(s.startsWith('#'))return byId(s.slice(1),this);return this.querySelectorAll(s)[0]||null}
  closest(s){for(let n=this;n;n=n.parentElement)if(match(n,s))return n;return null}
  getClientRects(){return this.closest('[hidden]')||!this.isConnected?[]:[{}]}
  setAttribute(k,v){this.attrs[k]=String(v)}
  focus(){this.events.focus?.()}
  scrollIntoView(){}
  addEventListener(k,fn){this.events[k]=fn}
  click(){if(!this.disabled)this.onclick?.()}
  getContext(){return {clearRect(){}}}
 }
 const root=new Node('section');root.id='basketball';
 function byId(id,n=root){if(n.id===id)return n;for(const c of n.children)if(typeof c==='object'){const result=byId(id,c);if(result)return result}return null}
 const document={hidden:false,getElementById:id=>byId(id),createElement:tag=>new Node(tag),addEventListener:(k,fn)=>{events[k]=fn}};
 const w={BallZBasketballPhysics:Physics,
  BallZBasketballControls:{create(c){callbacks=c;const out={activate(m){mode=m;return out},setReady(r){controllerReady=r;return out},sample(){},tick(){},snapshot(){return {recovering}},recenter(){return out}};return out}},
  BallZBasketballScene:{Scene:class{draw(){}}},BallZLivingBall:{liveAxis:()=>[1,0,0]},BallZMasterSound:{muted:true}};
 const context={document,window:w,navigator:{},console,localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},performance:{now:()=>t},requestAnimationFrame:fn=>{raf.push([++seq,fn]);return seq},cancelAnimationFrame:id=>{raf=raf.filter(x=>x[0]!==id)},showPage:()=>{home++;w.BallZBasketball.leave()},phase:paired?'ready':'off',calDone:paired};Object.assign(context,w);context.globalThis=context;
 vm.runInNewContext(source,context);
 const api=w.BallZBasketball;const get=id=>byId(id);
 const tick=(seconds)=>{for(let i=0;i<Math.ceil(seconds*60);i++){t+=1000/60;const q=raf;raf=[];for(const [,fn]of q)fn(t)}};
 const current=()=>root.querySelectorAll('button[data-bb-choice]').find(b=>b.attrs['aria-current']==='true'&&b.getClientRects().length);
 return {api,get,tick,current,store,phase(next){api.setReady(next)},event(a){callbacks.onAction(a)},motionReady(){callbacks.onReady({mode})},motionAim(v){callbacks.onAim(v)},motionFault(r){callbacks.onFault(r)},hold(v){recovering=v;callbacks.onDiagnostic({event:v?'hold':'recovered',cause:'stale'})},mode:()=>mode,home:()=>home};
}
{
 const h=harness();h.api.enter();assert.equal(h.api.state,'lobby');assert(!h.get('basketballLobby').hidden);h.event('menu');assert.equal(h.api.state,'lobby','undisplayed shake cannot leave basketball lobby');
 h.api.startDemo();assert.equal(h.api.state,'aim');assert(h.get('basketballLobby').hidden);assert.equal(h.get('bbMenuHint').textContent,'Esc');
 let score=0;
 for(const {distance:d,targetX} of Physics.SHOT_SPOTS){
  h.get('bbAimRange').oninput({target:{value:Math.round(Physics.idealAim(d,targetX)*100)}});
  h.get('bbConfirm').click();assert.equal(h.api.state,'power');
  h.tick((Physics.idealPower(d)-.15)*2.65/(2*.84));
  h.get('bbConfirm').click();assert.equal(h.api.state,'flight');
  h.tick(4.8);score+=d>=5.65?3:2;
  assert.equal(Number(h.get('bbScore').textContent),score);
  assert.equal(h.api.state,d===5.8?'finish':'aim');
 }
 assert.equal(h.store.get('ballz-hoop-best-v1'),'11');h.event('select');assert.equal(h.api.state,'aim','replay after round');
 h.event('menu');assert.equal(h.api.state,'paused');h.event('menu');assert.equal(h.api.state,'paused','undisplayed shake cannot resume basketball');h.event('select');assert.equal(h.api.state,'aim');
}
{
 const h=harness({paired:true});h.api.setReady(true);h.api.enter();assert.equal(h.current().id,'bbPlayBall');
 h.event('select');assert.equal(h.api.state,'aim');assert.equal(h.mode(),'aim');assert(h.get('bbConfirm').disabled);
 assert.equal(h.get('bbMenuHint').textContent,'Tap blue twice');h.event('select');assert.equal(h.api.state,'aim','cannot lock before physical grip');
 h.motionReady();h.event('select');assert.equal(h.api.state,'power');assert(h.get('bbConfirm').disabled);
 h.event('select');assert.equal(h.api.state,'power','cannot shoot before power arm');
 h.motionReady();h.event('reaim');assert.equal(h.api.state,'aim');assert.equal(Number(h.get('bbScore').textContent),0);assert(h.get('bbConfirm').disabled);
 h.motionReady();h.event('select');h.motionReady();h.tick(.72);h.event('select');assert.equal(h.api.state,'flight');
 h.motionFault('stale');assert.equal(h.api.state,'flight');h.tick(4);assert.equal(Number(h.get('bbScore').textContent),2);assert.equal(h.api.state,'aim');assert(h.api.diagnostics().events.some(e=>e.event==='deferred'&&e.cause==='stale'));
 h.phase(false);assert.equal(h.api.state,'paused');h.api.leave();h.api.enter();assert.equal(h.api.state,'lobby');
 assert(!h.get('bbResume').hidden);h.get('bbResume').click();assert.equal(h.api.state,'paused');assert(h.current().textContent.includes('Continue demo'),'resume never silently switches input');
}
console.log('Hoop Club full simulated frame flow: five-shot demo round, correct score and final three pointer, local best, replay; physical lock/power gate, pause and resume without a duplicate point, disconnected resume remains explicit.');

// Aim target visibly moves, physical mode cannot double launch, and local
// multiplayer handoff is resumed without silently skipping a driver.
{
 const h=harness();h.api.enter();h.get('bbParty').click();assert.equal(h.api.state,'party');assert.equal(h.get('bbOverlayTitle').textContent,'Who’s playing?');
 h.event('select');assert.equal(h.api.state,'aim');assert.equal(h.get('bbPlayer').textContent,'PLAYER 1 OF 2');
 const finishPlayer=()=>{
  for(const {distance:d,targetX} of Physics.SHOT_SPOTS){
   const bestAim=Physics.idealAim(d,targetX);
   if(targetX){assert.notEqual(h.get('bbAimHint').textContent,'On target!','varied court positions require aim');}
   h.get('bbAimRange').oninput({target:{value:Math.round(bestAim*100)}});assert.equal(h.get('bbAimHint').textContent,'On target!');
   h.get('bbConfirm').click();assert.equal(h.api.state,'power');
   h.tick((Physics.idealPower(d)-.15)*2.65/(2*.84));h.get('bbConfirm').click();h.tick(4.8);
  }
 };
 finishPlayer();assert.equal(h.api.state,'handoff');assert.equal(h.get('bbOverlayTitle').textContent,'Pass to Player 2');assert.equal(Number(h.get('bbScore').textContent),11);
 h.api.leave();h.api.enter();assert(h.api.hasSaved);h.api.resumeSaved();assert.equal(h.api.state,'handoff');
 h.event('select');assert.equal(h.api.state,'aim');assert.equal(h.get('bbPlayer').textContent,'PLAYER 2 OF 2');assert.equal(Number(h.get('bbScore').textContent),0);
 finishPlayer();assert.equal(h.api.state,'finish');assert.equal(h.get('bbOverlayTitle').textContent,'It’s a tie!');
 h.event('select');assert.equal(h.get('bbPlayer').textContent,'PLAYER 1 OF 2');
}
{
 const h=harness();h.api.enter();h.api.startDemo();h.get('bbConfirm').click();h.get('bbReaim').click();assert.equal(h.api.state,'aim');
 h.api.leave();h.api.enter();assert(h.api.hasSaved);h.get('bbDemo').click();assert.equal(h.api.state,'confirm');h.event('select');assert(h.api.hasSaved);assert.equal(h.api.state,'lobby');
}
console.log('Hoop Club angled targets, redo aim, safe new-game confirmation, two-player handoff, ties, resume and rematch verified.');

{
 const h=harness();h.api.enter();h.api.startDemo();
 h.get('bbConfirm').click();h.tick((Physics.idealPower(4.2)-.15)*2.65/(2*.84));h.get('bbConfirm').click();h.tick(4.8);
 assert.equal(h.get('bbAttempt').textContent,'SHOT 2 / 5');
 assert.equal(h.get('bbAimHint').textContent,'Aim right');assert(h.get('bbConfirm').disabled);h.get('bbConfirm').click();h.event('select');
 assert.equal(h.api.state,'aim');assert.equal(h.get('bbAttempt').textContent,'SHOT 2 / 5');assert.equal(Number(h.get('bbScore').textContent),2);
}
console.log('Outside-green aim cannot lock with either a click or select; attempt and score are unchanged.');

{
 const store=new Map();let h=harness({store});h.api.enter();h.api.startDemo();
 h.get('bbConfirm').click();h.tick((Physics.idealPower(4.2)-.15)*2.65/(2*.84));h.get('bbConfirm').click();h.tick(4.8);
 assert.equal(h.get('bbScore').textContent,'2');assert.equal(h.get('bbAttempt').textContent,'SHOT 2 / 5');
 // A browser reload after the second shot is released but before the rim.
 h.get('bbAimRange').oninput({target:{value:Math.round(Physics.idealAim(4.5,.56)*100)}});h.get('bbConfirm').click();h.tick(.8);h.get('bbConfirm').click();
 h=harness({store});assert(h.api.hasSaved);h.api.enter();h.api.resumeSaved();assert.equal(h.api.state,'aim');assert.equal(h.get('bbAttempt').textContent,'SHOT 2 / 5');assert.equal(h.get('bbScore').textContent,'2');
 // Commit a shot at the rim then reload before its animation finishes.
 h.get('bbAimRange').oninput({target:{value:Math.round(Physics.idealAim(4.5,.56)*100)}});h.get('bbConfirm').click();h.tick((Physics.idealPower(4.5)-.15)*2.65/(2*.84));h.get('bbConfirm').click();h.tick(1.65);assert.equal(h.get('bbScore').textContent,'4');
 h=harness({store});h.api.enter();h.api.resumeSaved();assert.equal(h.get('bbAttempt').textContent,'SHOT 3 / 5');assert.equal(h.get('bbScore').textContent,'4');
}
{
 const store=new Map();let h=harness({paired:true,store});h.api.setReady(true);h.api.enter();h.event('select');
 h=harness({store});h.api.enter();h.api.resumeSaved();assert.equal(h.api.state,'paused');assert(h.current().textContent.includes('Continue demo'),'durable physical save retains controller choice');
}
console.log('Hoop Club durable shot checkpoints: reload before rim repeats only the unscored shot; reload after a basket preserves points without duplication; disconnected physical recovery is explicit.');
{
 const store=new Map();let h=harness({store});h.api.enter();h.get('bbParty').click();
 h.event('right');h.event('right');h.event('right');h.event('select');assert.equal(h.get('bbPlayer').textContent,'PLAYER 1 OF 5');
 for(let player=1;player<=5;player++){
  assert.equal(h.get('bbPlayer').textContent,'PLAYER '+player+' OF 5');
  for(const {distance:d,targetX} of Physics.SHOT_SPOTS){
   h.get('bbAimRange').oninput({target:{value:Math.round(Physics.idealAim(d,targetX)*100)}});h.get('bbConfirm').click();
   h.tick((Physics.idealPower(d)-.15)*2.65/(2*.84));h.get('bbConfirm').click();h.tick(4.8);
  }
  if(player<5){
   assert.equal(h.api.state,'handoff');
   // A reload on the handoff must never skip a player or drop their score.
   h=harness({store});h.api.enter();h.api.resumeSaved();assert.equal(h.api.state,'handoff');assert.equal(h.get('bbOverlayTitle').textContent,'Pass to Player '+(player+1));h.event('select');
  }
 }
 assert.equal(h.api.state,'finish');assert.equal(h.get('bbOverlayTitle').textContent,'It’s a tie!');assert(!h.api.hasSaved);
 assert.equal(h.get('bbOverlayContent').querySelector('.bb-standings').children.length,5);
}
console.log('Five-player tournament and durable handoff reloads verified through every driver and shared first-place result.');

{
 const h=harness({paired:true});h.api.setReady(true);h.api.enter();h.event('select');h.motionReady();
 h.motionAim(.7);assert(h.get('bbConfirm').disabled);h.event('select');assert.equal(h.api.state,'aim');
 h.event('menu');assert.equal(h.api.state,'paused');h.event('select');assert.equal(h.api.state,'aim');
 assert(h.get('bbConfirm').disabled);h.motionReady();assert.equal(h.get('bbAimRange').value,'0');assert(!h.get('bbConfirm').disabled);
 h.event('select');assert.equal(h.api.state,'power');
}
console.log('Physical aim rejects off-target select and resets to the fresh grip on resume.');

{
 const h=harness({paired:true});h.api.setReady(true);h.api.enter();h.event('select');h.motionReady();h.event('select');h.motionReady();h.tick(.2);
 const cursor=h.get('bbPowerCursor').style.left;h.hold(true);h.tick(.6);assert.equal(h.get('bbPowerCursor').style.left,cursor);h.event('select');assert.equal(h.api.state,'power');
 h.hold(false);h.tick(.15);assert.notEqual(h.get('bbPowerCursor').style.left,cursor);
 h.event('select');assert.equal(h.api.state,'flight');h.phase(false);assert.equal(h.api.state,'flight');h.tick(5);assert.equal(h.api.state,'paused');assert(h.api.diagnostics().events.some(e=>e.event==='pause'&&e.cause==='connection'));
}
console.log('Hoop Club meter freezes and ignores shoot during hold; reconnect pause occurs only after the released shot finishes.');

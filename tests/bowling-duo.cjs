/* 2-Ball Bowling: two lanes that never share state, the second-ball feed,
   the 2-Ball lobby entry and the real page wiring on a small fake DOM. */
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const Physics=require('../dist/bowling/physics.js');
const Duo=require('../dist/bowling/duo.js');
const Second=require('../dist/console-controls/second-ball.js');
const html=fs.readFileSync('dist/index.html','utf8');

function fakeControls(){
 const calls=[];
 return {calls,message:'',state:'off',configure(m){calls.push('configure:'+m);return this;},startShot(){calls.push('start');this.state='dial';},stop(){calls.push('stop');this.state='off';},
  navigation(){calls.push('nav');this.state='navigation';},observeRecovery(){calls.push('observe');},connectionInterrupted(){calls.push('interrupted');},sample(){calls.push('sample');},health:()=>null};
}
// Rolls a lane's current shot to the end with the real physics.
function finish(lane,t0=0){let t=t0;for(let i=0;i<4000&&lane.state==='rolling';i++){t+=16;lane.step(.016,t);}assert.equal(lane.state,'result');lane.step(0,lane.wait+1);return lane.wait+1;}

{
 // Two lanes: one ball's shot never moves the other lane.
 const events=[];
 const hooks={sound:(l,k)=>events.push([l.index,k]),banner:(l,k)=>events.push([l.index,'banner',k])};
 const a=new Duo.DuoLane({index:0,Physics,controls:fakeControls(),frames:3,hooks}),b=new Duo.DuoLane({index:1,Physics,controls:fakeControls(),frames:3,hooks});
 a.start(false);b.start(false);
 assert.equal(a.state,'aim');assert.equal(b.state,'aim');
 assert.notEqual(a.lane,b.lane);assert.notEqual(a.match,b.match);assert.notEqual(a.lane.pins,b.lane.pins);
 assert(a.launch({angle:0,position:0,hook:0}));
 assert.equal(a.state,'rolling');assert.equal(b.state,'aim');
 finish(a);
 assert.equal(b.state,'aim','lane 2 still waits for its own ball');assert.equal(b.standing,10);assert.equal(b.total,0);
 assert(a.rolls[0][0]>0,'a straight roll knocks pins down');assert.equal(b.rolls[0].length,0);
 assert(events.every(e=>e[0]===0),'every sound and banner came from lane 1');
 // Both bowling at the same moment.
 assert(b.launch({angle:.01,position:-.1}));
 if(a.state==='aim')a.launch({angle:-.01,position:.1});
 for(let t=0,i=0;i<4000&&(a.state==='rolling'||b.state==='rolling');i++){t+=16;a.step(.016,t);b.step(.016,t);}
 assert(['result','aim','done'].includes(a.state)&&['result','aim','done'].includes(b.state));
 // Bumpers belong to one lane.
 const both=new Duo.DuoLane({index:1,Physics,frames:3,hooks:{}});both.start(false);a.reset(3).start(false);
 assert(a.toggleBumpers());assert.equal(a.bumpers,false);assert.equal(both.bumpers,true);
}
{
 // Whole games finish on their own, then the higher score wins.
 const lanes=[0,1].map(i=>new Duo.DuoLane({index:i,Physics,frames:3,hooks:{}}));
 lanes.forEach(l=>l.start(false));
 let guard=0;
 while(lanes.some(l=>l.state!=='done')&&guard++<60){
  for(const l of lanes){if(l.state!=='aim')continue;l.launch({angle:l.index?.03:0,position:0});finish(l);}
 }
 assert(lanes.every(l=>l.state==='done'&&l.finished));
 assert.equal(lanes[0].match.frameIndex,2);
 const w=Duo.winner(lanes);assert.equal(w,lanes[0].total===lanes[1].total?-1:lanes[0].total>lanes[1].total?0:1);
 assert.equal(Duo.winner([{total:90},{total:90}]),-1);assert.equal(Duo.winner([{total:80},{total:120}]),1);
}
{
 // Keyboard play: each lane steps Move, Aim, Bowl with its own keys.
 assert.deepEqual(Duo.keyFor('a'),{lane:0,action:'left'});assert.deepEqual(Duo.keyFor('s'),{lane:0,action:'lock'});
 assert.deepEqual(Duo.keyFor('ArrowRight'),{lane:1,action:'right'});assert.deepEqual(Duo.keyFor('Enter'),{lane:1,action:'lock'});
 assert.equal(Duo.keyFor('x'),null);
 const l=new Duo.DuoLane({index:1,Physics,frames:3,hooks:{}});l.start(false);
 l.nudge(1);assert(l.position>0);l.lock();assert.equal(l.stage,'aim');l.nudge(-1);assert(l.aim<0);l.lock();assert.equal(l.stage,'roll');
 assert.match(l.prompt.detail,/←/);l.lock();assert.equal(l.state,'rolling');
}
{
 // A ball lane: its controller arms, follows the ball's words and survives a lost signal.
 const c=fakeControls(),l=new Duo.DuoLane({index:0,Physics,controls:c,frames:3,hooks:{}});
 l.start(true);assert.deepEqual(c.calls.slice(-2),['configure:sport','start']);assert.notEqual(l.prompt.title,'Blue on top','no blue-on-top screen');
 l.status('Slide left or right · tap green');assert.equal(l.prompt.title,'Move');assert.equal(l.prompt.gesture,'tap-sides');
 l.status('Swing the arrow · tap green to lock');assert.equal(l.prompt.title,'Aim');assert.equal(l.prompt.gesture,'tap-sides');
 l.nudge(1);assert.equal(l.position,0,'keys never steer a ball lane');
 c.health=()=>'stale';l.health(5000);assert(l.lost);assert.equal(l.prompt.title,'Hold still');
 const starts=c.calls.filter(x=>x==='start').length;l.sample([0,9.8,0],[0,0,0],[1,0,0,0],.00125);
 assert.equal(c.calls.filter(x=>x==='start').length,starts+1,'the returning signal starts the aim over');assert(!l.lost);
 l.setOffline(true);assert.equal(c.calls.at(-1),'stop');const n=c.calls.length;l.sample([0,9.8,0],[0,0,0],[1,0,0,0],.00125);assert.equal(c.calls.length,n,'an offline lane ignores stray packets');
 l.setOffline(false);assert.equal(c.calls.at(-1),'start');
 assert(l.launch({angle:0,position:0,hook:0,straight:1}));l.straightened({degrees:20,hook:.3,straight:.4,path:[[0,0]]});assert.equal(l.prompt.title,'Curved right!');
}
{
 // Ball 2's pose: the same filter as ball 1, level from the first sample.
 const o=new Second.Orientation(),a=[3,8,4].map(x=>x*9.81/Math.hypot(3,8,4));
 o.push(a,[0,0,0],1/800);
 const up=Second.upInBody(o.q),u=a.map(x=>x/9.81);
 up.forEach((v,i)=>assert(Math.abs(v-u[i])<1e-3));
 for(let i=0;i<800;i++)o.push([0,9.81,0],[0,0,0],1/800);
 assert(Math.abs(Second.upInBody(o.q)[1]-1)<.05,'gravity pulls the pose level');
 const before=o.q.slice();for(let i=0;i<400;i++)o.push([0,9.81,0],[0,Math.PI,0],1/800);
 assert(Math.abs(Second.upInBody(o.q)[1]-1)<.02,'a heading turn keeps blue up');assert(o.q.some((v,i)=>Math.abs(v-before[i])>.1));
 // The feed hands subscribers (a, g, dt, q) and survives a broken listener.
 const doc={addEventListener(){}},got=[];
 const feed=Second.mount({document:doc,BallZMultiplayer:{snapshot:()=>({ready:true,secondary:{id:'b',ready:true}}),mountGuest:p=>got.push(['mount',p])}});
 const off=feed.subscribe((a2,g,dt,q)=>got.push([a2,dt,q.length]));feed.subscribe(()=>{throw Error('boom');});
 const warn=console.warn;console.warn=()=>{};feed.emit([0,9.81,0],[0,0,0],.00125,[0,1,0]);
 assert.deepEqual(got[0],[[0,9.81,0],.00125,4]);assert.equal(feed.ready,true);off();feed.emit([0,9.81,0],[0,0,0],.00125,[0,1,0]);console.warn=warn;
 assert.equal(got.length,1);feed.mountGuest('slot');assert.deepEqual(got[1],['mount','slot']);
 const ui=fs.readFileSync('dist/trivia/trivia-ui.js','utf8');
 assert(ui.includes('window.BallZSecondBall?.emit(a,g,dt,up)'),'the 2-Ball link feeds the shared second ball');
}
{
 // Page contract: Bowling leads the 2-Ball lobby, the route loads with Bowling's files.
 assert.match(html,/data-page="bowling"[^>]*data-multiplayer="true" data-multi-page="bowling-duo"/);
 assert.match(html,/<section id="bowling-duo" class="page" hidden aria-label="2-Ball Bowling"><\/section>/);
 const tpl=[...html.matchAll(/<template data-bz-game="bowling">([\s\S]*?)<\/template>/g)].map(m=>m[1]).join('');
 assert(tpl.indexOf('bowling/game.js')<tpl.indexOf('bowling/duo.js'),'duo.js after Bowling\'s own files');assert(tpl.includes('bowling/duo.css?v='));
 assert(html.indexOf('console-controls/platform.js')<html.indexOf('console-shell/bowling-duo-route.js'));
 assert(html.includes('console-controls/second-ball.js?v='));
 const cards=[...html.matchAll(/<button class="game-card" data-page="([^"]+)"[^>]*data-multiplayer="true"/g)].map(m=>m[1]);
 assert.equal(cards[0],'bowling','Bowling is the first 2-Ball game');assert(cards.includes('trivia'));
 const loader=require('../dist/console-shell/game-loader.js');assert.equal(loader.groupFor('bowling-duo'),'bowling');
 // Route stub forwards the lifecycle with ball 1's (a, g, dt, q).
 const adapters={},seen=[];
 vm.runInNewContext(fs.readFileSync('dist/console-shell/bowling-duo-route.js','utf8'),{window:{BallZPlatform:{has:id=>!!adapters[id],register:(id,a)=>{adapters[id]=a;}},get BallZBowlingDuo(){return {phase:v=>seen.push(['phase',v]),enter:p=>seen.push(['enter',p]),sample:(...a)=>seen.push(['sample',...a])};}}});
 adapters['bowling-duo'].phase(1);adapters['bowling-duo'].enter('home');adapters['bowling-duo'].sample('a','g','dt','q');
 assert.deepEqual(seen,[['phase',true],['phase',true],['enter','home'],['sample','a','g','dt','q']]);
 // The bowling scene can draw another ball's pose instead of ball 1's.
 const scene=fs.readFileSync('dist/bowling/scene.js','utf8');assert(scene.includes("hasOwnProperty.call(state,'liveAxis')"));
}

/* The real page wiring, on a fake DOM just big enough for duo.js. */
class Node{
 constructor(tag,doc){this.tagName=tag.toUpperCase();this.localName=tag;this.ownerDocument=doc;this.children=[];this.parentNode=null;this.attrs={};this.dataset={};this._text='';this.hidden=false;this.listeners={};this.style={setProperty(){}};
  const self=this;this.classList={add:c=>self._cls().add(c)&&self._sync(),remove:c=>{const s=self._cls();s.delete(c);self._sync(s);},toggle:(c,on)=>{const s=self._cls();if(on===undefined?!s.has(c):on)s.add(c);else s.delete(c);self._sync(s);},contains:c=>self._cls().has(c)};}
 _cls(){return new Set((this.attrs.class||'').split(/\s+/).filter(Boolean));}
 _sync(s=this._cls()){this.attrs.class=[...s].join(' ');}
 get className(){return this.attrs.class||'';}set className(v){this.attrs.class=v;}
 get id(){return this.attrs.id||'';}
 setAttribute(k,v){v=String(v);if(k.startsWith('data-'))this.dataset[k.slice(5).replace(/-(.)/g,(_,c)=>c.toUpperCase())]=v;else if(k==='hidden')this.hidden=true;else this.attrs[k]=v;}
 getAttribute(k){if(k.startsWith('data-'))return this.dataset[k.slice(5).replace(/-(.)/g,(_,c)=>c.toUpperCase())]??null;return this.attrs[k]??null;}
 removeAttribute(k){delete this.attrs[k];}
 append(...nodes){for(const n of nodes){if(typeof n==='string'){const t=new Node('#text',this.ownerDocument);t._text=n;t.parentNode=this;this.children.push(t);continue;}n.parentNode?.children.splice(n.parentNode.children.indexOf(n),1);n.parentNode=this;this.children.push(n);}}
 before(n){const p=this.parentNode,i=p.children.indexOf(this);n.parentNode=p;p.children.splice(i,0,n);}
 replaceChildren(...n){this.children=[];this.append(...n);}
 get childElementCount(){return this.children.filter(c=>c.tagName!=='#TEXT').length;}
 get lastChild(){return this.children.at(-1)||null;}
 get firstChild(){return this.children[0]||null;}
 get isConnected(){let n=this;while(n.parentNode)n=n.parentNode;return n===this.ownerDocument.body;}
 get textContent(){return this.tagName==='#TEXT'?this._text:this._text+this.children.map(c=>c.textContent).join('');}
 set textContent(v){this.children=[];this._text=String(v);}
 set innerHTML(src){this.children=[];this._text='';parse(src,this);}
 get offsetWidth(){return 100;}
 getClientRects(){let n=this;while(n){if(n.hidden)return [];n=n.parentNode;}return [1];}
 getContext(){return null;}
 get clientWidth(){return 800;}get clientHeight(){return 900;}
 focus(){}
 addEventListener(t,fn){(this.listeners[t] ||=[]).push(fn);}
 removeEventListener(){}
 dispatch(t,e={}){const ev={target:this,preventDefault(){},...e};let n=this;while(n){for(const fn of n.listeners[t]||[])fn(ev);n=n.parentNode;}}
 click(){this.dispatch('click');}
 matches(sel){return match(this,sel);}
 closest(sel){let n=this;while(n&&n.tagName!=='#TEXT'){if(match(n,sel))return n;n=n.parentNode;}return null;}
 querySelectorAll(sel){const out=[];const walk=n=>{for(const c of n.children){if(c.tagName==='#TEXT')continue;if(sel.split(',').some(s=>match(c,s.trim())))out.push(c);walk(c);}};walk(this);return out;}
 querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
}
function match(n,sel){
 const m=sel.match(/^([a-z0-9]*)((?:\.[\w-]+)*)((?:\[[^\]]+\])*)$/i);if(!m)return false;
 if(m[1]&&n.localName!==m[1].toLowerCase())return false;
 const cls=n._cls();for(const c of m[2].split('.').filter(Boolean))if(!cls.has(c))return false;
 for(const a of m[3].match(/\[[^\]]+\]/g)||[]){const [,k,v]=a.match(/^\[([\w-]+)(?:=["']?([^"'\]]*)["']?)?\]$/);const got=n.getAttribute(k);if(got===null||v!==undefined&&got!==v)return false;}
 return true;
}
function parse(src,root){
 const doc=root.ownerDocument;let cur=root;const re=/<\/?([a-z0-9]+)([^>]*)>|([^<]+)/gi;let m;
 while((m=re.exec(src))){
  if(m[3]){if(m[3].trim())cur.append(m[3]);continue;}
  if(m[0][1]==='/'){cur=cur.parentNode;continue;}
  const el=new Node(m[1],doc);for(const a of m[2].matchAll(/([\w-]+)(?:="([^"]*)")?/g))el.setAttribute(a[1],a[2]??'');cur.append(el);if(!/^(br|img|input)$/i.test(m[1]))cur=el;
 }
}
{
 const doc={listeners:{},hidden:false,addEventListener(t,fn){(this.listeners[t] ||=[]).push(fn);},createElement:t=>new Node(t,doc),getElementById:id=>doc.body.querySelector('[id='+id+']')||doc.body.querySelectorAll('*').find(n=>n.id===id)||null};
 doc.body=new Node('body',doc);const host=new Node('section',doc);host.setAttribute('id','bowling-duo');doc.body.append(host);
 const frames=[],spoken=[],winListeners={};let now=0,secondSubscriber=null,secondState={ready:false,secondary:{id:null,ready:false}};
 class Scene{constructor(c){this.canvas=c;this.renders=0;}setTheme(t){this.theme=t;}render(s){this.renders++;this.last=s;}}
 const win={document:doc,BallZDevDemo:true,BallZBowlingPhysics:Physics,BallZBowlingScene:Scene,BallZBowlingControls:class{constructor(cb){this.cb=cb;this.state='off';this.message='';}configure(){return this;}startShot(){this.state='dial';}stop(){this.state='off';}navigation(){this.state='navigation';}observeRecovery(){}connectionInterrupted(){}sample(){this.samples=(this.samples||0)+1;}health(){return null;}},
  BallZSecondBall:{subscribe:fn=>{secondSubscriber=fn;return()=>{};},get ready(){return secondState.ready;},prepare:()=>Promise.resolve(true),mountGuest:p=>p.append(new Node('div',doc))},
  BallZVoice:{speak:w=>spoken.push(w),stop(){}},performance:{now:()=>now},requestAnimationFrame:fn=>{frames.push(fn);return frames.length;},cancelAnimationFrame(){},
  setTimeout:(fn)=>{win._timers.push(fn);return win._timers.length;},clearTimeout(){},_timers:[],addEventListener:(t,fn)=>{(winListeners[t] ||=[]).push(fn);},matchMedia:()=>({matches:false}),
  showPage:id=>win.page=id,location:{hash:''}};
 const api=Duo.mount(win);assert(api&&win.BallZBowlingDuo===api);
 const key=k=>winListeners.keydown.forEach(fn=>fn({key:k,target:{},preventDefault(){}}));
 const run=(ms=16)=>{now+=ms;const f=frames.splice(0);f.forEach(fn=>fn(now));};
 api.phase(false);api.enter('home');
 const dialog=host.querySelector('[data-dialog]');
 assert.equal(dialog.querySelector('h1').textContent,'2-Ball Bowling');
 assert.equal(dialog.querySelectorAll('.bduo-seat').length,2);
 assert.equal(dialog.querySelectorAll('.bduo-theme').length,3,'three alleys to pick from');
 key('ArrowRight');assert.equal(dialog.querySelectorAll('.bduo-focused')[0].dataset.theme,'neon');
 key('Enter');assert.equal(dialog.querySelector('h1').textContent,'Choose your game');
 key('Enter');assert.equal(api.state.mode,'play');
 assert.deepEqual(api.state.lanes.map(l=>l.physical),[false,false],'no balls: both lanes on keys');
 const lanes=host.querySelectorAll('.bduo-lane');assert.equal(lanes.length,2);
 assert.equal(lanes[0].querySelector('[data-keys]').hidden,false);
 run();run();
 // Lane 1 bowls with A S D while lane 2 waits.
 key('s');key('s');key('s');assert.equal(api.lanes[0].state,'rolling');assert.equal(api.lanes[1].state,'aim');
 key('Enter');key('ArrowDown');key('Enter');assert.equal(api.lanes[1].state,'rolling','lane 2 bowls on its own keys at the same time');
 for(let i=0;i<600&&api.lanes.some(l=>l.state==='rolling');i++)run();
 assert(api.lanes.every(l=>l.state!=='rolling'));
 assert(lanes[0].querySelector('[data-total]').textContent!==undefined);
 const scenes=[...lanes].map(l=>l.querySelector('canvas'));assert(scenes.length===2);
 // Pause stops both lanes; Resume picks up.
 key('Escape');assert.equal(api.state.paused,true);assert.equal(dialog.querySelector('h1').textContent,'Paused');
 key('Escape');assert.equal(api.state.paused,false);
 // Play every frame to the end on keys, then the results appear.
 for(let g=0;g<80&&api.state.mode==='play';g++){
  for(const [i,lock] of [[0,'s'],[1,'Enter']])if(api.lanes[i].state==='aim'){key(lock);key(lock);key(lock);}
  for(let i=0;i<400&&api.lanes.some(l=>l.state==='rolling'||l.state==='result');i++)run(30);
  win._timers.splice(0).forEach(fn=>fn());
 }
 assert.equal(api.state.mode,'final');assert.match(dialog.querySelector('h1').textContent,/wins!|tie!/);
 assert.equal(dialog.querySelectorAll('.bduo-result').length,2);
 assert.deepEqual(api.state.lanes.map(l=>l.state),['done','done']);
 // Ball 1 and ball 2 each reach only their own lane.
 secondState={ready:true,secondary:{id:'b2',ready:true}};api.phase(true);
 const pick=t=>dialog.querySelectorAll('button[data-duo-choice]').find(b=>b.textContent===t);
 const c0=api.lanes[0].controls,c1=api.lanes[1].controls;
 doc.listeners['ballz:multiplayer'].forEach(fn=>fn());
 assert.equal(c0.state,'navigation');assert.equal(c1.state,'navigation','both balls work the results menu');
 assert.equal(dialog.querySelector('.bduo-focused').textContent,'Play again');c1.cb.onAction('select');assert.equal(api.state.mode,'play');assert.deepEqual(api.state.lanes.map(l=>l.physical),[true,true]);
 api.sample([0,9.8,0],[0,0,0],.00125,[1,0,0,0]);assert.equal(c0.samples,1);assert.equal(c1.samples||0,0);
 secondSubscriber([0,9.8,0],[0,0,0],.00125,[1,0,0,0]);assert.equal(c1.samples,1);assert.equal(c0.samples,1);
 c1.cb.onLaunch({angle:0,position:0,hook:0,straight:1});assert.equal(api.lanes[1].state,'rolling');assert.equal(api.lanes[0].state,'aim');
 c0.cb.onShake();assert.equal(api.lanes[0].bumpers,false);assert.equal(api.lanes[1].bumpers,true);
 // Ball 2 dropping out freezes only lane 2.
 secondState={ready:false,secondary:{id:'b2',ready:false}};doc.listeners['ballz:multiplayer'].forEach(fn=>fn());
 assert.equal(api.lanes[1].offline,true);assert.equal(api.lanes[0].offline,false);
 assert.equal(lanes[1].querySelector('[data-offline]').hidden,false);assert.equal(lanes[0].querySelector('[data-offline]').hidden,true);
 assert(lanes[1].querySelector('[data-guest]').childElementCount>0,'lane 2 offers to reconnect ball 2');
 c0.cb.onMenu();assert.equal(api.state.paused,true,'a double blue tap pauses both lanes');
 api.leave('home');assert.equal(api.state.mode,'setup');
 // Without devDemo and without ball 2, the game waits for both balls.
 win.BallZDevDemo=false;api.phase(true);api.enter('home');
 assert.equal(dialog.querySelectorAll('.bduo-theme').length,0);assert.match(dialog.textContent,/Connect ball 2 to start/);
 assert.equal(api.lanes[0].controls.state,'navigation','ball 1 works the setup menu');
 secondState={ready:true,secondary:{id:'b2',ready:true}};doc.listeners['ballz:multiplayer'].forEach(fn=>fn());
 assert.equal(dialog.querySelectorAll('.bduo-theme').length,3,'both balls ready: pick an alley');assert.equal(api.lanes[1].controls.state,'navigation');
 api.lanes[0].controls.cb.onAction('select');api.lanes[1].controls.cb.onAction('select');assert.equal(api.state.mode,'play');assert.deepEqual(api.state.lanes.map(l=>l.physical),[true,true]);
}
console.log('2-Ball Bowling: independent lanes and scores, simultaneous rolls, per-lane keys and bumpers, ball 2 pose and feed, lobby entry, pause, dropout and results passed.');

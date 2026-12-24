/* Glow Rally: the rally rules (speed-up per hit, no power shot, bigger
   paddle when two behind), the steady tilt-to-paddle link, the 2-Ball lobby
   entry and the real page wiring on a small fake DOM. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const C=require('../dist/glow-rally/core.js');
const Game=require('../dist/glow-rally/game.js');
const LB=require('../dist/console-controls/living-ball.js');
const html=fs.readFileSync('dist/index.html','utf8');
const DEG=Math.PI/180;
// Steering-wheel grip: the colour axis lies flat, pointing away; pitch tips it.
const gripQ=pitch=>{const t=(90*DEG+pitch)/2;return [Math.cos(t),Math.sin(t),0,0];};
const gripA=pitch=>{const t=90*DEG+pitch;return [0,9.81*Math.cos(t),-9.81*Math.sin(t)];};
// Tracks the ball perfectly with one paddle (and optionally both).
const track=(r,players=[0,1])=>{for(const i of players){const p=r.paddles[i],span=r.rules.height/2-p.half;r.setTarget(i,(r.rules.height/2-r.ball.y)/span);}};

{
 // Every hit speeds the ball up by the same step, up to a cap; nothing else does.
 const r=new C.Rally({target:5,random:()=>.5});r.begin();
 const speeds=[];let points=0;
 for(let i=0;i<60*60&&points===0;i++){track(r);r.step(1/60);for(const e of r.drain()){if(e.type==='hit')speeds.push(e.speed);if(e.type==='point')points++;}}
 assert(speeds.length>=12,'perfect paddles keep a long rally going: '+speeds.length);
 assert(Math.abs(speeds[0]-r.rules.startSpeed*r.rules.speedUp)<1e-9);
 for(let i=1;i<speeds.length;i++)assert(Math.abs(speeds[i]-Math.min(r.rules.maxSpeed,speeds[i-1]*r.rules.speedUp))<1e-9,'each hit is exactly one step faster');
 assert.equal(Math.max(...speeds),r.rules.maxSpeed,'the speed stops at the cap');
 assert(r.rules.maxSpeed/r.rules.startSpeed<=2.01,'top speed is twice the start, kid friendly');
 assert.equal(C.heatFor(r.rules.startSpeed),0);assert.equal(C.heatFor(r.rules.maxSpeed),3);
 assert.equal(r.heat,3);assert.equal(r.topHeat,3);
 // There is no power shot: the paddle has no hit-strength input at all.
 assert.equal(typeof r.smash,'undefined');assert.equal(C.Rally.prototype.setTarget.length,2);
}
{
 // A point puts the speed back, the next serve goes to whoever missed.
 const r=new C.Rally({target:3,random:()=>.5});r.begin();
 for(let i=0;i<240;i++){track(r,[0]);r.step(1/60);}
 const ev=[];for(let i=0;i<60*30&&!ev.some(e=>e.type==='point');i++){track(r,[0]);r.paddles[1].target=r.ball.y<4.5?8:1;r.step(1/60);ev.push(...r.drain());}
 const p=ev.find(e=>e.type==='point');assert(p,'player 2 eventually misses');assert.equal(p.player,0);
 assert.deepEqual(r.score,[1,0]);assert.equal(r.serveTo,1,'the serve goes to the player who missed');
 for(let i=0;i<120;i++)r.step(1/60);
 assert.equal(r.state,'serve');assert.equal(r.ball.speed,r.rules.startSpeed,'speed resets after a point');assert.equal(r.heat,0);assert.equal(r.hits,0);
 for(let i=0;i<80;i++)r.step(1/60);assert.equal(r.state,'play');assert(r.ball.vx>0,'served toward player 2');
}
{
 // Two behind: a bigger paddle until the score is close again.
 const r=new C.Rally({target:5,random:()=>.5});
 const score=i=>{r.state='play';r.point(i);r.drain();};
 score(0);assert.equal(r.paddles[1].helper,false);
 score(0);assert.equal(r.paddles[1].helper,true);assert(r.paddles[1].half>r.paddles[0].half);
 assert.equal(r.paddles[0].helper,false);
 score(1);assert.equal(r.paddles[1].helper,false,'back within one: normal paddle');assert.equal(r.paddles[1].half,r.rules.paddleHalf);
 // First to the target wins.
 score(0);score(0);score(0);assert.equal(r.winner,0);for(let i=0;i<120;i++)r.step(1/60);assert.equal(r.state,'done');
 assert(r.drain().some(e=>e.type==='win'&&e.player===0));
 // Paddle targets: +1 is the top, -1 the bottom; paddles move at a steady rate.
 const s=new C.Rally();s.setTarget(0,1);for(let i=0;i<60;i++)s.step(1/60);assert.equal(s.paddles[0].y,s.paddles[0].half);
 s.setTarget(0,-1);s.step(1/60);assert(Math.abs(s.paddles[0].y-(s.paddles[0].half+s.rules.paddleRate/60))<1e-9,'no jumps: a capped paddle speed');
 assert.equal(s.level(1),0);
 // Keys: W/S for player 1, up/down arrows for player 2.
 assert.deepEqual(C.keyFor('w'),{player:0,dir:1});assert.deepEqual(C.keyFor('S'),{player:0,dir:-1});
 assert.deepEqual(C.keyFor('ArrowUp'),{player:1,dir:1});assert.deepEqual(C.keyFor('ArrowDown'),{player:1,dir:-1});assert.equal(C.keyFor('a'),null);
}
{
 // Tilt: forward (away from you) is up, back is down, level is the middle.
 assert(Math.abs(C.pitchOf(C.colorAxis(gripQ(20*DEG)))-20*DEG)<1e-9);
 let clock=0;const plain=new C.TiltPaddle({pose:()=>null,now:()=>clock});
 const feed=(t,pitch,n=200,noise=0,g=[0,0,0])=>{let v;for(let i=0;i<n;i++){clock+=12.5;v=t.push(gripA(pitch),g.map(x=>x+(Math.random()*2-1)*noise),gripQ(pitch+(Math.random()*2-1)*noise*.01),.0125,clock);}return v;};
 const T=C.TILT,expect=p=>(p-T.deadband)/(T.range-T.deadband);
 assert(Math.abs(feed(plain,10*DEG)-expect(10*DEG))<.01,'10° forward moves the paddle partway up');
 assert(feed(plain,-40*DEG)<-.99,'a big tilt back reaches the bottom');
 assert(Math.abs(feed(plain,.8*DEG))<.02,'tiny wobbles stay in the dead zone');
 // The player's own level, captured while holding still.
 plain.startNeutral();feed(plain,8*DEG,60);assert(Math.abs(plain.finishNeutral()-8*DEG)<1e-6);
 assert(Math.abs(feed(plain,8*DEG))<.02,'their resting tilt is the middle');plain.reset();assert(Math.abs(plain.neutral-8*DEG)<1e-6,'a fresh pose keeps their level');
 plain.forgetNeutral();assert.equal(plain.neutral,0);
 plain.startNeutral();feed(plain,60*DEG,60);assert.equal(plain.finishNeutral(),T.maxNeutral,'an odd grip cannot set a wild level');plain.forgetNeutral();
 // Ball held upright is the wrong grip.
 feed(plain,80*DEG,5);assert.equal(plain.grip,'wrong');feed(plain,5*DEG,5);assert.equal(plain.grip,'ok');
 // With the lobby ball's own steady pose filter: a resting hand does not shiver.
 clock=0;const steady=new C.TiltPaddle({pose:()=>LB.createPreviewPose(),now:()=>clock});
 feed(steady,0,160,.02);const vals=[];for(let i=0;i<240;i++){clock+=12.5;vals.push(steady.push(gripA(0),[(Math.random()*2-1)*.03,(Math.random()*2-1)*.03,(Math.random()*2-1)*.03],gripQ((Math.random()*2-1)*.4*DEG),.0125,clock));}
 const mean=vals.reduce((a,b)=>a+b,0)/vals.length,spread=Math.max(...vals)-Math.min(...vals);
 assert(Math.abs(mean)<.03,'level hand: paddle in the middle '+mean);assert(spread<.02,'level hand: the paddle holds still '+spread);
 // A real tilt forward with the gyro turning, then held.
 for(let i=0;i<40;i++){clock+=12.5;const p=15*DEG*(i+1)/40;steady.push(gripA(p),[15*DEG/.5,0,0],gripQ(p),.0125,clock);}
 const held=feed(steady,15*DEG,80);
 // The lobby filter settles within a couple of degrees, then holds still.
 assert(Math.abs(held-expect(15*DEG))<.12,'a 15° tilt forward lands the paddle where it should: '+held);
 const back=(()=>{for(let i=0;i<60;i++){clock+=12.5;const p=15*DEG-35*DEG*(i+1)/60;steady.push(gripA(p),[-35*DEG/.75,0,0],gripQ(p),.0125,clock);}return feed(steady,-20*DEG,80);})();
 assert(back<-.65,'tilting back sends it down: '+back);
}
{
 // The 2-Ball lobby: a 2-Ball-only tile, its page, its files and its art.
 for(const f of ['index.html','putt-club.html'])assert.equal(fs.readFileSync('dist/'+f,'utf8'),html,f+' matches');
 const card=html.match(/<button class="game-card" data-page="glow-rally"[^>]*>.*?<\/button>/)?.[0];
 assert(card,'Glow Rally has a game card');assert(card.includes('data-multiplayer-only="true"'),'only in the 2-Ball lobby');assert(card.includes('data-art="glow-rally"'));assert(card.includes('<h3>Glow Rally</h3>'));
 const order=[...html.matchAll(/<button class="game-card" data-page="([^"]+)"[^>]*data-multiplayer(?:-only)?="true"/g)].map(m=>m[1]);
 assert.deepEqual(order.slice(0,3),['bowling','glow-rally','trivia'],'Bowling first, then Glow Rally, then Trivia');
 assert(/<section id="glow-rally" class="page" hidden/.test(html));
 const tpl=[...html.matchAll(/<template data-bz-game="glow-rally">(.*?)<\/template>/g)].map(m=>m[1]).join('');
 for(const f of ['glow-rally/style.css?v=','glow-rally/core.js?v=','glow-rally/game.js?v='])assert(tpl.includes(f),f);
 assert(tpl.indexOf('core.js')<tpl.indexOf('game.js'));
 assert(html.indexOf('console-controls/platform.js')<html.indexOf('console-shell/bowling-duo-route.js'));
 assert(html.indexOf('console-controls/second-ball.js')>0&&html.indexOf('console-controls/living-ball.js')>0);
 assert(/valid=\[[^\]]*'glow-rally'/.test(html));
 for(const p of ['','mobile/','thumb/'])assert(fs.statSync('dist/console-shell/art/'+p+'glow-rally.webp').size>3000,p+' art');
 const loader=require('../dist/console-shell/game-loader.js');assert.equal(loader.groupFor('glow-rally'),'glow-rally');
 assert.match(fs.readFileSync('dist/console-shell/game-loader.js','utf8'),/'glow-rally':'Glow Rally'/);
 const adapters={},seen=[];
 vm.runInNewContext(fs.readFileSync('dist/console-shell/bowling-duo-route.js','utf8'),{window:{BallZPlatform:{has:id=>!!adapters[id],register:(id,a)=>{adapters[id]=a;}},get BallZGlowRally(){return {phase:v=>seen.push(['phase',v]),enter:p=>seen.push(['enter',p]),sample:(...a)=>seen.push(['sample',...a])};}}});
 adapters['glow-rally'].phase(1);adapters['glow-rally'].enter('home');adapters['glow-rally'].sample('a','g','dt','q');
 assert.deepEqual(seen,[['phase',true],['phase',true],['enter','home'],['sample','a','g','dt','q']]);
 // Ryan says every line from the approved voice pack, with no colours in moves.
 const pack=fs.readFileSync('dist/console-shell/voice-pack.js','utf8');
 const lines=[...Object.values(Game.SAY).flat(),'Three.','Two.','One.','Go!'];
 const norm=t=>t.trim().replace(/[.!?]+$/,'').toLowerCase();
 for(const l of lines){const k=norm(l);const m=pack.match(new RegExp('"'+k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'": "([^"]+)"'));assert(m,'voice pack has: '+k);assert(fs.existsSync('dist/'+m[1]),m[1]);}
 for(const [k,m] of Object.entries(Game.LESSON)){assert(!/red|blue|green/i.test(m.verb+' '+m.line),k+' move words name no colour');}
 for(const l of Object.values(Game.SAY).flat())assert(!/red|blue|green/i.test(l),'Ryan names no colour: '+l);
}

/* The real page wiring, on a fake DOM just big enough for game.js. */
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
 const doc={listeners:{},hidden:false,addEventListener(t,fn){(this.listeners[t] ||=[]).push(fn);},createElement:t=>new Node(t,doc),getElementById:id=>doc.body.querySelector('[id='+id+']')};
 doc.body=new Node('body',doc);const host=new Node('section',doc);host.setAttribute('id','glow-rally');doc.body.append(host);
 const frames=[],spoken=[],winListeners={};let now=0,secondSubscriber=null,secondState={ready:false};
 const win={document:doc,BallZDevDemo:true,BallZGlowRallyCore:C,
  BallZSecondBall:{subscribe:fn=>{secondSubscriber=fn;return()=>{};},get ready(){return secondState.ready;},prepare:()=>Promise.resolve(true),mountGuest:p=>p.append(new Node('div',doc))},
  BallZVoice:{speak:w=>spoken.push(w),stop(){}},performance:{now:()=>now},requestAnimationFrame:fn=>{frames.push(fn);return frames.length;},cancelAnimationFrame(){},
  setTimeout:fn=>{win._timers.push(fn);return win._timers.length;},clearTimeout(){},_timers:[],addEventListener:(t,fn)=>{(winListeners[t] ||=[]).push(fn);},matchMedia:()=>({matches:false}),
  showPage:id=>win.page=id,location:{hash:''},innerWidth:1280,innerHeight:720,BallZMultiplayer:{}};
 const api=Game.mount(win);assert(api&&win.BallZGlowRally===api);
 const key=(k,type='keydown')=>(winListeners[type]||[]).forEach(fn=>fn({key:k,target:{},preventDefault(){}}));
 const run=(ms=16)=>{now+=ms;const f=frames.splice(0);f.forEach(fn=>fn(now));win._timers.splice(0).forEach(fn=>fn());};
 api.phase(false);api.enter('home');
 const dialog=host.querySelector('[data-dialog]');
 assert.equal(dialog.querySelector('h1').textContent,'Glow Rally');
 assert.equal(dialog.querySelectorAll('.grly-seat').length,2);
 assert.deepEqual(dialog.querySelector('.grly-choices').querySelectorAll('button').map(b=>b.querySelector('strong').textContent),['Short game','Long game']);
 assert.equal(dialog.querySelector('.grly-focused').querySelector('strong').textContent,'Long game');
 assert(spoken.includes(Game.SAY.welcome));
 key('ArrowLeft');key('Enter');
 assert.equal(api.state.target,3,'Short game is first to 3');assert.equal(api.state.mode,'count','no balls: straight to the countdown');
 assert.deepEqual(api.state.physical,[false,false]);
 for(let i=0;i<260&&api.state.mode!=='play';i++)run();
 assert.equal(api.state.mode,'play');assert(['Three.','Two.','One.','Go!'].every(w=>spoken.includes(w)));
 for(let i=0;i<90;i++)run();assert.equal(api.state.rally,'play','the ball is served');
 // Player 1's W key moves only player 1's paddle; player 2 uses the arrows.
 let p=api.rally.paddles;const y0=p[0].y,y1=p[1].y;key('w');for(let i=0;i<10;i++)run();key('w','keyup');
 assert(p[0].y<y0,'W moves paddle 1 up');assert.equal(p[1].y,y1);
 key('ArrowDown');for(let i=0;i<10;i++)run();key('ArrowDown','keyup');assert(p[1].y>y1,'Down moves paddle 2 down');
 // Pause and resume.
 key('Escape');assert.equal(api.state.paused,true);assert.equal(dialog.querySelector('h1').textContent,'Paused');
 const frozen=api.rally.ball.x;run();run();assert.equal(api.rally.ball.x,frozen,'paused: the ball waits');
 key('Escape');assert.equal(api.state.paused,false);
 // Player 1 tracks the ball, player 2 stays put: player 1 wins.
 for(let i=0;i<60*120&&api.state.mode==='play';i++){track(api.rally,[0]);run();}
 assert.equal(api.state.mode,'final');assert.deepEqual(api.state.score,[3,0]);
 assert.equal(dialog.querySelector('h1').textContent,'Player 1 wins!');assert.equal(dialog.querySelectorAll('.grly-result').length,2);
 assert(spoken.includes('Point for player one!')&&spoken.includes('Player one wins!'));assert(spoken.includes('Big paddle!'),'player 2 got the big paddle when two behind');
 assert.match(dialog.textContent,/Longest rally: \d+ hits/);
 // Two balls: either ball works the menu; ball 2 moves only paddle 2.
 secondState={ready:true};api.phase(true);doc.listeners['ballz:multiplayer'].forEach(fn=>fn());
 const [c0,c1]=api.controls;assert.equal(c0.state,'navigation');assert.equal(c1.state,'navigation');
 assert.equal(dialog.querySelector('.grly-focused').textContent,'Play again');c1.callbacks.onAction('select');p=api.rally.paddles;
 assert.equal(api.state.mode,'learn','first time with balls: a short lesson');assert.deepEqual(api.state.physical,[true,true]);assert.deepEqual(api.state.learn,['grip','grip']);
 assert.equal(c0.state,'play');assert.equal(c1.state,'play');assert(spoken.includes(Game.SAY.grip));
 const both=(pitch,ms=16)=>{api.sample(gripA(pitch),[0,0,0],.0125,gripQ(pitch));secondSubscriber(gripA(pitch),[0,0,0],.0125,gripQ(pitch));run(ms);};
 for(let i=0;i<110;i++)both(0);assert.deepEqual(api.state.learn,['up','up'],'held level: next, tilt forward');assert(spoken.includes(Game.SAY.up));
 for(let i=0;i<40;i++)both(35*DEG);assert.deepEqual(api.state.learn,['down','down']);assert(spoken.includes(Game.SAY.down));
 assert(p[0].y<2.5&&p[1].y<2.5,'tilting forward lifts both paddles');
 for(let i=0;i<40;i++)both(-35*DEG);assert.equal(api.state.mode,'count','both learned: countdown');
 for(let i=0;i<260&&api.state.mode!=='play';i++)both(0);assert.equal(api.state.mode,'play');
 for(let i=0;i<40;i++){api.sample(gripA(-30*DEG),[0,0,0],.0125,gripQ(-30*DEG));secondSubscriber(gripA(30*DEG),[0,0,0],.0125,gripQ(30*DEG));run();}
 assert(p[0].y>6,'ball 1 tilted back: paddle 1 down');assert(p[1].y<3,'ball 2 tilted forward: paddle 2 up');
 key('w');for(let i=0;i<10;i++)run();key('w','keyup');assert(p[0].y>6,'with a ball, the keys leave that paddle alone');
 // Ball 2 drops out: the game pauses and offers to reconnect it.
 secondState={ready:false};doc.listeners['ballz:multiplayer'].forEach(fn=>fn());
 assert.equal(api.state.paused,true);assert.match(dialog.textContent,/Ball 2 disconnected/);
 assert(!dialog.querySelectorAll('button').some(b=>b.textContent==='Resume'),'no resume until ball 2 is back');
 assert(dialog.querySelector('.grly-guest').childElementCount>0);
 secondState={ready:true};doc.listeners['ballz:multiplayer'].forEach(fn=>fn());
 assert(dialog.querySelectorAll('button').some(b=>b.textContent==='Resume'));c0.callbacks.onAction('select');assert.equal(api.state.paused,false);
 // Blue twice (the pause gesture) pauses; Start over skips the lesson they already did.
 c1.callbacks.onMenu();assert.equal(api.state.paused,true);
 dialog.querySelectorAll('button').find(b=>b.textContent==='Start over').click();assert.equal(api.state.mode,'count');
 api.leave('home');assert.equal(api.state.mode,'setup');assert.equal(c0.state,'off');
 // Without devDemo, both balls are needed.
 win.BallZDevDemo=false;secondState={ready:false};api.phase(true);api.enter('home');
 assert.equal(dialog.querySelector('.grly-choices').querySelectorAll('button').length,0);assert.match(dialog.textContent,/Connect ball 2 to start/);
 secondState={ready:true};doc.listeners['ballz:multiplayer'].forEach(fn=>fn());assert.equal(dialog.querySelector('.grly-choices').querySelectorAll('button').length,2);
}
console.log('Glow Rally: speed-up per hit with a cap, reset after points, serve to the player who missed, bigger paddle when two behind, steady tilt with the lobby pose filter, per-player keys and balls, lesson, pause, dropout, lobby entry and results passed.');

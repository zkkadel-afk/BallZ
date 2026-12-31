/* Grown-ups and Spin or Bust: the pattern lock, the show's rules (rounds,
   bank or bust, steals, showdown, swaps, votes, mystery boxes, final all-in,
   drinking version), the page wiring and a full click-through on a fake DOM. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const C=require('../dist/grown-ups/core.js');
const html=fs.readFileSync('dist/index.html','utf8');

// ---------- lock ----------
assert(C.validPattern('brgb')&&!C.validPattern('brg')&&!C.validPattern('brgx'));
const h=C.hashPattern('rrgb');assert(C.matches('rrgb',h)&&!C.matches('rrbg',h));assert(!h.includes('rrgb'),'only a hash is kept');
for(let i=0;i<50;i++){const q=C.grownUpCheck();assert.equal(q.choices.length,3);assert(q.choices.includes(q.answer));assert.equal(new Set(q.choices).size,3);}

// ---------- rules ----------
let seq=[.1,.2,.3,.4,.5,.6,.7,.8,.9];const rnd=()=>{const v=seq.shift();seq.push(v);return v;};
for(const w of [...C.ROUNDS,C.FINAL])assert.equal(w.wheel.length,12);
assert.equal(C.ROUNDS[1].wheel.filter(s=>s.kind==='whammy').length,2);
assert.equal(C.FINAL.wheel.filter(s=>s.kind==='whammy').length,3);
assert.equal(C.FINAL.wheel.filter(s=>s.kind==='double').length,2);
let g=C.createShow(['ZK','AB','CD','EF','GH','IJ','KL','MN']);assert.equal(g.players.length,7,'7 players at most');
g=C.createShow(['ZK','AB','CD']);C.startRound(g);assert.deepEqual(g.order,[0,1,2,0,1,2],'3 players: 2 turns a round');
C.startTurn(g);let r=C.land(g,0);assert.equal(r.next,'choice');assert.equal(g.pot,100);
C.land(g,1);assert.equal(g.pot,200,'double doubles the turn');
r=C.land(g,3);assert.equal(r.next,'whammy');assert.equal(g.pot,0);assert.equal(r.lost,200);assert.equal(r.sips,0,'no drinks in the dry version');
C.land(g,6);const b=C.bank(g);assert.equal(b.amount,500);assert.equal(g.players[0].score,500);assert.equal(b.give,0);
assert.equal(C.endTurn(g),'turn');assert.equal(g.cur,1);
r=C.land(g,5);assert.equal(r.next,'steal');let st=C.steal(g,0);assert.equal(st.amount,300);assert.equal(g.players[0].score,200);assert.equal(g.players[1].score,300);
let sd=C.showdown(g,.61,.83);assert(sd.victimWins);assert.equal(g.players[0].score,500);assert.equal(g.players[1].score,0,'a won showdown takes the points back');
g.players[2].score=900;C.land(g,7);C.swap(g,2);assert.equal(g.players[1].score,900);assert.equal(g.players[2].score,0);
C.land(g,9);C.vote(g,2);assert.equal(g.players[2].score,400);
C.land(g,11);let m=C.mystery(g,0,()=>.1);assert.equal(m.kind,'jackpot');assert.equal(g.players[0].score,1500);
m=C.mystery(g,0,()=>.9);assert.equal(m.kind,'whammy');assert(g.players[0].score<1500&&g.players[0].score>=0);
// drinking version
let d=C.createShow(['ZK','AB'],{drinking:true});C.startRound(d);C.startTurn(d);
r=C.land(d,3);assert.equal(r.sips,2,'Whammy: drink 2');assert.equal(d.players[0].sips,2);
C.land(d,6);C.land(d,6);C.land(d,6);assert.equal(C.bank(d).give,1,'bank 1,000+: give out 1');
C.endTurn(d);C.land(d,5);assert.equal(C.steal(d,0).give,2);C.land(d,9);assert.equal(C.vote(d,1).give,2);
// rounds and final
let f=C.createShow(['ZK','AB']);for(let k=0;k<3;k++){C.startRound(f);C.startTurn(f);while(C.endTurn(f)==='turn');}
f.players[0].score=1000;f.players[1].score=3000;
C.startRound(f);assert(C.isFinal(f));assert.deepEqual(f.order,[0,1],'final: last place first, one spin each');
C.startTurn(f);assert.equal(f.phase,'allin');C.setAllIn(f,true);C.land(f,1);assert.equal(f.players[0].score,2000,'all in + Double doubles');
C.endTurn(f);C.setAllIn(f,true);C.land(f,3);assert.equal(f.players[1].score,0,'all in + Whammy loses it all');
assert.equal(C.endTurn(f),'winner');assert.equal(C.standings(f)[0].ini,'ZK');
let s2=C.createShow(['ZK','AB']);C.startRound(s2);C.startRound(s2);C.startRound(s2);C.startRound(s2);C.startTurn(s2);s2.players[0].score=800;C.setAllIn(s2,false);C.land(s2,3);assert.equal(s2.players[0].score,800,'safe + Whammy costs nothing');
// spin: luck only, power sets length
assert(C.spinPlan(1).ms>C.spinPlan(0).ms&&C.spinPlan(1).turns>C.spinPlan(0).turns);
const trig=C.createSpinTrigger();let fired=null;for(let i=0;i<800&&!fired;i++)fired=trig.push([0,20,0],1/800);assert(fired&&fired.power>0&&fired.power<1,'a real spin of the ball fires once');
assert.equal(trig.push([0,20,0],1/800),null,'only once until reset');
const calm=C.createSpinTrigger();for(let i=0;i<2000;i++)assert.equal(calm.push([0,.5,0],1/800),null,'holding still never spins');
// hang time for the Showdown
const hm=C.createMeasure('hang');for(let i=0;i<400;i++)hm.push([0,9.81,0],[0,0,0],1/800);for(let i=0;i<560;i++)hm.push([0,.5,0],[0,0,0],1/800);hm.push([0,30,0],[0,0,0],1/800);
assert(hm.done);assert.equal(hm.value,.7);

// ---------- page wiring ----------
assert(/<section id="grown-ups" class="page" aria-label="Grown-ups" hidden><\/section>/.test(html));
assert(/valid=\[[^\]]*'grown-ups'/.test(html));
const tpl=[...html.matchAll(/<template data-bz-game="grown-ups">(.*?)<\/template>/g)].map(x=>x[1]).join('');
for(const f2 of ['grown-ups/style.css?v=','grown-ups/core.js?v=','grown-ups/game.js?v='])assert(tpl.includes(f2),f2);
const card=html.match(/<button class="game-card" data-page="grown-ups"[^>]*>.*?<\/button>/)?.[0];assert(card&&card.includes('data-art="grown-ups"')&&card.includes('<h3>Grown-ups</h3>'));
for(const p of ['','mobile/','thumb/'])assert(fs.statSync('dist/console-shell/art/'+p+'grown-ups.webp').size>3000,p+' art');
assert.match(fs.readFileSync('dist/console-shell/bowling-duo-route.js','utf8'),/stub\('grown-ups',\(\)=>window\.BallZGrownUps\)/);
assert.match(fs.readFileSync('dist/console-shell/game-loader.js','utf8'),/'grown-ups':'Grown-ups'/);
const game=fs.readFileSync('dist/grown-ups/game.js','utf8');
assert(!/localStorage\.setItem\([^)]*pattern/i.test(game)&&game.includes('Core.hashPattern(done)'),'the pattern itself is never saved');

// Every Ryan line the show says is a recorded clip, and every initial has a letter clip.
{const pack=fs.readFileSync('dist/console-shell/voice-pack.js','utf8');const norm=t=>t.trim().replace(/[.!?]+$/,'').toLowerCase();
 for(const m of game.replace(/function say\([\s\S]*?\n \}/,"").matchAll(/say\(([^;]*?)\)[;,]/g))for(const q of m[1].matchAll(/'([^']{3,})'|"([^"]{3,})"/g)){const k=norm(q[1]||q[2]);assert(pack.includes('"'+k+'": "console-shell/voice/'),'recorded: '+k);}
 const names=game.match(/'(Ay Bee[^']+)'/)[1].split(' ');assert.equal(names.length,26);for(const n of names)assert(pack.includes('"'+n.toLowerCase()+'": "console-shell/voice/ryan-'),n);}

/* The real page on a small fake DOM. */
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
 querySelectorAll(sel){const out=[];const walk=n=>{for(const c of n.children){if(c.tagName==='#TEXT')continue;if(sel.split(',').some(s=>deep(c,s.trim().split(/\s+/))))out.push(c);walk(c);}};walk(this);return out;}
 querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
}
function deep(n,parts){if(!match(n,parts.at(-1)))return false;let rest=parts.slice(0,-1),p=n.parentNode;while(rest.length&&p){if(p.tagName!=='#TEXT'&&p.localName&&match(p,rest.at(-1)))rest=rest.slice(0,-1);p=p.parentNode;}return !rest.length;}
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
 doc.body=new Node('body',doc);const host=new Node('section',doc);host.setAttribute('id','grown-ups');doc.body.append(host);
 const store={},winL={},timers=[];let now=0;
 const win={document:doc,BallZGrownUpsCore:C,performance:{now:()=>now},requestAnimationFrame:()=>1,cancelAnimationFrame(){},
  setTimeout:fn=>{timers.push(fn);return timers.length;},clearTimeout(){},addEventListener:(t,fn)=>{(winL[t] ||=[]).push(fn);},matchMedia:()=>({matches:false}),
  localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v);}},showPage:id=>{win.page=id;},location:{hash:''},devicePixelRatio:1,Math,JSON,console};
 win.window=win;vm.createContext(win);vm.runInContext(game,win);
 const api=win.BallZGrownUps;assert(api,'game mounts');const D=api._debug;
 const flush=()=>{for(let i=0;i<20&&timers.length;i++)timers.splice(0).forEach(fn=>fn());};
 const key=k=>(winL.keydown||[]).forEach(fn=>fn({key:k,target:{},preventDefault(){}}));
 api.enter('home');
 // First visit: one sum, then the pattern twice.
 assert.equal(D.screen,'check');const ans=D.check.answer;const pickC=['b','g','r'][host.querySelectorAll('.gu-choice').findIndex(b=>+b.dataset.n===ans)];
 D.checkPick(pickC);assert.equal(D.screen,'lock');assert.equal(D.lockMode,'set');
 for(const c of 'rgbb'){D.lockTap(c);}flush();assert.equal(D.lockMode,'confirm');
 for(const c of 'rgbb'){D.lockTap(c);}flush();assert.equal(D.screen,'menu','set and unlocked');
 const saved=JSON.parse(store['ballz-grown-ups-v1']);assert(saved.hash&&!JSON.stringify(saved).includes('rgbb'));
 api.leave();api.enter('home');assert.equal(D.screen,'lock','leaving locks it again');
 for(const c of 'bbbb')D.lockTap(c);flush();assert.equal(D.screen,'lock','a wrong pattern only clears');assert.equal(D.entry,'');
 key('r');key('g');key('b');key('b');flush();assert.equal(D.screen,'menu','keys enter the pattern too');
 // Initials, arcade style: two letters each.
 D.openPlayers();assert.equal(D.screen,'players');D.act('back','ball');assert.equal(D.screen,'players','a toss with fewer than 2 players stays put');
 key('ArrowRight');key('ArrowRight');key('Enter');key('ArrowLeft');key('Enter');assert.deepEqual([...D.seats],['CZ']);
 key('z');key('k');assert.deepEqual([...D.seats],['CZ','ZK']);
 assert.equal(host.querySelectorAll('.sb-seat')[1].querySelector('b').textContent,'ZK');
 D.act('back','ball');assert.equal(D.screen,'version','a toss on the players screen means That\'s everyone');
 key('Escape');assert.equal(D.screen,'players','Esc still goes back');
 key('Escape');assert.equal(D.screen,'menu');D.openPlayers();assert.equal(D.seats.length,2);D.seatsDone();assert.equal(D.screen,'version');
 key('ArrowRight');key('Enter');assert.equal(D.screen,'rules');assert.equal(host.querySelector('.gu-stage').dataset.drinking,'true');
 key('Enter');assert.equal(D.screen,'round');assert(D.show.drinking);
 flush();assert.equal(D.screen,'play');assert.equal(host.querySelector('.sb-who-name').textContent,'CZ, spin it!');
 assert.equal(host.querySelectorAll('.sb-chip').length,2);
 // A spin lands on points: bank or spin again.
 D.landed(6);assert.equal(D.overlay.kind,'points');assert.equal(host.querySelector('.sb-head').textContent,'+500');
 key('ArrowLeft');assert.equal(D.show.players[0].score,500);flush();
 assert.equal(D.show.cur,1);assert.equal(D.screen,'play');
 D.landed(3);assert.equal(D.overlay.kind,'whammy');assert(host.querySelector('.sb-drink').textContent.includes('2 sips'));
 key('Enter');flush();assert.equal(D.show.cur,0);
 // Steal with no ball: no Showdown, then give out 2 sips right away.
 D.show.players[1].score=700;D.landed(5);assert(D.overlay.picker);key('Enter');assert(host.querySelector('.sb-head').textContent.includes('STOLE'));
 key('Enter');assert.equal(D.overlay.kind,'give');key('Enter');key('Enter');assert.equal(D.show.players[1].sips,2+2);flush();
 // Pause and end the game.
 D.openPause?.();
 D.showWinner();assert.equal(D.screen,'winner');assert(/wins!|tie/.test(host.querySelector('.sb-win-title').textContent));
 api.leave();
}
console.log('grown-ups ok');

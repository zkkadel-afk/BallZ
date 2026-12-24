/* Deterministic game/DOM fixture. Real Hoop Club physics and frame state,
   simulated controller callbacks and canvas. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const Physics=require('../dist/basketball/physics.js');
const source=fs.readFileSync('dist/court-games/game.js','utf8');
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
   this.tagName=tagName.toUpperCase();this.children=[];this.dataset={};this.style={setProperty(){}};this.className='';this.hidden=false;this.disabled=false;this.attrs={};this.events={};this.parentElement=null;this._text='';
   this.classList={toggle:(k,v)=>{const c=new Set(this.className.split(/\s+/).filter(Boolean));if(v)c.add(k);else c.delete(k);this.className=[...c].join(' ')},add:k=>this.classList.toggle(k,true),remove:k=>this.classList.toggle(k,false),contains:k=>this.className.split(/\s+/).includes(k)};
  }
  get firstElementChild(){return this.children.find(c=>typeof c==='object')||null}
  get lastElementChild(){return this.children.filter(c=>typeof c==="object").at(-1)||null}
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
 const root=new Node('section');root.id='court-games';
 function byId(id,n=root){if(n.id===id)return n;for(const c of n.children)if(typeof c==='object'){const result=byId(id,c);if(result)return result}return null}
 const document={hidden:false,getElementById:id=>byId(id),createElement:tag=>new Node(tag),addEventListener:(k,fn)=>{events[k]=fn}};
 const w={BallZCourtModel:require('../dist/court-games/model.js'),BallZBasketballPhysics:Physics,BallZDevDemo:true,BallZArcadeCourt:{Scene:class{draw(){}}},BallZFullCourtScene:{Scene:class{reset(){}}},BallZMasterSound:{muted:true},BallZMenuMotion:{ButtonNavigation:class{start(){} stop(){}},BluePauseGesture:class{reset(){}}},BallZInternet:{MotionInput:class{}}};
 const context={document,window:w,navigator:{},console,localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},performance:{now:()=>t},requestAnimationFrame:fn=>{raf.push([++seq,fn]);return seq},cancelAnimationFrame:id=>{raf=raf.filter(x=>x[0]!==id)},showPage(){},ImpactDetector:class{},ShakeDetector:class{}};Object.assign(context,w);context.globalThis=context;
 vm.runInNewContext(source,context);
 const get=id=>byId(id);
 const tick=(seconds)=>{for(let i=0;i<Math.ceil(seconds*60);i++){t+=1000/60;const q=raf;raf=[];for(const [,fn]of q)fn(t)}};
 return {get,api:w.BallZCourtGames,tick,store,root}
}
const h=harness();h.api.enter();h.get('cgArcade').click();h.get('cgDemoStart').click();assert.equal(h.api.state,'play');assert.equal(h.get('cgPoints').textContent,'0');h.get('cgAct').click();h.tick(.75);assert.equal(h.get('cgPoints').textContent,'2','a perfect basket is worth two');assert.equal(h.root.dataset.arcadeTeach,'false');h.tick(31);assert.equal(h.api.state,'finish');assert.equal(h.get('cgOverlayTitle').textContent,'New record!');
h.get('cgChooseAgain').click();h.get('cgFamily').click();h.get('cgAct').click();h.tick(32);assert.equal(h.get('cgOverlayTitle').textContent,'Pass the ball');h.get('cgAgain').click();assert.equal(h.get('cgOther').textContent,'Player 2');h.get('cgAct').click();h.tick(32);assert.equal(h.get('cgOverlayTitle').textContent,'Tie game!');
h.get('cgChooseAgain').click();h.get('cgStreak').click();for(let i=0;i<3;i++){h.get('cgAct').click();h.tick(1.6)}h.tick(30);assert(h.get('cgOverlayText').textContent.includes('3 in a row'));h.get('cgChooseAgain').click();h.get('cgMoving').click();h.get('cgAct').click();h.tick(2);assert.equal(h.api.state,'play');h.get('cgPause').click();assert.equal(h.api.state,'pause');h.get('cgResume').click();assert.equal(h.api.state,'play');console.log('Arcade demo UI, record, family handoff, streak, challenge and pause/resume passed.');

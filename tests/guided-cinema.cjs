const assert=require('node:assert/strict'),fs=require('node:fs');
const {plan,createPractice,createProgress,mount}=require('../dist/console-controls/guided-setup.js');
assert.deepEqual(plan('golf',{saved:true,repeat:true}),['resume','course','round','launch']);
assert.deepEqual(plan('golf',{practice:true,repeat:true}),['repeat','course','round','hole','launch']);
assert.deepEqual(plan('price',{repeat:true,learn:false}),['repeat','players','mode','length','launch']);
assert(!plan('price',{players:2,guest:true}).includes('price-pass'));
assert(plan('price',{players:2,ready:true}).includes('price-pass'));
assert.deepEqual(plan('twin',{guest:true}),['launch']);
let p=createPractice();for(let i=0;i<100;i++)assert.equal(p.push('twist',[0,9.81,0],[0,0,0],[0,1,0],.01),false,'still is not a twist');
for(let i=0;i<100;i++)assert.equal(p.push('twist',[0,9.81,0],[0,2,0],[0,-1,0],.01),false,'wrong orientation is not a blue-up twist');
for(let i=0;i<20;i++)assert.equal(p.push('twist',[0,9.81,0],[2,0,0],[0,1,0],.01),false,'off axis noise is not the requested turn');
let done=false;for(let i=0;i<25;i++)done=p.push('twist',[0,9.81,0],[0,2,0],[0,1,0],.01);assert(done);
p=createPractice();assert(!p.push('red',[0,-9.81,0],[0,0,0],[0,-1,0],1));
for(let i=0;i<46;i++)done=p.push('red',[0,-9.81,0],[0,0,0],[0,-1,0],.01);assert(done);
const mem=new Map(),storage={getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v)},progress=createProgress(storage);
progress.mark('ball:a','price');assert(createProgress(storage).seen('ball:a','price'));assert(!progress.seen('ball:b','price'));assert(!progress.seen('guest','price'));assert(!progress.seen('ball:a','golf'));
const faulty=createProgress({getItem(){throw Error('blocked')},setItem(){throw Error('blocked')}});faulty.mark('guest','price');assert(faulty.seen('guest','price'));

class Node{
 constructor(doc){this.doc=doc;this.dataset={};this.attrs={};this.children=[];this.listeners={};this.open=false;this.hidden=false;this.disabled=false;this.style={backgroundImage:'',setProperty(){},removeProperty(){}};this.classList={toggle(){}};this.textContent='';}
 setAttribute(k,v){this.attrs[k]=v;} getAttribute(k){return this.attrs[k]||null;} focus(){} scrollIntoView(){} addEventListener(k,fn){this.listeners[k]=fn;}
 click(){this.listeners.click?.();this.onclick?.();} dispatchEvent(e){this.listeners[e.type]?.(e);}
 showModal(){this.open=true;} close(){this.open=false;} append(...n){this.children.push(...n);} replaceChildren(){this.children=[];}
 querySelector(s){if(this.id==='bzGuidedSetup')return this.doc[s]??=new Node(this.doc);if(this.id==='golfCourses')return this.children.find(b=>b.attrs['aria-pressed']==='true');if(s==='span')return this.children[0]||null;return null;}
 querySelectorAll(s){return this.children;}
 set innerHTML(html){this.html=html;for(const m of html.matchAll(/id="([^"]+)"/g)){this.doc.getElementById(m[1]);}}
 get selectedOptions(){return this.options?.filter(o=>String(o.value)===String(this.value));}
}
const doc={nodes:{},hidden:false,createElement(){return new Node(doc)},getElementById(id){return this.nodes[id]??=Object.assign(new Node(this),{id})},addEventListener(){},querySelector(){return null}};doc.body=new Node(doc);doc.body.append=el=>{doc.nodes[el.id]=el;};
const n=id=>doc.getElementById(id),list=(id,opts,value)=>{n(id).options=opts.map(([value,textContent])=>({value,textContent}));n(id).value=value;};
list('pricePeople',[['1','Solo'],['2','2 players']],'1');list('priceEdition',[['party','Normal'],['daily','Daily']],'party');list('priceLength',[['quick','Quick'],['long','Long']],'quick');
let launches=0;n('priceStartDemo').onclick=()=>launches++;n('priceStartBall').onclick=()=>launches++;
let timers=[],now=0;const win={BallZInstructionGate:{create:o=>require('../dist/console-controls/instruction-gate.js').create({...o,now:()=>now,visible:()=>!doc.hidden})},navigator:{},localStorage:storage,performance:{now:()=>now},setTimeout:f=>timers.push(f),BallZConnectionUX:{snapshot:()=>({supported:false})}};
const guide=mount(win,doc),step=()=>n('bzGuidedSetup').dataset.step;
function select(){now+=2300;guide.action('select');}function nextTimer(){assert.equal(timers.length,0,'practice never schedules an advance');select();}
guide.observe('price',false,{profile:'guest'});assert.equal(step(),'players');assert.deepEqual(n('bzGuideChoices').children.map(b=>b.dataset.kidPlayers),['1','2']);select();assert.equal(step(),'mode');select();assert.equal(step(),'length');select();assert.equal(step(),'price-aim');
assert.equal(n('bzGuideTitle').textContent,'Change your guess');
// A touch lesson demonstrates the actual on-screen action via click.
n('bzGuideVisual').querySelector=()=>({textContent:''});select();nextTimer();assert.equal(step(),'price-lock');select();nextTimer();assert.equal(step(),'price-duel');select();nextTimer();assert.equal(launches,1);assert(!guide.open);
guide.observe('home',false,{profile:'guest'});guide.observe('price',false,{profile:'guest',preferred:true});assert.equal(step(),'repeat');select();assert.equal(launches,2);
guide.observe('home',false,{profile:'guest'});
// Separate physical ball always gets the motion lesson unless it opts out.
guide.observe('price',true,{profile:'ball:new'});select();select();select();assert.equal(step(),'price-aim');now+=2300;
for(let i=0;i<25;i++)guide.sample([0,9.81,0],[0,2,0],[0,1,0],.01);assert.equal(n('bzGuideFeedback').textContent,'Tap green');guide.action('select');assert.equal(step(),'price-aim','immediate green ignored');nextTimer();assert.equal(step(),'price-lock');
select();assert.equal(step(),'price-duel');now+=2300;guide.action('left');nextTimer();assert.equal(launches,3);
// An instant solo demo shares the cinematic loader and has recovery actions if loading fails.
guide.observe('home',false,{profile:'guest'});global.page='price';global.priceLoading=true;
win.BallZQuickPriceDemo={pending:true,available:()=>true,start:()=>true};
guide.observe('',false,{profile:'guest'});assert(guide.open);assert.equal(step(),'launch');assert.equal(n('bzGuideTitle').textContent,'Getting your game ready…');
global.priceLoading=false;win.BallZQuickPriceDemo.pending=false;n('priceLobbyStatus').textContent='Could not load photos';
guide.observe('price',false,{profile:'guest'});assert.equal(n('bzGuideTitle').textContent,'Couldn’t start the demo');
now+=2300;guide.action('right');select();assert.equal(step(),'players');guide.observe('home',false,{profile:'guest'});delete global.page;delete global.priceLoading;
for(const f of ['index','putt-club']){const html=fs.readFileSync('dist/'+f+'.html','utf8');assert(html.includes('guided-cinema.css?v='));assert(html.indexOf('guided-setup.js?')<html.indexOf('menu-controls.js?'));}
console.log('Guided selections, demo-specific lessons, real-movement feedback, identity isolation, quick play and direct native launch passed.');
const {mount:mountPutt,lessons:puttLessons}=require('../dist/console-controls/putt-space-prompt.js');
class PuttNode{
 constructor(){this.dataset={};this.attrs={};this.open=false;this.listeners={};this.isConnected=true;this.children=[];this.nodes={};this.classList={toggle(){}};}
 setAttribute(k,v){this.attrs[k]=v;} focus(){} addEventListener(k,fn){this.listeners[k]=fn;}
 showModal(){this.open=true;} close(){this.open=false;} querySelector(s){return this.nodes[s]??=new PuttNode();} append(...n){this.children.push(...n);} replaceChildren(){this.children=[];}
}
const dialog=new PuttNode(),puttDoc={createElement:tag=>tag==='dialog'?dialog:new PuttNode(),activeElement:new PuttNode(),body:new PuttNode()};
let puttLaunches=0,space='compact';
const putt=mountPutt({localStorage:storage},puttDoc,{get:()=>space,set:v=>{space=v}});
putt.observe('golf',true,'ball:putt-one');putt.show(s=>{assert.equal(s.style,'roll');puttLaunches++;});putt.action('select');
for(let i=0;i<puttLessons('roll').length;i++){putt.action('select');}assert.equal(puttLaunches,1);
putt.show(()=>puttLaunches++);putt.action('select');assert.equal(dialog.dataset.step,'ready');assert.equal(dialog.querySelector('#bzSpaceCopy').textContent,'Clear floor. Soft stop.');assert.equal(puttLaunches,1);putt.action('select');assert.equal(puttLaunches,2);
putt.observe('golf',true,'ball:putt-two');putt.show(()=>puttLaunches++);putt.action('select');assert.equal(dialog.dataset.step,'lesson');putt.observe('home',true);assert(!putt.open);
console.log('Returning Putt Club players retain explicit safety confirmation and can review their controls; separate ball profiles stay isolated.');

guide.observe('home',false,{profile:'guest'});guide.observe('price',true,{profile:'ball:back-test'});select();select();select();assert.equal(step(),'price-aim');select();assert.equal(step(),'price-lock');
now+=2300;guide.action('left');assert.equal(step(),'price-aim');select();select();assert.equal(step(),'price-duel');
now+=2300;guide.action('menu');assert.equal(step(),'price-lock');select();assert.equal(step(),'price-duel');
now+=2300;guide.action('right');assert.equal(step(),'price-duel','red does not complete the blue lesson');guide.action('left');now+=1000;guide.action('right');assert.equal(step(),'price-lock','red goes back after completing a final two-color lesson');
console.log('Guided setup: one intentional tap, reading window, shake or red rewinds exactly one instruction.');

const launchesBeforeSkip=launches;guide.action('back');assert.equal(step(),'launch','one toss skips remaining instructions');assert.equal(launches,launchesBeforeSkip,'skip never launches a game');select();assert.equal(launches,launchesBeforeSkip+1);

// The ordinary player route requires a connected ball even in a non-BLE browser.
guide.observe('home',false,{profile:'guest'});win.BallZDevDemo=false;const before=launches;
guide.observe('price',false,{profile:'guest',preferred:true});assert.equal(step(),'repeat');select();
assert.equal(step(),'launch');assert.equal(launches,before);assert.equal(n('bzGuideChoices').children.length,0);
assert(n('bzGuideCopy').textContent.includes('connect your ball'));
console.log('Public guided entry never falls back to a keyboard demo.');

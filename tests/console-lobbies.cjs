const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {menuRoute,create}=require('../dist/console-controls/lobby-controls.js');
const state={visible:true,lobby:true,golfState:'lobby',priceLoading:false,priceSession:false,round:false};
for(const route of ['home','golf','price','color','spin'])assert.equal(menuRoute(route,state),route);
assert.equal(menuRoute('twin',{...state,twinMenu:true}),'twin');
assert.equal(menuRoute('twin',{...state,twinMenu:false}),'');
for(const route of ['remote','studio','tests','lab'])assert.equal(menuRoute(route,state),'');
for(const golfState of ['aim','power','rolling','hole','finished','paused'])assert.equal(menuRoute('golf',{...state,golfState}),'');
assert.equal(menuRoute('golf',{...state,lobby:false}),'');
assert.equal(menuRoute('price',{...state,priceLoading:true}),'');
assert.equal(menuRoute('price',{...state,priceSession:true}),'');
assert.equal(menuRoute('price',{...state,lobby:false}),'');
for(const route of ['color','spin'])assert.equal(menuRoute(route,{...state,round:true}),'');
for(const route of ['golf','price','color','spin'])assert.equal(menuRoute(route,{...state,visible:false}),'');
const cues=[],clicked=[];
class Node {
 constructor(tag='button',id='',matches=[]){this.tagName=tag.toUpperCase();this.id=id;this.selectors=matches;this.dataset={};this.attr={};this.hidden=false;this.disabled=false;this.children=[];this.set=new Set();this.classList={add:x=>this.set.add(x),remove:x=>this.set.delete(x)};this.textContent='';}
 setAttribute(k,v){this.attr[k]=v;}
 getAttribute(k){return this.attr[k]??null;}
 matches(q){return this.selectors.includes(q);}
 closest(q){if(q==='[hidden],[inert]')return this.hidden?this:null;if(q==='details')return null;return this.matches(q)?this:null;}
 getClientRects(){return [1];}
 focus(){doc.activeElement=this;}
 scrollIntoView(){}
 click(){clicked.push(this.id);}
 dispatchEvent(e){this.change=e.type;}
 addEventListener(k,f){this.listeners??={};this.listeners[k]=f;}
 append(...els){this.children.push(...els);}
 cloneNode(){return new Node('div');}
 querySelector(q){this.lookup??={};return this.lookup[q]??=new Node('span');}
 querySelectorAll(q){return this.children.filter(x=>x.matches(q)||'#'+x.id===q);}
}
const c1=new Node('button','clover',['#golfCourses button','#golfCourses']),c2=new Node('button','coral',['#golfCourses button','#golfCourses']);
c1.setAttribute('aria-pressed','true');
const r1=new Node('button','front',['.putt-round-choices button']),r2=new Node('button','back',['.putt-round-choices button']);r1.setAttribute('aria-pressed','true');
const practice=new Node('select','golfPractice');practice.hidden=true;
const resume=new Node('button','golfResumeRound');resume.hidden=true;
const play=new Node('button','golfStartBall'),demo=new Node('button','golfStartDemo');demo.hidden=true;
const people=new Node('select','pricePeople');people.options=[{value:'1'},{value:'2'},{value:'3'}];people.value='2';
const edition=new Node('select','priceEdition');edition.options=[{value:'party'},{value:'daily'}];edition.value='party';
const pricePlay=new Node('button','priceStartBall'),color=new Node('button','colorStart'),spin=new Node('button','spinStart');
const pages={golf:new Node('section','golf'),price:new Node('section','price'),color:new Node('section','color'),spin:new Node('section','spin')};
pages.golf.append(c1,c2,r1,r2,practice,resume,play,demo);pages.price.append(people,edition,pricePlay);pages.color.append(color);pages.spin.append(spin);
const doc={getElementById:id=>pages[id],createElement:t=>new Node(t)};
const lobby=create(doc,new Node('div'),()=>{},a=>cues.push(a));
lobby.render('golf',true,true,true);assert.equal(doc.activeElement,c1);
lobby.handle('right');assert.equal(doc.activeElement,c2);
lobby.handle('select');assert.equal(clicked.at(-1),'coral');assert.equal(doc.activeElement,r1,'course confirmation advances to round choice');
lobby.handle('right');assert.equal(doc.activeElement,r2);
lobby.handle('select');assert.equal(clicked.at(-1),'back');assert.equal(doc.activeElement,play,'round confirmation advances to Play');
lobby.handle('select');assert.equal(clicked.at(-1),'golfStartBall');assert.deepEqual(cues,['right','select','right','select','select']);
lobby.render('',false,true,false);assert(!play.set.has('bz-lobby-focus'));assert.equal(lobby.handle('select'),false);
resume.hidden=false;lobby.render('golf',true,true,true);assert.equal(doc.activeElement,resume,'saved round receives first controller focus');lobby.handle('select');assert.equal(clicked.at(-1),'golfResumeRound');lobby.render('',false,true,false);resume.disabled=true;lobby.render('golf',true,true,true);assert.equal(doc.activeElement,c1,'unavailable saved round does not steal focus');lobby.render('',false,true,false);
const passportHole=new Node('button','passport-hole',['.putt-passport-grid button']);passportHole.dataset.passportHole='4';pages.golf.append(passportHole);
lobby.render('golf',true,true,true);lobby.followPointer(passportHole);lobby.handle('select');assert.equal(clicked.at(-1),'passport-hole');assert.equal(doc.activeElement,play,'passport choice advances to explicit start');lobby.render('',false,true,false);
lobby.render('price',true,true,true);assert.equal(doc.activeElement,people);lobby.handle('select');assert.equal(people.value,'3');assert.equal(people.change,'change');
lobby.handle('select');assert.equal(people.value,'1');lobby.handle('right');assert.equal(doc.activeElement,edition);
lobby.handle('select');assert.equal(edition.value,'daily');lobby.handle('right');assert.equal(doc.activeElement,pricePlay);
lobby.handle('select');assert.equal(clicked.at(-1),'priceStartBall');
lobby.render('color',true,true,true);assert.equal(doc.activeElement,color);lobby.handle('select');assert.equal(clicked.at(-1),'colorStart');
lobby.render('spin',true,true,true);assert.equal(doc.activeElement,spin);lobby.handle('select');assert.equal(clicked.at(-1),'spinStart');
lobby.render('spin',false,true,true);assert(!spin.set.has('bz-lobby-focus'));
const returning=create(doc,new Node('div'),()=>{},()=>{},null,()=>true);
returning.render('golf',true,true,true);assert.equal(doc.activeElement,play,'remembered regular setup receives Play focus');
returning.render('',false,true,false);resume.disabled=false;
returning.render('golf',true,true,true);assert.equal(doc.activeElement,resume,'saved round outranks remembered setup');
returning.render('',false,true,false);returning.render('price',true,true,true);assert.equal(doc.activeElement,pricePlay,'remembered Price setup receives Play focus');returning.render('',false,true,false);
const js=fs.readFileSync('dist/console-controls/menu-controls.js','utf8');
assert(js.includes('return {home:navigable()'));assert(js.includes('const navigable=()=>onMenu()||!!extraRoute()'));assert(js.includes("if(action==='back'||action==='menu'){cue('back');showPage('home');sync();return;}"));
assert(js.includes('if(transfer&&onMenu()&&session.listening)enable'));
// Exercise the live sync routine: every route change drops both an inline
// menu's pending selection and stale detector input, while an unchanged route
// leaves them alone. Reconnects still discard ownership of the previous ball.
{
 const events=[];let route='home',extra='',id='ball-one',time=10;
 const ctx={environment:()=>({ready:true}),now:()=>time,connectedId:()=>id,menuRoute:()=>route,extraRoute:()=>extra,window:{BallZDirectMenu:{reset:()=>events.push('direct')}},session:{mouse:(t,why)=>events.push(['mouse',t,why]),environment:()=>{},resetPipeline:t=>events.push(['pipeline',t])}};
 vm.createContext(ctx);vm.runInContext(js.slice(js.indexOf(' let lastDeviceId=null,lastMenu='),js.indexOf(' function clearFocus()')),ctx);
 ctx.sync();assert.deepEqual(events,[['mouse',10,'connection'],'direct',['pipeline',10]]);events.length=0;
 ctx.sync();assert.deepEqual(events,[]);
 route='golf';time=20;ctx.sync();assert.deepEqual(events,['direct',['pipeline',20]]);events.length=0;
 route='';extra='racing';time=30;ctx.sync();assert.deepEqual(events,['direct',['pipeline',30]]);events.length=0;
 ctx.sync();assert.deepEqual(events,[]);id='ball-two';time=40;ctx.sync();assert.deepEqual(events,[['mouse',40,'connection']]);
}
assert(js.includes('if(!navigable()||'));
for(const name of ['index.html','putt-club.html']){
 const html=fs.readFileSync('dist/'+name,'utf8');assert(html.indexOf('lobby-controls.js?')>=0&&html.indexOf('lobby-controls.js?')<html.indexOf('menu-controls.js?'));assert(html.includes('lobby-shell.css?v=5'));
}
console.log('Lobby menus: state gates, course -> round -> play, option cycling, gesture focus, idle menus including Twin gate, game/utility isolation, remote transfer and route reset passed.');

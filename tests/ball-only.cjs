const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {surface,stepIndex,mount}=require('../dist/console-controls/ball-only.js');
const price={page:'price',pricePhysical:true,priceState:'playing',ready:true};
assert.equal(surface(price),'');
assert.equal(surface({...price,pricePaused:true}),'price-resume');
assert.equal(surface({...price,priceLoading:true}),'price-loading');
assert.equal(surface({...price,priceState:'finished'}),'price-results');
assert.equal(surface({...price,priceState:'finished',bonusScreen:'ready'}),'');
assert.equal(surface({...price,priceState:'finished',bonusScreen:'playing',bonusPause:'manual'}),'price-bonus-resume');
assert.equal(surface({...price,priceState:'finished',bonusScreen:'result'}),'price-bonus-result');
assert.equal(surface({...price,pricePhysical:false}),'price-demo');
assert.equal(surface({page:'golf',ready:true}),'');
assert.equal(surface({page:'twin',twinPending:true}),'');
assert.equal(surface({page:'twin',twinPending:false}),'twin-live');
assert.equal(surface({page:'remote',remote:false}),'tools');
assert.equal(surface({page:'remote',remote:true}),'');
assert.equal(stepIndex(0,-1,3),0);assert.equal(stepIndex(2,1,3),2);
class El{
 constructor(tag,doc){this.tagName=tag.toUpperCase();this.doc=doc;this.children=[];this.hidden=false;this.disabled=false;this.isConnected=true;this.open=false;this.handlers={};this.classList={add(){},remove(){},toggle(){}};this.textContent='';this.value='';this.type=''}
 append(...a){this.children.push(...a)}
 replaceChildren(){this.children=[]}
 setAttribute(){}
 getAttribute(){return null}
 closest(q){return q.includes('[hidden]')&&this.hidden?this:null}
 getClientRects(){return this.hidden?[]:[{}]}
 focus(){this.doc.activeElement=this}
 scrollIntoView(){}
 addEventListener(k,f){this.handlers[k]=f}
 click(){this.handlers.click?.();this.onclick?.()}
 showModal(){this.open=true}
 close(){this.open=false}
 dispatchEvent(e){this.handlers[e.type]?.(e)}
}
const doc={ids:{},createElement(t){return new El(t,this)},getElementById(id){return this.ids[id]||null}};doc.body=doc.createElement('body');
let state={...price,pricePaused:true},home=0,resume=0,bonus=0;
function control(id,tag='button',fn){const el=doc.createElement(tag);el.id=id;el.onclick=fn;doc.ids[id]=el;return el}
control('priceResume','button',()=>resume++);
control('priceBonusEnter','button',()=>bonus++);
control('priceReplay','button',()=>{});
control('priceFinishLobby','button',()=>{});
control('priceBonusResume','button',()=>resume++);
const a=mount({document:doc,window:{Event},state:()=>state,cue(){},goHome(){home++;state={page:'home',ready:true}}});
a.render(true);a.handle('select');assert.equal(resume,1);
state={...price,priceState:'finished'};a.render(true);assert.equal(a.priceOwns(),true);a.handle('select');assert.equal(bonus,1);
a.handle('back');assert.equal(home,1);
state={page:'twin',twinPending:false,ready:true};a.render(true);
a.handle('back');assert.equal(home,1,'live toss must not quit Twin');
a.handle('select');assert.equal(a.context(),'twin-menu');
a.handle('right');a.handle('select');assert.equal(home,2,'green selects Arcade in Twin menu');
const input=control('bzNickname','input');input.type='text';input.value='Ace';let saved=0;input.form={requestSubmit(){saved++}};
a.activate(input);assert.equal(a.context(),'ball-keyboard');a.handle('select');assert.equal(saved,1);assert.equal(input.value,'Ace');
a.activate(input);a.handle('back');assert.equal(saved,1);
const source=fs.readFileSync('dist/app.js','utf8'),pause=source.slice(source.indexOf('function arcadeMenuChoose('),source.indexOf('function arcadeRoundMenu('));
let picked=-1;const buttons=[0,1,2].map(i=>({classList:{toggle(){}},focus(){},click(){picked=i}})),context={arcadeMenuFocus:0,arcadeGameDialog:{querySelectorAll:()=>buttons},window:{}};
vm.runInNewContext(pause+';arcadeMenuTap("red");arcadeMenuTap("groove")',context);assert.equal(picked,1);
vm.runInNewContext('arcadeMenuTap("red");arcadeMenuTap("groove")',context);assert.equal(picked,2);
vm.runInNewContext('arcadeMenuTap("blue");arcadeMenuTap("groove")',context);assert.equal(picked,1,'blue is left');
console.log('Ball-only route ownership, result/resume, Twin, keyboard, pause focus passed.');

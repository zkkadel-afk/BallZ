const assert=require('node:assert/strict'),fs=require('node:fs');
const {priceChoices,menuRoute}=require('../dist/console-controls/lobby-controls.js');
// Actual controls remain the data source, including dynamically changed lengths.
class El{
 constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.attrs={};this.hidden=false;this.disabled=false;this.textContent='';}
 append(...nodes){this.children.push(...nodes);for(const e of nodes)e.parentElement=this;}
 after(el){const at=this.parentElement.children.indexOf(this);this.parentElement.children.splice(at+1,0,el);el.parentElement=this.parentElement;}
 setAttribute(k,v){this.attrs[k]=v;}
 getAttribute(k){return this.attrs[k]??null;}
 addEventListener(k,f){this[k]=f;}
 querySelector(){return null;}
 dispatchEvent(e){this[e.type]?.();}
}
const root=new El('div'),fields={};const init=(id,entries,selected)=>{let el=new El('select');el.options=entries.map(([value,textContent])=>({value,textContent}));el.value=selected;el.id=id;root.append(el);fields[id]=el;return el;};
const people=init('pricePeople',[['1','Solo'],['2','2 players']],'2'),edition=init('priceEdition',[['party','Classic Game'],['daily','Daily Challenge']],'party'),length=init('priceLength',[['quick','Quick · 6 rounds'],['long','Long · 18 rounds']],'quick');
people.change=()=>{length.options[0].textContent=people.value==='1'?'Quick · 5 rounds':'Quick · 6 rounds';};
const tiles=priceChoices({getElementById:id=>fields[id],createElement:tag=>new El(tag)});
const group=id=>root.children[root.children.indexOf(fields[id])+1];
assert(people.hidden&&edition.hidden&&length.hidden);assert.deepEqual(group('priceEdition').children.map(b=>b.textContent),['Classic Game','Daily Challenge']);assert.equal(group('pricePeople').children[1].attrs['aria-pressed'],'true');
group('pricePeople').children[0].click();assert.equal(people.value,'1');assert.equal(group('priceLength').children[0].textContent,'Quick · 5 rounds');
assert.equal(group('pricePeople').children[0].attrs['aria-pressed'],'true');
group('priceEdition').children[1].click();assert.equal(edition.value,'daily');
length.options[1].disabled=true;tiles.update();assert.equal(group('priceLength').children[1].disabled,true);
assert.equal(menuRoute('golf',{visible:true,lobby:false,golfState:'aim'}),'');
const m=fs.readFileSync('dist/console-controls/menu-controls.js','utf8');
assert(m.includes('if(practice.open){practiceAction(action);return;}'));
// The first deliberate gesture is recognized before an advance is allowed;
// input during success feedback is ignored; a short timer advances. The actual timing, shake,
// skip and hidden-tab behaviors are exercised in connect-intro-ball-skip.cjs.
assert(m.includes('if(practiceAdvancing)return;')&&m.includes('practiceAdvanceTimer=setTimeout('));
assert(m.includes('practiceRead?.reset()')&&m.includes('practice.dataset.move=move[0]')&&m.includes('practice.showModal()'));
assert(!m.includes('if(guideDevice&&onMenu()&&ball()'),'no mandatory activation/practice shake');
assert(m.includes('data-move')===false||m.includes('practice.dataset.move'));
const g=fs.readFileSync('dist/console-controls/game-guides.js','utf8');
assert(g.includes('physical&&step.tap')&&g.includes('p!==key||blocked')&&g.includes('readGate?.confirm()'));
console.log('V53: mirrored native price choices, dynamic labels, disabled options, exclusive game state, guarded physical tutorial advance passed.');

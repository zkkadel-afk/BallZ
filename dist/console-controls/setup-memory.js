/* Last regular lobby choices, per existing player identity. UI-only.
   Never saves/changes a round, starts a game, or touches Play Space/roll settings. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BallZSetupMemory=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const key='ballz-lobby-setup-v1:',validKey=k=>typeof k==='string'&&(k==='guest'||k.startsWith('ball:'));
 const worlds=['meadow','lagoon','desert','sunset','night'];
 const routes=['9','back','18'],difficulties=['club','relaxed','expert'],players=['1','2','3','4'],editions=['party','daily','family'],lengths=['quick','standard','long'];
 function clean(route,value){
  if(!value||typeof value!=='object')return null;
  if(route==='golf'&&worlds.includes(value.world)&&routes.includes(value.round)&&difficulties.includes(value.difficulty))
   return {world:value.world,round:value.round,difficulty:value.difficulty};
  if(route==='price'&&players.includes(value.players)&&(editions.includes(value.edition)||value.edition==='online')&&lengths.includes(value.length))
   return {players:value.players,edition:value.edition==='online'?'party':value.edition,length:value.length};
  return null;
 }
 function createStore(storage){
  const memory=new Map();
  function read(profile,route){
   if(!validKey(profile))return null;
   const id=key+profile+':'+route;
   if(!memory.has(id)){let data=null;try{data=JSON.parse(storage?.getItem(id)||'null');}catch{}memory.set(id,clean(route,data));}
   return clean(route,memory.get(id));
  }
  function write(profile,route,value){
   const data=clean(route,value);if(!validKey(profile)||!data)return false;
   const id=key+profile+':'+route;memory.set(id,data);
   try{storage?.setItem(id,JSON.stringify(data));}catch{}
   return true;
  }
  return {read,write};
 }
 function create({store,read,apply}){
  let page='',owner=undefined,edited=false,preferred='',active='',applying=false;
  function observe(route,profile,actualPage){
   if(actualPage!==page){page=actualPage;owner=undefined;edited=false;preferred='';}
   if(route!=='golf'&&route!=='price'){active='';preferred='';return false;}
   active=route;
   // Wait for the real connection identity; don't overwrite any choice
   // edited while that connection was in progress.
   if(profile==null||owner===profile)return false;
   owner=profile;preferred='';
   if(edited)return false;
   const data=store.read(profile,route);
   if(!data)return false;
   // A practice session or the roll lab selection always wins over memory.
   if(route==='golf'&&read(route)?.round==='1')return false;
   applying=true;
   try{if(!apply(route,data))return false;preferred=route;return true;}
   finally{applying=false;}
  }
  function edit(route){if(!applying&&route===active){edited=true;preferred='';}}
  function start(route,profile){
   if(applying||!validKey(profile))return false;
   edit(route);
   return store.write(profile,route,read(route));
  }
  return {observe,edit,start,preferredStart:route=>preferred===route&&!edited};
 }
 function mount({document:doc,storage,profile,route}){
  const get=id=>doc.getElementById(id);
  const read=id=>id==='golf'?{
   world:get('golfCourses')?.querySelector('button[aria-pressed="true"]')?.dataset.world,
   round:get('golfLength')?.value,difficulty:get('golfDifficulty')?.value
  }:{players:get('pricePeople')?.value,edition:get('priceEdition')?.value,length:get('priceLength')?.value};
  function change(id,value){
   const el=get(id);if(!el||![...el.options].some(o=>o.value===value&&!o.disabled))return false;
   if(el.value!==value){el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));}
   return true;
  }
  function apply(id,data){
   if(id==='golf'){
    if(get('golfLength')?.value==='1')return false;
    const card=[...(get('golfCourses')?.querySelectorAll('button[data-world]')||[])].find(e=>e.dataset.world===data.world);
    if(!card)return false;
    if(card.getAttribute('aria-pressed')!=='true')card.click();
    return change('golfLength',data.round)&&change('golfDifficulty',data.difficulty);
   }
   return change('pricePeople',data.players)&&change('priceEdition',data.edition)&&change('priceLength',data.length);
  }
  const api=create({store:createStore(storage),read,apply});
  // The existing native buttons and selects remain the only source of truth.
  doc.addEventListener('click',e=>{
   const r=route(),target=e.target.closest?.('button,summary');if(!target||target.disabled||target.hidden)return;
   if(r==='golf'&&['golfStartBall','golfStartDemo'].includes(target.id)||r==='price'&&['priceStartBall','priceStartDemo'].includes(target.id)){api.start(r,profile());return;}
   if(r==='golf'&&target.matches('#golfCourses button,.putt-round-choices button,[data-golf-difficulty]')||r==='price'&&target.hasAttribute('data-bz-price-choice'))api.edit(r);
  },true);
  doc.addEventListener('change',e=>{
   const r=route(),id=e.target.id;
   if(r==='golf'&&['golfLength','golfDifficulty','golfPractice','golfPlaySpace','golfRollOpt'].includes(id)||r==='price'&&['pricePeople','priceEdition','priceLength'].includes(id))api.edit(r);
  },true);
  return api;
 }
 return {clean,createStore,create,mount};
});

/* Local per-ball records. No player accounts, connection changes, or gameplay.
   Existing browser-wide scores are deliberately not imported: their ball is unknown. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZPlayerProfile=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const games=[
  {id:'golf',name:'Putt Club',art:'putt-club'},
  {id:'price',name:'Price This!',art:'price-this'},
  {id:'color',name:'Color Rush',art:'color-rush'},
  {id:'spin',name:'Spin Vault',art:'spin-vault'},
  {id:'twin',name:'Ball Twin',art:'ball-twin'},
  {id:'bowling',name:'Bowling Club',art:'bowling',inGame:true},
  {id:'trivia',name:'Trivia',art:'trivia',inGame:true},
  {id:'racing',name:'Racing',art:'racing',inGame:true},
  {id:'court-games',name:'Basketball',art:'basketball',inGame:true}
 ];
 const retiredIds=new Set(['color','spin']),activeGames=games.filter(g=>!retiredIds.has(g.id));
 const ids=new Set(games.map(g=>g.id)),courses=['Clover Hills','Coral Keys','Copper Canyon','Sunset Pier','Midnight Circuit'];
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),finite=n=>typeof n==='number'&&Number.isFinite(n),integer=n=>finite(n)&&Number.isInteger(n);
 const oneOf=(v,values)=>values.includes(v),text=v=>typeof v==='string'&&v.length>0&&v.length<60;
 const score=n=>finite(n)&&n>=0&&n<=10000000;
 const validMini=(game,n)=>game==='color'?integer(n)&&n>=0&&n<=10000:game==='spin'?finite(n)&&n>=0&&n<=8:false;
 function golfRecord(r){
  if(!r||!integer(r.course)||r.course<0||r.course>=courses.length||!oneOf(r.difficulty,['relaxed','club','expert'])||!oneOf(r.route,['1','9','back','18'])||!integer(r.offset)||r.offset<0||r.offset>=18||!integer(r.strokes)||r.strokes<1||r.strokes>100000||!integer(r.par)||r.par<1||r.par>1000)return null;
  if(r.route!=='1'&&r.offset!==(r.route==='back'?9:0))return null;
  return {course:r.course,difficulty:r.difficulty,route:r.route,offset:r.offset,strokes:r.strokes,par:r.par};
 }
 function holeRecord(r){
  if(!r||!integer(r.course)||r.course<0||r.course>=courses.length||!integer(r.hole)||r.hole<0||r.hole>=18||!oneOf(r.difficulty,['relaxed','club','expert'])||!integer(r.strokes)||r.strokes<1||r.strokes>9999)return null;
  return {course:r.course,hole:r.hole,difficulty:r.difficulty,strokes:r.strokes};
 }
 const holeKey=r=>[r.course,r.hole,r.difficulty].join(':');
 function priceRecord(r){
  if(!r||!oneOf(r.mode,['party','daily','online','family'])||!text(r.provider)||!oneOf(r.length,['quick','standard','long'])||!integer(r.players)||r.players<1||r.players>4||!integer(r.rounds)||r.rounds<1||r.rounds>100||!score(r.score))return null;
  return {mode:r.mode,provider:r.provider,length:r.length,players:r.players,rounds:r.rounds,score:Math.round(r.score)};
 }
 const ballKey=key=>typeof key==='string'&&key.startsWith('ball:')&&key.length>5;
 const nickname=value=>typeof value==='string'?Array.from(value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/gu,' ').trim()).slice(0,24).join(''):'';
 const golfKey=r=>[r.course,r.difficulty,r.route,r.offset].join(':');
 const priceKey=r=>[r.mode,r.provider,r.length,r.players,r.rounds].join(':');
 function clean(raw){
  const favorites=Array.isArray(raw?.favorites)?[...new Set(raw.favorites.filter(id=>ids.has(id)))]:[];
  const golf=[],price=[],golfSeen=new Set(),priceSeen=new Set(),holes=new Map();
  for(const r of Array.isArray(raw?.holes)?raw.holes:[]){const v=holeRecord(r);if(v&&(!holes.has(holeKey(v))||v.strokes<holes.get(holeKey(v)).strokes))holes.set(holeKey(v),v);}
  for(const r of Array.isArray(raw?.golf)?raw.golf:[]){const v=golfRecord(r);if(v&&!golfSeen.has(golfKey(v))){golfSeen.add(golfKey(v));golf.push(v);}}
  for(const r of Array.isArray(raw?.price)?raw.price:[]){const v=priceRecord(r);if(v&&!priceSeen.has(priceKey(v))){priceSeen.add(priceKey(v));price.push(v);}}
  const aces=Array.isArray(raw?.aces)?[...new Set(raw.aces.filter(x=>typeof x==='string'&&/^[0-4]:(?:[0-9]|1[0-7])$/.test(x)))]:[];
  return {nickname:nickname(raw?.nickname),favorites,golf,price,aces,holes:[...holes.values()],color:validMini('color',raw?.color)?raw.color:null,spin:validMini('spin',raw?.spin)?raw.spin:null,exactPrice:raw?.exactPrice===true};
 }
 function createStore(storage){
  const prefix='ballz-player-stats-v1:',cache=new Map();
  function get(key){if(!cache.has(key)){let raw;try{raw=JSON.parse(storage?.getItem(prefix+key)||'null');}catch{}cache.set(key,clean(raw));}return cache.get(key);}
  function write(key,p){if(key==null)return;cache.set(key,p);try{storage?.setItem(prefix+key,JSON.stringify(p));}catch{}}
  const read=key=>key==null?clean(null):clean(get(key));
  function change(key,apply){if(key==null)return false;const p=get(key);if(!apply(p))return false;write(key,p);return true;}
  function bestFormat(list,record,key,better){const i=list.findIndex(v=>key(v)===key(record));if(i>=0&&!better(record,list[i]))return false;if(i>=0)list.splice(i,1);list.unshift(record);return true;}
  return {
   read,
   setNickname(key,value){if(!ballKey(key)||typeof value!=='string')return false;const name=nickname(value);return change(key,p=>{if(p.nickname===name)return false;p.nickname=name;return true;});},
   toggleFavorite(key,id){return change(key,p=>{if(!ids.has(id)||retiredIds.has(id))return false;const i=p.favorites.indexOf(id);if(i<0)p.favorites.push(id);else p.favorites.splice(i,1);return true;});},
   mini(key,id,value){return change(key,p=>{if(!validMini(id,value)||p[id]!=null&&value<=p[id])return false;p[id]=value;return true;});},
   hole(key,course,hole,strokes,difficulty){return change(key,p=>{
    if(!integer(course)||course<0||course>4||!integer(hole)||hole<0||hole>17||!integer(strokes)||strokes<1||strokes>9999)return false;
    const entry=holeRecord({course,hole,strokes,difficulty}),changed=entry?bestFormat(p.holes,entry,holeKey,(a,b)=>a.strokes<b.strokes):false;
    const id=course+':'+hole;if(strokes===1&&!p.aces.includes(id)){p.aces.push(id);return true;}return changed;
   });},
   golf(key,result){const r=golfRecord(result);return !!r&&change(key,p=>bestFormat(p.golf,r,golfKey,(a,b)=>a.strokes<b.strokes));},
   price(key,result,perfect=false){const r=priceRecord(result);return !!r&&change(key,p=>{const changed=bestFormat(p.price,r,priceKey,(a,b)=>a.score>b.score);if(perfect&&!p.exactPrice){p.exactPrice=true;return true;}return changed;});}
  };
 }
 // Only known, attributed results count. Old complete rounds prove that
 // their holes were played, but not their individual scores.
 function golfProgress(data,course,difficulty,route,offset){
  const p=clean(data),all=Array.from({length:90},()=>({played:false,aced:false,best:null}));
  function mark(c,h,s,d){
   const x=all[c*18+h];x.played=true;if(s===1)x.aced=true;
   if(d===difficulty&&Number.isFinite(s)&&(x.best==null||s<x.best))x.best=s;
  }
  for(const r of p.golf){const count=r.route==='18'?18:r.route==='1'?1:9;for(let i=0;i<count;i++)mark(r.course,r.offset+i,count===1?r.strokes:null,r.difficulty);}
  for(const h of p.holes)mark(h.course,h.hole,h.strokes,h.difficulty);
  for(const id of p.aces){const [c,h]=id.split(':').map(Number);mark(c,h,1,null);}
  const holes=all.slice(course*18,course*18+18);
  return {holes,played:holes.filter(h=>h.played).length,aces:holes.filter(h=>h.aced).length,total:all.filter(h=>h.played).length,next:holes.findIndex(h=>!h.played),roundBest:p.golf.find(r=>r.course===course&&r.difficulty===difficulty&&r.route===route&&r.offset===offset)?.strokes??null};
 }
 function golfLabel(r){const round=r.route==='1'?'Practice · Hole '+(r.offset+1):r.route==='back'?'Back 9':r.route==='18'?'All 18':'Front 9';return courses[r.course]+' · '+round+' · '+r.difficulty.charAt(0).toUpperCase()+r.difficulty.slice(1);}
 function priceLabel(r){return (r.players===1?'Solo':'Shared ball · '+r.players+' players')+' · '+r.rounds+' rounds · '+(r.mode==='daily'?'Daily Challenge':r.mode==='online'?'Retired grocery mode':r.mode==='family'?'Family Pace':'Classic Game');}
 function achievements(data,played=[]){
  const playedSet=new Set(played.filter(id=>ids.has(id)));
  const completed=data.golf.length+data.price.length>0||data.color!==null||data.spin!==null;
  return [
   {name:'First game',description:'Start any game.',earned:playedSet.size>0},
   {name:'Round complete',description:'Finish a scored game.',earned:completed},
   {name:'Hole in one',description:'Sink a putt in one stroke.',earned:data.aces.length>0},
   {name:'Under par',description:'Finish a full golf round under par.',earned:data.golf.some(r=>r.route!=='1'&&r.strokes<r.par)},
   {name:'Perfect price',description:'Guess the exact price in a completed game.',earned:data.exactPrice},
   {name:'Color streak',description:'Score 10 in one Color Rush round.',earned:(data.color??0)>=10},
   {name:'Vault unlocked',description:'Spin 8 full turns in one round.',earned:(data.spin??0)>=8},
   {name:'Arcade explorer',description:'Try the five original games.',earned:['golf','price','color','spin','twin'].every(id=>playedSet.has(id))}
  ];
 }
 // Physical runs must keep their starting ball. Reconnecting the same ball
 // or playing keyboard-only is fine; changing balls invalidates the result.
 function createAttribution(){
  const runs=new Map();
  function begin(game,token,key,physical){if(token!=null)runs.set(game,{token,key:physical?key:'guest',physical:!!physical,invalid:physical&&(key==null||key==='guest')});}
  function identity(key){if(key==null||key==='guest')return;for(const r of runs.values())if(r.physical&&r.key!==key)r.invalid=true;}
  function owner(game,token,key){const r=runs.get(game);if(!r||r.token!==token||r.invalid)return null;if(r.physical&&key!==r.key)return null;return r.key;}
  function checkpoint(game,token){const r=runs.get(game);return r?.token===token&&!r.invalid?r.key:null;}
  function end(game,token){if(runs.get(game)?.token===token)runs.delete(game);}
  return {begin,identity,owner,checkpoint,end};
 }
 function createPanel({document:doc,store,profile,played,panel,dock,cue}){
  const q=id=>doc.getElementById(id),content=q('bzPanelBody'),title=q('bzPanelTitle'),myBall=dock.querySelector('[data-bz-panel="controller"]');
  if(!panel||!content||!title||!myBall)return null;
  let tab='scores',signature='',root=null,editKey=null,draft='';
  function make(tag,cls,copy){const el=doc.createElement(tag);if(cls)el.className=cls;if(copy!=null)el.textContent=copy;return el;}
  function button(cls,copy,action){const b=make('button',cls,copy);b.type='button';b.dataset.remoteSafe='true';b.addEventListener('click',action);return b;}
  function back(){if(editKey!==null)cancelNickname();else{myBall.click();content.querySelector('#bzMyBall')?.focus({preventScroll:true});}}
  function progressEntry(){
   if(!panel.open||panel.dataset.panel!=='controller'||content.querySelector('#bzMyBall'))return;
   const slots=content.querySelector('.bz-ball-slots');if(!slots)return;
   const btn=button('bz-menu-action',null,open);btn.id='bzMyBall';btn.append(make('strong','','My progress'),make('span','','High scores, achievements & favorites'));slots.after(btn);
  }
  myBall.addEventListener('click',progressEntry);
  function open(){editKey=null;draft='';tab='scores';panel.dataset.panel='my-ball';title.textContent='My Ball';signature='';render(true,'tab-scores');}
  function rows(container,records,format,value,extra){
   if(!records.length)return;
   function row(r){const line=make('div','bz-player-result');const text=make('div');text.append(make('strong','',value(r)),make('span','',format(r)));if(extra)text.append(make('small','',extra(r)));line.append(text);return line;}
   container.append(row(records[0]));
   if(records.length>1){const more=make('details','bz-player-more');more.append(make('summary','','All other formats ('+(records.length-1)+')'));for(const r of records.slice(1))more.append(row(r));container.append(more);}
  }
  function scores(body,p){
   const intro=make('p','bz-player-caption','Personal bests from completed games.');body.append(intro);
   for(const game of activeGames){
    const card=make('article','bz-player-score'),heading=make('div','bz-player-score-head');
    const art=make('img','bz-player-art');art.src='console-shell/art/thumb/'+game.art+'.webp';art.alt='';heading.append(art);heading.append(make('h3','',game.name));card.append(heading);
    if(game.id==='golf'&&p.golf.length){rows(card,p.golf,golfLabel,r=>r.strokes+(r.strokes===1?' stroke':' strokes'),r=>r.strokes===r.par?'Even par':r.strokes<r.par?(r.par-r.strokes)+' under par':(r.strokes-r.par)+' over par');}
    else if(game.id==='price'&&p.price.length){rows(card,p.price,priceLabel,r=>r.score.toLocaleString()+' points',r=>r.players>1?'Best player on this shared ball':'');}
    else if(game.id==='color'&&p.color!==null)card.append(make('p','bz-player-value',p.color.toLocaleString()+(p.color===1?' match':' matches')));
    else if(game.id==='spin'&&p.spin!==null)card.append(make('p','bz-player-value',p.spin.toFixed(1)+' / 8 turns'));
    else card.append(make('p','bz-player-empty',game.id==='twin'?'Free play · no score':game.inGame?'Records in game':'No personal best yet'));
    if(game.id==='golf'&&p.aces.length)card.append(make('p','bz-player-aces',p.aces.length+(p.aces.length===1?' hole aced':' different holes aced')));
    body.append(card);
   }
  }
  function awards(body,p,history){
   const list=achievements(p,history).filter(a=>!['Color streak','Vault unlocked'].includes(a.name)).map(a=>a.name==='Arcade explorer'?{...a,description:'Try all six arcade games.',earned:['golf','racing','court-games','bowling','trivia','price'].every(id=>history.includes(id))}:a);body.append(make('p','bz-player-caption',list.filter(a=>a.earned).length+' of '+list.length+' earned'));
   for(const a of list){const row=make('article','bz-player-award');row.dataset.earned=String(a.earned);const mark=make('span','bz-player-award-mark',a.earned?'✓':'○');mark.setAttribute('aria-hidden','true');const copy=make('div');copy.append(make('strong','',a.name),make('span','',a.description));row.append(mark,copy,make('small','bz-player-award-state',a.earned?'Earned':'Not yet'));body.append(row);}
  }
  function favorites(body,p,key){
   body.append(make('p','bz-player-caption','Tap the star to save a favorite.'));
   for(const game of activeGames){const selected=p.favorites.includes(game.id),b=button('bz-player-favorite',null,()=>{if(profile()!==key||key==null){render(true);return;}if(store.toggleFavorite(key,game.id)){cue?.(selected?'back':'select');render(true,b.dataset.control);}});
    b.dataset.control='fav-'+game.id;b.setAttribute('aria-pressed',String(selected));b.setAttribute('aria-label',game.name+(selected?' · Remove favorite':' · Add favorite'));b.disabled=key==null;
    const art=make('img','bz-player-art');art.src='console-shell/art/thumb/'+game.art+'.webp';art.alt='';const star=make('span','bz-player-star',selected?'★':'☆');star.setAttribute('aria-hidden','true');b.append(art,make('strong','',game.name),star);body.append(b);}
  }
  function beginNickname(key,name){
   if(!ballKey(key)||profile()!==key)return;
   editKey=key;draft=name;render(true,'nickname-input');
  }
  function cancelNickname(){editKey=null;draft='';render(true,'nickname-edit');}
  function nicknameEditor(key){
   const form=make('form','bz-player-nickname-form');
   const label=make('label','','Nickname (optional)');label.htmlFor='bzNickname';form.append(label);
   const row=make('div','bz-player-nickname-row'),input=make('input','bz-player-nickname-input');
   input.id='bzNickname';input.type='text';input.maxLength=24;input.placeholder='Ball nickname';input.value=draft;input.autocomplete='off';input.dataset.control='nickname-input';
   input.addEventListener('input',()=>{draft=input.value;});
   const save=make('button','bz-player-nickname-save','Save');save.type='submit';save.dataset.control='nickname-save';save.dataset.remoteSafe='true';
   const cancel=button('bz-player-nickname-cancel','Cancel',cancelNickname);cancel.dataset.control='nickname-cancel';row.append(input,save,cancel);form.append(row);
   if(store.read(key).nickname)form.append(make('small','','Leave blank to remove the nickname.'));
   form.addEventListener('submit',event=>{
    event.preventDefault();if(profile()!==key||editKey!==key){cancelNickname();return;}
    store.setNickname(key,input.value);cue?.('select');cancelNickname();
   });
   return form;
  }
  function render(force=false,focusId){
   if(!panel.open||panel.dataset.panel!=='my-ball')return;
   const key=profile();if(editKey!==null&&editKey!==key){editKey=null;draft='';}const p=store.read(key),history=played(key)||[],next=JSON.stringify([key,p,history,tab,editKey]);if(!force&&signature===next)return;signature=next;
   const before=focusId||doc.activeElement?.dataset?.control;
   root=make('div','bz-player-panel');
   const top=make('div','bz-player-top'),bb=button('bz-player-back','Back to My Ball',back);bb.dataset.control='back';
   const identity=make('div','bz-player-identity');const identityName=make('span','bz-player-name',key==null?'Connecting…':key==='guest'?'Guest profile':p.nickname||'Connected ball');identity.append(make('i','bz-player-ball'),identityName);
   if(ballKey(key)&&editKey!==key){const rename=button('bz-player-rename',p.nickname?'Rename':'Name ball',()=>beginNickname(key,p.nickname));rename.dataset.control='nickname-edit';identity.append(rename);}
   top.append(bb,identity);root.append(top);
   if(ballKey(key)&&editKey===key)root.append(nicknameEditor(key));
   root.append(make('p','bz-player-note','Saved in this browser. Each ball has its own profile.'));
   const tabs=make('div','bz-player-tabs');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','My Ball sections');
   for(const [id,label] of [['scores','My high scores'],['achievements','My achievements'],['favorites','Favorites']]){
    const b=button('bz-player-tab',label,()=>{tab=id;render(true,'tab-'+id);});b.dataset.control='tab-'+id;b.setAttribute('aria-pressed',String(tab===id));tabs.append(b);}
   root.append(tabs);
   const body=make('div','bz-player-body');body.dataset.tab=tab;if(tab==='scores')scores(body,p);else if(tab==='achievements')awards(body,p,history);else favorites(body,p,key);root.append(body);
   content.replaceChildren(root);
   if(before){const target=[...root.querySelectorAll('[data-control]')].find(el=>el.dataset.control===before);if(target)target.focus({preventScroll:true});}
  }
  function update(){if(panel.open&&panel.dataset.panel==='controller')progressEntry();if(panel.open&&panel.dataset.panel==='my-ball')render();}
  return {update,back,open};
 }
 return {games,createStore,createAttribution,achievements,golfProgress,golfLabel,priceLabel,createPanel};
});

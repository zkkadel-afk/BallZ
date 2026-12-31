/* On-demand game bundles. Home needs the console, the ball engine and Putt
   Club right away; every other game's scripts and stylesheets wait in inert
   <template data-bz-game> blocks at their original place in the page. A game
   loads the first time it is highlighted, previewed or opened, keeping the
   original stylesheet cascade and script order. Nothing here touches
   Bluetooth, motion, scoring or audio. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BallZLazyGames=api.mount(root,document);
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const aliases={'trivia-duel':'trivia','bowling-duo':'bowling','racing-duo':'racing','arcade-duo':'court-games'};
 const names={racing:'Racing',bowling:'Bowling Club','bowling-duo':'2-Ball Bowling','racing-duo':'2-Ball Racing','arcade-duo':'2-Ball Arcade','glow-rally':'Glow Rally',basketball:'Basketball','court-games':'Basketball',trivia:'Trivia',science:'Science Lab',math:'Math Lab',music:'Music Lab',world:'Spin the World','eight-ballz':'8 Ballz',pet:'Ball Pet','big-catch':'Big Catch','smash-shop':'Smash Shop','pass-party':'Pass Party','spin-sing':'Spin & Sing','grown-ups':'Grown-ups'};
 const groupFor=id=>aliases[id]||id||'';
 const groupsOf=template=>String(template.getAttribute('data-bz-game')||'').split(/\s+/).filter(Boolean);
 // How long a route may wait silently before the existing "Opening…" screen shows.
 const INDICATE_AFTER=180;
 function mount(win,doc){
  const html=doc.documentElement,loaded=new Set(),loading=new Map(),files=new Map();
  let pending=null,indicator=null;
  const templates=group=>[...doc.querySelectorAll('template[data-bz-game]')].filter(t=>groupsOf(t).includes(group));
  const known=id=>{const g=groupFor(id);return !!g&&templates(g).length>0;};
  const needs=id=>known(id)&&!loaded.has(groupFor(id));
  function file(node,template,priority){
   const script=node.localName==='script',url=node.getAttribute(script?'src':'href');
   if(!url)return Promise.resolve();
   if(files.has(url))return files.get(url);
   const el=doc.createElement(script?'script':'link');
   if(script){el.src=url;el.async=false;}else{el.rel='stylesheet';el.href=url;}
   if(priority)el.fetchPriority=priority;
   const done=new Promise((resolve,reject)=>{
    el.addEventListener('load',()=>resolve(),{once:true});
    el.addEventListener('error',()=>{files.delete(url);el.remove();reject(new Error('BallZ could not load '+url));},{once:true});
   });
   files.set(url,done);
   // Inserting at the template keeps each stylesheet's original cascade position.
   template.parentNode.insertBefore(el,template);
   return done;
  }
  function load(id,{priority}={}){
   const group=groupFor(id);
   if(!known(group))return Promise.resolve(false);
   if(loaded.has(group))return Promise.resolve(true);
   if(loading.has(group))return loading.get(group);
   const work=[];
   for(const template of templates(group))for(const node of template.content.children)work.push(file(node,template,priority));
   const promise=Promise.all(work).then(()=>{
    loaded.add(group);loading.delete(group);
    try{doc.dispatchEvent(new win.CustomEvent('ballz:game-loaded',{detail:{game:group}}));}catch{}
    return true;
   },error=>{loading.delete(group);throw error;});
   loading.set(group,promise);
   return promise;
  }
  function warm(id){
   if(!needs(id)||loading.has(groupFor(id)))return;
   const start=()=>load(id,{priority:'low'}).catch(()=>{});
   if(typeof win.requestIdleCallback==='function')win.requestIdleCallback(start,{timeout:600});else win.setTimeout(start,0);
  }
  // Reuse the startup "Opening Racing…" screen only when a load is noticeably slow.
  function indicate(route){
   indicator?.();
   let shown=false,previous=null;
   const timer=win.setTimeout(()=>{
    if(html.hasAttribute('data-ballz-boot'))return;
    shown=true;previous=html.getAttribute('data-ballz-route');
    html.setAttribute('data-ballz-route',route);html.setAttribute('data-ballz-boot','true');
    const label=doc.getElementById('bzRouteName');if(label)label.textContent='Opening '+(names[groupFor(route)]||'BallZ')+'…';
   },INDICATE_AFTER);
   const stop=()=>{
    win.clearTimeout(timer);if(indicator===stop)indicator=null;
    if(!shown)return;shown=false;
    html.removeAttribute('data-ballz-boot');
    if(previous===null)html.removeAttribute('data-ballz-route');else html.setAttribute('data-ballz-route',previous);
   };
   indicator=stop;
   return stop;
  }
  // For buttons that must know a game's saved state before deciding what to open.
  function prepare(id){
   if(!needs(id))return Promise.resolve(known(id));
   const stop=indicate(id);
   return load(id).finally(stop);
  }
  // showPage() asks first. Returns true while the route's bundle is still loading;
  // the route then opens through `open` once the files are ready. A later route
  // request replaces an earlier one that is still waiting.
  function hold(route,open){
   if(!needs(route)){if(pending!==null&&pending!==route){pending=null;indicator?.();}return false;}
   pending=route;
   const stop=indicate(route);
   load(route).then(()=>{
    if(pending!==route)return;
    pending=null;stop();open(route);
   },error=>{
    if(pending!==route)return;
    pending=null;stop();
    win.console?.warn?.(error.message);
    // A deep link that cannot load falls back to Home instead of a spinner.
    if(html.hasAttribute('data-ballz-boot'))open('home');
   });
   return true;
  }
  return {needs,known,load,warm,prepare,hold,isLoaded:id=>loaded.has(groupFor(id)),get pending(){return pending;}};
 }
 return {aliases,names,groupFor,groupsOf,mount};
});

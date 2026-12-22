(()=>{
 const el=id=>document.getElementById('golf'+id);
 const opts=el('MenuOptions');
 opts.append(el('Full'),el('GameSound'));
 // Keep the stage's existing Pause button and its ball / demo-specific hints.
 el('Total').parentElement.insertAdjacentHTML('afterend','<div title="Score through completed holes"><small>To par</small><strong id="golfRelative">E</strong></div>');
 const update=()=>{
   const d=golfResults.reduce((v,h)=>v+h.strokes-h.par,0);
   el('Relative').textContent=d>0?'+'+d:d||'E';
 };
 new MutationObserver(update).observe(el('Play'),{attributes:true,attributeFilter:['data-phase']});
 if(document.fullscreenEnabled && el('').requestFullscreen){
   el('Connection').insertAdjacentHTML('beforebegin','<label class="widePlay"><input type="checkbox" id="golfWide" checked> Start round in fullscreen</label>');
   for(const id of ['StartDemo','StartBall'])el(id).addEventListener('click',()=>{
     if(el('Wide').checked&&!document.fullscreenElement&&!el('Play').hidden)golfFullscreen();
   });
 }else el('Full').hidden=true;
})();

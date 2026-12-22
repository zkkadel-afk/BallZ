/* Local round journal: only settled, authoritative positions are recoverable.
   A rolling shot is restored to its pre-launch checkpoint, never a simulated outcome. */
(function(root){
 'use strict';
 const KEY='ballz-putt-round-v1',VERSION=1;
 const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
 const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
 const routeName=r=>({'9':'Front 9',back:'Back 9','18':'All 18','1':'Practice'})[r];
 function validate(data,tour){
  if(!data||data.version!==VERSION||!tour||!integer(data.region,0,tour.worlds.length-1)||!['relaxed','club','expert'].includes(data.difficulty)||!['9','back','18','1'].includes(data.route))return null;
  const {region,difficulty,route,offset,index}=data,length=route==='18'?18:route==='1'?1:9;
  if(!integer(offset,0,17)||offset!==(route==='back'?9:route==='1'?offset:0)||!integer(index,0,length)||!Array.isArray(data.results)||data.results.length!==index)return null;
  const results=[];
  for(let i=0;i<index;i++){
   const h=data.results[i],c=tour.hole(region,offset+i,difficulty);
   if(!h||h.name!==c.name||h.par!==c.par||!integer(h.strokes,1,9999))return null;
   results.push({name:c.name,par:c.par,strokes:h.strokes,range:finite(h.range,0,100000)?h.range:0,bank:h.bank===true,route:typeof h.route==='string'?h.route.slice(0,100):'',holeRoutes:Array.isArray(h.holeRoutes)?h.holeRoutes.filter(r=>typeof r==='string').slice(0,20).map(r=>r.slice(0,100)):[]});
  }
  let ball=null,shots=0,aim=0,power=50;
  if(data.ball!=null){
   if(index===length||!integer(data.shots,0,9999)||!finite(data.aim,-Math.PI,Math.PI)||!finite(data.power,4,100))return null;
   const b=data.ball,c=tour.hole(region,offset+index,difficulty);
   if(!finite(b.x,-100,1100)||!finite(b.y,-100,1100))return null;
   ball={x:b.x,y:b.y,vx:0,vy:0};
   for(const [k,min,max] of [['h',-1000,1000],['station',0,100000],['clock',0,1000000]]){
    if(b[k]!=null){if(!finite(b[k],min,max))return null;ball[k]=b[k]}
   }
   if(c.surface&&(!finite(ball.station,0,c.surface.length??100000)||!Number.isFinite(ball.h)))return null;
   if(b.upper===true){if(!c.deck||!Number.isFinite(ball.h))return null;ball.upper=true}
   shots=data.shots;aim=data.aim;power=data.power;
  }
  const owner=typeof data.owner==='string'&&(data.owner==='guest'||(data.owner.startsWith('ball:')&&data.owner.length>5&&data.owner.length<=512))?data.owner:null;
  return {version:VERSION,region,difficulty,route,offset,index,length,owner,physical:data.physical===true,floor:data.floor===true,rollStyle:['twist','tilt','locked','roll','toss'].includes(data.rollStyle)?data.rollStyle:null,playSpace:['seated','compact','open'].includes(data.playSpace)?data.playSpace:null,ball,shots,aim,power,results,assisted:data.assisted===true,currentRoutes:Array.isArray(data.currentRoutes)?data.currentRoutes.filter(r=>typeof r==='string').slice(0,20).map(r=>r.slice(0,100)):[],interrupted:!!ball&&data.interrupted===true};
 }
 function save(data,io=root.BallZInternet,tour=root.BallZTour){
  const valid=validate({...data,version:VERSION},tour);
  return !!valid&&!!io?.safeSet(KEY,valid);
 }
 function load(io=root.BallZInternet,tour=root.BallZTour){return validate(io?.safeGet(KEY),tour)}
 function clear(io=root.BallZInternet){return io?.safeSet(KEY,null)}
 const api={KEY,validate,save,load,clear,routeName};
 root.PuttRoundSave=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);

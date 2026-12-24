/* Spin the World: "where am I?" for any spot on Earth, with no network and no
   keys. Uses the bundled Natural Earth outlines in world-geo-data.js
   (countries, then seas, then oceans). Pure math: no DOM or map. */
(function(root,factory){
 const api=factory(root);
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BallZWorldGeo=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(root){
 'use strict';
 const RAD=Math.PI/180;
 let regions=null;
 // Decode delta-encoded rings once, on the first lookup.
 function load(data=root.BallZWorldGeoData){
  if(regions)return regions;
  if(!data||!Array.isArray(data.regions))return [];
  const q=data.q||50;
  regions=data.regions.map(([name,kind,cc,cont,rings])=>{
   const decoded=rings.map(flat=>{
    const pts=new Float64Array(flat.length);let x=0,y=0,minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
    for(let i=0;i<flat.length;i+=2){x+=flat[i];y+=flat[i+1];const X=x/q,Y=y/q;pts[i]=X;pts[i+1]=Y;if(X<minX)minX=X;if(X>maxX)maxX=X;if(Y<minY)minY=Y;if(Y>maxY)maxY=Y;}
    return {pts,minX,minY,maxX,maxY};
   });
   return {name,kind,cc,cont,rings:decoded};
  });
  return regions;
 }
 // Even-odd test over all of a region's rings, so lakes and holes work.
 function inside(region,lng,lat){
  let hit=false;
  for(const r of region.rings){
   if(lng<r.minX||lng>r.maxX||lat<r.minY||lat>r.maxY)continue;
   const p=r.pts,n=p.length;
   for(let i=0,j=n-2;i<n;j=i,i+=2){
    const yi=p[i+1],yj=p[j+1];
    if((yi>lat)!==(yj>lat)&&lng<(p[j]-p[i])*(lat-yi)/(yj-yi)+p[i])hit=!hit;
   }
  }
  return hit;
 }
 function angle(lat1,lng1,lat2,lng2){
  const a=Math.sin((lat2-lat1)*RAD/2)**2+Math.cos(lat1*RAD)*Math.cos(lat2*RAD)*Math.sin((lng2-lng1)*RAD/2)**2;
  return 2*Math.asin(Math.min(1,Math.sqrt(a)))/RAD;
 }
 function nearestRegion(lat,lng,list){
  let best=null,bestD=Infinity;
  for(const region of list)for(const r of region.rings){
   const p=r.pts;
   for(let i=0;i<p.length;i+=2){const d=angle(lat,lng,p[i+1],p[i]);if(d<bestD){bestD=d;best=region;}}
  }
  return best;
 }
 // Screen name: "the United States" -> "United States".
 function display(name){const s=String(name||'').replace(/^the /,'');return s.charAt(0).toUpperCase()+s.slice(1);}
 function describe(region,how){
  if(!region)return null;
  const kind=region.kind;
  return {name:display(region.name),say:region.name,kind,cc:region.cc||'',continent:region.cont||'',
   label:kind==='ocean'?'Ocean':kind==='sea'?'Sea':region.cont||'',emoji:kind==='land'?'':'🌊',how};
 }
 // What is at this spot? Land first, then the named seas, then the oceans.
 // Lakes and coasts the outlines miss go to the closest outline.
 function locate(lat,lng){
  const list=load();if(!list.length||!Number.isFinite(lat)||!Number.isFinite(lng))return null;
  lng=((lng+180)%360+360)%360-180;
  for(const kind of ['land','sea','ocean'])for(const region of list)if(region.kind===kind&&inside(region,lng,lat))return describe(region,'inside');
  return describe(nearestRegion(lat,lng,list),'nearest');
 }
 function all(){return load().map(r=>describe(r,'list'));}
 return {locate,display,all,angle,_reset(){regions=null;}};
});

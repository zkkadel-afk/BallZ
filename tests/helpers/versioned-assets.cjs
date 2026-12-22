/* Assert the live HTML references an existing, versioned asset exactly once.
   Cache keys change on releases; the resource and order are the contract. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dist=path.resolve(__dirname,'../../dist');
function asset(html,name){
 const matches=[...html.matchAll(/\b(?:src|href)="([^"]+)"/g)].filter(m=>{
  const resource=m[1].split('?')[0];
  return resource===name||resource.endsWith('/'+name);
 });
 assert.equal(matches.length,1,'expected one reference to '+name);
 const m=matches[0],resource=m[1].split('?')[0];
 assert.match(m[1],/\?v=[^"&]+/,'versioned cache key for '+name);
 assert(fs.statSync(path.join(dist,resource)).isFile(),'missing asset '+resource);
 return m.index;
}
const before=(html,a,b)=>assert(asset(html,a)<asset(html,b),a+' must load before '+b);
module.exports={asset,before};

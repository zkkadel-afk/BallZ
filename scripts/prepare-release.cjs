/* Make immutable asset URLs for this release; keep the same origin and browser storage.
   Run after editing dist/*.js, dist/style.css, or the canonical dist/index.html. */
const fs=require('node:fs'),path=require('node:path');
const build=process.argv[2]||'flight-20261220-1',alias=process.argv[3]||'round5.html';
if(!/^[a-z0-9-]+$/.test(build)||!/^[a-z0-9-]+\.html$/.test(alias))throw Error('Invalid release name');
const dist=path.join(__dirname,'..','dist'),dir=path.join(dist,'release',build);
fs.mkdirSync(dir,{recursive:true});
const assets=['style.css','decoder.js','motion-events.js','flight-metrics.js','intelligence.js','calibration-profile.js','engine.js','sensor-tests.js','studio.js','remote-motion.js','remote.js','internet-engine.js','price-data.js','price-game.js','show-audio.js','price-ui.js','golf-game.js','golf-roll.js','golf-art.js','golf-track.js','golf-tour.js','golf-world.js','golf-ui.js','app.js'];
let html=fs.readFileSync(path.join(dist,'index.html'),'utf8');
for(const name of assets){fs.copyFileSync(path.join(dist,name),path.join(dir,name));const esc=name.replace('.','\\.');html=html.replace(new RegExp('((?:src|href)=")(?:release/[a-z0-9-]+/)?'+esc+'(?:\\?[^"]*)?"','g'),'$1release/'+build+'/'+name+'"');}
fs.writeFileSync(path.join(dist,'index.html'),html);fs.writeFileSync(path.join(dist,alias),html);
console.log('Prepared immutable release '+build+' at /'+alias);

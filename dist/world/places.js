/* Spin the World: famous places the globe can land on. Coordinates are the
   landmark itself; `view` is the 3D camera used for the zoomed-in Earth view.
   Facts are short, true and written for 8-10 year olds. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BallZWorldPlaces=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const P=(id,name,where,cc,lat,lng,tz,emoji,fact,zoom=16,pitch=65,bearing=0)=>({id,name,where,cc,lat,lng,tz,emoji,fact,view:{zoom,pitch,bearing}});
 const places=[
  P('eiffel','Eiffel Tower','Paris, France','FR',48.8584,2.2945,'Europe/Paris','🗼','In summer the tower grows up to 15 cm (6 inches) taller, because hot metal expands.',16.4,68,-35),
  P('giza','Great Pyramid of Giza','Giza, Egypt','EG',29.9792,31.1342,'Africa/Cairo','🐪','It is about 4,500 years old and was the tallest building on Earth for more than 3,800 years.',16.1,62,40),
  P('grand-canyon','Grand Canyon','Arizona, USA','US',36.0570,-112.1260,'America/Phoenix','🏜️','The Colorado River carved this canyon. In places it is more than 1.6 km (1 mile) deep.',13.2,72,10),
  P('great-wall','Great Wall of China','Mutianyu, China','CN',40.4319,116.5704,'Asia/Shanghai','🧱','It is not one wall. It is many walls, built and rebuilt over about 2,000 years.',15.6,68,120),
  P('sydney-opera','Sydney Opera House','Sydney, Australia','AU',-33.8568,151.2153,'Australia/Sydney','🎭','Its curved roofs are covered with more than one million shiny tiles.',16.6,64,-30),
  P('everest','Mount Everest','Nepal and China','NP',27.9881,86.9250,'Asia/Kathmandu','🏔️','It is the tallest mountain above the sea: 8,849 meters (29,032 feet) high.',12.4,74,200),
  P('liberty','Statue of Liberty','New York, USA','US',40.6892,-74.0445,'America/New_York','🗽','She started out copper colored. Rain and air slowly turned her green.',16.8,66,40),
  P('taj-mahal','Taj Mahal','Agra, India','IN',27.1751,78.0421,'Asia/Kolkata','🕌','It is made of white marble that can look pink at sunrise and golden at sunset.',16.4,62,0),
  P('christ-redeemer','Christ the Redeemer','Rio de Janeiro, Brazil','BR',-22.9519,-43.2105,'America/Sao_Paulo','⛰️','The statue’s arms stretch 28 meters (92 feet) from hand to hand.',15.6,70,150),
  P('machu-picchu','Machu Picchu','Andes Mountains, Peru','PE',-13.1631,-72.5450,'America/Lima','🦙','This stone city sits high in the mountains, about 2,430 meters (7,970 feet) up.',15.4,70,320),
  P('niagara','Niagara Falls','Canada and USA','CA',43.0799,-79.0747,'America/Toronto','💦','About a million bathtubs of water pour over the falls every minute.',15.4,64,250),
  P('fuji','Mount Fuji','Japan','JP',35.3606,138.7274,'Asia/Tokyo','🗻','It is a volcano. On a clear day you can see it from Tokyo, about 100 km (60 miles) away.',12.3,72,0),
  P('uluru','Uluru','Northern Territory, Australia','AU',-25.3444,131.0369,'Australia/Darwin','🪨','This giant rock glows red and orange at sunset. It is a sacred place for the Anangu people.',14.2,66,30),
  P('kilimanjaro','Mount Kilimanjaro','Tanzania','TZ',-3.0674,37.3556,'Africa/Dar_es_Salaam','🦒','It is the tallest mountain in Africa, and it has snow on top even though it is near the equator.',12.4,72,330),
  P('barrier-reef','Great Barrier Reef','Queensland, Australia','AU',-18.2871,147.6992,'Australia/Brisbane','🐠','It is the biggest coral reef on Earth, so big that astronauts can see it from space.',12.8,55,0),
  P('golden-gate','Golden Gate Bridge','San Francisco, USA','US',37.8199,-122.4783,'America/Los_Angeles','🌉','Its color is called International Orange. It helps ships see the bridge in fog.',15.6,68,330),
  P('colosseum','Colosseum','Rome, Italy','IT',41.8902,12.4922,'Europe/Rome','🏛️','Almost 2,000 years ago, about 50,000 people could watch shows here.',16.8,62,20),
  P('big-ben','Big Ben','London, UK','GB',51.5007,-0.1246,'Europe/London','🕰️','Big Ben is really the name of the giant bell inside the clock tower.',16.8,66,250),
  P('skogafoss','Skógafoss','Iceland','IS',63.5321,-19.5114,'Atlantic/Reykjavik','🌈','Iceland has glaciers and volcanoes. In early summer the sun hardly sets at all.',15.2,66,0),
  P('kilauea','Kīlauea Volcano','Hawaiʻi, USA','US',19.4069,-155.2834,'Pacific/Honolulu','🌋','Kīlauea is one of the most active volcanoes on Earth.',13.6,62,30),
  P('victoria-falls','Victoria Falls','Zambia and Zimbabwe','ZM',-17.9243,25.8572,'Africa/Harare','🌊','Its local name means “the smoke that thunders,” because of its giant cloud of spray.',14.6,64,330),
  P('petra','Petra','Jordan','JO',30.3285,35.4444,'Asia/Amman','🏜️','People carved buildings right into the pink sandstone cliffs here.',16.2,66,250),
  P('stonehenge','Stonehenge','England, UK','GB',51.1789,-1.8262,'Europe/London','🪨','People started building this stone circle about 5,000 years ago.',17.2,60,0),
  P('venice','Venice','Italy','IT',45.4340,12.3388,'Europe/Rome','🛶','Venice has canals instead of streets, so people get around by boat.',15.6,62,300),
  P('burj-khalifa','Burj Khalifa','Dubai, UAE','AE',25.1972,55.2744,'Asia/Dubai','🏙️','It is the tallest building in the world: 828 meters (2,717 feet) tall.',15.8,70,20),
  P('moraine-lake','Moraine Lake','Banff, Canada','CA',51.3217,-116.1860,'America/Edmonton','🏞️','Its bright blue color comes from tiny bits of rock ground up by glaciers.',14.2,72,200),
  P('galapagos','Galápagos Islands','Ecuador','EC',-0.9538,-90.9656,'Pacific/Galapagos','🐢','Giant tortoises live here, and some live for more than 100 years.',11.6,55,0),
  P('sahara','Sahara Desert','Erg Chebbi, Morocco','MA',31.1500,-3.9667,'Africa/Casablanca','🐫','The Sahara is the biggest hot desert in the world, almost as big as the United States.',13.6,70,90),
  P('antarctica','Antarctica','McMurdo Sound','AQ',-77.8500,166.6700,'Antarctica/McMurdo','🐧','It is the coldest place on Earth and home to emperor penguins.',11.4,62,0),
  P('amazon','Amazon Rainforest','Manaus, Brazil','BR',-3.1370,-59.8960,'America/Manaus','🦜','It is the largest rainforest on Earth, home to jaguars, sloths and pink river dolphins.',12.6,60,40),
  P('angkor-wat','Angkor Wat','Cambodia','KH',13.4125,103.8670,'Asia/Phnom_Penh','🛕','It is one of the largest religious buildings in the world.',15.8,62,270),
  P('santorini','Santorini','Greece','GR',36.4618,25.3753,'Europe/Athens','🏘️','Its white houses sit on the edge of a giant old volcano crater.',15.2,66,200),
  P('table-mountain','Table Mountain','Cape Town, South Africa','ZA',-33.9628,18.4098,'Africa/Johannesburg','☁️','Its top is so flat that clouds spill over it like a tablecloth.',13.4,70,0),
  P('chichen-itza','Chichén Itzá','Yucatán, Mexico','MX',20.6843,-88.5678,'America/Merida','🏛️','The pyramid has 365 steps in all, one for each day of the year.',16.8,62,0),
  P('neuschwanstein','Neuschwanstein Castle','Bavaria, Germany','DE',47.5576,10.7498,'Europe/Berlin','🏰','This castle helped inspire Sleeping Beauty Castle at Disneyland.',16.0,66,200),
  P('rushmore','Mount Rushmore','South Dakota, USA','US',43.8791,-103.4591,'America/Denver','🗿','Each president’s face is about 18 meters (60 feet) tall.',16.0,62,330),
  P('old-faithful','Old Faithful','Yellowstone, USA','US',44.4605,-110.8281,'America/Denver','♨️','This geyser shoots hot water into the sky about every hour and a half.',16.0,62,0),
  P('tromso','Tromsø','Norway','NO',69.6492,18.9553,'Europe/Oslo','🌌','In winter, green northern lights dance across the sky here.',12.6,64,0),
  P('easter-island','Easter Island','Chile','CL',-27.1258,-109.2769,'Pacific/Easter','🗿','Almost 1,000 giant stone heads called moai stand on this tiny island.',15.6,64,120),
  P('milford-sound','Milford Sound','New Zealand','NZ',-44.6414,167.8974,'Pacific/Auckland','🏞️','Its cliffs rise straight out of the water, and waterfalls pour down them after rain.',12.8,70,60),
  P('bora-bora','Bora Bora','French Polynesia','PF',-16.5004,-151.7415,'Pacific/Tahiti','🏝️','This island sits inside a bright blue lagoon ringed by coral reef.',12.4,58,0),
  P('baobabs','Avenue of the Baobabs','Madagascar','MG',-20.2508,44.4184,'Indian/Antananarivo','🌳','These baobab trees are hundreds of years old and store water in their thick trunks.',16.2,64,90),
  P('baikal','Lake Baikal','Siberia, Russia','RU',53.5587,108.1650,'Asia/Irkutsk','🧊','It is the deepest lake in the world, more than 1.6 km (1 mile) deep.',9.6,60,30),
  P('ilulissat','Ilulissat Icefjord','Greenland','GL',69.1300,-51.1000,'America/Nuuk','🧊','Huge icebergs float here after breaking off one of the fastest glaciers in the world.',11.6,62,90),
  P('perito-moreno','Perito Moreno Glacier','Patagonia, Argentina','AR',-50.4967,-73.1377,'America/Argentina/Rio_Gallegos','🏔️','The front of this glacier is a wall of ice about as tall as a 20-story building.',13.4,70,250),
  P('serengeti','Serengeti','Tanzania','TZ',-2.3333,34.8333,'Africa/Dar_es_Salaam','🦓','Every year more than a million wildebeest travel across the Serengeti.',11.4,60,0),
  P('red-square','Red Square','Moscow, Russia','RU',55.7525,37.6231,'Europe/Moscow','⛪','The colorful swirly domes of St. Basil’s Cathedral stand at one end of the square.',16.4,64,160),
  P('denali','Denali','Alaska, USA','US',63.0695,-151.0074,'America/Anchorage','🏔️','Denali is the tallest mountain in North America.',11.8,72,180),
  P('ha-long-bay','Hạ Long Bay','Vietnam','VN',20.9101,107.1839,'Asia/Ho_Chi_Minh','⛵','About 2,000 limestone islands rise out of the sea here.',12.4,64,0)
 ];
 const RAD=Math.PI/180;
 // Great-circle angle between two points, in degrees.
 function distance(lat1,lng1,lat2,lng2){
  const a=Math.sin((lat2-lat1)*RAD/2)**2+Math.cos(lat1*RAD)*Math.cos(lat2*RAD)*Math.sin((lng2-lng1)*RAD/2)**2;
  return 2*Math.asin(Math.min(1,Math.sqrt(a)))/RAD;
 }
 // The nearest famous place to where the globe stopped. Skip recent landings
 // so the same spot doesn't come up twice in a row.
 function nearest(lat,lng,avoid=[],list=places){
  let best=null,bestD=Infinity;
  for(const p of list){if(avoid.includes(p.id))continue;const d=distance(lat,lng,p.lat,p.lng);if(d<bestD){bestD=d;best=p;}}
  return best||list[0];
 }
 // How Ryan names a place after "You found": "the Eiffel Tower", "Mount Fuji".
 const THE=new Set(['eiffel','giza','grand-canyon','great-wall','sydney-opera','liberty','taj-mahal','barrier-reef','golden-gate','colosseum','burj-khalifa','galapagos','sahara','amazon','baobabs','ilulissat','perito-moreno','serengeti']);
 function spoken(p){return p?(THE.has(p.id)?'the ':'')+p.name:'';}
 function flag(cc){return /^[A-Z]{2}$/.test(cc||'')?String.fromCodePoint(...[...cc].map(c=>0x1F1E6+c.charCodeAt(0)-65)):'';}
 return {places,distance,nearest,flag,spoken};
});

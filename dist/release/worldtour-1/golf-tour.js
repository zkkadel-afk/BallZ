// Each card describes the center line in tens of units at x = 80, 160, ... 560.
// The cut controls both banks. Features are positioned relative to the local
// center line so there is always a playable route past an island or a pond.
const BallZTour = (() => {
  const worlds = [
    {theme:'meadow',name:'Clover Hills',description:'Ride the mill bridge, drop through the wishing well and chase the cup across the highlands.'},
    {theme:'lagoon',name:'Coral Keys',description:'Thread the tidal pools and skim across narrow causeways.'},
    {theme:'desert',name:'Copper Canyon',description:'Bank off canyon walls and ride the dunes past deep bunkers.'},
    {theme:'sunset',name:'Sunset Pier',description:'Run the boardwalk gauntlet through bumpers and speed lanes.'},
    {theme:'night',name:'Midnight Circuit',description:'Link turbo pads, twisting chicanes and neon loops.'}
  ];
  // Half widths. The final short stretches past the tee and cup form end caps.
  const cuts = {
    bloom:[68,64,76,116,87,58,77],summit:[78,64,47,36,74,94,78],
    orchard:[81,81,93,105,95,82,68],leaves:[67,95,74,108,98,76,82],
    fox:[70,82,78,58,90,96,80],oak:[76,67,104,115,103,87,74],
    span:[86,65,35,31,35,65,82],magic:[63,84,115,120,104,74,78],home:[86,91,55,78,101,76,77],
    bell:[73,96,106,92,74,86,88],
    neck:[82,77,56,40,56,84,83],
    fork:[68,69,89,110,101,76,77],
    dam:[72,60,44,43,48,63,88],
    bowl:[63,69,82,85,92,106,87],
    race:[63,54,57,66,53,57,69],
    bulb:[82,94,75,59,71,94,77],
    key:[77,73,91,96,71,49,71],
    ring:[71,67,83,94,87,74,76],
    fan:[70,55,61,80,94,91,85],
    arch:[78,84,80,61,49,70,74]
  };
  // Heights in world units. Zero endpoint gradients keep the cups level.
  const hills = {
    sunrise:[24,24,16,5,0,0,0],express:[0,0,23,46,20,0,0],
    well:[0,0,0,19,0,0,0],burrow:[0,0,0,36,10,0,0],
    high:[0,0,38,38,38,0,0],quarry:[34,34,14,0,0,0,0],finish:[0,0,15,31,0,0,0],
    flat:[0,0,0,0,0,0,0],
    rise:[0,0,7,16,16,0,0],
    mesa:[0,0,28,28,28,0,0],
    dune:[0,0,22,0,23,0,0],
    drop:[0,0,34,23,8,0,0],
    peak:[0,0,8,36,8,0,0],
    curl:[0,0,0,12,28,0,0],
    lip:[0,0,0,0,14,0,0],
    wave:[0,0,14,0,10,0,0],
    loop:[0,0,0,0,0,0,0]
  };
  // Cards: name, par, seven offsets, cut, elevation, feature list.
  // w = pool, s = sand, b = bumper, t = turbo. Each token gives x and
  // optional signed percentage of local half-width, then optional radius.
  const cards = [
    [
      ['First Light',2,[1,1,0,-2,-2,-1,0],'bulb','sunrise','s221+61:47 s390-65:27'],
      ['Buttercup Bend',3,[-6,-6,-2,5,7,5,2],'bloom','rise','b310-40:34 s428+61:36'],
      ['Mill Pond',3,[1,0,-3,-4,-2,3,6],'fork','lip','w308+38:56 b431-50'],
      ['Stonehenge',3,[-2,-2,0,2,2,0,-1],'bell','flat','b221-41:18 b221+41:18 b368-16:24 b455+39:15'],
      ['Hilltop Express',3,[6,5,2,-3,-5,-3,2],'summit','express','t164-24 s409+64:40'],
      ['The Orchard',3,[-1,0,3,3,1,-3,-4],'orchard','wave','b199+26:17 b275-32:21 b355+35:19 b427-25:14'],
      ['Wishing Well',3,[-3,-3,-3,2,6,5,3],'fork','well','s363-40:46 b358+38:23'],
      ['Cloverleaf',3,[3,1,0,0,0,-1,-4],'leaves','loop','t179 b437+12:22 s440-70:25'],
      ['Fox Hollow',4,[5,5,3,-5,-7,-2,3],'fox','burrow','s302+35:40 b360-12:23'],
      ['Honey Run',3,[-6,-5,-1,4,6,3,-1],'race','rise','t162+11 t289+21 b411+34:14'],
      ['Split Oak',3,[4,3,0,-3,-4,0,4],'oak','flat','b304:39 t394+47 s423-60:38'],
      ['Pebble Brook',3,[-2,-4,-4,0,4,4,2],'bell','flat','w232+58:46 w392-58:46 b318+58:12'],
      ['The Viaduct',3,[6,6,3,0,-3,-6,-6],'span','high','s179-61:20 s469+54:24'],
      ['Rabbit Run',3,[0,0,0,0,0,3,6],'fan','flat','w312:51 s433-66:24'],
      ['Old Quarry',4,[-6,-5,-1,4,7,4,0],'fork','quarry','s337:62 b383-62:16 b456+33:19'],
      ['Spring Tide',3,[-6,-3,0,0,0,3,6],'ring','loop','s194-64:28 b461-33:16 b461+38:16'],
      ['Fairy Circle',3,[1,1,1,1,1,-1,-4],'magic','flat','b260-64:16 b260+64:16 b339:28 b414-46:13'],
      ['Home Stretch',4,[6,6,3,-4,-5,1,5],'home','finish','t176-40 b303+13:21 s399-46:48 b490+42:14']
    ],
    [
      ['Barefoot Bay',2,[-4,-4,-2,1,4,4,2],'bell','flat','w302-59:59'],
      ['Lily Lagoon',3,[3,4,3,0,-3,-5,-4],'fork','rise','w318:47 b460+48'],
      ['Sand Dollar',2,[6,5,3,0,-3,-6,-6],'fan','lip','s246+51 s409-52'],
      ['Coral Gate',3,[-5,-3,0,1,0,-2,-4],'bulb','flat','b236+46 b236-46 w456+45:49'],
      ['Turtle Crossing',3,[1,-2,-6,-6,-1,4,6],'dam','mesa','t172 w471-62:36'],
      ['Blue Grotto',3,[-2,-2,0,0,0,-2,-6],'ring','loop','w158+64:33 t205 b476-38'],
      ['The Narrows',3,[6,4,0,-4,-6,-4,-1],'neck','wave','w181-51:36 w460+56:41'],
      ['Manta Ray',3,[-3,-5,-3,2,5,3,0],'key','curl','w222+40:41 w355-53:52 t415+23'],
      ['Lost Atoll',4,[6,3,-2,-6,-3,3,6],'fork','peak','s160-59 w319:48 b460+30'],
      ['Sea Glass',2,[1,2,2,1,-1,-3,-5],'race','flat','b210+46 b340-45 b466+43'],
      ['Mangrove Mile',3,[-7,-4,1,5,5,0,-4],'arch','drop','w197-42:45 s351+55 b472-23'],
      ['Rip Current',3,[5,5,3,-1,-5,-5,-3],'fan','wave','t188-13 w315+40:44 t445-14'],
      ['Pearl Diver',4,[0,-4,-6,-2,3,5,2],'bell','lip','w208+55:47 b301-23 w443-51:45'],
      ['Driftwood',3,[-3,-1,4,7,4,-1,-4],'dam','rise','b165+39 b465+39'],
      ['Seahorse',3,[6,4,2,2,2,-1,-6],'ring','loop','t190 w483+50:36'],
      ['Reef Break',4,[-1,-4,-4,1,6,5,0],'bowl','dune','w184+51:34 b296-13 w425-42:50 b481+51'],
      ['Shark Fin',3,[6,5,1,-4,-7,-5,0],'key','peak','w245+44:48 b366-29 t450'],
      ['King Tide',4,[-7,-5,1,7,5,0,-7],'bulb','mesa','w181-46:44 t285 w431+40:44 w499-52:37']
    ],
    [
      ['Gold Dust',2,[3,1,-1,-2,-1,1,2],'bell','wave','s219+52 s412-57'],
      ['Rattlesnake',3,[-6,-4,1,5,3,-1,-5],'race','flat','b292-32 b452+41'],
      ['Table Mountain',3,[6,6,3,0,-3,-6,-6],'arch','mesa','s194-35 t312'],
      ['Oasis',3,[-1,-3,-3,-1,3,6,5],'fork','lip','w327-12:54 s454+55'],
      ['Stagecoach',2,[-5,-2,1,4,6,5,4],'neck','drop','t176 b455-48'],
      ['Twin Buttes',3,[2,0,-2,-3,-2,1,4],'bell','dune','b246+12:22 b404-12:21'],
      ['The Lasso',3,[4,3,1,1,1,-1,-4],'ring','loop','t184 s458+61'],
      ['Dry Gulch',3,[-6,-5,0,6,7,3,0],'dam','curl','s175+50 b322-48 s470+49'],
      ['Dead Man’s Curve',4,[6,4,-2,-8,-5,1,7],'fan','peak','b193-38 s310+43 b433-15:22'],
      ['High Noon',2,[-2,0,1,0,-1,-2,-3],'key','rise','s298:39 t444'],
      ['Sidewinder',3,[4,7,4,-2,-6,-4,2],'race','wave','b189+40 b391-41'],
      ['Buried Treasure',3,[-4,-5,-1,5,6,2,-3],'bowl','dune','s212+38 s335-48 s461+40'],
      ['Salt Flats',3,[5,3,1,0,-1,-3,-5],'bulb','flat','w198-48:43 b333 w464+40:44'],
      ['Cactus Alley',4,[1,5,6,2,-3,-6,-3],'fan','lip','b210-44 b287+34 b386-46 b461+30'],
      ['Prospector',3,[6,3,-2,-5,-2,1,1],'neck','mesa','s166+43 t333 s487-39'],
      ['Dust Devil',3,[-7,-5,-3,-3,-3,1,6],'ring','loop','b171-43 t212 b466+37'],
      ['Trail of Fire',4,[-5,0,6,6,1,-5,-7],'arch','peak','t172 s258-54 b396+35 s476-46'],
      ['Mother Lode',4,[7,4,-3,-5,0,6,4],'fork','drop','b178-35 w321+20:54 s440-55 t485+16']
    ],
    [
      ['Golden Hour',2,[-3,-2,0,2,3,2,1],'race','lip','t242 b424+49'],
      ['Boardwalk',2,[4,2,0,-2,-4,-6,-7],'dam','rise','b195-40 b444+40'],
      ['Pinball Parade',3,[0,1,2,1,-1,-2,-1],'bell','flat','b206+30 b292-31 b378+33 b465-33'],
      ['High Dive',3,[-6,-6,-2,3,6,5,2],'bowl','drop','t175 w421-39:50'],
      ['Ferris Wheel',3,[2,1,0,0,0,-2,-5],'ring','loop','t195 b471+41'],
      ['Funhouse',3,[5,6,2,-4,-6,-1,4],'bulb','wave','b193+39 t306 b451-42'],
      ['Fish Hook',3,[-5,-4,-2,1,6,7,2],'arch','flat','w221+46:44 b413-37 s490+49'],
      ['Bumper Cars',3,[4,2,-1,-2,-1,2,6],'fork','curl','b240 b319-47 b319+47 b404'],
      ['Roller Coaster',4,[-7,-2,4,7,3,-3,-6],'neck','dune','t187 b319+48 t437-23'],
      ['Beachcomber',2,[6,5,2,-1,-2,0,2],'fan','flat','s233+48 w423-49:53'],
      ['Redline',3,[1,-3,-6,-4,1,5,6],'race','peak','t171 t344 b459+45'],
      ['Carousel',3,[-3,0,3,3,3,1,-2],'ring','loop','b167-41 t209 s476+53'],
      ['Neptune',4,[5,1,-4,-6,-4,0,5],'bell','mesa','w213+42:54 b322-47 w438+40:43'],
      ['Tilt Table',3,[-5,-1,4,5,1,-4,-5],'key','drop','b244+33 b351-33 t448'],
      ['Skee Ramp',3,[2,3,1,-3,-6,-7,-4],'dam','peak','t186 b453-40'],
      ['Hurricane',4,[-1,-6,-7,-1,5,6,1],'fan','wave','b186-41 w332-39:41 b446+23 t491-27'],
      ['Sky Wheel',3,[6,2,-2,-2,-2,2,7],'ring','loop','b181+38 t217 b468-43 b468+44'],
      ['Fireworks',4,[6,5,0,-6,-5,1,5],'bowl','dune','t177 b257-32 b339+32 b423-32 w481+54:47']
    ],
    [
      ['Ignition',2,[-4,-3,-1,1,2,3,3],'neck','rise','t219 b452-47'],
      ['Slipstream',3,[6,5,1,-4,-6,-5,-2],'race','wave','t184 t374 b469+44'],
      ['Laser Grid',3,[1,0,-1,-2,-1,0,1],'bell','flat','b218-33 b218+33 b319 b423-37 b423+37'],
      ['Orbit',3,[-5,-2,0,0,0,3,6],'ring','loop','t188 t444'],
      ['Dark Matter',3,[5,3,-1,-4,-5,-2,2],'fork','lip','w320:55 t213-41 t429+48'],
      ['Quick Silver',3,[-7,-3,3,5,3,-3,-6],'dam','drop','t162 b455+38'],
      ['Afterburner',3,[3,-1,-4,-3,2,6,6],'arch','peak','t188 t282 b447-37'],
      ['Black Ice',4,[-5,-6,-4,0,5,6,3],'bulb','mesa','w208+45:50 t315 w446-42:45'],
      ['Hyperdrive',4,[7,3,-1,-1,-1,-5,-8],'ring','loop','b167+45 t215 b467-38 t506+25'],
      ['Light Speed',2,[6,4,2,0,-2,-4,-6],'race','flat','t168 t284 t400'],
      ['Moonwalk',3,[-1,4,7,3,-2,-6,-4],'neck','dune','s183-38 t308 s447+49'],
      ['Binary Stars',3,[6,5,3,-1,-4,-4,-3],'fan','curl','b253+10:20 t336-36 b429-10:23'],
      ['Gravity Well',4,[-6,-2,2,2,2,-3,-7],'ring','loop','t169 w471+45:42'],
      ['Pulse',3,[2,-3,-6,-1,5,6,2],'race','wave','t222 b313-46 t403'],
      ['Nebula',4,[-6,-4,1,6,3,-3,-6],'fork','mesa','b177+34 w288-42:45 w388+43:44 b483-33'],
      ['Event Horizon',4,[7,4,-2,-7,-3,3,7],'key','peak','t183 b256+39 b351-40 t422'],
      ['Supernova',4,[-7,-3,1,1,1,5,8],'ring','loop','b174-41 t212 b465+38 b465-38'],
      ['Victory Lap',4,[-6,0,6,4,-3,-6,0],'bulb','dune','t168 b244+30 t316 b405-29 t477+29']
    ]
  ];
  // Monotone cubic Hermite curves avoid kinks and overshoot at the banks.
  function spline(a,level=false){
    const m=a.map((v,i)=>{
      const l=v-a[i-1],r=a[i+1]-v;
      return !level && l*r>0 ? 2*l*r/(l+r) : 0;
    });
    return x=>{
      const u=Math.min(6,Math.max(0,(x-80)/80)),i=Math.min(5,Math.floor(u)),t=u-i;
      return a[i]+(a[i+1]-a[i])*t*t*(3-2*t)+t*(1-t)*((1-t)*m[i]-t*m[i+1]);
    };
  }
  function hole(worldIndex,index,difficulty='relaxed'){
    const [name,par,offsets,cut,hill,features]=cards[worldIndex][index];
    const center=spline(offsets.map(n=>210+n*10)),width=spline(cuts[cut]);
    const height=spline(hills[hill],true);
    function lane(x){
      const y=center(x),cap=Math.max(0,Math.abs(x-320)-240)/40;
      const w=width(x)-23*cap*cap;
      return {lo:y-w,hi:y+w};
    }
    const loop=hill==='loop'?{x:320,y:center(320)}:null;
    function loopPoint(t){
      // Bank the two approaches past each other at the crossover.
      const a=2*Math.PI*t,u=Math.min(t,1-t);
      const d=Math.min(1,u/.075,(.5-u)/.35);
      const bank=(t<.5?-24:24)*d*d*(3-2*d);
      return {x:320+72*(t-.5)+56*Math.sin(a),y:center(320)+bank,h:56*(1-Math.cos(a))};
    }
    const [cupRadius,cupSpeed]=difficulty==='expert'?[12,130]:difficulty==='club'?[14,165]:[16,190];
    const c={tour:true,theme:worlds[worldIndex].theme,name,par,difficulty,tee:{x:80,y:center(80)},
      cup:{x:560,y:center(560)},cupRadius,cupSpeed,lane,height,loop,loopPoint,
      walls:[],water:[],sand:[],bumpers:[],boosts:[]};
    for(const token of features.split(' ')){
      const [,kind,at,side='0',radius]=/^([wsbt])(\d+)([+-]\d+)?(?::(\d+))?$/.exec(token);
      const x=+at,y=center(x)+width(x)*Number(side)/100;
      if(kind==='b')c.bumpers.push({x,y,r:+radius||16});
      else if(kind==='t')c.boosts.push({x,y,r:19});
      else{
        // Tuck the full shoreline inside the rails on tight bends.
        let rx=+radius||40;
        for(;rx>10;rx--){
          let fits=true;
          for(let i=0;i<32;i++){
            const a=Math.PI*i/16,edge=lane(x+rx*Math.cos(a)),v=y+rx*.74*Math.sin(a);
            if(v<edge.lo+4||v>edge.hi-4){fits=false;break}
          }
          if(fits)break;
        }
        c[kind==='w'?'water':'sand'].push({x,y,rx,ry:rx*.74});
      }
    }
    if(worldIndex===0&&index===2){
      const pool=c.water[0];
      c.bridge={x1:pool.x-pool.rx-12,x2:pool.x+pool.rx+12,half:14,
        x:pool.x,y:pool.y,slope:(pool.y-c.tee.y)/(pool.x-c.tee.x)};
    }
    if(worldIndex===0&&[4,10,12].includes(index)){
      const build=globalThis.SummitCourse||(typeof require==='function'&&require('./summit.js'));
      if(build)return build(c,index+1);
    }
    if(worldIndex===0)cloverRules(c,index+1);
    return c;
  }
  // One-way return pipes. The mouth and outfall use the same coordinates in
  // the mesh, course map, shot preview, live simulation and highlight replay.
  function cloverRules(c,n){
    c.clover=n;highlands(c,n);
    c.pipes=[];
    const pipe=(x,y,ex,ey,bearing,color)=>{
      c.pipes.push({x,y,ex,ey,bearing:bearing*Math.PI/180,color,r:19});
    };
    if(n===7)pipe(220,170,420,247,-4,'#32ece2');
    if(n===9)pipe(197,272,453,207,19,'#ff9e45');
    if(n===15)pipe(198,148,434,240,-22,'#61ecff');
    if(n===17){
      pipe(235,187,445,184,-4,'#a594ff');
      pipe(235,253,401,265,-25,'#ff9dcb');
    }
    if(n===18)pipe(203,282,417,178,24,'#ffb638');
    if(n===14)c.jump={x:228,y:210,half:17};
    if(!c.jump&&!c.pipes.length)return;
    c.ride=(b,dt)=>{
      const j=c.jump;
      if(!b._ride){
        if(j&&b.x>=j.x&&b.x<j.x+3&&Math.abs(b.y-j.y)<=j.half&&b.vx>175&&Math.abs(b.vy)<65){
          b._ride={jump:true,x:b.x,y:b.y,time:0,duration:.5,vx:b.vx,vy:b.vy};
        }else{
          const p=c.pipes.find(p=>Math.hypot(b.x-p.x,b.y-p.y)<=p.r);
          if(!p)return false;
          b._ride={p,time:0,x:b.x,y:b.y,speed:Math.hypot(b.vx,b.vy),duration:n===7?1.45:.91};
        }
      }
      const a=b._ride,t=Math.min(1,(a.time+=dt)/a.duration);
      if(a.jump){
        b.x=a.x+a.vx*t*.5;b.y=a.y+a.vy*t*.5;
        b.h=4*40*t*(1-t);
        if(t===1){b.h=undefined;b._ride=null;b.vx*=.74;b.vy*=.74;b.routeFeature='Pond jump';}
        return t<1;
      }
      const p=a.p,enter=n===7?.52:.20;
      if(t<enter){
        const u=t/enter,theta=n===7?u*2*Math.PI:0;
        const dx=(a.x-p.x)*(1-u),dy=(a.y-p.y)*(1-u);
        b.x=p.x+dx*Math.cos(theta)-dy*Math.sin(theta);
        b.y=p.y+dx*Math.sin(theta)+dy*Math.cos(theta);
        b.h=c.height(b.x)-14*u*u;
      }else{
        const u=Math.min(1,(t-enter)/(.85-enter)),v=u*u*(3-2*u);
        b.x=p.x+(p.ex-p.x)*v;b.y=p.y+(p.ey-p.y)*v;
        b.h=t<.85?c.height(b.x)-13:c.height(p.ex)-13*(1-t)/.15;
      }
      b.vx=b.vy=0;
      if(t===1){
        const v=Math.min(320,68+.62*a.speed);
        b.vx=v*Math.cos(p.bearing);b.vy=v*Math.sin(p.bearing);
        b._ride=null;b.h=undefined;b.routeFeature=n===7?'Wishing well':'Pipe shortcut';
      }
      return true;
    };
  }

  // World time belongs to the ball so a preview, a replay and a live putt
  // can run independently. Distance and height are in the existing tour units.
  function highlands(c,n){
    const levels={
      // far lip, deck height, half width, early drop (relative to center), trim
      2:[217,65,48, 22,'#ee967b'],
      5:[258,96,39,-15,'#bc4440'],
      10:[226,60,37,13,'#efac32'],
      11:[240,79,51,-20,'#42734d'],
      13:[369,112,28,0,'#325876'],
      16:[206,72,42,-18,'#218f95']
    };
    const level=levels[n];
    if(level){
      const [end,h,w,side,color]=level;
      const center=x=>{const l=c.lane(x);return (l.hi+l.lo)/2};
      const half=x=>Math.min((c.lane(x).hi-c.lane(x).lo)*.5-4,
        w+(n===13?16*Math.cos(Math.PI*(x-80)/145)**8:n===2?9*Math.sin(.04*x):0));
      const slot=n===13?242:n===5?149:n===10?145:end-60;
      c.deck={end,h,center,half,color,slot,y:center(slot)+side,r:n===13?10:n===2&&c.difficulty!=='expert'?(c.difficulty==='relaxed'?16:15):12};
      Object.assign(c.tee,{upper:true,h});
    }
    // Closest contact with a sliding rail, revolving arm or rolling prop.
    // gap time on the visible gate is long enough for a deliberate putt.
    const devices={
      1:['bell',368,4.8,34],3:['sluice',490,6.8,20],
      4:['sun',302,5.6,54],6:['apple',252,4.6,40],
      8:['gate',246,4.8,39],9:['tail',314,6.8,29],
      10:['honey',355,4.1,33],12:['log',296,6.4,44],
      13:['signal',449,5.5,24],14:['carrot',454,4.7,26],
      15:['ore',291,6.5,41],17:['wand',299,7.2,55],
      18:['finish',353,4.8,36]
    };
    if(!devices[n])return;
    const [type,x,basePeriod,reach]=devices[n],l=c.lane(x);
    // Learning pace: early hazards are easier to read, without a hidden
    // aim adjustment, chance, or a special physics model for beginners.
    const gate=['bell','sluice','gate','signal','finish'].includes(type);
    const learning=n<=9&&c.difficulty!=='expert';
    const period=learning?(gate?basePeriod*.90:basePeriod*1.15):basePeriod;
    const y=(l.lo+l.hi)/2+(n===1?16:0);
    const rotor=['sun','tail','wand'].includes(type);
    // The gate always leaves enough side clearance for a patient
    // route. Larger open windows teach timing while avoiding forced waits.
    const openShare=gate?Math.max(.50,Math.min(.87,({1:.78,3:.72,8:.65,13:.64,18:.64})[n]+(c.difficulty==='relaxed'?.075:c.difficulty==='expert'?-.10:0))):null;
    c.device={type,x,y,period,reach,gate,rotor,openShare};
    if(gate)for(const side of [-1,1])c.bumpers.push({x,y:y+side*reach,r:3,post:true});
    c.pose=t=>{
      const a=t*2*Math.PI/period+n*.83+(n===3?-1.7:0),cs=Math.cos(a),sn=Math.sin(a);
      if(gate){
        const cut=Math.cos(Math.PI*openShare);
        // Continuous lift. The collision threshold matches rendered clearance.
        const lift=Math.max(0,Math.min(39,16+30*(sn-cut)));
        return {x,y:y-reach,X:x,Y:y+reach,r:4,lift,open:lift>=16,a};
      }
      if(rotor){
        const theta=type==='tail'?Math.PI*.5+1.32*sn:a;
        return {x,y,X:x+reach*Math.cos(theta),Y:y+reach*Math.sin(theta),r:5,a};
      }
      const off=reach*sn,span=type==='log'?17:0;
      return {x:x-span,y:y+off,X:x+span,Y:y+off,r:type==='ore'?14:11,a};
    };
    c.deflect=(b,dt)=>{
      if(Math.abs(b.x-x)>reach+25||b._ride||b.loopT!=null||b._lip)return;
      const p=c.pose(b.clock),dx=p.X-p.x,dy=p.Y-p.y;
      if(p.open)return;
      const u=Math.max(0,Math.min(1,((b.x-p.x)*dx+(b.y-p.y)*dy)/(dx*dx+dy*dy||1)));
      const rx=b.x-p.x-u*dx,ry=b.y-p.y-u*dy,d=Math.hypot(rx,ry);
      if(d>=p.r+8||d<.00001)return;
      const nx=rx/d,ny=ry/d;
      const old=c.pose(b.clock-dt);
      const vx=((p.x-old.x)*(1-u)+(p.X-old.X)*u)/dt;
      const vy=((p.y-old.y)*(1-u)+(p.Y-old.Y)*u)/dt;
      const speed=Math.hypot(b.vx,b.vy);
      // A slow ball may settle in the swept area. Do not farm free impulses.
      const v=(b.vx-vx)*nx+(b.vy-vy)*ny;
      if(v>=0||speed<5)return;
      b.x+=nx*(p.r+8-d+.001);b.y+=ny*(p.r+8-d+.001);
      b.vx-=1.74*v*nx;b.vy-=1.74*v*ny;
      const k=Math.min(1,(speed*.96+Math.min(16,speed*.15))/(Math.hypot(b.vx,b.vy)||1));
      b.vx*=k;b.vy*=k;b.banks++;b.mechanism=type;
    };
  }
  return {worlds,hole};
})();
if(typeof window!=='undefined')window.BallZTour=BallZTour;
if(typeof module!=='undefined')module.exports=BallZTour;

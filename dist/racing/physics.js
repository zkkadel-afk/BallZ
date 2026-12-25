/* BallZ Racing: pure deterministic sprint rules. Rendering and sensor ownership
   are independent. All distances in metres, times in seconds, lane -1..1. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.BallZRacingPhysics=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  const smooth=(a,b,t)=>a+(b-a)*clamp(t,0,1);
  const wave=(z,start,end,amplitude)=>(z>start&&z<end?amplitude*Math.sin(Math.PI*(z-start)/(end-start)):0);
  const course=(id,name,desc,length,curve,hill,gates,pads,accent)=>({
    id,name,desc,length,curve,hill,accent,
    gates:gates.map(([distance,lane,width=.72],i)=>({id:id+'-g'+i,distance,lane,width})),
    pads:pads.map(([distance,lane,width=.76],i)=>({id:id+'-p'+i,distance,lane,width,kind:['surge','glide','fastlane','surge'][i%4]}))
  });
  // The new route is deliberately versioned so old saves and ghost records
  // never compare against a different road.
  const LEGACY_COAST=course('coast','Coral Coast','Sunshine & sweeping turns',1040,
      z=>wave(z,95,320,.62)+wave(z,365,595,-.72)+wave(z,660,875,.52),
      z=>wave(z,-80,400,5)+wave(z,550,950,4),
      [[175,-.60],[390,.59],[590,-.60],[815,.59],[950,0]],
      [[265,.02],[720,-.2]],'#57e5d0');
  const FLAGSHIP_REV=3;
  const FLAGSHIP_SECTIONS=[
    {id:'lagoon',name:'Lagoon Launch',from:0,to:105},
    {id:'bridge',name:'Turquoise Causeway',from:105,to:295},
    {id:'temple',name:'Temple Tunnel',from:295,to:475},
    {id:'waterfall',name:'Waterfall Canyon',from:475,to:650},
    {id:'cliff',name:'Sunset Cliffs',from:650,to:850},
    {id:'bank',name:'Crescent Bank',from:850,to:1080},
    {id:'temple2',name:'Coral Citadel',from:1080,to:1310},
    {id:'finish',name:'Ocean Finale',from:1310,to:1470}
  ];
  const flagship=Object.assign(course('coast','Coral Coast','Ocean bridge · temple tunnel · banked bends',1470,
    z=>wave(z,86,280,-.77)+wave(z,285,445,.89)+wave(z,465,640,-.87)+wave(z,655,840,.88)+wave(z,860,1055,-1)+wave(z,1070,1290,.96)+wave(z,1320,1435,-.36),
    z=>wave(z,65,420,8)+wave(z,435,850,13)+wave(z,840,1300,11),
    [[180,-.58,.76],[365,.57,.76],[555,-.56,.76],[755,.57,.76],[960,-.56,.76],[1170,.57,.76],[1380,0,.83]],
    [[265,.05],[655,-.17],[1055,-.02],[1285,.04]],'#57e5d0'),{
      revision:FLAGSHIP_REV,sections:FLAGSHIP_SECTIONS,
      bank:z=>wave(z,860,1055,-.13)+wave(z,1070,1290,.08),
      corners:[{at:180,exit:233,line:-.58},{at:365,exit:418,line:.57},{at:555,exit:614,line:-.56},{at:755,exit:809,line:.57},{at:960,exit:1020,line:-.56},{at:1170,exit:1235,line:.57}]
    });
  function resolveTrack(courseId,saved){
    return courseId==='coast'&&saved&&Number.isFinite(saved.progress)&&saved.revision!==FLAGSHIP_REV?LEGACY_COAST:TRACKS[courseId]||TRACKS.coast;
  }
  const TRACKS={
    coast:flagship,
    alpine:course('alpine','Alpine Run','Golden peaks & mountain bends',1130,
      z=>wave(z,75,275,-.77)+wave(z,295,475,.85)+wave(z,520,710,-.91)+wave(z,750,980,.65),
      z=>wave(z,80,590,11)+wave(z,315,980,16)+wave(z,930,1220,5),
      // Stars sit on the inside of each bend, the same way the arrow signs point.
      [[165,-.60],[335,.60],[550,-.58],[745,.59],[1020,.1]],
      [[240,-.26],[645,.23]],'#ffc66e'),
    metro:course('metro','Neon Metro','Electric city & rapid corners',1210,
      z=>wave(z,100,265,.85)+wave(z,295,445,-.97)+wave(z,500,690,.85)+wave(z,765,925,-1)+wave(z,960,1120,.72),
      z=>wave(z,160,540,5)+wave(z,680,1120,9),
      [[190,.60],[365,-.60],[570,.59],[765,-.60],[950,.60],[1130,0]],
      [[255,.08],[665,.05],[1055,.1]],'#bc8dff')
  };
  const MODES={
    easy:{id:'easy',name:'Joyride',desc:'Forgiving turns · race for stars',target:28.8,ai:[31.1,32,32.8],curveDrift:.20,roadMin:.75,steerRate:1.55,assist:.32},
    turbo:{id:'turbo',name:'Turbo',desc:'Faster field · tighter steering',target:35.5,ai:[37.5,38.5,39.5],curveDrift:.58,roadMin:.58,steerRate:1.72,assist:.22}
  };
  const COLORS=['#fa8b51','#67c9fa','#b8a1ff'];
  const NAMES=['Comet','Echo','Bolt'];
  const MAX_REVERSE=12;
  // Steering-only races cruise at the mode's level speed; pads and stars add boost.
  const STEER_ONLY_THROTTLE=0;
  // Bumps sit well below cruising speed in every mode, so a driver has to lean
  // back for them. Limits scale with the mode's cruising speed.
  const BUMP_SAFE_RATIO=.68,BUMP_CRASH_RATIO=.82;
  const bumpLimits=mode=>{const m=MODES[mode?.id||mode]||MODES.easy;return {limit:m.target*BUMP_SAFE_RATIO,crashLimit:m.target*BUMP_CRASH_RATIO}};
  const BUMP_SAFE=bumpLimits('easy').limit,BUMP_CRASH=bumpLimits('easy').crashLimit;
  const bumpSpeedStatus=(speed,zone)=>{const v=Math.abs(speed),safeAt=zone?.limit??BUMP_SAFE,crashAt=zone?.crashLimit??BUMP_CRASH;return v<=safeAt?'safe':v<=crashAt?'caution':'fast'};
  // Sharp bends found from the road itself. Each one has a safe entry speed:
  // come in faster and the kart slides wide; lean back first and it grips.
  const TURN_SHARP=.6,TURN_GAP=20,TURN_MIN=25,TURN_SLIDE=1.06,ZONE_LEAD=60;
  function sharpTurns(track){
    const out=[];let cur=null;
    for(let z=0;z<=track.length;z+=2){
      const c=track.curve(z);
      if(Math.abs(c)<TURN_SHARP)continue;
      if(cur&&Math.sign(c)===cur.dir&&z-cur.end<=TURN_GAP){cur.end=z;cur.peak=Math.max(cur.peak,Math.abs(c))}
      else{cur={start:z,end:z,peak:Math.abs(c),dir:Math.sign(c)};out.push(cur)}
    }
    return out.filter(t=>t.end-t.start>=TURN_MIN);
  }
  function turnSafeSpeed(turn,mode){
    const m=MODES[mode?.id||mode]||MODES.easy;
    const f=m.id==='easy'?clamp(1.18-.5*turn.peak,.66,.92):clamp(1.12-.5*turn.peak,.6,.9);
    return m.target*f;
  }
  const bumpWarningDistance=speed=>Math.max(120,Math.abs(speed)*3.8);
  // Turns are signposted a little later so the start of a race teaches steering first.
  const hazardWarningDistance=(speed,zone)=>zone?.kind==='turn'?Math.max(85,Math.abs(speed)*3):bumpWarningDistance(speed);
  const safe=(n,min,max,d)=>Number.isFinite(n)?clamp(n,min,max):d;
  const formatTime=secs=>{const centi=Math.floor(Math.max(0,secs||0)*100+1e-5),mins=Math.floor(centi/6000),s=Math.floor(centi/100)%60;return mins+':'+String(s).padStart(2,'0')+'.'+String(centi%100).padStart(2,'0')};
  // Medal thresholds make finishing welcoming, and a gold run requires both
  // a clean collection line and a win. Ghosts are replay-only, never rivals.
  function medal(result,total){
    // Kids read their place: 1st gold, 2nd silver, everyone else bronze.
    return result.position===1?'gold':result.position===2?'silver':'bronze';
  }
  function validTrace(points,length,complete=false){
    if(!Array.isArray(points)||points.length<1||points.length>2401)return false;
    let prev=-1,lastDistance=-1;
    for(const p of points){
      if(!Array.isArray(p)||p.length!==3||!p.every(Number.isFinite)||p[0]<=prev||p[0]>600||p[1]<0||(lastDistance>=0&&p[1]<lastDistance-MAX_REVERSE*(p[0]-prev)-.06)||p[1]>length+.01||Math.abs(p[2])>1)return false;
      prev=p[0];lastDistance=p[1];
    }
    return points[0][0]===0&&points[0][1]===0&&(!complete||Math.abs(lastDistance-length)<.01);
  }
  function ghostAt(points,time){
    if(!points?.length||time>points[points.length-1][0])return null;
    let lo=0,hi=points.length-1;
    while(hi-lo>1){const m=(lo+hi)>>1;if(points[m][0]<=time)lo=m;else hi=m}
    const a=points[lo],b=points[hi],t=b[0]===a[0]?0:clamp((time-a[0])/(b[0]-a[0]),0,1);
    return {id:'ghost',name:'PERSONAL BEST',ghost:true,color:'#75f8ff',progress:smooth(a[1],b[1],t),lane:smooth(a[2],b[2],t)};
  }
  class Race{
    constructor(config={},saved){
      this.track=config.legacyCoast&&config.course==='coast'?LEGACY_COAST:resolveTrack(config.course,saved);this.mode=MODES[config.mode]||MODES.easy;
      const {track,mode}=this;
      this.progress=0;this.speed=9;this.steer=0;this.lane=0;this.lateral=0;this.time=0;this.boostTime=0;this.stars=0;this.padHits=0;this.done=false;this.offroad=false;this.events=[];
      this.flagship=this.track.revision===FLAGSHIP_REV;this.kart=(saved?saved.kart===true:config.kart===true)&&!config.legacyCoast;this.coastChallenge=this.flagship&&this.kart&&(!saved||saved.coastChallenge===true);this.draft=0;this.flow=0;this.draftCooldown=0;this.flowLocked=false;this.hop=0;this.burstTime=0;this.passCooldown=0;this.heading=0;this.grip=1;this.slip=0;this.gear=1;this.cornerHits=0;this.cornerScores={};this.finishedCorners=new Set();this.reverseIntent=false;
      // Every Ball2 race (solo, cups and multiplayer) has bumps and sharp
      // turns to slow down for. Keyboard races keep automatic speed.
      // Steering-only Ball2 races: the kart holds a steady speed, so a child
      // only steers. No bumps, no sharp-turn slides, no lean brake or reverse.
      this.steerOnly=saved?saved.steerOnly===true:config.steerOnly===true;
      this.brakeChallenges=!this.steerOnly&&(saved?saved.brakeChallenges===true:config.physical===true);
      const brakeAt={coast:[[455,19],[845,18],[1360,17]],alpine:[[290,19],[500,18],[760,17],[990,17]],metro:[[290,19],[480,18],[720,18],[940,17],[1150,17]]}[track.id];
      const limits=bumpLimits(mode);
      this.brakes=this.brakeChallenges&&!config.legacyCoast&&brakeAt?brakeAt.map(([distance,rivalLimit])=>({distance,label:"SPEED BUMP AHEAD",kind:"speed-bump",limit:limits.limit,crashLimit:limits.crashLimit,rivalLimit})):[];
      this.turns=this.brakeChallenges&&!config.legacyCoast?sharpTurns(track).map(t=>{const safe=turnSafeSpeed(t,mode);return {...t,distance:t.start,kind:'turn',label:'BIG TURN AHEAD',safe,limit:safe*TURN_SLIDE,crashLimit:safe*TURN_SLIDE*1.12}}):[];
      this.turnsPassed=new Set();this.turnSlide=null;this.turnLost=null;this.turnClean=null;this.yaw=0;
      this.brakePassed=new Set();this.brakePenalty=0;
      this.trace=[[0,0,0]];this.visited=new Set();this.rivals=COLORS.map((color,i)=>({id:String(i),name:NAMES[i],color,progress:5-i*7,speed:8.2-i*.3,lane:[-.58,.58,-.32][i],target:mode.ai[i]+(this.kart&&track.id==='metro'&&mode.id==='turbo'&&i===2?2.5:0),boost:0,turn:0,finished:null}));
      if(saved)this.restore(saved);
    }
    get section(){return this.track.sections?.find(x=>this.progress>=x.from&&this.progress<x.to)||this.track.sections?.at(-1)||null}
    get boost(){return clamp(this.boostTime/2.15,0,1)}
    get position(){const p=this.progress;return 1+this.rivals.filter(r=>r.progress>p+1e-5 ||(r.finished!==null&&this.done&&r.finished<this.time)).length}
    get remaining(){return Math.max(0,this.track.length-this.progress)}
    get nextMarker(){return [...this.track.gates,...this.track.pads].filter(g=>!this.visited.has(g.id)&&g.distance>this.progress).sort((a,b)=>a.distance-b.distance)[0]||null}
    get nextBrake(){return this.brakes.find(b=>!this.brakePassed.has(b.distance)&&b.distance>this.progress)||null}
    get nextTurn(){return this.turns.find(t=>!this.turnsPassed.has(t.start)&&t.start>this.progress)||null}
    get currentTurn(){return this.turns.find(t=>this.progress>=t.start&&this.progress<t.end)||null}
    // The next place to lean back: a speed bump or the entry of a sharp turn.
    get nextHazard(){const b=this.nextBrake,t=this.nextTurn;return b&&t?(b.distance<=t.start?b:t):b||t||null}
    get nextGate(){return this.track.gates.find(g=>!this.visited.has(g.id)&&g.distance>this.progress)||null}
    drain(){const e=this.events;this.events=[];return e}
    _step(dt,rawSteer,throttle){
      if(this.done)return;
      const prev=this.progress,t0=this.time,curve=this.track.curve(prev+24),strength=this.mode.steerRate,manual=Number.isFinite(throttle);
      if(manual&&this.steerOnly)throttle=STEER_ONLY_THROTTLE;
      const beforePlace=this.kart?this.position:0;
      this.reverseIntent=manual&&throttle<-.5;
      // A soft centre and a slower maximum lane rate reduce wrist sensitivity
      // without modifying the shared controller, dead zone or calibration.
      const manualRate=this.kart?(this.mode.id==='easy'?1.55:1.80):2.15;
      this.steer=smooth(this.steer,clamp(rawSteer,-1,1),1-Math.exp(-15*dt));
      const nudge=manual?0:-this.lane*this.mode.assist*(1-Math.min(1,Math.abs(this.steer)*2));
      let newVelocity=manual?this.steer*manualRate:this.steer*strength-curve*this.mode.curveDrift+nudge;
      if(manual){
        // The ball is a steering wheel: it turns the kart's nose, and the kart
        // travels where it points. A bend turns the road under you, so you
        // steer into it or drift wide. The wheel gently self-centres.
        const easy=this.mode.id==='easy',v=this.speed,dir=v<0?-1:1;
        const yawRate=this.steer*(easy?1.15:1.3)*clamp(Math.abs(v)/12,.35,1)*dir;
        const roadRate=this.track.curve(prev)*.0047*v;
        const align=easy?1.2:.7,maxYaw=easy?.36:.4;
        this.yaw=clamp(this.yaw+(yawRate-roadRate-align*this.yaw)*dt,-maxYaw,maxYaw);
        newVelocity=v*Math.sin(this.yaw)/6.8;
        const sliding=!!this.turnSlide;
        if(sliding){const t=this.turnSlide;newVelocity+=-t.dir*(easy?.45:.8)*clamp((Math.abs(v)/t.safe-1)*4,.35,1)}
        this.heading=newVelocity;
        this.slip=smooth(this.slip,sliding?1:clamp(Math.abs(this.yaw)*.6,0,1),1-Math.exp(-7*dt));
        this.grip=sliding?.6:1;
      }else if(this.flagship){
        const velocityRatio=clamp(Math.abs(this.speed)/this.mode.target,.3,1.55),bank=this.track.bank(prev+24);
        const verge=manual?0:clamp((Math.abs(this.lane)-.80)/.20,0,1);
        this.grip=smooth(this.grip,1-.22*verge-(this.mode.id==='turbo'?.09:0)*Math.abs(curve)*velocityRatio,1-Math.exp(-6*dt));
        // The chassis follows a smoothed heading; faster corners resist
        // abrupt full-lock turns while a gentle return to level stays precise.
        const desiredHeading=manual?this.steer*manualRate:this.steer*(this.mode.id==='easy'?1.62:1.78)/(1+.20*Math.max(0,velocityRatio-1));
        this.heading=smooth(this.heading,desiredHeading,1-Math.exp(-10*this.grip*dt));
        const outward=-curve*(this.mode.id==='easy'?.16:.29)*velocityRatio*velocityRatio+bank*.7;
        newVelocity=manual?this.heading:this.heading+outward+nudge*.50;
        this.slip=smooth(this.slip,clamp((Math.abs(this.heading-this.lateral)*.55+Math.abs(this.steer)*Math.abs(curve)*velocityRatio*.37+verge*.6),0,1),1-Math.exp(-7*dt));
      }
      this.lateral=manual?newVelocity:smooth(this.lateral,newVelocity,1-Math.exp(-(this.flagship?9*this.grip:8)*dt));
      const laneLimit=manual?.93:1;
      this.lane=clamp(this.lane+this.lateral*dt,-laneLimit,laneLimit);
      if(Math.abs(this.lane)>=laneLimit && Math.sign(this.lateral)===Math.sign(this.lane)){this.lateral=0;if(manual&&Math.sign(this.yaw)===Math.sign(this.lane))this.yaw*=Math.exp(-6*dt)}
      const grass=manual?0:Math.max(0,(Math.abs(this.lane)-.78)/.22),off=grass>.25;
      if(off&&!this.offroad)this.events.push({type:'edge'});
      this.offroad=off;
      const bonus=(this.boostTime>0?12.2:0)+(this.kart&&this.burstTime>0?3.5:0);this.boostTime=Math.max(0,this.boostTime-dt);
      this.hop=Math.max(0,this.hop-dt);if(this.kart){this.burstTime=Math.max(0,this.burstTime-dt);this.passCooldown=Math.max(0,this.passCooldown-dt)}
      let speedTarget=(this.mode.target+bonus)*(1-(1-this.mode.roadMin)*grass);
      if(this.flagship&&!manual){
        // Smooth, inside-line driving carries speed through the bend.
        const apex=curve*.56,quality=1-clamp(Math.abs(this.lane-apex)/.90,0,1);
        const bend=Math.abs(curve);
        speedTarget-=bend*(1-quality)*(this.mode.id==='easy'?2.1:3.2)+this.slip*1.4;
        // Tiny speed reward for placing the car on the racing line rather than
        // just chasing visible pickups.
        speedTarget+=bend*quality*1.8;
        this.gear=clamp(1+Math.floor(this.speed/9),1,5);
      }
      if(manual){
        // Guardrails limit lateral travel only. Forward speed depends on
        // pitch and earned boosts, never on touching the edge of the lane.
        // During the marked approach, deliberate braking overrides earned boosts.
        const bump=this.nextHazard;
        const brakingForBump=throttle<0&&bump&&bump.distance-prev<=hazardWarningDistance(this.speed,bump);
        const cruise=this.mode.target+(brakingForBump?0:bonus);
        speedTarget=throttle>=0?Math.min(55,cruise*(1+.23*throttle)):
          throttle>=-.5?cruise*(1+2*throttle):-MAX_REVERSE*(-throttle-.5)*2;
        this.gear=clamp(1+Math.floor(Math.abs(this.speed)/9),1,5);
        // Inside a sharp turn: a clean entry grips and holds a safe pace; a
        // fast entry slides wide and scrubs speed until the tyres bite again.
        const turn=this.brakeChallenges?this.currentTurn:null;
        if(turn&&speedTarget>0){
          if(this.turnSlide===turn)speedTarget=Math.min(speedTarget,turn.safe*(this.mode.id==='easy'?.76:.62));
          else if(this.turnLost===turn)speedTarget=Math.min(speedTarget,turn.safe*(this.mode.id==='easy'?.86:.74));
          else speedTarget=Math.min(speedTarget,turn.safe*1.03);
        }
      }
      if(this.brakePenalty>0){this.brakePenalty=Math.max(0,this.brakePenalty-dt);speedTarget=Math.min(speedTarget,4.5);}
      this.speed=smooth(this.speed,speedTarget,1-Math.exp(-(manual?(throttle<0?8:this.turnSlide?4:2.8):1.8)*dt));
      this.progress=Math.max(0,prev+this.speed*dt);this.time=t0+dt;
      if(this.progress===0&&this.speed<0)this.speed=0;
      if(manual&&this.brakeChallenges)this._turns(prev);
      // A visibly marked speed checkpoint rewards a slow approach with an
      // exit boost. A fast crossing bounces the kart and briefly stalls it;
      // the race and steering continue without a reset.
      for(const b of this.brakes){
        if(this.brakePassed.has(b.distance)||prev>=b.distance||this.progress<b.distance)continue;
        this.brakePassed.add(b.distance);
        const crossing=bumpSpeedStatus(this.speed,b);
        if(crossing==='safe'){this.boostTime=Math.max(this.boostTime,2.15);this.events.push({type:'brake-good',kind:b.kind});}
        else if(crossing==='caution'){this.hop=Math.max(this.hop,.42);this.events.push({type:'brake-soft',kind:b.kind});}
        else{this.speed=Math.min(5.5,b.limit*.30);this.boostTime=0;this.brakePenalty=1.2;this.events.push({type:'brake-hit',kind:b.kind});}
      }
      if(this.flagship){
        for(const corner of this.track.corners){
          if(!this.finishedCorners.has(corner.at)&&this.progress>prev&&prev>=corner.at-40&&prev<corner.exit){
            const qual=Math.abs(this.lane-corner.line)<.40&&!off&&this.slip<.65;
            const score=this.cornerScores[corner.at]||[0,0];
            score[0]+=qual?dt:0;score[1]+=dt;this.cornerScores[corner.at]=score;
            if(this.progress>=corner.exit){
              this.finishedCorners.add(corner.at);
              if(score[0]/Math.max(.001,score[1])>=.50){this.cornerHits++;this.boostTime=Math.max(this.boostTime,.82);this.events.push({type:'corner',id:corner.at});}
            }
          }
        }
      }
      for(const g of [...this.track.gates,...this.track.pads]){
        if(this.visited.has(g.id)||g.distance<=prev||g.distance>this.progress)continue;
        this.visited.add(g.id);
        if(Math.abs(this.lane-g.lane)<=g.width*.5+(this.mode.id==='easy'?.10:0)){
          if(g.id.includes('-g')){this.stars++;this.boostTime=Math.max(this.boostTime,1.6);this.events.push({type:'star',id:g.id})}
          else{
            this.padHits++;this.boostTime=2.15;
            const kind=this.kart?g.kind:'surge';
            if(kind==='glide'){this.hop=.85;this.events.push({type:'glide',id:g.id})}
            else if(kind==='fastlane'){this.burstTime=1.4;this.events.push({type:'fastlane',id:g.id})}
            else this.events.push({type:'boost',id:g.id});
          }
        }else if(g.id.includes('-g'))this.events.push({type:'miss',id:g.id});
      }
      if(this.kart){
        // Automatic, optional bonuses: no extra gesture or button.
        const moving=this.speed>12&&this.progress>prev;
        this.draftCooldown=Math.max(0,this.draftCooldown-dt);
        const behind=moving&&this.draftCooldown===0&&this.rivals.some(o=>o.finished===null&&o.progress-this.progress>7&&o.progress-this.progress<32&&Math.abs(o.lane-this.lane)<.37);
        this.draft=clamp(this.draft+(behind?dt/1.10:-dt*1.7),0,1);
        if(this.draft>=1){this.draft=0;this.draftCooldown=5;this.boostTime=Math.max(this.boostTime,1.18);this.events.push({type:'draft'})}
        // Coral already awards six authored corner boosts. Other courses
        // reward a smooth inside line once per bend.
        if(!this.flagship){
          if(Math.abs(curve)<.20)this.flowLocked=false;
          const clean=moving&&!off&&!this.flowLocked&&Math.abs(curve)>.36&&Math.abs(this.lane-curve*.55)<.26&&Math.abs(this.steer)<.86;
          this.flow=clamp(this.flow+(clean?dt/1.1:-dt*2),0,1);
          if(this.flow>=1){this.flow=0;this.flowLocked=true;this.boostTime=Math.max(this.boostTime,1.05);this.events.push({type:'flow'})}
        }
      }
      // Rivals use a fixed pace and lane travel, no collisions or sudden rubber-banding.
      for(const r of this.rivals){
        if(r.finished!==null)continue;
        let targetLane=[-.48,.5,-.2][Number(r.id)]+Math.sin(r.progress*.014+Number(r.id)*2)*.25;
        let targetSpeed=r.target+Math.sin(r.progress*.013+Number(r.id))*.65;
        if(this.flagship||this.kart){
          const i=Number(r.id),bend=this.track.curve(r.progress+32);
          const upcoming=this.track.pads.find(p=>p.distance>=r.progress&&p.distance-r.progress<54);
          targetLane=clamp(bend*.46+[-.24,.25,0][i]+Math.sin(r.progress*.010+i*2.2)*.18,-.73,.73);
          if(upcoming&&i!==1)targetLane=upcoming.lane+(i===0?-.06:.10);
          // Choose space rather than ghosting directly through a close rival.
          const blockers=this.rivals.filter(o=>o!==r&&o.finished===null&&o.progress-r.progress>0&&o.progress-r.progress<13&&Math.abs(o.lane-targetLane)<.3);
          if(blockers.length)targetLane=clamp(targetLane+(targetLane>0?-.43:.43),-.78,.78);
          if(this.progress-r.progress>0&&this.progress-r.progress<11&&Math.abs(this.lane-targetLane)<.28)targetLane=clamp(targetLane+(this.lane>0?-.39:.39),-.78,.78);
          // Each rival has a fixed personality: cautious on turns, quick on
          // straights, or boost-seeker. No pace manipulation by race position.
          targetSpeed=r.target+(this.flagship?2.15:0)-(this.kart&&this.mode.id==='easy'?.75:0)+(this.coastChallenge&&i===2?(this.mode.id==='easy'?1.8:2.1):0)- Math.abs(bend)*[.65,1.7,1.0][i]+Math.sin(r.progress*.008+i*3)*.9+(r.boost>0?4.2:0);
          r.boost=Math.max(0,r.boost-dt);
          r.turn=clamp((targetLane-r.lane)*2,-1,1);
        }
        // Keep the field together: rivals drift gently toward the middle of
        // the pack (never more than a small fixed amount), so a race has
        // karts around you to chase and pass instead of an empty road.
        if(this.kart){
          const live=this.rivals.filter(o=>o.finished===null),centre=(live.reduce((t,o)=>t+o.progress,0)+this.progress)/(live.length+1);
          targetSpeed+=clamp((centre-r.progress)*.03,0,1.1)-clamp((r.progress-this.progress-70)*.02,0,.8);
        }
        r.lane=smooth(r.lane,targetLane,Math.min(1,dt*(this.flagship?1.65:1.4)));
        const bump=this.brakes.find(b=>b.distance>=r.progress&&b.distance-r.progress<25);
        if(bump)targetSpeed=Math.min(targetSpeed,bump.rivalLimit-.7);
        const rt=this.turns.find(t=>r.progress>=t.start-25&&r.progress<t.end);
        if(rt)targetSpeed=Math.min(targetSpeed,rt.safe*(r.progress<rt.start?1.08:1));
        const v0=r.progress;
        r.speed=smooth(r.speed,targetSpeed,1-Math.exp(-(bump?6:1.65)*dt));
        r.progress+=r.speed*dt;
        if(this.flagship||this.kart)for(const p of this.track.pads)if(p.distance>v0&&p.distance<=r.progress&&Math.abs(r.lane-p.lane)<p.width*.5)r.boost=1.5;
        if(r.progress>=this.track.length){r.finished=t0+dt*clamp((this.track.length-v0)/Math.max(.001,r.progress-v0),0,1);r.progress=this.track.length}
      }
      if(this.kart&&this.time>2&&this.position<beforePlace&&this.passCooldown===0&&this.progress>prev){
        this.passCooldown=1.5;this.events.push({type:'pass',position:this.position});
      }
      if(this.progress>=this.track.length){
        this.time=t0+dt*clamp((this.track.length-prev)/Math.max(.001,this.progress-prev),0,1);
        this.progress=this.track.length;this.done=true;this.events.push({type:'finish',position:this.position,time:this.time});
      }
    }
    _turns(prev){
      for(const t of this.turns){
        if(!this.turnsPassed.has(t.start)&&prev<t.start&&this.progress>=t.start){
          this.turnsPassed.add(t.start);
          if(Math.abs(this.speed)<=t.limit){this.turnClean=t;this.events.push({type:'turn-ready',id:t.start});}
          else{this.turnSlide=this.turnLost=t;this.turnClean=null;this.events.push({type:'turn-slide',id:t.start});}
        }
      }
      const s=this.turnSlide;
      if(s&&(this.progress>=s.end||this.progress<s.start||Math.abs(this.speed)<=s.safe*.8))this.turnSlide=null;
      if(this.turnLost&&(this.progress>=this.turnLost.end||this.progress<this.turnLost.start))this.turnLost=null;
      const c=this.turnClean;
      if(c&&this.progress>=c.end&&prev<c.end){this.turnClean=null;this.boostTime=Math.max(this.boostTime,2.15);this.events.push({type:'turn-good',id:c.start});}
      else if(c&&this.progress<c.start)this.turnClean=null;
    }
    step(dt,steer,throttle){
      let remain=safe(dt,0,.12,0);steer=safe(steer,-1,1,0);
      while(remain>1e-7&&!this.done){const h=Math.min(remain,1/120);this._step(h,steer,Number.isFinite(throttle)?clamp(throttle,-1,1):null);remain-=h}
      if(this.trace&&this.trace.length<2401){
        const last=this.trace[this.trace.length-1];
        if(this.time>last[0]&&(this.done||this.time-last[0]>=.25))this.trace.push([this.time,this.progress,this.lane]);
      }
      return this;
    }
    frame(phase='race'){
      return {course:this.track.id,progress:this.progress,speed:this.speed,steer:this.steer,lane:this.lane,phase,distance:this.track.length,track:this.track,
        opponents:this.rivals.filter(r=>r.finished===null||r.progress>this.progress).map(({progress,lane,color,name,id,speed,boost,turn})=>({progress,lane,color,name,id,speed,boost:boost/1.5,steer:turn})),
        brakes:this.brakes.filter(b=>b.distance>=this.progress-18),zones:[...this.brakes,...this.turns].filter(z=>z.distance>=this.progress-4).map(z=>({distance:z.distance,kind:z.kind,dir:z.dir||0})),yaw:this.yaw,sliding:!!this.turnSlide,time:this.time,boost:this.boost,kart:this.kart,hop:Math.max(this.hop,this.brakePenalty/1.2*.85),heading:this.heading,slip:this.slip,gear:this.gear,corners:this.cornerHits,section:this.section?.name||'',stars:this.stars,visited:[...this.visited],offroad:this.offroad,status:this.done?'Finish!':''};
    }
    result(){return {time:this.time,position:this.position,stars:this.stars,pads:this.padHits,corners:this.cornerHits}}
    save(){return {yaw:this.yaw,turnsPassed:[...this.turnsPassed],turnSlide:this.turnSlide?.start??null,turnLost:this.turnLost?.start??null,turnClean:this.turnClean?.start??null,brakePenalty:this.brakePenalty,brakeChallenges:this.brakeChallenges,steerOnly:this.steerOnly,brakePassed:[...this.brakePassed],kart:this.kart,coastChallenge:this.coastChallenge,draft:this.draft,flow:this.flow,draftCooldown:this.draftCooldown,flowLocked:this.flowLocked,hop:this.hop,burstTime:this.burstTime,passCooldown:this.passCooldown,revision:this.track.revision||1,heading:this.heading,grip:this.grip,slip:this.slip,gear:this.gear,cornerHits:this.cornerHits,cornerScores:this.cornerScores,finishedCorners:[...this.finishedCorners],progress:this.progress,speed:this.speed,steer:this.steer,lane:this.lane,lateral:this.lateral,time:this.time,boostTime:this.boostTime,stars:this.stars,padHits:this.padHits,done:this.done,trace:this.trace,visited:[...this.visited],rivals:this.rivals.map(r=>({...r}))}}
    restore(s){
      if(!s||typeof s!=='object'||!Number.isFinite(s.progress)||!Number.isFinite(s.time))return false;
      this.progress=safe(s.progress,0,this.track.length,0);this.brakePenalty=safe(s.brakePenalty,0,1.2,0);this.brakePassed=new Set(this.brakes.filter(b=>b.distance<=this.progress||s.brakePassed?.includes?.(b.distance)).map(b=>b.distance));this.speed=safe(s.speed,-MAX_REVERSE,55,9);this.steer=safe(s.steer,-1,1,0);
      this.heading=safe(s.heading,-2,2,0);this.yaw=safe(s.yaw,-.4,.4,0);
      this.turnsPassed=new Set(this.turns.filter(t=>t.start<=this.progress||s.turnsPassed?.includes?.(t.start)).map(t=>t.start));
      this.turnSlide=this.turns.find(t=>t.start===s.turnSlide)||null;this.turnLost=this.turns.find(t=>t.start===s.turnLost)||null;this.turnClean=this.turns.find(t=>t.start===s.turnClean)||null;this.grip=safe(s.grip,.5,1,1);this.slip=safe(s.slip,0,1,0);this.gear=Math.round(safe(s.gear,1,5,1));this.cornerHits=Math.round(safe(s.cornerHits,0,6,0));
      this.finishedCorners=new Set(Array.isArray(s.finishedCorners)?s.finishedCorners.filter(id=>this.track.corners?.some(c=>c.at===id)):(this.track.corners||[]).filter(c=>c.exit<=this.progress).map(c=>c.at));
      this.cornerScores={};for(const c of this.track.corners||[]){const v=s.cornerScores?.[c.at];if(Array.isArray(v)&&v.length===2&&v.every(Number.isFinite))this.cornerScores[c.at]=[safe(v[0],0,60,0),safe(v[1],0,60,0)]}
      this.lane=safe(s.lane,-1,1,0);this.lateral=safe(s.lateral,-3,3,0);this.time=safe(s.time,0,600,0);this.boostTime=safe(s.boostTime,0,2.15,0);
      if(this.kart){this.draft=safe(s.draft,0,1,0);this.flow=safe(s.flow,0,1,0);this.draftCooldown=safe(s.draftCooldown,0,5,0);this.flowLocked=s.flowLocked===true;this.hop=safe(s.hop,0,.85,0);this.burstTime=safe(s.burstTime,0,1.4,0);this.passCooldown=safe(s.passCooldown,0,1.5,0)}
      this.trace=validTrace(s.trace,this.track.length)?s.trace.map(p=>p.slice()):null;
      this.visited=new Set(Array.isArray(s.visited)?s.visited.filter(id=>[...this.track.gates,...this.track.pads].some(g=>g.id===id)):[]);
      this.stars=Math.round(safe(s.stars,0,this.track.gates.length,0));this.padHits=Math.round(safe(s.padHits,0,this.track.pads.length,0));this.done=this.progress>=this.track.length;
      if(Array.isArray(s.rivals)&&s.rivals.length===3)for(const r of this.rivals){const o=s.rivals.find(x=>x?.id===r.id);if(o){if(this.kart&&this.track.id==='metro'&&this.mode.id==='turbo'&&r.id==='2')r.target=safe(o.target,this.mode.ai[2],this.mode.ai[2]+2.5,this.mode.ai[2]);r.boost=safe(o.boost,0,1.5,0);r.turn=safe(o.turn,-1,1,0);r.progress=safe(o.progress,-20,this.track.length,r.progress);r.speed=safe(o.speed,0,55,r.speed);r.lane=safe(o.lane,-1,1,r.lane);r.finished=o.finished!==null&&Number.isFinite(o.finished)?safe(o.finished,0,600,0):null}}
      return true;
    }
  }
  return {Race,TRACKS,MODES,bumpSpeedStatus,bumpLimits,hazardWarningDistance,sharpTurns,turnSafeSpeed,bumpWarningDistance,formatTime,medal,validTrace,ghostAt,resolveTrack,FLAGSHIP_REV};
});

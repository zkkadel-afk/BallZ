/* Rhythm Rescue sound: a small synth band built from Web Audio oscillators
   and noise. Lead, bass, chords and drums are all generated live from the
   song's note data, so timing is exact and nothing is downloaded. */
(function(root){
 'use strict';
 const Songs=root.BallZRhythmSongs;
 const hz=m=>440*Math.pow(2,(m-69)/12);
 const STYLE={
  pop:{drums:'pop',bass:'half',pad:'hold',lead:'bright'},
  soft:{drums:'soft',bass:'whole',pad:'hold',lead:'bell'},
  waltz:{drums:'waltz',bass:'oompah',pad:'off',lead:'bright'},
  march:{drums:'march',bass:'walk',pad:'hold',lead:'brass'},
  gallop:{drums:'gallop',bass:'oompah',pad:'off',lead:'bright'},
  classical:{drums:'soft',bass:'half',pad:'hold',lead:'strings'},
  piano:{drums:'none',bass:'arp',pad:'none',lead:'piano'},
  rag:{drums:'rag',bass:'oompah',pad:'off',lead:'piano'},
  lull:{drums:'none',bass:'whole',pad:'hold',lead:'bell'},
  jig:{drums:'jig',bass:'jig',pad:'hold',lead:'bright'}
 };
 function create(){
  let ctx=null,master=null,comp=null,noise=null;
  const muted=()=>!!root.BallZMasterSound?.muted;
  function ensure(){
   try{
    if(!ctx){
     const AC=root.AudioContext||root.webkitAudioContext;if(!AC)return null;
     ctx=new AC({latencyHint:'interactive'});
     comp=ctx.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=3.5;comp.attack.value=.004;comp.release.value=.18;
     master=ctx.createGain();master.gain.value=muted()?0:.9;master.connect(comp);comp.connect(ctx.destination);
     const len=ctx.sampleRate,buf=ctx.createBuffer(1,len,ctx.sampleRate),d=buf.getChannelData(0);
     for(let i=0;i<len;i++)d[i]=Math.random()*2-1;noise=buf;
     root.BallZMasterSound?.subscribe?.(()=>setLevel(1));
    }
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
   }catch{return null;}
   return ctx;
  }
  function setLevel(v){if(!ctx)return;master.gain.setTargetAtTime(muted()?0:.9*v,ctx.currentTime,.03);}
  // Context time of the sound that is reaching the speakers right now.
  function heardTime(perf=root.performance?.now?.()){
   if(!ctx)return 0;
   try{const s=ctx.getOutputTimestamp?.();if(s&&s.performanceTime>0&&Number.isFinite(perf))return s.contextTime+(perf-s.performanceTime)/1000;}catch{}
   return ctx.currentTime-(ctx.outputLatency||ctx.baseLatency||0);
  }

  // ---- instruments; each takes a destination node ----
  function env(g,t,a,peak,decay,sustain,release,end){
   g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+a);
   g.gain.setTargetAtTime(peak*sustain,t+a,decay);g.gain.setTargetAtTime(0,end,release);
  }
  function lead(out,kind,m,t,dur,vel=1){
   const g=ctx.createGain(),f=ctx.createBiquadFilter(),end=t+Math.max(.08,dur*.92);
   f.type='lowpass';f.Q.value=2;
   // [wave, semitones above the note, level, detune in cents]
   const voices=kind==='piano'?[['triangle',0,1,0],['sine',12,.35,0]]:kind==='bell'?[['sine',0,1,0],['triangle',12,.25,0],['sine',24,.12,0]]:
    kind==='brass'?[['sawtooth',0,.6,0],['square',-12,.25,0]]:kind==='strings'?[['sawtooth',0,.4,-7],['sawtooth',0,.4,7]]:[['square',0,.45,0],['triangle',0,.7,0],['sine',12,.18,0]];
   for(const [type,semi,level,cents] of voices){
    const o=ctx.createOscillator(),og=ctx.createGain();o.type=type;o.frequency.value=hz(m+semi);o.detune.value=cents;
    og.gain.value=level;o.connect(og);og.connect(f);o.start(t);o.stop(end+.6);
   }
   const bright=kind==='piano'||kind==='bell'?4200:kind==='brass'?2600:3400;
   f.frequency.setValueAtTime(bright*1.4,t);f.frequency.setTargetAtTime(bright*.55,t+.02,.12);
   const peak=.22*vel;
   if(kind==='piano'||kind==='bell')env(g,t,.006,peak*1.2,.28,.25,.12,end);else env(g,t,kind==='strings'?.05:.012,peak,.18,.65,.07,end);
   f.connect(g);g.connect(out);
  }
  function sparkle(out,m,t){
   for(const [k,dt] of [[24,0],[31,.05],[36,.1]]){
    const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.value=hz(Math.min(108,m+k));
    g.gain.setValueAtTime(0,t+dt);g.gain.linearRampToValueAtTime(.05,t+dt+.004);g.gain.setTargetAtTime(0,t+dt+.01,.07);
    o.connect(g);g.connect(out);o.start(t+dt);o.stop(t+dt+.5);
   }
  }
  function bass(out,m,t,dur,vel=1){
   const o=ctx.createOscillator(),o2=ctx.createOscillator(),g=ctx.createGain(),f=ctx.createBiquadFilter();
   o.type='triangle';o2.type='sine';o.frequency.value=hz(m);o2.frequency.value=hz(m-12);
   f.type='lowpass';f.frequency.value=900;o.connect(f);o2.connect(f);f.connect(g);g.connect(out);
   const end=t+Math.max(.1,dur*.85);env(g,t,.008,.32*vel,.2,.55,.06,end);o.start(t);o2.start(t);o.stop(end+.4);o2.stop(end+.4);
  }
  function pad(out,tones,t,dur,vel=1){
   const g=ctx.createGain(),f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=1400;f.connect(g);g.connect(out);
   const end=t+Math.max(.1,dur*.95);
   for(const m of tones){const o=ctx.createOscillator();o.type='sawtooth';o.frequency.value=hz(m);o.detune.value=(Math.random()-.5)*10;o.connect(f);o.start(t);o.stop(end+.6);}
   env(g,t,dur>.6?.06:.01,.045*vel,.25,.7,.12,end);
  }
  function drum(out,kind,t,vel=1){
   if(kind==='kick'){
    const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(45,t+.12);
    g.gain.setValueAtTime(.9*vel,t);g.gain.exponentialRampToValueAtTime(.001,t+.3);o.connect(g);g.connect(out);o.start(t);o.stop(t+.32);return;
   }
   const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=noise;
   s.playbackRate.value=.9+Math.random()*.2;
   if(kind==='snare'){f.type='bandpass';f.frequency.value=1900;f.Q.value=.7;g.gain.setValueAtTime(.42*vel,t);g.gain.exponentialRampToValueAtTime(.001,t+.17);
    const o=ctx.createOscillator(),og=ctx.createGain();o.type='triangle';o.frequency.value=190;og.gain.setValueAtTime(.25*vel,t);og.gain.exponentialRampToValueAtTime(.001,t+.09);o.connect(og);og.connect(out);o.start(t);o.stop(t+.1);}
   else if(kind==='hat'){f.type='highpass';f.frequency.value=7200;g.gain.setValueAtTime(.16*vel,t);g.gain.exponentialRampToValueAtTime(.001,t+.045);}
   else if(kind==='stick'){f.type='bandpass';f.frequency.value=3200;f.Q.value=4;g.gain.setValueAtTime(.5*vel,t);g.gain.exponentialRampToValueAtTime(.001,t+.05);}
   else{f.type='highpass';f.frequency.value=5200;g.gain.setValueAtTime(.09*vel,t);g.gain.exponentialRampToValueAtTime(.001,t+.07);} // shaker
   s.connect(f);f.connect(g);g.connect(out);s.start(t,Math.random()*.5);s.stop(t+.25);
  }
  // A soft drum tap for a hit that matched no note. Never a "wrong" sound.
  function tap(force=1){if(!ensure()||muted())return;const t=ctx.currentTime+.005;drum(master,'stick',t,.35*Math.min(1.4,.6+force*.1));}
  function blip(up=true){if(!ensure()||muted())return;const t=ctx.currentTime+.005;lead(master,'bell',up?84:79,t,.08,.5);}
  function whoosh(){if(!ensure()||muted())return;const t=ctx.currentTime+.005;const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=noise;f.type='bandpass';f.Q.value=1.2;f.frequency.setValueAtTime(400,t);f.frequency.exponentialRampToValueAtTime(5000,t+.35);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.2,t+.08);g.gain.exponentialRampToValueAtTime(.001,t+.45);s.connect(f);f.connect(g);g.connect(master);s.start(t);s.stop(t+.5);}
  function fanfare(stars=3){
   if(!ensure()||muted())return;const t=ctx.currentTime+.05;
   const seq=[[72,0],[76,.12],[79,.24],[84,.36]];if(stars>=2)seq.push([88,.52]);if(stars>=3)seq.push([91,.68]);
   for(const [m,dt] of seq){lead(master,'bright',m,t+dt,.22,.9);sparkle(master,m,t+dt);}
   drum(master,'kick',t,.8);drum(master,'snare',t+.36,.6);
  }

  // Everything one play-through schedules, in song seconds.
  function backingEvents(song,map){
   const arr=map.arrangement,st=STYLE[song.style]||STYLE.pop,ev=[],beats=song.beats,lead0=arr.lead;
   const spb=b=>map.secondsPerBeat(b);
   // Drums on the bar grid.
   const barCount=Math.ceil((arr.length-lead0)/beats);
   for(let bar=0;bar<barCount;bar++){
    const b0=lead0+bar*beats;
    const pattern={
     pop:[['kick',0],['hat',.5],['snare',1],['hat',1.5],['kick',2],['hat',2.5],['snare',3],['hat',3.5],['hat',0,.6],['hat',1,.6],['hat',2,.6],['hat',3,.6]],
     soft:[['kick',0,.6],['shaker',1],['shaker',2],['shaker',3],['kick',2,.45]],
     waltz:[['kick',0],['hat',1],['hat',2]],
     march:[['kick',0],['snare',1],['kick',2],['snare',3],['hat',.5],['hat',1.5],['hat',2.5],['hat',3.5]],
     gallop:[['kick',0],['snare',.5],['kick',1],['snare',1.5],['kick',2],['snare',2.5],['kick',3],['snare',3.5]],
     rag:[['kick',0],['hat',.5],['kick',1],['hat',1.5]],
     // 6/8 songs count in eighths: a strong beat on 1 and 4.
     jig:[['kick',0],['hat',1],['hat',2],['snare',3],['hat',4],['hat',5]],
     none:[]
    }[st.drums]||[];
    for(const [kind,off,vel=1] of pattern){if(off>=beats)continue;const b=b0+off;if(b<arr.length)ev.push({t:map.at(b),type:'drum',kind,vel});}
   }
   // Bass and chords follow the chord chart.
   for(const c of arr.harmony){
    if(!c.chord)continue;
    const root=36+c.chord.root,fifth=root+7,tones=c.chord.tones.map(p=>60+((p-0)%12)).map(m=>m>67?m-12:m);
    const t=map.at(c.beat),dur=map.at(c.beat+c.beats)-t;
    const step=(b,len,m,vel=1)=>ev.push({t:map.at(b),type:'bass',m,dur:map.at(b+len)-map.at(b),vel});
    if(st.bass==='whole')step(c.beat,c.beats,root);
    else if(st.bass==='half'){for(let k=0;k<c.beats;k+=2)step(c.beat+k,Math.min(2,c.beats-k),k%4?fifth-12:root);}
    else if(st.bass==='walk'){for(let k=0;k<c.beats;k++)step(c.beat+k,1,k%2?fifth-12:root);}
    else if(st.bass==='arp'){const arp=[root,root+7,root+12,root+(c.chord.minor?15:16),root+12,root+7];let i=0;for(let k=0;k<c.beats-1e-6;k+=.5)step(c.beat+k,.5,arp[i++%arp.length],.7);}
    else if(st.bass==='jig'){for(let k=0;k<c.beats-1e-6;k+=3)step(c.beat+k,Math.min(3,c.beats-k),k%6?fifth-12:root);}
    else if(st.bass==='oompah'){for(let k=0;k<c.beats-1e-6;k++){step(c.beat+k,.5,k%2?fifth-12:root);if(st.pad==='off')ev.push({t:map.at(c.beat+k+.5),type:'pad',tones,dur:spb(c.beat)*.35,vel:.9});}}
    if(st.pad==='hold')ev.push({t,type:'pad',tones,dur,vel:1});
    if(st.pad==='off'&&st.bass!=='oompah')for(let k=1;k<c.beats;k++)ev.push({t:map.at(c.beat+k),type:'pad',tones,dur:spb(c.beat)*.45,vel:.9});
   }
   return ev.sort((a,b)=>a.t-b.t);
  }

  // A player runs one song: backing always, melody per mode. In 'all' mode
  // (jukebox preview) the whole tune plays; in 'chart' mode the player's
  // notes play bright only when hit, with a faint guide so the tune stays clear.
  // Band Rescue: with band:true the drums, bass and keys start almost silent
  // and come back one at a time (join), so the song gets fuller as you play.
  function player(song,{tempo=1,chart=null,from=0,to=Infinity,volume=1,countIn=0,mode='all',band=false}={}){
   if(!ensure())return null;
   const map=Songs.timeMap(song,tempo),out=ctx.createGain();out.gain.value=volume;out.connect(master);
   const part={};for(const k of ['drums','bass','keys']){const g=ctx.createGain();g.gain.value=band?.06:1;g.connect(out);part[k]=g;}
   const st=STYLE[song.style]||STYLE.pop;
   const chartIds=new Set();
   const events=backingEvents(song,map);
   const melody=map.arrangement.notes.map(n=>({t:map.at(n.beat),dur:map.at(n.beat+n.beats)-map.at(n.beat),m:n.midi}));
   if(mode==='chart'&&chart){for(const n of chart.notes)chartIds.add(Math.round(n.t*1000));}
   for(const n of melody){
    const inChart=chartIds.has(Math.round(n.t*1000));
    events.push({t:n.t,type:'lead',m:n.m,dur:n.dur,vel:mode==='chart'?(inChart?.16:.55):.85});
   }
   events.sort((a,b)=>a.t-b.t);
   // Count-in: one bar of sticks so the beat is clear before the first note.
   const spb=map.secondsPerBeat(0),leadIn=countIn?countIn*spb:0;
   const startAt=ctx.currentTime+.12+leadIn,t0=startAt-from,ctx0=ctx.currentTime,perf0=(root.performance?.now?.()||0)/1000;
   if(countIn)for(let k=0;k<countIn;k++)drum(out,'stick',startAt-leadIn+k*spb,k===0?.9:.6);
   let cursor=events.findIndex(e=>e.t>=from-.001);if(cursor<0)cursor=events.length;
   let stopped=false,timer=null;
   function pump(){
    if(stopped)return;const horizon=ctx.currentTime+.18;
    while(cursor<events.length){
     const e=events[cursor],at=t0+e.t;if(e.t>to||at>horizon)break;cursor++;
     if(at<ctx.currentTime-.02)continue;
     if(e.type==='drum')drum(part.drums,e.kind,at,e.vel);
     else if(e.type==='bass')bass(part.bass,e.m,at,e.dur,e.vel);
     else if(e.type==='pad')pad(part.keys,e.tones,at,e.dur,e.vel);
     else if(e.type==='lead')lead(out,st.lead,e.m,at,e.dur,e.vel);
    }
    if(cursor>=events.length||events[cursor].t>to){if(to<Infinity&&!stopped){const endAt=t0+to;out.gain.setTargetAtTime(0,Math.max(ctx.currentTime,endAt-.4),.25);}return;}
    timer=setTimeout(pump,30);
   }
   pump();
   return {
    map,t0,
    // Song time (seconds) of what is being heard now.
    // If the browser has not let sound start yet, a plain clock keeps the
    // song moving (silently) instead of freezing the highway.
    songTime:(perf)=>{
     if(ctx.state==='running'&&ctx.currentTime>ctx0)return heardTime(perf)-t0;
     const p=(perf??root.performance?.now?.()??0)/1000;return p-perf0-(t0-ctx0);
    },
    // A hit: play the note bright exactly on its beat, or now if late.
    rescue(note,grade){
     if(stopped)return;const at=Math.max(ctx.currentTime+.004,t0+note.t);
     lead(out,st.lead,note.midi,at,Math.min(note.dur,1.6),grade==='perfect'?1.05:.9);
     if(grade==='perfect')sparkle(out,note.midi,at);
    },
    // A band part comes back for the rest of the song.
    join(name){const g=part[name];if(!g||stopped)return;g.gain.cancelScheduledValues(ctx.currentTime);g.gain.setTargetAtTime(1,ctx.currentTime,.35);},
    // A big slap on the beat: a crash on top of the drums.
    crash(note){if(stopped)return;const at=Math.max(ctx.currentTime+.004,t0+note.t);drum(out,'snare',at,1.15);drum(out,'kick',at,1);},
    stop(fade=.25){if(stopped)return;stopped=true;clearTimeout(timer);try{out.gain.cancelScheduledValues(ctx.currentTime);out.gain.setTargetAtTime(0,ctx.currentTime,fade/3);setTimeout(()=>{try{out.disconnect();}catch{}},fade*1000+400);}catch{}},
    get stopped(){return stopped;}
   };
  }
  function suspend(){try{if(ctx&&ctx.state==='running')ctx.suspend();}catch{}}
  function resume(){try{if(ctx&&ctx.state==='suspended')ctx.resume();}catch{}}
  return {ensure,player,tap,blip,whoosh,fanfare,setLevel,heardTime,suspend,resume,get context(){return ctx;},backingEvents,STYLE};
 }
 root.BallZRhythmAudio={create,STYLE};
})(typeof globalThis!=='undefined'?globalThis:this);

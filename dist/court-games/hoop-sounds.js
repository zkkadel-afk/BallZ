/* Ten original rim hits, five backboard hits, ten net swishes and ten wood
   bounces, synthesized as ringing metal, glass, rope and hardwood. A shuffled bag plays all of a kind before any
   returns, and never the same one twice in a row. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('../sound-kit.js'):root.BallZSoundKit);if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZHoopSounds=api})(globalThis,function(kit){
'use strict';
// ring: [Hz, seconds, level, delay?, bend?]   knock: [Hz, Q, seconds, level, delay?, attack?, sweep-to Hz?]
const RIM=[
 {name:'clank',gain:1,ring:[[523,.26,.5],[1187,.20,.34],[1968,.13,.2]],knock:[[1900,1.6,.05,.5]]},
 {name:'dull thunk',gain:1.25,ring:[[196,.14,.8],[317,.10,.4]],knock:[[480,1,.07,.7]]},
 {name:'high ping',gain:.72,ring:[[1420,.42,.42],[2635,.30,.22],[3910,.16,.1]],knock:[[4200,2,.025,.4]]},
 {name:'double rattle',gain:1.2,ring:[[610,.09,.5],[1370,.07,.3],[655,.16,.42,.085],[1490,.12,.26,.085]],knock:[[1500,1.4,.035,.5],[1700,1.4,.04,.4,.085]]},
 {name:'deep gong',gain:1.05,ring:[[147,.55,.55],[352,.46,.45],[571,.34,.26],[893,.2,.12]],knock:[[320,.9,.05,.5]]},
 {name:'spring twang',gain:.95,ring:[[262,.38,.5,0,.86],[540,.32,.4,0,.9],[1105,.2,.22,0,.93]],knock:[[2300,2.5,.03,.4]]},
 {name:'soft graze',gain:1.5,ring:[[840,.10,.14]],knock:[[2700,.7,.16,.6],[1200,.8,.10,.35,.03]]},
 {name:'bracket clunk',gain:1.15,ring:[[233,.11,.6],[415,.16,.5,.018],[733,.10,.3,.018]],knock:[[900,1.2,.05,.65],[380,1,.07,.4,.02]]},
 {name:'bright ring',gain:.8,ring:[[784,.62,.4],[793,.60,.3],[1661,.44,.24],[2790,.26,.12]],knock:[[3000,1.8,.03,.4]]},
 {name:'loose bolts',gain:2,ring:[[930,.05,.42],[1210,.05,.34,.055],[1010,.05,.28,.10],[1330,.07,.22,.138]],knock:[[2200,2,.025,.5],[2600,2,.025,.4,.055],[2300,2,.02,.32,.10],[2800,2,.02,.24,.138]]}
];
const BOARD=[
 {name:'glass thud',gain:1.1,ring:[[172,.17,.8,0,.6],[388,.10,.3]],knock:[[900,1,.09,.5]]},
 {name:'glass knock',gain:1,ring:[[268,.12,.6,0,.75],[1240,.09,.22]],knock:[[1600,1.3,.05,.6]]},
 {name:'frame rattle',gain:.95,ring:[[205,.13,.6,0,.7],[690,.07,.25,.06],[720,.07,.18,.11]],knock:[[700,.9,.08,.55],[2100,2,.03,.3,.06],[2300,2,.03,.2,.11]]},
 {name:'deep boom',gain:1.15,ring:[[108,.28,.9,0,.7],[216,.18,.4]],knock:[[420,.8,.10,.6]]},
 {name:'clear tap',gain:.85,ring:[[452,.15,.5],[1810,.18,.24],[3020,.10,.1]],knock:[[3300,1.8,.03,.45]]}
];
const SWISH=[
 {name:'clean swish',gain:1,ring:[],knock:[[2100,.7,.28,.7,0,.02,1200]]},
 {name:'crisp snap',gain:1.2,ring:[],knock:[[5200,1.2,.07,.8,0,.003],[3300,1.2,.16,.35,.02,.01,2200]]},
 {name:'soft whisper',gain:1.5,ring:[],knock:[[1100,.9,.42,.62,0,.10,650]]},
 {name:'rope whip',gain:1.5,ring:[],knock:[[700,1.3,.20,.6,0,.07,4200],[4300,1.4,.07,.8,.16,.003]]},
 {name:'deep whoosh',gain:1.6,ring:[],knock:[[480,.9,.36,.9,0,.04,260]]},
 {name:'double flick',gain:1.4,ring:[],knock:[[3000,1.4,.07,.7,0,.005],[2100,1.4,.13,.7,.15,.006]]},
 {name:'silky drop',gain:1.1,ring:[],knock:[[4200,.9,.36,.6,0,.05,800]]},
 {name:'cord rustle',gain:2.4,ring:[],knock:[[2600,2.2,.045,.6,0,.003],[1500,2.2,.05,.6,.06,.003],[3400,2.2,.045,.5,.12,.003],[1200,2,.05,.5,.18,.003],[2300,2,.05,.35,.24,.003]]},
 {name:'pop and swish',gain:1.05,ring:[[230,.09,.8,0,.5]],knock:[[2400,.8,.22,.55,.05,.02,1600]]},
 {name:'airy rush',gain:1.1,ring:[],knock:[[6500,.9,.30,.6,0,.05,3600]]}
];
const WOOD=[
 {name:'solid bounce',gain:1.1,ring:[[165,.12,.8,0,.5]],knock:[[620,1,.05,.5]]},
 {name:'hollow plank',gain:1.05,ring:[[228,.13,.7,0,.72],[456,.07,.25]],knock:[[880,1.4,.04,.45]]},
 {name:'low thump',gain:1.25,ring:[[112,.17,.95,0,.55]],knock:[[340,.8,.07,.5]]},
 {name:'sharp slap',gain:.95,ring:[[190,.07,.5,0,.6]],knock:[[1900,.9,.035,.75],[700,1,.05,.4]]},
 {name:'woody knock',gain:1,ring:[[318,.09,.6,0,.85],[742,.05,.28]],knock:[[1200,1.6,.03,.45]]},
 {name:'rubber boing',gain:1,ring:[[132,.20,.8,0,1.7],[264,.14,.3,0,1.7]],knock:[[540,1,.04,.35]]},
 {name:'loose board',gain:1.05,ring:[[205,.10,.7,0,.65],[265,.06,.3,.045]],knock:[[800,1,.04,.45],[1500,2,.025,.35,.045]]},
 {name:'padded thud',gain:1.35,ring:[[138,.11,.75,0,.55]],knock:[[260,.7,.09,.7]]},
 {name:'gym echo',gain:1,ring:[[176,.12,.8,0,.55],[172,.10,.22,.11,.55]],knock:[[700,1,.05,.5],[600,.8,.07,.18,.11]]},
 {name:'bright tap',gain:1.3,ring:[[262,.07,.5,0,.75],[1180,.04,.2]],knock:[[2600,1.3,.025,.5]]}
];
return {RIM,BOARD,SWISH,WOOD,bag:kit.bag,play:kit.play};
});

/* Science Lab graph renderer: crisp canvas line graphs with labelled axes and
   units, shared by the live screen, the lab report and the saved picture. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BallZScienceGraph=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const THEMES={
  dark:{bg:'transparent',grid:'#ffffff14',axis:'#ffffff3d',text:'#a9b8b0',title:'#eef5ef',shade:'#b9fa6619',shadeLine:'#b9fa6655',marker:'#ffffff70'},
  light:{bg:'#ffffff',grid:'#0b1a1514',axis:'#0b1a1540',text:'#4c5b55',title:'#0f1c18',shade:'#2f9e4420',shadeLine:'#2f9e4466',marker:'#0b1a1570'}
 };
 function nice(min,max,count=5){
  if(!Number.isFinite(min)||!Number.isFinite(max)){min=0;max=1;}
  if(min===max){const pad=Math.abs(min)*.2||1;min-=pad;max+=pad;}
  const raw=(max-min)/count,mag=10**Math.floor(Math.log10(raw)),f=raw/mag;
  const step=(f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*mag;
  return {min:Math.floor(min/step)*step,max:Math.ceil(max/step)*step,step};
 }
 // Bright screen colours read faintly on white paper, so print them darker.
 function darken(hex,amount=.35){
  const m=/^#([0-9a-f]{6})$/i.exec(hex||'');if(!m)return hex;
  const n=parseInt(m[1],16),c=[n>>16,(n>>8)&255,n&255].map(x=>Math.round(x*(1-amount)));
  return '#'+c.map(x=>x.toString(16).padStart(2,'0')).join('');
 }
 function fmt(v,step){
  const d=step>=1?0:step>=.1?1:step>=.01?2:3;
  const s=v.toFixed(d);return Number(s)===0?(0).toFixed(d):s;
 }
 // series: [{t:[], v:[], color, label}], all sharing one time axis (seconds).
 function draw(ctx,box,{series=[],theme='dark',unit='',xLabel='time (s)',range=null,xOffset=0,include=[],shade=[],markers=[],empty='Waiting for motion…',font='system-ui, sans-serif'}={}){
  const th=THEMES[theme]||THEMES.dark,{x:X,y:Y,w:W,h:H}=box;
  ctx.save();
  if(th.bg!=='transparent'){ctx.fillStyle=th.bg;ctx.fillRect(X,Y,W,H);}
  const pad={l:54,r:14,t:22,b:30},pw=W-pad.l-pad.r,ph=H-pad.t-pad.b;
  let tmin=Infinity,tmax=-Infinity,vmin=Infinity,vmax=-Infinity;
  for(const s of series)for(let i=0;i<s.t.length;i++){const t=s.t[i],v=s.v[i];if(!Number.isFinite(v))continue;if(t<tmin)tmin=t;if(t>tmax)tmax=t;if(v<vmin)vmin=v;if(v>vmax)vmax=v;}
  if(range){tmin=range[0];tmax=range[1];}
  const hasData=vmin<=vmax&&tmax>tmin;
  for(const v of include){vmin=Math.min(vmin,v);vmax=Math.max(vmax,v);}
  const ys=nice(vmin,vmax,4),xs=nice(tmin+xOffset,tmax+xOffset,6);
  const px=t=>X+pad.l+((t+xOffset-(tmin+xOffset))/((tmax-tmin)||1))*pw;
  const py=v=>Y+pad.t+(1-(v-ys.min)/((ys.max-ys.min)||1))*ph;
  ctx.font='600 11px '+font;ctx.textBaseline='middle';
  // Grid and value labels
  ctx.strokeStyle=th.grid;ctx.lineWidth=1;ctx.fillStyle=th.text;ctx.textAlign='right';
  for(let v=ys.min;v<=ys.max+ys.step/2;v+=ys.step){const y=Math.round(py(v))+.5;ctx.beginPath();ctx.moveTo(X+pad.l,y);ctx.lineTo(X+W-pad.r,y);ctx.stroke();ctx.fillText(fmt(v,ys.step),X+pad.l-8,y);}
  ctx.textAlign='center';ctx.textBaseline='top';
  if(hasData||range)for(let t=xs.min;t<=xs.max+xs.step/2;t+=xs.step){const tt=t-xOffset;if(tt<tmin-1e-9||tt>tmax+1e-9)continue;const x=Math.round(px(tt))+.5;ctx.beginPath();ctx.moveTo(x,Y+pad.t);ctx.lineTo(x,Y+pad.t+ph);ctx.stroke();ctx.fillText(fmt(t,xs.step),x,Y+pad.t+ph+7);}
  // Axis titles: unit above the value axis, time under the time axis.
  ctx.fillStyle=th.title;ctx.font='700 11px '+font;ctx.textAlign='left';ctx.textBaseline='alphabetic';ctx.fillText(unit,X+6,Y+13);
  ctx.textAlign='right';ctx.fillStyle=th.text;ctx.font='600 10.5px '+font;ctx.fillText(xLabel,X+W-pad.r,Y+H-3);
  ctx.save();ctx.beginPath();ctx.rect(X+pad.l,Y+pad.t-2,pw,ph+4);ctx.clip();
  // Shaded sections, such as the free fall.
  for(const [a,b] of shade){const x0=px(a),x1=px(b);ctx.fillStyle=th.shade;ctx.fillRect(x0,Y+pad.t,x1-x0,ph);ctx.strokeStyle=th.shadeLine;ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(x0,Y+pad.t);ctx.lineTo(x0,Y+pad.t+ph);ctx.moveTo(x1,Y+pad.t);ctx.lineTo(x1,Y+pad.t+ph);ctx.stroke();ctx.setLineDash([]);}
  // Labels that would overlap step down a row.
  const placed=[];
  for(const m of markers){const x=px(m.t);ctx.strokeStyle=m.color||th.marker;ctx.setLineDash([3,4]);ctx.beginPath();ctx.moveTo(x,Y+pad.t);ctx.lineTo(x,Y+pad.t+ph);ctx.stroke();ctx.setLineDash([]);
   if(m.label){ctx.font='700 10px '+font;const w=ctx.measureText(m.label).width+10;let row=0;while(placed.some(p=>p.row===row&&x<p.x+p.w&&x+w>p.x))row++;placed.push({x,w,row});
    ctx.fillStyle=m.color||th.text;ctx.textAlign='left';ctx.textBaseline='top';ctx.fillText(m.label,x+4,Y+pad.t+3+row*13);}}
  // Lines
  ctx.lineJoin='round';ctx.lineCap='round';
  for(const s of series){
   if(!s.t.length)continue;
   ctx.strokeStyle=theme==='light'?darken(s.color):s.color;ctx.lineWidth=s.width||2.2;ctx.beginPath();let pen=false;
   for(let i=0;i<s.t.length;i++){const v=s.v[i];if(!Number.isFinite(v)){pen=false;continue;}const x=px(s.t[i]),y=py(v);if(pen)ctx.lineTo(x,y);else{ctx.moveTo(x,y);pen=true;}}
   ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle=th.axis;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(X+pad.l+.5,Y+pad.t);ctx.lineTo(X+pad.l+.5,Y+pad.t+ph+.5);ctx.lineTo(X+W-pad.r,Y+pad.t+ph+.5);ctx.stroke();
  if(!hasData&&empty){ctx.fillStyle=th.text;ctx.font='650 13px '+font;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(empty,X+pad.l+pw/2,Y+pad.t+ph/2);}
  ctx.restore();
 }
 // Average of each group as a bar, with an error bar of ± one standard
 // deviation and every single trial as a dot, so spread is easy to see.
 function bars(ctx,box,{groups=[],theme='dark',unit='',reference=null,referenceLabel='',font='system-ui, sans-serif',palette=['#b9fa66','#67d9ff','#ffd166','#c792ff','#ff9f5a','#ff6fae']}={}){
  const th=THEMES[theme]||THEMES.dark,{x:X,y:Y,w:W,h:H}=box;
  ctx.save();
  if(th.bg!=='transparent'){ctx.fillStyle=th.bg;ctx.fillRect(X,Y,W,H);}
  const pad={l:54,r:14,t:22,b:40},pw=W-pad.l-pad.r,ph=H-pad.t-pad.b;
  let hi=0;for(const g of groups){hi=Math.max(hi,(g.mean||0)+(g.sd||0),...(g.values||[]));}
  if(reference)hi=Math.max(hi,reference);
  const ys=nice(0,hi||1,4),py=v=>Y+pad.t+(1-(v-ys.min)/((ys.max-ys.min)||1))*ph;
  ctx.font='600 11px '+font;ctx.strokeStyle=th.grid;ctx.fillStyle=th.text;ctx.textAlign='right';ctx.textBaseline='middle';
  for(let v=ys.min;v<=ys.max+ys.step/2;v+=ys.step){const y=Math.round(py(v))+.5;ctx.beginPath();ctx.moveTo(X+pad.l,y);ctx.lineTo(X+W-pad.r,y);ctx.stroke();ctx.fillText(fmt(v,ys.step),X+pad.l-8,y);}
  ctx.fillStyle=th.title;ctx.font='700 11px '+font;ctx.textAlign='left';ctx.textBaseline='alphabetic';ctx.fillText(unit,X+6,Y+13);
  const slot=pw/Math.max(1,groups.length),bw=Math.min(70,slot*.5);
  groups.forEach((g,i)=>{
   const cx=X+pad.l+slot*(i+.5),c=theme==='light'?darken(palette[i%palette.length]):palette[i%palette.length];
   if(Number.isFinite(g.mean)){const top=py(g.mean);ctx.fillStyle=c+(theme==='light'?'55':'40');ctx.fillRect(cx-bw/2,top,bw,py(0)-top);ctx.fillStyle=c;ctx.fillRect(cx-bw/2,top,bw,3);}
   for(const [k,v] of (g.values||[]).entries()){const jitter=((k%5)-2)*bw*.09;ctx.fillStyle=c;ctx.beginPath();ctx.arc(cx+jitter,py(v),3.2,0,Math.PI*2);ctx.fill();}
   if(g.n>1&&Number.isFinite(g.sd)){const a=py(g.mean+g.sd),b=py(Math.max(0,g.mean-g.sd));ctx.strokeStyle=th.title;ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(cx,a);ctx.lineTo(cx,b);ctx.moveTo(cx-9,a);ctx.lineTo(cx+9,a);ctx.moveTo(cx-9,b);ctx.lineTo(cx+9,b);ctx.stroke();}
   ctx.fillStyle=th.title;ctx.font='700 11.5px '+font;ctx.textAlign='center';ctx.textBaseline='top';
   const name=g.name.length>16?g.name.slice(0,15)+'…':g.name;ctx.fillText(name,cx,Y+pad.t+ph+8);
   ctx.fillStyle=th.text;ctx.font='600 10px '+font;ctx.fillText((g.n||0)+' trial'+(g.n===1?'':'s'),cx,Y+pad.t+ph+22);
  });
  if(reference){const y=py(reference);ctx.strokeStyle=th.marker;ctx.setLineDash([5,5]);ctx.beginPath();ctx.moveTo(X+pad.l,y);ctx.lineTo(X+W-pad.r,y);ctx.stroke();ctx.setLineDash([]);
   if(referenceLabel){ctx.fillStyle=th.text;ctx.font='700 10px '+font;ctx.textAlign='right';ctx.textBaseline='bottom';ctx.fillText(referenceLabel,X+W-pad.r,y-3);}}
  ctx.strokeStyle=th.axis;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(X+pad.l+.5,Y+pad.t);ctx.lineTo(X+pad.l+.5,Y+pad.t+ph+.5);ctx.lineTo(X+W-pad.r,Y+pad.t+ph+.5);ctx.stroke();
  ctx.restore();
 }
 function renderBars(canvas,options){
  const dpr=Math.min(2,(typeof devicePixelRatio==='number'&&devicePixelRatio)||1);
  const w=Math.max(120,canvas.clientWidth||600),h=Math.max(90,canvas.clientHeight||220);
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
  const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  bars(ctx,{x:0,y:0,w,h},options);
 }
 // Fit a canvas to its CSS size at device resolution, then draw.
 function render(canvas,options){
  const dpr=Math.min(2,(typeof devicePixelRatio==='number'&&devicePixelRatio)||1);
  const w=Math.max(120,canvas.clientWidth||600),h=Math.max(90,canvas.clientHeight||220);
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
  const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  draw(ctx,{x:0,y:0,w,h},options);
 }
 return {draw,render,bars,renderBars,nice,fmt,darken,THEMES};
});

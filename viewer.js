import{recover}from './recovery.js?v=6';
import{configured,uploadGraph,openHosted}from './hosted.js?v=6';
import{categories,colors,encode,decode,totals,example}from './codec.js?v=6';
import{isCorpse,caveKind,cleanName,shaftColor,visitsFrom,placeMarkers,corpseDrop}from './markers.js?v=6';
const $=id=>document.getElementById(id),canvas=$('plot'),ctx=canvas.getContext('2d');
const overlay=$('hoverPlot'),octx=overlay.getContext('2d');
const font='14px ui-monospace, Consolas, monospace';
let showCaves=true,showBodies=true,filtersOpen=true,pins=[],visits=[],byMarker=new Map(),available=[],hoverRequest=0;

let data,mask=categories.map(()=>true),mode='breakdown',gross=false,start=0,end=1,mouse=null,drag=null,geom;
const money=n=>Math.abs(n)>=1e6?(n/1e6).toFixed(2)+'M':Math.abs(n)>=1000?(n/1000).toFixed(1)+'k':String(Math.round(n));
const time=n=>n>=3600?Math.floor(n/3600)+'h '+Math.floor(n%3600/60)+'m':Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
const net=p=>p.slice(1,7).reduce((s,v,i)=>s+(mask[i]?v:0),0);
const grossVal=p=>net(p)+(mask[3]?p[7]-p[4]:0);
const length=()=>data.points.at(-1)[0];
let stackMap=new Map(),shift=false,detailCache=null;
function indexAt(t){let l=0,r=data.points.length;while(l<r){let m=(l+r)>>1;if(data.points[m][0]<=t)l=m+1;else r=m;}return Math.max(0,l-1);}
function rebuildStack(){stackMap=new Map(data.points.map((p,i)=>[p,recoverCache[i]]));}
let recoverCache=[];
function present(i){return available.includes(i);}
function updateStats(){$('netLabel').textContent=mask.every((on,i)=>on||!present(i))?'Net profit':'Selected';const p=data.points.at(-1),n=net(p);$('net').textContent=money(n);$('rate').textContent=money((n-(mask[3]?p[4]:0))*3600/length());recoverCache=recover(data.points,mask);rebuildStack();}
function itemRows(t,g){if(!data.meta)return [];if(detailCache?.t===t&&detailCache.g===g)return detailCache.rows;
 const sums=new Map();for(const [at,group,item,value] of data.meta.details){if(at>t)break;if(group===g)sums.set(item,(sums.get(item)||0)+value);}
 const rows=[...sums].sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]));detailCache={t,g,rows};return rows;}

let loadGeneration=0;
async function reload(){
 const generation=++loadGeneration;
 try{
  const incoming=await (location.hash.startsWith('#sj3=')?openHosted(location.hash):decode(location.hash));if(generation!==loadGeneration)return;data=incoming;start=0;end=length();mouse=null;mask=categories.map(()=>true);$('empty').hidden=true;$('panel').hidden=false;
  $('title').textContent=data.title;const last=data.points.at(-1),n=totals(last);
  $('net').textContent=money(n);$('rate').textContent=money((n-last[4])*3600/length());$('duration').textContent=time(length());
  $('panel').classList.toggle('extended',!!data.meta);document.querySelectorAll('[data-extended]').forEach(el=>el.hidden=!data.meta);
  $('metadata').textContent=data.meta?[data.meta.condition,data.meta.vanguard?'Vanguard included':'Vanguard excluded',data.meta.missing?data.meta.missing+' unpriced':''].filter(Boolean).join(' · '):'';
  if(data.meta){$('shaftCount').textContent=data.meta.shafts;$('shaftRate').textContent=(data.meta.shafts*3600/length()).toFixed(1);$('shaftAverage').textContent=data.meta.shafts?money(data.meta.shaftProfit/data.meta.shafts):'—';}
  detailCache=null;available=categories.map((_,i)=>i).filter(i=>data.points.some(p=>p[i+1]!==0||(i===3&&p[7]!==0)));if(!available.length)available=[0];({visits,byMarker}=visitsFrom(data.markers));updateStats();
  $('details').textContent=data.points.length+' points · '+location.href.length+' URL characters';
  $('status').textContent=location.hash.startsWith('#sj3=')?('Encrypted shared graph · expires after 30 days'+(new URLSearchParams(location.search).get('preview')==='1'?' · public Discord preview':'')):location.hash.startsWith('#sj2=')?'Loaded from URL · lossless gzip compression':'Loaded from URL · legacy uncompressed link';
  buildFilters();
  $('caves').hidden=!data.markers.some(m=>caveKind(m[1]));
  draw();
 }catch(e){if(generation!==loadGeneration)return;data=null;$('panel').hidden=true;$('empty').hidden=false;$('emptyTitle').textContent=location.hash?'Invalid graph link':'Open a graph link';$('message').textContent=location.hash?e.message:'This viewer reconstructs a graph from the link itself. Load the sample to create a compressed test link.';}
}
function buildFilters(){
 const container=$('filters'),toggle=document.createElement('button'),items=document.createElement('div');
 toggle.id='filterToggle';items.className='filterItems';container.replaceChildren(toggle,items);
 const buttons=[];
 function refresh(){toggle.textContent='Filter '+available.filter(i=>mask[i]).length+'/'+available.length+(filtersOpen?' ‹':' ›');toggle.setAttribute('aria-expanded',String(filtersOpen));items.hidden=!filtersOpen;buttons.forEach(([i,b])=>b.setAttribute('aria-pressed',String(mask[i])));}
 function select(i,isolate){if(isolate){const solo=mask[i]&&available.filter(j=>mask[j]).length===1;mask=mask.map((_,j)=>solo||j===i);}else mask[i]=!mask[i];if(!available.some(j=>mask[j]))mask.fill(true);refresh();updateStats();draw();}
 toggle.onclick=()=>{filtersOpen=!filtersOpen;refresh()};
 for(const i of available){const b=document.createElement('button'),sw=document.createElement('i');sw.className='swatch';sw.style.background=colors[i];b.append(sw,document.createTextNode(categories[i]));b.title='Click to toggle; Shift-click or right-click to isolate';b.onclick=e=>select(i,e.shiftKey);b.oncontextmenu=e=>{e.preventDefault();select(i,true)};buttons.push([i,b]);items.append(b);}
 const all=document.createElement('button');all.textContent='All';all.onclick=()=>{mask.fill(true);refresh();updateStats();draw()};items.append(all);refresh();
}
function cave(c,x,y,exit){const rect=(dx,dy,w,h,color)=>{c.fillStyle=color;c.fillRect(x+dx,y+dy,w,h)};const edge=exit?'#aeb8c4':'#e2edf6',arrow=exit?'#ffc47e':'#82efbf';
 rect(-6,-2,13,7,'#16191e');rect(-4,-5,9,4,'#16191e');rect(-5,-1,11,5,edge);rect(-3,-4,7,4,edge);rect(-3,0,7,5,'#171a20');rect(-2,-2,5,3,'#171a20');rect(0,-1,1,5,arrow);rect(-1,exit?0:2,3,1,arrow);
}
function diamond(c,x,y,color){c.fillStyle=color;for(let dy=-2;dy<=2;dy++){const r=2-Math.abs(dy);c.fillRect(x-r,y+dy,2*r+1,1)}}
function drawPins(c){for(const p of pins){c.fillStyle='#8b959d99';if(p.ay!==p.y)c.fillRect(p.ax,Math.min(p.ay,p.y),1,Math.abs(p.ay-p.y));if(p.ax!==p.x)c.fillRect(Math.min(p.ax,p.x),p.y,Math.abs(p.ax-p.x),1)}
 for(const p of pins){if(p.corpse)diamond(c,p.x,p.y,shaftColor(p.m[1].split(' corpse')[0]));else if(p.kind)cave(c,p.x,p.y,p.kind==='exit');else diamond(c,p.x,p.y,'#c48de4');}
}
for(const [id,paint] of [['gross',c=>{c.fillStyle='#aab4be';c.fillRect(1,10,5,1);c.fillRect(6,5,1,6);c.fillRect(7,5,7,1)}],['caves',c=>cave(c,7,7,false)],['bodies',c=>diamond(c,7,7,'#77b4e5')]]){
 const icon=document.createElement('canvas');icon.width=16;icon.height=14;icon.className='miniicon';paint(icon.getContext('2d'));$(id).prepend(icon);
}
function draw(){
 if(!data)return;
 const W=canvas.clientWidth,H=canvas.clientHeight;if(!W||!H)return;
 const d=devicePixelRatio||1;for(const el of [canvas,overlay]){el.width=Math.round(W*d);el.height=Math.round(H*d)}
 ctx.setTransform(d,0,0,d,0,0);octx.setTransform(d,0,0,d,0,0);
 const g=geom={l:8,r:W-78,t:13,b:H-30,W,H};
 if(g.r<=g.l||g.b<=g.t)return;
 // Use the last event in each pixel column, matching the in-game projection.
 const cols=Math.floor(g.r-g.l),pts=[];for(let i=0;i<=cols;i++)pts.push(data.points[indexAt(start+(end-start)*i/cols)]);
 let lo=0,hi=0;
 for(const p of pts){lo=Math.min(lo,net(p));hi=Math.max(hi,net(p),gross?grossVal(p):0)}
 const step=Math.pow(10,Math.floor(Math.log10(Math.max(1,(hi-lo)/4))));
 const tick=[1,2,5,10].map(a=>a*step).find(a=>a>=(hi-lo)/4)||step*10;
 lo=Math.floor(lo/tick)*tick;hi=Math.ceil((hi+.1*tick)/tick)*tick||tick;
 const x=t=>g.l+(t-start)/(end-start)*(g.r-g.l),y=v=>g.b-(v-lo)/(hi-lo)*(g.b-g.t);g.x=x;g.y=y;
 ctx.font=font;ctx.textBaseline='middle';
 for(let v=lo;v<=hi+.1;v+=tick){ctx.fillStyle=v===0?'#ffffff55':'#ffffff22';ctx.fillRect(g.l,Math.round(y(v)),g.r-g.l,1);ctx.fillStyle='#a5abb5';ctx.fillText(money(v),g.r+7,y(v))}
 for(let i=0;i<=4;i++){const t=start+(end-start)*i/4;ctx.fillStyle='#a5abb5';ctx.textAlign=i===4?'right':i===0?'left':'center';ctx.fillText(time(t),x(t),H-9)}ctx.textAlign='left';
 ctx.save();ctx.beginPath();ctx.rect(g.l,g.t,g.r-g.l+1,g.b-g.t+1);ctx.clip();
 const stepLine=fn=>{ctx.moveTo(g.l,y(fn(pts[0])));for(let i=1;i<pts.length;i++){ctx.lineTo(g.l+i,y(fn(pts[i-1])));ctx.lineTo(g.l+i,y(fn(pts[i])))}};
 function area(bottom,top,color,alphaTop=.82,alphaBottom=.31){
  let upper=Infinity,lower=-Infinity;
  for(const p of pts)if(top(p)>bottom(p)){upper=Math.min(upper,y(top(p)));lower=Math.max(lower,y(bottom(p)))}
  if(!Number.isFinite(upper)||lower<=upper)return;
  ctx.beginPath();stepLine(top);ctx.lineTo(g.l+cols,y(bottom(pts.at(-1))));for(let i=pts.length-2;i>=0;i--){ctx.lineTo(g.l+i+1,y(bottom(pts[i])));ctx.lineTo(g.l+i,y(bottom(pts[i])))}ctx.closePath();
  const gr=ctx.createLinearGradient(0,upper,0,lower);gr.addColorStop(0,color+Math.round(alphaTop*255).toString(16).padStart(2,'0'));gr.addColorStop(1,color+Math.round(alphaBottom*255).toString(16).padStart(2,'0'));ctx.fillStyle=gr;ctx.fill();
 }
 function line(fn,color){ctx.beginPath();stepLine(fn);ctx.strokeStyle=color;ctx.lineWidth=1;ctx.stroke()}
 if(mode==='lines'){area(()=>0,p=>Math.max(0,net(p)),'#49c9a0',.16,.02);area(p=>Math.min(0,net(p)),()=>0,'#df8989',.02,.16);line(net,'#49c9a0')}
 else {categories.forEach((_,i)=>{if(mask[i])area(p=>stackMap.get(p)[i],p=>stackMap.get(p)[i+1],colors[i])});area(p=>Math.min(0,net(p)),()=>0,'#d58c89',1,1)}
 if(gross){area(net,grossVal,'#aab4c0',mode==='lines'?.19:.30,mode==='lines'?.19:.30);line(grossVal,'#adb4bd')}
 // Only a real corpse expense that lowers the selected net gets a red edge.
 let prevIndex=indexAt(start);
 for(let i=1;i<=cols;i++){
  const current=indexAt(start+(end-start)*i/cols);let drop=false;
  for(let j=prevIndex+1;j<=current;j++)if(corpseDrop(data.points[j-1],data.points[j],mask))drop=true;
  if(drop&&net(pts[i])<net(pts[i-1])){ctx.fillStyle='#df8989';ctx.fillRect(g.l+i,Math.round(y(net(pts[i-1]))),1,Math.max(1,Math.round(y(net(pts[i]))-y(net(pts[i-1])))));}
  prevIndex=current;
 }
 ctx.restore();
 pins=placeMarkers(data.markers,{...g,netAt:t=>net(data.points[indexAt(t)]),start,end,showCaves,showBodies});
 drawPins(ctx);drawHover();
}
function drawHover(){
 if(!data||!geom)return;
 const g=geom,{x,y,W,H}=g,tip=$('tip');octx.clearRect(0,0,W,H);tip.hidden=true;
 if(!mouse)return;
 const hit=[...pins].reverse().find(p=>Math.abs(mouse.x-p.x)<=p.radius&&Math.abs(mouse.y-p.y)<=p.radius);
 const inPlot=mouse.x>=g.l&&mouse.x<=g.r&&mouse.y>=g.t&&mouse.y<=g.b;
 if(!hit&&!inPlot)return;
 const t=start+Math.max(0,Math.min(1,(mouse.x-g.l)/(g.r-g.l)))*(end-start);
 const p=data.points[indexAt(t)];
 const visit=showCaves&&(hit?.kind?byMarker.get(hit.m):!hit?visits.find(v=>v.end!==null&&t>=v.start&&t<=v.end):null);
 if(visit&&visit.end!==null){const a=Math.max(g.l,x(visit.start)),b=Math.min(g.r,x(visit.end));octx.fillStyle=shaftColor(visit.name)+'22';octx.fillRect(a,g.t,Math.max(1,b-a),g.b-g.t);drawPins(octx)}
 if(!hit){octx.fillStyle='#ffffff55';octx.fillRect(Math.round(mouse.x),g.t,1,g.b-g.t)}
 const rows=[],add=(label,value='',color='#eee')=>rows.push([label+(value?': '+value:''),color]);
 if(hit?.corpse){
  const [title,...detail]=hit.m[1].split('\n');
  add(title,'',shaftColor(title));add('+'+time(hit.m[0]),'','#a5abb5');
  for(const item of detail)add(cleanName(item),'',item.startsWith('Rewards')?'#a5abb5':'#eee');
  // Exported legacy summary contains rounded prices; do not invent an exact profit.
 }else if(hit?.kind){
  add(hit.m[1].split(' | ')[0],'',shaftColor(hit.m[1]));
  if(visit){add(time(visit.start)+' – '+(visit.end===null?'Unknown':time(visit.end)));if(visit.end!==null)add('Duration',time(visit.end-visit.start));add('Corpses opened',String(visit.corpses));for(const c of visit.conditions)add(c,'','#a5abb5');}
  else{add('+'+time(hit.m[0]));for(const c of hit.m[1].split(' | ').slice(1))add(c,'','#a5abb5');}
 }else if(hit){add(cleanName(hit.m[1]));add('+'+time(hit.m[0]));}
 else{
  add('+'+time(p[0]));add($('netLabel').textContent,money(net(p)),net(p)<0?'#df8989':'#9cc7b5');
  if(gross)add('Gross',money(grossVal(p)),'#aeb8c4');if(p[0]>0)add('Coins / hr',money((net(p)-(mask[3]?p[4]:0))*3600/p[0]));
  const positive=p.slice(1,7).reduce((a,b,i)=>a+(mask[i]?Math.max(0,b):0),0);
  const bounds=stackMap.get(p);
  for(let i=0;i<6;i++)if(mask[i]&&(p[i+1]!==0||(i===3&&p[7]!==0))){
   add(categories[i],money(p[i+1])+(positive?' ('+(p[i+1]/positive*100).toFixed(1)+'%)':''),colors[i]);
   if(i===3&&p[7]!==p[4]){if(shift)add('  Rewards',money(p[7]),'#a5abb5');add('  Keys',money(p[4]-p[7]),'#df8989');}
   if(shift&&p[i+1]>0&&bounds[i+1]-bounds[i]<p[i+1]-.01)add('  After loss recovery',money(bounds[i+1]-bounds[i]),'#a5abb5');
  }
  if(visit){add('');add(visit.name,'',shaftColor(visit.name));add(time(visit.start)+' – '+time(visit.end));add('Duration',time(visit.end-visit.start));for(const c of visit.conditions)add(c,'','#a5abb5');}
  if(data.meta&&mode==='breakdown'){let group=-1;for(let i=0;i<6;i++)if(mask[i]&&i!==3&&mouse.y>=y(bounds[i+1])&&mouse.y<y(bounds[i]))group=i;
   if(group>=0){const list=itemRows(p[0],group);for(const [item,value] of list.slice(0,shift?list.length:5))add(cleanName(item),money(value));if(!shift&&list.length>5)add('Hold Shift for all '+list.length+' items','','#a5abb5');}
  }
 }
 tip.replaceChildren();for(const [label,color] of rows){const el=document.createElement('div');el.style.color=color;el.textContent=label||' ';tip.append(el)}
 tip.hidden=false;tip.style.left='0px';tip.style.top='0px';
 tip.style.left=Math.max(0,Math.min(W-tip.offsetWidth,mouse.x+15+tip.offsetWidth>W?mouse.x-tip.offsetWidth-15:mouse.x+15))+'px';
 tip.style.top=Math.max(0,Math.min(H-tip.offsetHeight,mouse.y+12))+'px';
}
function scheduleHover(){if(!hoverRequest)hoverRequest=requestAnimationFrame(()=>{hoverRequest=0;drawHover()})}
function reset(){if(!data)return;start=0;end=length();draw()}
$('demo').onclick=async()=>{try{if(new URLSearchParams(location.search).has('preview')){const u=new URL(location.href);u.searchParams.delete('preview');history.replaceState(null,'',u)}location.hash=await encode(example)}catch(e){$('empty').hidden=false;$('message').textContent=e.message}};
$('share').onclick=async()=>{
 if(!data)return;
 const button=$('share'),current=data,originalHash=location.hash;button.disabled=true;
 let url;
 try{
   $('status').textContent='Preparing link…';
   url=new URL(location.href);
   url.hash=originalHash.startsWith('#sj3=')?originalHash:configured()?await uploadGraph(current):await encode(current);
   if(url.searchParams.get('preview')==='1'&&originalHash.startsWith('#sj3=')){
    const [id,key]=originalHash.slice(5).split('.');
    if(/^[A-Za-z0-9_-]{22}$/.test(id)&&/^[A-Za-z0-9_-]{43}$/.test(key))url=new URL('https://shaftjournal-share.botius.workers.dev/s/'+id+'#'+key);
   }else url.searchParams.delete('preview');
   try{await navigator.clipboard.writeText(url.href)}catch{prompt('Copy graph link:',url.href)}
   $('status').textContent='Graph link ready · '+url.href.length+' characters.';
 }catch(e){$('status').textContent=e.message+' You can still copy a self-contained link.'}
 finally{button.disabled=false;}
};
$('offline').onclick=async()=>{if(!data)return;try{const url=new URL(location.href);url.searchParams.delete('preview');url.hash=await encode(data);try{await navigator.clipboard.writeText(url.href)}catch{prompt('Copy graph link:',url.href)}$('status').textContent='Self-contained link ready.'}catch(e){$('status').textContent=e.message}};
$('caves').onclick=()=>{showCaves=!showCaves;$('caves').setAttribute('aria-pressed',String(showCaves));draw()};$('bodies').onclick=()=>{showBodies=!showBodies;$('bodies').setAttribute('aria-pressed',String(showBodies));draw()};$('reset').onclick=reset;$('gross').onclick=()=>{gross=!gross;$('gross').setAttribute('aria-pressed',String(gross));draw()};
for(const m of ['lines','breakdown'])$(m).onclick=()=>{mode=m;$('lines').setAttribute('aria-pressed',String(m==='lines'));$('breakdown').setAttribute('aria-pressed',String(m==='breakdown'));draw()};
canvas.onpointermove=e=>{const r=canvas.getBoundingClientRect();mouse={x:e.clientX-r.left,y:e.clientY-r.top};if(drag){const span=drag.end-drag.start;start=Math.max(0,Math.min(length()-span,drag.start-(mouse.x-drag.x)/(geom.r-geom.l)*span));end=start+span;draw()}else scheduleHover()};
canvas.onpointerdown=e=>{if(!data)return;canvas.setPointerCapture(e.pointerId);drag={x:e.clientX-canvas.getBoundingClientRect().left,start,end}};
canvas.onpointerup=canvas.onpointercancel=()=>{drag=null};canvas.onpointerleave=()=>{mouse=null;scheduleHover()};
canvas.addEventListener('wheel',e=>{if(!data)return;e.preventDefault();const f=Math.max(0,Math.min(1,(e.offsetX-geom.l)/(geom.r-geom.l))),span=end-start,next=Math.max(Math.min(20,length()),Math.min(length(),span*Math.exp(e.deltaY*.002)));start=Math.max(0,Math.min(length()-next,start+f*(span-next)));end=start+next;draw()},{passive:false});
addEventListener('keydown',e=>{if(e.key==='Shift'&&!shift){shift=true;scheduleHover()}});addEventListener('keyup',e=>{if(e.key==='Shift'){shift=false;scheduleHover()}});addEventListener('blur',()=>{shift=false;scheduleHover()});canvas.ondblclick=reset;new ResizeObserver(draw).observe(canvas);addEventListener('hashchange',reload);reload();

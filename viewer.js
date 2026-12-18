import{configured,uploadGraph,openHosted}from './hosted.js';
import{categories,colors,encode,decode,totals,example}from './codec.js';
const $=id=>document.getElementById(id),canvas=$('plot'),ctx=canvas.getContext('2d');
let data,mask=categories.map(()=>true),mode='breakdown',gross=false,start=0,end=1,mouse=null,drag=null,geom;
const money=n=>Math.abs(n)>=1e6?(n/1e6).toFixed(2)+'M':Math.abs(n)>=1000?(n/1000).toFixed(1)+'k':String(Math.round(n));
const time=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
const net=p=>p.slice(1,7).reduce((s,v,i)=>s+(mask[i]?v:0),0);
const grossVal=p=>net(p)+(mask[3]?p[7]-p[4]:0);
const length=()=>data.points.at(-1)[0];
let loadGeneration=0;
async function reload(){
 const generation=++loadGeneration;
 try{
  const incoming=await (location.hash.startsWith('#sj3=')?openHosted(location.hash):decode(location.hash));if(generation!==loadGeneration)return;data=incoming;start=0;end=length();mouse=null;mask=categories.map(()=>true);$('empty').hidden=true;$('panel').hidden=false;
  $('title').textContent=data.title;const last=data.points.at(-1),n=totals(last);
  $('net').textContent=money(n);$('rate').textContent=money((n-last[4])*3600/length());$('duration').textContent=time(length());
  $('details').textContent=data.points.length+' points · '+location.href.length+' URL characters';
  $('status').textContent=location.hash.startsWith('#sj3=')?'Encrypted shared graph · expires after 30 days':location.hash.startsWith('#sj2=')?'Loaded from URL · lossless gzip compression':'Loaded from URL · legacy uncompressed link';
  $('filters').replaceChildren();categories.forEach((c,i)=>{if(!data.points.some(p=>p[i+1]!==0))return;const b=document.createElement('button'),s=document.createElement('i');s.className='swatch';s.style.background=colors[i];b.append(s,document.createTextNode(c));b.setAttribute('aria-pressed','true');b.onclick=()=>{mask[i]=!mask[i];if(!mask.some((m,j)=>m&&data.points.some(p=>p[j+1]!==0)))mask.fill(true);$('filters').querySelectorAll('button').forEach(el=>el.setAttribute('aria-pressed',String(mask[categories.indexOf(el.textContent)])));draw()};$('filters').append(b)});
  draw();
 }catch(e){if(generation!==loadGeneration)return;data=null;$('panel').hidden=true;$('empty').hidden=false;$('emptyTitle').textContent=location.hash?'Invalid graph link':'Open a graph link';$('message').textContent=location.hash?e.message:'This viewer reconstructs a graph from the link itself. Load the sample to create a compressed test link.';}
}
function draw(){
 if(!data)return;
 const W=canvas.clientWidth,H=canvas.clientHeight;if(!W||!H)return;
 const d=devicePixelRatio||1;canvas.width=Math.round(W*d);canvas.height=Math.round(H*d);ctx.setTransform(d,0,0,d,0,0);
 const g=geom={l:9,r:W-65,t:12,b:H-29};
 const pts=data.points.filter((p,i,a)=>p[0]>=start&&p[0]<=end||(p[0]<start&&a[i+1]?.[0]>start)||(p[0]>end&&a[i-1]?.[0]<end));
 let lo=0,hi=0;
 for(const p of pts){const vals=p.slice(1,7).filter((v,i)=>mask[i]);lo=Math.min(lo,mode==='breakdown'?vals.reduce((a,b)=>a+Math.min(0,b),0):net(p));hi=Math.max(hi,mode==='breakdown'?vals.reduce((a,b)=>a+Math.max(0,b),0):net(p),gross?grossVal(p):0)}
 const step=Math.pow(10,Math.floor(Math.log10(Math.max(1,(hi-lo)/4))));const tick=[1,2,5,10].map(a=>a*step).find(a=>a>=(hi-lo)/4)||step*10;
 lo=Math.floor(lo/tick)*tick;hi=Math.ceil(hi/tick)*tick||tick;
 const x=t=>g.l+(t-start)/(end-start)*(g.r-g.l),y=v=>g.b-(v-lo)/(hi-lo)*(g.b-g.t);g.x=x;g.y=y;
 ctx.font='13px system-ui';ctx.textBaseline='middle';
 for(let v=lo;v<=hi+.1;v+=tick){ctx.strokeStyle='#454b52';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(g.l,y(v));ctx.lineTo(g.r,y(v));ctx.stroke();ctx.fillStyle='#9eaab6';ctx.fillText(money(v),g.r+8,y(v))}
 for(let i=0;i<=4;i++){const t=start+(end-start)*i/4;ctx.fillStyle='#9eaab6';ctx.textAlign=i===4?'right':i===0?'left':'center';ctx.fillText(time(t),x(t),H-9)}ctx.textAlign='left';
 ctx.save();ctx.beginPath();ctx.rect(g.l,g.t,g.r-g.l,g.b-g.t);ctx.clip();
 const stepLine=(list,fn)=>{ctx.moveTo(x(list[0][0]),y(fn(list[0])));for(let i=1;i<list.length;i++){ctx.lineTo(x(list[i][0]),y(fn(list[i-1])));ctx.lineTo(x(list[i][0]),y(fn(list[i])))}};
 function area(bottom,top,color){ctx.beginPath();stepLine(pts,top);ctx.lineTo(x(pts.at(-1)[0]),y(bottom(pts.at(-1))));for(let i=pts.length-2;i>=0;i--){ctx.lineTo(x(pts[i+1][0]),y(bottom(pts[i])));ctx.lineTo(x(pts[i][0]),y(bottom(pts[i])))}ctx.closePath();const gr=ctx.createLinearGradient(0,g.t,0,g.b);gr.addColorStop(0,color+'e5');gr.addColorStop(1,color+'55');ctx.fillStyle=gr;ctx.fill()}
 function line(fn,color){ctx.beginPath();stepLine(pts,fn);ctx.strokeStyle=color;ctx.lineWidth=1.5;ctx.stroke()}
 if(gross){area(net,grossVal,'#aab4c0');line(grossVal,'#c2c9d1')}
 if(mode==='lines'){area(()=>0,net,'#80b9a9');line(net,'#90d5bf')}
 else categories.forEach((_,i)=>{if(!mask[i])return;const base=(p,sign)=>p.slice(1,i+1).reduce((a,v,j)=>a+(mask[j]?(sign>0?Math.max(0,v):Math.min(0,v)):0),0);area(p=>base(p,1),p=>base(p,1)+Math.max(0,p[i+1]),colors[i]);area(p=>base(p,-1),p=>base(p,-1)+Math.min(0,p[i+1]),colors[i])});
 for(const [at,label] of data.markers){if(at<start||at>end)continue;const p=data.points.findLast(p=>p[0]<=at);const xx=x(at),yy=y(net(p));ctx.fillStyle=label.includes('corpse')?'#b8cfe4':'#c5a4e6';ctx.fillRect(xx-3,yy-3,6,6)}
 if(mouse&&mouse.x>=g.l&&mouse.x<=g.r){const t=start+(mouse.x-g.l)/(g.r-g.l)*(end-start);const p=data.points.findLast(p=>p[0]<=t)||data.points[0];ctx.strokeStyle='#b1becb88';ctx.beginPath();ctx.moveTo(mouse.x,g.t);ctx.lineTo(mouse.x,g.b);ctx.stroke();const tip=$('tip');tip.hidden=false;tip.replaceChildren();for(const [label,value,c] of [['+'+time(p[0]),'','white'],['Net profit',money(net(p)),'#9cc7b5'],...categories.map((c,i)=>[c,money(p[i+1]),colors[i]]).filter((a,i)=>mask[i]&&p[i+1]!==0),...(gross?[['Gross income',money(grossVal(p)),'#bdc8d2']]:[]),...data.markers.filter(m=>Math.abs(x(m[0])-mouse.x)<8).map(m=>[m[1],'','#d4b4f4'])]){const el=document.createElement('div');el.style.color=c;el.textContent=label+(value?': '+value:'');tip.append(el)}tip.style.left=Math.max(0,Math.min(W-220,mouse.x+12))+'px';tip.style.top=Math.max(0,Math.min(H-tip.offsetHeight,mouse.y+12))+'px'}else $('tip').hidden=true;
 ctx.restore()
}
function reset(){if(!data)return;start=0;end=length();draw()}
$('demo').onclick=async()=>{try{location.hash=await encode(example)}catch(e){$('empty').hidden=false;$('message').textContent=e.message}};
$('share').onclick=async()=>{
 if(!data)return;
 const button=$('share'),current=data,originalHash=location.hash;button.disabled=true;
 let url;
 try{
   $('status').textContent='Preparing link…';
   url=new URL(location.href);
   url.hash=originalHash.startsWith('#sj3=')?originalHash:configured()?await uploadGraph(current):await encode(current);
   try{await navigator.clipboard.writeText(url.href)}catch{prompt('Copy graph link:',url.href)}
   $('status').textContent='Graph link ready · '+url.href.length+' characters.';
 }catch(e){$('status').textContent=e.message+' You can still copy a self-contained link.'}
 finally{button.disabled=false;}
};
$('offline').onclick=async()=>{if(!data)return;try{const url=new URL(location.href);url.hash=await encode(data);try{await navigator.clipboard.writeText(url.href)}catch{prompt('Copy graph link:',url.href)}$('status').textContent='Self-contained link ready.'}catch(e){$('status').textContent=e.message}};
$('reset').onclick=reset;$('gross').onclick=()=>{gross=!gross;$('gross').setAttribute('aria-pressed',String(gross));draw()};
for(const m of ['lines','breakdown'])$(m).onclick=()=>{mode=m;$('lines').setAttribute('aria-pressed',String(m==='lines'));$('breakdown').setAttribute('aria-pressed',String(m==='breakdown'));draw()};
canvas.onpointermove=e=>{const r=canvas.getBoundingClientRect();mouse={x:e.clientX-r.left,y:e.clientY-r.top};if(drag){const span=drag.end-drag.start;start=Math.max(0,Math.min(length()-span,drag.start-(mouse.x-drag.x)/(geom.r-geom.l)*span));end=start+span}draw()};
canvas.onpointerdown=e=>{if(!data)return;canvas.setPointerCapture(e.pointerId);drag={x:e.clientX-canvas.getBoundingClientRect().left,start,end}};
canvas.onpointerup=canvas.onpointercancel=()=>{drag=null};canvas.onpointerleave=()=>{mouse=null;draw()};
canvas.addEventListener('wheel',e=>{if(!data)return;e.preventDefault();const f=Math.max(0,Math.min(1,(e.offsetX-geom.l)/(geom.r-geom.l))),span=end-start,next=Math.max(Math.min(20,length()),Math.min(length(),span*Math.exp(e.deltaY*.002)));start=Math.max(0,Math.min(length()-next,start+f*(span-next)));end=start+next;draw()},{passive:false});
canvas.ondblclick=reset;new ResizeObserver(draw).observe(canvas);addEventListener('hashchange',reload);reload();

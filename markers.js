// Interpret existing exports without changing the share format.
export const isCorpse=label=>/^[^\n]+ corpse(?:\b|$)/i.test(label);
export const caveKind=label=>label.startsWith('Enter: ')?'entry':label.startsWith('Exit: ')?'exit':null;
export const cleanName=s=>s.replace(/Skyblockid\(enchantment;([^:)]+):([^)]*)\)/gi,(_,name,level)=>name.replace(/_/g,' ')+' '+level).replace(/Skyblockid\(([^)]*)\)/gi,'$1').replace(/Skyblockid\(enchantment;([^:|]+):(\d+)(?=\s+x\d+|\s*\||$)/gi,(_,name,level)=>name.replace(/_/g,' ')+' '+level);
export function shaftColor(label){
 const colors={aquamarine:'#55ffff',jade:'#55ff55',jasper:'#ff55ff',peridot:'#aaff55',citrine:'#e5a443',onyx:'#aaaaff',amber:'#ffaa55',topaz:'#ffff55',amethyst:'#bb77ff',ruby:'#ff5555',vanguard:'#e3bd58',lapis:'#557dff',umber:'#94603f',tungsten:'#b5b5bd',titanium:'#b7c3d0'};
 const key=Object.keys(colors).find(k=>label.toLowerCase().includes(k));
 return colors[key]||'#b6c5cd';
}
export function waypointFrom(conditions){
 for(const c of conditions){
  const m=/^Waypoint: (\d{1,9})\/(\d{1,9})(?: \(\d+(?:\.\d+)?%\))?$/.exec(c.trim());
  if(!m)continue;
  const completed=Number(m[1]),total=Number(m[2]);
  if(total<=0||completed>total)continue;
  const p=completed/total;
  const a=p<.5?[223,137,137]:[214,189,112],b=p<.5?[214,189,112]:[156,199,181],f=p<.5?p*2:(p-.5)*2;
  const color=p===1?'#e3bd58':'#'+a.map((v,i)=>Math.round(v+(b[i]-v)*f).toString(16).padStart(2,'0')).join('');
  return {value:completed+'/'+total+' ('+(p*100).toFixed(1)+'%)',color,completed,total,percent:p*100};
 }
 return null;
}
export function visitsFrom(markers){
 const visits=[],byMarker=new Map();
 let active=null;
 for(const m of [...markers].sort((a,b)=>a[0]-b[0])){
  const kind=caveKind(m[1]);
  if(kind==='entry'){
   const [name,...conditions]=m[1].slice(7).split(' | ');
   active={name,conditions,start:m[0],end:null,corpses:0,waypoint:waypointFrom(conditions)};
   visits.push(active);byMarker.set(m,active);
  }else if(kind==='exit'){
   const name=m[1].slice(6).split(' | ')[0];
   if(active?.name===name){active.end=m[0];active.waypoint=waypointFrom(m[1].split(" | ").slice(1))||active.waypoint;byMarker.set(m,active);}
   active=null;
  }else if(active&&isCorpse(m[1]))active.corpses++;
 }
 return {visits,byMarker};
}
export function placeMarkers(markers,{x,y,netAt,start,end,l,r,t,b,showCaves,showBodies,markerScale=2}){
 const pins=[];
 for(const body of [false,true]){
  for(const m of markers){
   const kind=caveKind(m[1]),corpse=isCorpse(m[1]);
   if(m[0]<start||m[0]>end||corpse!==body||(corpse?!showBodies:kind&&!showCaves))continue;
   const ax=Math.round(x(m[0])),ay=Math.round(y(netAt(m[0])));
   const scale=corpse?Math.max(1.5,markerScale):markerScale,radius=(corpse?4:7)*scale;
   const lo=Math.ceil(t+radius),hi=Math.floor(b-radius);
   if(lo>hi)continue;
   const base=Math.max(lo,Math.min(hi,ay));
   function search(direction){
    let py=base;
    while(py>=lo&&py<=hi){
     let next=py;
     for(const p of pins){
      const gap=Math.ceil(p.radius+radius+1);
      if(Math.abs(p.x-ax)<gap&&Math.abs(p.y-py)<gap)
       next=direction>0?Math.max(next,p.y+gap):Math.min(next,p.y-gap);
     }
     if(next===py)return py;
     py=next;
    }
    return null;
   }
   const py=search(corpse?-1:1)??search(corpse?1:-1);
   if(py!==null)pins.push({x:ax,y:py,scale,ax,ay,radius,m,corpse,kind});
  }
 }
 return pins;
}
export const corpseDrop=(previous,p,mask)=>mask[3]&&p[4]<previous[4]&&p.slice(1,7).reduce((s,v,i)=>s+(mask[i]?v-previous[i+1]:0),0)<0;

// Interpret existing exports without changing the share format.
export const isCorpse=label=>/^[^\n]+ corpse(?:\b|$)/i.test(label);
export const caveKind=label=>label.startsWith('Enter: ')?'entry':label.startsWith('Exit: ')?'exit':null;
export const cleanName=s=>s.replace(/Skyblockid\(enchantment;([^:)]+):([^)]*)\)/gi,(_,name,level)=>name.replace(/_/g,' ')+' '+level).replace(/Skyblockid\(([^)]*)\)/gi,'$1').replace(/Skyblockid\(enchantment;([^:|]+):(\d+)(?=\s+x\d+|\s*\||$)/gi,(_,name,level)=>name.replace(/_/g,' ')+' '+level);
export function shaftColor(label){
 const colors={aquamarine:'#55ffff',jade:'#55ff55',jasper:'#ff55ff',peridot:'#aaff55',citrine:'#e5a443',onyx:'#aaaaff',amber:'#ffaa55',topaz:'#ffff55',amethyst:'#bb77ff',ruby:'#ff5555',vanguard:'#e3bd58',lapis:'#557dff',umber:'#94603f',tungsten:'#b5b5bd',titanium:'#b7c3d0'};
 const key=Object.keys(colors).find(k=>label.toLowerCase().includes(k));
 return colors[key]||'#b6c5cd';
}
export function visitsFrom(markers){
 const visits=[],byMarker=new Map();
 let active=null;
 for(const m of [...markers].sort((a,b)=>a[0]-b[0])){
  const kind=caveKind(m[1]);
  if(kind==='entry'){
   const [name,...conditions]=m[1].slice(7).split(' | ');
   active={name,conditions,start:m[0],end:null,corpses:0};
   visits.push(active);byMarker.set(m,active);
  }else if(kind==='exit'){
   const name=m[1].slice(6).split(' | ')[0];
   if(active?.name===name){active.end=m[0];byMarker.set(m,active);}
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
   const ax=Math.round(x(m[0])),ay=Math.round(y(netAt(m[0]))),radius=(corpse?4:7)*markerScale;
   const bx=Math.max(l+radius,Math.min(r-radius,ax)),by=Math.max(t+radius,Math.min(b-radius,ay));
   const offsets=(corpse?[0]:kind==='exit'?[0,13,-13,24,-24]:[0,-13,13,-24,24]).map(v=>v*markerScale);
   let chosen=null;
   const step=13*markerScale;const rows=[0];for(let i=1;i<=Math.ceil((b-t)/step);i++)rows.push(-step*i);for(let i=1;i<=Math.ceil((b-t)/step);i++)rows.push(step*i);
   for(const dy of rows){for(const dx of offsets){
    const px=bx+dx,py=by+dy;
    if(px-radius<l||px+radius>r||py-radius<t||py+radius>b)continue;
    if(pins.some(p=>Math.abs(p.x-px)<p.radius+radius+1&&Math.abs(p.y-py)<p.radius+radius+1))continue;
    chosen={x:px,y:py,scale:markerScale};break;
   }if(chosen)break;}
   if(chosen)pins.push({...chosen,ax,ay,radius,m,corpse,kind});
  }
 }
 return pins;
}
export const corpseDrop=(previous,p,mask)=>mask[3]&&p[4]<previous[4]&&p.slice(1,7).reduce((s,v,i)=>s+(mask[i]?v-previous[i+1]:0),0)<0;

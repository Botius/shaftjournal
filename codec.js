export const categories=['Mining','Fiesta','Flask','Corpses','Other','Glossy/Refined'];
export const colors=['#91bfab','#d1bd7d','#dc9e64','#8db9db','#9caeb3','#b39ad8'];
const MAX_DECODED=2_000_000;
const to64=bytes=>{
  let str='';
  for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(str).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
};
const from64=raw=>Uint8Array.from(atob(raw.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
export function encodeLegacy(data){return to64(new TextEncoder().encode(JSON.stringify(data)))}
async function transform(bytes,stream,limit){
  const reader=new Blob([bytes]).stream().pipeThrough(stream).getReader();
  const chunks=[];let n=0;
  try{
    for(;;){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>limit)throw Error('Graph data exceeds size limit.');chunks.push(value);}
  }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
  const out=new Uint8Array(n);let off=0;for(const c of chunks){out.set(c,off);off+=c.length}return out;
}
export async function encode(data){
  validate(data);
  // Deltas are used only for exact safe integer points. Fractional values or
  // out-of-range deltas use original numbers, without rounding.
  let previous=Array(8).fill(0);
  const canDelta=data.points.every(p=>p.every(Number.isSafeInteger));
  const points=canDelta?data.points.map(p=>{const d=p.map((v,i)=>v-previous[i]);previous=p;return d}):data.points;
  const payload=[data.title,canDelta?1:0,points,data.markers];if(data.meta)payload.push(data.meta);
  const bytes=new TextEncoder().encode(JSON.stringify(payload));if(bytes.length>MAX_DECODED)throw Error("Graph data exceeds size limit.");
  const compressed=await transform(bytes,new CompressionStream('gzip'),MAX_DECODED);
  return 'sj2='+to64(compressed);
}
export async function decode(hash){
  if(!hash.startsWith('#sj1=')&&!hash.startsWith('#sj2='))throw Error('No graph data in the URL.');
  const raw=hash.slice(5);
  if(!raw||raw.length>200000||!/^[A-Za-z0-9_-]+$/.test(raw))throw Error('Invalid graph link.');
  let bytes=from64(raw);
  if(hash.startsWith('#sj1='))return validate(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));
  return decodeCompressed(bytes);
}
export async function decodeCompressed(bytes){
  bytes=await transform(bytes,new DecompressionStream('gzip'),MAX_DECODED);
  const payload=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  if(!Array.isArray(payload)||![4,5].includes(payload.length)||![0,1].includes(payload[1])||!Array.isArray(payload[2])||payload[2].length>20000)throw Error('Invalid compressed graph.');
  const [title,delta,rows,markers,meta]=payload;
  let previous=Array(8).fill(0);
  const points=delta?rows.map(row=>{
    if(!Array.isArray(row)||row.length!==8||!row.every(Number.isSafeInteger))throw Error('Invalid delta point.');
    const p=row.map((v,i)=>previous[i]+v);if(!p.every(Number.isSafeInteger))throw Error('Invalid integer point.');previous=p;return p;
  }):rows;
  return validate({v:1,title,points,markers,...(meta?{meta}:{})});
}
function validate(data){
  if(!data||data.v!==1||typeof data.title!=='string'||data.title.length>100||!Array.isArray(data.points)||data.points.length<2||data.points.length>20000)throw Error('Unsupported graph data.');
  let last=-1;
  for(const p of data.points){
    if(!Array.isArray(p)||p.length!==8||!p.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e12)||p[0]<=last||p[0]<0||p[7]<0)throw Error('Invalid graph point.');
    last=p[0];
  }
  if(data.points[0][0]!==0||last<=0)throw Error('Invalid graph duration.');
  if(!Array.isArray(data.markers)||data.markers.length>5000||data.markers.some(m=>!Array.isArray(m)||m.length!==2||!Number.isFinite(m[0])||m[0]<0||m[0]>last||typeof m[1]!=='string'||m[1].length>1000))throw Error('Invalid markers.');
  if(data.meta!==undefined){
    const m=data.meta;
    if(!m||typeof m.vanguard!=='boolean'||!Number.isSafeInteger(m.missing)||m.missing<0||typeof m.condition!=='string'||m.condition.length>200||!Number.isSafeInteger(m.shafts)||m.shafts<0||!Number.isFinite(m.shaftProfit)||Math.abs(m.shaftProfit)>1e12||!Array.isArray(m.details)||m.details.length>50000)throw Error('Invalid graph metadata.');
    let at=-1;for(const d of m.details){if(!Array.isArray(d)||d.length!==4||!Number.isFinite(d[0])||d[0]<at||d[0]<0||d[0]>last||!Number.isInteger(d[1])||d[1]<0||d[1]>5||typeof d[2]!=='string'||d[2].length>150||!Number.isFinite(d[3])||Math.abs(d[3])>1e12)throw Error('Invalid item breakdown.');at=d[0];}
  }
  return data;
}
export function totals(p){return p.slice(1,7).reduce((a,b)=>a+b,0)}
export const example={v:1,title:'Aquamarine 2 · sample shaft',points:[[0,0,0,0,0,0,0,0],[12,0,0,0,-3400000,0,0,0],[44,340000,82000,0,-600000,10000,0,2800000],[90,1500000,365000,0,-600000,55000,0,2800000],[146,2770000,670000,0,-600000,85000,0,2800000],[181,3500000,845000,0,-600000,100000,1750000,2800000],[245,4800000,1160000,0,-600000,125000,1750000,2800000],[330,6430000,1550000,0,-600000,180000,1750000,2800000],[390,7700000,1860000,0,-600000,230000,3300000,2800000],[490,10100000,2440000,0,-600000,310000,3300000,2800000],[580,12300000,2970000,0,-600000,385000,3300000,2800000],[650,14100000,3410000,0,-600000,430000,5100000,2800000],[747,16100000,3900000,0,-600000,510000,5100000,2800000]],markers:[[12,'Umber corpse · key used'],[44,'Umber corpse · loot received'],[181,'Glossy gemstone'],[390,'Glossy gemstone'],[650,'Glossy gemstone']]};

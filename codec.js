export const categories=['Mining','Fiesta','Flask','Corpses','Other','Glossy/Refined'];
export const colors=['#91bfab','#d1bd7d','#dc9e64','#8db9db','#9caeb3','#b39ad8'];
export function encode(data){
  const bytes=new TextEncoder().encode(JSON.stringify(data));
  return btoa(Array.from(bytes,b=>String.fromCharCode(b)).join('')).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
export function decode(hash){
  if(!hash.startsWith('#sj1='))throw Error('No graph data in the URL.');
  const raw=hash.slice(5);
  if(!raw||raw.length>200000||!/^[A-Za-z0-9_-]+$/.test(raw))throw Error('Invalid graph link.');
  const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(raw.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))));
  if(!data||data.v!==1||typeof data.title!=='string'||data.title.length>100||!Array.isArray(data.points)||data.points.length<2||data.points.length>4000)throw Error('Unsupported graph data.');
  let last=-1;
  for(const p of data.points){
    if(!Array.isArray(p)||p.length!==8||!p.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e12)||p[0]<=last||p[0]<0||p[7]<0)throw Error('Invalid graph point.');
    last=p[0];
  }
  if(data.points[0][0]!==0||last<=0)throw Error('Invalid graph duration.');
  if(!Array.isArray(data.markers)||data.markers.length>1000||data.markers.some(m=>!Array.isArray(m)||m.length!==2||!Number.isFinite(m[0])||m[0]<0||m[0]>last||typeof m[1]!=='string'||m[1].length>100))throw Error('Invalid markers.');
  return data;
}
export function totals(p){return p.slice(1,7).reduce((a,b)=>a+b,0)}
export const example={v:1,title:'Aquamarine 2 · sample shaft',points:[[0,0,0,0,0,0,0,0],[12,0,0,0,-3400000,0,0,0],[44,340000,82000,0,-600000,10000,0,2800000],[90,1500000,365000,0,-600000,55000,0,2800000],[146,2770000,670000,0,-600000,85000,0,2800000],[181,3500000,845000,0,-600000,100000,1750000,2800000],[245,4800000,1160000,0,-600000,125000,1750000,2800000],[330,6430000,1550000,0,-600000,180000,1750000,2800000],[390,7700000,1860000,0,-600000,230000,3300000,2800000],[490,10100000,2440000,0,-600000,310000,3300000,2800000],[580,12300000,2970000,0,-600000,385000,3300000,2800000],[650,14100000,3410000,0,-600000,430000,5100000,2800000],[747,16100000,3900000,0,-600000,510000,5100000,2800000]],markers:[[12,'Umber corpse · key used'],[44,'Umber corpse · loot received'],[181,'Glossy gemstone'],[390,'Glossy gemstone'],[650,'Glossy gemstone']]};

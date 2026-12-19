import{encode,decodeCompressed}from './codec.js?v=10';
import{API_BASE}from './api.js?v=10';
const MAX=256*1024;
const AAD=new TextEncoder().encode('ShaftJournal:share:v1');
const ID=/^[A-Za-z0-9_-]{22}$/;
const KEY=/^[A-Za-z0-9_-]{43}$/;
const to64=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const from64=raw=>Uint8Array.from(atob(raw.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
export const configured=()=>/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(API_BASE);
async function keyFor(raw,usage){return crypto.subtle.importKey('raw',raw,{name:'AES-GCM'},false,[usage]);}
export async function encryptGraph(data){
  const compact=await encode(data);
  const payload=from64(compact.slice(4));
  const rawKey=crypto.getRandomValues(new Uint8Array(32)),iv=crypto.getRandomValues(new Uint8Array(12));
  const encrypted=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:AAD,tagLength:128},await keyFor(rawKey,'encrypt'),payload));
  const body=new Uint8Array(13+encrypted.length);body[0]=1;body.set(iv,1);body.set(encrypted,13);
  if(body.length>MAX)throw Error('Graph exceeds the upload size limit.');
  return {body,key:to64(rawKey)};
}
export async function decryptGraph(body,encodedKey){
  if(!KEY.test(encodedKey)||!(body instanceof Uint8Array)||body.length<30||body.length>MAX||body[0]!==1)throw Error('Invalid encrypted graph.');
  const raw=from64(encodedKey);
  let clear;try{clear=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:body.slice(1,13),additionalData:AAD,tagLength:128},await keyFor(raw,'decrypt'),body.slice(13)));}
  catch{throw Error('Invalid graph key or damaged graph.');}
  return decodeCompressed(clear);
}
function api(){if(!configured())throw Error('Graph sharing backend is not configured yet.');return API_BASE+'/v1/graphs';}
async function request(url,options={}){return fetch(url,{...options,redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(15000)});}
export async function uploadGraph(data){
  const endpoint=api(),{body,key}=await encryptGraph(data);
  const r=await request(endpoint,{method:'POST',headers:{'Content-Type':'application/octet-stream'},body});
  if(!r.ok)throw Error(r.status===429?'Upload limit reached. Try again in a minute.':'Upload failed ('+r.status+'). Try again later.');
  const result=await r.json();
  if(!ID.test(result.id))throw Error('Invalid upload response.');
  return '#sj3='+result.id+'.'+key;
}
export async function openHosted(hash){
  const parts=hash.slice(5).split('.');
  if(parts.length!==2||!ID.test(parts[0])||!KEY.test(parts[1]))throw Error('Invalid short graph link.');
  const url=api()+'/'+parts[0];let r=await request(url);
  // KV is eventually consistent. Retry a fresh 404 briefly, not indefinitely.
  for(const delay of [1100,2500]){if(r.status!==404)break;await new Promise(resolve=>setTimeout(resolve,delay));r=await request(url);}
  if(!r.ok){const e=Error(r.status===404?'Graph expired or unavailable. If it was just shared, try again shortly.':'Graph could not be loaded ('+r.status+').');e.status=r.status;throw e;}
  const reader=r.body.getReader(),out=new Uint8Array(MAX);let n=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;if(n+value.length>MAX)throw Error('Graph exceeds size limit.');out.set(value,n);n+=value.length;}}
  finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
  return decryptGraph(out.slice(0,n),parts[1]);
}

// Full graph URLs contain keys. Keep at most five locally, never send history to any server.
export const HOME='https://botius.github.io/shaftjournal/';
export const WORKER='https://shaftjournal-share.botius.workers.dev';
const KEY='shaftjournal-recent-v1';
export function graphLink(value){
  if(typeof value!=='string'||value.length>200200)return null;
  const raw=value.trim();let url;
  try{url=new URL(raw.startsWith('#')?HOME+raw:raw);}catch{return null;}
  if(url.username||url.password||url.protocol!=='https:')return null;
  const h=url.hash;
  if(url.origin===WORKER){
    const m=/^\/s\/([A-Za-z0-9_-]{22})\/?$/.exec(url.pathname);
    if(!m||url.search||!/^#[A-Za-z0-9_-]{43}$/.test(h))return null;
    return HOME+'?preview=1#sj3='+m[1]+'.'+h.slice(1);
  }
  if(url.origin!=='https://botius.github.io'||!/^\/shaftjournal\/?$/.test(url.pathname))return null;
  if(/^#sj3=[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}$/.test(h))return HOME+(url.searchParams.get('preview')==='1'?'?preview=1':'')+h;
  if(/^#sj[12]=[A-Za-z0-9_-]+$/.test(h)&&h.length<=200005)return HOME+h;
  return null;
}
function valid(s){
 const url=graphLink(s?.url);
 if(!url||typeof s.title!=='string'||s.title.length>100||!Number.isFinite(s.net)||!Number.isFinite(s.duration)||s.duration<=0||!Number.isFinite(s.viewed))return null;
 return {url,title:s.title,net:s.net,duration:s.duration,viewed:s.viewed,...(s.unavailable===true?{unavailable:true}:{})};
}
export function recent(storage){
 try{const a=JSON.parse(storage.getItem(KEY)||'[]');return Array.isArray(a)?a.map(valid).filter(Boolean).slice(0,5):[];}catch{return [];}
}
export function remember(storage,entry){
 const e=valid(entry);if(!e)return false;
 try{const id=e.url.split('#')[1];let rows=recent(storage).filter(r=>r.url.split('#')[1]!==id);
  storage.setItem(KEY,JSON.stringify([e,...rows].slice(0,5)));return true;
 }catch{return false;}
}
export function clearRecent(storage){try{storage.removeItem(KEY);return true;}catch{return false;}}

export function removeRecent(storage,url){
 const link=graphLink(url);if(!link)return false;
 try{storage.setItem(KEY,JSON.stringify(recent(storage).filter(r=>r.url.split('#')[1]!==link.split('#')[1])));return true;}catch{return false;}
}
export function markUnavailable(storage,url){
 const link=graphLink(url);if(!link)return false;
 try{storage.setItem(KEY,JSON.stringify(recent(storage).map(r=>r.url.split('#')[1]===link.split('#')[1]?{...r,unavailable:true}:r)));return true;}catch{return false;}
}

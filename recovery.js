// Same display-only loss recovery as the Minecraft graph. Raw balances remain
// untouched for statistics and tooltips. Each point is cumulative.
export function recover(points,mask){
 const EPS=1e-8,N=6,actual=Array(N).fill(0),visible=Array(N).fill(0),paid=[];
 let paidTotal=0;
 const loss=()=>actual.reduce((s,v)=>s+Math.max(0,-v),0);
 const pay=(g,a)=>{if(a<=EPS)return;visible[g]-=a;paidTotal+=a;const last=paid.at(-1);if(last?.g===g)last.a+=a;else paid.push({g,a});};
 const removePaid=(g,a)=>{for(let j=paid.length-1;j>=0&&a>EPS;j--){const lot=paid[j];if(lot.g!==g)continue;const take=Math.min(a,lot.a);a-=take;lot.a-=take;paidTotal-=take;if(lot.a<=EPS)paid.splice(j,1);}};
 return points.map(p=>{
   let debt=Math.max(0,loss()-paidTotal);const added=Array(N).fill(0);
   for(let i=0;i<N;i++){const old=Math.max(0,actual[i]);actual[i]=mask[i]?p[i+1]:0;const change=Math.max(0,actual[i])-old;
     if(change>0){added[i]=change;visible[i]+=change;}else if(change<0){const take=Math.min(Math.max(0,visible[i]),-change);visible[i]-=take;removePaid(i,-change-take);}}
   const target=Math.min(loss(),actual.reduce((s,v)=>s+Math.max(0,v),0));
   for(let i=0;i<N&&paidTotal+EPS<target&&debt>EPS;i++){const take=Math.min(added[i],debt,target-paidTotal);pay(i,take);debt-=take;}
   for(let i=N-1;i>=0&&paidTotal+EPS<target;i--)pay(i,Math.min(Math.max(0,visible[i]),target-paidTotal));
   while(paidTotal-EPS>target&&paid.length){const l=paid.at(-1),take=Math.min(l.a,paidTotal-target);visible[l.g]+=take;paidTotal-=take;l.a-=take;if(l.a<=EPS)paid.pop();}
   let bounds=[0];for(const v of visible)bounds.push(bounds.at(-1)+Math.max(0,v));return bounds;
 });
}

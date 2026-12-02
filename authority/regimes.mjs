import {betaDistribution,passRates} from './model.mjs?v=12';
const law=(a,b)=>betaDistribution(a/(a+b),a*b/((a+b)**2*(a+b+1)));
const logit=x=>Math.log(x/(1-x));

export function selfReview(p,size){
 const {rho,v,k,loss,H,h,ref,eta}=p, concentration=(1-eta)/eta;
 const a=rho*concentration,b=(1-rho)*concentration, marginal=law(a,b);
 const trust=eta*h/(h+ref), types=Array.from({length:size},(_,i)=>marginal.inverse((i+.5)/size));
 function release(belief,price){
  const s=1-belief,m=price-k;
  let best=-s*H;
  for(const [left,right,intercept,slope] of [[0,rho,v-price-loss,loss],[rho,1,v-price-loss+loss*(1-trust)*rho,loss*trust]]){
   const q=s*h*slope>0 ? Math.max(left,Math.min(right,(m*slope-s*h*intercept)/(2*s*h*slope))) : right;
   for(const r of [left,right,q]) best=Math.max(best,(m-s*h*r)*Math.max(0,intercept+slope*r)-s*H);
  }
  return best;
 }
 let profit=0,price=k;
 for(let j=0;j<=size;j++){
  const candidate=k+Math.max(0,v-k)*j/size;
  const value=types.reduce((sum,type)=>sum+Math.max(0,release(type,candidate)),0)/size;
  if(value>profit){profit=value;price=candidate}
 }
 let lo=0,hi=1;
 for(let j=0;j<52;j++){const mid=(lo+hi)/2;if(release(mid,price)>0)hi=mid;else lo=mid}
 const A1=1-law(a+1,b).lower(hi), A0=1-law(a,b+1).lower(hi);
 return {price,profit,A1,A0,accuracy:rho*A1+(1-rho)*(1-A0)};
}
function primeBases(n){
 const primes=[];
 for(let i=2;primes.length<n;i++) if(primes.every(v=>i%v!==0))primes.push(i);
 return primes;
}
function radical(i,base){let u=0,f=1/base;while(i){u+=(i%base)*f;i=Math.floor(i/base);f/=base}return u}
function paidPanel(p,size){
 const {rho,v,k,loss,H,experts,fee}=p,n=experts.length,K=Math.floor(n/2)+1,records=[],A=[],bases=primeBases(n);
 for(const state of [0,1]){
  const rates=experts.map(e=>passRates(e,rho)[1-state]);
  const tail=Array.from({length:n+1},()=>Array(K+1).fill(0));tail[n][0]=1;
  for(let j=n-1;j>=0;j--){tail[j][0]=1;for(let t=1;t<=K;t++)tail[j][t]=rates[j]*tail[j+1][t-1]+(1-rates[j])*tail[j+1][t]}
  A[state]=tail[0][K];if(!A[state])continue;
  const grids=experts.map(e=>{
   const c=(1-e)/e,dist=law(rho*c+state,(1-rho)*c+1-state);
   return Array.from({length:size+1},(_,j)=>dist.inverse(j/size));
  });
  for(let i=1;i<=size*8;i++){
   let need=K,odds=logit(rho);
   for(let j=0;j<n;j++){
    const yes=need ? rates[j]*tail[j+1][need-1]/tail[j][need] : rates[j];
    const u=radical(i,bases[j]), split=1-rates[j];
    const quant=u<yes ? split+rates[j]*u/yes : split*(u-yes)/(1-yes);
    if(u<yes)need=Math.max(0,need-1);
    const pos=Math.max(0,Math.min(size,quant*size)),j0=Math.min(size-1,Math.floor(pos));
    const q=grids[j][j0]+(pos-j0)*(grids[j][j0+1]-grids[j][j0]);
    odds+=logit(rho+experts[j]*(q-rho))-logit(rho);
   }
   records.push([v-loss/(1+Math.exp(odds)),A[state]*(state?rho:1-rho)/(size*8)]);
  }
 }
 records.sort((a,b)=>b[0]-a[0]);let mass=0,sum=0,margin=0,price=k;
 for(let j=0;j<records.length;j++){
  const [d,w]=records[j];if(d<=k)break;
  mass+=w;sum+=w*d;
  const candidate=Math.max(k,records[j+1]?.[0]??k,Math.min(d,(k+sum/mass)/2));
  const value=(candidate-k)*(sum-candidate*mass);
  if(value>margin){price=candidate;margin=value}
 }
 return {price,profit:margin-H*(1-rho)*A[0]-fee,A1:A[1],A0:A[0],accuracy:rho*A[1]+(1-rho)*(1-A[0])};
}
export function compare(p,size){return [selfReview(p,size),paidPanel(p,size)]}

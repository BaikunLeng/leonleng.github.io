// Appendix B.1. Peer dispersion excludes the reviewer receiving the bonus.
export function funding(rho, experts, cost, extraPercent, bonus){
 const s=rho*(1-rho),L=Math.max(rho*rho,(1-rho)**2);
 const rows=experts.map((e,i)=>{
  const peers=experts.filter((_,j)=>j!==i),a=peers.reduce((x,y)=>x+y,0)/peers.length;
  let d=0,n=0;
  for(let j=0;j<peers.length;j++)for(let l=0;l<j;l++){d+=peers[j]*(1-peers[l])+peers[l]*(1-peers[j]);n++}
  return {e,a,delta:s*d/n,z:L*(2/a-1)-s*e};
 });
 function bill(f){
  const beta=rows.map(r=>cost*f/(s*r.e));
  const gamma=bonus?Math.max(...rows.map((r,i)=>(cost+beta[i]*r.z)/r.delta)):0;
  const total=rows.reduce((sum,r,i)=>sum+beta[i]*(L+2*s/r.a+s*r.e)+gamma*r.delta,0);
  return {total,beta,gamma};
 }
 return {...bill(1+extraPercent/100),floor:bill(1).total};
}

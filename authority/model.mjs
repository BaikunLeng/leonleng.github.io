// Positive-shape beta tails for calibrated beliefs, evaluated at the voting cutoff.
const coefficients = [676.5203681218851, -1259.1392167224028, 771.3234287776531,
  -176.61502916214059, 12.507343278686905, -0.13857109526572012,
  9.984369578019572e-6, 1.5056327351493116e-7];
function logGamma(x) {
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - logGamma(1 - x);
  const z = x - 1;
  let sum = 0.99999999999980993;
  for (let i = 0; i < coefficients.length; i++) sum += coefficients[i] / (z + i + 1);
  const t = z + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(sum);
}
function fraction(a,b) {
  const safe = x => Math.abs(x) < 1e-30 ? 1e-30 : x;
  let c = 1, d = 1 / safe(1 - (a+b)*0.5/(a+1)), h = d;
  for (let m=1; m<=160; m++) {
    const j=2*m;
    let v=m*(b-m)*0.5/((a+j-1)*(a+j));
    d=1/safe(1+v*d); c=safe(1+v/c); h*=d*c;
    v=-(a+m)*(a+b+m)*0.5/((a+j)*(a+j+1));
    d=1/safe(1+v*d); c=safe(1+v/c);
    const ratio=d*c;
    h*=ratio;
    if (Math.abs(ratio-1)<2e-14) break;
  }
  return h;
}
function passTail(a,b) {
  const front=Math.exp(logGamma(a+b)-logGamma(a)-logGamma(b)-(a+b)*Math.LN2);
  const result=0.5<(a+1)/(a+b+2) ? 1-front*fraction(a,b)/a : front*fraction(b,a)/b;
  return Math.max(0,Math.min(1,result));
}
export function passRates(e,rho) {
  const k=(1-e)/e, a=rho*k, b=(1-rho)*k;
  return [passTail(a+1,b),passTail(a,b+1)];
}
export function capabilities(n,shape,low,high,share) {
  const strong=Math.round(n*share);
  return Array.from({length:n},(_,i)=>{
    const u=(i+0.5)/n;
    if (shape==='two') return i<n-strong ? low : high;
    let q=u;
    if (shape==='center') q=u<0.5 ? Math.sqrt(u/2) : 1-Math.sqrt((1-u)/2);
    if (shape==='tails') q=Math.sin(Math.PI*u/2)**2;
    return low+(high-low)*q;
  });
}
export function randomSet(n,m,placement,strong=0,mix=0.5) {
  const flags=new Uint8Array(n);
  if (placement === 'mix') {
    const highCount = Math.max(m-(n-strong), Math.min(strong, Math.round(m*mix)));
    flags.fill(1, 0, m-highCount);
    flags.fill(1, n-highCount);
    return flags;
  }
  for(let j=0;j<m;j++) {
    let i=Math.floor((j+0.5)*n/m);
    if(placement==='high') i=n-1-j;
    if(placement==='low') i=j;
    flags[i]=1;
  }
  return flags;
}
function majority(rates,flags,state) {
  const n=rates.length, pmf=new Float64Array(n+1);
  pmf[0]=1;
  for(let i=0;i<n;i++){
    const p=flags[i] ? 0.5 : rates[i][state];
    for(let j=i+1;j>0;j--) pmf[j]=pmf[j]*(1-p)+pmf[j-1]*p;
    pmf[0]*=1-p;
  }
  let result=0;
  for(let j=Math.floor(n/2)+1;j<=n;j++) result+=pmf[j];
  return Math.min(1,Math.max(0,result));
}
export function outcomes(rates,flags,rho) {
  const aligned=majority(rates,flags,0), falsePass=majority(rates,flags,1);
  return {accuracy:rho*aligned+(1-rho)*(1-falsePass),aligned,rejected:1-falsePass,falsePass};
}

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
function fraction(a,b,x=0.5) {
  const safe = x => Math.abs(x) < 1e-30 ? 1e-30 : x;
  let c = 1, d = 1 / safe(1 - (a+b)*x/(a+1)), h = d;
  for (let m=1; m<=160; m++) {
    const j=2*m;
    let v=m*(b-m)*x/((a+j-1)*(a+j));
    d=1/safe(1+v*d); c=safe(1+v/c); h*=d*c;
    v=-(a+m)*(a+b+m)*x/((a+j)*(a+j+1));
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
  if (e === 0) return rho >= .5 ? [1,1] : [0,0];
  if (e >= 1) return [1,0];
  // Tiny positive capability at a symmetric prior approaches an informative
  // coin, whereas a voter with exactly zero capability faces an actual tie.
  if (e < 1e-5 && rho === .5) {
    const gain=Math.sqrt(e/(2*Math.PI))*(1+e/4);
    return [.5+gain,.5-gain];
  }
  if (e < 1e-6 && Math.abs(rho-.5)>=.00999) return rho>.5 ? [1,1] : [0,0];
  const k=(1-e)/e, a=rho*k, b=(1-rho)*k;
  return [passTail(a+1,b),passTail(a,b+1)];
}
// Integrate conditional vote probabilities over population ranks. Splitting at
// every slider breakpoint makes each tail allocation a prefix integral.
const nodes = [0.09501250983763744, 0.2816035507792589, 0.45801677765722737, 0.6178762444026438, 0.7554044083550031, 0.8656312023878316, 0.9445750230732326, 0.9894009349916499];
const weights = [0.18945061045506859, 0.1826034150449236, 0.16915651939500262, 0.14959598881657665, 0.12462897125553395, 0.095158511682493, 0.06225352393864761, 0.027152459411754055];
function quantile(u, shape) {
  if (shape === 'center') return u < .5 ? Math.sqrt(u/2) : 1-Math.sqrt((1-u)/2);
  if (shape === 'tails') return Math.sin(Math.PI*u/2)**2;
  return u;
}
function cdf(e,shape,lo,hi) {
  const z = Math.max(0,Math.min(1,(e-lo)/(hi-lo)));
  if (shape === 'center') return z < .5 ? 2*z*z : 1-2*(1-z)**2;
  if (shape === 'tails') return 2*Math.asin(Math.sqrt(z))/Math.PI;
  return z;
}
export function betaDistribution(mean,variance) {
  const k=mean*(1-mean)/variance-1, a=mean*k, b=(1-mean)*k;
  const logNorm=logGamma(k)-logGamma(a)-logGamma(b);
  function lower(x) {
    if (x<=0 || x>=1) return x<=0 ? 0 : 1;
    const front=Math.exp(logNorm+a*Math.log(x)+b*Math.log1p(-x));
    const result=x<(a+1)/(k+2) ? front*fraction(a,b,x)/a : 1-front*fraction(b,a,1-x)/b;
    return Math.min(1,Math.max(0,result));
  }
  function inverse(rank) {
    let left=0,right=1;
    for(let j=0;j<54;j++) {
      const mid=(left+right)/2;
      if(lower(mid)<rank) left=mid;
      else right=mid;
    }
    return (left+right)/2;
  }
  return {lower,inverse};
}
export function shareBounds(mean,v) {
  if(v===0) return [0,1];
  return [v/(v+(1-mean)**2),mean**2/(v+mean**2)];
}
export function momentPopulation(shape,mean,v,highShare,rho) {
  const maxV=mean*(1-mean);
  if(v<=0) return population('two',mean,mean,highShare,rho);
  if(v>=maxV-1e-14) return population('two',0,1,mean,rho);
  if(shape==='matched') {
    const [lower,upper]=shareBounds(mean,v);
    const w=Math.max(lower,Math.min(upper,highShare));
    const lo=Math.max(0,mean-Math.sqrt(v*w/(1-w)));
    const hi=Math.min(1,mean+Math.sqrt(v*(1-w)/w));
    return population('two',Math.abs(w-upper)<1e-15 ? 0 : lo,Math.abs(w-lower)<1e-15 ? 1 : hi,w,rho);
  }
  const law=betaDistribution(mean,v);
  return population('beta',0,1,0,rho,{...law,mean,sd:Math.sqrt(v)});
}
export function population(shape,lo,hi,strong,rho,law=null) {
  const two = shape === 'two';
  const prefix = [[0,0]];
  const rateLo = passRates(lo,rho), rateHi = passRates(hi,rho);
  function quadrature(a,b) {
    const sum=[0,0];
    nodes.forEach((z,j)=>{
      for (const sign of [-1,1]) {
        const t=(a+b+sign*z*(b-a))/2, u=Math.sin(t)**2;
        const ability=law ? law.inverse(u) : lo+(hi-lo)*quantile(u,shape);
        const prob=passRates(ability,rho);
        const weight=weights[j]*(b-a)/2*Math.sin(2*t);
        for(let w=0;w<2;w++) sum[w]+=weight*(prob[w]-.5);
      }
    });
    return sum;
  }
  function integrateRanks(a,b,coarse=quadrature(a,b),depth=0) {
    if (!law) return coarse;
    const mid=(a+b)/2, left=quadrature(a,mid), right=quadrature(mid,b);
    const refined=left.map((v,w)=>v+right[w]);
    if (depth>=14 || refined.every((v,w)=>Math.abs(v-coarse[w])<2e-14)) return refined;
    const first=integrateRanks(a,mid,left,depth+1), last=integrateRanks(mid,b,right,depth+1);
    return first.map((v,w)=>v+last[w]);
  }
  if (!two) {
    for (let i=0;i<100;i++) {
      // u = sin²(t) smooths the triangular quantile at both endpoints.
      const a=Math.asin(Math.sqrt(i/100)), b=Math.asin(Math.sqrt((i+1)/100));
      const delta=integrateRanks(a,b);
      prefix.push(delta.map((v,w)=>v+prefix[i][w]));
    }
  }
  const mean=two ? lo+(hi-lo)*strong : (lo+hi)/2;
  const unitVariance=two ? strong*(1-strong) : ({even:1/12,center:1/24,tails:1/8})[shape];
  // Use strict lower bounds so a point mass on a band edge belongs to the upper band.
  function below(edge) {
    if(two) return (lo<edge ? 1-strong : 0)+(hi<edge ? strong : 0);
    if(lo===hi) return lo<edge ? 1 : 0;
    return law ? law.lower(edge) : cdf(edge,shape,lo,hi);
  }
  function votePrefix(rank) {
    if(two) return [0,1].map(w => Math.min(rank,1-strong)*(rateLo[w]-.5)+Math.max(0,rank-1+strong)*(rateHi[w]-.5));
    if(rank>=1) return prefix[100];
    const index=Math.floor(rank*100);
    const extra=integrateRanks(Math.asin(Math.sqrt(index/100)),Math.asin(Math.sqrt(rank)));
    return prefix[index].map((v,w)=>v+extra[w]);
  }
  const ranks=Array.from({length:11},(_,i)=>i===10 ? 1 : below(i/10));
  return {below,votePrefix,two,strong,lo,hi,rateLo,rateHi,prefix,mean:law?.mean ?? mean,sd:law?.sd ?? (hi-lo)*Math.sqrt(unitVariance),ranks,rho};
}
function randomIntervals(p,eps,placement,mix) {
  if(placement==='spread') return [[0,1,eps]];
  if(placement==='low') return [[0,eps,1]];
  if(placement==='high') return [[1-eps,1,1]];
  const high=Math.max(eps-(1-p.strong),Math.min(p.strong,eps*mix));
  return [[0,eps-high,1],[1-high,1,1]];
}
function randomMass(intervals,a,b) {
  return intervals.reduce((mass,[left,right,fraction])=>
    mass+fraction*Math.max(0,Math.min(right,b)-Math.max(left,a)),0);
}
export function outcomes(p,share,placement,mix) {
  const eps=share/100, intervals=randomIntervals(p,eps,placement,mix);
  const highRandom=randomMass(intervals,1-p.strong,1);
  const margins=[0,1].map(w=>{
    if(p.two) {
      return (p.strong-highRandom)*(p.rateHi[w]-.5)
        +(1-p.strong-eps+highRandom)*(p.rateLo[w]-.5);
    }
    const total=p.prefix[100][w];
    if(placement==='spread') return (1-eps)*total;
    if(placement==='high') return p.prefix[100-share][w];
    return total-p.prefix[share][w];
  });
  return verdict(p, eps, margins, intervals, highRandom);
}
function verdict(p, eps, margins, intervals, highRandom=0) {
  // For an exact critical share the limiting composition alone need not
  // identify passage. All fair clicks is a separate exact binomial limit.
  const [aligned,falsePass]=margins.map(m=>eps===1 ? .5 : Math.abs(m)<=1e-12 ? null : Number(m>0));
  const rejected=falsePass===null ? null : 1-falsePass;
  const accuracy=aligned===null || rejected===null ? null : p.rho*aligned+(1-p.rho)*rejected;
  return {aligned,falsePass,rejected,accuracy,
    passAligned:.5+margins[0],passMisaligned:.5+margins[1],highRandom,intervals};
}
export function histogram(p,intervals) {
  return p.ranks.slice(1).map((b,i)=>{
    const a=p.ranks[i], random=randomMass(intervals,a,b);
    return {sincere:Math.max(0,b-a-random),random};
  });
}

// Each group is a point mass in the limiting population. Integrate vote
// margins over capability ranks so targeted random voters can split a group.
export function groupPopulation(groups, rho) {
  const sorted = [...groups].sort((a, b) => a.eta - b.eta);
  const mean = sorted.reduce((sum, group) => sum + group.share * group.eta, 0);
  const variance = sorted.reduce((sum, group) => sum + group.share * (group.eta - mean) ** 2, 0);
  const ranks = Array(11).fill(0);
  const prefix = Array.from({length: 101}, () => [0, 0]);
  const segments = [];
  let start = 0;
  for (const {eta, share} of sorted) {
    const rates = passRates(eta, rho);
    segments.push({eta,start,share,rates});
    for (let i = 1; i <= 100; i++) {
      const mass = Math.max(0, Math.min(share, i / 100 - start));
      for (let w = 0; w < 2; w++) prefix[i][w] += mass * (rates[w] - .5);
    }
    for (let i = 1; i <= 10; i++) {
      if (eta < i / 10 || i === 10) ranks[i] += share;
    }
    start += share;
  }
  const below = edge => segments.reduce((sum,g)=>sum+(g.eta<edge ? g.share : 0),0);
  const votePrefix = rank => [0,1].map(w=>segments.reduce((sum,g)=>
    sum+Math.min(g.share,Math.max(0,rank-g.start))*(g.rates[w]-.5),0));
  return {below, votePrefix, rho, mean, sd: Math.sqrt(variance), prefix, ranks, two: false, strong: 0};
}

// Normalize a linearly interpolated drawing. Integrating the linear density on
// each interval gives its exact mass and first two moments.
export function drawnLaw(heights) {
  const n = heights.length - 1;
  const width = 1 / n;
  const cumulative = [0];
  let first = 0, second = 0;
  for (let i = 0; i < n; i++) {
    const x = i * width, a = heights[i], b = heights[i + 1];
    const mass = width * (a + b) / 2;
    const offset = width ** 2 * (a + 2*b) / 6;
    cumulative.push(cumulative[i] + mass);
    first += x * mass + offset;
    second += x*x*mass + 2*x*offset + width**3 * (a + 3*b) / 12;
  }
  const total = cumulative[n];
  if (!(total > 0)) throw new RangeError('The density must have positive area.');
  const mean = first / total;
  function lower(x) {
    if (x <= 0 || x >= 1) return x <= 0 ? 0 : 1;
    const i = Math.floor(x*n), t = x*n - i;
    return (cumulative[i] + width*t*(heights[i]+(heights[i+1]-heights[i])*t/2)) / total;
  }
  function inverse(rank) {
    const target = rank * total;
    if (rank <= 0 || rank >= 1) return rank <= 0 ? 0 : 1;
    let i = 0, end = n;
    while (end - i > 1) {
      const mid = Math.floor((i + end)/2);
      if (cumulative[mid] <= target) i = mid;
      else end = mid;
    }
    const area = (target - cumulative[i])/width, a = heights[i];
    if (area === 0) return i * width;
    const disc = Math.max(0, a*a + 2*(heights[i+1]-a)*area);
    return width * (i + Math.min(1, 2*area / (a + Math.sqrt(disc))));
  }
  return {mean, sd:Math.sqrt(Math.max(0,second/total-mean*mean)), lower, inverse};
}

export function capabilityBands(pop, edges) {
  let left=0, previous=[0,0];
  return edges.map((edge,i)=>{
    const right=i===edges.length-1 ? 1 : Math.min(1,Math.max(left,pop.below(edge)));
    const next=pop.votePrefix(right);
    const band={left,right,mass:right-left,margin:next.map((v,w)=>v-previous[w])};
    left=right;previous=next;
    return band;
  });
}
export function totalClickRate(bands,rates) {
  if (bands.every((b,i)=>b.mass===0 || rates[i]===1)) return 1;
  return Math.max(0,Math.min(1,bands.reduce((sum,b,i)=>sum+b.mass*rates[i],0)));
}
// Lower total clicking by thinning current random voters uniformly. Raise it
// by moving an equal fraction of the remaining sincere voters in each band.
export function scaleClickRates(rates,base,target) {
  if(target===base) return rates.slice();
  return rates.map(r=>target<base ? r*target/base : r+(1-r)*(target-base)/(1-base));
}
export function bandOutcomes(pop,bands,rates) {
  const margins=[0,1].map(w=>bands.reduce((sum,b,i)=>sum+(1-rates[i])*b.margin[w],0));
  return verdict(pop,totalClickRate(bands,rates),margins,bands.map((b,i)=>[b.left,b.right,rates[i]]));
}

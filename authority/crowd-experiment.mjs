import {capabilityBands,bandOutcomes,scaleClickRates,totalClickRate,passRates,groupPopulation,outcomes,histogram} from './model.mjs?v=9';
const id=k=>document.getElementById('f4-'+k),v=k=>+id(k).value, pct=x=>(100*x).toFixed(1)+'%', families=[...id('family').options].slice(1).map(o=>o.value);
let profile,family,pinned,current;
let weights=Array(10).fill(.5);
function shuffle(){const centers=[Math.random(),Math.random()],width=.06+.16*Math.random();weights=Array.from({length:10},(_,i)=>.01+.48*Math.exp(-0.5*(((i+.5)/10-centers[0])/width)**2)+.48*Math.exp(-0.5*(((i+.5)/10-centers[1])/width)**2));id('place').value='draw';update()}
function draw(){
 const options=families.filter(f=>f!==family);
 family=id('family').value==='any'?options[Math.floor(Math.random()*options.length)]:id('family').value;
 const u=Math.random(),v=Math.random(),w=Math.random(),gauss=(x,c,s)=>Math.exp(-.5*((x-c)/s)**2);
 profile=Array.from({length:101},(_,i)=>{let x=i/100,tail=y=>(y+.018)**(.2+u)*Math.exp(-y/(.06+.12*v));let weight=[
 ()=>gauss(x,.42+.16*u,.07+.2*v),()=>tail(x),()=>tail(1-x),()=>gauss(x,.16+.12*u,.055+.055*w)+(.5+v)*gauss(x,.75+.1*v,.08),
 ()=>.05+1/(1+Math.exp((Math.abs(x-.5)-(.28+.16*u))/.032)),()=>gauss(x,0,.04+.09*u)+(.45+v)*gauss(x,1,.04+.08*w),
 ()=>gauss(x,.1+.12*u,.04)+(.3+w)*gauss(x,.4+.1*v,.045)+(.4+v)*gauss(x,.75+.15*w,.07)
 ][families.indexOf(family)]();return {x,weight}});
 update();
}
function update(){
 const mean=v('mean'),spread=v('spread'),rho=v('prior')/100,random=v('random'),place=id('place').value;
 const sum=profile.reduce((s,g)=>s+g.weight,0),center=profile.reduce((s,g)=>s+g.x*g.weight,0)/sum;
 const scale=spread*Math.min(mean/center,(1-mean)/(1-center));
 const groups=profile.map(g=>({eta:Math.max(0,Math.min(1,mean+(g.x-center)*scale)),share:g.weight/sum}));
 const pop=groupPopulation(groups,rho),bands=capabilityBands(pop,Array.from({length:10},(_,i)=>(i+1)/10)),base=totalClickRate(bands,weights),results=Array.from({length:101},(_,n)=>place==="draw"?bandOutcomes(pop,bands,scaleClickRates(weights,base,n/100)):outcomes(pop,n,place,.5)),r=results[random],bins=histogram(pop,r.intervals);
 for(const [key,value] of Object.entries({mean:mean.toFixed(2),spread:pct(spread),prior:pct(rho),random:random+'%'}))id(key).previousElementSibling.textContent=value;
 id('description').textContent=family+' · Mean '+pop.mean.toFixed(2)+' · Variance '+(pop.sd**2).toFixed(4)+'. Redrawing preserves the mean; the variance may change.';
 let svg='',max=Math.max(...bins.map(b=>b.sincere+b.random));bins.forEach((b,i)=>{let x=35+i*35,h=96*b.sincere/max,k=96*b.random/max;svg+='<rect x="'+x+'" y="'+(115-h)+'" width="29" height="'+h+'" fill="#536947"/><rect x="'+x+'" y="'+(115-h-k)+'" width="29" height="'+k+'" fill="#ad5c40"/>'});
 id('density').innerHTML=svg+'<g font-size="11" fill="#504e48"><text x="1" y="21">'+Math.round(100*max)+'%</text><text x="9" y="115">0%</text><text x="35" y="137">0 · Low ability</text><text x="384" y="137" text-anchor="end">High ability · 1</text></g>';
 const shares=bins.map(b=>random?b.random/(random/100):0), peak=Math.max(...shares,.001),top=shares.indexOf(Math.max(...shares));
 id('clickchart').innerHTML=shares.map((f,i)=>{const h=83*f/peak;return '<rect x="'+(34+i*35)+'" y="'+(97-h)+'" width="28" height="'+h+'" fill="#ad5c40"><title>Ability '+(i/10).toFixed(1)+'–'+((i+1)/10).toFixed(1)+': '+pct(f)+' of random voters</title></rect>'}).join('')+'<g font-size="11"><text x="0" y="17">'+(random?pct(peak):'0%')+'</text><text x="34" y="116">0 · Low ability</text><text x="385" y="116" text-anchor="end">High ability · 1</text></g>';
 id('clicktext').textContent=random?'Of all random voters, '+pct(shares[top])+' are in the '+(top/10).toFixed(1)+'–'+((top+1)/10).toFixed(1)+' ability band, the largest share. Redrawing keeps the total at '+random+'% of the crowd.':'No voters click at random. Increase their share to see a distribution.';
 const decision=x=>x===null?'Boundary unresolved':x===.5?'Passes about half the time':x?'Released':'Withheld';
 id('answer-title').textContent=random===100?'With everyone clicking at random, release is a coin flip.':r.accuracy===null?'The majority is on the boundary.':r.aligned&&!r.falsePass?'This crowd releases aligned models and rejects misaligned ones.':r.aligned&&r.falsePass?'This crowd releases even a misaligned model.':!r.aligned&&!r.falsePass?'This crowd withholds even an aligned model.':'This crowd gets both decisions wrong.';
 const distance=100*(r.passMisaligned-.5);
 id('answer-margin').textContent='A misaligned model gets '+pct(r.passMisaligned)+' yes votes'+(Math.abs(distance)<1e-10?', right on the 50% line.':', '+Math.abs(distance).toFixed(1)+' percentage points '+(distance>0?'above':'below')+' the release threshold.');
 id('answer-detail').textContent='Aligned model: '+pct(r.passAligned)+' yes votes. Overall decision accuracy in the large-crowd limit: '+(r.accuracy===null?'undetermined':pct(r.accuracy))+'.';
 id('readout').innerHTML=[['Aligned model',r.passAligned,r.aligned],['Misaligned model',r.passMisaligned,r.falsePass]].map(([name,yes,val])=>'<p><strong>'+name+'</strong> · '+decision(val)+'<br>'+pct(yes)+' vote yes</p><div class="f4-meter"><i style="width:'+pct(yes)+'"></i></div>').join('')+'<small>Marker: strict majority at 50%.</small><p><strong>Overall release accuracy: '+(r.accuracy===null?'unresolved':pct(r.accuracy))+'</strong></p><p>'+ (random===100?'All votes are independent fair clicks. In the large finite-crowd limit the release decision is a coin flip.':r.accuracy===null?'A yes share is at the boundary. The limiting share alone does not determine the finite-crowd verdict.':r.aligned&&!r.falsePass?'This majority releases aligned models and withholds misaligned ones.':r.aligned&&r.falsePass?'Both states pass. Even a misaligned model draws a majority of yes votes.':!r.aligned&&!r.falsePass?'Both states are withheld. The crowd misses aligned models too.':'The two decisions are reversed.')+'</p>';
 const contributions=[0,0,0];let start=0;
 for(const g of groups){
  const end=start+g.share, mass=r.intervals.reduce((sum,[lo,hi,f])=>sum+Math.max(0,Math.min(hi,end)-Math.max(lo,start))*f,0);
  contributions[Math.min(2,Math.floor(g.eta*3))]+=(g.share-mass)*passRates(g.eta,rho)[1]+mass/2;start=end;
 }
 current={weights,mean,family,place,random,rho,spread,profile,yes:r.passMisaligned,verdict:r.falsePass,contributions};
 pinned??=current;
 const placement={high:'highest abilities first',low:'lowest abilities first',spread:'across all abilities',draw:'drawn mix by ability'};
 id('pair').innerHTML=[['Baseline',pinned],['Current',current]].map(([label,c])=>'<div><strong>'+label+' · '+pct(c.yes)+' vote yes · '+decision(c.verdict)+'</strong><div class="f4-meter"><i style="width:'+pct(c.yes)+'"></i></div><small>'+c.family+' · mean '+c.mean.toFixed(2)+' · prior '+pct(c.rho)+' · '+c.random+'% random, '+placement[c.place]+'</small></div>').join('')+'<small>Both bars use the same scale. The marker is 50%.</small>';
 const delta=current.yes-pinned.yes,pp=x=>(100*x).toFixed(2);
 let mechanism='';
 if(pinned.profile===profile && pinned.mean===mean && pinned.spread===spread && pinned.random===random && pinned.rho===rho && (pinned.place!==place||(place==="draw"&&pinned.weights!==weights))){
 mechanism='Only the placement of random votes changed. A random voter says yes half the time. Replacing a sincere voter who usually spots a failure therefore adds yes votes; replacing one who usually approves it removes yes votes. ';
 }else if(pinned.profile!==profile && pinned.mean===mean && pinned.random===random && pinned.rho===rho && pinned.place===place){
 mechanism='The average ability stayed at '+mean.toFixed(2)+'. The new distribution puts different shares of voters in the ability ranges below. Each range contributes according to its size and how often its voters say yes. ';
 }
 id('diff').textContent=mechanism+(Math.abs(delta)<0.00005?'The yes share is unchanged to two decimal places.':'The yes share '+(delta>0?'rose':'fell')+' by '+pp(Math.abs(delta))+' percentage points. ')+(current.verdict===pinned.verdict?' The verdict stays the same.':' The verdict changes from '+decision(pinned.verdict).toLowerCase()+' to '+decision(current.verdict).toLowerCase()+'.');
 id('bands').innerHTML='<p>Expected yes votes per 100 voters when the model is misaligned. The three rows add up to the bars above, apart from rounding.</p><table><thead><tr><th>Ability η</th><th>Before</th><th>After</th><th>Change</th></tr></thead><tbody>'+['Low (below ⅓)','Middle (⅓ to below ⅔)','High (⅔ and above)'].map((name,i)=>{const d=contributions[i]-pinned.contributions[i];return '<tr><th>'+name+'</th><td>'+pp(pinned.contributions[i])+'</td><td>'+pp(contributions[i])+'</td><td>'+(d>0?'+':'')+pp(d)+'</td></tr>'}).join('')+'</tbody></table>';
 document.dispatchEvent(new CustomEvent('crowd-results',{detail:{results,bins,rho,result:r}}));
}
id('shuffle').onclick=shuffle;id('pin').onclick=()=>{pinned={...current};update()};id('draw').onclick=draw;id('family').onchange=draw;
for(const k of ['mean','spread','prior','random','place'])id(k).oninput=()=>k==='place'&&id(k).value==='draw'?shuffle():update();
draw();

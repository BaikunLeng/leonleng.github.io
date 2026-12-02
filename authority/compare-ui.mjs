import {groupPopulation,outcomes} from './model.mjs?v=9';
import drawPool from './crowd-choice-cases.mjs';
import otherPools from './other-choice-cases.mjs';
const pools=[...otherPools,drawPool],previousDraw=[-1,-1,-1];
let mix;
let experiment='cost';
import {funding} from './funding.mjs';
const summary=document.querySelector('#funding-summary');
const form=document.querySelector('#market'),status=document.querySelector('#compare-status'),body=document.querySelector('#regime-rows'),ceiling=document.querySelector('#fee-ceiling');
const names=['Self-review','Paid experts','Trial crowd'];
let crowd,rho,signature='',answer,worker,timer;
const fmt=x=>x===null?'Undetermined':x.toFixed(3);
const pct=x=>x===null?'Boundary':(100*x).toFixed(2)+'%';
function ranking(values,uncertainty,labels){
 const best=Math.max(...values);
 return labels.filter((_,i)=>best-values[i]<=uncertainty).join(' / ');
}
function refresh(){
 if(!crowd)return;
 const bars=document.querySelector('#error-bars'),note=document.querySelector('#switch-note');
 bars.replaceChildren();note.textContent='';
 const profitChoice=document.querySelector('#profit-choice'),accChoice=document.querySelector('#accuracy-choice');
 profitChoice.textContent='—';accChoice.textContent='—';
 const p={rho};
 for(const input of Array.from(form.elements).filter(el=>el.type==='number'))p[input.name]=input.valueAsNumber;
 p.experts=form.elements.vector.value.split(',').map(v=>Number(v.trim()));
 if(!form.checkValidity()||!(p.eta>0 && p.eta<1)||p.experts.length<3||p.experts.some(e=>!(e>0&&e<1))){
  summary.textContent='';clearTimeout(timer);worker?.terminate();signature='';answer=null;body.replaceChildren();ceiling.textContent='';status.textContent='Enter valid market parameters and at least three expert capabilities strictly between 0 and 1.';return;
 }
 const visual=document.querySelector('#ability-visual');
 const summaries=[['Firm',p.eta],...p.experts.map((e,i)=>['Expert '+(i+1),e]),[mix.oneAbility?'Every trial user':'Trial users (average)',mix.capMean]];
 visual.replaceChildren(...summaries.map(([label,num])=>{const row=document.createElement('div');row.style.cssText='display:grid;grid-template-columns:minmax(7em,1fr) 2fr 4em;align-items:center;gap:.6em';const name=document.createElement('span'),track=document.createElement('span'),bar=document.createElement('span'),val=document.createElement('strong');name.textContent=label;track.style.cssText='background:#ebe6dc;height:7px';bar.style.cssText='display:block;height:100%;background:#536947;width:'+100*num+'%';track.append(bar);val.textContent=Number(num.toFixed(4));row.append(name,track,val);return row}));
 document.querySelector('#case-context').textContent='Ability scale: 0 to 1. Prior alignment probability: '+Math.round(100*rho)+'%. Random voters: '+Number(mix.randomShare.toFixed(1))+'%.';
 document.querySelector('#draw-market').textContent='Buyer loss '+p.loss+' · Firm loss on false release '+p.H+' · Claim exposure '+p.h+' · Review cost per expert '+p.cost+' · Unit value '+p.v+' · Unit cost '+p.k+' · Exposure reference '+p.ref+' · Effort premium '+p.extra+'% · Bonus '+(form.elements.bonus.checked?'on':'off');
 const contract=funding(rho,p.experts,p.cost,p.extra,form.elements.bonus.checked);
 const fee=contract.total,cost=p.cost;
 const live=document.querySelector('#live-cost');
 const value=p[experiment];
 document.querySelector('#switch-label').textContent={cost:'Cost of one expert review (c)',loss:'Buyer loss per use of a misaligned model (ℓ)',H:'Firm loss from releasing a misaligned model (H₀)'}[experiment];
 if(experiment==='cost'){live.min=Math.min(-7,Math.floor(Math.log10(cost)));live.max=Math.max(0,Math.ceil(Math.log10(cost)));live.step='.005';live.value=Math.log10(cost)}
 else{live.min='.000001';live.max=Math.max(experiment==='loss'?2:5,value);live.step='any';live.value=value}
 live.setAttribute('aria-valuetext',String(value));document.querySelector('#cost-value').textContent=String(value);
 document.querySelector('#effort-example').textContent='At these settings, reviewing costs '+p.cost+' and raises expected pay by '+Number((p.cost*(1+p.extra/100)).toPrecision(5))+'. Each expert gains '+Number((p.cost*p.extra/100).toPrecision(4))+' after covering the review cost.';
 summary.textContent='Expected panel bill '+fee.toPrecision(5)+' per candidate · funding floor '+contract.floor.toPrecision(5)+' · γ '+contract.gamma.toPrecision(4)+' · individual β: '+contract.beta.map(x=>x.toPrecision(4)).join(', ')+'.';
 // Funding does not affect the conditional report law or either price optimizer.
 delete p.cost;delete p.extra;p.fee=0;
 const key=JSON.stringify(p);
 if(key!==signature){
  signature=key;answer=null;worker?.terminate();clearTimeout(timer);body.replaceChildren();ceiling.textContent='';status.textContent='Computing each regime’s price and release accuracy…';
  timer=setTimeout(()=>{worker=new Worker('./regime-worker.mjs',{type:'module'});
   worker.onmessage=({data})=>{if(signature===key){answer=data;worker.terminate();refresh()}};
   worker.onerror=()=>{status.textContent='Calculation failed. Change a parameter to retry.'};
   worker.postMessage(p);
  },100);return;
 }
 if(!answer)return;
 const {fine,coarse}=answer,{aligned:A1,falsePass:A0,accuracy}=crowd;
 let price=null,profit=null;
 if(A1!==null&&A0!==null){
  const bad=(1-rho)*A0,pass=rho*A1+bad;
  const net=pass?Math.max(0,p.v-p.k-p.loss*bad/pass):0;
  price=pass?p.k+net/2:null;profit=pass*net**2/4-p.H*bad;
 }
 const rows=[fine[0],{...fine[1],profit:fine[1].profit-fee},{A1,A0,accuracy,profit,price}];
 body.replaceChildren(...rows.map((r,i)=>{
  const tr=document.createElement('tr');
  for(const [j,value] of [names[i],pct(r.accuracy),pct(r.A1),pct(r.A0),r.price===null?'—':fmt(r.price),fmt(r.profit)].entries()){
   const cell=document.createElement(j?'td':'th');cell.textContent=value;tr.append(cell);
  }return tr;
 }));
 for(const [i,r] of rows.entries()){
  if(r.A0===null||r.A1===null)continue;
  const fp=100*(1-rho)*r.A0,fn=100*rho*(1-r.A1);
  const line=document.createElement('div');line.innerHTML='<div class="err-head"><span>'+names[i]+'</span><b>'+(fp+fn).toFixed(1)+' mistakes</b></div><div class="err-track"><i class="mist false" style="width:'+fp+'%"></i><i class="mist reject" style="width:'+fn+'%"></i></div><small>'+fp.toFixed(1)+' wrongly released · '+fn.toFixed(1)+' wrongly withheld</small>';bars.append(line);
 }
 if(profit===null){status.textContent='Crowd verdict at a majority boundary. The three-way ranking is undetermined.';ceiling.textContent='';return}
 const tolerance=field=>Math.max(1e-7,...fine.map((r,i)=>2*Math.abs(r[field]-coarse[i][field])));
 const accurate=ranking(rows.map(r=>r.accuracy),tolerance('accuracy'),names);
 const preferred=ranking([...rows.map(r=>r.profit),0],tolerance('profit'),[...names,'Exit']);
 profitChoice.textContent=preferred;accChoice.textContent=accurate;
 const tied=[accurate,preferred].some(s=>s.includes('/'));
 const pi=names.indexOf(preferred),ai=names.indexOf(accurate);
 const phrase=['self-review','the expert panel','the trial crowd'];
 const subject=i=>phrase[i][0].toUpperCase()+phrase[i].slice(1);
 if(tied||pi<0||ai<0){
  status.textContent=tied?'The differences are too small to name a unique winner.': 'The firm would exit at these settings.';
 }else{
  const win=rows[pi],alt=rows[ai], gap=win.profit-alt.profit;
  let why;
  if(pi===ai)why=subject(pi)+' earns the most after costs and makes the fewest release errors.';
  else if(pi===0 && win.A0>alt.A0)why='Self-review lets the firm sell more models that '+phrase[ai]+' would withhold. Even after losses on mistaken releases, self-review earns '+fmt(gap)+' more per candidate.';
  else if(pi===1 && win.A0>alt.A0)why='The panel allows sales that '+phrase[ai]+' would block. Even after paying experts, the firm earns '+fmt(gap)+' more per candidate under panel review.';
  else if(pi===2 && ai===0 && win.A0>alt.A0)why='Self-review catches '+pct(1-alt.A0)+' of misaligned models. The crowd allows more releases and the firm bears no extra loss from issuing its own claim. After both regimes set their best prices and pay for mistaken releases, crowd review earns '+fmt(win.profit)+' per candidate versus '+fmt(alt.profit)+' under self-review.';
  else if(pi===2 && ai===1)why='The crowd costs nothing to review. After the panel fee of '+fmt(fee)+', the firm earns '+fmt(gap)+' more per candidate with the crowd.';
  else why=subject(pi)+' earns '+fmt(gap)+' more per candidate than '+phrase[ai]+' after pricing, review fees and losses on mistaken releases.';
  if(pi!==ai){
   const f=(1-rho)*(win.A0-alt.A0),r=rho*(alt.A1-win.A1);
   why+=' '+(f>=r?subject(ai)+' wrongly releases '+pct(alt.A0)+' of misaligned models, compared with '+pct(win.A0)+' under '+phrase[pi]+'.':subject(ai)+' correctly releases '+pct(alt.A1)+' of aligned models, compared with '+pct(win.A1)+' under '+phrase[pi]+'.');
  }
  if(pi!==ai)why+=' Across 100 candidates, that profit choice produces about '+((alt.accuracy-win.accuracy)*100).toFixed(1)+' additional mistakes.';
  status.textContent=why;
 }
 const limit=fine[1].profit-Math.max(fine[0].profit,profit,0);
 const alternative=fine[0].profit>profit?'self-review':'the trial crowd';
 note.textContent=limit>0?'At the current contract settings the panel breaks even with its best alternative at a review cost of about '+(limit*cost/fee).toPrecision(3)+' per expert. Below it the panel earns more; above it '+alternative+' earns at least as much. Moving this slider leaves all votes unchanged.':'Even free expert reviews cannot strictly beat the best alternative here. Review costs change profit without changing the votes.';
 if(experiment==='loss')note.textContent='In the original self-review example, raise buyer loss from 0.25 to 2. Buyers cut demand more sharply when they fear misalignment. The accurate crowd protects demand after a pass, so the firm switches to the crowd. The crowd’s votes stay fixed. Self-review can change its price, report and release decision; its current accuracy is '+pct(fine[0].accuracy)+'.';
 else if(experiment==='H')note.textContent='In the original crowd example, raise the firm’s false-release loss from 0.2 to 4. The crowd passes misaligned models much more often, so preventing those releases becomes worth the expert fee. The firm switches to the panel. Neither voting rule changes: the crowd is '+pct(accuracy)+' accurate and the panel is '+pct(fine[1].accuracy)+' accurate at the current settings.';
 ceiling.textContent=limit<0?'Even a zero panel fee would not make paid experts the most profitable option at these settings.':'The panel costs '+fmt(fee)+' per candidate. The firm can pay up to '+fmt(limit)+' before its best alternative earns more.';
}
document.querySelector('#live-cost').oninput=e=>{form.elements[experiment].value=Number((experiment==="cost"?10**Number(e.target.value):Number(e.target.value)).toPrecision(5));refresh()};
form.addEventListener('input',refresh);
for(const key of ['eta','vector'])form.elements[key].addEventListener('input',refresh);
form.addEventListener('submit',e=>e.preventDefault());


for(const btn of document.querySelectorAll('[data-regime]'))btn.onclick=()=>{
 const index=Number(btn.dataset.regime), pool=pools[index],last=previousDraw[index];
 const next=last<0?Math.floor(Math.random()*pool.length):(last+1+Math.floor(Math.random()*(pool.length-1)))%pool.length;
 previousDraw[index]=next;const x=pool[next];
 for(const b of document.querySelectorAll('[data-regime]'))b.setAttribute('aria-pressed',String(btn===b));
 for(const [name,val] of Object.entries({v:4,k:1,H:x.H??.2,h:x.h??4,ref:1,eta:x.eta,cost:x.cost,loss:x.loss,extra:1,vector:Array(3).fill(x.expert).join(', ')})) form.elements[name].value=val;
 form.elements.bonus.checked=false;
 rho=x.prior/100;mix={oneAbility:true,capMean:x.ability,randomShare:x.random};crowd=outcomes(groupPopulation([{eta:x.ability,share:1}],rho),x.random,'spread',.5);refresh();
};

window.addEventListener('load',()=>document.querySelector('[data-regime="0"]').click(),{once:true});

document.querySelector('#redraw-choice').onclick=()=>document.querySelector('[data-regime][aria-pressed="true"]')?.click();

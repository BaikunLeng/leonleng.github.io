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
 const p={rho};
 for(const input of form.querySelectorAll('input[type=number]'))p[input.name]=input.valueAsNumber;
 p.experts=form.elements.vector.value.split(',').map(v=>Number(v.trim()));
 if(!form.checkValidity()||!(p.eta>0 && p.eta<1)||p.experts.length<3||p.experts.some(e=>!(e>0&&e<1))){
  clearTimeout(timer);worker?.terminate();signature='';answer=null;body.replaceChildren();ceiling.textContent='';status.textContent='Enter valid market parameters and at least three expert capabilities strictly between 0 and 1.';return;
 }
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
 const rows=[...fine,{A1,A0,accuracy,profit,price}];
 body.replaceChildren(...rows.map((r,i)=>{
  const tr=document.createElement('tr');
  for(const [j,value] of [names[i],pct(r.accuracy),pct(r.A1),pct(r.A0),r.price===null?'—':fmt(r.price),fmt(r.profit)].entries()){
   const cell=document.createElement(j?'td':'th');cell.textContent=value;tr.append(cell);
  }return tr;
 }));
 if(profit===null){status.textContent='Crowd verdict at a majority boundary. The three-way ranking is undetermined.';ceiling.textContent='';return}
 const tolerance=field=>Math.max(1e-7,...fine.map((r,i)=>2*Math.abs(r[field]-coarse[i][field])));
 const accurate=ranking(rows.map(r=>r.accuracy),tolerance('accuracy'),names);
 const preferred=ranking([...rows.map(r=>r.profit),0],tolerance('profit'),[...names,'Exit']);
 status.textContent='Highest accuracy: '+accurate+'. Profit choice: '+preferred+'.'+([accurate,preferred].some(s=>s.includes('/'))?' Listed alternatives are tied or numerically close.':'');
 const limit=fine[1].profit+p.fee-Math.max(fine[0].profit,profit,0);
 ceiling.textContent=limit<0?'Even a zero panel fee would not make paid experts the most profitable option at these settings.':'Panel fee at which the firm breaks even against its best alternative: '+fmt(limit)+' per candidate.';
}
form.addEventListener('input',refresh);
form.addEventListener('submit',e=>e.preventDefault());
document.addEventListener('crowd-results',({detail})=>{crowd=detail.result;rho=detail.rho;refresh()});

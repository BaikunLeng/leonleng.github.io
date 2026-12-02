import {capabilities,randomSet} from './model.mjs?v=2';
const lab=document.querySelector('.authority-lab');
const get=name=>lab.querySelector('[name="'+name+'"]');
const value=name=>Number(get(name).value);
const percent=x=>(100*x).toFixed(1)+'%';
const curves=lab.querySelector('[data-curves]'), dist=lab.querySelector('[data-dist]');
const colors=['#137476','#955433','#485d92'], keys=['accuracy','aligned','rejected'];
let results=[], eta=[], signature='', worker;
function setup(canvas){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w) return null;
  const dpr=window.devicePixelRatio||1;
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  const ctx=canvas.getContext('2d');ctx.scale(dpr,dpr);ctx.font='10px system-ui';
  return {ctx,w,h};
}
function drawDist(flags){
  const s=setup(dist); if(!s)return;
  const {ctx,w,h}=s;
  const sincere=Array(10).fill(0),random=Array(10).fill(0);
  eta.forEach((e,i)=>{(flags[i]?random:sincere)[Math.min(9,Math.floor(10*e))]++});
  const peak=Math.max(...sincere.map((v,i)=>v+random[i]));
  const width=(w-24)/10, base=h-18;
  sincere.forEach((count,i)=>{
    const a=(base-4)*count/peak,b=(base-4)*random[i]/peak;
    ctx.fillStyle='#42756f';ctx.fillRect(12+i*width,base-a,width-2,a);
    ctx.fillStyle='#c9c6b9';ctx.fillRect(12+i*width,base-a-b,width-2,b);
  });
  ctx.fillStyle='#526264';ctx.textAlign='center';
  [0,0.5,1].forEach(t=>ctx.fillText(t===0.5?'η = 0.5':t,12+(w-24)*t,h-3));
}
function drawCurves(share){
  const s=setup(curves);if(!s || !results.length)return;
  const {ctx,w,h}=s, left=35,right=w-12,top=10,bottom=h-20;
  const n=results.length-1,x=j=>left+(right-left)*j/n,y=p=>bottom-(bottom-top)*p;
  ctx.textAlign='right';
  [0,.25,.5,.75,1].forEach(p=>{
    ctx.strokeStyle='#e0e7e4';ctx.beginPath();ctx.moveTo(left,y(p));ctx.lineTo(right,y(p));ctx.stroke();
    ctx.fillStyle='#536263';ctx.fillText(Math.round(100*p)+'%',left-4,y(p)+3);
  });
  ctx.textAlign='center';
  [0,25,50,75,100].forEach(p=>ctx.fillText(p+'%',x(n*p/100),h-3));
  keys.forEach((key,k)=>{
    ctx.strokeStyle=colors[k];ctx.lineWidth=k?1.8:2.8;ctx.setLineDash([[],[7,3],[2,3]][k]);ctx.beginPath();
    results.forEach((r,j)=>j ? ctx.lineTo(x(j),y(r[key])) : ctx.moveTo(x(j),y(r[key])));
    ctx.stroke();
  });
  ctx.setLineDash([]);ctx.strokeStyle='#758383';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x(share),top);ctx.lineTo(x(share),bottom);ctx.stroke();
  ctx.fillStyle=colors[0];ctx.beginPath();ctx.arc(x(share),y(results[share].accuracy),4,0,2*Math.PI);ctx.fill();
}
function update(event){
  if(value('lo')>value('hi')){
    if(event?.target===get('lo')) get('hi').value=get('lo').value;
    else get('lo').value=get('hi').value;
  }
  const n=value('n'), rho=value('rho')/100;
  if (!Number.isInteger(n) || n<1 || n>2000) {
    worker?.terminate(); signature=''; results=[];
    lab.querySelector('[data-info]').textContent='Enter a whole crowd size from 1 to 2,000.';
    lab.querySelectorAll('[data-stat]').forEach(el=>el.textContent='—');
    setup(curves); setup(dist);
    return;
  }
  const shape=get('shape').value;
  get('placement').querySelector('[value=mix]').hidden=shape!=='two';
  if(shape!=='two' && get('placement').value==='mix') get('placement').value='spread';
  const placement=get('placement').value, mix=value('mix')/100;
  const lo=value('lo'),hi=value('hi'),highShare=value('highShare');
  const share=value('random'), m=Math.round(n*share/100), strong=Math.round(n*highShare/100);
  const config=[n,rho,shape,placement,lo,hi,highShare,mix].join();
  if(config!==signature){
    worker?.terminate();
    results=[];
    eta=capabilities(n,shape,lo/100,hi/100,highShare/100);
    signature=config;
    worker=new Worker(new URL('./curve-worker.mjs',import.meta.url),{type:'module'});
    worker.onmessage=({data})=>{
      if(signature!==config) return;
      results=data; worker.terminate(); update();
    };
    worker.onerror=()=>{
      if(signature===config) lab.querySelector('[data-info]').textContent='Could not calculate the vote probabilities. Reload to try again.';
    };
    worker.postMessage({eta,rho,placement,strong,mix});
  }
  get('highShare').closest('label').hidden=shape!=='two';
  get('mix').closest('label').hidden=placement!=='mix';
  const displays={lo:(lo/100).toFixed(2),hi:(hi/100).toFixed(2),rho:value('rho')+'%',highShare:highShare+'%',random:share+'%',mix:value('mix')+'%'};
  for(const [id,out] of Object.entries(displays)) lab.querySelector('#out-'+id).textContent=out;
  for(const key of [...keys,'falsePass']){
    lab.querySelector('[data-stat="'+key+'"]').textContent=results.length ? percent(results[share][key]) : '…';
  }
  const flags=randomSet(n,m,placement,strong,mix);
  const mean=eta.reduce((a,b)=>a+b,0)/n, variance=eta.reduce((a,b)=>a+(b-mean)**2,0)/n;
  const composition=shape==='two' ? strong+' higher-capability and '+(n-strong)+' lower-capability voters. ' : '';
  let allocation=m+' of '+n+' vote at random.';
  if(placement==='mix' && m){
    const highRandom=flags.subarray(n-strong).reduce((sum,x)=>sum+x,0);
    allocation+=' Of those, '+highRandom+' come from the higher-capability group ('+percent(highRandom/m)+').';
  }
  lab.querySelector('[data-info]').textContent=composition+allocation+' Mean η '+mean.toFixed(2)+' · SD '+Math.sqrt(variance).toFixed(2)+'.';
  drawDist(flags); drawCurves(share);
}
function selectPoint(e){
  const box=curves.getBoundingClientRect(), pct=100*(e.clientX-box.left-35)/(box.width-47);
  get('random').value=Math.round(Math.max(0,Math.min(100,pct)));
  update();
}
curves.addEventListener('pointerdown',selectPoint);
curves.addEventListener('pointermove',e=>{if(e.buttons===1)selectPoint(e)});
lab.addEventListener('input',update);
new ResizeObserver(()=>update()).observe(lab);
update();

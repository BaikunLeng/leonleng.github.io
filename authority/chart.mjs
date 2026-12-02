import {capabilities,passRates,randomSet,outcomes} from './model.mjs';
const lab=document.querySelector('.authority-lab');
const get=name=>lab.querySelector('[name="'+name+'"]');
const value=name=>Number(get(name).value);
const percent=x=>(100*x).toFixed(1)+'%';
const curves=lab.querySelector('[data-curves]'), dist=lab.querySelector('[data-dist]');
const colors=['#137476','#955433','#485d92'], keys=['accuracy','aligned','rejected'];
let results=[], eta=[], signature='';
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
function drawCurves(m){
  const s=setup(curves);if(!s)return;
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
  ctx.setLineDash([]);ctx.strokeStyle='#758383';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x(m),top);ctx.lineTo(x(m),bottom);ctx.stroke();
  ctx.fillStyle=colors[0];ctx.beginPath();ctx.arc(x(m),y(results[m].accuracy),4,0,2*Math.PI);ctx.fill();
}
function update(event){
  if(value('lo')>value('hi')){
    if(event?.target===get('lo')) get('hi').value=get('lo').value;
    else get('lo').value=get('hi').value;
  }
  const n=value('n'),rho=value('rho')/100,shape=get('shape').value,placement=get('placement').value;
  const lo=value('lo'),hi=value('hi'),highShare=value('highShare');
  const m=Math.round(n*value('random')/100);
  const config=[n,rho,shape,placement,lo,hi,highShare].join();
  if(config!==signature){
    eta=capabilities(n,shape,lo/100,hi/100,highShare/100);
    const rates=eta.map(e=>passRates(e,rho));
    results=Array.from({length:n+1},(_,j)=>outcomes(rates,randomSet(n,j,placement),rho));
    signature=config;
  }
  get('highShare').closest('label').hidden=shape!=='two';
  const displays={lo:(lo/100).toFixed(2),hi:(hi/100).toFixed(2),rho:value('rho')+'%',highShare:highShare+'%',random:m+'/'+n,n:n};
  for(const [id,out] of Object.entries(displays)) lab.querySelector('#out-'+id).textContent=out;
  for(const k of [...keys,'falsePass'])lab.querySelector('[data-stat="'+k+'"]').textContent=percent(results[m][k]);
  const mean=eta.reduce((a,b)=>a+b,0)/n, variance=eta.reduce((a,b)=>a+(b-mean)**2,0)/n;
  lab.querySelector('[data-info]').textContent='Mean η '+mean.toFixed(2)+' · SD '+Math.sqrt(variance).toFixed(2)+' · '+m+' of '+n+' click at random ('+percent(m/n)+').';
  drawDist(randomSet(n,m,placement));drawCurves(m);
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

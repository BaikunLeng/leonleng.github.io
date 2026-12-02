import {population,groupPopulation,momentPopulation,shareBounds,outcomes,histogram} from './model.mjs?v=5';
const lab=document.querySelector('.authority-lab');
const get=name=>lab.querySelector('[name="'+name+'"]');
const value=name=>Number(get(name).value);
const percent=x=>(100*x).toFixed(1)+'%';
const curves=lab.querySelector('[data-curves]'), dist=lab.querySelector('[data-dist]');
const colors=['#137476','#955433'], keys=['passAligned','passMisaligned'];
let results=[], pop, signature='', curveSignature='';
const examples = {
  A: [[.3, 500], [.7, 500]],
  B: [[.1, 125], [.5, 750], [.9, 125]]
};
const makeGroups = key => examples[key].map(([eta, units]) => ({eta, units}));
let groups = makeGroups('A');
const rows = lab.querySelector('[data-group-rows]');

// Apportion tenths of a percent by largest remainder to keep shares exact.
function redistribute(others, units) {
  const total = others.reduce((sum, g) => sum + g.units, 0);
  const shares = others.map(g => {
    const target = units * (total ? g.units / total : 1 / others.length);
    g.units = Math.floor(target);
    return {g, remainder: target - g.units};
  });
  const extra = units - others.reduce((sum, g) => sum + g.units, 0);
  shares.sort((a, b) => b.remainder - a.remainder).slice(0, extra).forEach(({g}) => g.units++);
}
function renderGroups(rebuild) {
  if (rebuild) {
    rows.replaceChildren(...groups.map(() => lab.querySelector('[data-group-template]').content.cloneNode(true)));
  }
  groups.forEach((g, i) => {
    const row = rows.children[i];
    for (const field of ['eta', 'share']) {
      const input = row.querySelector('[data-field="' + field + '"]');
      input.value = field === 'eta' ? g.eta : g.units / 10;
      input.setAttribute('aria-label', 'Group ' + (i + 1) + (field === 'eta' ? ' capability' : ' population share'));
      input.parentElement.querySelector('output').textContent = field === 'eta' ? g.eta.toFixed(2) : (g.units / 10) + '%';
      input.disabled = field === 'share' && groups.length === 1;
    }
    row.querySelector('[data-remove]').disabled = groups.length === 1;
    row.querySelector('[data-remove]').setAttribute('aria-label', 'Remove group ' + (i + 1));
  });
}
rows.addEventListener('input', event => {
  const input = event.target;
  const index = Array.from(rows.children).indexOf(input.closest('.crowd-group'));
  if (input.dataset.field === 'eta') groups[index].eta = Number(input.value);
  if (input.dataset.field === 'share') {
    groups[index].units = Math.round(Number(input.value) * 10);
    redistribute(groups.filter((g, i) => i !== index), 1000 - groups[index].units);
  }
  renderGroups(false);
});
rows.addEventListener('click', event => {
  if (!event.target.closest('[data-remove]') || groups.length < 2) return;
  groups.splice(Array.from(rows.children).indexOf(event.target.closest('.crowd-group')), 1);
  redistribute(groups, 1000);
  renderGroups(true);
  update();
});
lab.querySelector('[data-add-group]').addEventListener('click', () => {
  groups.push({eta: .5, units: 0});
  renderGroups(true);
  update();
});
lab.querySelectorAll('[data-population]').forEach(button => button.addEventListener('click', () => {
  groups = makeGroups(button.dataset.population);
  lab.querySelector('[name=shape][value=custom]').checked = true;
  renderGroups(true);
  update();
}));
renderGroups(true);
function setup(canvas){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w) return null;
  const dpr=window.devicePixelRatio||1;
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  const ctx=canvas.getContext('2d');ctx.scale(dpr,dpr);ctx.font='10px system-ui';
  return {ctx,w,h};
}
function drawDist(bins){
  const s=setup(dist); if(!s)return;
  const {ctx,w,h}=s;
  const peak=Math.max(...bins.map(bin=>bin.sincere+bin.random));
  const width=(w-24)/10, base=h-18;
  bins.forEach((bin,i)=>{
    const a=(base-4)*bin.sincere/peak,b=(base-4)*bin.random/peak;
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
    ctx.strokeStyle=p===.5 ? '#7b8784' : '#e0e7e4';ctx.beginPath();ctx.moveTo(left,y(p));ctx.lineTo(right,y(p));ctx.stroke();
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
  keys.forEach((key,k)=>{ctx.fillStyle=colors[k];ctx.beginPath();ctx.arc(x(share),y(results[share][key]),3,0,2*Math.PI);ctx.fill()});
}
function update(event){
  if(value('lo')>value('hi')){
    if(event?.target===get('lo')) get('hi').value=get('lo').value;
    else get('lo').value=get('hi').value;
  }
  const rho=value('rho')/100;
  const shape=lab.querySelector('[name=shape]:checked').value;
  const custom=shape==='custom';
  lab.querySelector('[data-group-editor]').hidden=!custom;
  const moments=shape==='beta' || shape==='matched';
  const mean=value('mean'), maxVariance=Number((mean*(1-mean)).toFixed(4));
  get('variance').max=maxVariance;
  const variance=value('variance');
  const [minStrong,maxStrong]=shareBounds(mean,variance);
  const mixControl=get('matchedShare');
  const desired=Number(mixControl.value);
  mixControl.min=100*minStrong;
  mixControl.max=Math.max(100*minStrong,100*maxStrong);
  mixControl.value=Math.max(100*minStrong,Math.min(100*maxStrong,desired));
  const matchedShare=value('matchedShare')/100;
  const two=shape==='two' || shape==='matched';
  get('placement').querySelector('[value=mix]').hidden=!two;
  if(!two && get('placement').value==='mix') get('placement').value='spread';
  const placement=get('placement').value, mix=value('mix')/100;
  const lo=value('lo'),hi=value('hi'),highShare=value('highShare');
  const share=value('random');
  const config=custom ? JSON.stringify([rho,shape,groups]) : moments ? [rho,shape,mean,variance,matchedShare].join() : [rho,shape,lo,hi,highShare].join();
  if(config!==signature){
    pop=custom ? groupPopulation(groups.map(g => ({eta:g.eta, share:g.units/1000})),rho) : moments ? momentPopulation(shape,mean,variance,matchedShare,rho) : population(shape,lo/100,hi/100,highShare/100,rho);
    signature=config;
  }
  const curvesKey=[config,placement,mix].join();
  if(curvesKey!==curveSignature){
    results=Array.from({length:101},(_,i)=>outcomes(pop,i,placement,mix));
    curveSignature=curvesKey;
  }
  for(const name of ['mean','variance']) get(name).closest('label').hidden=!moments;
  for(const name of ['lo','hi']) get(name).closest('label').hidden=moments || custom;
  get('highShare').closest('label').hidden=shape!=='two';
  mixControl.closest('label').hidden=shape!=='matched' || variance===0 || variance===maxVariance;
  get('mix').closest('label').hidden=placement!=='mix';
  const note=lab.querySelector('[data-moment-note]');
  note.hidden=!moments;
  note.textContent='At this mean, variance can range from 0 to '+maxVariance.toFixed(4)+'. Switch between Beta and two groups to compare shapes at the same moments.';
  const displays={mean:mean.toFixed(2),variance:variance.toFixed(4),matchedShare:percent(pop.strong),lo:(lo/100).toFixed(2),hi:(hi/100).toFixed(2),rho:value('rho')+'%',highShare:highShare+'%',random:share+'%',mix:value('mix')+'%'};
  for(const [id,out] of Object.entries(displays)) lab.querySelector('#out-'+id).textContent=out;
  const result=results[share];
  for(const key of keys) lab.querySelector('[data-pass-share="'+key+'"]').textContent=percent(result[key]);
  for(const key of ['accuracy','aligned','rejected','falsePass']){
    lab.querySelector('[data-stat="'+key+'"]').textContent=result[key]===null ? 'Boundary' : percent(result[key]);
  }
  const info=['Mean η '+pop.mean.toFixed(2)+' · Variance '+(pop.sd**2).toFixed(4)+'.'];
  if(shape==='matched' && variance>0) info.push(percent(1-pop.strong)+' at η = '+pop.lo.toFixed(3)+' and '+percent(pop.strong)+' at η = '+pop.hi.toFixed(3)+'.');
  if(placement==='mix' && share) info.push(percent(result.highRandom/(share/100))+' of random voters come from the higher-capability group.');
  if(result.accuracy===null) info.push('At or numerically indistinguishable from 50%, the limiting shares alone do not determine the verdict.');
  lab.querySelector('[data-info]').textContent=info.join(' ');
  drawDist(histogram(pop,result.intervals));drawCurves(share);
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

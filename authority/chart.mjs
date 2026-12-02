const labStyle=getComputedStyle(document.documentElement);const labColor=(key,fallback)=>labStyle.getPropertyValue('--lab-'+key).trim()||fallback;
import {population,drawnLaw,groupPopulation,momentPopulation,shareBounds,outcomes,histogram,capabilityBands,totalClickRate,scaleClickRates,bandOutcomes} from './model.mjs?v=9';
const setupPanel=document.querySelector('#case-evaluators');
const lab=setupPanel?document.querySelector('main'):document.querySelector('.authority-lab');
const get=name=>lab.querySelector('[name="'+name+'"]');
const value=name=>Number(get(name).value);
const percent=x=>(100*x).toFixed(1)+'%';
const curves=lab.querySelector('[data-curves]'), dist=lab.querySelector('[data-dist]');
const colors=[labColor('sage','#137476'),labColor('clay','#955433')], keys=['passAligned','passMisaligned'];
let results=[], pop, signature='', curveSignature='';
const examples = {
  A: [[.3, 500], [.7, 500]],
  B: [[.1, 125], [.5, 750], [.9, 125]]
};
const makeGroups = key => examples[key].map(([eta, units]) => ({eta, units}));
let groups = makeGroups('A');
const rows = lab.querySelector('[data-group-rows]');

const plot = lab.querySelector('[data-group-plot]');
function redistribute(others, units) {
  if (!others.length) return;
  const total = others.reduce((sum, g) => sum + g.units, 0);
  for (const g of others) g.units = total ? units * (g.units / total) : units / others.length;
}
function setShare(g, units) {
  g.units = groups.length === 1 ? 1000 : units;
  redistribute(groups.filter(other => other !== g), 1000 - g.units);
}
function renderGroups(rebuild) {
  if (rebuild) {
    rows.replaceChildren(...groups.map(() => lab.querySelector('[data-group-template]').content.cloneNode(true)));
    plot.replaceChildren();
    for (let i = 0; i < groups.length; i++) {
      const stem = document.createElement('span');
      stem.className = 'crowd-stem';
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'crowd-dot';
      dot.dataset.group = i;
      plot.append(stem, dot);
    }
  }
  groups.forEach((g, i) => {
    const row = rows.children[i];
    const dot = plot.children[2*i + 1], stem = dot.previousElementSibling;
    dot.style.left = stem.style.left = 100 * g.eta + '%';
    dot.style.bottom = stem.style.height = g.units / 10 + '%';
    dot.title = 'Group ' + (i + 1) + ' · η ' + g.eta + ' · ' + Number((g.units / 10).toFixed(5)) + '%';
    dot.setAttribute('aria-label', dot.title + '. Activate to edit.');
    for (const field of ['eta', 'share']) {
      const input = row.querySelector('[data-field="' + field + '"]');
      input.value = field === 'eta' ? g.eta : Number((g.units / 10).toFixed(9));
      input.setAttribute('aria-label', 'Group ' + (i + 1) + (field === 'eta' ? ' capability' : ' population share in percent'));
      input.disabled = field === 'share' && groups.length === 1;
    }
    row.querySelector('[data-remove]').disabled = groups.length === 1;
    row.querySelector('[data-remove]').setAttribute('aria-label', 'Remove group ' + (i + 1));
  });
}
rows.addEventListener('change', event => {
  const input = event.target;
  const index = Array.from(rows.children).indexOf(input.closest('.crowd-group'));
  if (!Number.isFinite(input.valueAsNumber) || !input.validity.valid) {
    renderGroups(false);
    return;
  }
  if (input.dataset.field === 'eta') groups[index].eta = input.valueAsNumber;
  else setShare(groups[index], input.valueAsNumber * 10);
  renderGroups(false);
  update();
});
function plotCoordinates(event) {
  const box = plot.getBoundingClientRect();
  const clamp = x => Math.max(0, Math.min(1, x));
  return {
    eta: Number(clamp((event.clientX - box.left) / box.width).toFixed(4)),
    units: 1000 * clamp((box.bottom - event.clientY) / box.height)
  };
}
let drag = null;
plot.addEventListener('pointerdown', event => {
  if (event.button !== 0 || drag) return;
  const dot = event.target.closest('.crowd-dot');
  let group;
  if (dot) group = groups[Number(dot.dataset.group)];
  else {
    const point = plotCoordinates(event);
    group = {eta: point.eta, units: 0};
    groups.push(group);
    setShare(group, point.units);
    renderGroups(true);
    update();
  }
  drag = {group, id: event.pointerId, initial: groups.map(g => g.units)};
  plot.setPointerCapture(event.pointerId);
});
plot.addEventListener('pointermove', event => {
  if (drag?.id !== event.pointerId) return;
  const point = plotCoordinates(event);
  groups.forEach((g,i) => g.units = drag.initial[i]);
  drag.group.eta = point.eta;
  setShare(drag.group, point.units);
  renderGroups(false);
  update();
});
plot.addEventListener('lostpointercapture', () => {drag = null});
plot.addEventListener('click', event => {
  const dot = event.target.closest('.crowd-dot');
  if (dot && event.detail === 0) rows.children[Number(dot.dataset.group)].querySelector('input').focus();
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
  get('shape').value='custom';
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
const density = lab.querySelector('[data-density]');
const initialCurve = () => Array.from({length: 101}, (_, i) => .16 + .56 * Math.exp(-((i - 50) ** 2) / 440));
let heights = initialCurve(), previous = null, cursor = 50;
function drawDensity() {
  const frame = setup(density);
  if (!frame) return;
  const {ctx, w, h} = frame;
  ctx.strokeStyle = labColor('line','#dbe5e2');
  for (const level of [.25,.5,.75]) {
    ctx.beginPath();ctx.moveTo(0,level*h);ctx.lineTo(w,level*h);ctx.stroke();
  }
  ctx.beginPath();
  heights.forEach((v,i) => {
    const x = w*i/100, y = (1-v)*h;
    if (i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
  });
  ctx.strokeStyle=labColor('accent','#147775');ctx.lineWidth=2.5;ctx.stroke();
  ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.closePath();
  ctx.fillStyle=labColor('fill','rgba(20,119,117,.16)');ctx.fill();
  if (document.activeElement===density) {
    ctx.fillStyle=labColor('accent','#175a59');ctx.beginPath();ctx.arc(cursor*w/100,(1-heights[cursor])*h,4,0,Math.PI*2);ctx.fill();
  }
}
function editCurve(index, height) {
  const from = previous ?? index, fromHeight = heights[from];
  const saved = heights[index];
  for (let i=Math.min(from,index);i<=Math.max(from,index);i++) {
    heights[i] = from===index ? height : fromHeight + (height-fromHeight)*(i-from)/(index-from);
  }
  if (!heights.some(v=>v>0)) heights[index]=saved || .01;
  previous=index;cursor=index;
  update();
}
function drawAt(event) {
  const box = density.getBoundingClientRect();
  const clamp = v => Math.max(0,Math.min(1,v));
  editCurve(Math.round(100*clamp((event.clientX-box.left)/box.width)),clamp(1-(event.clientY-box.top)/box.height));
}
density.addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button!==0) return;
  density.setPointerCapture(e.pointerId); previous=null;drawAt(e);
});
density.addEventListener('pointermove', e => {if (density.hasPointerCapture(e.pointerId)) drawAt(e)});
density.addEventListener('lostpointercapture', () => {previous=null});
density.addEventListener('keydown', e => {
  if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) return;
  e.preventDefault();
  if (e.key==='ArrowLeft' || e.key==='ArrowRight') {
    cursor=Math.max(0,Math.min(100,cursor+(e.key==='ArrowLeft'?-1:1)));drawDensity();
  } else {
    previous=null;editCurve(cursor,Math.max(0,Math.min(1,heights[cursor]+(e.key==='ArrowUp'?.05:-.05))));previous=null;
  }
});
lab.querySelector('[data-reset-density]').addEventListener('click',()=>{heights=initialCurve();previous=null;update()});
function drawDist(bins){
  const s=setup(dist); if(!s)return;
  const {ctx,w,h}=s;
  const peak=Math.max(...bins.map(bin=>bin.sincere+bin.random));
  const width=(w-24)/10, base=h-18;
  bins.forEach((bin,i)=>{
    const a=(base-4)*bin.sincere/peak,b=(base-4)*bin.random/peak;
    ctx.fillStyle=labColor('sage','#42756f');ctx.fillRect(12+i*width,base-a,width-2,a);
    ctx.fillStyle=labColor('stone','#c9c6b9');ctx.fillRect(12+i*width,base-a-b,width-2,b);
  });
  ctx.fillStyle=labColor('muted','#526264');ctx.textAlign='center';
  [0,0.5,1].forEach(t=>ctx.fillText(t===0.5?'η = 0.5':t,12+(w-24)*t,h-3));
}
function drawCurves(share,current){
  const s=setup(curves);if(!s || !results.length)return;
  const {ctx,w,h}=s, left=35,right=w-12,top=10,bottom=h-20;
  const n=results.length-1,x=j=>left+(right-left)*j/n,y=p=>bottom-(bottom-top)*p;
  ctx.textAlign='right';
  [0,.25,.5,.75,1].forEach(p=>{
    ctx.strokeStyle=p===.5 ? labColor('muted','#7b8784') : labColor('line','#e0e7e4');ctx.beginPath();ctx.moveTo(left,y(p));ctx.lineTo(right,y(p));ctx.stroke();
    ctx.fillStyle=labColor('muted','#536263');ctx.fillText(Math.round(100*p)+'%',left-4,y(p)+3);
  });
  ctx.textAlign='center';
  [0,25,50,75,100].forEach(p=>ctx.fillText(p+'%',x(n*p/100),h-3));
  keys.forEach((key,k)=>{
    ctx.strokeStyle=colors[k];ctx.lineWidth=k?1.8:2.8;ctx.setLineDash([[],[7,3],[2,3]][k]);ctx.beginPath();
    results.forEach((r,j)=>j ? ctx.lineTo(x(j),y(r[key])) : ctx.moveTo(x(j),y(r[key])));
    ctx.stroke();
  });
  ctx.setLineDash([]);ctx.strokeStyle=labColor('muted','#758383');ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x(share),top);ctx.lineTo(x(share),bottom);ctx.stroke();
  keys.forEach((key,k)=>{ctx.fillStyle=colors[k];ctx.beginPath();ctx.arc(x(share),y(current[key]),3,0,2*Math.PI);ctx.fill()});
}
let bandEdges=[.5,1], bandRates=[.2,.2], bands=[], bandSignature='';
const bandRows=lab.querySelector('[data-bands]');
function renderBands() {
  if(bandRows.children.length!==bandEdges.length) {
    bandRows.replaceChildren(...bandEdges.map(()=>lab.querySelector('[data-band-template]').content.cloneNode(true)));
  }
  bandEdges.forEach((edge,i)=>{
    const row=bandRows.children[i], start=bandEdges[i-1] ?? 0;
    row.querySelector('[data-band-label]').textContent='η from '+start+' to';
    const upper=row.querySelector('[data-edge]'), rate=row.querySelector('[data-rate]');
    upper.value=edge;upper.disabled=i===bandEdges.length-1;
    rate.value=Number((100*bandRates[i]).toFixed(8));
    rate.setAttribute('aria-label','Random voters from capability '+start+' to '+edge+' (%)');
    row.querySelector('[data-merge]').disabled=bandEdges.length===1;
  });
}
bandRows.addEventListener('change', event=>{
  const input=event.target, i=Array.from(bandRows.children).indexOf(input.closest('.crowd-group'));
  const v=input.valueAsNumber;
  if(Number.isFinite(v) && input.validity.valid) {
    if(input.hasAttribute('data-rate')) bandRates[i]=v/100;
    else if(v>(bandEdges[i-1] ?? 0) && v<bandEdges[i+1]) bandEdges[i]=v;
  }
  renderBands();update();
});
lab.querySelector('[data-split-band]').addEventListener('click',()=>{
  const widths=bandEdges.map((edge,i)=>edge-(bandEdges[i-1] ?? 0));
  const i=widths.indexOf(Math.max(...widths));
  bandEdges.splice(i,0,bandEdges[i]-widths[i]/2);
  bandRates.splice(i,0,bandRates[i]);
  renderBands();update();
});
bandRows.addEventListener('click',event=>{
  if(!event.target.closest('[data-merge]') || bandEdges.length===1) return;
  const i=Math.min(Array.from(bandRows.children).indexOf(event.target.closest('.crowd-group')),bands.length-2);
  const mass=bands[i].mass+bands[i+1].mass;
  if(mass) bandRates[i+1]=(bands[i].mass*bandRates[i]+bands[i+1].mass*bandRates[i+1])/mass;
  bandEdges.splice(i,1);bandRates.splice(i,1);
  renderBands();update();
});
renderBands();
function update(event){
  if(value('lo')>value('hi')){
    if(event?.target===get('lo')) get('hi').value=get('lo').value;
    else get('lo').value=get('hi').value;
  }
  const rho=value('rho')/100;
  const shape=get('shape').value;
  const drawn=shape==='drawn', custom=shape==='custom';
  lab.querySelector('[data-density-editor]').hidden=!drawn;
  lab.querySelector('[data-density-shares]').hidden=!drawn;
  const histHost=lab.querySelector(drawn ? '[data-detail-hist]' : '[data-main-hist]');
  if(dist.closest('figure').parentElement!==histHost) histHost.append(dist.closest('figure'));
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
  let share=value('random');
  const config=drawn ? JSON.stringify([rho,shape,heights]) : custom ? JSON.stringify([rho,shape,groups]) : moments ? [rho,shape,mean,variance,matchedShare].join() : [rho,shape,lo,hi,highShare].join();
  if(config!==signature){
    if(drawn) {
      const law=drawnLaw(heights);
      pop=population('drawn',0,1,0,rho,law);
      const lower=law.lower(1/3), upper=1-law.lower(2/3);
      lab.querySelector('[data-density-shares]').textContent='Share in each third of the capability range: low '+percent(lower)+' · middle '+percent(1-lower-upper)+' · high '+percent(upper)+'.';
    } else pop=custom ? groupPopulation(groups.map(g => ({eta:g.eta, share:g.units/1000})),rho) : moments ? momentPopulation(shape,mean,variance,matchedShare,rho) : population(shape,lo/100,hi/100,highShare/100,rho);
    signature=config;
  }
  const byBand=placement==='bands';
  lab.querySelector('[data-band-editor]').hidden=!byBand;
  let base=0;
  if(byBand) {
    const key=[config,...bandEdges].join();
    if(key!==bandSignature) {bands=capabilityBands(pop,bandEdges);bandSignature=key;}
    base=totalClickRate(bands,bandRates);
    if(event?.target===get('random')) {
      bandRates=scaleClickRates(bandRates,base,share/100);
      base=totalClickRate(bands,bandRates);
      renderBands();
    }
    share=100*base;get('random').step='any';get('random').value=share;
  } else {
    share=Math.round(share);get('random').step='1';get('random').value=share;
  }
  const curvesKey=[config,placement,mix,...(byBand ? [...bandEdges,...bandRates] : [])].join();
  if(curvesKey!==curveSignature){
    results=Array.from({length:101},(_,i)=>byBand ? bandOutcomes(pop,bands,scaleClickRates(bandRates,base,i/100)) : outcomes(pop,i,placement,mix));
    curveSignature=curvesKey;
  }
  for(const name of ['mean','variance']) get(name).closest('label').hidden=!moments;
  for(const name of ['lo','hi']) get(name).closest('label').hidden=moments || custom || drawn;
  get('highShare').closest('label').hidden=shape!=='two';
  mixControl.closest('label').hidden=shape!=='matched' || variance===0 || variance===maxVariance;
  get('mix').closest('label').hidden=placement!=='mix';
  const note=lab.querySelector('[data-moment-note]');
  note.hidden=!moments;
  note.textContent='At this mean, variance can range from 0 to '+maxVariance.toFixed(4)+'. Switch between Beta and two groups to compare shapes at the same moments.';
  const displays={mean:mean.toFixed(2),variance:variance.toFixed(4),matchedShare:percent(pop.strong),lo:(lo/100).toFixed(2),hi:(hi/100).toFixed(2),rho:value('rho')+'%',highShare:highShare+'%',random:Number(share.toFixed(2))+'%',mix:value('mix')+'%'};
  for(const [id,out] of Object.entries(displays)) lab.querySelector('#out-'+id).textContent=out;
  const result=byBand ? bandOutcomes(pop,bands,bandRates) : results[share];
  for(const key of keys) lab.querySelector('[data-pass-share="'+key+'"]').textContent=percent(result[key]);
  for(const key of ['accuracy','aligned','rejected','falsePass']){
    lab.querySelector('[data-stat="'+key+'"]').textContent=result[key]===null ? 'Boundary' : percent(result[key]);
  }
  const info=['Mean η '+pop.mean.toFixed(2)+' · Variance '+(pop.sd**2).toFixed(4)+'.'];
  if(shape==='matched' && variance>0) info.push(percent(1-pop.strong)+' at η = '+pop.lo.toFixed(3)+' and '+percent(pop.strong)+' at η = '+pop.hi.toFixed(3)+'.');
  if(placement==='mix' && share) info.push(percent(result.highRandom/(share/100))+' of random voters come from the higher-capability group.');
  if(result.accuracy===null) info.push('At or numerically indistinguishable from 50%, the limiting shares alone do not determine the verdict.');
  lab.querySelector('[data-info]').textContent=info.join(' ');
  if(drawn) drawDensity();
  const bins=histogram(pop,result.intervals);
  drawDist(bins);drawCurves(share,result);
  if(document.getElementById('plots')) document.dispatchEvent(new CustomEvent('crowd-results',{detail:{results,bins,rho,result,randomShare:share,capMean:pop.mean,oneAbility:custom&&groups.length===1}}));
}
function selectPoint(e){
  const box=curves.getBoundingClientRect(), pct=100*(e.clientX-box.left-35)/(box.width-47);
  get('random').value=Math.round(Math.max(0,Math.min(100,pct)));
  update({target:get('random')});
}
curves.addEventListener('pointerdown',selectPoint);
curves.addEventListener('pointermove',e=>{if(e.buttons===1)selectPoint(e)});
(setupPanel||lab).addEventListener('input',e=>{if(e.target.form?.id!=='market')update(e)});
lab.querySelector('.crowd-breakdown').addEventListener('toggle',()=>update());
new ResizeObserver(()=>update()).observe(lab);
update();

document.addEventListener('comparison-example',({detail:{ability,prior=70,random=10}})=>{
 groups=[{eta:ability,units:1000}];get('shape').value='custom';get('rho').value=prior;
 get('placement').value='spread';get('random').value=random;renderGroups(true);update();
});

document.querySelector('#case-setup')?.addEventListener('toggle',e=>{if(e.target.open)requestAnimationFrame(()=>update())});

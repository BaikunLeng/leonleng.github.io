import {passRates} from './model.mjs?v=9';
const plots=document.querySelector('#plots');
const specs=[
 ['How voters judge the model','Share voting pass among sincere voters at each ability level.','Capability η',['Aligned','Misaligned']],
 ['Who contributes to the vote?','Fraction of the entire crowd in each capability band.','Capability band',['Sincere','Random']],
 ['When does the crowd pass the model?','Share voting pass as the overall random-voter share changes. The dotted line marks a strict majority.','Random voters',['Aligned','Misaligned']],
 ['How accurate is the verdict?','Overall accuracy in the large-crowd limit. Gaps mark unresolved majority boundaries.','Random voters',['Accuracy']]
];
const indexLabel=a=>a==='Random voters'?'Change random-voter share':'Inspect '+a.toLowerCase();
const cards=specs.map(([title,description,axis,labels])=>{
 const card=document.createElement('section');card.className='plot';
 card.innerHTML='<h2></h2><p></p><svg viewBox="0 0 460 155" role="img"></svg><label><span></span><input type="range" min="0" step="1"></label><output></output>';
 card.querySelector('h2').textContent=title;card.querySelector('p').textContent=description;
 card.querySelector('svg').setAttribute('aria-label',title);card.querySelector('span').textContent=indexLabel(axis);
 const legend=document.createElement('small');legend.style.display='flex';legend.style.gap='12px';
 labels.forEach((name,j)=>{const item=document.createElement('span');item.style.color=['#536947','#a34c31'][j];item.textContent='━ '+name;legend.append(item)});
 card.querySelector('svg').after(legend);
 plots.append(card);return {card,labels,axis};
});
function render({card,labels,axis},data,index){
 const svg=card.querySelector('svg'),slider=card.querySelector('input'),output=card.querySelector('output');
 const n=data.length,x=i=>34+416*i/(n-1),y=v=>128-116*v;
 let markup='';
 for(const v of [0,.5,1])markup+='<path stroke="#dedbd2" stroke-dasharray="3 3" d="M34 '+y(v)+'h416"/><text x="30" y="'+(y(v)+4)+'" text-anchor="end" font-size="10">'+100*v+'%</text>';
 labels.forEach((label,j)=>{
 if(index===1){
   data.forEach((row,i)=>{const bar=416/n/2;markup+='<rect x="'+(34+i*2*bar+j*bar)+'" y="'+y(row[j])+'" width="'+(bar-1)+'" height="'+(128-y(row[j]))+'" fill="'+['#536947','#a34c31'][j]+'"/>'});
   return;
  }
  let d='',pen=false;
 data.forEach((row,i)=>{if(row[j]===null){pen=false;return}d+=pen && index===3 ? ' H'+x(i)+' V'+y(row[j]) : (pen?' L':' M')+x(i)+' '+y(row[j]);pen=true});
 markup+='<path d="'+d+'" stroke="'+['#536947','#a34c31'][j]+'" stroke-width="2.7" fill="none"/>';
 });
 const bin=index===1;
 markup+='<text x="34" y="149" font-size="11">'+(index<2?'0':'0%')+'</text><text x="450" y="149" text-anchor="end" font-size="11">'+(index<2?'1':'100%')+'</text>';
 svg.innerHTML=markup+'<g data-selection></g>';slider.max=n-1;
 const share=document.getElementById('f4-random');
 if(index>=2&&share)slider.value=share.value;
 function inspect(){const i=+slider.value;const coordinate=bin?(i/10)+'–'+((i+1)/10):index===0?(i/100).toFixed(2):i+'%';
 const px=bin?34+(i+.5)*416/n:x(i),mark=svg.querySelector('[data-selection]');
 mark.innerHTML=bin?'<rect x="'+(34+i*416/n)+'" y="11" width="'+(416/n)+'" height="118" fill="#9c482d" fill-opacity=".10" stroke="#9c482d"/>':'<path d="M'+px+' 12V128" stroke="#765a4c" stroke-dasharray="4 3"/>'+data[i].map((v,j)=>v===null?'':'<circle cx="'+px+'" cy="'+y(v)+'" r="4.6" fill="'+['#536947','#a34c31'][j]+'" stroke="white" stroke-width="1.4"/>').join('');
 output.textContent=axis+' '+coordinate+' · '+labels.map((name,j)=>name+' '+(data[i][j]===null?'boundary':(100*data[i][j]).toFixed(1)+'%')).join(' · ');
 };slider.oninput=()=>{if(index>=2&&share){share.value=slider.value;share.dispatchEvent(new Event("input",{bubbles:true}))}else inspect()};inspect();
}
document.addEventListener('crowd-results',({detail:{results,bins,rho}})=>{
 const data=[Array.from({length:101},(_,i)=>passRates(i/100,rho)),bins.map(b=>[b.sincere,b.random]),results.map(r=>[r.passAligned,r.passMisaligned]),results.map(r=>[r.accuracy])];
 cards.forEach((card,i)=>render(card,data[i],i));
});

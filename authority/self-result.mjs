import {selfReview} from './regimes.mjs?v=finding1';
const el=document.querySelector('#self-result'), knobs=el.querySelector('[data-knobs]'),svg=el.querySelector('svg'),belief=el.querySelector('[data-belief]');
const defs=[['price','Posted price α',2,0,10],['h','Claim exposure h',3,.01,20],['loss','Buyer loss ℓ',2.8,.01,20],['H','False-release loss H₀',.15,.01,10],['rho','Prior ρ',.60,.01,.99],['eta','Firm capability η',.6,.01,.99],['ref','Reference exposure h̄',1,.01,10],['v','Value per unit v',4,.01,12],['k','Service cost k',.5,0,10]];
for(const [key,label,val,min,max] of defs)knobs.insertAdjacentHTML('beforeend','<label>'+label+' <output></output><input data-key="'+key+'" type="range" min="'+min+'" max="'+max+'" step=".01" value="'+val+'"></label>');
let lastKey, optimum;
function draw(){
 const p={};for(const input of knobs.querySelectorAll('input')){p[input.dataset.key]=+input.value;input.previousElementSibling.textContent=input.value}
 const mode=el.querySelector('[data-price-mode]'), auto=mode.value==='auto', priceInput=knobs.querySelector('[data-key=price]'),priceHandle=el.querySelector('[data-price-handle]');
 const key=JSON.stringify(defs.filter(([id])=>id!=='price').map(([id])=>p[id]));
 if(key!==lastKey){optimum=selfReview(p,512);lastKey=key}
 priceHandle.max=priceInput.max=Math.max(10,p.v,p.k);
 priceInput.disabled=priceHandle.disabled=auto;
 if(auto){p.price=optimum.price;priceInput.value=p.price;priceInput.previousElementSibling.textContent=p.price.toFixed(3)}
 el.querySelector('[data-opt-status]').textContent=optimum.profit>0?'Estimated optimal posted price α* ≈ '+optimum.price.toFixed(3)+(auto?' · In use':' · Manual comparison active'):'Maximum estimated profit is zero. Exit is optimal; the displayed benchmark price is the unit cost.';
 const {price,h,loss,H,rho,eta,ref,v,k}=p,t=eta*h/(h+ref),m=price-k;
 function opt(b,atPrice=price){const price=atPrice,m=price-k;let best=-Infinity,q=0;const s=1-b;
 for(const [l,r,a,d] of [[0,rho,v-price-loss,loss],[rho,1,v-price-loss+loss*(1-t)*rho,loss*t]]){
 const vertex=s*h*d?(m*d-s*h*a)/(2*s*h*d):r;
 for(const z of [l,r,Math.min(r,Math.max(l,vertex))]){const val=(m-s*h*z)*Math.max(0,a+d*z)-s*H;if(val>best){best=val;q=z}}
 }return {best,q}}
 const x=b=>51+552*b,y=q=>209-184*q;
 let cut=0;if(opt(0).best<0){let lo=0,hi=1;for(let j=0;j<48;j++){let mid=(lo+hi)/2;if(opt(mid).best<0)lo=mid;else hi=mid}cut=hi}
 let d='',started=false;for(let i=0;i<=800;i++){const b=i/800,{best,q}=opt(b);if(best>0){d+=(started?'L':'M')+x(b)+' '+y(q)+' ';started=true}}
 let ticks='';for(const a of [0,.25,.5,.75,1])ticks+='<text x="'+x(a)+'" y="227" text-anchor="middle">'+100*a+'%</text><text x="45" y="'+(y(a)+3)+'" text-anchor="end">'+100*a+'%</text>';
 const b=+belief.value,{best,q}=opt(b),pct=z=>(100*z).toFixed(1)+'%';
 svg.innerHTML='<g font-family="system-ui" font-size="11" fill="#534e46"><rect x="51" y="25" width="'+(552*cut)+'" height="184" fill="#e9e4d9"/><path d="M51 25V209H603" stroke="#79746a" fill="none"/><path d="M51 209L603 25" stroke="#777" stroke-dasharray="4 4"/><path d="'+d+'" stroke="#9c482d" stroke-width="3" fill="none"/>'+ticks+'<text x="51" y="15">Optimal public report</text><text x="325" y="249" text-anchor="middle">Private assessment</text><path d="M'+x(b)+' 25V209" stroke="#aaa" stroke-dasharray="2 4"/>'+(best>0?'<circle cx="'+x(b)+'" cy="'+y(q)+'" r="5" fill="#9c482d"/>':'')+'</g>';
 el.querySelector('[data-out]').textContent='Private assessment '+pct(b)+' · '+(best<0?'Withhold the model':best===0?'Indifferent between release and withholding':'Release · Report '+pct(q)+' · '+(Math.abs(q-b)<1e-10?'Truthful':q>b?'Overreport':'Underreport'));
 const handle=el.querySelector('[data-price-handle]'),limit=Math.max(v,price,0.01);
 handle.max=Math.max(v,10);el.querySelector('[data-key=price]').max=handle.max;handle.value=price;el.querySelector('[data-price-value]').textContent=price.toFixed(3);
 let path='',on=false,labels='';
 for(let i=0;i<=800;i++){const f=i/800,r=opt(b,f*limit);if(r.best>0)path+=(on?'L':'M')+x(f)+' '+y(r.q)+' ';on=r.best>0}
 for(const a of [0,.25,.5,.75,1])labels+='<text x="'+x(a)+'" y="227" text-anchor="middle">'+(a*limit).toFixed(2)+'</text><text x="45" y="'+(y(a)+3)+'" text-anchor="end">'+100*a+'%</text>';
 el.querySelector('[data-sweep]').innerHTML='<g font-family="system-ui" font-size="11" fill="#534e46"><path d="M51 25V209H603" stroke="#79746a" fill="none"/><path d="M51 '+y(b)+'H603" stroke="#777" stroke-dasharray="4 4"/><path d="'+path+'" fill="none" stroke="#9c482d" stroke-width="3"/>'+labels+'<text x="51" y="15">Optimal public report</text><text x="325" y="249" text-anchor="middle">Posted price</text><path d="M'+x(price/limit)+' 25V209" stroke="#777"/>'+(best>0?'<circle cx="'+x(price/limit)+'" cy="'+y(q)+'" r="5" fill="#9c482d"/>':'')+'</g>';
 el.querySelector('[data-price-status]').textContent='Price '+price.toFixed(2)+' · '+el.querySelector('[data-out]').textContent;
}el.addEventListener('input',e=>{if(e.target.matches('[data-price-handle]'))el.querySelector('[data-key=price]').value=e.target.value;draw()});draw();

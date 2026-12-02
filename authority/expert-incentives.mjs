const root=document.querySelector('#expert-incentives'),get=id=>root.querySelector('#'+id), controls=get('expert-inputs'), report=get('report-inputs'), picker=get('inspect-expert');
function slider(id,label,value,min,max,box){box.insertAdjacentHTML('beforeend','<label>'+label+' <output></output><input id="'+id+'" type="range" step=".01" min="'+min+'" max="'+max+'" value="'+value+'"></label>')}
slider('prior','Prior ρ',.6,.01,.99,controls);slider('cost','Review cost c',.1,.01,1,controls);
for(const [id,label,value] of [['abilities','Capabilities ηᵢ','0.25, 0.4, 0.6'],['betas','Reward coefficients βᵢ','2, 1.5, 1']])controls.insertAdjacentHTML('beforeend','<label>'+label+'<input id="'+id+'" value="'+value+'" style="display:block;width:100%"></label>');
controls.insertAdjacentHTML('beforeend','<small>One entry per expert, in the same order in both lists. Add entries for a larger panel.</small>');
slider('belief','Private judgment bᵢ',.8,0,1,report);slider('claim','Public report qᵢ',.8,0,1,report);
function draw(){for(const el of root.querySelectorAll('input[type=range]'))el.previousElementSibling.textContent=(+el.value).toFixed(2);
const arr=id=>get(id).value.split(',').map(s=>s.trim()?Number(s):NaN),es=arr('abilities'),bs=arr('betas'),status=get('expert-status'),bars=get('panel-bars'),msg=get('report-status'),svg=get('report-regret');
if(es.length<3||es.length!==bs.length||es.some(v=>!(v>0&&v<1))||bs.some(v=>!(v>0&&Number.isFinite(v)))){status.textContent='Enter matching lists for at least three experts. Each capability must be between 0 and 1, and each reward coefficient must be positive.';bars.replaceChildren();svg.replaceChildren();msg.textContent='';return}
if(picker.options.length!==es.length){let prev=picker.selectedIndex;picker.replaceChildren(...es.map((_,i)=>new Option('Expert '+(i+1),i)));picker.selectedIndex=Math.max(0,Math.min(prev,es.length-1))}
const r=+get('prior').value,c=+get('cost').value,gains=es.map((e,i)=>r*(1-r)*bs[i]*e),max=Math.max(c,...gains)*1.08,sign=(x,y)=>Math.abs(x-y)<Number.EPSILON*4*Math.max(Math.abs(x),Math.abs(y))?0:Math.sign(x-y);
bars.innerHTML=gains.map((g,i)=>'<div role="listitem" style="margin-top:9px">Expert '+(i+1)+' · Extra pay '+g.toFixed(3)+' − cost '+c.toFixed(3)+' = net '+(g-c).toFixed(3)+' · '+['Skip','Indifferent','Review'][1+sign(g,c)]+'<div style="height:10px;background:#eeeae1;position:relative"><div style="height:100%;background:#995333;width:'+100*g/max+'%"></div><i style="position:absolute;left:'+100*c/max+'%;top:-3px;height:16px;border-left:2px solid #252525"></i></div></div>').join('');
status.textContent=gains.every(g=>sign(g,c)>0)?'All experts strictly prefer to evaluate when their peers evaluate and report truthfully.':'The all-expert strict incentive condition fails. This chart checks unilateral incentives against truthful peers; it does not predict an alternative equilibrium.';
const b=+get('belief').value,q=+get('claim').value,beta=bs[picker.selectedIndex],loss=z=>beta*(z-b)**2,peak=Math.max(loss(0),loss(1)),x=z=>35+399*z,y=z=>116-85*loss(z)/peak;
svg.innerHTML='<g font-family="system-ui" font-size="11" fill="#534e46"><path d="M35 23V116H434" stroke="#777" fill="none"/><path d="'+Array.from({length:101},(_,i)=>(i?'L':'M')+x(i/100)+' '+y(i/100)).join(' ')+'" fill="none" stroke="#995333" stroke-width="2"/><circle cx="'+x(q)+'" cy="'+y(q)+'" r="4" fill="#995333"/><text x="35" y="16">Expected pay lost relative to truthful reporting</text><text x="35" y="135">0%</text><text x="190" y="135">Public report</text><text x="409" y="135">100%</text></g>';
const a=es.reduce((sum,e,i)=>sum+(i===picker.selectedIndex?0:e),0)/(es.length-1),pct=z=>(100*z).toFixed(1)+'%';
msg.innerHTML='<strong>Expert '+(picker.selectedIndex+1)+'</strong><br>Private judgment '+pct(b)+' → expects peers to average <b>'+pct(r+a*(b-r))+'</b>.<br>Public report '+pct(q)+' → the firm scores a forecast of <b>'+pct(r+a*(q-r))+'</b>.<br>'+(q===b?'The two forecasts match. No expected pay is lost.':'Compared with reporting '+pct(b)+' truthfully, this expert earns <b>'+loss(q).toFixed(4)+' less</b> in expectation.');
const ns='http://www.w3.org/2000/svg';
function add(tag,attrs,value){const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(value)n.textContent=value;svg.append(n)}
add('circle',{cx:x(b),cy:y(b),r:6,stroke:'#456546','stroke-width':2,fill:'none'});
svg.setAttribute('viewBox','0 0 450 183');
add('text',{x:35,y:155,fill:'#456546','font-size':12},'○ Truthful '+pct(b)+' · pay lost: 0');
add('text',{x:35,y:174,fill:'#995333','font-size':12},'● Current '+pct(q)+' · pay lost: '+loss(q).toFixed(4)+(b===q?' (same point)':''));

}root.addEventListener('input',draw);draw();

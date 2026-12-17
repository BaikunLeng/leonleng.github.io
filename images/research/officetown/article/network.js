(() => {
  function choose(group, onSelect) {
    const choices = group.querySelectorAll('.choices button');
    for (const button of choices) {
      button.addEventListener('click', () => {
        for (const other of choices) other.setAttribute('aria-pressed', String(button === other));
        onSelect(button.dataset);
      });
    }
  }
  const figure = document.getElementById('agent-networks');
  function draw(n, hub) {
    const k = hub ? n - 1 : n;
    const nodes = Array.from({length:k}, (_,i) => {
      const angle = 2*Math.PI*i/k - Math.PI/2;
      return [136*Math.cos(angle),136*Math.sin(angle)];
    });
    const pt = ([x,y]) => x.toFixed(2)+' '+y.toFixed(2);
    const wires=[], trace=[];
    const target=Math.round(k*0.375);
    function wire(a,b,selected,second=false){
      const [x,y]=a, [u,v]=b;
      // Curve the chords so the longest routes leave a small open center.
      const dx=u-x,dy=v-y;
      const cross = x*v-y*u;
      const turn = hub ? .27 : (Math.abs(cross) < .01 ? 0 : Math.sign(cross)*Math.hypot(dx,dy)/900);
      const q = [(x+u)/2 + turn*dy,(y+v)/2-turn*dx];
      const d = 'M'+pt(a)+' Q'+pt(q)+' '+pt(b);
      wires.push('<path d="'+d+'"/>');
      if(selected) trace.push('<path class="trace'+(second?' second':'')+'" pathLength="1" stroke-dasharray="1 1" d="'+d+'"/>');
    }
    nodes.forEach((a,i) => {
      if (hub) {
        if (i===target) wire([0,0],a,true,true);
        else wire(a,[0,0],i===0);
      } else {
        for(let j=i+1;j<k;j++) wire(a,nodes[j],i===0 && j===target);
      }
    });
    const radius = n<=8 ? 8 : n===16 ? 6.3 : 4.6;
    const ink = '#b94b16';
    const dots = nodes.map(([x,y],i) => {
      const marked = i===0 || i===target;
      return '<g transform="translate('+pt([x,y])+')">'+
        (marked?'<circle r="'+(radius+3.8)+'" stroke="'+ink+'" stroke-width="1.25" fill="#fff6e6"/>':'')+
        '<circle r="'+radius+'" stroke="#fff6e6" stroke-width="1.7" fill="'+(marked?ink:'#382f27')+'"/></g>';
    }).join('');
    const opacity=hub ? .72 : n===32 ? .28 : n===16 ? .50 : .75;
    return '<g class="links" fill="none" stroke="#6f6050" stroke-opacity="'+opacity+'" stroke-width="'+(hub||n<16?1.5:1)+'">'+wires.join('')+'</g>'+
      '<g fill="none" stroke="'+ink+'" stroke-width="3.6">'+trace.join('')+'</g>'+dots+
      (hub?'<path d="M0 -15L15 0L0 15L-15 0Z" stroke="#fff6e6" stroke-width="3" fill="'+ink+'"/>':'');
  }
  function render({count}) {
    const n = Number(count);
    const channels=[n*(n-1)/2,n-1];
    figure.querySelectorAll('.network').forEach((panel,i) => {
      panel.querySelector('.wires').innerHTML = draw(n, i===1);
      panel.querySelector('strong').textContent=channels[i];
      panel.querySelector('svg').setAttribute('aria-label',n+' agents. '+(i?'A message passes through the coordinator.':'A message goes directly between two agents.'));
    });
    figure.querySelector('.sr-study').textContent=n+' agents. '+channels[0]+' possible peer channels and '+channels[1]+' with one coordinator.';
  }
  if (!figure) return;
  choose(figure,render);
  render(figure.querySelector('[aria-pressed=true]').dataset);
  const cover = figure.querySelector('.interactive');
  if (cover) {
    cover.hidden = false;
    figure.querySelector('.article-link img').hidden = true;
    figure.classList.add('ready');
  }
})();

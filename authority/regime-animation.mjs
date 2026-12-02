const film=document.querySelector('[data-regime-film]');
const toggle=film.querySelector('[data-film-toggle]');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let playing=!reduced.matches,visible=false,stage=0,timer;
function render(){
 clearInterval(timer);
 const running=playing && visible && !document.hidden;
 for(const lane of film.querySelectorAll('ol')){
  Array.from(lane.children).forEach((node,index)=>{
   node.classList.toggle('active',stage===index);
   node.classList.toggle('flowing',running && stage===index);
  });
 }
 toggle.textContent=playing?'Pause animation':'Play animation';
 if(running) timer=setInterval(()=>{stage=(stage+1)%3;render()},2800);
}
toggle.addEventListener('click',()=>{playing=!playing;render()});
document.addEventListener('visibilitychange',render);
reduced.addEventListener('change',()=>{playing=!reduced.matches;render()});
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;render()}).observe(film);
render();

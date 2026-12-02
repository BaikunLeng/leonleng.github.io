const figure=document.querySelector('#release-paths'), button=figure.querySelector('[data-motion]'), media=matchMedia('(prefers-reduced-motion: reduce)');
let playing=!media.matches;
function render(){for(const svg of figure.querySelectorAll('.flow-strip>svg,.actor-scene')){if(playing)svg.unpauseAnimations();else svg.pauseAnimations()}button.textContent=playing?'Pause':'Play';button.setAttribute('aria-label',playing?'Pause release animation':'Play release animation')}
button.onclick=()=>{playing=!playing;render()};media.onchange=()=>{playing=!media.matches;render()};render();

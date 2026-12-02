const media=matchMedia('(prefers-reduced-motion: reduce)');
function render(){for(const svg of document.querySelectorAll('#release-paths .regime-example svg')){if(media.matches)svg.pauseAnimations();else svg.unpauseAnimations()}}
media.addEventListener('change',render);render();

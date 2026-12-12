/* メニューの見た目だけを担当。リンク先・画面の開閉・認証には触れない。 */
(() => {
  'use strict';
  const root=document.querySelector('#space'),nav=root?.querySelector('.floating-nav');
  if(!nav)return;
  const menus=[...nav.querySelectorAll('.floating-menu')],motion=matchMedia('(prefers-reduced-motion: reduce)');
  let hovered=null,pressed=null,selected=null,timer=0;
  for(const menu of menus){
    const reveal=menu.querySelector('.menu-reveal'),drift=menu.querySelector('.menu-drift');
    if(!reveal||!drift)continue;
    const effect=document.createElement('span');effect.className='menu-effect';reveal.append(effect);effect.append(drift);
    const points=document.createElement('span');points.className='menu-particles';points.setAttribute('aria-hidden','true');effect.append(points);
  }
  function clearParticles(){for(const menu of menus)menu.querySelector('.menu-particles')?.replaceChildren();}
  function sparkle(menu){
    if(motion.matches)return;const box=menu.querySelector('.menu-particles');if(!box)return;
    for(let i=0;i<4;i++){
      const point=document.createElement('span'),angle=i/4*Math.PI*2;point.className='menu-particle';
      point.style.setProperty('--sx',Math.cos(angle)*36+'px');point.style.setProperty('--sy',Math.sin(angle)*7+'px');
      point.style.setProperty('--dx',Math.cos(angle)*(64+i%3*8)+'px');point.style.setProperty('--dy',Math.sin(angle)*(33+i%2*12)-12+'px');point.style.setProperty('--wait',i%3*.055+'s');
      point.addEventListener('animationend',()=>point.remove(),{once:true});box.append(point);
    }
  }
  function refresh(){
    const focused=menus.find(menu=>menu===document.activeElement&&menu.matches(':focus-visible'));
    const expanded=root.classList.contains('is-panel-open')?menus.find(menu=>menu.getAttribute('aria-expanded')==='true'):null;
    const next=expanded||hovered||focused||pressed||null,changed=next!==selected;selected=next;
    nav.classList.toggle('has-menu-selection',!!next);
    for(const menu of menus)menu.classList.toggle('is-menu-selected',menu===next);
    if(changed){clearParticles();if(next)sparkle(next);}
  }
  for(const menu of menus){
    menu.addEventListener('pointerenter',event=>{if(event.pointerType==='touch')return;hovered=menu;refresh();});
    menu.addEventListener('pointerleave',()=>{if(hovered===menu)hovered=null;refresh();});
    menu.addEventListener('pointerdown',event=>{if(event.button>0)return;pressed=menu;clearTimeout(timer);refresh();timer=setTimeout(()=>{pressed=null;refresh();},800);});
    menu.addEventListener('pointercancel',()=>{pressed=null;refresh();});
    menu.addEventListener('focus',refresh);menu.addEventListener('blur',()=>queueMicrotask(refresh));
  }
  new MutationObserver(refresh).observe(root,{attributes:true,attributeFilter:['class']});
  new MutationObserver(refresh).observe(nav,{attributes:true,subtree:true,attributeFilter:['aria-expanded']});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(timer);hovered=pressed=null;clearParticles();refresh();}});
  motion.addEventListener('change',()=>{clearParticles();refresh();});
  refresh();
})();
